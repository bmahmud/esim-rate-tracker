import { z } from "zod";
import { fetchJson } from "../http";
import { decimalToMinor } from "../money";
import { parseCountriesCount, parseDataText, parseUnlimitedLimits } from "../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../types";

/**
 * eSIMAdvice API adapter (CC BY 4.0, credit required).
 * Always promo=0 so prices are list prices, not coupon-reduced.
 * Queried per provider (the API has a `provider` filter) with cursor paging.
 *
 * Caveat: we request currency=USD and the API returns only USD values, so for a
 * provider that sells in another currency the amount may be eSIMAdvice's
 * conversion. Live checks decide whether a provider's eSIMAdvice prices are usable.
 */

export const ESIMADVICE_BASE = process.env.ESIMADVICE_BASE_URL ?? "https://esimadvice.com";

const RawItem = z.object({
  id: z.number(),
  providerSlug: z.string(),
  planName: z.string(),
  merchantPlanName: z.string().nullable(),
  planType: z.string(),
  dataGb: z.number().nullable(),
  isUnlimited: z.boolean(),
  validityDays: z.number().nullable(),
  networkType: z.string().nullable(),
  hotspotAllowed: z.boolean().nullable(),
  throttleAfterMb: z.number().nullable(),
  dataLabel: z.string().nullable(),
  priceValue: z.number(),
  priceUsd: z.number(),
  basePriceUsd: z.number().nullable(),
  formattedPrice: z.string(),
  formattedOriginalPrice: z.string().nullable(),
  promoApplied: z.boolean(),
  couponCode: z.string().nullable(),
  couponLabel: z.string().nullable(),
  hasFiveG: z.boolean().nullable(),
  coverageLabel: z.string().nullable(),
  source: z.object({ lastSyncedAt: z.string().nullable() }).passthrough().nullable(),
});
type RawItem = z.infer<typeof RawItem>;

const PlansPage = z.object({
  ok: z.boolean(),
  currency: z.string(),
  promoApplied: z.boolean(),
  totalMatching: z.number(),
  nextCursor: z.string().nullable().optional(),
  items: z.array(z.unknown()),
});

const Freshness = z.object({
  catalogs: z.array(z.object({ provider: z.string(), lastSyncedUtc: z.string().nullable(), ageDays: z.number().nullable(), status: z.string().nullable() }).passthrough()),
});

export type FreshnessMap = Record<string, { lastSyncedUtc: string | null; ageDays: number | null; status: string | null }>;

export async function fetchEsimadviceFreshness(): Promise<FreshnessMap> {
  const { data } = await fetchJson(`${ESIMADVICE_BASE}/freshness.json`);
  const f = Freshness.parse(data);
  return Object.fromEntries(f.catalogs.map((c) => [c.provider, { lastSyncedUtc: c.lastSyncedUtc, ageDays: c.ageDays, status: c.status }]));
}

/** "2026-12-27 03:50:44" (UTC, no zone) → ISO. */
export function toIsoUtc(s: string): string {
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(s)) return new Date(s).toISOString();
  return new Date(s.replace(" ", "T") + "Z").toISOString();
}

const DAILY_NAME_RE = /(\bdaily\b|\bper day\b|\/\s*day\b|\ba day\b)/i;

