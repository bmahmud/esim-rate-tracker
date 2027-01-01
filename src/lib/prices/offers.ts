import { freshness, type Freshness } from "./freshness";
import { toUsdMinor, type RateTable } from "./fx";
import { pricesDisagree } from "./rules";
import type { PlanType, Scope } from "./types";

/**
 * Turns stored plan listings with their current prices into the offers a visitor sees.
 * Pure: no I/O. The same plan seen by two sources (same provider and shape key) becomes
 * one offer; the sources are cross-checked (SPEC rule 5).
 */

export type SourceKind = "esimdata" | "esimadvice" | "page" | "manual" | "partner";

/** One plan listing from one published source, with its current accepted price. */
export type OfferInput = {
  planId: number;
  providerSlug: string;
  providerName: string;
  sourceId: number;
  sourceKind: SourceKind;
  sourceRole: "primary" | "backup";
  /** false when published by an owner exception without a live-site comparison. */
  liveChecked: boolean;
  shapeKey: string;
  name: string;
  planType: PlanType;
  dataMb: number | null;
  dailyCapMb: number | null;
  throttleText: string | null;
  validityDays: number;
  scope: Scope;
  coverageLabel: string | null;
  countriesCovered: number | null;
  fiveG: boolean | null;
  hotspot: boolean | null;
  networks: string[] | null;
  introOffer: string | null;
  buyUrl: string | null;
  buyUrlViaThirdParty: boolean;
  amountMinor: number;
  currency: string;
  priceText: string;
  sourceUrl: string;
  coupon: { code: string | null; text: string } | null;
  checkedAt: string;
};

export type OtherSourcePrice = {
  sourceKind: SourceKind;
  amountMinor: number;
  currency: string;
  usdMinor: number | null;
  checkedAt: string;
};

export type Offer = OfferInput & {
  freshness: Freshness;
  /** Price in US cents: equal to amountMinor for USD, converted with the day's rate otherwise, null if no rate. */
  usdMinor: number | null;
  /** Date of the exchange rate used, when converted. */
  rateDate: string | null;
  /** Another source has this plan more than 5% apart. */
  sourcesDisagree: boolean;
  /** Prices of the same plan from the other sources. */
  otherSources: OtherSourcePrice[];
  /** May this offer win "Lowest price"? */
  rankEligible: boolean;
};

export type ResolveOptions = { now?: Date; rates?: RateTable | null };

function cheapestPerSource(rows: OfferInput[]): OfferInput[] {
  const bySource = new Map<number, OfferInput>();
  for (const r of rows) {
    const cur = bySource.get(r.sourceId);
    if (!cur || r.amountMinor < cur.amountMinor || (r.amountMinor === cur.amountMinor && r.planId < cur.planId)) {
      bySource.set(r.sourceId, r);
    }
  }
  return [...bySource.values()];
}

export function resolveOffers(inputs: OfferInput[], opts: ResolveOptions = {}): Offer[] {
  const now = opts.now ?? new Date();
  const rates = opts.rates ?? null;

  const groups = new Map<string, OfferInput[]>();
  for (const r of inputs) {
    // Over 7 days old: hidden. It takes no part in display or cross-checks.
    if (freshness(r.checkedAt, now).state === "hidden") continue;
    const k = `${r.providerSlug}\u0000${r.shapeKey}`;
    const g = groups.get(k);
    if (g) g.push(r);
    else groups.set(k, [r]);
  }

  const out: Offer[] = [];
  for (const rows of groups.values()) {
    const perSource = cheapestPerSource(rows).map((r) => ({ r, usd: toUsdMinor(r.amountMinor, r.currency, rates) }));

    let disagree = false;
    for (let i = 0; i < perSource.length; i++) {
      for (let j = i + 1; j < perSource.length; j++) {
        const a = perSource[i], b = perSource[j];
        if (a.r.currency === b.r.currency) {
          if (pricesDisagree(a.r.amountMinor, b.r.amountMinor)) disagree = true;
        } else if (a.usd !== null && b.usd !== null) {
          if (pricesDisagree(a.usd, b.usd)) disagree = true;
        }
      }
    }

    const byRecent = [...perSource].sort((a, b) => Date.parse(b.r.checkedAt) - Date.parse(a.r.checkedAt) || a.r.planId - b.r.planId);
    // Sources disagree: show the most recently checked one. Otherwise prefer the primary source.
    const chosen = disagree ? byRecent[0] : byRecent.find((x) => x.r.sourceRole === "primary") ?? byRecent[0];
    const f = freshness(chosen.r.checkedAt, now);
    const converted = chosen.r.currency !== "USD" && chosen.usd !== null;

    out.push({
      ...chosen.r,
      freshness: f,
      usdMinor: chosen.usd,
      rateDate: converted && rates ? rates.date : null,
      sourcesDisagree: disagree,
      otherSources: perSource
        .filter((x) => x !== chosen)
        .map((x) => ({ sourceKind: x.r.sourceKind, amountMinor: x.r.amountMinor, currency: x.r.currency, usdMinor: x.usd, checkedAt: x.r.checkedAt })),
      rankEligible:
        f.rankEligible && !disagree && chosen.usd !== null && chosen.r.planType !== "payg" && !chosen.r.introOffer,
    });
  }
  return out;
}
