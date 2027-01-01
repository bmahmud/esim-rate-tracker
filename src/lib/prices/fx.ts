import { politeFetch } from "./http";
import { currencyExponent, isKnownCurrency } from "./money";

/**
 * Daily exchange rates from the European Central Bank reference rates (EUR base).
 * Used only to rank and label non-USD prices ("about $2.90 (€2.49)"). The original
 * amount stays the source of truth. All arithmetic is integer (BigInt) on the
 * decimal rate strings: no floats.
 */

export const ECB_DAILY_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

/** rates[code] = units of `code` per 1 EUR, as the decimal string the ECB publishes. */
export type RateTable = { date: string; source: "ECB"; rates: Record<string, string> };

export function parseEcbDailyXml(xml: string): RateTable {
  const date = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
  if (!date) throw new Error("ECB XML: no rate date");
  const rates: Record<string, string> = { EUR: "1" };
  for (const m of xml.matchAll(/<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"](\d+(?:\.\d+)?)['"]\s*\/>/g)) {
    rates[m[1]] = m[2];
  }
  if (!rates.USD) throw new Error("ECB XML: no USD rate");
  return { date, source: "ECB", rates };
}

export async function fetchEcbRates(): Promise<RateTable> {
  const res = await politeFetch(ECB_DAILY_URL, { headers: { Accept: "application/xml, text/xml" }, ttlMs: 60 * 60 * 1000 });
  if (res.status !== 200) throw new Error(`ECB rates: HTTP ${res.status}`);
  return parseEcbDailyXml(res.body);
}

const SCALE = 12;
const TWO = BigInt(2);
const TEN = BigInt(10);

function decimalToScaled(s: string): bigint {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s.trim());
  if (!m) throw new Error(`bad rate "${s}"`);
  const frac = (m[2] ?? "").slice(0, SCALE).padEnd(SCALE, "0");
  return BigInt(m[1] + frac);
}

/** Round a positive rational n/d to the nearest integer, halves up. */
function roundDiv(n: bigint, d: bigint): bigint {
  return (TWO * n + d) / (TWO * d);
}

/**
 * Convert an amount to another currency's minor units using EUR-based rates.
 * Returns null when either rate is missing: then the price is not compared or ranked
 * against other currencies.
 */
export function convertMinor(amountMinor: number, from: string, to: string, table: RateTable): number | null {
  if (from === to) return amountMinor;
  if (!isKnownCurrency(from) || !isKnownCurrency(to)) return null;
  const rFrom = table.rates[from];
  const rTo = table.rates[to];
  if (!rFrom || !rTo) return null;
  // to_minor = amount_minor / 10^expFrom / rFrom * rTo * 10^expTo
  const n = BigInt(amountMinor) * decimalToScaled(rTo) * TEN ** BigInt(currencyExponent(to));
  const d = decimalToScaled(rFrom) * TEN ** BigInt(currencyExponent(from));
  const out = roundDiv(n, d);
  if (out > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(out);
}

export function toUsdMinor(amountMinor: number, currency: string, table: RateTable | null): number | null {
  if (currency === "USD") return amountMinor;
  if (!table) return null;
  return convertMinor(amountMinor, currency, "USD", table);
}
