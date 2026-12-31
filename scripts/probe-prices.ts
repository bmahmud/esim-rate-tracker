/**
 * Phase 1 probe: run every adapter for the Phase 1 countries and save the raw
 * results to data/raw/probe-latest.json (gitignored). Then build docs/coverage.md.
 *
 *   npm run prices:probe            # all countries
 *   npm run prices:probe -- JP AE   # some countries
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PHASE1_COUNTRIES } from "../src/lib/prices/countries";
import { PROVIDERS } from "../src/lib/prices/providers.seed";
import { fetchEsimdataCountry, type ProviderTierCoverage, type SliceStat } from "../src/lib/prices/adapters/esimdata";
import { fetchEsimadviceFreshness, fetchEsimadviceProviderCountry, type FreshnessMap } from "../src/lib/prices/adapters/esimadvice";
import { fetchPageAdapter } from "../src/lib/prices/adapters/pages";
import type { AdapterProblem, NormalizedPlan } from "../src/lib/prices/types";
import { buildCoverageReport } from "./report-coverage";

export type ProbeCountry = {
  code: string;
  esimdata: { plans: NormalizedPlan[]; problems: AdapterProblem[]; slices: SliceStat[]; coverage: Record<string, ProviderTierCoverage>; dataUpdatedAt: string | null };
  esimadvice: Record<string, { plans: NormalizedPlan[]; problems: AdapterProblem[] }>;
  pages: Record<string, { plans: NormalizedPlan[]; problems: AdapterProblem[]; meta?: Record<string, unknown> }>;
};

export type ProbeFile = { startedAt: string; finishedAt: string; freshness: FreshnessMap; countries: ProbeCountry[] };

export const RAW_DIR = path.join(process.cwd(), "data", "raw");
export const PROBE_FILE = path.join(RAW_DIR, "probe-latest.json");

async function main() {
  const wanted = process.argv.slice(2).map((s) => s.toUpperCase());
  const countries = PHASE1_COUNTRIES.filter((c) => !wanted.length || wanted.includes(c.code));
  const startedAt = new Date().toISOString();

  const esimdataSlugs = PROVIDERS.flatMap((p) => (p.source.kind === "esimdata" ? [p.source.slug] : []));
  // eSIMAdvice: cross-check/fallback for esimdata providers that have a slug there, plus its own providers.
  const esimadviceSlugs = PROVIDERS.flatMap((p) =>
    p.source.kind === "esimadvice" ? [p.source.slug] :
    (p.source.kind === "esimdata" || p.source.kind === "page") && p.source.esimadviceSlug ? [p.source.esimadviceSlug] : [],
  );

  let freshness: FreshnessMap = {};
  try {
    freshness = await fetchEsimadviceFreshness();
  } catch (e) {
    console.error("eSIMAdvice freshness failed:", (e as Error).message);
  }

  const out: ProbeCountry[] = [];
  for (const c of countries) {
    console.log(`\n=== ${c.name} (${c.code})`);
    const ed = await fetchEsimdataCountry(c.code, esimdataSlugs);
    console.log(`esimdata: ${ed.plans.length} tracked-provider plans, ${ed.meta.slices.length} slices, ${ed.problems.length} problems`);

    const ea: ProbeCountry["esimadvice"] = {};
    for (const slug of esimadviceSlugs) {
      const r = await fetchEsimadviceProviderCountry(slug, c.code, c.esimadvice, freshness);
      ea[slug] = { plans: r.plans, problems: r.problems };
      console.log(`eSIMAdvice ${slug}: ${r.plans.length} plans${r.problems.length ? `, ${r.problems.length} problems` : ""}`);
    }

    const pages: ProbeCountry["pages"] = {};
    for (const p of PROVIDERS) {
      if (p.source.kind !== "page") continue;
      if (p.countriesServed && !p.countriesServed.includes(c.code)) continue;
      const r = await fetchPageAdapter(p.source.adapter, c);
      pages[p.slug] = { plans: r.plans, problems: r.problems, meta: r.meta };
      console.log(`page ${p.slug}: ${r.plans.length} plans${r.problems.length ? `, ${r.problems.length} problems` : ""}`);
    }

    out.push({
      code: c.code,
      esimdata: { plans: ed.plans, problems: ed.problems, slices: ed.meta.slices, coverage: ed.meta.coverage, dataUpdatedAt: ed.meta.dataUpdatedAt },
      esimadvice: ea,
      pages,
    });
  }

  const file: ProbeFile = { startedAt, finishedAt: new Date().toISOString(), freshness, countries: out };
  await mkdir(RAW_DIR, { recursive: true });
  // Merge with countries from earlier runs that were not re-probed.
  let merged = file;
  try {
    const prev = JSON.parse(await (await import("node:fs/promises")).readFile(PROBE_FILE, "utf8")) as ProbeFile;
    const codes = new Set(out.map((x) => x.code));
    merged = { ...file, countries: [...prev.countries.filter((x) => !codes.has(x.code)), ...out] };
  } catch {
    /* first run */
  }
  await writeFile(PROBE_FILE, JSON.stringify(merged, null, 1));
  console.log(`\nSaved ${PROBE_FILE}`);
  await buildCoverageReport();
}

if (process.argv[1] && /probe-prices\.ts$/.test(process.argv[1])) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
