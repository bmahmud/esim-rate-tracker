import { z } from "zod";
import { checkPublicUrl } from "../net/public-address";
import { CustomPageConfig } from "../prices/adapters/custom-page";
import { decimalToMinor, formatMinor, isKnownCurrency } from "../prices/money";
import { parseDataText } from "../prices/parse";
import { NormalizedPlan } from "../prices/types";
import { shapeKey } from "../refresh/decide";

/**
 * Validation for everything the owner types in /admin or imports as CSV. Pure: callers pass
 * the known country codes. Errors are plain sentences for the form.
 */

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const issues = (e: z.ZodError) => e.issues.map((i) => (i.path.length ? `${labelOf(String(i.path[0]))}: ${i.message}` : i.message));
const LABELS: Record<string, string> = {
  slug: "Short name", name: "Name", site_url: "Site URL", logo_url: "Logo URL", country_url_template: "Country URL template",
  countries_served: "Countries served", link_only_note: "Link-only note", provider: "Provider", country: "Country",
  plan_name: "Plan name", data: "Data", days: "Days", scope: "Coverage", countries_covered: "Countries covered",
  coverage_label: "Coverage name", price: "Price", currency: "Currency", source_url: "Source URL", checked_at: "Checked at",
  buy_url: "Buy URL", ref: "Source name", item: "Plan selector", price_selector: "Price selector",
};
const labelOf = (k: string) => LABELS[k] ?? k;

const blankToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optText = (max: number) => z.preprocess(blankToUndef, z.string().trim().max(max).optional());
const yesNo = z.preprocess((v) => {
  const s = typeof v === "string" ? v.trim().toLowerCase() : v;
  if (s === "" || s === undefined || s === null || s === "unknown") return null;
  if (s === "yes" || s === "true" || s === "y" || s === "1" || s === true || s === "on") return true;
  if (s === "no" || s === "false" || s === "n" || s === "0" || s === false) return false;
  return s;
}, z.boolean().nullable());

const publicUrl = z.string().trim().superRefine((v, ctx) => {
  const c = checkPublicUrl(v);
  if (!c.ok) ctx.addIssue({ code: "custom", message: c.reason });
});
const httpUrl = z.string().trim().regex(/^https?:\/\/\S+$/i, "must start with http:// or https://").max(2000);

/** Placeholders a country URL template may use (from countries.source_slugs, plus slug). */
export const TEMPLATE_KEYS = ["slug", "longname", "esimio", "blueesim", "simoptions", "breeze"] as const;

export function checkTemplate(t: string): string | null {
  const keys = [...t.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
  const bad = keys.find((k) => !(TEMPLATE_KEYS as readonly string[]).includes(k));
  if (bad !== undefined) return `unknown placeholder {${bad}}; use ${TEMPLATE_KEYS.map((k) => `{${k}}`).join(", ")}`;
  if (!keys.length) return "needs a placeholder such as {slug} so each country gets its own page";
  const sample = t.replace(/\{[^}]*\}/g, "japan");
  const c = checkPublicUrl(sample);
  return c.ok ? null : c.reason;
}

export const SiteInput = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "use 1–40 lowercase letters, digits or hyphens"),
  name: z.string().trim().min(1, "required").max(80),
  site_url: publicUrl,
  logo_url: z.preprocess(blankToUndef, httpUrl.optional()),
  country_url_template: z.preprocess(
    blankToUndef,
    z.string().trim().max(500).superRefine((v, ctx) => {
      const e = checkTemplate(v);
      if (e) ctx.addIssue({ code: "custom", message: e });
    }).optional(),
  ),
  countries_served: optText(2000),
  is_comparison_site: yesNo.transform((v) => v ?? false),
  link_only_note: optText(300),
});
export type SiteInput = z.infer<typeof SiteInput>;

export type SiteValue = Omit<SiteInput, "countries_served"> & { countries_served: string[] | null };

export function parseSite(input: Record<string, unknown>, knownCountries: Set<string>): Result<SiteValue> {
  const r = SiteInput.safeParse(input);
  if (!r.success) return { ok: false, errors: issues(r.error) };
  const codes = r.data.countries_served
    ? [...new Set(r.data.countries_served.toUpperCase().split(/[\s,;]+/).filter(Boolean))]
    : null;
  const unknown = codes?.filter((c) => !knownCountries.has(c)) ?? [];
  if (unknown.length) return { ok: false, errors: [`Countries served: unknown country code ${unknown.slice(0, 5).join(", ")}`] };
  return { ok: true, value: { ...r.data, countries_served: codes?.length ? codes : null } };
}

