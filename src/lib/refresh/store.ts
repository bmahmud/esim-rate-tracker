import type postgres from "postgres";
import type { RateTable } from "../prices/fx";
import type { AdapterProblem, NormalizedPlan } from "../prices/types";
import { decideBatch, shapeKey, type BatchDecision, type CurrentPrice, type Observation } from "./decide";

/**
 * Database writes for the refresh. Each batch (one source, one provider, one country) is
 * written in one transaction, so a failure leaves earlier prices untouched.
 */

export type SourceRow = {
  id: number;
  provider_slug: string;
  kind: "esimdata" | "esimadvice" | "page" | "manual" | "partner";
  role: "primary" | "backup";
  source_ref: string;
  countries_served: string[] | null;
  /** Page sources set up in /admin: selectors etc. */
  config?: Record<string, unknown>;
  /** The provider's country URL template (custom page sources read prices from it). */
  country_url_template?: string | null;
};

export async function loadEnabledSources(sql: postgres.Sql): Promise<SourceRow[]> {
  return (await sql`
    select s.id, s.provider_slug, s.kind, s.role, s.source_ref, p.countries_served, s.config, p.country_url_template
      from provider_sources s join providers p on p.slug = s.provider_slug
     where s.enabled and p.status = 'active' and s.kind in ('esimdata', 'esimadvice', 'page')
     order by s.id`) as unknown as SourceRow[];
}

type ReviewKind =
  | "sources_disagree" | "large_change" | "non_positive" | "missing_currency"
  | "currency_changed" | "plan_count_drop" | "rejected_plan";

export async function upsertReviewItem(
  sql: postgres.Sql,
  item: {
    kind: ReviewKind;
    dedupeKey: string;
    providerSlug?: string | null;
    countryCode?: string | null;
    planId?: number | null;
    priceCheckIds?: number[];
    details: Record<string, unknown>;
  },
) {
  await sql`
    insert into review_items (kind, dedupe_key, provider_slug, country_code, plan_id, price_check_ids, details)
    values (${item.kind}, ${item.dedupeKey}, ${item.providerSlug ?? null}, ${item.countryCode ?? null},
            ${item.planId ?? null}, ${item.priceCheckIds ?? []}, ${sql.json(item.details as postgres.JSONValue)})
    on conflict (dedupe_key) where status = 'open'
    do update set last_seen_at = now(), details = excluded.details,
                  price_check_ids = (select array(select distinct unnest(review_items.price_check_ids || excluded.price_check_ids)))`;
}

export async function storeRates(sql: postgres.Sql, table: RateTable) {
  const rows = Object.entries(table.rates)
    .filter(([c]) => c !== "EUR")
    .map(([currency, rate]) => ({ currency, rate }));
  await sql`
    insert into exchange_rates (rate_date, currency, rate, source)
    select ${table.date}::date, x.currency, x.rate::numeric, ${table.source}
      from jsonb_to_recordset(${sql.json(rows)}) as x(currency text, rate text)
    on conflict (rate_date, currency) do nothing`;
}

function planRow(p: NormalizedPlan, providerSlug: string, sourceId: number) {
  return {
    provider_slug: providerSlug,
    source_id: sourceId,
    source_plan_id: p.sourcePlanId,
    shape_key: shapeKey({ ...p, providerSlug }),
    name: p.name,
    plan_type: p.planType,
    data_mb: p.dataMb,
    data_text: p.dataText,
    daily_cap_mb: p.dailyCapMb,
    throttle_text: p.throttleText,
    validity_days: p.validityDays,
    scope: p.scope,
    coverage_label: p.coverageLabel,
    countries_covered: p.countriesCovered,
    five_g: p.fiveG,
    hotspot: p.hotspot,
    networks: p.networks,
    intro_offer: p.introOffer,
    buy_url: p.buyUrl,
    buy_url_via_third_party: p.buyUrlViaThirdParty,
  };
}

