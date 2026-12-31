import { z } from "zod";
import { fetchJson } from "../http";
import { parseAmountWithCode } from "../money";
import { parseDataText, parseUnlimitedLimits } from "../parse";
import { type AdapterProblem, type AdapterResult, validatePlans } from "../types";

/**
 * esimdata REST API adapter.
 *
 * Live behaviour (checked 31 Dec 2026): `limit` max 50, no paging, no provider
 * filter. So a single query cannot return a whole country. We slice by the grid
 * tiers (gb 1/5/10 and unlimited × days 1/5/10/30). With one_per_provider=true
 * a tier query returns each provider's cheapest plan that covers the tier, which
 * is exactly what the price grid needs, but only for the cheapest ~50 providers.
 * For each tracked provider and tier we record whether its answer is known:
 * present in the result, or absent from a result that was not truncated.
 */

export const ESIMDATA_BASE = process.env.ESIMDATA_BASE_URL ?? "https://esimdata.app/api/v1";

const RawPlan = z.object({
  id: z.string(),
  provider: z.string(),
  name: z.string(),
  scope: z.string(),
  region: z.string().optional().nullable(),
  countries_covered: z.number().optional().nullable(),
  data: z.string().nullable(),
  data_mb: z.number().nullable(),
  unlimited: z.boolean().nullable(),
  validity_days: z.number().nullable(),
  price: z.string(),
  price_usd: z.number().nullable(),
  five_g: z.boolean().nullable(),
  hotspot: z.boolean().nullable(),
  throttle: z.string().nullable(),
  networks: z.array(z.object({ operator: z.string(), tech: z.array(z.string()).optional() })).nullable(),
  buy_url: z.string().nullable(),
  commission: z.string().nullable(),
  promo_code: z.string().nullable(),
  promo_off: z.string().nullable(),
  checked_at: z.string(),
});
type RawPlan = z.infer<typeof RawPlan>;

const PlansResponse = z.object({
  country: z.object({ code: z.string(), name: z.string() }),
  total: z.number(),
  providers_matching: z.number(),
  one_per_provider: z.boolean(),
  plans: z.array(z.unknown()),
  data_updated_at: z.string().optional(),
});

export type Tier = { key: string; gb: number | null; unlimited: boolean; days: number };

export const GRID_TIERS: Tier[] = (() => {
  const out: Tier[] = [];
  for (const days of [1, 5, 10, 30]) {
    for (const gb of [1, 5, 10]) out.push({ key: `${gb}GB/${days}d`, gb, unlimited: false, days });
    out.push({ key: `Unl/${days}d`, gb: null, unlimited: true, days });
  }
  return out;
})();

type Slice = {
  label: string;
  tier: Tier | null;
  params: Record<string, string>;
  role: "grid" | "extra";
};

function buildSlices(country: string): Slice[] {
  const slices: Slice[] = [];
  const tierParams = (t: Tier): Record<string, string> =>
    t.unlimited ? { unlimited: "true", days: String(t.days) } : { gb: String(t.gb), days: String(t.days) };
  for (const t of GRID_TIERS) {
    slices.push({ label: `${t.key} best-per-provider`, tier: t, role: "grid",
      params: { country, ...tierParams(t), one_per_provider: "true", sort: "price", limit: "50" } });
    slices.push({ label: `${t.key} best-per-provider single-country`, tier: t, role: "extra",
      params: { country, ...tierParams(t), one_per_provider: "true", single_country_only: "true", sort: "price", limit: "50" } });
    slices.push({ label: `${t.key} all plans`, tier: t, role: "extra",
      params: { country, ...tierParams(t), one_per_provider: "false", sort: "price", limit: "50" } });
  }
  for (const sort of ["price", "price_per_gb", "validity"]) {
    slices.push({ label: `all sort=${sort}`, tier: null, role: "extra",
      params: { country, one_per_provider: "false", sort, limit: "50" } });
    slices.push({ label: `best-per-provider sort=${sort}`, tier: null, role: "extra",
      params: { country, one_per_provider: "true", sort, limit: "50" } });
  }
  return slices;
}

export type SliceStat = {
  label: string;
  tier: string | null;
  total: number;
  providersMatching: number;
  returned: number;
  truncated: boolean;
};

export type ProviderTierCoverage = {
  /** tiers where we know this provider's cheapest covering plan, or know it has none */
  known: string[];
  unknown: string[];
};

