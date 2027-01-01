import * as cheerio from "cheerio";
import { z } from "zod";
import { BlockedUrlError, safeFetch } from "../../net/safe-fetch";
import { fillCountryTemplate, type CountryLinkInfo } from "../../site/buy-link";
import { currencyExponent, decimalToMinor, isKnownCurrency } from "../money";
import { parseDataText, parseUnlimitedLimits, parseValidityDays } from "../parse";
import { isAllowedByRules, parseRobots } from "../robots";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../types";
import { isChallengePage } from "./pages/index";
import { extractJsonLd, textHasPrice, visibleTextWithoutStruck } from "./pages/common";

/**
 * A page adapter set up in /admin, without code: the owner gives the page's currency and either
 * reads the page's structured data (JSON-LD Product offers) or gives CSS selectors for each plan.
 *
 * Accuracy rules (SPEC): struck-through "was" prices are removed before reading, a plan whose
 * price, data or validity can't be read with confidence is skipped (missing beats wrong), the
 * currency must agree with what the page shows, and no AI model reads anything.
 */

function validSelector(s: string): boolean {
  try {
    cheerio.load("<div></div>")(s);
    return true;
  } catch {
    return false;
  }
}

const selector = z.string().trim().max(300).refine(validSelector, "not a valid CSS selector");

export const CustomPageConfig = z
  .object({
    mode: z.enum(["jsonld", "css"]),
    /** The currency the page shows prices in (checked against the page text). */
    currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).refine(isKnownCurrency, "currency not supported"),
    scope: z.enum(["country", "regional", "global"]).default("country"),
    item: selector.optional(),
    price: selector.optional(),
    data: selector.optional(),
    validity: selector.optional(),
    name: selector.optional(),
    /** Extra elements to drop before reading (e.g. a "was" price the default rules miss). */
    exclude: selector.optional(),
  })
  .superRefine((c, ctx) => {
    if (c.mode !== "css") return;
    if (!c.item) ctx.addIssue({ code: "custom", path: ["item"], message: "CSS mode needs a selector for each plan" });
    if (!c.price) ctx.addIssue({ code: "custom", path: ["price"], message: "CSS mode needs a price selector" });
    if (!c.data && !c.name) ctx.addIssue({ code: "custom", path: ["data"], message: "give a data selector or a name selector that includes the data" });
    if (!c.validity && !c.name) ctx.addIssue({ code: "custom", path: ["validity"], message: "give a validity selector or a name selector that includes the days" });
  });
export type CustomPageConfig = z.infer<typeof CustomPageConfig>;

/** Elements that hold an old or crossed-out price on common shop themes. */
const STRUCK = [
  "del", "s", "strike",
  "[style*='line-through']", "[class*='line-through']", "[class*='strike']",
  "[class*='compare']", "[class*='was-price']", "[class*='old-price']", "[class*='regular-price']",
  "[class*='price--regular']", "[class*='original-price']",
].join(", ");

const DOLLAR_CURRENCIES = new Set(["USD", "AUD", "CAD", "SGD", "HKD", "NZD", "BSD"]);
const SYMBOL_CURRENCY: [RegExp, string][] = [[/€/, "EUR"], [/£/, "GBP"], [/₹/, "INR"], [/₩/, "KRW"], [/฿/, "THB"]];
const AMOUNT_RE = /\d[\d.,\s]*\d|\d/g;

