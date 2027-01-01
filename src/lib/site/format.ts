import { currencyExponent } from "../prices/money";
import { MB_PER_GB } from "../prices/parse";

/**
 * Display helpers for prices. Integer minor units in, text out: no floating point on money.
 * The original currency is always shown; a USD figure for another currency is "about $x".
 */

const SYMBOLS: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };

/** "$5.49", "€6.45", "£5.00", "AED 35.00", "JPY 500". */
export function money(amountMinor: number, currency: string): string {
  const exp = currencyExponent(currency);
  const abs = Math.abs(amountMinor).toString().padStart(exp + 1, "0");
  const whole = (exp ? abs.slice(0, -exp) : abs).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const num = exp ? `${whole}.${abs.slice(-exp)}` : whole;
  const sign = amountMinor < 0 ? "-" : "";
  const sym = SYMBOLS[currency];
  return sym ? `${sign}${sym}${num}` : `${sign}${currency} ${num}`;
}

export type PriceDisplay = {
  /** The main figure: "$5.49", "about $7.55" or "AED 35.00". */
  main: string;
  /** The original amount when the main figure is a conversion: "€6.45". */
  original: string | null;
  /** Screen-reader text. */
  label: string;
};

export function priceDisplay(o: { amountMinor: number; currency: string; usdMinor: number | null }): PriceDisplay {
  const orig = money(o.amountMinor, o.currency);
  if (o.currency === "USD") return { main: orig, original: null, label: orig };
  if (o.usdMinor === null) return { main: orig, original: null, label: orig };
  const usd = money(o.usdMinor, "USD");
  return { main: `about ${usd}`, original: orig, label: `about ${usd} (${orig})` };
}

/** "$1.10/GB" from US cents per GB. */
export function perGb(usdPerGbMinor: number | null): string | null {
  return usdPerGbMinor === null ? null : `${money(usdPerGbMinor, "USD")}/GB`;
}

/** "1 day", "15 days". */
export function daysLabel(days: number): string {
  return `${days} day${days === 1 ? "" : "s"}`;
}

/** "5 GB" for a grid row key. */
export function dataChoiceLabel(data: string): string {
  return data === "unlimited" ? "Unlimited" : `${data} GB`;
}

/** Whole GB from MB, used in short cell labels ("12 GB", "500 MB"). */
export function sizeShort(mb: number): string {
  return mb >= MB_PER_GB ? `${+(mb / MB_PER_GB).toFixed(2)} GB` : `${mb} MB`;
}

/** Regional indicator letters for a country code: "JP" → 🇯🇵. */
export function flagEmoji(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
