import { holdReasons, planCountDropped, type HoldReason } from "../prices/rules";
import type { NormalizedPlan } from "../prices/types";

/**
 * Pure decisions for one refresh batch: one source, one provider, one country.
 * The database layer applies the result; nothing here does I/O.
 */

/** Same provider, plan type, data, validity and coverage: the same plan seen by two sources. */
export function shapeKey(p: Pick<NormalizedPlan, "providerSlug" | "planType" | "dataMb" | "validityDays" | "scope" | "countriesCovered" | "coverageLabel" | "countryCode">): string {
  const coverage =
    p.scope === "country" ? p.countryCode : p.countriesCovered ? `${p.countriesCovered}c` : (p.coverageLabel ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return [p.providerSlug, p.planType, p.dataMb ?? "-", p.validityDays, p.scope, coverage].join("|");
}

export type CurrentPrice = { amountMinor: number; currency: string; checkedAt: string };

export type Observation = { planId: number; plan: NormalizedPlan };

export type BatchDecision = {
  /** New price or first sighting: append a price_check and make it current. */
  changed: Observation[];
  /** Same price confirmed by a newer check: update current_prices.checked_at and raw only. */
  confirmed: Observation[];
  /** Hold for review: append a held price_check, leave current_prices alone. */
  held: (Observation & { reasons: (HoldReason | "plan_count_drop")[] })[];
  /** Same check as the one stored (same time and price): nothing to write. */
  unchanged: number;
  /** Older than the stored check: ignored, never moves a price back in time. */
  stale: number;
  /** The whole batch is held because the plan count fell by more than half. */
  countDropped: boolean;
};

/**
 * `ownerEntered`: prices the owner typed in /admin (manual source). They are a few plans at a
 * time, so the plan-count rule doesn't apply, and a large change is the owner's correction, not
 * a source glitch. Zero prices and missing currencies are refused by the form before this.
 */
export function decideBatch(
  observations: Observation[],
  current: Map<number, CurrentPrice>,
  prevPlanCount: number | null,
  opts: { ownerEntered?: boolean } = {},
): BatchDecision {
  const d: BatchDecision = { changed: [], confirmed: [], held: [], unchanged: 0, stale: 0, countDropped: false };
  d.countDropped = opts.ownerEntered ? false : planCountDropped(prevPlanCount, observations.length);

  for (const o of observations) {
    const cur = current.get(o.planId) ?? null;
    const t = Date.parse(o.plan.checkedAt);
    if (cur) {
      const curT = Date.parse(cur.checkedAt);
      if (t < curT) {
        d.stale++;
        continue;
      }
      const samePrice = cur.amountMinor === o.plan.amountMinor && cur.currency === o.plan.currency;
      if (samePrice && t === curT) {
        d.unchanged++;
        continue;
      }
      if (samePrice) {
        // A re-check at the same price is not held, even in a batch whose count fell.
        d.confirmed.push(o);
        continue;
      }
    }
    const reasons: (HoldReason | "plan_count_drop")[] = holdReasons(o.plan, cur).filter(
      (r) => !opts.ownerEntered || r === "non_positive" || r === "missing_currency",
    );
    if (d.countDropped) reasons.push("plan_count_drop");
    if (reasons.length) d.held.push({ ...o, reasons });
    else d.changed.push(o);
  }
  return d;
}
