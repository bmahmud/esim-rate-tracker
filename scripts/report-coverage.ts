/**
 * Build docs/coverage.md from data/raw/{probe,links,verify}-latest.json.
 *   npm run prices:report
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { countryByCode } from "../src/lib/prices/countries";
import { PROVIDERS, type ProviderSeed } from "../src/lib/prices/providers.seed";
import { formatMinor, relativeDiff } from "../src/lib/prices/money";
import type { NormalizedPlan } from "../src/lib/prices/types";
import type { ProbeFile, ProbeCountry } from "./probe-prices";

const RAW = path.join(process.cwd(), "data", "raw");
const OUT = path.join(process.cwd(), "docs", "coverage.md");

export type LinkCheck = {
  provider: string;
  country: string;
  url: string;
  method: "esimdata-detail" | "template" | "page" | "homepage";
  status: number | null;
  finalUrl: string | null;
  landsOnCountry: boolean | null;
  note: string;
};

export type LiveCheck = {
  provider: string;
  country: string;
  planId: string;
  planLabel: string;
  source: string;
  sourcePriceText: string;
  sourceAmountMinor: number;
  currency: string;
  sourceCheckedAt: string;
  pageUrl: string;
  liveText: string | null;
  liveAmountMinor: number | null;
  result: "match" | "mismatch" | "unverified";
  reason: string;
  screenshot: string | null;
};

async function readJson<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(RAW, name), "utf8")) as T;
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const day = (iso: string) => iso.slice(0, 16).replace("T", " ") + " UTC";

function ageHours(iso: string, now: number) {
  return (now - Date.parse(iso)) / 3_600_000;
}

function freshnessLabel(iso: string, now: number) {
  const h = ageHours(iso, now);
  if (h <= 72) return `${Math.round(h)} h`;
  if (h <= 168) return `${(h / 24).toFixed(1)} d (may have changed)`;
  return `${Math.round(h / 24)} d (too old: hidden)`;
}

type ProviderCountryRow = {
  provider: ProviderSeed;
  country: string;
  sourceUsed: string;
  plans: NormalizedPlan[];
  problems: string[];
  oldest: string | null;
  newest: string | null;
};

/** eSIMAdvice copy kept as cross-check / backup for a provider whose main source is something else. */
function backupSlug(pv: ProviderSeed): string | null {
  const s = pv.source;
  return (s.kind === "esimdata" || s.kind === "page") && s.esimadviceSlug ? s.esimadviceSlug : null;
}

type LiveTally = { m: number; mm: number; uv: number; verified: boolean };
function tally(lv: LiveCheck[]): LiveTally {
  const m = lv.filter((x) => x.result === "match").length;
  const mm = lv.filter((x) => x.result === "mismatch").length;
  const uv = lv.filter((x) => x.result === "unverified").length;
  return { m, mm, uv, verified: m >= 3 && mm === 0 && uv === 0 };
}

function pickSource(pv: ProviderSeed, pc: ProbeCountry, probe: ProbeFile, backupVerified: boolean): ProviderCountryRow {
  const row: ProviderCountryRow = { provider: pv, country: pc.code, sourceUsed: "", plans: [], problems: [], oldest: null, newest: null };
  const src = pv.source;
  if (src.kind === "esimdata") {
    const ed = pc.esimdata.plans.filter((p) => p.providerSlug === src.slug);
    const cov = pc.esimdata.coverage[src.slug];
    const unknown = cov?.unknown.length ?? 16;
    const ea = src.esimadviceSlug ? pc.esimadvice[src.esimadviceSlug] : undefined;
    const eaAge = src.esimadviceSlug ? probe.freshness[src.esimadviceSlug]?.ageDays ?? null : null;
    row.plans = ed;
    if (unknown === 0) {
      row.sourceUsed = "esimdata (all 16 grid tiers known)";
    } else if (ea && ea.plans.length && eaAge !== null && eaAge <= 7) {
      row.sourceUsed = backupVerified
        ? `esimdata + eSIMAdvice backup (${unknown}/16 tiers not reachable in esimdata)`
        : `esimdata, partial (${unknown}/16 tiers not reachable); eSIMAdvice backup has ${ea.plans.length} plans, unpublished until verified`;
      if (backupVerified) row.plans = [...ed, ...ea.plans];
    } else {
      row.sourceUsed = `esimdata, partial (${unknown}/16 tiers not reachable${src.esimadviceSlug ? "" : "; no eSIMAdvice copy"})`;
    }
    if (ea?.problems.length) row.problems.push(...ea.problems.map((p) => `eSIMAdvice: ${p.message}`));
  } else if (src.kind === "esimadvice") {
    const ea = pc.esimadvice[src.slug];
    row.sourceUsed = `eSIMAdvice (synced ${probe.freshness[src.slug]?.lastSyncedUtc ?? "?"})`;
    row.plans = ea?.plans ?? [];
    row.problems.push(...(ea?.problems ?? []).map((p) => p.message));
  } else if (src.kind === "page") {
    const pg = pc.pages[pv.slug];
    if (!pg) {
      row.sourceUsed = pv.countriesServed && !pv.countriesServed.includes(pc.code) ? "not sold here" : "page adapter (not run)";
    } else {
      row.sourceUsed = `page adapter (${src.adapter})`;
      row.plans = pg.plans;
      row.problems.push(...pg.problems.map((p) => p.message));
    }
  } else if (src.kind === "investigate") {
    row.sourceUsed = `not tracked: ${src.note}`;
  } else {
    row.sourceUsed = `link only: ${src.note}`;
  }
  const times = row.plans.map((p) => p.checkedAt).sort();
  row.oldest = times[0] ?? null;
  row.newest = times[times.length - 1] ?? null;
  return row;
}

