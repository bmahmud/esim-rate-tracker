import type { PlanType } from "./types";

/** 1 GB = 1024 MB, matching esimdata's data_mb (5 GB = 5120). */
export const MB_PER_GB = 1024;

const DAILY_RE = /(\ba day\b|\bper day\b|\/\s*day\b|\bdaily\b|\beach day\b)/i;
const UNLIMITED_RE = /\bunlimited\b/i;

function amountToMb(num: string, unit: string): number | null {
  const n = Number(num.replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  const u = unit.toUpperCase();
  if (u === "GB") return Math.round(n * MB_PER_GB);
  if (u === "MB") return Math.round(n);
  if (u === "TB") return Math.round(n * MB_PER_GB * MB_PER_GB);
  return null;
}

const SIZE_RE = /(\d[\d,]*(?:\.\d+)?)\s*(GB|MB|TB)\b/i;

export type ParsedData = { planType: Exclude<PlanType, "payg">; dataMb: number | null };

/**
 * Parse a data description such as "5 GB", "500 MB a day", "Daily 500MB", "1 GB/day",
 * "1,000 MB" or "Unlimited". Returns null when the text cannot be read with confidence.
 */
export function parseDataText(text: string | null | undefined): ParsedData | null {
  if (!text) return null;
  const t = text.trim();
  if (UNLIMITED_RE.test(t) && !SIZE_RE.test(t)) return { planType: "unlimited", dataMb: null };
  const m = SIZE_RE.exec(t);
  if (!m) return null;
  const mb = amountToMb(m[1], m[2]);
  if (mb === null) return null;
  if (DAILY_RE.test(t)) return { planType: "daily", dataMb: mb };
  return { planType: "fixed", dataMb: mb };
}

/**
 * For unlimited plans: read an explicitly stated daily high-speed cap and the speed after it.
 * Only explicit wording counts ("1GB/day … then 1 Mbps", "3 GB per day high speed").
 */
export function parseUnlimitedLimits(text: string | null | undefined): {
  dailyCapMb: number | null;
  throttleText: string | null;
} {
  if (!text) return { dailyCapMb: null, throttleText: null };
  let dailyCapMb: number | null = null;
  const cap = /(\d[\d,]*(?:\.\d+)?)\s*(GB|MB)\s*(?:\/\s*day|per day|a day|daily)/i.exec(text);
  if (cap) dailyCapMb = amountToMb(cap[1], cap[2]);
  let throttleText: string | null = null;
  const thr = /(?:then|after(?: that)?|reduced to|throttled to|slows? to)\s*(\d+(?:\.\d+)?\s*(?:kbps|Mbps))/i.exec(text);
  if (thr) throttleText = thr[1].replace(/\s+/g, " ");
  return { dailyCapMb, throttleText };
}

/** "30 days", "1 day", "30 Days", "1 month" (not accepted: months are ambiguous). */
export function parseValidityDays(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = /(\d+)\s*(day|days)\b/i.exec(text);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** "63 countries" → 63; "This destination" → null. */
export function parseCountriesCount(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = /(\d+)\s*(countries|destinations)/i.exec(text);
  return m ? Number(m[1]) : null;
}
