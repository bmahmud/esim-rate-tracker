/**
 * Review and conflict rules (SPEC "Price accuracy rules" 5 and 6). Pure functions.
 *
 * Hold for review instead of publishing:
 * - a price of zero or below
 * - a change of more than 40% since the last accepted check of the same plan
 * - a missing currency (or a currency change, which makes the 40% rule impossible to apply)
 * - a provider's plan count (per source and country) falling by more than half
 *
 * Two sources more than 5% apart for the same plan: "Sources disagree", not eligible for
 * "Lowest price", and added to the review list.
 */

export const LARGE_CHANGE = 0.4;
export const DISAGREE = 0.05;

export type HoldReason = "non_positive" | "missing_currency" | "currency_changed" | "large_change";

export type PriceLike = { amountMinor: number; currency: string | null | undefined };

/** Reasons to hold one new observation, given the last accepted price of the same plan listing (if any). */
export function holdReasons(next: PriceLike, prev: PriceLike | null): HoldReason[] {
  const reasons: HoldReason[] = [];
  if (!next.currency || !/^[A-Z]{3}$/.test(next.currency)) reasons.push("missing_currency");
  if (!Number.isInteger(next.amountMinor) || next.amountMinor <= 0) reasons.push("non_positive");
  if (reasons.length || !prev) return reasons;
  if (prev.currency !== next.currency) return ["currency_changed"];
  if (changeRatio(prev.amountMinor, next.amountMinor) > LARGE_CHANGE) reasons.push("large_change");
  return reasons;
}

/** |next - prev| / prev. */
export function changeRatio(prev: number, next: number): number {
  if (prev <= 0) return Infinity;
  return Math.abs(next - prev) / prev;
}

/** "Falling by more than half": the new count is below half the last accepted count. */
export function planCountDropped(prevCount: number | null | undefined, newCount: number): boolean {
  if (!prevCount || prevCount <= 0) return false;
  return newCount * 2 < prevCount;
}

/**
 * Do two prices (same currency, or both converted to the same currency) disagree by more than 5%?
 * Measured against the lower price, so the test is symmetric.
 */
export function pricesDisagree(a: number, b: number): boolean {
  const lo = Math.min(a, b);
  if (lo <= 0) return true;
  return Math.abs(a - b) / lo > DISAGREE;
}
