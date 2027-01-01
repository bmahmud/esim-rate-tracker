import type { Offer } from "./offers";
import { MB_PER_GB } from "./parse";

/**
 * Matching plans to a search (SPEC "Matching plans to a search"). One pure function, `matchOffers`,
 * plus the price grid built from it.
 *
 * - A plan fits if it has at least the data and at least the days requested.
 *   Labelled "exact" (same size and length) or "covers" (covers your trip).
 * - Unlimited search returns only unlimited plans; data searches never include unlimited plans.
 * - A daily plan (e.g. 1 GB per day) fits when its per-day allowance over the trip reaches the
 *   requested data. It is never an exact match and is never mixed up with a total bundle.
 * - Pay-as-you-go plans and trials / new-customer offers are returned in their own lists, never ranked.
 * - Default sort is total price (in USD), low to high.
 */

export const DATA_CHOICES = ["1", "5", "10", "unlimited"] as const;
export type DataChoice = (typeof DATA_CHOICES)[number];
export const DAY_CHOICES = [1, 5, 10, 30] as const;

export type SortKey = "price" | "price_per_gb" | "validity" | "recent";

export type MatchQuery = {
  data: DataChoice | null;
  days: number | null;
  exactOnly?: boolean;
  singleCountryOnly?: boolean;
  providers?: string[] | null;
  fiveG?: boolean;
  hotspot?: boolean;
  sort?: SortKey;
};

export type MatchKind = "exact" | "covers";

export type MatchedOffer = Offer & {
  match: MatchKind;
  /** US cents per GB over the plan's whole allowance; null for unlimited plans or without a USD price. */
  usdPerGbMinor: number | null;
  /** The cheapest rank-eligible offer in these results. */
  isLowest: boolean;
};

export type MatchResult = {
  results: MatchedOffer[];
  /** Pay-as-you-go offers, labelled as such and never shown as a bundle. */
  payg: Offer[];
  /** Free trials and new-customer offers: own section, not ranked. */
  intro: Offer[];
};

/** Total MB the plan allows over its whole validity (daily plans: per day × days). */
export function totalMb(o: Pick<Offer, "planType" | "dataMb" | "validityDays">): number | null {
  if (o.planType === "fixed") return o.dataMb;
  if (o.planType === "daily" && o.dataMb) return o.dataMb * o.validityDays;
  return null;
}

/** Does the offer fit the search, and how? null = does not fit. Ignores filters. */
export function fitOf(o: Offer, data: DataChoice | null, days: number | null): MatchKind | null {
  if (o.planType === "payg") return null;
  if (days !== null && o.validityDays < days) return null;
  const sameDays = days === null || o.validityDays === days;

  if (data === null) return o.planType !== "daily" && sameDays ? "exact" : "covers";
  if (data === "unlimited") {
    if (o.planType !== "unlimited") return null;
    return sameDays ? "exact" : "covers";
  }
  const wantMb = Number(data) * MB_PER_GB;
  if (o.planType === "fixed") {
    if (o.dataMb === null || o.dataMb < wantMb) return null;
    return o.dataMb === wantMb && sameDays ? "exact" : "covers";
  }
  if (o.planType === "daily") {
    if (o.dataMb === null) return null;
    const tripDays = Math.min(o.validityDays, days ?? o.validityDays);
    return o.dataMb * tripDays >= wantMb ? "covers" : null;
  }
  return null; // unlimited plans are only returned for an unlimited search
}

function passesFilters(o: Offer, q: MatchQuery): boolean {
  if (q.singleCountryOnly && o.scope !== "country") return false;
  if (q.providers?.length && !q.providers.includes(o.providerSlug)) return false;
  if (q.fiveG && o.fiveG !== true) return false;
  if (q.hotspot && o.hotspot !== true) return false;
  return true;
}

function usdPerGb(o: Offer): number | null {
  if (o.usdMinor === null || o.planType === "unlimited") return null;
  const mb = totalMb(o);
  if (!mb) return null;
  return Math.round((o.usdMinor * MB_PER_GB) / mb);
}

const nullsLast = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : a - b);

