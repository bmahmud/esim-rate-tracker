import type postgres from "postgres";
import { db } from "../db";
import type { NormalizedPlan } from "../prices/types";
import { writeBatch, type BatchSummary, type SourceRow } from "../refresh/store";
import type { SiteRowValue, SiteValue, SourceValue } from "./forms";

/**
 * Database reads and writes for /admin. Callers check the admin first (requireAdmin); these
 * functions take the admin's email only to record who decided.
 *
 * Nothing here deletes price history: removing a site or source hides it (status / enabled),
 * and price_checks stays append-only.
 */

export type SourceState = "live" | "draft" | "paused" | "removed" | "manual";

export type AdminSource = {
  id: number;
  kind: "esimdata" | "esimadvice" | "page" | "manual" | "partner";
  role: "primary" | "backup";
  sourceRef: string;
  config: Record<string, unknown>;
  enabled: boolean;
  published: boolean;
  liveCheck: string;
  liveCheckedAt: string | null;
  liveCheckNote: string | null;
  publishException: { decidedOn?: string; reason?: string } | null;
  approvedPreviewId: number | null;
  priceCount: number;
  lastCheckedAt: string | null;
  failingCountries: { code: string; error: string; at: string | null }[];
};

export type AdminSite = {
  slug: string;
  name: string;
  siteUrl: string;
  logoUrl: string | null;
  countryUrlTemplate: string | null;
  templateVerified: boolean;
  countriesServed: string[] | null;
  isComparisonSite: boolean;
  status: "active" | "paused" | "removed";
  linkOnlyNote: string | null;
  sources: AdminSource[];
  openReviews: number;
};

export function sourceState(s: Pick<AdminSource, "kind" | "enabled" | "published">): SourceState {
  if (s.kind === "manual") return s.enabled ? "manual" : "paused";
  if (s.enabled && s.published) return "live";
  if (!s.published && !s.enabled) return "draft";
  return "paused";
}

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

export async function listSites(sql: postgres.Sql = db()): Promise<AdminSite[]> {
  const rows = await sql`
    select p.slug, p.name, p.site_url, p.logo_url, p.country_url_template, p.template_verified, p.countries_served,
           p.is_comparison_site, p.status, p.link_only_note,
           (select count(*)::int from review_items r where r.provider_slug = p.slug and r.status = 'open') as open_reviews,
           coalesce((
             select json_agg(json_build_object(
                      'id', s.id, 'kind', s.kind, 'role', s.role, 'source_ref', s.source_ref, 'config', s.config,
                      'enabled', s.enabled, 'published', s.published, 'live_check', s.live_check,
                      'live_checked_at', s.live_checked_at, 'live_check_note', s.live_check_note,
                      'publish_exception', s.publish_exception, 'approved_preview_id', s.approved_preview_id,
                      'price_count', (select count(*) from plans pl join current_prices c on c.plan_id = pl.id where pl.source_id = s.id),
                      'last_checked_at', (select max(c.checked_at) from plans pl join current_prices c on c.plan_id = pl.id where pl.source_id = s.id),
                      'failing', (select coalesce(json_agg(json_build_object('code', st.country_code, 'error', st.last_error, 'at', st.last_attempt_at)
                                                  order by st.last_attempt_at desc), '[]'::json)
                                    from source_country_status st
                                   where st.source_id = s.id and st.last_error is not null
                                     and (st.last_success_at is null or st.last_attempt_at > st.last_success_at))
                    ) order by s.id)
               from provider_sources s where s.provider_slug = p.slug), '[]'::json) as sources
      from providers p
     order by (p.status = 'removed'), lower(p.name)`;
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    siteUrl: r.site_url,
    logoUrl: r.logo_url,
    countryUrlTemplate: r.country_url_template,
    templateVerified: r.template_verified,
    countriesServed: r.countries_served,
    isComparisonSite: r.is_comparison_site,
    status: r.status,
    linkOnlyNote: r.link_only_note,
    openReviews: r.open_reviews,
    sources: (r.sources as Record<string, unknown>[]).map((s) => ({
      id: Number(s.id),
      kind: s.kind as AdminSource["kind"],
      role: s.role as AdminSource["role"],
      sourceRef: String(s.source_ref),
      config: (s.config ?? {}) as Record<string, unknown>,
      enabled: Boolean(s.enabled),
      published: Boolean(s.published),
      liveCheck: String(s.live_check),
      liveCheckedAt: iso(s.live_checked_at),
      liveCheckNote: (s.live_check_note as string | null) ?? null,
      publishException: (s.publish_exception as AdminSource["publishException"]) ?? null,
      approvedPreviewId: s.approved_preview_id === null ? null : Number(s.approved_preview_id),
      priceCount: Number(s.price_count ?? 0),
      lastCheckedAt: iso(s.last_checked_at),
      failingCountries: ((s.failing ?? []) as { code: string; error: string; at: string | null }[]).map((f) => ({
        code: String(f.code).trim(), error: f.error, at: iso(f.at),
      })),
    })),
  }));
}