/** "1,299.00" / "1.299,00" / "12,99" / "12.99" / "1 299" → plain "1299.00"-style decimal, or null if unclear. */
export function normalizeAmount(raw: string): string | null {
  const s = raw.replace(/\s/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const decimalSep = lastDot > lastComma ? "." : ",";
    const thousandsSep = decimalSep === "." ? "," : ".";
    const [int, frac] = [s.slice(0, s.lastIndexOf(decimalSep)), s.slice(s.lastIndexOf(decimalSep) + 1)];
    if (!new RegExp(`^\\d{1,3}(\\${thousandsSep}\\d{3})*$`).test(int) || !/^\d{1,2}$/.test(frac)) return null;
    return `${int.split(thousandsSep).join("")}.${frac}`;
  }
  const sep = lastDot >= 0 ? "." : lastComma >= 0 ? "," : null;
  if (!sep) return s;
  const parts = s.split(sep);
  if (parts.length === 2 && /^\d{1,2}$/.test(parts[1])) return `${parts[0]}.${parts[1]}`; // decimal
  // "12.999" could be 12999 (dot thousands) or a typo: too risky with one dot group, so it's unclear.
  if (sep === "." && parts.length === 2) return null;
  if (/^\d{1,3}$/.test(parts[0]) && parts.slice(1).every((p) => /^\d{3}$/.test(p))) return parts.join(""); // thousands
  return null;
}

export type PriceRead = { ok: true; amountMinor: number; text: string } | { ok: false; reason: string };