export const SOURCE_KINDS = ["esimdata", "esimadvice", "page", "manual", "none"] as const;
export type SourceKindInput = (typeof SOURCE_KINDS)[number];

export type SourceValue =
  | { kind: "esimdata" | "esimadvice"; ref: string; config: Record<string, never> }
  | { kind: "page"; ref: "custom"; config: CustomPageConfig }
  | { kind: "manual"; ref: "owner"; config: Record<string, never> }
  | { kind: "none" };

/** The price source part of the add-site form. Page settings come as page_* fields. */
export function parseSource(input: Record<string, unknown>): Result<SourceValue> {
  const kind = String(input.source_kind ?? "none") as SourceKindInput;
  if (!(SOURCE_KINDS as readonly string[]).includes(kind)) return { ok: false, errors: ["Price source: choose one"] };
  if (kind === "none") return { ok: true, value: { kind } };
  if (kind === "manual") return { ok: true, value: { kind, ref: "owner", config: {} } };
  if (kind === "esimdata" || kind === "esimadvice") {
    const ref = String(input.source_ref ?? "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{0,60}$/.test(ref)) return { ok: false, errors: [`Source name: the ${kind} name for this provider, e.g. "airalo"`] };
    return { ok: true, value: { kind, ref, config: {} } };
  }
  return parsePageConfig(input);
}

export function parsePageConfig(input: Record<string, unknown>): Result<SourceValue> {
  const pick = (k: string) => blankToUndef(input[`page_${k}`]);
  const r = CustomPageConfig.safeParse({
    mode: pick("mode") ?? "jsonld",
    currency: pick("currency"),
    scope: pick("scope") ?? "country",
    item: pick("item"),
    price: pick("price"),
    data: pick("data"),
    validity: pick("validity"),
    name: pick("name"),
    exclude: pick("exclude"),
  });
  if (!r.success) return { ok: false, errors: r.error.issues.map((i) => `Page settings${i.path.length ? ` (${i.path.join(".")})` : ""}: ${i.message}`) };
  return { ok: true, value: { kind: "page", ref: "custom", config: r.data } };
}

// ---------------------------------------------------------------------------
// Manual prices (form and CSV share these field names)
// ---------------------------------------------------------------------------

export const PRICE_COLUMNS = [
  "provider", "country", "plan_name", "data", "days", "scope", "countries_covered", "coverage_label",
  "price", "currency", "price_text", "source_url", "checked_at", "five_g", "hotspot", "buy_url",
  "coupon_code", "coupon_text", "intro_offer",
] as const;

const ManualPriceInput = z.object({
  provider: z.string().trim().min(1, "required"),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "use the two-letter country code"),
  plan_name: optText(160),
  data: z.string().trim().min(1, 'required, e.g. "5 GB", "1 GB per day" or "Unlimited"').max(120),
  days: z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.coerce.number().int("whole days only").positive().max(3650)),
  scope: z.preprocess(blankToUndef, z.enum(["country", "regional", "global"]).default("country")),
  countries_covered: z.preprocess(blankToUndef, z.coerce.number().int().positive().max(300).optional()),
  coverage_label: optText(120),
  price: z.string().trim().min(1, "required"),
  currency: z.string().trim().toUpperCase().refine(isKnownCurrency, "use a supported three-letter currency code"),
  price_text: optText(300),
  source_url: httpUrl,
  checked_at: z.string().trim().min(1, "required"),
  five_g: yesNo,
  hotspot: yesNo,
  buy_url: z.preprocess(blankToUndef, httpUrl.optional()),
  coupon_code: optText(60),
  coupon_text: optText(200),
  intro_offer: optText(200),
  /** Browser's minutes east of UTC for a datetime-local value without an offset. */
  tz_offset_min: z.preprocess(blankToUndef, z.coerce.number().int().min(-900).max(900).optional()),
});

/**
 * "2027-01-01" → midnight UTC (the conservative reading: the price ages out sooner).
 * "2027-01-01T14:30" → that local time using the browser offset, else UTC.
 * Full ISO with an offset is taken as is.
 */
