import { z } from "zod";
import { isKnownCurrency } from "./money";

export const SourceId = z.enum([
  "esimdata",
  "esimadvice",
  "page:esimio",
  "page:blueesim",
  "page:simoptions",
  "page:esimdubai",
  "page:breeze",
  /** A page adapter set up in /admin with selectors (no code). */
  "page:custom",
  "manual",
]);
export type SourceId = z.infer<typeof SourceId>;

/**
 * fixed:     a total data bundle (e.g. 5 GB for 30 days)
 * daily:     a per-day allowance (e.g. 1 GB per day for 5 days); dataMb is per day
 * unlimited: no total cap; dailyCapMb is the high-speed cap per day when stated
 * payg:      pay as you go (never shown as a fixed bundle)
 */
export const PlanType = z.enum(["fixed", "daily", "unlimited", "payg"]);
export type PlanType = z.infer<typeof PlanType>;

export const Scope = z.enum(["country", "regional", "global"]);
export type Scope = z.infer<typeof Scope>;

export const NormalizedPlan = z
  .object({
    providerSlug: z.string().min(1),
    source: SourceId,
    sourcePlanId: z.string().min(1),
    /** Where this price was read: an API URL or the page URL. */
    sourceUrl: z.url(),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    name: z.string(),

    /** List price in integer minor units of `currency`. Never a coupon price or a struck-through price. */
    amountMinor: z.number().int().nonnegative(),
    currency: z.string().regex(/^[A-Z]{3}$/).refine(isKnownCurrency, "unknown currency"),
    /** Exact price text from the source (string field, JSON value or visible text). */
    priceText: z.string().min(1),

    planType: PlanType,
    /** Total MB for fixed plans, MB per day for daily plans, null for unlimited/payg. */
    dataMb: z.number().int().positive().nullable(),
    dataText: z.string().nullable(),
    /** Unlimited plans: high-speed MB per day, when the source states it. */
    dailyCapMb: z.number().int().positive().nullable(),
    /** Speed after the cap / throttle text, when stated. */
    throttleText: z.string().nullable(),
    validityDays: z.number().int().positive(),

    scope: Scope,
    coverageLabel: z.string().nullable(),
    countriesCovered: z.number().int().positive().nullable(),

    /** null = the source did not say. Show nothing, not "No". */
    fiveG: z.boolean().nullable(),
    hotspot: z.boolean().nullable(),
    networks: z.array(z.string()).nullable(),

    /** Coupon shown separately; never used for ranking. */
    coupon: z.object({ code: z.string().nullable(), text: z.string() }).nullable(),
    /** New-customer / trial offer, shown in its own section. */
    introOffer: z.string().nullable(),

    buyUrl: z.url().nullable(),
    /** true when buyUrl goes through a third party (e.g. esimdata /go/) that may earn commission. */
    buyUrlViaThirdParty: z.boolean(),

    /** When the source last checked this price (ISO 8601). Never re-dated by us. */
    checkedAt: z.iso.datetime({ offset: true }),
    /** Original payload or text the price came from. */
    raw: z.unknown(),
  })
  .superRefine((p, ctx) => {
    if ((p.planType === "fixed" || p.planType === "daily") && p.dataMb === null) {
      ctx.addIssue({ code: "custom", message: `${p.planType} plan needs dataMb`, path: ["dataMb"] });
    }
    if (p.planType !== "unlimited" && p.dailyCapMb !== null) {
      ctx.addIssue({ code: "custom", message: "dailyCapMb only applies to unlimited plans", path: ["dailyCapMb"] });
    }
  });
export type NormalizedPlan = z.infer<typeof NormalizedPlan>;

export type AdapterProblem = { level: "error" | "warn"; message: string; url?: string };

export type AdapterResult = {
  plans: NormalizedPlan[];
  problems: AdapterProblem[];
  /** Anything adapter-specific worth reporting (slice stats, truncation…). */
  meta?: Record<string, unknown>;
};

/** Validate candidate plans; invalid ones become problems instead of throwing. */
export function validatePlans(candidates: unknown[], problems: AdapterProblem[]): NormalizedPlan[] {
  const out: NormalizedPlan[] = [];
  for (const c of candidates) {
    const r = NormalizedPlan.safeParse(c);
    if (r.success) out.push(r.data);
    else {
      const id = (c as { sourcePlanId?: string })?.sourcePlanId ?? "?";
      problems.push({ level: "warn", message: `Rejected plan ${id}: ${r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}` });
    }
  }
  return out;
}
