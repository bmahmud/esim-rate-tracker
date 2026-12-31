import { decimalToMinor } from "../../money";
import { parseDataText, parseValidityDays } from "../../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../../types";
import { extractJsonLd, loadHtml, textHasPrice, visibleTextWithoutStruck } from "./common";

/**
 * Blue eSIM: /en/{country}. Prices in EUR. JSON-LD Product → AggregateOffer.offers[]
 * with names like "1 GB, 7 days". Each offer price must also appear in the visible text.
 */

type Offer = { sku?: string; name?: string; price?: string | number; priceCurrency?: string; availability?: string };

export function parseBlueesimPage(html: string, pageUrl: string, countryCode: string, fetchedAt: string): AdapterResult {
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
    const currency = o.priceCurrency.toUpperCase();
    const amountMinor = decimalToMinor(String(o.price), currency);
    if (!textHasPrice(visible, amountMinor, currency)) {
      problems.push({ level: "warn", message: `${label}: ${o.price} ${currency} not in visible text; skipped`, url: pageUrl });
      continue;
    }
    candidates.push({
      providerSlug: "blueesim",
      source: "page:blueesim",
      sourcePlanId: o.sku ?? o.name,
      sourceUrl: pageUrl,
      countryCode,
      name: o.name,
      amountMinor,
      currency,
      priceText: `${o.price} ${currency}`,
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
      raw: o,
    });
  }
  if (!candidates.length) problems.push({ level: "error", message: "no plans extracted", url: pageUrl });
  return { plans: validatePlans(candidates, problems), problems };
}