function planKey(p: NormalizedPlan) {
  return [p.providerSlug, p.planType, p.dataMb ?? "unl", p.validityDays, p.scope, p.countriesCovered ?? ""].join("|");
}

function planLabel(p: NormalizedPlan) {
  const data =
    p.planType === "unlimited" ? "Unlimited" :
    p.planType === "daily" ? `${p.dataMb} MB/day` :
    p.dataMb! >= 1024 ? `${+(p.dataMb! / 1024).toFixed(2)} GB` : `${p.dataMb} MB`;
  const scope = p.scope === "country" ? "" : ` (${p.scope}${p.countriesCovered ? ` ${p.countriesCovered}` : ""})`;
  return `${data} / ${p.validityDays} d${scope}`;
}

export async function buildCoverageReport() {
  const probe = await readJson<ProbeFile>("probe-latest.json");
  if (!probe) {
    console.error("No data/raw/probe-latest.json. Run npm run prices:probe first.");
    return;
  }
  const links = (await readJson<LinkCheck[]>("links-latest.json")) ?? [];
  const live = (await readJson<LiveCheck[]>("verify-latest.json")) ?? [];
  const now = Date.parse(probe.finishedAt);
  const L: string[] = [];

  L.push("# Phase 1 price coverage");
  L.push("");
  L.push(`Generated ${day(new Date().toISOString())} from a probe run between ${day(probe.startedAt)} and ${day(probe.finishedAt)}.`);
  L.push("Ages below are measured from the end of the probe run.");
  L.push("");
  L.push("Sources: [esimdata.app](https://esimdata.app) API and [eSIMAdvice](https://esimadvice.com) API (CC BY 4.0), plus our own page adapters.");
  L.push("Regenerate with `npm run prices:probe`, `npm run prices:links`, `npm run prices:verify`, `npm run prices:report`.");
  L.push("");

  // ---------- Summary ----------
  const liveOf = (pv: ProviderSeed, backup: boolean) =>
    live.filter((x) => x.provider === pv.slug && (backupSlug(pv) ? (x.source === "esimadvice") === backup : !backup));
  const backupTally: Record<string, LiveTally> = {};
  for (const pv of PROVIDERS) if (backupSlug(pv)) backupTally[pv.slug] = tally(liveOf(pv, true));
  const rows: ProviderCountryRow[] = [];
  for (const pc of probe.countries) for (const pv of PROVIDERS) rows.push(pickSource(pv, pc, probe, backupTally[pv.slug]?.verified ?? false));

  L.push("## Summary by provider");
  L.push("");
  L.push("Status rules: **verified** = every live comparison matched (at least 3). **mismatch** = at least one live price differed. **unverified** = we could not read the live price, so the provider stays unpublished. **no data** = the source returned no plans for these countries.");
  L.push("The eSIMAdvice backup is judged separately on its own live comparisons and stays unpublished until it is verified. Plan counts below exclude an unverified backup.");
  L.push("");
  L.push("| Provider | Price source | Countries with plans | Plans | Oldest / newest check | Buy links OK | Live: match / mismatch / unverified | Status | eSIMAdvice backup (live m / mm / uv) |");
  L.push("|---|---|---|---|---|---|---|---|---|");
  const statusOf: Record<string, string> = {};
  for (const pv of PROVIDERS) {
    const r = rows.filter((x) => x.provider.slug === pv.slug);
    const withPlans = r.filter((x) => x.plans.length);
    const nPlans = r.reduce((a, x) => a + x.plans.length, 0);
    const times = r.flatMap((x) => x.plans.map((p) => p.checkedAt)).sort();
    const lk = links.filter((x) => x.provider === pv.slug);
    const lkOk = lk.filter((x) => x.landsOnCountry).length;
    const lv = liveOf(pv, false);
    const { m, mm, uv } = tally(lv);
    let status: string;
    if (pv.source.kind === "link-only") status = "link only";
    else if (pv.source.kind === "investigate") status = "link only (no reliable source)";
    else if (!nPlans && r.some((x) => x.problems.some((m) => /bot protection/.test(m)))) status = "blocked by bot protection: link only";
    else if (!nPlans) status = "no data";
    else if (mm) status = "**mismatch: unpublished**";
    else if (m >= 3 && uv === 0) status = "verified";
    else if (m >= 3) status = `partly verified (${uv} unverified): unpublished`;
    else if (pv.publishWithoutLiveCheck) status = `published without live check (owner decision ${pv.publishWithoutLiveCheck.decidedOn}; freshness rules apply)`;
    else status = "unverified: unpublished";
    statusOf[pv.slug] = status;
    const srcName =
      pv.source.kind === "esimdata" ? `esimdata${pv.source.esimadviceSlug ? " (+eSIMAdvice)" : ""}` :
      pv.source.kind === "esimadvice" ? "eSIMAdvice" :
      pv.source.kind === "page" ? `page: ${pv.source.adapter}${pv.source.esimadviceSlug ? " (+eSIMAdvice)" : ""}` : pv.source.kind;
    const bt = backupTally[pv.slug];
    const backupText = !bt ? "-" : `${bt.verified ? "verified" : bt.mm ? "**mismatch: unpublished**" : "unpublished"} (${bt.m} / ${bt.mm} / ${bt.uv})`;
    if (bt) statusOf[pv.slug] += `; eSIMAdvice backup: ${bt.verified ? "verified" : "unpublished"}`;
    L.push(`| ${pv.name} | ${srcName} | ${withPlans.length}/${probe.countries.length} | ${nPlans} | ${times.length ? `${freshnessLabel(times[0], now)} / ${freshnessLabel(times[times.length - 1], now)}` : "-"} | ${lk.length ? `${lkOk}/${lk.length}` : "-"} | ${lv.length ? `${m} / ${mm} / ${uv}` : "not run"} | ${status} | ${backupText} |`);
  }
  L.push("");

  // ---------- Per country ----------
  for (const pc of probe.countries) {
    const c = countryByCode(pc.code);
    L.push(`## ${c.name} (${c.code})`);
    L.push("");
    const grid = pc.esimdata.slices.filter((s) => /best-per-provider$/.test(s.label));
    const trunc = grid.filter((s) => s.truncated).length;
    L.push(`esimdata: ${pc.esimdata.slices.length} queries, catalogue updated ${pc.esimdata.dataUpdatedAt ? day(pc.esimdata.dataUpdatedAt) : "?"}. ${trunc}/${grid.length} grid-tier queries were truncated at 50 results (more providers matched than were returned).`);
    L.push("");
    L.push("| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |");
    L.push("|---|---|---|---|---|---|");
    for (const r of rows.filter((x) => x.country === pc.code)) {
      const lk = links.find((x) => x.provider === r.provider.slug && x.country === pc.code);
      const lkText = lk ? `${lk.landsOnCountry ? "OK" : lk.landsOnCountry === false ? "**wrong/failed**" : "?"} (${lk.method}) ${lk.note ? esc(lk.note) : ""}` : "-";
      const probs = r.problems.length ? `${r.problems.length}: ${esc(r.problems[0]).slice(0, 140)}` : "";
      L.push(`| ${r.provider.name} | ${esc(r.sourceUsed)} | ${r.plans.length} | ${r.oldest ? `${freshnessLabel(r.oldest, now)} / ${freshnessLabel(r.newest!, now)}` : "-"} | ${lkText} | ${probs} |`);
    }
    L.push("");
  }

  // ---------- Cross-source ----------
  L.push("## Main source vs eSIMAdvice (same plan, both sources)");
  L.push("");
  L.push("Same provider, plan type, data, validity and scope; cheapest price per source. Over 5% apart means \"Sources disagree\".");
  L.push("Different currencies are listed but not compared: eSIMAdvice returns USD only, possibly converted.");
  L.push("");
  L.push("| Country | Provider | Plan | Main source | eSIMAdvice | Diff | Note |");
  L.push("|---|---|---|---|---|---|---|");
  let crossCount = 0, disagree = 0;
  for (const pc of probe.countries) {
    const edBy = new Map<string, NormalizedPlan>();
    for (const p of [...pc.esimdata.plans, ...Object.values(pc.pages).flatMap((r) => r.plans)]) {
      const k = planKey(p);
      if (!edBy.has(k) || edBy.get(k)!.amountMinor > p.amountMinor) edBy.set(k, p);
    }
    const eaBy = new Map<string, NormalizedPlan>();
    for (const r of Object.values(pc.esimadvice)) for (const p of r.plans) {
      const k = planKey(p);
      if (!eaBy.has(k) || eaBy.get(k)!.amountMinor > p.amountMinor) eaBy.set(k, p);
    }
    for (const [k, a] of edBy) {
      const b = eaBy.get(k);
      if (!b) continue;
      crossCount++;
      if (a.currency !== b.currency) {
        L.push(`| ${pc.code} | ${a.providerSlug} | ${planLabel(a)} | ${formatMinor(a.amountMinor, a.currency)} | ${formatMinor(b.amountMinor, b.currency)} | - | different currency |`);
        continue;
      }
      const d = relativeDiff(a.amountMinor, b.amountMinor);
      if (d > 0.05) {
        disagree++;
        L.push(`| ${pc.code} | ${a.providerSlug} | ${planLabel(a)} | ${formatMinor(a.amountMinor, a.currency)} (${day(a.checkedAt)}) | ${formatMinor(b.amountMinor, b.currency)} (${day(b.checkedAt)}) | ${(d * 100).toFixed(1)}% | **sources disagree** |`);
      }
    }
  }
  L.push("");
  L.push(`${crossCount} plans were found in both sources; ${disagree} differ by more than 5% (listed above, plus any currency mismatches).`);
  L.push("");

  // ---------- Live ----------
  L.push("## Live comparison with provider pages");
  L.push("");
  if (!live.length) {
    L.push("Not run yet (`npm run prices:verify`).");
  } else {
    L.push("Each row compares one stored price with the price read from the provider's own page in a real browser (Playwright, read-only). \"unverified\" means the live price could not be read reliably; it is not counted as a match.");
    L.push("");
    L.push("| Provider | Country | Plan | Source price (source, checked) | Live price text | Result | Page |");
    L.push("|---|---|---|---|---|---|---|");
    for (const v of live) {
      L.push(`| ${v.provider} | ${v.country} | ${esc(v.planLabel)} | ${esc(v.sourcePriceText)} (${v.source}, ${day(v.sourceCheckedAt)}) | ${v.liveText ? esc(v.liveText).slice(0, 120) : "-"} | ${v.result === "match" ? "match" : v.result === "mismatch" ? "**MISMATCH**" : "unverified"}${v.reason ? `: ${esc(v.reason)}` : ""} | [link](${v.pageUrl}) |`);
    }
  }
  L.push("");

  // ---------- Problems ----------
  L.push("## Adapter problems (full list)");
  L.push("");
  for (const pc of probe.countries) {
    const all = [
      ...pc.esimdata.problems.map((p) => `esimdata: ${p.message}`),
      ...Object.entries(pc.esimadvice).flatMap(([s, r]) => r.problems.map((p) => `eSIMAdvice ${s}: ${p.message}`)),
      ...Object.entries(pc.pages).flatMap(([s, r]) => r.problems.map((p) => `page ${s}: ${p.message}`)),
    ];
    if (!all.length) continue;
    L.push(`**${pc.code}**`);
    L.push("");
    for (const a of all.slice(0, 60)) L.push(`- ${esc(a)}`);
    if (all.length > 60) L.push(`- …and ${all.length - 60} more`);
    L.push("");
  }

  L.push("## Publishing decision");
  L.push("");
  L.push("A provider is published only when its status is **verified**, or when the owner chose to publish it without a live check (marked below; those prices are labelled as not checked on the live site and still follow the freshness rules). Everything else stays unpublished until fixed, or is shown as link-only (\"Price not tracked. Check on {provider}.\").");
  L.push("");
  for (const pv of PROVIDERS) L.push(`- ${pv.name}: ${statusOf[pv.slug]}`);
  L.push("");

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, L.join("\n"));
  console.log(`Wrote ${OUT}`);
}

if (process.argv[1] && /report-coverage\.ts$/.test(process.argv[1])) {
  buildCoverageReport().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