export async function getSite(slug: string, sql: postgres.Sql = db()): Promise<AdminSite | null> {
  return (await listSites(sql)).find((s) => s.slug === slug) ?? null;
}

export async function siteSlugs(sql: postgres.Sql = db()): Promise<Set<string>> {
  return new Set((await sql`select slug from providers where status <> 'removed'`).map((r) => r.slug as string));
}

export async function countryCodes(sql: postgres.Sql = db()): Promise<Set<string>> {
  return new Set((await sql`select code from countries`).map((r) => String(r.code).trim()));
}

export type ActionResult = { ok: boolean; message: string; details?: string[] };

/**
 * A new site starts paused: it is not shown until the owner activates it (link-only or manual)
 * or approves a preview of its price source.
 */
export async function createSite(site: SiteValue, source: SourceValue, sql: postgres.Sql = db()): Promise<ActionResult> {
  const exists = await sql`select status from providers where slug = ${site.slug}`;
  if (exists.length) return { ok: false, message: `A site with the short name "${site.slug}" already exists${exists[0].status === "removed" ? " (removed; open it to restore)" : ""}.` };
  await sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    await t`
      insert into providers (slug, name, site_url, logo_url, country_url_template, template_verified, countries_served,
                             is_comparison_site, status, link_only_note)
      values (${site.slug}, ${site.name}, ${site.site_url}, ${site.logo_url ?? null}, ${site.country_url_template ?? null}, false,
              ${site.countries_served}, ${site.is_comparison_site}, 'paused', ${site.link_only_note ?? null})`;
    if (source.kind !== "none") await insertSource(t, site.slug, source);
  });
  return { ok: true, message: `Saved ${site.name}. It is paused until you activate it or approve a price preview.` };
}

async function insertSource(t: postgres.Sql, slug: string, source: Exclude<SourceValue, { kind: "none" }> | SiteRowValue["sources"][number]) {
  const manual = source.kind === "manual";
  // Manual prices are read by the owner from the provider's page, so the source is live at once.
  await t`
    insert into provider_sources (provider_slug, kind, role, source_ref, config, enabled, published, live_check, live_checked_at, live_check_note)
    values (${slug}, ${source.kind}, 'primary', ${source.ref}, ${t.json(source.config as postgres.JSONValue)},
            ${manual}, ${manual}, ${manual ? "verified" : "not_checked"}, ${manual ? new Date() : null},
            ${manual ? "Prices entered by the owner from the provider's own page" : null})
    on conflict (provider_slug, kind, source_ref) do nothing`;
}

export async function addSource(slug: string, source: Exclude<SourceValue, { kind: "none" }>, sql: postgres.Sql = db()): Promise<ActionResult> {
  const [p] = await sql`select 1 from providers where slug = ${slug}`;
  if (!p) return { ok: false, message: "That site no longer exists." };
  const [dup] = await sql`select id, enabled, published from provider_sources where provider_slug = ${slug} and kind = ${source.kind} and source_ref = ${source.ref}`;
  if (dup) return { ok: false, message: "This site already has that source. Change or resume it below." };
  await insertSource(sql, slug, source);
  return { ok: true, message: source.kind === "manual" ? "Added manual prices. Enter them on the Prices page." : "Added. Test it with a country, then approve the preview to turn it on." };
}

/**
 * Edit a site. A changed country URL template is no longer confirmed, and custom page sources
 * (which read prices from it) go back to draft until a new preview is approved.
 */
