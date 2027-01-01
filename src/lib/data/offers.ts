import type postgres from "postgres";
import { db } from "../db";
import type { RateTable } from "../prices/fx";
import { resolveOffers, type Offer, type OfferInput } from "../prices/offers";

/**
 * Read published plan listings for a country with their current prices.
 * Same rules as the public Row Level Security policies: published and enabled source,
 * active provider, price checked within the last 7 days.
 */
export async function loadOfferInputs(countryCode: string, sql: postgres.Sql = db()): Promise<OfferInput[]> {
  const rows = await sql`
    select p.id as plan_id, p.provider_slug, pr.name as provider_name,
           s.id as source_id, s.kind as source_kind, s.role as source_role,
           (s.live_check = 'verified') as live_checked,
           p.shape_key, p.name, p.plan_type, p.data_mb, p.daily_cap_mb, p.throttle_text, p.validity_days,
           p.scope, p.coverage_label, p.countries_covered, p.five_g, p.hotspot, p.networks, p.intro_offer,
           p.buy_url, p.buy_url_via_third_party,
           c.amount_minor, c.currency, c.price_text, c.source_url, c.coupon, c.checked_at
      from plan_countries pc
      join plans p on p.id = pc.plan_id
      join provider_sources s on s.id = p.source_id and s.published and s.enabled
      join providers pr on pr.slug = p.provider_slug and pr.status = 'active'
      join current_prices c on c.plan_id = p.id and c.checked_at > now() - interval '7 days'
     where pc.country_code = ${countryCode}`;
  return rows.map((r) => ({
    planId: r.plan_id,
    providerSlug: r.provider_slug,
    providerName: r.provider_name,
    sourceId: r.source_id,
    sourceKind: r.source_kind,
    sourceRole: r.source_role,
    liveChecked: r.live_checked,
    shapeKey: r.shape_key,
    name: r.name,
    planType: r.plan_type,
    dataMb: r.data_mb,
    dailyCapMb: r.daily_cap_mb,
    throttleText: r.throttle_text,
    validityDays: r.validity_days,
    scope: r.scope,
    coverageLabel: r.coverage_label,
    countriesCovered: r.countries_covered,
    fiveG: r.five_g,
    hotspot: r.hotspot,
    networks: r.networks,
    introOffer: r.intro_offer,
    buyUrl: r.buy_url,
    buyUrlViaThirdParty: r.buy_url_via_third_party,
    amountMinor: r.amount_minor,
    currency: r.currency.trim(),
    priceText: r.price_text,
    sourceUrl: r.source_url,
    coupon: r.coupon,
    checkedAt: new Date(r.checked_at).toISOString(),
  }));
}

/** The latest stored exchange rates (ECB, EUR base), or null if none are stored. */
export async function loadLatestRates(sql: postgres.Sql = db()): Promise<RateTable | null> {
  const rows = await sql`
    select rate_date::text as rate_date, currency, rate::text as rate
      from exchange_rates
     where rate_date = (select max(rate_date) from exchange_rates)`;
  if (!rows.length) return null;
  const rates: Record<string, string> = { EUR: "1" };
  for (const r of rows) rates[r.currency.trim()] = r.rate;
  return { date: rows[0].rate_date, source: "ECB", rates };
}

export async function loadCountryOffers(countryCode: string, now = new Date(), sql: postgres.Sql = db()): Promise<Offer[]> {
  const [inputs, rates] = await Promise.all([loadOfferInputs(countryCode, sql), loadLatestRates(sql)]);
  return resolveOffers(inputs, { now, rates });
}
