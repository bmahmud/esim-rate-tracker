import { describe, expect, it } from "vitest";
import type { RateTable } from "@/lib/prices/fx";
import { coverageText, dataLabel, fitOf, matchOffers, priceGrid, unlimitedLimitsText } from "@/lib/prices/match";
import { resolveOffers, type Offer, type OfferInput } from "@/lib/prices/offers";

const NOW = new Date("2026-12-31T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
const RATES: RateTable = { date: "2026-12-31", source: "ECB", rates: { EUR: "1", USD: "1.0585", AUD: "1.6330" } };

let nextId = 1;
/** A test plan listing. Prices here are made up for tests only; they never reach production data. */
function input(o: Partial<OfferInput> & { providerSlug: string }): OfferInput {
  const id = nextId++;
  const planType = o.planType ?? "fixed";
  const dataMb = o.dataMb === undefined ? (planType === "unlimited" ? null : 5120) : o.dataMb;
  const validityDays = o.validityDays ?? 30;
  const scope = o.scope ?? "country";
  return {
    planId: id,
    providerName: o.providerSlug[0].toUpperCase() + o.providerSlug.slice(1),
    sourceId: 100,
    sourceKind: "esimdata",
    sourceRole: "primary",
    liveChecked: true,
    shapeKey: o.shapeKey ?? [o.providerSlug, planType, dataMb ?? "-", validityDays, scope, o.countriesCovered ?? "JP"].join("|"),
    name: "test plan",
    planType,
    dataMb,
    dailyCapMb: null,
    throttleText: null,
    validityDays,
    scope,
    coverageLabel: null,
    countriesCovered: null,
    fiveG: null,
    hotspot: null,
    networks: null,
    introOffer: null,
    buyUrl: null,
    buyUrlViaThirdParty: false,
    amountMinor: 1000,
    currency: "USD",
    priceText: "$10.00",
    sourceUrl: "https://example.test/plans",
    coupon: null,
    checkedAt: hoursAgo(5),
    ...o,
  };
}
const resolve = (xs: OfferInput[]) => resolveOffers(xs, { now: NOW, rates: RATES });
const slugs = (xs: { providerSlug: string }[]) => xs.map((x) => x.providerSlug);

describe("fitOf: at least the data and at least the days", () => {
  const [p5gb30d] = resolve([input({ providerSlug: "a", dataMb: 5120, validityDays: 30 })]);
  it("a 5 GB / 30-day plan covers a 5 GB, 5-day trip", () => {
    expect(fitOf(p5gb30d, "5", 5)).toBe("covers");
    expect(fitOf(p5gb30d, "1", 30)).toBe("covers");
  });
  it("is an exact match only when size and days are both equal", () => {
    expect(fitOf(p5gb30d, "5", 30)).toBe("exact");
    expect(fitOf(p5gb30d, "5", null)).toBe("exact");
  });
  it("does not fit with less data or fewer days", () => {
    expect(fitOf(p5gb30d, "10", 5)).toBeNull();
    const [short] = resolve([input({ providerSlug: "a", dataMb: 10240, validityDays: 7 })]);
    expect(fitOf(short, "5", 10)).toBeNull();
  });
  it("1 GB means 1024 MB: a 1000 MB plan is not a 1 GB plan", () => {
    const [mb1000] = resolve([input({ providerSlug: "a", dataMb: 1000, validityDays: 7 })]);
    expect(fitOf(mb1000, "1", 5)).toBeNull();
  });
});

describe("unlimited plans", () => {
  const offers = resolve([
    input({ providerSlug: "unl", planType: "unlimited", dataMb: null, validityDays: 10, amountMinor: 2000 }),
    input({ providerSlug: "big", dataMb: 51200, validityDays: 30, amountMinor: 1500 }),
  ]);
  it("an unlimited search returns only unlimited plans", () => {
    const r = matchOffers(offers, { data: "unlimited", days: 5 });
    expect(slugs(r.results)).toEqual(["unl"]);
    expect(r.results[0].match).toBe("covers");
  });
  it("data searches never include unlimited plans", () => {
    expect(slugs(matchOffers(offers, { data: "10", days: 5 }).results)).toEqual(["big"]);
  });
  it("has no price per GB", () => {
    expect(matchOffers(offers, { data: "unlimited", days: 10 }).results[0].usdPerGbMinor).toBeNull();
  });
  it("shows the daily cap and speed after it, or says limits are not stated", () => {
    expect(unlimitedLimitsText({ planType: "unlimited", dailyCapMb: null, throttleText: null })).toBe("Limits not stated");
    expect(unlimitedLimitsText({ planType: "unlimited", dailyCapMb: 2048, throttleText: "1 Mbps" })).toBe("2 GB per day at high speed, then 1 Mbps");
    expect(unlimitedLimitsText({ planType: "fixed", dailyCapMb: null, throttleText: null })).toBeNull();
  });
});

describe("daily plans", () => {
  const [daily] = resolve([input({ providerSlug: "d", planType: "daily", dataMb: 1024, validityDays: 5 })]);
  it("are labelled per day and never as a total", () => {
    expect(dataLabel(daily)).toBe("1 GB per day");
  });
  it("cover a search when the per-day allowance over the trip reaches it, never as exact", () => {
    expect(fitOf(daily, "1", 1)).toBe("covers");
    expect(fitOf(daily, "5", 5)).toBe("covers");
    expect(fitOf(daily, "5", 1)).toBeNull(); // 1 GB for a 1-day trip is not 5 GB
    expect(fitOf(daily, "10", 5)).toBeNull();
  });
  it("price per GB uses the whole allowance (per day × days)", () => {
    const r = matchOffers([daily], { data: "1", days: 5 });
    expect(r.results[0].usdPerGbMinor).toBe(200); // $10.00 / 5 GB
  });
});

describe("matchOffers", () => {
  it("sorts by total price, low to high, by default and marks the lowest", () => {
    const offers = resolve([
      input({ providerSlug: "b", amountMinor: 900 }),
      input({ providerSlug: "a", amountMinor: 700 }),
      input({ providerSlug: "c", amountMinor: 1200 }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(slugs(r.results)).toEqual(["a", "b", "c"]);
    expect(r.results.map((x) => x.isLowest)).toEqual([true, false, false]);
  });

  it("offers price per GB, longest validity and most recently checked sorts", () => {
    const offers = resolve([
      input({ providerSlug: "small", dataMb: 5120, validityDays: 7, amountMinor: 500, checkedAt: hoursAgo(1) }),
      input({ providerSlug: "large", dataMb: 20480, validityDays: 30, amountMinor: 1000, checkedAt: hoursAgo(20) }),
    ]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, sort: "price_per_gb" }).results)).toEqual(["large", "small"]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, sort: "validity" }).results)).toEqual(["large", "small"]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, sort: "recent" }).results)).toEqual(["small", "large"]);
  });

  it("exact-only keeps just exact matches", () => {
    const offers = resolve([
      input({ providerSlug: "exact", dataMb: 5120, validityDays: 5 }),
      input({ providerSlug: "covers", dataMb: 5120, validityDays: 30 }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5, exactOnly: true });
    expect(slugs(r.results)).toEqual(["exact"]);
  });

  it("includes regional plans unless single-country only is set", () => {
    const offers = resolve([
      input({ providerSlug: "local" }),
      input({ providerSlug: "region", scope: "regional", coverageLabel: "Asia", countriesCovered: 13, amountMinor: 800 }),
    ]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5 }).results)).toEqual(["region", "local"]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, singleCountryOnly: true }).results)).toEqual(["local"]);
    expect(coverageText(offers.find((o) => o.providerSlug === "region")!)).toBe("Asia, 13 countries");
    expect(coverageText(offers.find((o) => o.providerSlug === "local")!)).toBeNull();
  });

  it("filters by provider, 5G and hotspot; unknown (null) does not pass a filter", () => {
    const offers = resolve([
      input({ providerSlug: "yes", fiveG: true, hotspot: true }),
      input({ providerSlug: "no", fiveG: false, hotspot: false }),
      input({ providerSlug: "unknown", fiveG: null, hotspot: null }),
    ]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, fiveG: true }).results)).toEqual(["yes"]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, hotspot: true }).results)).toEqual(["yes"]);
    expect(slugs(matchOffers(offers, { data: "5", days: 5, providers: ["no", "unknown"] }).results).sort()).toEqual(["no", "unknown"]);
  });

  it("puts pay-as-you-go and trials in their own lists, never ranked", () => {
    const offers = resolve([
      input({ providerSlug: "payg", planType: "payg", dataMb: null, amountMinor: 100 }),
      input({ providerSlug: "trial", introOffer: "Free 1 GB for new customers", amountMinor: 1 }),
      input({ providerSlug: "normal", amountMinor: 900 }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(slugs(r.results)).toEqual(["normal"]);
    expect(r.results[0].isLowest).toBe(true);
    expect(slugs(r.payg)).toEqual(["payg"]);
    expect(slugs(r.intro)).toEqual(["trial"]);
  });

  it("never ranks by a coupon: the list price decides", () => {
    const offers = resolve([
      input({ providerSlug: "coupon", amountMinor: 1000, coupon: { code: "SAVE50", text: "50% off" } }),
      input({ providerSlug: "plain", amountMinor: 900 }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(slugs(r.results)).toEqual(["plain", "coupon"]);
    expect(r.results[0].isLowest).toBe(true);
    expect(r.results[1].coupon).toEqual({ code: "SAVE50", text: "50% off" });
  });

  it("a 'May have changed' price is listed but can't be the lowest", () => {
    const offers = resolve([
      input({ providerSlug: "old", amountMinor: 500, checkedAt: hoursAgo(100) }),
      input({ providerSlug: "new", amountMinor: 900, checkedAt: hoursAgo(2) }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(slugs(r.results)).toEqual(["old", "new"]);
    expect(r.results.find((x) => x.isLowest)?.providerSlug).toBe("new");
    expect(r.results[0].freshness.state).toBe("may_have_changed");
  });

  it("hides prices older than 7 days", () => {
    const offers = resolve([input({ providerSlug: "ancient", checkedAt: hoursAgo(200) })]);
    expect(offers).toEqual([]);
  });

  it("ranks non-USD prices by their converted amount and keeps the original", () => {
    const offers = resolve([
      input({ providerSlug: "eur", currency: "EUR", amountMinor: 249, priceText: "€2.49" }), // ≈ $2.64
      input({ providerSlug: "usd", amountMinor: 270 }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(slugs(r.results)).toEqual(["eur", "usd"]);
    expect(r.results[0]).toMatchObject({ amountMinor: 249, currency: "EUR", usdMinor: 264, rateDate: "2026-12-31", isLowest: true });
  });

  it("a price without an exchange rate is listed last and never the lowest", () => {
    const offers = resolve([
      input({ providerSlug: "aed", currency: "AED", amountMinor: 100 }),
      input({ providerSlug: "usd", amountMinor: 900 }),
    ]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(slugs(r.results)).toEqual(["usd", "aed"]);
    expect(r.results[1]).toMatchObject({ usdMinor: null, rankEligible: false, isLowest: false });
  });

  it("always shows the plan's real size and validity", () => {
    const offers = resolve([input({ providerSlug: "a", dataMb: 10240, validityDays: 30 })]);
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(r.results[0]).toMatchObject({ dataMb: 10240, validityDays: 30, match: "covers" });
    expect(dataLabel(r.results[0])).toBe("10 GB");
    expect(dataLabel({ planType: "fixed", dataMb: 500 })).toBe("500 MB");
    expect(dataLabel({ planType: "payg", dataMb: null })).toBe("Pay as you go");
  });
});

describe("resolveOffers: two sources for the same plan", () => {
  const shapeKey = "airalo|fixed|5120|30|country|JP";
  it("merges agreeing sources into one offer and prefers the primary", () => {
    const offers = resolve([
      input({ providerSlug: "airalo", shapeKey, sourceId: 1, sourceRole: "primary", amountMinor: 1000, checkedAt: hoursAgo(20) }),
      input({ providerSlug: "airalo", shapeKey, sourceId: 2, sourceRole: "backup", sourceKind: "esimadvice", amountMinor: 1040, checkedAt: hoursAgo(2) }),
    ]);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ sourceId: 1, amountMinor: 1000, sourcesDisagree: false, rankEligible: true });
    expect(offers[0].otherSources).toEqual([{ sourceKind: "esimadvice", amountMinor: 1040, currency: "USD", usdMinor: 1040, checkedAt: hoursAgo(2) }]);
  });

  it("over 5% apart: shows the most recently checked one, marked and not eligible", () => {
    const offers = resolve([
      input({ providerSlug: "airalo", shapeKey, sourceId: 1, sourceRole: "primary", amountMinor: 1000, checkedAt: hoursAgo(20) }),
      input({ providerSlug: "airalo", shapeKey, sourceId: 2, sourceRole: "backup", amountMinor: 1100, checkedAt: hoursAgo(2) }),
    ]);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ sourceId: 2, amountMinor: 1100, sourcesDisagree: true, rankEligible: false });
    const r = matchOffers(offers, { data: "5", days: 5 });
    expect(r.results[0].isLowest).toBe(false);
  });

  it("compares different currencies through the day's rates", () => {
    const offers = resolve([
      // AUD 16.33 = EUR 10.00 = USD 10.585
      input({ providerSlug: "breeze", shapeKey: "b", sourceId: 1, currency: "AUD", amountMinor: 1633 }),
      input({ providerSlug: "breeze", shapeKey: "b", sourceId: 2, sourceRole: "backup", amountMinor: 1059 }),
    ]);
    expect(offers[0].sourcesDisagree).toBe(false);
    const apart = resolve([
      input({ providerSlug: "breeze", shapeKey: "c", sourceId: 1, currency: "AUD", amountMinor: 1633 }),
      input({ providerSlug: "breeze", shapeKey: "c", sourceId: 2, sourceRole: "backup", amountMinor: 1200 }),
    ]);
    expect(apart[0].sourcesDisagree).toBe(true);
  });

  it("a backup fills plans the primary lacks", () => {
    const offers = resolve([
      input({ providerSlug: "nomad", shapeKey: "n1", sourceId: 1 }),
      input({ providerSlug: "nomad", shapeKey: "n2", sourceId: 2, sourceRole: "backup", sourceKind: "esimadvice" }),
    ]);
    expect(offers.map((o) => o.shapeKey).sort()).toEqual(["n1", "n2"]);
  });

  it("a hidden (over 7 days) source takes no part in the cross-check", () => {
    const offers = resolve([
      input({ providerSlug: "x", shapeKey: "h", sourceId: 1, amountMinor: 1000 }),
      input({ providerSlug: "x", shapeKey: "h", sourceId: 2, amountMinor: 2000, checkedAt: hoursAgo(300) }),
    ]);
    expect(offers[0]).toMatchObject({ sourcesDisagree: false, otherSources: [] });
  });

  it("several listings from one source with the same shape: the cheapest is shown", () => {
    const offers = resolve([
      input({ providerSlug: "mm", shapeKey: "m", sourceId: 1, amountMinor: 1200 }),
      input({ providerSlug: "mm", shapeKey: "m", sourceId: 1, amountMinor: 1000 }),
    ]);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ amountMinor: 1000, sourcesDisagree: false });
  });
});

describe("priceGrid", () => {
  it("has rows 1/5/10 GB/Unlimited and columns 1/5/10/30 days, each the lowest eligible price or none", () => {
    const offers: Offer[] = resolve([
      input({ providerSlug: "cheap5", dataMb: 5120, validityDays: 7, amountMinor: 500 }),
      input({ providerSlug: "big30", dataMb: 10240, validityDays: 30, amountMinor: 1500 }),
      input({ providerSlug: "unl", planType: "unlimited", dataMb: null, validityDays: 10, amountMinor: 2500 }),
      input({ providerSlug: "stale", dataMb: 1024, validityDays: 1, amountMinor: 100, checkedAt: hoursAgo(100) }),
    ]);
    const grid = priceGrid(offers);
    expect(grid.map((row) => row[0].data)).toEqual(["1", "5", "10", "unlimited"]);
    expect(grid[0].map((c) => c.days)).toEqual([1, 5, 10, 30]);
    const cell = (data: number, days: number) => grid[data][days].offer?.providerSlug ?? null;
    expect(cell(0, 0)).toBe("cheap5"); // 1 GB / 1 day: the stale $1 plan is not eligible
    expect(cell(1, 1)).toBe("cheap5"); // 5 GB / 5 days
    expect(cell(1, 2)).toBe("big30"); // 5 GB / 10 days: the 7-day plan is too short
    expect(cell(2, 3)).toBe("big30"); // 10 GB / 30 days
    expect(cell(3, 2)).toBe("unl"); // Unlimited / 10 days
    expect(cell(3, 3)).toBeNull(); // Unlimited / 30 days: none found
  });

  it("applies filters to every cell", () => {
    const offers = resolve([
      input({ providerSlug: "region", scope: "regional", countriesCovered: 30, amountMinor: 400 }),
      input({ providerSlug: "local", amountMinor: 900 }),
    ]);
    expect(priceGrid(offers)[1][1].offer?.providerSlug).toBe("region");
    expect(priceGrid(offers, { singleCountryOnly: true })[1][1].offer?.providerSlug).toBe("local");
  });
});
