import { describe, expect, it } from "vitest";
import { checkedAgoLabel, freshness } from "@/lib/prices/freshness";
import { convertMinor, parseEcbDailyXml, toUsdMinor, type RateTable } from "@/lib/prices/fx";
import { changeRatio, holdReasons, planCountDropped, pricesDisagree } from "@/lib/prices/rules";

const NOW = new Date("2026-12-31T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

describe("freshness", () => {
  it("is fresh up to and including 72 hours", () => {
    expect(freshness(hoursAgo(5), NOW)).toMatchObject({ state: "fresh", ageHours: 5, label: "Checked 5 hours ago", rankEligible: true });
    expect(freshness(hoursAgo(72), NOW).state).toBe("fresh");
  });
  it("says 'May have changed' from 72 h to 7 days, and cannot win Lowest price", () => {
    const f = freshness(hoursAgo(72.01), NOW);
    expect(f.state).toBe("may_have_changed");
    expect(f.rankEligible).toBe(false);
    expect(freshness(hoursAgo(168), NOW).state).toBe("may_have_changed");
  });
  it("hides prices older than 7 days", () => {
    expect(freshness(hoursAgo(168.01), NOW)).toMatchObject({ state: "hidden", rankEligible: false });
  });
  it("treats an unreadable time as hidden and a slightly future time as just now", () => {
    expect(freshness("not a date", NOW).state).toBe("hidden");
    expect(freshness(new Date(NOW.getTime() + 60_000).toISOString(), NOW)).toMatchObject({ state: "fresh", ageHours: 0, label: "Checked just now" });
  });
  it("labels ages plainly", () => {
    expect(checkedAgoLabel(30_000)).toBe("Checked just now");
    expect(checkedAgoLabel(60_000)).toBe("Checked 1 minute ago");
    expect(checkedAgoLabel(3_600_000)).toBe("Checked 1 hour ago");
    expect(checkedAgoLabel(47 * 3_600_000)).toBe("Checked 47 hours ago");
    expect(checkedAgoLabel(4 * 24 * 3_600_000)).toBe("Checked 4 days ago");
  });
});

const ECB_XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope><Cube><Cube time='2026-12-31'>
  <Cube currency='USD' rate='1.0585'/><Cube currency='JPY' rate='172.11'/>
  <Cube currency='AUD' rate='1.6330'/><Cube currency='TRY' rate='54.8701'/>
</Cube></Cube></gesmes:Envelope>`;

describe("exchange rates", () => {
  const table: RateTable = parseEcbDailyXml(ECB_XML);

  it("reads the ECB daily file, with EUR as 1", () => {
    expect(table).toEqual({ date: "2026-12-31", source: "ECB", rates: { EUR: "1", USD: "1.0585", JPY: "172.11", AUD: "1.6330", TRY: "54.8701" } });
  });
  it("rejects a file without a date or USD", () => {
    expect(() => parseEcbDailyXml("<Cube currency='USD' rate='1'/>")).toThrow(/date/);
    expect(() => parseEcbDailyXml("<Cube time='2026-12-31'><Cube currency='JPY' rate='1'/></Cube>")).toThrow(/USD/);
  });
  it("converts EUR to USD with integer maths: €2.49 → $2.64", () => {
    // 249 × 1.0585 = 263.5665 → 264
    expect(convertMinor(249, "EUR", "USD", table)).toBe(264);
  });
  it("converts through EUR between two non-EUR currencies and handles zero-decimal currencies", () => {
    // AUD 10.00 → EUR 6.1237 → USD 6.4819 → 648
    expect(convertMinor(1000, "AUD", "USD", table)).toBe(648);
    // ¥1000 → EUR 5.8102 → USD 6.1501 → 615
    expect(convertMinor(1000, "JPY", "USD", table)).toBe(615);
    // $10.00 → ¥1626 (1000 / 1.0585 × 172.11 = 1625.98)
    expect(convertMinor(1000, "USD", "JPY", table)).toBe(1626);
  });
  it("returns the amount unchanged for the same currency, and null without a rate", () => {
    expect(toUsdMinor(999, "USD", null)).toBe(999);
    expect(toUsdMinor(999, "EUR", null)).toBeNull();
    expect(convertMinor(999, "AED", "USD", table)).toBeNull();
    expect(convertMinor(999, "XYZ", "USD", table)).toBeNull();
  });
});

describe("review holds", () => {
  it("holds zero or negative prices and missing currencies", () => {
    expect(holdReasons({ amountMinor: 0, currency: "USD" }, null)).toEqual(["non_positive"]);
    expect(holdReasons({ amountMinor: -5, currency: "USD" }, null)).toEqual(["non_positive"]);
    expect(holdReasons({ amountMinor: 500, currency: null }, null)).toEqual(["missing_currency"]);
    expect(holdReasons({ amountMinor: 500, currency: "" }, null)).toEqual(["missing_currency"]);
  });
  it("holds a change of more than 40% since the last check, in either direction", () => {
    const prev = { amountMinor: 1000, currency: "USD" };
    expect(holdReasons({ amountMinor: 1400, currency: "USD" }, prev)).toEqual([]);
    expect(holdReasons({ amountMinor: 1401, currency: "USD" }, prev)).toEqual(["large_change"]);
    expect(holdReasons({ amountMinor: 600, currency: "USD" }, prev)).toEqual([]);
    expect(holdReasons({ amountMinor: 599, currency: "USD" }, prev)).toEqual(["large_change"]);
  });
  it("holds a currency change, since the change cannot be measured", () => {
    expect(holdReasons({ amountMinor: 1000, currency: "EUR" }, { amountMinor: 1000, currency: "USD" })).toEqual(["currency_changed"]);
  });
  it("accepts a first sighting with a valid price", () => {
    expect(holdReasons({ amountMinor: 450, currency: "USD" }, null)).toEqual([]);
  });
  it("detects a plan count falling by more than half", () => {
    expect(planCountDropped(10, 5)).toBe(false);
    expect(planCountDropped(10, 4)).toBe(true);
    expect(planCountDropped(3, 1)).toBe(true);
    expect(planCountDropped(10, 0)).toBe(true);
    expect(planCountDropped(null, 0)).toBe(false);
    expect(planCountDropped(0, 0)).toBe(false);
  });
  it("measures change and disagreement", () => {
    expect(changeRatio(1000, 1500)).toBe(0.5);
    expect(pricesDisagree(1000, 1050)).toBe(false);
    expect(pricesDisagree(1000, 1051)).toBe(true);
    expect(pricesDisagree(1051, 1000)).toBe(true);
  });
});