/** Read one price from visible text (struck-through parts already removed). */
export function readPrice(text: string, currency: string): PriceRead {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return { ok: false, reason: "price text is empty" };
  const codes = [...t.matchAll(/\b([A-Z]{3})\b/g)].map((m) => m[1]).filter(isKnownCurrency);
  if (codes.some((c) => c !== currency)) return { ok: false, reason: `page shows ${codes.find((c) => c !== currency)}, expected ${currency}` };
  for (const [re, cur] of SYMBOL_CURRENCY) {
    if (re.test(t) && cur !== currency) return { ok: false, reason: `page shows ${cur}, expected ${currency}` };
  }
  if (/\$/.test(t) && !DOLLAR_CURRENCIES.has(currency)) return { ok: false, reason: `page shows a $ price, expected ${currency}` };
  const amounts = [...new Set((t.match(AMOUNT_RE) ?? []).map(normalizeAmount))];
  if (amounts.length === 0) return { ok: false, reason: `no amount in "${t}"` };
  if (amounts.length > 1 || amounts[0] === null) return { ok: false, reason: `more than one amount or an unclear amount in "${t}"` };
  try {
    const amountMinor = decimalToMinor(amounts[0]!, currency);
    if (amountMinor <= 0) return { ok: false, reason: `amount is zero in "${t}"` };
    return { ok: true, amountMinor, text: t };
  } catch (e) {
    return { ok: false, reason: (e as Error).message };
  }
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

type Candidate = { name: string; priceText: string; amountMinor: number; dataText: string; validityText: string; raw: unknown };

function toPlan(c: Candidate, ctx: { providerSlug: string; countryCode: string; pageUrl: string; fetchedAt: string; config: CustomPageConfig }, problems: AdapterProblem[]) {
  const data = parseDataText(c.dataText);
  const days = parseValidityDays(c.validityText);
  if (!data) {
    problems.push({ level: "warn", message: `skipped "${c.name}": data amount not readable from "${c.dataText}"`, url: ctx.pageUrl });
    return null;
  }
  if (!days) {
    problems.push({ level: "warn", message: `skipped "${c.name}": validity not readable from "${c.validityText}"`, url: ctx.pageUrl });
    return null;
  }
  const limits = data.planType === "unlimited" ? parseUnlimitedLimits(`${c.dataText} ${c.name}`) : { dailyCapMb: null, throttleText: null };
  return {
    providerSlug: ctx.providerSlug,
    source: "page:custom" as const,
    sourcePlanId: [slugify(c.name) || "plan", data.planType, data.dataMb ?? "u", days].join("|"),
    sourceUrl: ctx.pageUrl,
    countryCode: ctx.countryCode,
    name: c.name || `${c.dataText} ${days} days`,
    amountMinor: c.amountMinor,
    currency: ctx.config.currency,
    priceText: c.priceText,
    planType: data.planType,
    dataMb: data.dataMb,
    dataText: c.dataText,
    dailyCapMb: limits.dailyCapMb,
    throttleText: limits.throttleText,
    validityDays: days,
    scope: ctx.config.scope,
    coverageLabel: null,
    countriesCovered: null,
    fiveG: null,
    hotspot: null,
    networks: null,
    coupon: null,
    introOffer: null,
    buyUrl: ctx.pageUrl,
    buyUrlViaThirdParty: false,
    checkedAt: ctx.fetchedAt,
    raw: c.raw,
  };
}

const typeIs = (v: unknown, t: string) => v === t || (Array.isArray(v) && v.includes(t));

/** Pure: read plans from a fetched page with the owner's settings. */
export function parseCustomPage(
  html: string,
  pageUrl: string,
  ctx: { providerSlug: string; countryCode: string; fetchedAt: string; config: CustomPageConfig },
): AdapterResult {
  const problems: AdapterProblem[] = [];
  const { config } = ctx;
  const $ = cheerio.load(html);
  if (config.exclude) $(config.exclude).remove();
  const candidates: Candidate[] = [];
  const full = { ...ctx, pageUrl };

  if (config.mode === "jsonld") {
    const visible = visibleTextWithoutStruck($);
    const checkVisible = currencyExponent(config.currency) === 2;
    for (const node of extractJsonLd($)) {
      if (!typeIs(node["@type"], "Product")) continue;
      const productName = typeof node.name === "string" ? node.name : "";
      const offers = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];
      for (const o of offers as Record<string, unknown>[]) {
        if (!o || typeIs(o["@type"], "AggregateOffer")) continue; // a "from" price, not a plan
        const name = (typeof o.name === "string" && o.name) || productName;
        const cur = typeof o.priceCurrency === "string" ? o.priceCurrency.toUpperCase() : null;
        if (cur !== config.currency) {
          problems.push({ level: "warn", message: `skipped "${name}": offer currency ${cur ?? "missing"}, expected ${config.currency}`, url: pageUrl });
          continue;
        }
        const priceStr = typeof o.price === "number" ? String(o.price) : typeof o.price === "string" ? o.price : null;
        let amountMinor: number;
        try {
          if (!priceStr) throw new Error("no price");
          amountMinor = decimalToMinor(priceStr, config.currency);
        } catch (e) {
          problems.push({ level: "warn", message: `skipped "${name}": ${(e as Error).message}`, url: pageUrl });
          continue;
        }
        if (amountMinor <= 0) {
          problems.push({ level: "warn", message: `skipped "${name}": price is zero`, url: pageUrl });
          continue;
        }
        if (checkVisible && !textHasPrice(visible, amountMinor, config.currency)) {
          problems.push({ level: "warn", message: `skipped "${name}": ${priceStr} ${config.currency} is in the page data but not shown on the page`, url: pageUrl });
          continue;
        }
        candidates.push({ name, priceText: `${priceStr} ${config.currency}`, amountMinor, dataText: name, validityText: name, raw: { jsonld: o, product: productName } });
      }
    }
    if (!candidates.length && !problems.length) problems.push({ level: "error", message: "no JSON-LD Product offers found on the page", url: pageUrl });
  } else {
    const items = $(config.item!);
    if (!items.length) problems.push({ level: "error", message: `no elements match the plan selector "${config.item}"`, url: pageUrl });
    items.each((i, el) => {
      const item = $(el).clone();
      item.find(STRUCK).remove();
      item.find("script, style, noscript, template").remove();
      const textOf = (sel: string | undefined) => (sel ? item.find(sel).first().text().replace(/\s+/g, " ").trim() : "");
      const name = textOf(config.name) || `Plan ${i + 1}`;
      const priceEls = item.find(config.price!);
      if (priceEls.length !== 1) {
        problems.push({ level: "warn", message: `skipped "${name}": price selector matched ${priceEls.length} elements, expected 1`, url: pageUrl });
        return;
      }
      const read = readPrice(priceEls.text(), config.currency);
      if (!read.ok) {
        problems.push({ level: "warn", message: `skipped "${name}": ${read.reason}`, url: pageUrl });
        return;
      }
      const dataText = textOf(config.data) || name;
      const validityText = textOf(config.validity) || name;
      candidates.push({ name, priceText: read.text, amountMinor: read.amountMinor, dataText, validityText, raw: { item: i, name, price: read.text, data: dataText, validity: validityText } });
    });
  }

  const plans = candidates.map((c) => toPlan(c, full, problems)).filter((p) => p !== null);
  // The same plan listed twice at different prices is ambiguous: drop both.
  const byId = new Map<string, typeof plans>();
  for (const p of plans) byId.set(p.sourcePlanId, [...(byId.get(p.sourcePlanId) ?? []), p]);
  const unique = [];
  for (const [id, group] of byId) {
    if (new Set(group.map((g) => g.amountMinor)).size > 1) {
      problems.push({ level: "warn", message: `skipped ${id}: listed more than once at different prices`, url: pageUrl });
    } else unique.push(group[0]);
  }
  return { plans: validatePlans(unique, problems), problems };
}

