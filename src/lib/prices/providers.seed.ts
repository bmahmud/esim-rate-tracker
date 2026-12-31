/**
 * The 21 providers from SPEC.md. No prices live here.
 *
 * `countryUrlTemplate` uses {slug} (generic country slug) or a provider-specific
 * placeholder. Templates marked `templateVerified: false` are candidates until
 * `npm run prices:links` confirms they land on the right country page.

 * Templates below were taken from real provider URLs that esimdata returned
 * (GET /plans/{id} → url) for other countries, then re-checked per country.
 * For esimdata providers we prefer the provider deep link esimdata returns in
 * GET /api/v1/plans/{id} (`url`), which goes straight to the provider.
 */

export type PriceSourceKind =
  | { kind: "esimdata"; slug: string; esimadviceSlug?: string; esimadviceRole?: "cross-check" | "fallback" }
  | { kind: "esimadvice"; slug: string }
  | { kind: "page"; adapter: "esimio" | "blueesim" | "simoptions" | "esimdubai" | "breeze"; esimadviceSlug?: string }
  | { kind: "investigate"; note: string }
  | { kind: "link-only"; note: string };

export type ProviderSeed = {
  slug: string;
  name: string;
  site: string;
  source: PriceSourceKind;
  countryUrlTemplate: string | null;
  templateVerified: boolean;
  /** Only for UAE-only sellers etc. */
  countriesServed?: string[];
  isComparisonSite?: boolean;
  /**
   * Owner decision to publish this source's prices although they could not be compared
   * with the live site. Freshness rules still apply (72 h–7 d: "May have changed", not
   * eligible for Lowest price; > 7 d: hidden). Show these prices as "not checked on the live site".
   */
  publishWithoutLiveCheck?: { decidedOn: string; reason: string };
};

