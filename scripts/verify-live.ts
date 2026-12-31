/**
 * Compare stored prices with the provider's live page in a real browser.
 * Read-only: no clicks on buy buttons, no logins, no challenge bypass, robots.txt respected.
 * Writes data/raw/verify-latest.json (+ screenshots in data/raw/verify/) and rebuilds docs/coverage.md.
 *
 *   npm run prices:verify               # all priced providers
 *   npm run prices:verify -- airalo     # some providers
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";
import { countryByCode } from "../src/lib/prices/countries";
import { PROVIDERS, type ProviderSeed } from "../src/lib/prices/providers.seed";
import { fetchEsimdataPlanDetail } from "../src/lib/prices/adapters/esimdata";
import { robotsAllows } from "../src/lib/prices/robots";
import { formatMinor } from "../src/lib/prices/money";
import { judgeLiveBlock, type TextRun } from "../src/lib/prices/live-reading";
import type { NormalizedPlan } from "../src/lib/prices/types";
import type { ProbeFile } from "./probe-prices";
import { buildCoverageReport, type LinkCheck, type LiveCheck } from "./report-coverage";

const RAW = path.join(process.cwd(), "data", "raw");
const SHOTS = path.join(RAW, "verify");
const PER_PROVIDER = 3;

type Target = { plan: NormalizedPlan; url: string; urlKind: string };

function dataPattern(p: NormalizedPlan): string {
  if (p.planType === "unlimited") return "unlimited";
  const mb = p.dataMb!;
  const gb = mb / 1024;
  const size = Number.isInteger(gb) || mb >= 1024 ? `\\b${+gb.toFixed(2)}\\s?GB` : `${mb}\\s?MB`;
  return p.planType === "daily" ? `\\b${size}\\s?(?:/|per|a)\\s?day|daily\\s?${size}` : size;
}
function daysPattern(p: NormalizedPlan): string {
  return `\\b${p.validityDays}[\\s-]?(?:days?|d)\\b`;
}

/** Choose plans to check: country-scope first, spread over countries, mid sizes. */
function choosePlans(plans: NormalizedPlan[], n: number): NormalizedPlan[] {
  const score = (p: NormalizedPlan) =>
    (p.scope === "country" ? 0 : 10) + (p.planType === "fixed" ? 0 : 3) + (p.dataMb && p.dataMb >= 1024 && p.dataMb <= 10240 ? 0 : 2);
  const sorted = [...plans].sort((a, b) => score(a) - score(b));
  const out: NormalizedPlan[] = [];
  const usedCountries = new Set<string>();
  for (const p of sorted) {
    if (out.length >= n) break;
    if (usedCountries.has(p.countryCode)) continue;
    out.push(p);
    usedCountries.add(p.countryCode);
  }
  for (const p of sorted) {
    if (out.length >= n) break;
    if (!out.includes(p)) out.push(p);
  }
  return out;
}

async function targetsFor(pv: ProviderSeed, probe: ProbeFile, links: LinkCheck[]): Promise<Target[]> {
  const src = pv.source;
  const all = probe.countries.flatMap((pc) => {
    if (src.kind === "esimdata") return pc.esimdata.plans.filter((p) => p.providerSlug === src.slug);
    if (src.kind === "esimadvice") return pc.esimadvice[src.slug]?.plans ?? [];
    if (src.kind === "page") return pc.pages[pv.slug]?.plans ?? [];
    return [];
  });
  const extra =
    src.kind === "esimdata" && src.esimadviceSlug
      ? probe.countries.flatMap((pc) => pc.esimadvice[src.esimadviceSlug!]?.plans ?? [])
      : [];
  const targets: Target[] = [];
  const add = async (p: NormalizedPlan) => {
    if (p.source === "esimdata") {
      try {
        const d = await fetchEsimdataPlanDetail(p.sourcePlanId);
        if (d.plan.url && !/esimdata\.app/.test(d.plan.url)) {
          targets.push({ plan: p, url: d.plan.url, urlKind: "provider deep link (esimdata detail)" });
          return;
        }
      } catch {
        /* fall through */
      }
    }
    if (p.source.startsWith("page:")) {
      targets.push({ plan: p, url: p.sourceUrl, urlKind: "provider country page" });
      return;
    }
    const lk = links.find((l) => l.provider === pv.slug && l.country === p.countryCode && l.landsOnCountry);
    targets.push({ plan: p, url: lk?.finalUrl ?? lk?.url ?? pv.site, urlKind: lk ? `verified country link (${lk.method})` : "homepage (no verified country link)" });
  };
  for (const p of choosePlans(all, PER_PROVIDER)) await add(p);
  // Providers that use eSIMAdvice as cross-check/fallback: also test 2 eSIMAdvice prices.
  for (const p of choosePlans(extra, 2)) await add(p);
  return targets;
}