const robotsCache = new Map<string, { at: number; rules: ReturnType<typeof parseRobots> | "deny-all" }>();

async function robotsAllow(url: string): Promise<{ allowed: boolean; reason: string }> {
  const u = new URL(url);
  let entry = robotsCache.get(u.origin);
  if (!entry || Date.now() - entry.at > 3600_000) {
    try {
      const res = await safeFetch(`${u.origin}/robots.txt`, { accept: "text/plain", maxBytes: 512 * 1024 });
      const rules = res.status === 404 || res.status === 410 ? [] : res.status >= 200 && res.status < 300 ? parseRobots(res.body) : "deny-all";
      entry = { at: Date.now(), rules };
    } catch (e) {
      if (e instanceof BlockedUrlError) throw e;
      entry = { at: Date.now(), rules: "deny-all" };
    }
    robotsCache.set(u.origin, entry);
  }
  if (entry.rules === "deny-all") return { allowed: false, reason: "robots.txt could not be read" };
  const ok = isAllowedByRules(entry.rules, u.pathname + u.search);
  return { allowed: ok, reason: ok ? "" : "the site's robots.txt disallows this page" };
}

/** Fetch and read one country page. Never throws: failures become problems. */
export async function fetchCustomPage(
  source: { providerSlug: string; urlTemplate: string | null; config: unknown },
  country: CountryLinkInfo,
): Promise<AdapterResult> {
  const cfg = CustomPageConfig.safeParse(source.config);
  if (!cfg.success) return { plans: [], problems: [{ level: "error", message: `page settings are invalid: ${cfg.error.issues[0]?.message}` }] };
  if (!source.urlTemplate) return { plans: [], problems: [{ level: "error", message: "the site has no country URL template to read prices from" }] };
  const url = fillCountryTemplate(source.urlTemplate, country);
  if (!url) return { plans: [], problems: [], meta: { skipped: "no page for this country" } };
  try {
    const robots = await robotsAllow(url);
    if (!robots.allowed) return { plans: [], problems: [{ level: "error", message: `${robots.reason}; use manual prices or link-only`, url }] };
    const res = await safeFetch(url);
    if (isChallengePage(res.body)) {
      return { plans: [], problems: [{ level: "error", message: "bot protection page; not bypassed. Use manual prices or link-only.", url }], meta: { blockedByBotProtection: true } };
    }
    if (res.status !== 200) return { plans: [], problems: [{ level: "error", message: `HTTP ${res.status}`, url }] };
    const r = parseCustomPage(res.body, res.finalUrl, { providerSlug: source.providerSlug, countryCode: country.code, fetchedAt: res.fetchedAt, config: cfg.data });
    return { ...r, meta: { finalUrl: res.finalUrl, fetchedAt: res.fetchedAt } };
  } catch (e) {
    return { plans: [], problems: [{ level: "error", message: (e as Error).message, url }] };
  }
}
