import { COUNTRY_ROWS } from "./countries.data";
import { PHASE1_COUNTRIES, type CountryRef } from "./countries";

/**
 * Country rows for the database: every country from the live source lists, plus
 * search aliases, per-site slugs confirmed in Phase 1, and the popular ranking used
 * by the daily refresh. No prices.
 */

/**
 * The 40 destinations refreshed every day (1 = most popular). An editorial list of common
 * travel destinations, not derived from price data; editable in the database (countries.popular_rank).
 */
export const POPULAR: string[] = [
  "JP", "US", "TR", "TH", "GB", "FR", "IT", "ES", "DE", "AE",
  "KR", "MX", "CN", "SA", "PT", "GR", "NL", "CH", "CA", "AU",
  "SG", "VN", "ID", "MY", "IN", "EG", "MA", "HK", "TW", "PH",
  "BR", "AT", "IE", "IS", "NZ", "CZ", "HR", "QA", "IL", "BS",
];

/** Names people type that differ from the listed name (SPEC: UAE, UK, USA, Türkiye/Turkey). */
const ALIASES: Record<string, string[]> = {
  AE: ["UAE", "Emirates", "Dubai", "Abu Dhabi"],
  GB: ["UK", "Great Britain", "Britain", "England", "Scotland", "Wales"],
  US: ["USA", "US", "America", "United States of America"],
  TR: ["Turkey", "Turkiye"],
  SA: ["KSA"],
  BS: ["The Bahamas"],
  KR: ["Korea", "Republic of Korea"],
  CZ: ["Czech Republic"],
  NL: ["Holland"],
  CI: ["Ivory Coast"],
  MO: ["Macau"],
  VN: ["Viet Nam"],
};

export type CountrySeed = {
  code: string;
  name: string;
  slug: string;
  aliases: string[];
  esimadviceSlug: string | null;
  sourceSlugs: Record<string, string>;
  popularRank: number | null;
};

export function countrySeeds(): CountrySeed[] {
  const phase1 = new Map(PHASE1_COUNTRIES.map((c) => [c.code, c]));
  for (const code of POPULAR) {
    if (!COUNTRY_ROWS.some((r) => r.code === code)) throw new Error(`popular country ${code} is not in the country list`);
  }
  return COUNTRY_ROWS.map((r) => {
    const p1 = phase1.get(r.code);
    const sourceSlugs: Record<string, string> = {};
    if (p1) {
      for (const [k, v] of Object.entries(p1.slugs)) if (v && k !== "generic") sourceSlugs[k] = v;
    }
    const rank = POPULAR.indexOf(r.code);
    return {
      code: r.code,
      name: r.name,
      // Phase 1 countries keep the generic slug their buy-link templates were confirmed with (e.g. "turkey").
      slug: p1?.slugs.generic ?? r.slug,
      aliases: [...new Set([...(ALIASES[r.code] ?? []), ...(p1?.aliases ?? [])])],
      esimadviceSlug: r.esimadvice,
      sourceSlugs,
      popularRank: rank >= 0 ? rank + 1 : null,
    };
  });
}

/** Rebuild the adapters' CountryRef from a database country row. */
export function countryRefFromRow(row: {
  code: string;
  name: string;
  slug: string;
  aliases: string[];
  esimadvice_slug: string | null;
  source_slugs: Record<string, string>;
}): CountryRef {
  const s = row.source_slugs ?? {};
  return {
    code: row.code,
    name: row.name,
    aliases: row.aliases,
    esimdata: row.code,
    esimadvice: row.esimadvice_slug ?? "",
    slugs: {
      esimio: s.esimio,
      blueesim: s.blueesim,
      simoptions: s.simoptions,
      breeze: s.breeze,
      generic: row.slug,
      longname: s.longname,
    },
  };
}
