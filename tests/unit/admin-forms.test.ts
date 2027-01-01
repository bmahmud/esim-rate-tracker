/** Admin input rules: page reader, CSV, manual prices, sites. Prices below are made up for tests only. */
import { describe, expect, it } from "vitest";
import { isAllowedAdmin, configuredAdminEmail } from "@/lib/admin/allow";
import { csvObjects, parseCsv, toCsv } from "@/lib/admin/csv";
import { pricesCsv } from "@/lib/admin/export";
import { checkTemplate, parseCheckedAt, parseManualPrice, parseManualPriceRows, parseSite, parseSiteRows, parseSource } from "@/lib/admin/forms";
import { minorToDecimal } from "@/lib/admin/labels";
import { CustomPageConfig, normalizeAmount, parseCustomPage, readPrice } from "@/lib/prices/adapters/custom-page";

const NOW = new Date("2027-01-01T12:00:00Z");
const countries = new Set(["JP", "AE", "US"]);
const providers = new Set(["testsim"]);

describe("admin allow-list", () => {
  it("matches the one configured address exactly, ignoring case", () => {
    const owner = configuredAdminEmail("Owner@Example.test");
    expect(owner).toBe("owner@example.test");
    expect(isAllowedAdmin("OWNER@example.test", owner)).toBe(true);
    expect(isAllowedAdmin("owner@example.test.evil", owner)).toBe(false);
    expect(isAllowedAdmin("someone@example.test", owner)).toBe(false);
  });
  it("is closed when ADMIN_EMAIL is missing or malformed", () => {
    expect(configuredAdminEmail(undefined)).toBeNull();
    expect(configuredAdminEmail("not-an-email")).toBeNull();
    expect(isAllowedAdmin("owner@example.test", null)).toBe(false);
  });
});

describe("custom page reader: amounts", () => {
  it.each([
    ["12.99", "12.99"], ["12,99", "12.99"], ["1,299.00", "1299.00"], ["1.299,00", "1299.00"], ["1 299", "1299"], ["27", "27"], ["1,299", "1299"], ["1.299.000", "1299000"],
  ])("normalizes %s", (a, b) => expect(normalizeAmount(a)).toBe(b));
  it.each(["1,2,3", "12.999", "1.2.3,45", "1.299"])("refuses unclear %s", (a) => expect(normalizeAmount(a)).toBeNull());

  it("reads a single price and checks the currency", () => {
    expect(readPrice("US$ 8.50", "USD")).toMatchObject({ ok: true, amountMinor: 850 });
    expect(readPrice("€6,45", "EUR")).toMatchObject({ ok: true, amountMinor: 645 });
    expect(readPrice("€6.45", "USD")).toMatchObject({ ok: false });
    expect(readPrice("8.50 GBP", "USD")).toMatchObject({ ok: false });
    expect(readPrice("$8.50", "EUR")).toMatchObject({ ok: false });
    expect(readPrice("From $4 to $9", "USD")).toMatchObject({ ok: false });
    expect(readPrice("$0.00", "USD")).toMatchObject({ ok: false });
  });
});

