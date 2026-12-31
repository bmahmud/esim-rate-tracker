import { decimalToMinor } from "../../money";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../../types";
import { decodeNextFlight, findJsonObjects, loadHtml, textHasPrice, visibleTextWithoutStruck } from "./common";

/**
 * esim.io: /destinations/esim-{country}. Plans live in the Next.js flight payload
 * as package objects ({groupCode, code, data (bytes), duration, price{price,currency,priceText}}).
 * `originalPrice` is a struck-through "was" price and is ignored. `trialPrice` is an
 * intro offer, kept separate. Each price must also appear in the visible page text.
 */

type Pkg = {
  groupCode?: string;
  name?: string;
  code?: string;
  data?: number;
  duration?: number;
  durationUnit?: string;
  footprintType?: string;
  footprints?: string[];
  price?: { price?: number; currency?: string; priceText?: string };
  originalPrice?: unknown;
  trialPrice?: unknown;
  isUnlimited?: boolean;
  isRecurring?: boolean;
  metadata?: { packageFeatures?: { hotSpot?: string | null } };
};

function yesNo(v: string | null | undefined): boolean | null {
  if (!v) return null;
  if (/\.yes$/.test(v)) return true;
  if (/\.no$/.test(v)) return false;
  return null;
}

export function parseEsimioPage(html: string, pageUrl: string, countryCode: string, fetchedAt: string): AdapterResult {
  const problems: AdapterProblem[] = [];
  const flight = decodeNextFlight(html);
  if (!flight) {
    problems.push({ level: "error", message: "no Next.js flight data found", url: pageUrl });
    return { plans: [], problems };
  }
  const visible = visibleTextWithoutStruck(loadHtml(html));
  const pkgs = findJsonObjects(flight, '"groupCode"') as Pkg[];
  const seen = new Set<string>();
  const candidates: unknown[] = [];
  let notVisible = 0;
  for (const p of pkgs) {
    if (!p.code || !p.price?.priceText || typeof p.price.price !== "number" || !p.price.currency) continue;
    if (seen.has(p.code)) continue;
    seen.add(p.code);
    if (p.isRecurring) {
      problems.push({ level: "warn", message: `${p.code}: recurring plan skipped`, url: pageUrl });
      continue;
    }
    if (!p.duration || !/^DAYS?$/i.test(p.durationUnit ?? "")) {
      problems.push({ level: "warn", message: `${p.code}: unsupported duration ${p.duration} ${p.durationUnit}`, url: pageUrl });
      continue;
    }
    const currency = p.price.currency.toUpperCase();
    let amountMinor: number;
    try {
      amountMinor = decimalToMinor(p.price.price, currency);
    } catch (e) {
      problems.push({ level: "warn", message: `${p.code}: ${(e as Error).message}`, url: pageUrl });
      continue;
    }
    if (!textHasPrice(visible, amountMinor, currency)) {
      notVisible++;
      continue;
    }
    const unlimited = p.isUnlimited === true;
    const dataMb = !unlimited && p.data ? Math.round(p.data / (1024 * 1024)) : null;
    if (!unlimited && !dataMb) continue;
    const fp = p.footprintType?.toUpperCase();
    const scope = fp === "LOCAL" ? "country" : fp === "GLOBAL" ? "global" : "regional";
    const nFoot = p.footprints?.length ?? null;
    candidates.push({
      providerSlug: "esimio",
      source: "page:esimio",
      sourcePlanId: p.code,
      sourceUrl: pageUrl,
      countryCode,
      name: p.name ?? p.code,
      amountMinor,
      currency,
      priceText: p.price.priceText,
      planType: unlimited ? "unlimited" : "fixed",
      dataMb,
      dataText: unlimited ? "Unlimited" : `${dataMb! >= 1024 ? `${dataMb! / 1024} GB` : `${dataMb} MB`}`,
      // The package code sometimes hints at a cap (e.g. "3GB") but the data field disagrees, so we state none.
      dailyCapMb: null,
      throttleText: null,
      validityDays: p.duration,
      scope,
      coverageLabel: scope === "country" ? null : `${nFoot ?? "?"} countries`,
      countriesCovered: scope === "country" ? null : nFoot,
      fiveG: null,
      hotspot: yesNo(p.metadata?.packageFeatures?.hotSpot),
      networks: null,
      coupon: null,
      introOffer: p.trialPrice ? `Trial offer: ${JSON.stringify(p.trialPrice)}` : null,
      buyUrl: pageUrl,
      buyUrlViaThirdParty: false,
      checkedAt: fetchedAt,
      raw: p,
    });
  }
  if (notVisible) {
    problems.push({ level: "warn", message: `${notVisible} package(s) in page data but price not in visible text; skipped`, url: pageUrl });
  }
  if (!candidates.length) problems.push({ level: "error", message: "no plans extracted", url: pageUrl });
  return { plans: validatePlans(candidates, problems), problems };
}
