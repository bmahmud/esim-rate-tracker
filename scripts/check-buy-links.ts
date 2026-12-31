/**
 * Check that each provider's buy link for each Phase 1 country lands on that
 * provider's page for that country. Writes data/raw/links-latest.json and
 * rebuilds docs/coverage.md.
 *
 * Link order (SPEC): exact plan → provider country page → homepage.
 * For esimdata providers the provider's own deep link comes from
 * GET /api/v1/plans/{id} (`url`). We never fetch esimdata's /go/ redirects.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";
import { countryByCode, type CountryRef } from "../src/lib/prices/countries";
import { PROVIDERS, type ProviderSeed } from "../src/lib/prices/providers.seed";
import { fetchEsimdataPlanDetail } from "../src/lib/prices/adapters/esimdata";
import { politeFetch } from "../src/lib/prices/http";
import { robotsAllows } from "../src/lib/prices/robots";
import type { ProbeFile } from "./probe-prices";
import { buildCoverageReport, type LinkCheck } from "./report-coverage";

const RAW = path.join(process.cwd(), "data", "raw");

function fillTemplate(t: string, c: CountryRef): string {
  return t
    .replace("{slug}", c.slugs.generic)
    .replace("{longname}", c.slugs.longname ?? c.slugs.generic)
    .replace("{esimio}", c.slugs.esimio ?? c.slugs.generic)
    .replace("{blueesim}", c.slugs.blueesim ?? c.slugs.generic)
    .replace("{simoptions}", c.slugs.simoptions ?? c.slugs.generic)
    .replace("{breeze}", c.slugs.breeze ?? c.slugs.generic);
}

/** Does the page look like this country's page? URL slug, or title/h1/og:title naming it. */
export function pageNamesCountry(finalUrl: string, html: string, c: CountryRef): boolean {
  const names = [c.name, ...c.aliases].map((s) => s.toLowerCase());
  const slugs = [c.slugs.generic, c.esimadvice, c.slugs.esimio, c.slugs.blueesim, c.slugs.simoptions, c.slugs.breeze, c.name.toLowerCase().replace(/\s+/g, "-")]
    .filter(Boolean)
    .map((s) => s!.toLowerCase());
  const urlPath = decodeURIComponent(new URL(finalUrl).pathname + new URL(finalUrl).search).toLowerCase();
  if (slugs.some((s) => new RegExp(`(^|[/_=-])${s}([/_?&.-]|$)`).test(urlPath))) return true;
  const $ = cheerio.load(html);
  const heads = [$("title").text(), $("h1").first().text(), $('meta[property="og:title"]').attr("content") ?? ""].join(" ").toLowerCase();
  return names.some((n) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(heads));
}

async function checkUrl(provider: string, c: CountryRef, url: string, method: LinkCheck["method"], extraNote = ""): Promise<LinkCheck> {
  const base: LinkCheck = { provider, country: c.code, url, method, status: null, finalUrl: null, landsOnCountry: null, note: extraNote };
  const rb = await robotsAllows(url);
  if (!rb.allowed) return { ...base, note: `${extraNote} not fetched: ${rb.reason}`.trim() };
  try {
    const res = await politeFetch(url, { headers: { Accept: "text/html" }, ttlMs: 6 * 3600_000 });
    const out = { ...base, status: res.status, finalUrl: res.finalUrl };
    if (res.status !== 200) return { ...out, note: `${extraNote} HTTP ${res.status}: needs a browser check`.trim() };
    if (new URL(res.finalUrl).host.replace(/^www\./, "") !== new URL(url).host.replace(/^www\./, "")) {
      return { ...out, landsOnCountry: false, note: `${extraNote} redirected off-site to ${new URL(res.finalUrl).host}`.trim() };
    }
    if (method === "homepage") return { ...out, landsOnCountry: false, note: `${extraNote} homepage only (no country page)`.trim() };
    const ok = pageNamesCountry(res.finalUrl, res.body, c);
    return { ...out, landsOnCountry: ok, note: ok ? extraNote : `${extraNote} page does not name ${c.name}`.trim() };
  } catch (e) {
    return { ...base, note: `${extraNote} ${(e as Error).message}`.trim() };
  }
}

async function linkFor(pv: ProviderSeed, c: CountryRef, probe: ProbeFile | null): Promise<LinkCheck> {
  if (pv.countriesServed && !pv.countriesServed.includes(c.code)) {
    return { provider: pv.slug, country: c.code, url: pv.site, method: "homepage", status: null, finalUrl: null, landsOnCountry: null, note: "not sold in this country" };
  }
  if (pv.source.kind === "esimdata") {
    const pc = probe?.countries.find((x) => x.code === c.code);
    // Try country-scope plans first, then others; accept a deep link only if it lands on this country.
    const own = (pc?.esimdata.plans ?? []).filter((p) => p.providerSlug === pv.slug);
    const plans = [...own.filter((p) => p.scope === "country"), ...own.filter((p) => p.scope !== "country")].slice(0, 3);
    let lastBad: LinkCheck | null = null;
    for (const plan of plans) {
      try {
        const d = await fetchEsimdataPlanDetail(plan.sourcePlanId);
        if (!d.plan.url || /esimdata\.app$/.test(new URL(d.plan.url).host)) continue;
        const r = await checkUrl(pv.slug, c, d.plan.url, "esimdata-detail", `plan ${plan.sourcePlanId}`);
        if (r.landsOnCountry || r.landsOnCountry === null) return r;
        lastBad = r;
      } catch (e) {
        lastBad = { provider: pv.slug, country: c.code, url: "", method: "esimdata-detail", status: null, finalUrl: null, landsOnCountry: null, note: `esimdata detail failed: ${(e as Error).message}` };
      }
    }
    if (lastBad && !pv.countryUrlTemplate) return lastBad;
  }
  if (pv.source.kind === "page") {
    const pc = probe?.countries.find((x) => x.code === c.code);
    const pg = pc?.pages[pv.slug];
    if (pg?.plans.length) {
      const url = pg.plans[0].sourceUrl;
      return checkUrl(pv.slug, c, url, "page", `${pg.plans.length} plans read from this page`);
    }
  }
  if (pv.countryUrlTemplate) return checkUrl(pv.slug, c, fillTemplate(pv.countryUrlTemplate, c), "template", pv.templateVerified ? "" : "candidate template");
  return checkUrl(pv.slug, c, pv.site, "homepage");
}

async function main() {
  let probe: ProbeFile | null = null;
  try {
    probe = JSON.parse(await readFile(path.join(RAW, "probe-latest.json"), "utf8"));
  } catch {
    console.warn("No probe file; esimdata deep links will be skipped.");
  }
  const codes = probe?.countries.map((c) => c.code) ?? ["JP", "TR", "SA", "AE", "BS", "US"];
  const out: LinkCheck[] = [];
  for (const code of codes) {
    const c = countryByCode(code);
    for (const pv of PROVIDERS) {
      const r = await linkFor(pv, c, probe);
      out.push(r);
      console.log(`${code} ${pv.slug.padEnd(11)} ${r.landsOnCountry === true ? "OK  " : r.landsOnCountry === false ? "BAD " : "??  "} ${r.method.padEnd(15)} ${r.status ?? "-"} ${r.finalUrl ?? r.url} ${r.note}`);
    }
  }
  await writeFile(path.join(RAW, "links-latest.json"), JSON.stringify(out, null, 1));
  await buildCoverageReport();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
