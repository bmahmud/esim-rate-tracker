import { decimalToMinor, formatMinor } from "../../money";
import { parseDataText, parseValidityDays } from "../../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../../types";
import { extractJsonLd, loadHtml, textHasPrice, visibleTextWithoutStruck } from "./common";

/**
 * Blue eSIM: /en/{country}. The server HTML is always EUR. JSON-LD Product → AggregateOffer.offers[]
 * with names like "1 GB, 7 days". Each EUR offer price must also appear in the visible text.
 *
 * A US visitor sees USD: Blue's own script converts EUR cents with a fixed rate and then
 * "psychological" rounding (to the nearest amount ending in 5 or 9 cents, ties go lower).
 * We read that rate from Blue's script on each run (`readBlueConversion`) and apply the same
 * steps (`blueDisplayMinor`). If the script can't be read or its shape changed, we keep EUR.
 * `npm run prices:verify` compares the result with the page shown with Blue's USD setting.
 */

export type BlueConversion = { rate: string; scriptUrl: string };

/**
 * Find Blue's EUR→USD display code in a script and return its rate, or null when the
 * code does not have the exact shape we replicate.
 */
export function readBlueConversion(js: string, scriptUrl: string): BlueConversion | null {
  const at = js.indexOf('"be_currency"');
  if (at < 0) return null;
  const region = js.slice(at, at + 2000);
  const rate = /let (\w+)="(\d+(?:\.\d+)?)",\w+=\1\?Number\(\1\):NaN/.exec(region);
  if (!rate) return null;
  const shape = [
    /"USD"!==\w+\|\|!Number\.isFinite\(\w+\)\|\|!\w+\(\)\|\|\w+<100\)return \w+/, // only USD, only ≥ 1.00
    /let \w+=\(\w+%10\+10\)%10;if\(5===\w+\|\|9===\w+\)return \w+/, // already ends in 5 or 9
    /\[\w+\+\(5-\w+\+10\)%10,\w+-\(\w+-5\+10\)%10,\w+\+\(9-\w+\+10\)%10,\w+-\(\w+-9\+10\)%10\]/, // candidates
    /\(\w+<\w+\|\|\w+===\w+&&\w+<\w+\)/, // nearest, ties go to the lower amount
    /"EUR"===\w+\?Math\.round\(\w+\):\w+\(Math\.round\(\w+\*\w+\(\)\),\w+\)/, // round(eur × rate), then snap
  ];
  if (!shape.every((re) => re.test(region))) return null;
  return { rate: rate[2], scriptUrl };
}

/**
 * The USD amount Blue displays for a EUR amount, in cents. Mirrors Blue's script exactly,
 * including its JavaScript number multiply (that is what the visitor sees), then snaps.
 */
export function blueDisplayMinor(eurMinor: number, rate: string): number {
  const a = Math.round(eurMinor * Number(rate));
  if (a < 100) return a;
  const e = ((a % 10) + 10) % 10;
  if (e === 5 || e === 9) return a;
  const cands = [a + ((5 - e + 10) % 10), a - ((e - 5 + 10) % 10), a + ((9 - e + 10) % 10), a - ((e - 9 + 10) % 10)].filter((x) => x >= 0);
  let best = a;
  let dist = Number.POSITIVE_INFINITY;
  for (const c of cands) {
    const d = Math.abs(c - a);
    if (d < dist || (d === dist && c < best)) {
      best = c;
      dist = d;
    }
  }
  return best;
}

type Offer = { sku?: string; name?: string; price?: string | number; priceCurrency?: string; availability?: string };

export function parseBlueesimPage(
  html: string,
  pageUrl: string,
  countryCode: string,
  fetchedAt: string,
  conversion: BlueConversion | null = null,
): AdapterResult {
  const problems: AdapterProblem[] = [];
  const $ = loadHtml(html);
  const visible = visibleTextWithoutStruck($);
  const product = extractJsonLd($).find((x) => x["@type"] === "Product");
  if (!product) {
    problems.push({ level: "error", message: "no JSON-LD Product", url: pageUrl });
    return { plans: [], problems };
  }
  const agg = product.offers as { offers?: Offer[] } | Offer[] | undefined;
  const offers: Offer[] = Array.isArray(agg) ? agg : agg?.offers ?? [];
  const candidates: unknown[] = [];
  for (const o of offers) {
    const label = `${o.sku ?? "?"} "${o.name}"`;
    if (!o.name || o.price === undefined || !o.priceCurrency) {
      problems.push({ level: "warn", message: `${label}: incomplete offer`, url: pageUrl });
      continue;
    }
    if (o.availability && !/InStock/.test(o.availability)) continue;
    const data = parseDataText(o.name);
    const days = parseValidityDays(o.name);
    if (!data || !days) {
      problems.push({ level: "warn", message: `${label}: cannot read data/validity`, url: pageUrl });
      continue;
    }
    const baseCurrency = o.priceCurrency.toUpperCase();
    const baseMinor = decimalToMinor(String(o.price), baseCurrency);
    if (!textHasPrice(visible, baseMinor, baseCurrency)) {
      problems.push({ level: "warn", message: `${label}: ${o.price} ${baseCurrency} not in visible text; skipped`, url: pageUrl });
      continue;
    }
    const toUsd = conversion !== null && baseCurrency === "EUR";
    const currency = toUsd ? "USD" : baseCurrency;
    const amountMinor = toUsd ? blueDisplayMinor(baseMinor, conversion.rate) : baseMinor;
    const priceText = toUsd
      ? `${formatMinor(amountMinor, "USD")} (Blue's USD display of ${o.price} EUR, rate ${conversion.rate})`
      : `${o.price} ${baseCurrency}`;
    candidates.push({
      providerSlug: "blueesim",
      source: "page:blueesim",
      sourcePlanId: o.sku ?? o.name,
      sourceUrl: pageUrl,
      countryCode,
      name: o.name,
      amountMinor,
      currency,
      priceText,
      planType: data.planType,
      dataMb: data.dataMb,
      dataText: o.name.split(",")[0].trim(),
      dailyCapMb: null,
      throttleText: null,
      validityDays: days,
      scope: "country",
      coverageLabel: null,
      countriesCovered: null,
      fiveG: null,
      hotspot: null,
      networks: null,
      coupon: null,
      introOffer: null,
      buyUrl: pageUrl,
      buyUrlViaThirdParty: false,
      checkedAt: fetchedAt,
      raw: toUsd ? { offer: o, eurMinor: baseMinor, rate: conversion.rate, rateScript: conversion.scriptUrl } : o,
    });
  }
  if (!candidates.length) problems.push({ level: "error", message: "no plans extracted", url: pageUrl });
  return { plans: validatePlans(candidates, problems), problems };
}
