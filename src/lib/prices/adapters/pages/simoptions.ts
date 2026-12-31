import { decimalToMinor } from "../../money";
import { parseCountriesCount, parseDataText, parseValidityDays } from "../../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../../types";
import { extractJsonLd, loadHtml, textHasPrice, visibleTextWithoutStruck } from "./common";

/**
 * SimOptions: /esim-{country}/. JSON-LD ItemList of Products with additionalProperty
 * Data / Validity / Network / Coverage and an Offer price (the current price).
 * Struck-through "was" prices only appear in the HTML; they are removed before the
 * visible-text check, so a plan whose only visible price is struck is skipped.
 * (robots.txt disallows /api, which we never call.)
 */

type Product = {
  name?: string;
  sku?: string;
  description?: string;
  additionalProperty?: { name?: string; value?: string }[];
  offers?: { price?: string | number; priceCurrency?: string; availability?: string };
};

export function parseSimoptionsPage(html: string, pageUrl: string, countryCode: string, fetchedAt: string): AdapterResult {
  const problems: AdapterProblem[] = [];
  const $ = loadHtml(html);
  const visible = visibleTextWithoutStruck($);
  const list = extractJsonLd($).find((x) => x["@type"] === "ItemList") as
    | { itemListElement?: { item?: Product }[] }
    | undefined;
  if (!list?.itemListElement?.length) {
    problems.push({ level: "error", message: "no JSON-LD ItemList", url: pageUrl });
    return { plans: [], problems };
  }
  const candidates: unknown[] = [];
  for (const el of list.itemListElement) {
    const p = el.item;
    if (!p?.offers) continue;
    const props = Object.fromEntries((p.additionalProperty ?? []).map((a) => [a.name ?? "", a.value ?? ""]));
    const label = p.sku ?? p.name ?? "?";
    const data = parseDataText(props["Data"]);
    const days = parseValidityDays(props["Validity"]);
    if (!data || !days || p.offers.price === undefined || !p.offers.priceCurrency) {
      problems.push({ level: "warn", message: `${label}: cannot read data/validity/price`, url: pageUrl });
      continue;
    }
    if (p.offers.availability && !/InStock/.test(p.offers.availability)) continue;
    const currency = p.offers.priceCurrency.toUpperCase();
    const amountMinor = decimalToMinor(String(p.offers.price), currency);
    if (!textHasPrice(visible, amountMinor, currency)) {
      problems.push({ level: "warn", message: `${label}: ${p.offers.price} ${currency} not in visible (non-struck) text; skipped`, url: pageUrl });
      continue;
    }
    const n = parseCountriesCount(props["Coverage"]);
    const scope = n && n > 1 ? "regional" : "country";
    const net = props["Network"];
    candidates.push({
      providerSlug: "simoptions",
      source: "page:simoptions",
      sourcePlanId: p.sku ?? label,
      sourceUrl: pageUrl,
      countryCode,
      name: p.name ?? label,
      amountMinor,
      currency,
      priceText: `${p.offers.price} ${currency}`,
      planType: data.planType,
      dataMb: data.dataMb,
      dataText: props["Data"],
      dailyCapMb: null,
      throttleText: null,
      validityDays: days,
      scope,
      coverageLabel: scope === "regional" ? props["Coverage"] : null,
      countriesCovered: scope === "regional" ? n : null,
      fiveG: net ? /5G/i.test(net) : null,
      hotspot: null,
      networks: null,
      coupon: null,
      introOffer: null,
      buyUrl: pageUrl,
      buyUrlViaThirdParty: false,
      checkedAt: fetchedAt,
      raw: p,
    });
  }
  if (!candidates.length) problems.push({ level: "error", message: "no plans extracted", url: pageUrl });
  return { plans: validatePlans(candidates, problems), problems };
}
