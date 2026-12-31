import { decimalToMinor } from "./money";
import { MB_PER_GB } from "./parse";

/**
 * Decide whether a block of text read from a provider's live page confirms a stored price.
 *
 * Input: the block's text runs in document order, each flagged struck-through or not.
 * The rules are strict on purpose: when the page does not let us tie one price to
 * this exact plan (size + validity), the answer is "unverified", never a match.
 */

export type TextRun = { text: string; struck: boolean };

export type PlanSpec = {
  planType: "fixed" | "daily" | "unlimited" | "payg";
  dataMb: number | null;
  validityDays: number;
  amountMinor: number;
  currency: string;
};

export type LiveVerdict = {
  result: "match" | "mismatch" | "unverified";
  reason: string;
  liveText: string | null;
  liveAmountMinor: number | null;
  liveCurrency: string | null;
};

type Tok =
  | { kind: "size"; value: string; text: string }
  | { kind: "days"; value: number; text: string }
  | { kind: "price"; amountMinor: number; currency: string; struck: boolean; text: string };

const PRICE_RE =
  /(?:(US\$|\$|€|£|USD|EUR|GBP|AED|AUD)\s?(\d+(?:[.,]\d{1,2})?))|(?:(\d+(?:[.,]\d{1,2})?)\s?(USD|EUR|GBP|AED|AUD|€|\$))/y;
const SIZE_RE = /(\d+(?:\.\d+)?)\s?(GB|MB)\b(\s?(?:\/\s?day|per day|a day|daily))?/iy;
const UNL_RE = /unlimited/iy;
const DAYS_RE = /(\d+)[\s-]?(?:days?|DAYS?|Days?)\b/y;
const PER_UNIT_RE = /^\s?(?:\/|per)\s?(?:GB|MB|day)\b/i;

function currencyOf(sym: string): string {
  if (/US\$|\$|USD/.test(sym)) return "USD";
  if (/€|EUR/.test(sym)) return "EUR";
  if (/£|GBP/.test(sym)) return "GBP";
  return sym.toUpperCase();
}

export function sizeKey(planType: PlanSpec["planType"], dataMb: number | null): string {
  if (planType === "unlimited") return "unl";
  if (planType === "daily") return `${dataMb}/day`;
  return String(dataMb);
}

/** Tokenise text runs into sizes, validities and prices, in order. */
export function tokenize(runs: TextRun[]): Tok[] {
  const out: Tok[] = [];
  for (const run of runs) {
    const t = run.text.replace(/\s+/g, " ").replace(/(\$|€|£)\s+(\d)/g, "$1$2");
    let i = 0;
    while (i < t.length) {
      let m: RegExpExecArray | null;
      // A digit directly before means we're mid-number; skip.
      const prevIsDigit = i > 0 && /[\d.,]/.test(t[i - 1]);
      PRICE_RE.lastIndex = i;
      if (!prevIsDigit && (m = PRICE_RE.exec(t))) {
        const sym = m[1] ?? m[4];
        const num = (m[2] ?? m[3]).replace(",", ".");
        const rest = t.slice(i + m[0].length);
        if (!PER_UNIT_RE.test(rest)) {
          try {
            out.push({ kind: "price", amountMinor: decimalToMinor(num, currencyOf(sym)), currency: currencyOf(sym), struck: run.struck, text: m[0] });
          } catch {
            /* unknown currency or precision: ignore */
          }
        }
        i += m[0].length;
        continue;
      }
      SIZE_RE.lastIndex = i;
      if (!prevIsDigit && (m = SIZE_RE.exec(t))) {
        const n = Number(m[1]);
        const mb = m[2].toUpperCase() === "GB" ? Math.round(n * MB_PER_GB) : Math.round(n);
        out.push({ kind: "size", value: m[3] ? `${mb}/day` : String(mb), text: m[0] });
        i += m[0].length;
        continue;
      }
      UNL_RE.lastIndex = i;
      if ((m = UNL_RE.exec(t))) {
        out.push({ kind: "size", value: "unl", text: m[0] });
        i += m[0].length;
        continue;
      }
      DAYS_RE.lastIndex = i;
      if (!prevIsDigit && (m = DAYS_RE.exec(t))) {
        out.push({ kind: "days", value: Number(m[1]), text: m[0] });
        i += m[0].length;
        continue;
      }
      i++;
    }
  }
  return out;
}

export function judgeLiveBlock(runs: TextRun[], plan: PlanSpec): LiveVerdict {
  const none = { liveText: null, liveAmountMinor: null, liveCurrency: null };
  const toks = tokenize(runs);
  const want = sizeKey(plan.planType, plan.dataMb);
  const sizeIdx = toks.flatMap((t, i) => (t.kind === "size" && t.value === want ? [i] : []));
  if (!sizeIdx.length) return { result: "unverified", reason: "plan size not found in the block", ...none };
  const allDays = new Set(toks.flatMap((t) => (t.kind === "days" ? [t.value] : [])));
  if (!allDays.size) return { result: "unverified", reason: "no validity shown in the block", ...none };

  const verdicts: LiveVerdict[] = [];
  for (const i of sizeIdx) {
    let prev = i - 1;
    while (prev >= 0 && toks[prev].kind !== "size") prev--;
    let next = i + 1;
    while (next < toks.length && toks[next].kind !== "size") next++;
    const before = toks.slice(prev + 1, i);
    const after = toks.slice(i + 1, next);
    const segDays = [...before, ...after].flatMap((t) => (t.kind === "days" ? [t.value] : []));
    const validityTied = segDays.includes(plan.validityDays) || (allDays.size === 1 && allDays.has(plan.validityDays));
    const segText = [...before, toks[i], ...after].map((t) => t.text).join(" ");
    if (!validityTied) {
      verdicts.push({
        result: "unverified",
        reason: allDays.has(plan.validityDays)
          ? "block shows several validity periods; cannot tie a price to this plan"
          : `validity ${plan.validityDays} d not shown with this size`,
        liveText: segText, liveAmountMinor: null, liveCurrency: null,
      });
      continue;
    }
    const price = after.find((t): t is Extract<Tok, { kind: "price" }> => t.kind === "price" && !t.struck);
    if (!price) {
      verdicts.push({ result: "unverified", reason: "no current (non-struck) price after the plan size", liveText: segText, liveAmountMinor: null, liveCurrency: null });
      continue;
    }
    if (price.currency !== plan.currency) {
      verdicts.push({ result: "unverified", reason: `page shows ${price.currency}, source is ${plan.currency}`, liveText: segText, liveAmountMinor: price.amountMinor, liveCurrency: price.currency });
      continue;
    }
    verdicts.push({
      result: price.amountMinor === plan.amountMinor ? "match" : "mismatch",
      reason: "",
      liveText: segText, liveAmountMinor: price.amountMinor, liveCurrency: price.currency,
    });
  }
  return (
    verdicts.find((v) => v.result === "match") ??
    verdicts.find((v) => v.result === "mismatch") ??
    verdicts[0]
  );
}