export function normalizeEsimadviceItem(it: RawItem, countryCode: string, sourceUrl: string, fallbackCheckedAt: string | null) {
  if (it.promoApplied) throw new Error("promo applied despite promo=0");
  const names = `${it.merchantPlanName ?? ""} ${it.planName}`;
  let planType: "fixed" | "daily" | "unlimited";
  let dataMb: number | null = null;
  let dailyCapMb: number | null = null;
  let throttleText: string | null = null;
  if (it.isUnlimited) {
    planType = "unlimited";
    ({ dailyCapMb, throttleText } = parseUnlimitedLimits(names));
  } else {
    const parsed = parseDataText(it.dataLabel);
    if (!parsed || parsed.planType === "unlimited") throw new Error(`cannot read data "${it.dataLabel}"`);
    dataMb = parsed.dataMb;
    planType = DAILY_NAME_RE.test(names) ? "daily" : parsed.planType;
  }
  if (!it.validityDays) throw new Error("missing validityDays");
  const checked = it.source?.lastSyncedAt ? toIsoUtc(it.source.lastSyncedAt) : fallbackCheckedAt;
  if (!checked) throw new Error("no check time");
  const scope = it.planType === "local" ? "country" : it.planType === "global" ? "global" : "regional";
  return {
    providerSlug: it.providerSlug,
    source: "esimadvice" as const,
    sourcePlanId: String(it.id),
    sourceUrl,
    countryCode,
    name: it.merchantPlanName ?? it.planName,
    amountMinor: decimalToMinor(it.priceValue, "USD"),
    currency: "USD",
    priceText: it.formattedPrice,
    planType,
    dataMb,
    dataText: it.dataLabel,
    dailyCapMb,
    throttleText,
    validityDays: it.validityDays,
    scope,
    coverageLabel: scope === "country" ? null : it.coverageLabel,
    countriesCovered: parseCountriesCount(it.coverageLabel),
    fiveG: it.hasFiveG,
    hotspot: it.hotspotAllowed,
    networks: null,
    coupon: it.couponCode ? { code: it.couponCode, text: it.couponLabel ?? "" } : null,
    introOffer: null,
    buyUrl: null,
    buyUrlViaThirdParty: false,
    checkedAt: checked,
    raw: it,
  };
}

export async function fetchEsimadviceProviderCountry(
  providerSlug: string,
  countryCode: string,
  countrySlug: string,
  freshness: FreshnessMap,
): Promise<AdapterResult> {
  const problems: AdapterProblem[] = [];
  const candidates: unknown[] = [];
  let cursor: string | null = null;
  const fallbackCheckedAt = freshness[providerSlug]?.lastSyncedUtc ?? null;
  for (let page = 0; page < 20; page++) {
    const params = new URLSearchParams({ limit: "100", currency: "USD", promo: "0", provider: providerSlug });
    if (cursor) params.set("cursor", cursor);
    const url = `${ESIMADVICE_BASE}/api/countries/${countrySlug}/plans?${params}`;
    try {
      const { data } = await fetchJson(url);
      const pg = PlansPage.parse(data);
      if (pg.promoApplied) problems.push({ level: "error", message: "eSIMAdvice says promo applied despite promo=0", url });
      if (pg.currency !== "USD") problems.push({ level: "error", message: `unexpected currency ${pg.currency}`, url });
      for (const raw of pg.items) {
        const r = RawItem.safeParse(raw);
        if (!r.success) {
          problems.push({ level: "warn", message: `eSIMAdvice item failed schema: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}`, url });
          continue;
        }
        if (r.data.providerSlug !== providerSlug) {
          problems.push({ level: "warn", message: `provider filter returned ${r.data.providerSlug}`, url });
          continue;
        }
        if (r.data.basePriceUsd !== null && r.data.basePriceUsd !== r.data.priceUsd) {
          problems.push({ level: "warn", message: `item ${r.data.id}: price ${r.data.priceUsd} differs from base ${r.data.basePriceUsd}; skipped`, url });
          continue;
        }
        try {
          candidates.push(normalizeEsimadviceItem(r.data, countryCode, url, fallbackCheckedAt));
        } catch (e) {
          problems.push({ level: "warn", message: `eSIMAdvice ${r.data.id}: ${(e as Error).message}`, url });
        }
      }
      cursor = pg.nextCursor && pg.items.length > 0 ? pg.nextCursor : null;
      if (!cursor || candidates.length >= pg.totalMatching) break;
    } catch (e) {
      problems.push({ level: "error", message: `eSIMAdvice ${providerSlug}/${countrySlug} failed: ${(e as Error).message}`, url });
      break;
    }
  }
  return { plans: validatePlans(candidates, problems), problems };
}
