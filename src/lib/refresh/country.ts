import type postgres from "postgres";
import { loadCountryOffers } from "../data/offers";
import { fetchEsimadviceProviderCountry, type FreshnessMap } from "../prices/adapters/esimadvice";
import { fetchEsimdataCountry } from "../prices/adapters/esimdata";
import { fetchCustomPage } from "../prices/adapters/custom-page";
import { fetchPageAdapter, type PageAdapterId } from "../prices/adapters/pages";
import { countryRefFromRow } from "../prices/countries.seed";
import type { AdapterProblem, NormalizedPlan } from "../prices/types";
import { loadEnabledSources, upsertReviewItem, writeBatch, type BatchSummary, type SourceRow } from "./store";

/**
 * Refresh one country from every enabled source. Sources run concurrently (the HTTP client keeps
 * one request per 2 s per host). One failing source never stops the others, and a failed source
 * writes nothing but its error.
 */

export type CountryRefreshResult = {
  code: string;
  startedAt: string;
  finishedAt: string;
  batches: BatchSummary[];
  sourcesOk: number;
  sourcesFailed: number;
  disagreements: number;
  error?: string;
};

type Fetched = { source: SourceRow; plans: NormalizedPlan[]; problems: AdapterProblem[]; failed: boolean };

const isFailure = (plans: unknown[], problems: AdapterProblem[]) => plans.length === 0 && problems.some((p) => p.level === "error");

export async function refreshCountry(
  sql: postgres.Sql,
  code: string,
  opts: { runId: number | null; freshness: FreshnessMap; now?: () => Date },
): Promise<CountryRefreshResult> {
  const startedAt = new Date().toISOString();
  const [row] = await sql`select code, name, slug, aliases, esimadvice_slug, source_slugs from countries where code = ${code}`;
  if (!row) throw new Error(`unknown country ${code}`);
  const country = countryRefFromRow({ ...row, code: String(row.code).trim() } as Parameters<typeof countryRefFromRow>[0]);
  await sql`update countries set last_refresh_attempt_at = now() where code = ${code}`;

  const sources = (await loadEnabledSources(sql)).filter((s) => !s.countries_served || s.countries_served.includes(code));
  const esimdataSources = sources.filter((s) => s.kind === "esimdata");
  const jobs: Promise<Fetched[]>[] = [];

  if (esimdataSources.length) {
    jobs.push(
      (async () => {
        const r = await fetchEsimdataCountry(code, esimdataSources.map((s) => s.source_ref));
        const allFailed = isFailure(r.plans, r.problems);
        return esimdataSources.map((s) => ({
          source: s,
          // Our provider slug, not esimdata's, goes on the plan.
          plans: r.plans.filter((p) => p.providerSlug === s.source_ref).map((p) => ({ ...p, providerSlug: s.provider_slug })),
          problems: r.problems,
          failed: allFailed,
        }));
      })(),
    );
  }

  for (const s of sources) {
    if (s.kind === "esimadvice") {
      if (!country.esimadvice) continue; // eSIMAdvice has no page for this country
      jobs.push(
        (async () => {
          const r = await fetchEsimadviceProviderCountry(s.source_ref, code, country.esimadvice, opts.freshness);
          const plans = r.plans.map((p) => ({ ...p, providerSlug: s.provider_slug }));
          return [{ source: s, plans, problems: r.problems, failed: isFailure(plans, r.problems) }];
        })(),
      );
    } else if (s.kind === "page") {
      jobs.push(
        (async () => {
          const r =
            s.source_ref === "custom"
              ? await fetchCustomPage(
                  { providerSlug: s.provider_slug, urlTemplate: s.country_url_template ?? null, config: s.config },
                  { code, slug: String(row.slug), sourceSlugs: (row.source_slugs ?? {}) as Record<string, string> },
                )
              : await fetchPageAdapter(s.source_ref as PageAdapterId, country);
          if (r.meta?.skipped) return []; // no confirmed page for this country
          const plans = r.plans.map((p) => ({ ...p, providerSlug: s.provider_slug }));
          return [{ source: s, plans, problems: r.problems, failed: isFailure(plans, r.problems) }];
        })(),
      );
    }
  }

  const settled = await Promise.allSettled(jobs);
  const batches: BatchSummary[] = [];
  let sourcesOk = 0, sourcesFailed = 0;
  for (const s of settled) {
    if (s.status === "rejected") {
      sourcesFailed++;
      batches.push({
        sourceId: -1, providerSlug: "?", kind: "?", plans: 0, changed: 0, confirmed: 0, held: 0, unchanged: 0, stale: 0,
        countDropped: false, failed: true, problems: [`error: ${(s.reason as Error)?.message ?? String(s.reason)}`],
      });
      continue;
    }
    for (const f of s.value) {
      try {
        // Keep only plans for this country (adapters are per country; this is a guard).
        const plans = f.plans.filter((p) => p.countryCode === code);
        batches.push(await writeBatch(sql, { runId: opts.runId, countryCode: code, source: f.source, plans, problems: f.problems, failed: f.failed }));
        if (f.failed) sourcesFailed++;
        else sourcesOk++;
      } catch (e) {
        sourcesFailed++;
        batches.push({
          sourceId: f.source.id, providerSlug: f.source.provider_slug, kind: f.source.kind, plans: f.plans.length,
          changed: 0, confirmed: 0, held: 0, unchanged: 0, stale: 0, countDropped: false, failed: true,
          problems: [`error: write failed: ${(e as Error).message}`],
        });
      }
    }
  }

  // Sources more than 5% apart on the same plan: review item (the public page shows "Sources disagree").
  let disagreements = 0;
  const offers = await loadCountryOffers(code, opts.now?.() ?? new Date(), sql);
  for (const o of offers.filter((x) => x.sourcesDisagree)) {
    disagreements++;
    await upsertReviewItem(sql, {
      kind: "sources_disagree",
      dedupeKey: `sources_disagree|${o.providerSlug}|${o.shapeKey}`,
      providerSlug: o.providerSlug,
      countryCode: code,
      planId: o.planId,
      details: {
        shown: { source: o.sourceKind, amountMinor: o.amountMinor, currency: o.currency, checkedAt: o.checkedAt },
        others: o.otherSources,
      },
    });
  }

  if (sourcesOk > 0) await sql`update countries set last_refreshed_at = now() where code = ${code}`;
  return { code, startedAt, finishedAt: new Date().toISOString(), batches, sourcesOk, sourcesFailed, disagreements };
}
