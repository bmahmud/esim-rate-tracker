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

// A number followed by GB/MB/days is a size or validity, not a price ("$4.00 USD 3 GB" is $4.00, then 3 GB).
// A trailing code after a symbol price ("$4.00 USD") belongs to that price unless a number follows.
const PRICE_RE =
  /(?:(US\$|\$|€|£|USD|EUR|GBP|AED|AUD)\s?(\d+(?:[.,]\d{1,2})?)(?![\d.,]|\s?(?:GB|MB|days?)\b)(?:\s?(?:USD|EUR|GBP|AED|AUD)\b(?!\s?\d))?)|(?:(\d+(?:[.,]\d{1,2})?)\s?(USD|EUR|GBP|AED|AUD|€|\$))/y;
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
  // "ON SALE USD ~~16~~ 12": a currency label that ends one run applies to the bare
  // numbers that start the following runs (struck or not), until a run starts otherwise.
  let carry: string | null = null;
  for (const run of runs) {
    let t = run.text.replace(/\s+/g, " ").replace(/(\$|€|£)\s+(\d)/g, "$1$2");
    if (carry && /^ ?\d/.test(t)) t = carry + " " + t.trimStart();
    else carry = null;
    const tail = /(?:^|\s)(US\$|\$|€|£|USD|EUR|GBP|AED|AUD) ?$/.exec(t);
    if (tail) carry = tail[1];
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

/**
 * "card" (default): validity must sit next to the size (or be the only validity in the block).
 * "heading": the page lists plans under validity headings ("7 days" → 3 GB $7, 5 GB $9);
 *   the validity is the most recent one before the size.
 */
export type JudgeMode = "card" | "heading";

type PriceTok = Extract<Tok, { kind: "price" }>;

function priceVerdict(after: Tok[], plan: PlanSpec, segText: string): LiveVerdict {
  const price = after.find((t): t is PriceTok => t.kind === "price" && !t.struck);
  if (!price) return { result: "unverified", reason: "no current (non-struck) price after the plan size", liveText: segText, liveAmountMinor: null, liveCurrency: null };
  if (price.currency !== plan.currency) {
    return { result: "unverified", reason: `page shows ${price.currency}, source is ${plan.currency}`, liveText: segText, liveAmountMinor: price.amountMinor, liveCurrency: price.currency };
  }
  if (price.amountMinor === plan.amountMinor) {
    return { result: "match", reason: "", liveText: segText, liveAmountMinor: price.amountMinor, liveCurrency: price.currency };
  }
  const struckSame = after.some((t) => t.kind === "price" && t.struck && t.currency === plan.currency && t.amountMinor === plan.amountMinor);
  return {
    result: "mismatch",
    reason: struckSame ? "stored price equals the page's struck-through (\"was\") price; the page sells it lower now (sale)" : "",
    liveText: segText, liveAmountMinor: price.amountMinor, liveCurrency: price.currency,
  };
}

export function judgeLiveBlock(runs: TextRun[], plan: PlanSpec, mode: JudgeMode = "card"): LiveVerdict {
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
    if (mode === "heading") {
      let h = i - 1;
      while (h >= 0 && toks[h].kind !== "days") h--;
      const heading = h >= 0 ? (toks[h] as Extract<Tok, { kind: "days" }>) : null;
      const segText = [...(heading ? [heading] : []), toks[i], ...after].map((t) => t.text).join(" ");
      if (!heading || heading.value !== plan.validityDays) {
        verdicts.push({ result: "unverified", reason: `validity ${plan.validityDays} d is not the heading over this size`, liveText: segText, liveAmountMinor: null, liveCurrency: null });
        continue;
      }
      // Card text between the size and its price may repeat a validity ("1 GB · 7 days $4"): it must agree.
      // A validity after the price is the next heading, not this row's.
      const firstPrice = after.findIndex((t) => t.kind === "price");
      const own = firstPrice < 0 ? after : after.slice(0, firstPrice);
      const ownDays = own.filter((t) => t.kind === "days").map((t) => (t as Extract<Tok, { kind: "days" }>).value);
      if (ownDays.some((d) => d !== plan.validityDays)) {
        verdicts.push({ result: "unverified", reason: "a different validity is shown after the size", liveText: segText, liveAmountMinor: null, liveCurrency: null });
        continue;
      }
      verdicts.push(priceVerdict(after, plan, segText));
      continue;
    }
    // A validity after this row's price belongs to the next card, so only look up to the price.
    const fp = after.findIndex((t) => t.kind === "price");
    const afterUntilPrice = fp < 0 ? after : after.slice(0, fp);
    const segDays = [...before, ...afterUntilPrice].flatMap((t) => (t.kind === "days" ? [t.value] : []));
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
    verdicts.push(priceVerdict(after, plan, segText));
  }
  return (
    verdicts.find((v) => v.result === "match") ??
    verdicts.find((v) => v.result === "mismatch") ??
    verdicts[0]
  );
}