export async function updateSite(slug: string, site: SiteValue, sql: postgres.Sql = db()): Promise<ActionResult> {
  if (site.slug !== slug) return { ok: false, message: "The short name can't be changed." };
  let reset = false;
  await sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    const [cur] = await t`select country_url_template from providers where slug = ${slug} for update`;
    if (!cur) throw new Error("site not found");
    const templateChanged = (cur.country_url_template ?? null) !== (site.country_url_template ?? null);
    await t`
      update providers set name = ${site.name}, site_url = ${site.site_url}, logo_url = ${site.logo_url ?? null},
             country_url_template = ${site.country_url_template ?? null},
             template_verified = case when ${templateChanged} then false else template_verified end,
             countries_served = ${site.countries_served}, is_comparison_site = ${site.is_comparison_site},
             link_only_note = ${site.link_only_note ?? null}
       where slug = ${slug}`;
    if (templateChanged) {
      const r = await t`
        update provider_sources set enabled = false, published = false, live_check = 'not_checked', approved_preview_id = null,
               live_check_note = 'Country URL template changed; needs a new preview'
         where provider_slug = ${slug} and kind = 'page' and source_ref = 'custom' and (enabled or published)
        returning id`;
      reset = r.length > 0;
    }
  });
  return { ok: true, message: reset ? "Saved. The page source is off until you test and approve it with the new template." : "Saved." };
}

export async function setSiteStatus(slug: string, status: "active" | "paused" | "removed", sql: postgres.Sql = db()): Promise<ActionResult> {
  const r = await sql`update providers set status = ${status} where slug = ${slug} returning name`;
  if (!r.length) return { ok: false, message: "That site no longer exists." };
  const word = { active: "is shown on the site", paused: "is hidden from the site", removed: "is removed (its price history is kept)" }[status];
  return { ok: true, message: `${r[0].name} ${word}.` };
}

export async function setTemplateVerified(slug: string, verified: boolean, sql: postgres.Sql = db()): Promise<ActionResult> {
  const r = await sql`update providers set template_verified = ${verified} where slug = ${slug} and country_url_template is not null returning 1`;
  if (!r.length) return { ok: false, message: "This site has no country URL template." };
  return { ok: true, message: verified ? "Buy buttons will open this site's country pages." : "Buy buttons will open the site's homepage or the plan's own link." };
}

/** Pause or resume a source. Resuming needs an approved preview (or an owner exception) unless it's manual. */
export async function setSourceEnabled(sourceId: number, enabled: boolean, sql: postgres.Sql = db()): Promise<ActionResult> {
  const [s] = await sql`select kind, published from provider_sources where id = ${sourceId}`;
  if (!s) return { ok: false, message: "That source no longer exists." };
  if (enabled && s.kind !== "manual" && !s.published) return { ok: false, message: "Test this source and approve the preview to turn it on." };
  await sql`update provider_sources set enabled = ${enabled} where id = ${sourceId}`;
  return { ok: true, message: enabled ? "Turned on. Its prices show from the next refresh." : "Paused. Its prices are hidden now." };
}

/** Remove: off and unpublished. Its plans and history stay for the record. */
export async function removeSource(sourceId: number, sql: postgres.Sql = db()): Promise<ActionResult> {
  const r = await sql`
    update provider_sources set enabled = false, published = false, live_check = 'not_checked', approved_preview_id = null,
           live_check_note = 'Removed by the owner'
     where id = ${sourceId} returning id`;
  return r.length ? { ok: true, message: "Removed. Its prices are hidden; history is kept." } : { ok: false, message: "That source no longer exists." };
}

/** New page settings: the source goes back to draft until a preview with these settings is approved. */
export async function updatePageConfig(sourceId: number, config: Record<string, unknown>, sql: postgres.Sql = db()): Promise<ActionResult> {
  const r = await sql`
    update provider_sources set config = ${sql.json(config as postgres.JSONValue)}, enabled = false, published = false,
           live_check = 'not_checked', approved_preview_id = null, live_check_note = 'Settings changed; needs a new preview'
     where id = ${sourceId} and kind = 'page' returning id`;
  return r.length ? { ok: true, message: "Saved. Test it again and approve the preview to turn it on." } : { ok: false, message: "That page source no longer exists." };
}

