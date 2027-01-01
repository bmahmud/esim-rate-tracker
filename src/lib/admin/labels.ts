import { freshness } from "../prices/freshness";
import { currencyExponent, formatMinor } from "../prices/money";

/** Plain words for admin screens. Pure. */

export function sourceLabel(kind: string, ref: string): string {
  if (kind === "esimdata") return `esimdata (${ref})`;
  if (kind === "esimadvice") return `eSIMAdvice (${ref})`;
  if (kind === "page") return ref === "custom" ? "Provider's page (selectors)" : `Provider's page (${ref} reader)`;
  if (kind === "manual") return "Manual prices";
  return `${kind} (${ref})`;
}

export const STATE_LABEL: Record<string, string> = {
  live: "On",
  draft: "Off: needs a test and approval",
  paused: "Paused",
  removed: "Removed",
  manual: "On (manual)",
};

export const SITE_STATUS_LABEL: Record<string, string> = {
  active: "Shown",
  paused: "Hidden",
  removed: "Removed",
};

export const REVIEW_KIND_LABEL: Record<string, string> = {
  sources_disagree: "Sources disagree by more than 5%",
  large_change: "Price changed by more than 40%",
  non_positive: "Price of zero or less",
  missing_currency: "Currency missing",
  currency_changed: "Currency changed",
  plan_count_drop: "Plan count fell by more than half",
  rejected_plan: "Plans the reader rejected",
};

export const REVIEW_HELP: Record<string, string> = {
  sources_disagree: "The page shows the most recent price with \"Sources disagree\" and keeps it out of Lowest price until they agree. Check the provider's site, then mark resolved (or pause the wrong source).",
  large_change: "The new price is held. Check the provider's site: approve to publish it, or reject to keep it off.",
  non_positive: "A price of zero or less is never published. Reject it; if the source keeps sending it, pause the source.",
  missing_currency: "Prices without a currency are never published. Reject, and check the source.",
  currency_changed: "The plan's currency changed. Approve only if the provider really changed currency.",
  plan_count_drop: "The source returned less than half its usual plans, so this batch's new prices are held. Approve if the provider really dropped plans.",
  rejected_plan: "These plans failed validation and were not stored. Look at the examples; the reader may need fixing.",
};

export function ago(isoTime: string | null, now: Date): string {
  if (!isoTime) return "never";
  return freshness(isoTime, now).label.replace(/^Checked /, "");
}

export function freshnessLabel(isoTime: string, now: Date): { text: string; tone: "ok" | "warn" | "bad" } {
  const f = freshness(isoTime, now);
  if (f.state === "fresh") return { text: f.label, tone: "ok" };
  if (f.state === "may_have_changed") return { text: `${f.label}: shown as "May have changed"`, tone: "warn" };
  return { text: `${f.label}: hidden (over 7 days)`, tone: "bad" };
}

export const moneyText = (minor: number, currency: string | null) => (currency ? formatMinor(minor, currency) : `${minor} (no currency)`);

/** Minor units → plain decimal string ("850" USD → "8.50"), without floats. */
export function minorToDecimal(minor: number, currency: string): string {
  const exp = currencyExponent(currency);
  const s = String(Math.abs(minor)).padStart(exp + 1, "0");
  return (minor < 0 ? "-" : "") + (exp ? `${s.slice(0, -exp)}.${s.slice(-exp)}` : s);
}
