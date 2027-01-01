import { describe, expect, it } from "vitest";
import { buyLink, countryPageUrl, fillCountryTemplate } from "@/lib/site/buy-link";
import { activeFilterCount, choicesQuery, parseChoices } from "@/lib/site/choices";
import { searchCountries, type CountryOption } from "@/lib/site/country-search";
import { flagEmoji, money, perGb, priceDisplay } from "@/lib/site/format";

describe("money and price display", () => {
  it("formats minor units with the currency, never through floats", () => {
    expect(money(549, "USD")).toBe("$5.49");
    expect(money(645, "EUR")).toBe("€6.45");
    expect(money(3500, "AED")).toBe("AED 35.00");
    expect(money(500, "JPY")).toBe("JPY 500");
    expect(money(123456, "USD")).toBe("$1,234.56");
    expect(money(5, "USD")).toBe("$0.05");
  });

  it("shows USD as is, converted prices as 'about' with the original, unconverted prices in their currency", () => {
    expect(priceDisplay({ amountMinor: 549, currency: "USD", usdMinor: 549 })).toEqual({ main: "$5.49", original: null, label: "$5.49" });
    expect(priceDisplay({ amountMinor: 249, currency: "EUR", usdMinor: 290 })).toEqual({
      main: "about $2.90",
      original: "€2.49",
      label: "about $2.90 (€2.49)",
    });
    expect(priceDisplay({ amountMinor: 3500, currency: "AED", usdMinor: null }).main).toBe("AED 35.00");
  });

  it("price per GB, flags", () => {
    expect(perGb(110)).toBe("$1.10/GB");
    expect(perGb(null)).toBeNull();
    expect(flagEmoji("JP")).toBe("🇯🇵");
    expect(flagEmoji("x")).toBe("");
  });
});

describe("choices in the URL", () => {
  it("parses valid choices and drops anything else", () => {
    const c = parseChoices({ data: "5", days: "10", exact: "1", "5g": "1", provider: ["nomad", "airalo", "airalo", "Bad Slug"], sort: "validity", compare: "3,1,x,2,9" });
    expect(c).toMatchObject({ data: "5", days: 10, exact: true, fiveG: true, single: false, providers: ["airalo", "nomad"], sort: "validity", compare: [3, 1, 2] });
    expect(parseChoices({ data: "7", days: "3", sort: "cheap" })).toMatchObject({ data: null, days: null, sort: "price" });
  });

  it("round-trips through a query string with only non-default values", () => {
    const c = parseChoices({ data: "unlimited", days: "30", single: "1" });
    expect(choicesQuery(c)).toBe("?data=unlimited&days=30&single=1");
    expect(choicesQuery(c, { data: "1", days: 1 })).toBe("?data=1&days=1&single=1");
    expect(choicesQuery(parseChoices({}))).toBe("");
    const q = Object.fromEntries(new URLSearchParams(choicesQuery(c).slice(1)));
    expect(parseChoices(q)).toEqual(c);
  });

  it("counts active filters", () => {
    expect(activeFilterCount(parseChoices({ exact: "1", hotspot: "1", provider: ["a", "b"] }))).toBe(3);
  });
});

describe("buy links", () => {
  const jp = { code: "JP", slug: "japan", sourceSlugs: { esimio: "japan-esim", longname: "japan" } };
  const provider = { siteUrl: "https://example-provider.test/", countryUrlTemplate: "https://example-provider.test/{slug}-esim", templateVerified: true, countriesServed: null };

  it("fills templates and refuses when a per-site slug is missing", () => {
    expect(fillCountryTemplate("https://x.test/{slug}", jp)).toBe("https://x.test/japan");
    expect(fillCountryTemplate("https://x.test/{esimio}", jp)).toBe("https://x.test/japan-esim");
    expect(fillCountryTemplate("https://x.test/{breeze}", jp)).toBeNull();
  });

  it("uses only confirmed templates, and only where the provider sells", () => {
    expect(countryPageUrl({ ...provider, templateVerified: false }, jp)).toBeNull();
    expect(countryPageUrl({ ...provider, countriesServed: ["AE"] }, jp)).toBeNull();
    expect(countryPageUrl(provider, jp)).toBe("https://example-provider.test/japan-esim");
  });

  it("prefers a direct plan link, then the country page, then esimdata (disclosed), then the homepage", () => {
    const esimdataOffer = { sourceKind: "esimdata", sourceUrl: "https://esimdata.app/api/v1/plans", buyUrl: "https://esimdata.app/go/x", buyUrlViaThirdParty: true };
    expect(buyLink({ sourceKind: "page", sourceUrl: "https://example-provider.test/p/japan", buyUrl: null, buyUrlViaThirdParty: false }, provider, jp)).toEqual({ url: "https://example-provider.test/p/japan", kind: "plan" });
    expect(buyLink(esimdataOffer, provider, jp)).toEqual({ url: "https://example-provider.test/japan-esim", kind: "country" });
    expect(buyLink(esimdataOffer, { ...provider, templateVerified: false }, jp)).toEqual({ url: "https://esimdata.app/go/x", kind: "via_esimdata" });
    expect(buyLink(null, { ...provider, templateVerified: false }, jp)).toEqual({ url: "https://example-provider.test/", kind: "home" });
    expect(buyLink({ ...esimdataOffer, buyUrl: "javascript:alert(1)" }, { ...provider, templateVerified: false }, jp).kind).toBe("home");
  });
});

describe("country search", () => {
  const all: CountryOption[] = [
    { code: "AE", name: "United Arab Emirates", slug: "united-arab-emirates", aliases: ["UAE", "Dubai"], popular: true },
    { code: "GB", name: "United Kingdom", slug: "united-kingdom", aliases: ["UK", "England"], popular: true },
    { code: "US", name: "United States", slug: "united-states", aliases: ["USA", "US"], popular: true },
    { code: "TR", name: "Türkiye", slug: "turkey", aliases: ["Turkey", "Turkiye"], popular: true },
    { code: "AU", name: "Australia", slug: "australia", aliases: [], popular: true },
    { code: "TM", name: "Turkmenistan", slug: "turkmenistan", aliases: [], popular: false },
  ];
  const names = (q: string) => searchCountries(all, q).map((c) => c.code);

  it("matches aliases and ignores accents and case", () => {
    expect(names("uae")[0]).toBe("AE");
    expect(names("UK")[0]).toBe("GB");
    expect(names("usa")[0]).toBe("US");
    expect(names("us")[0]).toBe("US");
    expect(names("turkiye")[0]).toBe("TR");
    expect(names("Türk")).toEqual(["TR", "TM"]);
    expect(names("dubai")).toEqual(["AE"]);
    expect(names("kingdom")).toEqual(["GB"]);
    expect(names("zz")).toEqual([]);
  });

  it("shows popular countries for an empty query", () => {
    expect(names("").length).toBe(5);
  });
});