type PageReading = { cardText: string | null; runs: TextRun[]; blocked: string | null; title: string };

/** Find the smallest visible block that shows this plan's size, a validity and a price; return its text runs. */
async function readCard(page: Page, dataRe: string, daysRe: string): Promise<PageReading> {
  return page.evaluate(
    ({ dataRe, daysRe }) => {
      const title = document.title;
      const body = document.body?.innerText ?? "";
      if (/just a moment|verify you are human|access denied|captcha/i.test(title + " " + body.slice(0, 500))) {
        return { cardText: null, runs: [], blocked: "bot protection or access block", title };
      }
      const dRe = new RegExp(dataRe, "i");
      const vRe = new RegExp(daysRe, "i");
      const pRe = /(?:US\$|\$|€|£|USD|EUR|GBP|AED|AUD)\s?\d|\d\s?(?:USD|EUR|GBP|AED|AUD|€)/;
      let best: HTMLElement | null = null;
      let bestLen = Infinity;
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
        if (el.offsetParent === null && getComputedStyle(el).position !== "fixed") continue;
        const t = el.innerText;
        if (!t || t.length > 1500 || t.length >= bestLen) continue;
        if (dRe.test(t) && vRe.test(t) && pRe.test(t)) {
          best = el;
          bestLen = t.length;
        }
      }
      if (!best) return { cardText: null, runs: [], blocked: null, title };
      const runs: { text: string; struck: boolean }[] = [];
      const walker = document.createTreeWalker(best, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const parent = (n as Text).parentElement!;
        if (parent.offsetParent === null && getComputedStyle(parent).position !== "fixed") continue;
        let struck = false;
        for (let a: HTMLElement | null = parent; a && a !== best.parentElement; a = a.parentElement) {
          if (/^(DEL|S|STRIKE)$/.test(a.tagName) || getComputedStyle(a).textDecorationLine.includes("line-through")) {
            struck = true;
            break;
          }
        }
        const text = (n as Text).textContent ?? "";
        const last = runs[runs.length - 1];
        if (last && last.struck === struck) last.text += " " + text;
        else runs.push({ text, struck });
      }
      return { cardText: best.innerText.replace(/\s+/g, " ").trim(), runs, blocked: null, title };
    },
    { dataRe, daysRe },
  );
}

/** Tabs that switch which plan type is listed. Clicking these is read-only. Never buy/checkout buttons. */
const TAB_LABELS: Record<string, RegExp> = {
  fixed: /^(fixed data|data plans?|data only|standard|regular|data packs?|by gb|per gb)$/i,
  daily: /^(daily( plans?)?|day pass(es)?|per day)$/i,
  unlimited: /^(unlimited( plans?| data)?)$/i,
  payg: /^(pay as you go)$/i,
};

async function readWithTabs(page: Page, p: NormalizedPlan): Promise<PageReading> {
  let reading = await readCard(page, dataPattern(p), daysPattern(p));
  if (reading.cardText || reading.blocked) return reading;
  const label = TAB_LABELS[p.planType];
  const candidates = page.locator('[role=tab], button, li, a[href="#"], label, span').filter({ hasText: label });
  const n = Math.min(await candidates.count(), 4);
  for (let k = 0; k < n; k++) {
    const el = candidates.nth(k);
    const text = ((await el.innerText().catch(() => "")) || "").trim();
    if (!label.test(text) || /buy|checkout|cart|pay now/i.test(text)) continue;
    await el.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(1500);
    reading = await readCard(page, dataPattern(p), daysPattern(p));
    if (reading.cardText) return reading;
  }
  return reading;
}