describe("custom page reader: pages", () => {
  const ctx = (config: unknown) => ({ providerSlug: "testsim", countryCode: "JP", fetchedAt: "2027-01-01T10:00:00.000Z", config: CustomPageConfig.parse(config) });

  it("reads plans with CSS selectors and ignores struck-through prices", () => {
    const html = `<main>
      <div class="plan"><h3>Japan 5 GB</h3><span class="days">30 days</span><p class="price"><del>$12.00</del> $9.50</p></div>
      <div class="plan"><h3>Japan Unlimited</h3><span class="days">7 days</span><p class="price"><span class="compare-at">$30</span>$19.00</p></div>
      <div class="plan"><h3>Japan mystery</h3><span class="days">soon</span><p class="price">$3.00</p></div>
    </main>`;
    const r = parseCustomPage(html, "https://shop.example/esim/japan", ctx({ mode: "css", currency: "USD", item: ".plan", price: ".price", name: "h3", validity: ".days" }));
    expect(r.plans.map((p) => [p.name, p.amountMinor, p.planType, p.dataMb, p.validityDays])).toEqual([
      ["Japan 5 GB", 950, "fixed", 5120, 30],
      ["Japan Unlimited", 1900, "unlimited", null, 7],
    ]);
    expect(r.plans[0]).toMatchObject({ source: "page:custom", currency: "USD", checkedAt: "2027-01-01T10:00:00.000Z", buyUrl: "https://shop.example/esim/japan" });
    expect(r.problems.some((p) => /skipped "Japan mystery"/.test(p.message))).toBe(true);
  });

  it("reads JSON-LD offers only when the price is also shown on the page", () => {
    const ld = {
      "@context": "https://schema.org", "@type": "Product", name: "Japan eSIM",
      offers: [
        { "@type": "Offer", name: "Japan 3 GB 15 days", price: "7.00", priceCurrency: "USD" },
        { "@type": "Offer", name: "Japan 10 GB 30 days", price: "15.00", priceCurrency: "USD" },
        { "@type": "Offer", name: "Japan 1 GB 7 days", price: "2.00", priceCurrency: "EUR" },
        { "@type": "AggregateOffer", lowPrice: "1.00", priceCurrency: "USD" },
      ],
    };
    const html = `<script type="application/ld+json">${JSON.stringify(ld)}</script><p>3 GB for $7.00</p><p>10 GB <s>$15.00</s></p>`;
    const r = parseCustomPage(html, "https://shop.example/esim/japan", ctx({ mode: "jsonld", currency: "USD" }));
    expect(r.plans.map((p) => [p.name, p.amountMinor, p.dataMb, p.validityDays])).toEqual([["Japan 3 GB 15 days", 700, 3072, 15]]);
    expect(r.problems.map((p) => p.message).join("\n")).toMatch(/15\.00 USD is in the page data but not shown/);
    expect(r.problems.map((p) => p.message).join("\n")).toMatch(/currency EUR, expected USD/);
  });

  it("drops a plan listed twice at different prices", () => {
    const html = `<div class="p"><b>5 GB 30 days</b><i>$9.00</i></div><div class="p"><b>5 GB 30 days</b><i>$8.00</i></div>`;
    const r = parseCustomPage(html, "https://shop.example/x", ctx({ mode: "css", currency: "USD", item: ".p", price: "i", name: "b" }));
    expect(r.plans).toHaveLength(0);
  });

  it("refuses CSS settings without the needed selectors", () => {
    expect(CustomPageConfig.safeParse({ mode: "css", currency: "USD" }).success).toBe(false);
    expect(CustomPageConfig.safeParse({ mode: "css", currency: "USD", item: "div[", price: ".p", name: "b" }).success).toBe(false);
    expect(CustomPageConfig.safeParse({ mode: "jsonld", currency: "XYZ" }).success).toBe(false);
  });
});

describe("CSV", () => {
  it("round-trips quotes, commas, new lines and formula-looking cells", () => {
    const rows = [["a", "b,c", 'say "hi"', "line1\nline2", "=1+1", "-5"]];
    const text = toCsv(rows);
    expect(text).toContain("'=1+1");
    expect(parseCsv(text)).toEqual(rows);
  });
  it("maps rows to the header and skips blank lines", () => {
    expect(csvObjects("\uFEFFProvider,Country\r\ntestsim,JP\r\n\r\n").rows).toEqual([{ provider: "testsim", country: "JP" }]);
  });
  it("refuses an unclosed quote", () => expect(() => parseCsv('a,"b\n')).toThrow(/unclosed/));
});