export function parseCheckedAt(s: string, tzOffsetMin?: number): Date | null {
  const t = s.trim().replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return validDate(new Date(`${t}T00:00:00Z`));
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(t)) {
    const asUtc = new Date(`${t}Z`);
    return validDate(new Date(asUtc.getTime() - (tzOffsetMin ?? 0) * 60_000));
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(t)) return validDate(new Date(t));
  return null;
}
const validDate = (d: Date) => (Number.isNaN(d.getTime()) ? null : d);

export type ManualPriceOptions = {
  knownCountries: Set<string>;
  /** Provider slug → true if it exists (any status except removed). */
  knownProviders: Set<string>;
  now: Date;
};

/** One manual price → a normalized plan for the manual source. Never estimates: every field is what the owner typed. */
export function parseManualPrice(input: Record<string, unknown>, o: ManualPriceOptions): Result<NormalizedPlan> {
  const r = ManualPriceInput.safeParse(input);
  if (!r.success) return { ok: false, errors: issues(r.error) };
  const v = r.data;
  const errors: string[] = [];
  const provider = v.provider.toLowerCase();
  if (!o.knownProviders.has(provider)) errors.push(`Provider: no site called "${v.provider}"; add the site first`);
  if (!o.knownCountries.has(v.country)) errors.push(`Country: unknown code ${v.country}`);
  const data = parseDataText(v.data);
  if (!data) errors.push(`Data: can't read "${v.data}"; write e.g. "5 GB", "500 MB per day" or "Unlimited"`);
  let amountMinor = 0;
  try {
    amountMinor = decimalToMinor(v.price.replace(/^[^\d]+/, ""), v.currency);
    if (amountMinor <= 0) errors.push("Price: must be more than zero");
  } catch (e) {
    errors.push(`Price: ${(e as Error).message}`);
  }
  const checked = parseCheckedAt(v.checked_at, v.tz_offset_min);
  if (!checked) errors.push('Checked at: use a date like 2027-01-01 or 2027-01-01T14:30');
  else if (checked.getTime() > o.now.getTime() + 10 * 60_000) errors.push("Checked at: can't be in the future");
  if (v.scope !== "country" && !v.countries_covered && !v.coverage_label) errors.push("Coverage: for regional or global plans give the number of countries or a coverage name");
  if (v.buy_url && !checkPublicUrl(v.buy_url).ok) errors.push("Buy URL: must be a public web address");
  if (errors.length || !data || !checked) return { ok: false, errors };

  const base = {
    providerSlug: provider,
    planType: data.planType,
    dataMb: data.dataMb,
    validityDays: v.days,
    scope: v.scope,
    countriesCovered: v.countries_covered ?? null,
    coverageLabel: v.coverage_label ?? null,
    countryCode: v.country,
  };
  const plan = {
    ...base,
    source: "manual" as const,
    // Same plan shape → same listing, so a correction replaces the price with a new history row.
    sourcePlanId: `manual|${shapeKey(base)}`,
    sourceUrl: v.source_url,
    name: v.plan_name ?? `${v.data} · ${v.days} day${v.days === 1 ? "" : "s"}`,
    amountMinor,
    currency: v.currency,
    priceText: v.price_text ?? `Entered by owner: ${formatMinor(amountMinor, v.currency)}`,
    dataText: v.data,
    dailyCapMb: null,
    throttleText: null,
    fiveG: v.five_g,
    hotspot: v.hotspot,
    networks: null,
    coupon: v.coupon_code || v.coupon_text ? { code: v.coupon_code ?? null, text: v.coupon_text ?? v.coupon_code ?? "" } : null,
    introOffer: v.intro_offer ?? null,
    buyUrl: v.buy_url ?? null,
    buyUrlViaThirdParty: false,
    checkedAt: checked.toISOString(),
    raw: { enteredBy: "owner", input: Object.fromEntries(PRICE_COLUMNS.map((k) => [k, input[k] ?? null])) },
  };
  const parsed = NormalizedPlan.safeParse(plan);
  if (!parsed.success) return { ok: false, errors: issues(parsed.error) };
  return { ok: true, value: parsed.data };
}

export type RowResult<T> = { line: number; ok: true; value: T } | { line: number; ok: false; errors: string[] };