async function main() {
  const probe = JSON.parse(await readFile(path.join(RAW, "probe-latest.json"), "utf8")) as ProbeFile;
  let links: LinkCheck[] = [];
  try {
    links = JSON.parse(await readFile(path.join(RAW, "links-latest.json"), "utf8"));
  } catch {
    console.warn("No links file; run npm run prices:links first for better page choices.");
  }
  const only = process.argv.slice(2);
  await mkdir(SHOTS, { recursive: true });

  let previous: LiveCheck[] = [];
  try {
    previous = JSON.parse(await readFile(path.join(RAW, "verify-latest.json"), "utf8"));
  } catch {
    /* none */
  }

  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    locale: "en-US",
    timezoneId: "America/New_York",
    viewport: { width: 1280, height: 900 },
    userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 esim-rate-tracker-verify/0.1 (+https://github.com/bmahmud/esim-rate-tracker)`,
  });
  const results: LiveCheck[] = [];
  const lastVisit = new Map<string, number>();

  for (const pv of PROVIDERS) {
    if (!["esimdata", "esimadvice", "page"].includes(pv.source.kind)) continue;
    if (only.length && !only.includes(pv.slug)) continue;
    const targets = await targetsFor(pv, probe, links);
    console.log(`\n== ${pv.name}: ${targets.length} plans to check`);
    let i = 0;
    for (const t of targets) {
      i++;
      const p = t.plan;
      const c = countryByCode(p.countryCode);
      const label = `${c.code} ${p.dataText ?? p.planType} / ${p.validityDays} d${p.scope !== "country" ? ` (${p.scope})` : ""}`;
      const base: LiveCheck = {
        provider: pv.slug, country: c.code, planId: p.sourcePlanId, planLabel: label, source: p.source,
        sourcePriceText: p.priceText, sourceAmountMinor: p.amountMinor, currency: p.currency, sourceCheckedAt: p.checkedAt,
        pageUrl: t.url, liveText: null, liveAmountMinor: null, result: "unverified", reason: "", screenshot: null,
      };
      const rb = await robotsAllows(t.url);
      if (!rb.allowed) {
        results.push({ ...base, reason: rb.reason });
        console.log(`  ${label}: unverified (${rb.reason})`);
        continue;
      }
      const host = new URL(t.url).host;
      const wait = (lastVisit.get(host) ?? 0) + 3000 - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastVisit.set(host, Date.now());
      const page = await ctx.newPage();
      try {
        await page.goto(t.url, { waitUntil: "domcontentloaded", timeout: 45_000 });
        await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(2500);
        const shot = path.join(SHOTS, `${pv.slug}-${c.code}-${i}.png`);
        await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
        const reading = await readWithTabs(page, p);
        base.screenshot = path.relative(process.cwd(), shot);
        if (reading.blocked) {
          results.push({ ...base, reason: reading.blocked });
        } else if (!reading.cardText) {
          results.push({ ...base, reason: `no block on the page shows this plan's size, validity and a price (${t.urlKind})` });
        } else {
          const v = judgeLiveBlock(reading.runs, p);
          results.push({
            ...base,
            liveText: v.liveText ?? reading.cardText.slice(0, 200),
            liveAmountMinor: v.liveAmountMinor,
            result: v.result,
            reason: v.result === "mismatch" ? `live ${formatMinor(v.liveAmountMinor!, v.liveCurrency!)} vs stored ${formatMinor(p.amountMinor, p.currency)}` : v.reason,
          });
        }
      } catch (e) {
        results.push({ ...base, reason: `page load failed: ${(e as Error).message.split("\n")[0]}` });
      } finally {
        await page.close();
      }
      const r = results[results.length - 1];
      console.log(`  ${label} ${p.priceText}: ${r.result}${r.reason ? ` (${r.reason})` : ""}`);
    }
  }
  await browser.close();

  const touched = new Set(results.map((r) => r.provider));
  const merged = [...previous.filter((r) => !touched.has(r.provider)), ...results];
  await writeFile(path.join(RAW, "verify-latest.json"), JSON.stringify(merged, null, 1));
  await buildCoverageReport();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
