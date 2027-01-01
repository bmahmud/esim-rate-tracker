/**
 * Freshness rules (SPEC "Price accuracy rules" 4), measured from the source's real check time:
 * - up to 72 hours: normal, "Checked 5 hours ago"
 * - 72 hours to 7 days: shown with "May have changed", not eligible for "Lowest price"
 * - over 7 days: hidden; show "Check on {provider}"
 */

export const FRESH_HOURS = 72;
export const HIDE_AFTER_HOURS = 7 * 24;

export type FreshnessState = "fresh" | "may_have_changed" | "hidden";

export type Freshness = {
  state: FreshnessState;
  /** Whole hours since the check (never negative). */
  ageHours: number;
  /** "Checked 5 hours ago" */
  label: string;
  /** Can this price win "Lowest price"? */
  rankEligible: boolean;
};

const HOUR = 3_600_000;

export function checkedAgoLabel(ageMs: number): string {
  const minutes = Math.floor(ageMs / 60_000);
  if (minutes < 1) return "Checked just now";
  if (minutes < 60) return `Checked ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(ageMs / HOUR);
  if (hours < 48) return `Checked ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(ageMs / (24 * HOUR));
  return `Checked ${days} days ago`;
}

export function freshness(checkedAt: string | Date, now: Date = new Date()): Freshness {
  const t = typeof checkedAt === "string" ? Date.parse(checkedAt) : checkedAt.getTime();
  if (!Number.isFinite(t)) {
    // An unreadable check time is treated as too old to show.
    return { state: "hidden", ageHours: Infinity, label: "Check time unknown", rankEligible: false };
  }
  // A check time slightly in the future (clock skew) counts as "just now".
  const ageMs = Math.max(0, now.getTime() - t);
  const ageHours = ageMs / HOUR;
  const state: FreshnessState =
    ageHours <= FRESH_HOURS ? "fresh" : ageHours <= HIDE_AFTER_HOURS ? "may_have_changed" : "hidden";
  return { state, ageHours: Math.floor(ageHours), label: checkedAgoLabel(ageMs), rankEligible: state === "fresh" };
}