export function normalizeEsimdataPlan(raw: RawPlan, countryCode: string, sourceUrl: string) {
  const { amountMinor, currency } = parseAmountWithCode(raw.price);
  let planType: "fixed" | "daily" | "unlimited" | "payg";
  let dataMb: number | null = null;
  if (/pay[\s-]?as[\s-]?you[\s-]?go|\bpayg\b/i.test(raw.name)) {
    planType = "payg";
  } else if (raw.unlimited) {
    planType = "unlimited";
  } else {
    const parsed = parseDataText(raw.data);
    if (!parsed) throw new Error(`cannot read data "${raw.data}"`);
    planType = parsed.planType;
    dataMb = parsed.dataMb;
  }
  let dailyCapMb: number | null = null;
  let throttleText: string | null = raw.throttle ?? null;
  if (planType === "unlimited") {
    const lim = parseUnlimitedLimits(`${raw.name} ${raw.data ?? ""}`);
    dailyCapMb = lim.dailyCapMb;
    throttleText = throttleText ?? lim.throttleText;
  }
  if (!raw.validity_days) throw new Error("missing validity_days");
  const scope = raw.scope === "country" ? "country" : raw.scope === "global" ? "global" : "regional";
  return {
    providerSlug: raw.provider,
    source: "esimdata" as const,
    sourcePlanId: raw.id,
    sourceUrl,
    countryCode,
    name: raw.name,
    amountMinor,
    currency,
    priceText: raw.price,
    planType,
    dataMb,
    dataText: raw.data,
    dailyCapMb,
    throttleText,
    validityDays: raw.validity_days,
    scope,
    coverageLabel: raw.region ?? null,
    countriesCovered: raw.countries_covered ?? null,
    fiveG: raw.five_g,
    hotspot: raw.hotspot,
    networks: raw.networks && raw.networks.length
      ? raw.networks.map((n) => (n.tech?.length ? `${n.operator} (${n.tech.join("/")})` : n.operator))
      : null,
    coupon: raw.promo_code ? { code: raw.promo_code, text: raw.promo_off ?? "" } : null,
    introOffer: null,
    buyUrl: raw.buy_url,
    buyUrlViaThirdParty: true,
    checkedAt: raw.checked_at,
    raw,
  };
}

export async function fetchEsimdataCountry(
  countryCode: string,
  trackedSlugs: string[],
): Promise<AdapterResult & { meta: { slices: SliceStat[]; coverage: Record<string, ProviderTierCoverage>; dataUpdatedAt: string | null } }> {
  const problems: AdapterProblem[] = [];
  const byId = new Map<string, unknown>();
  const stats: SliceStat[] = [];
  const gridPresence = new Map<string, { truncated: boolean; providers: Set<string> }>();
  let dataUpdatedAt: string | null = null;
  const tracked = new Set(trackedSlugs);

  for (const slice of buildSlices(countryCode)) {
    const url = `${ESIMDATA_BASE}/plans?${new URLSearchParams(slice.params)}`;
    try {
      const { data } = await fetchJson(url);
      const resp = PlansResponse.parse(data);
      dataUpdatedAt = resp.data_updated_at ?? dataUpdatedAt;
      const returned = resp.plans.length;
      const truncated = resp.one_per_provider ? resp.providers_matching > returned : resp.total > returned;
      stats.push({ label: slice.label, tier: slice.tier?.key ?? null, total: resp.total,
        providersMatching: resp.providers_matching, returned, truncated });
      const providers = new Set<string>();
      for (const p of resp.plans) {
        const r = RawPlan.safeParse(p);
        if (!r.success) {
          problems.push({ level: "warn", message: `esimdata plan failed schema: ${r.error.issues[0]?.message}`, url });
          continue;
        }
        providers.add(r.data.provider);
        if (!tracked.has(r.data.provider)) continue;
        if (byId.has(r.data.id)) continue;
        try {
          byId.set(r.data.id, normalizeEsimdataPlan(r.data, countryCode, url));
        } catch (e) {
          problems.push({ level: "warn", message: `esimdata ${r.data.id}: ${(e as Error).message}`, url });
        }
      }
      if (slice.role === "grid" && slice.tier) gridPresence.set(slice.tier.key, { truncated, providers });
    } catch (e) {
      problems.push({ level: "error", message: `esimdata slice "${slice.label}" failed: ${(e as Error).message}`, url });
    }
  }

  const coverage: Record<string, ProviderTierCoverage> = {};
  for (const slug of trackedSlugs) {
    const cov: ProviderTierCoverage = { known: [], unknown: [] };
    for (const t of GRID_TIERS) {
      const g = gridPresence.get(t.key);
      if (g && (g.providers.has(slug) || !g.truncated)) cov.known.push(t.key);
      else cov.unknown.push(t.key);
    }
    coverage[slug] = cov;
  }

  const plans = validatePlans([...byId.values()], problems);
  return { plans, problems, meta: { slices: stats, coverage, dataUpdatedAt } };
}

/** Plan detail: provider deep link (`url`) and price history. */
const PlanDetail = z.object({
  plan: z.object({
    id: z.string(),
    url: z.string().nullable().optional(),
    price: z.string(),
    checked_at: z.string(),
  }).passthrough(),
  price_history: z.array(z.object({ date: z.string(), price: z.number(), currency: z.string() })).optional(),
});

export async function fetchEsimdataPlanDetail(id: string) {
  const url = `${ESIMDATA_BASE}/plans/${encodeURIComponent(id)}`;
  const { data } = await fetchJson(url, { ttlMs: 6 * 60 * 60 * 1000 });
  return PlanDetail.parse(data);
}
