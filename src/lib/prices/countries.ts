/**
 * Countries used in Phase 1, with each source's own slug.
 * Page-site slugs were confirmed against the live sites on 31 Dec 2026
 * (HTTP 200 on the country page); re-checked by `npm run prices:links`.
 */
export type CountryRef = {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  aliases: string[];
  esimdata: string; // esimdata uses ISO-2 codes
  esimadvice: string;
  slugs: {
    esimio?: string;
    blueesim?: string;
    simoptions?: string;
    /** breezesim.com/products/esim-{breeze} (confirmed HTTP 200 for all six). */
    breeze?: string;
    /** Generic lowercase-hyphen name, used for candidate templates on other sites. */
    generic: string;
    /** Long form some sites use ("united-states-of-america"); defaults to generic. */
    longname?: string;
  };
};

export const PHASE1_COUNTRIES: CountryRef[] = [
  {
    code: "JP", name: "Japan", aliases: [], esimdata: "JP", esimadvice: "japan",
    slugs: { esimio: "japan", blueesim: "japan", simoptions: "japan", breeze: "japan", generic: "japan" },
  },
  {
    code: "TR", name: "Turkey", aliases: ["Türkiye", "Turkiye"], esimdata: "TR", esimadvice: "turkey",
    slugs: { esimio: "turkey", blueesim: "turkey", simoptions: "turkey", breeze: "turkey", generic: "turkey" },
  },
  {
    code: "SA", name: "Saudi Arabia", aliases: ["KSA"], esimdata: "SA", esimadvice: "saudi-arabia",
    slugs: { esimio: "saudi-arabia", blueesim: "saudi-arabia", simoptions: "saudi-arabia", breeze: "saudi-arabia", generic: "saudi-arabia" },
  },
  {
    code: "AE", name: "United Arab Emirates", aliases: ["UAE", "Dubai"], esimdata: "AE", esimadvice: "united-arab-emirates",
    slugs: { esimio: "united-arab-emirates", blueesim: "united-arab-emirates", simoptions: "united-arab-emirates", breeze: "united-arab-emirates", generic: "united-arab-emirates" },
  },
  {
    code: "BS", name: "Bahamas", aliases: ["The Bahamas"], esimdata: "BS", esimadvice: "bahamas",
    slugs: { esimio: "bahamas", blueesim: "bahamas", simoptions: "bahamas", breeze: "bahamas", generic: "bahamas" },
  },
  {
    code: "US", name: "United States", aliases: ["USA", "US", "America"], esimdata: "US", esimadvice: "united-states",
    slugs: { esimio: "united-states-of-america", blueesim: "united-states", simoptions: "usa", breeze: "usa", generic: "united-states", longname: "united-states-of-america" },
  },
];

export function countryByCode(code: string): CountryRef {
  const c = PHASE1_COUNTRIES.find((x) => x.code === code.toUpperCase());
  if (!c) throw new Error(`Unknown Phase 1 country ${code}`);
  return c;
}
