/**
 * Which link the "Buy on {provider}" button opens (SPEC "Buy links"). As deep as we can confirm:
 * 1. the provider's own page for this plan (page adapters read prices from it),
 * 2. the provider's country page, from a template confirmed to land on the right country,
 * 3. esimdata's buy link, which redirects through esimdata and may earn them commission: disclosed,
 * 4. the provider's homepage.
 */

export type BuyLinkKind = "plan" | "country" | "via_esimdata" | "home";

export type BuyLink = { url: string; kind: BuyLinkKind };

export type ProviderLinkInfo = {
  siteUrl: string;
  countryUrlTemplate: string | null;
  templateVerified: boolean;
  /** null = sells everywhere it has plans. */
  countriesServed: string[] | null;
};

export type CountryLinkInfo = {
  code: string;
  slug: string;
  sourceSlugs: Record<string, string>;
};

export type OfferLinkInfo = {
  sourceKind: string;
  sourceUrl: string;
  buyUrl: string | null;
  buyUrlViaThirdParty: boolean;
};

const isHttp = (u: string | null | undefined): u is string => !!u && /^https?:\/\//i.test(u);

/** Fill a country URL template. Returns null when it needs a per-site slug this country lacks. */
export function fillCountryTemplate(template: string, c: CountryLinkInfo): string | null {
  let missing = false;
  const url = template.replace(/\{([a-z]+)\}/g, (_, key: string) => {
    if (key === "slug") return encodeURIComponent(c.slug);
    if (key === "longname") return encodeURIComponent(c.sourceSlugs.longname ?? c.slug);
    const v = c.sourceSlugs[key];
    if (!v) missing = true;
    return encodeURIComponent(v ?? "");
  });
  return missing ? null : url;
}

/** The provider's country page, only from a confirmed template and where the provider sells. */
export function countryPageUrl(p: ProviderLinkInfo, c: CountryLinkInfo): string | null {
  if (!p.countryUrlTemplate || !p.templateVerified) return null;
  if (p.countriesServed && !p.countriesServed.includes(c.code)) return null;
  const url = fillCountryTemplate(p.countryUrlTemplate, c);
  return isHttp(url) ? url : null;
}

export function buyLink(o: OfferLinkInfo | null, p: ProviderLinkInfo, c: CountryLinkInfo): BuyLink {
  if (o && o.buyUrl && !o.buyUrlViaThirdParty && isHttp(o.buyUrl)) return { url: o.buyUrl, kind: "plan" };
  // Page adapters read the price from the provider's own page: that page is the deepest direct link.
  if (o && o.sourceKind === "page" && isHttp(o.sourceUrl)) return { url: o.sourceUrl, kind: "plan" };
  const country = countryPageUrl(p, c);
  if (country) return { url: country, kind: "country" };
  if (o && o.buyUrl && o.buyUrlViaThirdParty && isHttp(o.buyUrl)) return { url: o.buyUrl, kind: "via_esimdata" };
  return { url: p.siteUrl, kind: "home" };
}