// ---------------------------------------------------------------------------
// Previews and approval
// ---------------------------------------------------------------------------

export type PreviewPlan = {
  name: string;
  data: string;
  days: number;
  price: string;
  priceText: string;
  sourceUrl: string;
  checkedAt: string;
  coverage: string;
};

export type PreviewRecord = {
  id: number;
  providerSlug: string;
  sourceId: number | null;
  kind: string;
  sourceRef: string;
  countryCode: string;
  liveUrl: string | null;
  planCount: number;
  problems: { level: string; message: string }[];
  sample: PreviewPlan[];
  createdAt: string;
  approvedAt: string | null;
};

export async function recordPreview(
  p: {
    providerSlug: string; kind: "esimdata" | "esimadvice" | "page"; sourceRef: string; config: Record<string, unknown>;
    urlTemplate: string | null; countryCode: string; liveUrl: string | null; planCount: number;
    problems: { level: string; message: string }[]; sample: PreviewPlan[]; createdBy: string;
  },
  sql: postgres.Sql = db(),
): Promise<number> {
  const [r] = await sql`
    insert into source_previews (provider_slug, kind, source_ref, config, url_template, country_code, live_url, plan_count,
                                 problems, sample, created_by)
    values (${p.providerSlug}, ${p.kind}, ${p.sourceRef}, ${sql.json(p.config as postgres.JSONValue)}, ${p.urlTemplate},
            ${p.countryCode}, ${p.liveUrl}, ${p.planCount}, ${sql.json(p.problems.slice(0, 40) as postgres.JSONValue)},
            ${sql.json(p.sample.slice(0, 50) as unknown as postgres.JSONValue)}, ${p.createdBy})
    returning id`;
  return r.id as number;
}

export async function recentPreviews(slug: string, sql: postgres.Sql = db()): Promise<PreviewRecord[]> {
  const rows = await sql`
    select v.*, s.id as source_id from source_previews v
      left join provider_sources s on s.provider_slug = v.provider_slug and s.kind = v.kind and s.source_ref = v.source_ref
     where v.provider_slug = ${slug} order by v.created_at desc limit 10`;
  return rows.map((r) => ({
    id: r.id, providerSlug: r.provider_slug, sourceId: r.source_id ?? null, kind: r.kind, sourceRef: r.source_ref,
    countryCode: String(r.country_code).trim(), liveUrl: r.live_url, planCount: r.plan_count, problems: r.problems,
    sample: r.sample, createdAt: iso(r.created_at)!, approvedAt: iso(r.approved_at),
  }));
}

/** Preview ages out: approve what you just compared, not something from last week. */
export const PREVIEW_MAX_AGE_MS = 24 * 3600_000;

const sameJson = (a: unknown, b: unknown) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sortKeys(x)]));
  return v;
}

/**
 * The owner compared a preview with the live page and approves it. This is the live-site
 * comparison CLAUDE.md requires before a source is marked as working: the source becomes
 * verified, published and enabled, and the site is shown. Refused if the source's settings or
 * the site's template changed since the preview, if it found no plans, or if it's over a day old.
 */