function compare(sort: SortKey) {
  return (a: MatchedOffer, b: MatchedOffer): number => {
    let c = 0;
    if (sort === "price") c = nullsLast(a.usdMinor, b.usdMinor);
    else if (sort === "price_per_gb") c = nullsLast(a.usdPerGbMinor, b.usdPerGbMinor) || nullsLast(a.usdMinor, b.usdMinor);
    else if (sort === "validity") c = b.validityDays - a.validityDays || nullsLast(a.usdMinor, b.usdMinor);
    else if (sort === "recent") c = Date.parse(b.checkedAt) - Date.parse(a.checkedAt) || nullsLast(a.usdMinor, b.usdMinor);
    return c || a.providerName.localeCompare(b.providerName) || a.planId - b.planId;
  };
}

export function matchOffers(offers: Offer[], q: MatchQuery): MatchResult {
  const results: MatchedOffer[] = [];
  const payg: Offer[] = [];
  const intro: Offer[] = [];

  for (const o of offers) {
    if (o.freshness.state === "hidden" || !passesFilters(o, q)) continue;
    if (o.planType === "payg") {
      payg.push(o);
      continue;
    }
    const fit = fitOf(o, q.data, q.days);
    if (!fit || (q.exactOnly && fit !== "exact")) continue;
    if (o.introOffer) {
      intro.push(o);
      continue;
    }
    results.push({ ...o, match: fit, usdPerGbMinor: usdPerGb(o), isLowest: false });
  }

  results.sort(compare(q.sort ?? "price"));
  let lowest: MatchedOffer | null = null;
  for (const r of results) {
    if (r.rankEligible && r.usdMinor !== null && (!lowest || r.usdMinor < lowest.usdMinor!)) lowest = r;
  }
  if (lowest) lowest.isLowest = true;
  return { results, payg, intro };
}

export type GridCell = { data: DataChoice; days: number; offer: Offer | null };

/**
 * The price grid: rows 1 GB, 5 GB, 10 GB, Unlimited; columns 1, 5, 10, 30 days.
 * Each cell holds the lowest rank-eligible offer that fits, or null ("None found").
 */
export function priceGrid(offers: Offer[], filters: Omit<MatchQuery, "data" | "days" | "sort"> = {}): GridCell[][] {
  return DATA_CHOICES.map((data) =>
    DAY_CHOICES.map((days) => {
      const { results } = matchOffers(offers, { ...filters, data, days, sort: "price" });
      return { data, days, offer: results.find((r) => r.isLowest) ?? null };
    }),
  );
}

/** "5 GB", "500 MB", "1 GB per day", "Unlimited", "Pay as you go". Always the plan's real size. */
export function dataLabel(o: Pick<Offer, "planType" | "dataMb">): string {
  if (o.planType === "unlimited") return "Unlimited";
  if (o.planType === "payg") return "Pay as you go";
  const mb = o.dataMb ?? 0;
  const size = mb >= MB_PER_GB ? `${+(mb / MB_PER_GB).toFixed(2)} GB` : `${mb} MB`;
  return o.planType === "daily" ? `${size} per day` : size;
}

/** "Japan only" style is left to the page; regional plans read "Europe, 39 countries". */
export function coverageText(o: Pick<Offer, "scope" | "coverageLabel" | "countriesCovered">): string | null {
  if (o.scope === "country") return null;
  const label = o.coverageLabel ?? (o.scope === "global" ? "Global" : "Regional");
  return o.countriesCovered ? `${label}, ${o.countriesCovered} countries` : label;
}

/** Unlimited plans: the stated daily high-speed cap and speed after it, or "Limits not stated". */
export function unlimitedLimitsText(o: Pick<Offer, "planType" | "dailyCapMb" | "throttleText">): string | null {
  if (o.planType !== "unlimited") return null;
  if (!o.dailyCapMb && !o.throttleText) return "Limits not stated";
  const cap = o.dailyCapMb ? `${dataLabel({ planType: "fixed", dataMb: o.dailyCapMb })} per day at high speed` : null;
  return [cap, o.throttleText ? `then ${o.throttleText}` : null].filter(Boolean).join(", ");
}
