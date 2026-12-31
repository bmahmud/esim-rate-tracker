/**
 * Money helpers. All amounts are integer minor units plus an ISO 4217 code.
 * Never use floating point arithmetic on prices.
 */

const EXPONENTS: Record<string, number> = {
  USD: 2, EUR: 2, GBP: 2, AED: 2, SAR: 2, TRY: 2, AUD: 2, CAD: 2, CHF: 2,
  SGD: 2, HKD: 2, NZD: 2, BSD: 2, CNY: 2, INR: 2, THB: 2, MYR: 2,
  JPY: 0, KRW: 0, VND: 0, IDR: 2,
};

export function currencyExponent(currency: string): number {
  const exp = EXPONENTS[currency.toUpperCase()];
  if (exp === undefined) throw new Error(`Unknown currency exponent for ${currency}`);
  return exp;
}

export function isKnownCurrency(code: string): boolean {
  return EXPONENTS[code.toUpperCase()] !== undefined;
}

/**
 * Convert a decimal string ("14.90", "1,299.00", "27") to integer minor units.
 * Throws if the value has more precision than the currency allows
 * (e.g. "0.0048" USD) or is not a plain decimal.
 */
export function decimalToMinor(input: string | number, currency: string): number {
  // A JS number like 14.9 prints as its shortest exact decimal, which is safe to re-parse.
  let s = typeof input === "number" ? numberToPlainString(input) : input.trim();
  // Thousands separators only in the strict "1,234.56" form.
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new Error(`Not a plain decimal amount: "${input}"`);
  const exp = currencyExponent(currency);
  const whole = m[1];
  let frac = m[2] ?? "";
  if (frac.length > exp) {
    if (/[^0]/.test(frac.slice(exp))) {
      throw new Error(`"${input}" has more precision than ${currency} allows`);
    }
    frac = frac.slice(0, exp);
  }
  frac = frac.padEnd(exp, "0");
  const minor = Number(whole + frac);
  if (!Number.isSafeInteger(minor)) throw new Error(`Amount out of range: "${input}"`);
  return minor;
}

function numberToPlainString(n: number): string {
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid amount: ${n}`);
  const s = String(n);
  if (/e/i.test(s)) throw new Error(`Amount in exponent form not supported: ${s}`);
  return s;
}

/** Parse "0.19 EUR", "14.90 USD", "USD 14.90". */
export function parseAmountWithCode(text: string): { amountMinor: number; currency: string } {
  const t = text.trim();
  let m = /^([\d.,]+)\s*([A-Z]{3})$/.exec(t);
  if (m) return { amountMinor: decimalToMinor(m[1], m[2]), currency: m[2] };
  m = /^([A-Z]{3})\s*([\d.,]+)$/.exec(t);
  if (m) return { amountMinor: decimalToMinor(m[2], m[1]), currency: m[1] };
  throw new Error(`Cannot parse amount with currency code: "${text}"`);
}

export function formatMinor(amountMinor: number, currency: string): string {
  const exp = currencyExponent(currency);
  const neg = amountMinor < 0;
  const abs = Math.abs(amountMinor).toString().padStart(exp + 1, "0");
  const whole = exp ? abs.slice(0, -exp) : abs;
  const frac = exp ? "." + abs.slice(-exp) : "";
  return `${neg ? "-" : ""}${whole}${frac} ${currency}`;
}

/** Relative difference between two minor amounts in the same currency, as a fraction of the smaller. */
export function relativeDiff(a: number, b: number): number {
  const lo = Math.min(a, b);
  if (lo <= 0) return Infinity;
  return Math.abs(a - b) / lo;
}