export async function approvePreview(
  previewId: number,
  opts: { admin: string; templateOk: boolean; now?: Date },
  sql: postgres.Sql = db(),
): Promise<ActionResult> {
  const now = opts.now ?? new Date();
  return sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    const [v] = await t`select * from source_previews where id = ${previewId} for update`;
    if (!v) return { ok: false, message: "That preview no longer exists." };
    if (v.approved_at) return { ok: false, message: "That preview was already approved." };
    if (v.plan_count <= 0) return { ok: false, message: "The preview found no plans, so there is nothing to approve." };
    if (now.getTime() - new Date(v.created_at).getTime() > PREVIEW_MAX_AGE_MS) return { ok: false, message: "That preview is over a day old. Test again and approve the new one." };
    const [p] = await t`select slug, name, country_url_template, status from providers where slug = ${v.provider_slug} for update`;
    if (!p) return { ok: false, message: "That site no longer exists." };
    if (v.kind === "page" && (p.country_url_template ?? null) !== (v.url_template ?? null)) {
      return { ok: false, message: "The site's country URL template changed after this preview. Test again." };
    }
    const [s] = await t`select id, config from provider_sources where provider_slug = ${v.provider_slug} and kind = ${v.kind} and source_ref = ${v.source_ref} for update`;
    if (!s) return { ok: false, message: "That source was removed from the site. Add it again first." };
    if (!sameJson(s.config ?? {}, v.config ?? {})) return { ok: false, message: "The source's settings changed after this preview. Test again." };
    const code = String(v.country_code).trim();
    const note = `Owner compared ${v.plan_count} plan${v.plan_count === 1 ? "" : "s"} for ${code} with ${v.live_url ?? "the live site"} and approved them on ${now.toISOString().slice(0, 10)}`;
    await t`
      update provider_sources set enabled = true, published = true, live_check = 'verified', live_checked_at = ${now},
             live_check_note = ${note}, approved_preview_id = ${previewId}
       where id = ${s.id}`;
    await t`update source_previews set approved_at = ${now}, approved_by = ${opts.admin} where id = ${previewId}`;
    const templateNow = p.country_url_template ?? null;
    const confirmTemplate = opts.templateOk && templateNow !== null && (v.url_template ?? null) === templateNow;
    await t`
      update providers set status = case when status = 'removed' then status else 'active' end,
             template_verified = template_verified or ${confirmTemplate}
       where slug = ${p.slug}`;
    return {
      ok: true,
      message: `Approved. ${p.name} is shown, and this source's prices appear after the next refresh of each country.${confirmTemplate ? " Buy buttons will open its country pages." : ""}`,
    };
  });
}

// ---------------------------------------------------------------------------
// Manual prices
// ---------------------------------------------------------------------------

async function manualSource(t: postgres.Sql, provider: string): Promise<SourceRow> {
  await t`
    insert into provider_sources (provider_slug, kind, role, source_ref, enabled, published, live_check, live_checked_at, live_check_note)
    values (${provider}, 'manual', 'primary', 'owner', true, true, 'verified', now(), 'Prices entered by the owner from the provider''s own page')
    on conflict (provider_slug, kind, source_ref) do update set enabled = true, published = true, live_check = 'verified'`;
  const [s] = await t`
    select s.id, s.provider_slug, s.kind, s.role, s.source_ref, p.countries_served
      from provider_sources s join providers p on p.slug = s.provider_slug
     where s.provider_slug = ${provider} and s.kind = 'manual' and s.source_ref = 'owner'`;
  return s as unknown as SourceRow;
}

export type ManualSaveSummary = { saved: number; unchanged: number; olderThanStored: number; batches: BatchSummary[] };

/**
 * Save owner-entered prices through the same write path as the refresh: history row per change,
 * current price, real check time. An entry older than the stored check for that plan is ignored.
 */
