import "server-only";
import type postgres from "postgres";
import { db } from "../db";
import { countrySeeds } from "../prices/countries.seed";
import { resolveOffers } from "../prices/offers";
import { MB_PER_GB } from "../prices/parse";
import type { CountryOption } from "../site/country-search";
import { loadLatestRates, loadOfferInputs } from "./offers";

/**
 * Reads for the public pages. The country list is static (it only changes with a code release),
 * so it needs no database. Everything else reads the database at request time.
 */

export type SiteCountry = CountryOption & { sourceSlugs: Record<string, string> };

let countriesMemo: SiteCountry[] | null = null;

export function siteCountries(): SiteCountry[] {
  countriesMemo ??= countrySeeds()
    .map((c) => ({ code: c.code, name: c.name, slug: c.slug, aliases: c.aliases, popular: c.popularRank !== null, sourceSlugs: c.sourceSlugs }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return countriesMemo;
}

export function countryBySlug(slug: string): SiteCountry | null {
  const s = slug.toLowerCase();
  return siteCountries().find((c) => c.slug === s) ?? null;
}

/** The popular destinations in their editorial order. */
export function popularCountries(): SiteCountry[] {
  const rank = new Map(countrySeeds().filter((c) => c.popularRank).map((c) => [c.code, c.popularRank!]));
  return siteCountries()
    .filter((c) => rank.has(c.code))
    .sort((a, b) => rank.get(a.code)! - rank.get(b.code)!);
}

export type SiteProvider = {
  slug: string;
  name: string;
  siteUrl: string;
  countryUrlTemplate: string | null;
  templateVerified: boolean;
  countriesServed: string[] | null;
  isComparisonSite: boolean;
  linkOnlyNote: string | null;
  /** Published price sources, primary first. */
  sources: { kind: string; role: string; liveChecked: boolean; exception: boolean }[];
  /** Latest check time of any published price, or null. */
  lastCheckedAt: string | null;
};

export async function loadProviders(sql: postgres.Sql = db()): Promise<SiteProvider[]> {
  const rows = await sql`
    select p.slug, p.name, p.site_url, p.country_url_template, p.template_verified, p.countries_served,
           p.is_comparison_site, p.link_only_note,
           coalesce((select json_agg(json_build_object('kind', s.kind, 'role', s.role,
                                                       'liveChecked', s.live_check = 'verified',
                                                       'exception', s.publish_exception is not null)
                                     order by s.role desc, s.id)
                       from provider_sources s
                      where s.provider_slug = p.slug and s.published and s.enabled), '[]'::json) as sources,
           (select max(c.checked_at)
              from plans pl
              join provider_sources s on s.id = pl.source_id and s.published and s.enabled
              join current_prices c on c.plan_id = pl.id
             where pl.provider_slug = p.slug) as last_checked_at
      from providers p
     where p.status = 'active'
     order by lower(p.name)`;
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    siteUrl: r.site_url,
    countryUrlTemplate: r.country_url_template,
    templateVerified: r.template_verified,
    countriesServed: r.countries_served,
    isComparisonSite: r.is_comparison_site,
    linkOnlyNote: r.link_only_note,
    sources: r.sources,
    lastCheckedAt: r.last_checked_at ? new Date(r.last_checked_at).toISOString() : null,
  }));
}

/** The current time, read per request (kept out of render functions so rendering stays pure). */
export async function requestNow(): Promise<number> {
  return Date.now();
}

export type CountryStatus = {
  lastRefreshedAt: string | null;
  lastRefreshAttemptAt: string | null;
  /** Published sources whose last attempt for this country failed. */
  failedSources: { providerName: string; lastSuccessAt: string | null }[];
};

export async function loadCountryStatus(code: string, sql: postgres.Sql = db()): Promise<CountryStatus> {
  const [c] = await sql`select last_refreshed_at, last_refresh_attempt_at from countries where code = ${code}`;
  const failed = await sql`
    select distinct on (p.slug) p.name as provider_name, st.last_success_at
      from source_country_status st
      join provider_sources s on s.id = st.source_id and s.published and s.enabled
      join providers p on p.slug = s.provider_slug and p.status = 'active'
     where st.country_code = ${code}
       and st.last_error is not null
       and (st.last_success_at is null or st.last_attempt_at > st.last_success_at)
     order by p.slug, st.last_success_at desc nulls last`;
  const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
  return {
    lastRefreshedAt: iso(c?.last_refreshed_at ?? null),
    lastRefreshAttemptAt: iso(c?.last_refresh_attempt_at ?? null),
    failedSources: failed.map((r) => ({ providerName: r.provider_name, lastSuccessAt: iso(r.last_success_at) })),
  };
}

/**
 * Cheapest fresh, eligible price per popular country, for the home page ("from $1.99").
 * Only prices that could win "Lowest price" count, so a stale or disputed price is never shown here.
 */
export async function loadFromPrices(codes: string[], now: Date, sql: postgres.Sql = db()): Promise<Record<string, number>> {
  const rates = await loadLatestRates(sql);
  const out: Record<string, number> = {};
  for (const code of codes) {
    const offers = resolveOffers(await loadOfferInputs(code, sql), { now, rates });
    let min: number | null = null;
    for (const o of offers) {
      if (!o.rankEligible || o.usdMinor === null || o.planType === "payg" || o.introOffer) continue;
      // Tiny trial-like bundles would make every "from" price meaningless: count 1 GB and up, or unlimited.
      if (o.planType === "fixed" && (o.dataMb ?? 0) < MB_PER_GB) continue;
      if (min === null || o.usdMinor < min) min = o.usdMinor;
    }
    if (min !== null) out[code] = min;
  }
  return out;
}