export type BatchSummary = {
  sourceId: number;
  providerSlug: string;
  kind: string;
  plans: number;
  changed: number;
  confirmed: number;
  held: number;
  unchanged: number;
  stale: number;
  countDropped: boolean;
  failed: boolean;
  problems: string[];
};

/**
 * Write one batch. `failed` means the source could not be read: nothing is written except the
 * error, so old prices keep their real check time and age out.
 */
export async function writeBatch(
  sql: postgres.Sql,
  args: {
    runId: number | null;
    countryCode: string;
    source: SourceRow;
    plans: NormalizedPlan[];
    problems: AdapterProblem[];
    failed: boolean;
    /** Prices typed by the owner in /admin: no plan-count rule, and the count baseline is left alone. */
    ownerEntered?: boolean;
  },
): Promise<BatchSummary> {
  const { runId, countryCode, source, failed } = args;
  const ownerEntered = args.ownerEntered ?? false;
  // De-duplicate by source plan id (slices can overlap).
  const plans = [...new Map(args.plans.map((p) => [p.sourcePlanId, p])).values()];
  const summary: BatchSummary = {
    sourceId: source.id, providerSlug: source.provider_slug, kind: source.kind, plans: plans.length,
    changed: 0, confirmed: 0, held: 0, unchanged: 0, stale: 0, countDropped: false, failed,
    problems: args.problems.map((p) => `${p.level}: ${p.message}`).slice(0, 30),
  };
  const errorText = args.problems.filter((p) => p.level === "error").map((p) => p.message).join("; ").slice(0, 2000) || null;

  if (failed) {
    await sql`
      insert into source_country_status (source_id, country_code, last_attempt_at, last_error)
      values (${source.id}, ${countryCode}, now(), ${errorText ?? "failed"})
      on conflict (source_id, country_code) do update set last_attempt_at = now(), last_error = excluded.last_error`;
    return summary;
  }

  await sql.begin(async (tx) => {
    const t = tx as unknown as postgres.Sql;
    const [status] = await t`
      select last_plan_count from source_country_status
       where source_id = ${source.id} and country_code = ${countryCode} for update`;
    const prevCount: number | null = status?.last_plan_count ?? null;

    let idBySourcePlan = new Map<string, number>();
    if (plans.length) {
      const rows = plans.map((p) => planRow(p, source.provider_slug, source.id));
      const inserted = await t`
        insert into plans (provider_slug, source_id, source_plan_id, shape_key, name, plan_type, data_mb, data_text,
                           daily_cap_mb, throttle_text, validity_days, scope, coverage_label, countries_covered,
                           five_g, hotspot, networks, intro_offer, buy_url, buy_url_via_third_party)
        select x.provider_slug, x.source_id, x.source_plan_id, x.shape_key, x.name, x.plan_type, x.data_mb, x.data_text,
               x.daily_cap_mb, x.throttle_text, x.validity_days, x.scope, x.coverage_label, x.countries_covered,
               x.five_g, x.hotspot, x.networks, x.intro_offer, x.buy_url, x.buy_url_via_third_party
          from jsonb_to_recordset(${t.json(rows as unknown as postgres.JSONValue)}) as x(
               provider_slug text, source_id bigint, source_plan_id text, shape_key text, name text, plan_type text,
               data_mb int, data_text text, daily_cap_mb int, throttle_text text, validity_days int, scope text,
               coverage_label text, countries_covered int, five_g boolean, hotspot boolean, networks text[],
               intro_offer text, buy_url text, buy_url_via_third_party boolean)
        on conflict (source_id, source_plan_id) do update set
               shape_key = excluded.shape_key, name = excluded.name, plan_type = excluded.plan_type,
               data_mb = excluded.data_mb, data_text = excluded.data_text, daily_cap_mb = excluded.daily_cap_mb,
               throttle_text = excluded.throttle_text, validity_days = excluded.validity_days, scope = excluded.scope,
               coverage_label = excluded.coverage_label, countries_covered = excluded.countries_covered,
               five_g = excluded.five_g, hotspot = excluded.hotspot, networks = excluded.networks,
               intro_offer = excluded.intro_offer, buy_url = excluded.buy_url,
               buy_url_via_third_party = excluded.buy_url_via_third_party, last_seen_at = now()
        returning id, source_plan_id`;
      idBySourcePlan = new Map(inserted.map((r) => [r.source_plan_id as string, r.id as number]));
      const ids = [...idBySourcePlan.values()];
      await t`
        insert into plan_countries (plan_id, country_code)
        select unnest(${ids}::bigint[]), ${countryCode}
        on conflict do nothing`;
    }

    const observations: Observation[] = plans.map((plan) => ({ planId: idBySourcePlan.get(plan.sourcePlanId)!, plan }));
    const current = new Map<number, CurrentPrice>();
    if (observations.length) {
      const cur = await t`
        select plan_id, amount_minor, currency, checked_at from current_prices
         where plan_id = any(${observations.map((o) => o.planId)}::bigint[])`;
      for (const r of cur) {
        current.set(r.plan_id, { amountMinor: r.amount_minor, currency: String(r.currency).trim(), checkedAt: new Date(r.checked_at).toISOString() });
      }
    }

    const d: BatchDecision = decideBatch(observations, current, prevCount, { ownerEntered });
    Object.assign(summary, {
      changed: d.changed.length, confirmed: d.confirmed.length, held: d.held.length,
      unchanged: d.unchanged, stale: d.stale, countDropped: d.countDropped,
    });

    const checkRow = (o: Observation, status: "accepted" | "held", reasons: string[] = []) => ({
      plan_id: o.planId,
      amount_minor: o.plan.amountMinor,
      currency: o.plan.currency,
      price_text: o.plan.priceText,
      source_url: o.plan.sourceUrl,
      coupon: o.plan.coupon,
      checked_at: o.plan.checkedAt,
      status,
      hold_reasons: reasons,
      raw: o.plan.raw ?? null,
    });
    const insertChecks = async (rows: ReturnType<typeof checkRow>[]) => {
      if (!rows.length) return [] as { id: number; plan_id: number }[];
      return (await t`
        insert into price_checks (plan_id, amount_minor, currency, price_text, source_url, coupon, checked_at,
                                  refresh_run_id, status, hold_reasons, raw)
        select x.plan_id, x.amount_minor, x.currency, x.price_text, x.source_url, x.coupon, x.checked_at,
               ${runId}, x.status, x.hold_reasons, coalesce(x.raw, 'null'::jsonb)
          from jsonb_to_recordset(${t.json(rows as unknown as postgres.JSONValue)}) as x(
               plan_id bigint, amount_minor bigint, currency text, price_text text, source_url text, coupon jsonb,
               checked_at timestamptz, status text, hold_reasons text[], raw jsonb)
        returning id, plan_id`) as unknown as { id: number; plan_id: number }[];
    };

    // New prices and first sightings: history row + current price.
    const accepted = await insertChecks(d.changed.map((o) => checkRow(o, "accepted")));
    if (accepted.length) {
      const checkIdByPlan = new Map(accepted.map((r) => [r.plan_id, r.id]));
      const rows = d.changed.map((o) => ({
        plan_id: o.planId,
        price_check_id: checkIdByPlan.get(o.planId)!,
        amount_minor: o.plan.amountMinor,
        currency: o.plan.currency,
        price_text: o.plan.priceText,
        source_url: o.plan.sourceUrl,
        coupon: o.plan.coupon,
        checked_at: o.plan.checkedAt,
        raw: o.plan.raw ?? null,
      }));
      await t`
        insert into current_prices (plan_id, price_check_id, amount_minor, currency, price_text, source_url, coupon, checked_at, raw)
        select x.plan_id, x.price_check_id, x.amount_minor, x.currency, x.price_text, x.source_url, x.coupon, x.checked_at,
               coalesce(x.raw, 'null'::jsonb)
          from jsonb_to_recordset(${t.json(rows as unknown as postgres.JSONValue)}) as x(
               plan_id bigint, price_check_id bigint, amount_minor bigint, currency text, price_text text,
               source_url text, coupon jsonb, checked_at timestamptz, raw jsonb)
        on conflict (plan_id) do update set
               price_check_id = excluded.price_check_id, amount_minor = excluded.amount_minor,
               currency = excluded.currency, price_text = excluded.price_text, source_url = excluded.source_url,
               coupon = excluded.coupon, checked_at = excluded.checked_at, raw = excluded.raw`;
    }

    // Same price, newer check: move the check time forward (the source's real time) and keep its payload.
    if (d.confirmed.length) {
      const rows = d.confirmed.map((o) => ({
        plan_id: o.planId, price_text: o.plan.priceText, source_url: o.plan.sourceUrl,
        coupon: o.plan.coupon, checked_at: o.plan.checkedAt, raw: o.plan.raw ?? null,
      }));
      await t`
        update current_prices c set
               price_text = x.price_text, source_url = x.source_url, coupon = x.coupon,
               checked_at = x.checked_at, raw = coalesce(x.raw, 'null'::jsonb)
          from jsonb_to_recordset(${t.json(rows as unknown as postgres.JSONValue)}) as x(
               plan_id bigint, price_text text, source_url text, coupon jsonb, checked_at timestamptz, raw jsonb)
         where c.plan_id = x.plan_id and x.checked_at > c.checked_at`;
    }

    // Held: history row with the reasons, and a review item. The current price is left alone.
    const held = await insertChecks(d.held.map((o) => checkRow(o, "held", o.reasons)));
    const heldIdByPlan = new Map(held.map((r) => [r.plan_id, r.id]));
    for (const o of d.held) {
      const reasons = o.reasons.filter((r) => r !== "plan_count_drop");
      if (!reasons.length) continue; // covered by the batch-level item below
      const cur = current.get(o.planId) ?? null;
      await upsertReviewItem(t, {
        kind: reasons[0],
        dedupeKey: `${reasons[0]}|${o.planId}`,
        providerSlug: source.provider_slug,
        countryCode,
        planId: o.planId,
        priceCheckIds: [heldIdByPlan.get(o.planId)!],
        details: {
          reasons,
          source: source.kind,
          plan: o.plan.name,
          previous: cur,
          next: { amountMinor: o.plan.amountMinor, currency: o.plan.currency, checkedAt: o.plan.checkedAt, priceText: o.plan.priceText },
        },
      });
    }
    if (d.countDropped) {
      await upsertReviewItem(t, {
        kind: "plan_count_drop",
        dedupeKey: `plan_count_drop|${source.id}|${countryCode}`,
        providerSlug: source.provider_slug,
        countryCode,
        priceCheckIds: held.map((r) => r.id),
        details: { source: source.kind, sourceRef: source.source_ref, previousCount: prevCount, newCount: plans.length },
      });
    }

    const rejected = args.problems.filter((p) => /^Rejected plan/.test(p.message));
    if (rejected.length) {
      await upsertReviewItem(t, {
        kind: rejected.some((p) => /currency/i.test(p.message)) ? "missing_currency" : "rejected_plan",
        dedupeKey: `rejected_plan|${source.id}|${countryCode}`,
        providerSlug: source.provider_slug,
        countryCode,
        details: { source: source.kind, count: rejected.length, examples: rejected.slice(0, 10).map((p) => p.message) },
      });
    }

    // A dropped count keeps the old baseline until the owner reviews it. Owner-entered prices
    // come a few at a time, so they never set a baseline.
    if (!ownerEntered) await t`
      insert into source_country_status (source_id, country_code, last_plan_count, last_success_at, last_attempt_at, last_error)
      values (${source.id}, ${countryCode}, ${d.countDropped ? prevCount : plans.length}, now(), now(), ${errorText})
      on conflict (source_id, country_code) do update set
             last_plan_count = excluded.last_plan_count, last_success_at = now(),
             last_attempt_at = now(), last_error = excluded.last_error`;
  });

  return summary;
}