export async function saveManualPrices(plans: NormalizedPlan[], sql: postgres.Sql = db()): Promise<ManualSaveSummary> {
  const groups = new Map<string, NormalizedPlan[]>();
  for (const p of plans) {
    const k = `${p.providerSlug}|${p.countryCode}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const out: ManualSaveSummary = { saved: 0, unchanged: 0, olderThanStored: 0, batches: [] };
  for (const [k, group] of groups) {
    const [provider, country] = k.split("|");
    const source = await manualSource(sql, provider);
    const b = await writeBatch(sql, { runId: null, countryCode: country, source, plans: group, problems: [], failed: false, ownerEntered: true });
    out.batches.push(b);
    out.saved += b.changed + b.confirmed;
    out.unchanged += b.unchanged;
    out.olderThanStored += b.stale;
  }
  return out;
}

export type ManualPriceRow = {
  planId: number;
  provider: string;
  providerName: string;
  country: string;
  name: string;
  planType: string;
  dataText: string | null;
  days: number;
  scope: string;
  countriesCovered: number | null;
  coverageLabel: string | null;
  amountMinor: number;
  currency: string;
  priceText: string;
  sourceUrl: string;
  checkedAt: string;
  fiveG: boolean | null;
  hotspot: boolean | null;
  buyUrl: string | null;
  coupon: { code: string | null; text: string } | null;
  introOffer: string | null;
  sourceKind: string;
  enabled: boolean;
};

export async function listPrices(opts: { manualOnly: boolean; limit?: number }, sql: postgres.Sql = db()): Promise<ManualPriceRow[]> {
  const rows = await sql`
    select p.id as plan_id, p.provider_slug, pr.name as provider_name, pc.country_code, p.name, p.plan_type, p.data_text,
           p.validity_days, p.scope, p.countries_covered, p.coverage_label, c.amount_minor, c.currency, c.price_text,
           c.source_url, c.checked_at, p.five_g, p.hotspot, p.buy_url, c.coupon, p.intro_offer, s.kind as source_kind,
           (s.enabled and s.published and pr.status = 'active') as enabled
      from plans p
      join provider_sources s on s.id = p.source_id
      join providers pr on pr.slug = p.provider_slug
      join current_prices c on c.plan_id = p.id
      join plan_countries pc on pc.plan_id = p.id
     ${opts.manualOnly ? sql`where s.kind = 'manual'` : sql``}
     order by ${opts.manualOnly ? sql`c.checked_at desc` : sql`p.provider_slug, pc.country_code, p.plan_type, p.data_mb nulls last, p.validity_days`}
     limit ${opts.limit ?? 100000}`;
  return rows.map((r) => ({
    planId: r.plan_id, provider: r.provider_slug, providerName: r.provider_name, country: String(r.country_code).trim(),
    name: r.name, planType: r.plan_type, dataText: r.data_text, days: r.validity_days, scope: r.scope,
    countriesCovered: r.countries_covered, coverageLabel: r.coverage_label, amountMinor: r.amount_minor,
    currency: String(r.currency).trim(), priceText: r.price_text, sourceUrl: r.source_url, checkedAt: iso(r.checked_at)!,
    fiveG: r.five_g, hotspot: r.hotspot, buyUrl: r.buy_url, coupon: r.coupon, introOffer: r.intro_offer,
    sourceKind: r.source_kind, enabled: r.enabled,
  }));
}

export async function manualPrice(planId: number, sql: postgres.Sql = db()): Promise<ManualPriceRow | null> {
  return (await listPrices({ manualOnly: true }, sql)).find((r) => r.planId === planId) ?? null;
}

// ---------------------------------------------------------------------------
// Review list
// ---------------------------------------------------------------------------

export type ReviewRow = {
  id: number;
  kind: string;
  status: string;
  provider: string | null;
  providerName: string | null;
  country: string | null;
  planId: number | null;
  planName: string | null;
  heldChecks: { id: number; amountMinor: number; currency: string | null; priceText: string; checkedAt: string; status: string; reasons: string[] }[];
  details: Record<string, unknown>;
  createdAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  note: string | null;
};

export async function listReviews(status: "open" | "closed", sql: postgres.Sql = db()): Promise<ReviewRow[]> {
  const rows = await sql`
    select r.*, pr.name as provider_name, pl.name as plan_name,
           coalesce((select json_agg(json_build_object('id', c.id, 'amount_minor', c.amount_minor, 'currency', c.currency,
                                                      'price_text', c.price_text, 'checked_at', c.checked_at, 'status', c.status,
                                                      'reasons', c.hold_reasons) order by c.id)
                       from price_checks c where c.id = any(r.price_check_ids)), '[]'::json) as checks
      from review_items r
      left join providers pr on pr.slug = r.provider_slug
      left join plans pl on pl.id = r.plan_id
     where ${status === "open" ? sql`r.status = 'open'` : sql`r.status <> 'open'`}
     order by ${status === "open" ? sql`r.created_at` : sql`r.resolved_at desc nulls last`}
     limit 200`;
  return rows.map((r) => ({
    id: r.id, kind: r.kind, status: r.status, provider: r.provider_slug, providerName: r.provider_name,
    country: r.country_code ? String(r.country_code).trim() : null, planId: r.plan_id, planName: r.plan_name,
    heldChecks: (r.checks as Record<string, unknown>[]).map((c) => ({
      id: Number(c.id), amountMinor: Number(c.amount_minor), currency: (c.currency as string | null)?.trim() ?? null,
      priceText: String(c.price_text), checkedAt: iso(c.checked_at)!, status: String(c.status), reasons: (c.reasons as string[]) ?? [],
    })),
    details: r.details, createdAt: iso(r.created_at)!, lastSeenAt: iso(r.last_seen_at)!, resolvedAt: iso(r.resolved_at),
    resolvedBy: r.resolved_by, note: r.resolution_note,
  }));
}

/** Kinds whose held prices can be published on approval. The others can only be rejected or closed. */
export const APPROVABLE = new Set(["large_change", "currency_changed", "plan_count_drop"]);

/**
 * Decide a review item.
 * - approve: publish its held prices (newest check per plan, never older than the current one);
 *   for a plan-count drop, the new count becomes the baseline.
 * - reject: its held prices stay unpublished (marked rejected in history).
 * - resolve: close without changing prices (e.g. "Sources disagree" after checking the site).
 */
export async function decideReview(
  id: number,
  decision: "approve" | "reject" | "resolve",
  opts: { admin: string; note?: string | null },
  sql: postgres.Sql = db(),
): Promise<ActionResult> {
  return sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    const [r] = await t`select * from review_items where id = ${id} for update`;
    if (!r) return { ok: false, message: "That item no longer exists." };
    if (r.status !== "open") return { ok: false, message: "That item was already decided." };
    if (decision === "approve" && !APPROVABLE.has(r.kind)) return { ok: false, message: "This kind of item can't be approved: reject it or mark it resolved." };

    let published = 0;
    if (decision === "approve" || decision === "reject") {
      const held = await t`select * from price_checks where id = any(${r.price_check_ids}::bigint[]) and status = 'held' order by checked_at`;
      for (const c of held) {
        if (decision === "reject") {
          await t`update price_checks set status = 'rejected' where id = ${c.id}`;
          continue;
        }
        await t`update price_checks set status = 'accepted' where id = ${c.id}`;
        const res = await t`
          insert into current_prices (plan_id, price_check_id, amount_minor, currency, price_text, source_url, coupon, checked_at, raw)
          values (${c.plan_id}, ${c.id}, ${c.amount_minor}, ${c.currency}, ${c.price_text}, ${c.source_url},
                  ${c.coupon === null ? null : t.json(c.coupon)}, ${c.checked_at}, ${t.json(c.raw ?? null)})
          on conflict (plan_id) do update set
                 price_check_id = excluded.price_check_id, amount_minor = excluded.amount_minor, currency = excluded.currency,
                 price_text = excluded.price_text, source_url = excluded.source_url, coupon = excluded.coupon,
                 checked_at = excluded.checked_at, raw = excluded.raw
           where current_prices.checked_at <= excluded.checked_at
          returning plan_id`;
        published += res.length;
      }
      if (decision === "approve" && r.kind === "plan_count_drop" && typeof r.details?.newCount === "number") {
        const sourceId = await t`select id from provider_sources where provider_slug = ${r.provider_slug} and source_ref = ${r.details.sourceRef ?? ""} and kind = ${r.details.source ?? ""}`;
        if (sourceId.length) {
          await t`update source_country_status set last_plan_count = ${r.details.newCount} where source_id = ${sourceId[0].id} and country_code = ${r.country_code}`;
        }
      }
    }
    const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "resolved";
    await t`update review_items set status = ${status}, resolved_at = now(), resolved_by = ${opts.admin}, resolution_note = ${opts.note ?? null} where id = ${id}`;
    const msg =
      decision === "approve" ? `Approved. ${published} price${published === 1 ? "" : "s"} published.` :
      decision === "reject" ? "Rejected. The held prices stay off the site." : "Marked resolved.";
    return { ok: true, message: msg };
  });
}

export async function openReviewCount(sql: postgres.Sql = db()): Promise<number> {
  return (await sql`select count(*)::int as n from review_items where status = 'open'`)[0].n;
}

// ---------------------------------------------------------------------------
// Refresh log
// ---------------------------------------------------------------------------

export type RunRow = {
  id: number; trigger: string; status: string; startedAt: string; finishedAt: string | null; heartbeatAt: string;
  queued: number; done: number; inProgress: string | null; errors: string[];
  failedCountries: string[];
};

export async function listRuns(sql: postgres.Sql = db()): Promise<RunRow[]> {
  const rows = await sql`select * from refresh_runs order by started_at desc limit 30`;
  return rows.map((r) => {
    const results = (r.results ?? {}) as Record<string, { sourcesFailed?: number; error?: string }>;
    return {
      id: r.id, trigger: r.trigger, status: r.status, startedAt: iso(r.started_at)!, finishedAt: iso(r.finished_at),
      heartbeatAt: iso(r.heartbeat_at)!, queued: (r.queue ?? []).length, done: (r.done ?? []).length,
      inProgress: r.in_progress?.code ?? null,
      errors: Array.isArray(r.errors) ? (r.errors as unknown[]).slice(-20).map((e) => (typeof e === "string" ? e : JSON.stringify(e))) : [],
      failedCountries: Object.entries(results).filter(([, v]) => (v?.sourcesFailed ?? 0) > 0 || v?.error).map(([k]) => k),
    };
  });
}

export type SourceErrorRow = { provider: string; kind: string; sourceRef: string; country: string; error: string; attemptAt: string | null; lastSuccessAt: string | null };

export async function listSourceErrors(sql: postgres.Sql = db()): Promise<SourceErrorRow[]> {
  const rows = await sql`
    select s.provider_slug, s.kind, s.source_ref, st.country_code, st.last_error, st.last_attempt_at, st.last_success_at
      from source_country_status st join provider_sources s on s.id = st.source_id
     where st.last_error is not null and s.enabled
     order by st.last_attempt_at desc nulls last limit 200`;
  return rows.map((r) => ({
    provider: r.provider_slug, kind: r.kind, sourceRef: r.source_ref, country: String(r.country_code).trim(),
    error: r.last_error, attemptAt: iso(r.last_attempt_at), lastSuccessAt: iso(r.last_success_at),
  }));
}

// ---------------------------------------------------------------------------
// Sites import
// ---------------------------------------------------------------------------

/**
 * Import sites: new sites are created paused; existing ones get their details updated.
 * New API or page sources arrive switched off and need a preview approval. Nothing is deleted.
 */
export async function importSites(rows: SiteRowValue[], sql: postgres.Sql = db()): Promise<ActionResult> {
  let created = 0, updated = 0, sources = 0;
  await sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    for (const r of rows) {
      const s = r.site;
      const [cur] = await t`select slug, country_url_template from providers where slug = ${s.slug} for update`;
      if (!cur) {
        await t`
          insert into providers (slug, name, site_url, logo_url, country_url_template, template_verified, countries_served,
                                 is_comparison_site, status, link_only_note)
          values (${s.slug}, ${s.name}, ${s.site_url}, ${s.logo_url ?? null}, ${s.country_url_template ?? null},
                  ${r.templateVerified && !!s.country_url_template}, ${s.countries_served}, ${s.is_comparison_site},
                  ${r.status === "removed" ? "removed" : "paused"}, ${s.link_only_note ?? null})`;
        created++;
      } else {
        const templateChanged = (cur.country_url_template ?? null) !== (s.country_url_template ?? null);
        await t`
          update providers set name = ${s.name}, site_url = ${s.site_url}, logo_url = ${s.logo_url ?? null},
                 country_url_template = ${s.country_url_template ?? null},
                 template_verified = ${r.templateVerified && !!s.country_url_template},
                 countries_served = ${s.countries_served}, is_comparison_site = ${s.is_comparison_site},
                 link_only_note = ${s.link_only_note ?? null},
                 status = coalesce(${r.status}, status)
           where slug = ${s.slug}`;
        if (templateChanged) {
          await t`update provider_sources set enabled = false, published = false, live_check = 'not_checked', approved_preview_id = null,
                         live_check_note = 'Country URL template changed by import; needs a new preview'
                   where provider_slug = ${s.slug} and kind = 'page' and source_ref = 'custom'`;
        }
        updated++;
      }
      for (const src of r.sources) {
        const before = await t`select 1 from provider_sources where provider_slug = ${s.slug} and kind = ${src.kind} and source_ref = ${src.ref}`;
        if (!before.length) {
          await insertSource(t, s.slug, src);
          sources++;
        }
      }
    }
  });
  return {
    ok: true,
    message: `Imported: ${created} new site${created === 1 ? "" : "s"} (paused), ${updated} updated, ${sources} new source${sources === 1 ? "" : "s"}.`,
    details: sources ? ["New API and page sources are off until you test them and approve a preview."] : undefined,
  };
}

export async function exportSites(sql: postgres.Sql = db()) {
  return listSites(sql);
}
