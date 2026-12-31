import { decimalToMinor } from "../../money";
import { MB_PER_GB } from "../../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../../types";
import { extractJsonLd, loadHtml } from "./common";

/**
 * Breeze (Shopify): /products/esim-{country}. The server HTML has a JSON-LD Product whose
 * offers carry sku, price, priceCurrency (USD for a US visitor) and a ?variant= deep link.
 *
 * Size and validity come from the SKU, e.g. "esimd_1GB_7D_JP_V2" (1 GB, 7 days) or
 * "esimd_ULE_3D_JP_V2" (Unlimited Essential, 3 days). The live page lists the same plans as
 * "7 days 1GB $3.99"; `npm run prices:verify` re-checks that tie. Unknown SKU shapes are skipped.
 *
 * Most plan cards are drawn client-side, so the server HTML's visible text holds only the first
 * few prices. Instead of the visible-text check, each JSON-LD price must equal the price in
 * Shopify's own variant data on the same page ("price":{"amount":…,"currencyCode":…},"sku":…).
 * The visible price is then checked in a real browser by `npm run prices:verify`.
 */

type Offer = { sku?: string; price?: string | number; priceCurrency?: string; availability?: string; url?: string };

const SKU_RE = /^[a-z]+_(?:(\d+(?:\.\d+)?)(GB|MB)|(UL[A-Z]?))_(\d+)D_([A-Z]{2})(?:_|$)/;

export type BreezeSku = { planType: "fixed" | "unlimited"; dataMb: number | null; validityDays: number; country: string; label: string };

export function parseBreezeSku(sku: string): BreezeSku | null {
  const m = SKU_RE.exec(sku);
  if (!m) return null;
  const [, num, unit, ul, days, country] = m;
  if (ul) {
    // ULE = "Unlimited Essential" (the variant title on breezesim.com). Other tiers are not mapped yet.
    if (ul !== "ULE") return null;
    return { planType: "unlimited", dataMb: null, validityDays: Number(days), country, label: "Unlimited Essential" };
  }
  const n = Number(num);
  const dataMb = unit === "GB" ? Math.round(n * MB_PER_GB) : Math.round(n);
  return { planType: "fixed", dataMb, validityDays: Number(days), country, label: `${num} ${unit}` };
}

const VARIANT_PRICE_RE = /"price":\{"amount":(\d+(?:\.\d{1,2})?),"currencyCode":"([A-Z]{3})"\},"sku":"([^"]+)"/g;

/** sku → price text + currency from Shopify's embedded variant data. */
export function readShopifyVariantPrices(html: string): Map<string, { amount: string; currency: string }> {
  const out = new Map<string, { amount: string; currency: string }>();
  for (const m of html.matchAll(VARIANT_PRICE_RE)) out.set(m[3], { amount: m[1], currency: m[2] });
  return out;
}

export function parseBreezePage(html: string, pageUrl: string, countryCode: string, fetchedAt: string): AdapterResult {
  const problems: AdapterProblem[] = [];
  const $ = loadHtml(html);
  const variantPrices = readShopifyVariantPrices(html);
  if (!variantPrices.size) problems.push({ level: "warn", message: "no Shopify variant price data to cross-check JSON-LD", url: pageUrl });
  const product = extractJsonLd($).find((x) => x["@type"] === "Product");
  if (!product) {
    problems.push({ level: "error", message: "no JSON-LD Product", url: pageUrl });
    return { plans: [], problems };
  }
  const raw = product.offers as Offer[] | Offer | undefined;
  const offers: Offer[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const candidates: unknown[] = [];
  for (const o of offers) {
    const label = o.sku ?? "?";
    if (!o.sku || o.price === undefined || !o.priceCurrency) {
      problems.push({ level: "warn", message: `${label}: incomplete offer`, url: pageUrl });
      continue;
    }
    if (o.availability && !/InStock/.test(o.availability)) continue;
    const s = parseBreezeSku(o.sku);
    if (!s) {
      problems.push({ level: "warn", message: `${label}: SKU shape not recognised; skipped`, url: pageUrl });
      continue;
    }
    if (s.country !== countryCode) {
      problems.push({ level: "warn", message: `${label}: SKU country ${s.country} ≠ ${countryCode}; skipped`, url: pageUrl });
      continue;
    }
    const currency = o.priceCurrency.toUpperCase();
    // JSON-LD gives a JSON number (e.g. 3.99); its decimal text is the price.
    const priceStr = String(o.price);
    const amountMinor = decimalToMinor(priceStr, currency);
    const vp = variantPrices.get(o.sku);
    if (variantPrices.size && (!vp || vp.currency !== currency || decimalToMinor(vp.amount, vp.currency) !== amountMinor)) {
      problems.push({ level: "warn", message: `${label}: JSON-LD ${priceStr} ${currency} ≠ variant data ${vp ? `${vp.amount} ${vp.currency}` : "(missing)"}; skipped`, url: pageUrl });
      continue;
    }
    const name = `${s.label}, ${s.validityDays} days`;
    candidates.push({
      providerSlug: "breeze",
      source: "page:breeze",
      sourcePlanId: o.sku,
      sourceUrl: pageUrl,
      countryCode,
      name,
      amountMinor,
      currency,
      priceText: `${priceStr} ${currency}`,
      planType: s.planType,
      dataMb: s.dataMb,
      dataText: s.label,
      dailyCapMb: null,
      throttleText: null,
      validityDays: s.validityDays,
      scope: "country",
      coverageLabel: null,
      countriesCovered: null,
      fiveG: null,
      hotspot: null,
      networks: null,
      coupon: null,
      introOffer: null,
      buyUrl: o.url ?? pageUrl,
      buyUrlViaThirdParty: false,
      checkedAt: fetchedAt,
      raw: o,
    });
  }
  if (!candidates.length) problems.push({ level: "error", message: "no plans extracted", url: pageUrl });
  return { plans: validatePlans(candidates, problems), problems };
}