describe("manual prices", () => {
  const base = {
    provider: "testsim", country: "JP", data: "5 GB", days: "30", price: "8.50", currency: "USD",
    source_url: "https://shop.example/esim/japan", checked_at: "2027-01-01T09:30",
  };
  const opts = { knownCountries: countries, knownProviders: providers, now: NOW };

  it("builds a manual plan from exactly what was typed", () => {
    const r = parseManualPrice({ ...base, tz_offset_min: "60", five_g: "yes" }, opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({
      providerSlug: "testsim", source: "manual", amountMinor: 850, currency: "USD", planType: "fixed", dataMb: 5120, validityDays: 30,
      checkedAt: "2027-01-01T08:30:00.000Z", fiveG: true, hotspot: null, priceText: "Entered by owner: 8.50 USD", scope: "country",
    });
    expect(r.value.sourcePlanId).toBe("manual|testsim|fixed|5120|30|country|JP");
  });

  it("refuses zero prices, future times, unknown providers and unreadable data", () => {
    const r = parseManualPrice({ ...base, provider: "nobody", price: "0", checked_at: "2027-02-01", data: "lots" }, opts);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const all = r.errors.join(" | ");
    expect(all).toMatch(/no site called "nobody"/);
    expect(all).toMatch(/more than zero/);
    expect(all).toMatch(/future/);
    expect(all).toMatch(/can't read "lots"/);
  });

  it("refuses more precision than the currency has", () => {
    const r = parseManualPrice({ ...base, price: "8.505" }, opts);
    expect(r.ok).toBe(false);
  });

  it("reads check times conservatively", () => {
    expect(parseCheckedAt("2027-01-01")?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(parseCheckedAt("2027-01-01T14:30", -300)?.toISOString()).toBe("2027-01-01T19:30:00.000Z");
    expect(parseCheckedAt("2027-01-01T14:30:00+04:00")?.toISOString()).toBe("2027-01-01T10:30:00.000Z");
    expect(parseCheckedAt("yesterday")).toBeNull();
  });

  it("imports only manual rows and refuses duplicate plans", () => {
    const header = Object.keys(base).concat("source");
    const { results } = parseManualPriceRows(
      [
        { ...base, source: "manual" },
        { ...base, source: "esimdata", days: "7" },
        { ...base, days: "15" },
        { ...base, days: "15", price: "7.00" },
      ],
      header,
      opts,
    );
    expect(results.map((r) => r.ok)).toEqual([true, false, false, false]);
    expect(results[1].ok === false && results[1].errors[0]).toMatch(/only manual prices/);
    expect(results[2].ok === false && results[2].errors[0]).toMatch(/more than one row/);
  });

  it("reports a missing required column", () => {
    expect(parseManualPriceRows([], ["provider", "country"], opts).missing).toContain("source_url");
  });

  it("exports in the columns it imports", () => {
    const csv = pricesCsv(
      [{
        planId: 1, provider: "testsim", providerName: "TestSim", country: "JP", name: "Japan 5 GB", planType: "fixed", dataText: "5 GB", days: 30,
        scope: "country", countriesCovered: null, coverageLabel: null, amountMinor: 850, currency: "USD", priceText: "Entered by owner: 8.50 USD",
        sourceUrl: "https://shop.example/esim/japan", checkedAt: "2027-01-01T08:30:00.000Z", fiveG: true, hotspot: null, buyUrl: null,
        coupon: null, introOffer: null, sourceKind: "manual", enabled: true,
      }],
      { audit: false },
    );
    const { header, rows } = csvObjects(csv);
    const back = parseManualPriceRows(rows, header, opts).results[0];
    expect(back.ok && back.value).toMatchObject({ amountMinor: 850, checkedAt: "2027-01-01T08:30:00.000Z", fiveG: true });
  });

  it("formats minor units without floats", () => {
    expect(minorToDecimal(850, "USD")).toBe("8.50");
    expect(minorToDecimal(5, "USD")).toBe("0.05");
    expect(minorToDecimal(500, "JPY")).toBe("500");
  });
});

describe("sites", () => {
  const site = { slug: "testsim", name: "TestSim", site_url: "https://www.testsim.example/" };

  it("accepts a site and normalizes countries served", () => {
    const r = parseSite({ ...site, countries_served: "ae, jp" }, countries);
    expect(r.ok && r.value.countries_served).toEqual(["AE", "JP"]);
  });

  it("refuses internal URLs, bad slugs, unknown countries and bad templates", () => {
    expect(parseSite({ ...site, site_url: "http://10.0.0.5/" }, countries).ok).toBe(false);
    expect(parseSite({ ...site, slug: "Test Sim" }, countries).ok).toBe(false);
    expect(parseSite({ ...site, countries_served: "XX" }, countries).ok).toBe(false);
    expect(checkTemplate("https://www.testsim.example/esim/{slug}")).toBeNull();
    expect(checkTemplate("https://www.testsim.example/esim/{country}")).toMatch(/unknown placeholder/);
    expect(checkTemplate("https://www.testsim.example/esim/japan")).toMatch(/needs a placeholder/);
    expect(checkTemplate("http://localhost/{slug}")).not.toBeNull();
  });

  it("reads the price source choice", () => {
    expect(parseSource({ source_kind: "esimdata", source_ref: "TestSim" })).toEqual({ ok: true, value: { kind: "esimdata", ref: "testsim", config: {} } });
    expect(parseSource({ source_kind: "esimdata", source_ref: "" }).ok).toBe(false);
    expect(parseSource({ source_kind: "page", page_mode: "css", page_currency: "usd", page_item: ".p", page_price: ".x", page_name: "b" })).toMatchObject({
      ok: true, value: { kind: "page", ref: "custom", config: { mode: "css", currency: "USD", item: ".p" } },
    });
    expect(parseSource({ source_kind: "none" })).toEqual({ ok: true, value: { kind: "none" } });
  });

  it("parses site rows with sources", () => {
    const { results } = parseSiteRows(
      [{ ...site, sources: "esimdata:testsim; manual:owner", status: "active" }, { ...site, name: "Dup" }],
      ["slug", "name", "site_url", "sources", "status"],
      countries,
    );
    expect(results.every((r) => !r.ok)).toBe(true); // same slug twice
    const one = parseSiteRows([{ ...site, sources: "esimdata:testsim; manual:owner", status: "active" }], ["slug", "name", "site_url", "sources", "status"], countries).results[0];
    expect(one.ok && one.value.sources).toEqual([
      { kind: "esimdata", ref: "testsim", config: {} },
      { kind: "manual", ref: "owner", config: {} },
    ]);
  });
});