/** Validate every CSV row of manual prices. Rows exported from API sources are refused, so they are never re-imported as owner prices. */
export function parseManualPriceRows(rows: Record<string, string>[], header: string[], o: ManualPriceOptions): { missing: string[]; results: RowResult<NormalizedPlan>[] } {
  const required = ["provider", "country", "data", "days", "price", "currency", "source_url", "checked_at"];
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length) return { missing, results: [] };
  const results = rows.map((row, i): RowResult<NormalizedPlan> => {
    const line = i + 2; // header is line 1
    if (row.source && row.source !== "manual") {
      return { line, ok: false, errors: [`source is "${row.source}": only manual prices can be imported (API and page prices come from their source)`] };
    }
    const r = parseManualPrice(row, o);
    return r.ok ? { line, ok: true, value: r.value } : { line, ok: false, errors: r.errors };
  });
  // Two rows for the same plan would race: refuse both.
  const seen = new Map<string, number>();
  for (const r of results) if (r.ok) seen.set(`${r.value.providerSlug}|${r.value.sourcePlanId}`, (seen.get(`${r.value.providerSlug}|${r.value.sourcePlanId}`) ?? 0) + 1);
  return {
    missing,
    results: results.map((r) =>
      r.ok && (seen.get(`${r.value.providerSlug}|${r.value.sourcePlanId}`) ?? 0) > 1
        ? { line: r.line, ok: false, errors: ["the same plan appears on more than one row"] }
        : r,
    ),
  };
}

// ---------------------------------------------------------------------------
// Sites CSV
// ---------------------------------------------------------------------------

export const SITE_COLUMNS = [
  "slug", "name", "site_url", "logo_url", "country_url_template", "template_verified", "countries_served",
  "status", "is_comparison_site", "link_only_note", "sources", "page_config",
] as const;

export type SiteRowValue = {
  site: SiteValue;
  templateVerified: boolean;
  status: "active" | "paused" | "removed" | null;
  sources: { kind: "esimdata" | "esimadvice" | "page" | "manual"; ref: string; config: Record<string, unknown> }[];
};

export function parseSiteRows(rows: Record<string, string>[], header: string[], knownCountries: Set<string>): { missing: string[]; results: RowResult<SiteRowValue>[] } {
  const missing = ["slug", "name", "site_url"].filter((c) => !header.includes(c));
  if (missing.length) return { missing, results: [] };
  const slugs = new Map<string, number>();
  const results = rows.map((row, i): RowResult<SiteRowValue> => {
    const line = i + 2;
    const errors: string[] = [];
    const site = parseSite(row, knownCountries);
    if (!site.ok) errors.push(...site.errors);
    const status = row.status ? (["active", "paused", "removed"].includes(row.status) ? (row.status as SiteRowValue["status"]) : null) : null;
    if (row.status && !status) errors.push(`status: use active, paused or removed`);
    const tv = yesNo.safeParse(row.template_verified ?? "");
    if (!tv.success) errors.push("template_verified: use yes or no");
    const sources: SiteRowValue["sources"] = [];
    for (const part of (row.sources ?? "").split(/[;\n]/).map((s) => s.trim()).filter(Boolean)) {
      const m = /^(esimdata|esimadvice|page|manual):([a-z0-9][a-z0-9._-]{0,60})$/i.exec(part);
      if (!m) {
        errors.push(`sources: can't read "${part}"; use e.g. "esimdata:airalo; manual:owner"`);
        continue;
      }
      const kind = m[1].toLowerCase() as SiteRowValue["sources"][number]["kind"];
      let config: Record<string, unknown> = {};
      if (kind === "page") {
        try {
          const c = CustomPageConfig.safeParse(JSON.parse(row.page_config || "{}"));
          if (!c.success) errors.push(`page_config: ${c.error.issues[0]?.message}`);
          else config = c.data;
        } catch {
          errors.push("page_config: not valid JSON");
        }
      }
      sources.push({ kind, ref: kind === "page" ? "custom" : kind === "manual" ? "owner" : m[2].toLowerCase(), config });
    }
    if (site.ok) slugs.set(site.value.slug, (slugs.get(site.value.slug) ?? 0) + 1);
    if (errors.length || !site.ok) return { line, ok: false, errors };
    return { line, ok: true, value: { site: site.value, templateVerified: tv.success ? (tv.data ?? false) : false, status, sources } };
  });
  return {
    missing,
    results: results.map((r) => (r.ok && (slugs.get(r.value.site.slug) ?? 0) > 1 ? { line: r.line, ok: false, errors: ["the same slug appears on more than one row"] } : r)),
  };
}