export const PROVIDERS: ProviderSeed[] = [
  { slug: "airalo", name: "Airalo", site: "https://www.airalo.com/",
    source: { kind: "esimdata", slug: "airalo", esimadviceSlug: "airalo", esimadviceRole: "cross-check" },
    countryUrlTemplate: "https://www.airalo.com/{slug}-esim", templateVerified: false },
  { slug: "mobimatter", name: "MobiMatter", site: "https://mobimatter.com/",
    source: { kind: "esimdata", slug: "mobimatter", esimadviceSlug: "mobimatter", esimadviceRole: "cross-check" },
    countryUrlTemplate: "https://mobimatter.com/esim-{slug}", templateVerified: false },
  { slug: "nomad", name: "Nomad", site: "https://www.getnomad.app/",
    source: { kind: "esimdata", slug: "nomad", esimadviceSlug: "nomad", esimadviceRole: "cross-check" },
    countryUrlTemplate: "https://www.nomadesim.com/{slug}-eSIM", templateVerified: false },
  { slug: "gigsky", name: "GigSky", site: "https://www.gigsky.com/",
    source: { kind: "esimdata", slug: "gigsky", esimadviceSlug: "gigsky", esimadviceRole: "cross-check" },
    countryUrlTemplate: "https://www.gigsky.com/country/esim-in-{slug}", templateVerified: false },
  { slug: "ubigi", name: "Ubigi", site: "https://cellulardata.ubigi.com/esim-all-destinations/",
    source: { kind: "esimdata", slug: "ubigi", esimadviceSlug: "ubigi", esimadviceRole: "cross-check" },
    countryUrlTemplate: null, templateVerified: false },
  // esimdata lists Breeze in AUD; a US visitor sees USD on breezesim.com, so we read Breeze's own page.
  { slug: "breeze", name: "Breeze", site: "https://breezesim.com/",
    source: { kind: "page", adapter: "breeze", esimadviceSlug: "breeze" },
    countryUrlTemplate: "https://breezesim.com/products/esim-{breeze}", templateVerified: true },
  // eSIMAdvice copies of these two were 49–168 days old: esimdata only.
  { slug: "roamless", name: "Roamless", site: "https://roamless.com/",
    source: { kind: "esimdata", slug: "roamless" }, countryUrlTemplate: "https://roamless.com/esim/{longname}-esim", templateVerified: false },
  { slug: "redteago", name: "RedteaGO", site: "https://esim.redteago.com/",
    source: { kind: "esimdata", slug: "redteago" }, countryUrlTemplate: null, templateVerified: false },
  // Owner decision 31 Dec 2026: link only. robots.txt disallows /products/, so prices can't be live-checked.
  { slug: "keepgo", name: "Keepgo", site: "https://www.keepgo.com/",
    source: { kind: "link-only", note: "robots.txt disallows its product pages, so prices can't be checked. Link only." },
    countryUrlTemplate: null, templateVerified: false },
  { slug: "airhub", name: "Airhub", site: "https://www.airhubapp.com/",
    source: { kind: "esimdata", slug: "airhub" }, countryUrlTemplate: "https://www.airhubapp.com/esim/{slug}", templateVerified: false },
  { slug: "jetpac", name: "Jetpac", site: "https://www.jetpacglobal.com/",
    source: { kind: "esimdata", slug: "jetpac" }, countryUrlTemplate: "https://www.jetpacglobal.com/product-details/{longname}-esim", templateVerified: false },

  // Owner decision 31 Dec 2026: link only. Its robots.txt can't be read by our client, so we fetch nothing.
  { slug: "saily", name: "Saily", site: "https://saily.com/",
    source: { kind: "link-only", note: "robots.txt unreadable for our client, so prices can't be checked. Link only." },
    countryUrlTemplate: "https://saily.com/esim-{slug}/", templateVerified: false },
  { slug: "nadanada", name: "nadanada", site: "https://nadanada.me/",
    source: { kind: "esimadvice", slug: "nadanada" }, countryUrlTemplate: null, templateVerified: false,
    publishWithoutLiveCheck: {
      decidedOn: "2026-12-31",
      reason: "Owner decision: often the cheapest; no country page exists to check against. eSIMAdvice prices shown as not live-checked.",
    } },

  { slug: "esimio", name: "esim.io", site: "https://esim.io/",
    source: { kind: "page", adapter: "esimio" },
    countryUrlTemplate: "https://esim.io/destinations/esim-{esimio}", templateVerified: true },
  { slug: "blueesim", name: "Blue eSIM", site: "https://blue-esim.com/en",
    source: { kind: "page", adapter: "blueesim" },
    countryUrlTemplate: "https://blue-esim.com/en/{blueesim}", templateVerified: true },
  { slug: "simoptions", name: "SimOptions", site: "https://www.simoptions.com/esim-europe/",
    // The page adapter exists (adapters/pages/simoptions.ts) but automated reads get a Cloudflare challenge.
    source: { kind: "link-only", note: "Automated reads get a bot-protection challenge; not bypassed." },
    countryUrlTemplate: "https://www.simoptions.com/esim-{simoptions}/", templateVerified: false },
  { slug: "esimdubai", name: "eSIM Dubai", site: "https://esimdubai.net/product/esim-uae-fixed-data/",
    source: { kind: "page", adapter: "esimdubai" }, countriesServed: ["AE"],
    countryUrlTemplate: "https://esimdubai.net/product/esim-uae-fixed-data/", templateVerified: true },

  { slug: "yfinet", name: "YFi Net", site: "https://yfinet.app/",
    source: { kind: "investigate", note: "/store renders plans with JavaScript from the site's own backend; no public data endpoint." },
    countryUrlTemplate: null, templateVerified: false },
  { slug: "monty", name: "Monty eSIM", site: "https://www.montyesim.com/shop-plans",
    // Prices exist only after the page's JavaScript runs. A browser-based adapter is possible
    // later (scheduled Playwright job); until then, link only.
    source: { kind: "link-only", note: "Prices are drawn in the browser only; no server-side data. Link only for now." },
    countryUrlTemplate: "https://www.montyesim.com/esim/{slug}", templateVerified: false },

  { slug: "tripcom", name: "Trip.com", site: "https://us.trip.com/sale/w/10229/esim.html?locale=en-US&curr=USD",
    source: { kind: "link-only", note: "No prices on the page." }, countryUrlTemplate: null, templateVerified: false },
  { slug: "esimdb", name: "eSIMDB", site: "https://esimdb.com/", isComparisonSite: true,
    source: { kind: "link-only", note: "Comparison site, not a seller. Offer 'Also check eSIMDB'." },
    countryUrlTemplate: null, templateVerified: false },
];

export function providerBySlug(slug: string): ProviderSeed {
  const p = PROVIDERS.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown provider ${slug}`);
  return p;
}
