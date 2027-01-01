import type postgres from "postgres";
import { db } from "../db";
import { fetchCustomPage } from "../prices/adapters/custom-page";
import { fetchEsimadviceFreshness, fetchEsimadviceProviderCountry } from "../prices/adapters/esimadvice";
import { fetchEsimdataCountry } from "../prices/adapters/esimdata";
import { formatMinor } from "../prices/money";
import type { AdapterProblem, NormalizedPlan } from "../prices/types";
import { fillCountryTemplate } from "../site/buy-link";
import { sizeShort } from "../site/format";
import { recordPreview, type PreviewPlan } from "./store";

/**
 * "Test" in /admin: run a source for one country exactly as the refresh would, show the plans
 * beside the provider's live page, and keep a record so approval is tied to these settings.
 * Nothing is written to prices here.
 */

export type PreviewSource = {
  providerSlug: string;
  siteUrl: string;
  urlTemplate: string | null;
  kind: "esimdata" | "esimadvice" | "page";
  ref: string;
  config: Record<string, unknown>;
};

export type PreviewOutcome = { previewId: number; planCount: number; liveUrl: string | null; problems: AdapterProblem[]; sample: PreviewPlan[] };

function toSample(p: NormalizedPlan): PreviewPlan {
  const data = p.planType === "unlimited" ? "Unlimited" : p.dataMb ? `${sizeShort(p.dataMb)}${p.planType === "daily" ? " per day" : ""}` : (p.dataText ?? "?");
  return {
    name: p.name,
    data,
    days: p.validityDays,
    price: formatMinor(p.amountMinor, p.currency),
    priceText: p.priceText,
    sourceUrl: p.sourceUrl,
    checkedAt: p.checkedAt,
    coverage: p.scope === "country" ? "This country" : p.countriesCovered ? `${p.countriesCovered} countries` : (p.coverageLabel ?? p.scope),
  };
}

export async function runPreview(src: PreviewSource, countryCode: string, admin: string, sql: postgres.Sql = db()): Promise<PreviewOutcome> {
  const [row] = await sql`select code, slug, esimadvice_slug, source_slugs from countries where code = ${countryCode}`;
  if (!row) throw new Error("unknown country");
  const country = { code: String(row.code).trim(), slug: String(row.slug), sourceSlugs: (row.source_slugs ?? {}) as Record<string, string> };
  const liveUrl = (src.urlTemplate && fillCountryTemplate(src.urlTemplate, country)) || src.siteUrl;

  let plans: NormalizedPlan[] = [];
  let problems: AdapterProblem[] = [];
  if (src.kind === "esimdata") {
    const r = await fetchEsimdataCountry(country.code, [src.ref]);
    plans = r.plans.filter((p) => p.providerSlug === src.ref);
    problems = r.problems;
    if (!plans.length) problems.push({ level: "warn", message: `esimdata lists no plans from "${src.ref}" for ${country.code}. Check the name on esimdata.app/providers.` });
  } else if (src.kind === "esimadvice") {
    if (!row.esimadvice_slug) {
      problems.push({ level: "error", message: `eSIMAdvice has no page for ${country.code}; try another country.` });
    } else {
      const freshness = await fetchEsimadviceFreshness().catch(() => ({}));
      const r = await fetchEsimadviceProviderCountry(src.ref, country.code, row.esimadvice_slug, freshness);
      plans = r.plans;
      problems = r.problems;
      if (!plans.length) problems.push({ level: "warn", message: `eSIMAdvice lists no plans from "${src.ref}" for ${country.code}.` });
    }
  } else {
    const r = await fetchCustomPage({ providerSlug: src.providerSlug, urlTemplate: src.urlTemplate, config: src.config }, country);
    plans = r.plans;
    problems = r.problems;
    if (r.meta?.skipped) problems.push({ level: "error", message: `No page for ${country.code}: the template needs a slug this country doesn't have.` });
  }

  plans.sort((a, b) => a.planType.localeCompare(b.planType) || (a.dataMb ?? 1e9) - (b.dataMb ?? 1e9) || a.validityDays - b.validityDays);
  const sample = plans.slice(0, 50).map(toSample);
  const previewId = await recordPreview(
    {
      providerSlug: src.providerSlug, kind: src.kind, sourceRef: src.ref, config: src.config, urlTemplate: src.urlTemplate,
      countryCode: country.code, liveUrl, planCount: plans.length, problems, sample, createdBy: admin,
    },
    sql,
  );
  return { previewId, planCount: plans.length, liveUrl, problems, sample };
}
