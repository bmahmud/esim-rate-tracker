import { decimalToMinor } from "../../money";
import { MB_PER_GB } from "../../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../../types";
import { loadHtml } from "./common";

/**
 * eSIM Dubai (UAE only): WooCommerce variable product. Variations are in
 * form.variations_form[data-product_variations]. `display_price` is the current
 * price; `display_regular_price` is the struck-through "was" price and is ignored.
 * The currency is read from price_html ("Current price is: $3.99 USD.").
 */

type Variation = {
  variation_id?: number;
  attributes?: Record<string, string>;
  display_price?: number;
  display_regular_price?: number;
  price_html?: string;
  is_in_stock?: boolean;
  is_purchasable?: boolean;
  variation_is_active?: boolean;
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#0*36;/g, "$")
    .replace(/&#0*8364;|&euro;/g, "€")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&");
}

/** Visible current price text and its currency from price_html. */
export function readWooPriceHtml(priceHtml: string): { text: string; amount: string; currency: string } | null {
  const plain = decodeEntities(priceHtml.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  let m = /Current price is:\s*\$?\s*([\d.,]+)\s*([A-Z]{3})/.exec(plain);
  if (m) return { text: m[0], amount: m[1], currency: m[2] };
  // No sale: a single price, e.g. "$4.99 USD"
  if (/Original price was/.test(plain)) return null;
  m = /\$\s*([\d.,]+)\s*([A-Z]{3})/.exec(plain);
  if (m) return { text: m[0], amount: m[1], currency: m[2] };
  return null;
}

export function parseVariationAttr(v: string): { dataMb: number | null; unlimited: boolean; days: number } | null {
  const m = /^(?:(\d+(?:[.-]\d+)?)\s*(mb|gb)|(unlimited))-(\d+)-?days?$/i.exec(v.trim());
  if (!m) return null;
  const days = Number(m[4]);
  if (m[3]) return { dataMb: null, unlimited: true, days };
  const n = Number(m[1].replace("-", "."));
  const mb = m[2].toLowerCase() === "gb" ? Math.round(n * MB_PER_GB) : Math.round(n);
  return { dataMb: mb, unlimited: false, days };
}

export function parseEsimdubaiPage(html: string, pageUrl: string, countryCode: string, fetchedAt: string): AdapterResult {
  const problems: AdapterProblem[] = [];
  if (countryCode !== "AE") return { plans: [], problems };
  const $ = loadHtml(html);
  const raw = $("form.variations_form").attr("data-product_variations");
  if (!raw) {
    problems.push({ level: "error", message: "no WooCommerce variations on page", url: pageUrl });
    return { plans: [], problems };
  }
  let variations: Variation[];
  try {
    variations = JSON.parse(raw);
  } catch {
    problems.push({ level: "error", message: "variations JSON did not parse", url: pageUrl });
    return { plans: [], problems };
  }
  const candidates: unknown[] = [];
  for (const v of variations) {
    const attr = Object.values(v.attributes ?? {})[0] ?? "";
    const label = `variation ${v.variation_id} "${attr}"`;
    if (!v.is_in_stock || !v.is_purchasable || v.variation_is_active === false) continue;
    const spec = parseVariationAttr(attr);
    if (!spec) {
      problems.push({ level: "warn", message: `${label}: cannot read size/validity`, url: pageUrl });
      continue;
    }
    const price = v.price_html ? readWooPriceHtml(v.price_html) : null;
    if (!price) {
      problems.push({ level: "warn", message: `${label}: no current price/currency in price_html (missing currency is held)`, url: pageUrl });
      continue;
    }
    const amountMinor = decimalToMinor(price.amount, price.currency);
    if (typeof v.display_price === "number" && decimalToMinor(v.display_price, price.currency) !== amountMinor) {
      problems.push({ level: "warn", message: `${label}: display_price ${v.display_price} ≠ visible ${price.amount}; skipped`, url: pageUrl });
      continue;
    }
    candidates.push({
      providerSlug: "esimdubai",
      source: "page:esimdubai",
      sourcePlanId: String(v.variation_id ?? attr),
      sourceUrl: pageUrl,
      countryCode,
      name: attr,
      amountMinor,
      currency: price.currency,
      priceText: price.text,
      planType: spec.unlimited ? "unlimited" : "fixed",
      dataMb: spec.dataMb,
      dataText: spec.unlimited ? "Unlimited" : attr.split("-")[0].toUpperCase(),
      dailyCapMb: null,
      throttleText: null,
      validityDays: spec.days,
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
      raw: { ...v, price_html: v.price_html },
    });
  }
  if (!candidates.length) problems.push({ level: "error", message: "no plans extracted", url: pageUrl });
  return { plans: validatePlans(candidates, problems), problems };
}
