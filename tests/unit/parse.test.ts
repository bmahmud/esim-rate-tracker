import { describe, expect, it } from "vitest";
import { parseCountriesCount, parseDataText, parseUnlimitedLimits, parseValidityDays } from "@/lib/prices/parse";

describe("parseDataText", () => {
  it("reads fixed bundles in MB and GB (1 GB = 1024 MB)", () => {
    expect(parseDataText("5 GB")).toEqual({ planType: "fixed", dataMb: 5120 });
    expect(parseDataText("100 MB")).toEqual({ planType: "fixed", dataMb: 100 });
    expect(parseDataText("1,000 MB")).toEqual({ planType: "fixed", dataMb: 1000 });
    expect(parseDataText("1.5 GB")).toEqual({ planType: "fixed", dataMb: 1536 });
    expect(parseDataText("1 GB, 7 days")).toEqual({ planType: "fixed", dataMb: 1024 });
  });

  it("keeps daily plans separate from totals", () => {
    expect(parseDataText("500 MB a day")).toEqual({ planType: "daily", dataMb: 500 });
    expect(parseDataText("1 GB/day")).toEqual({ planType: "daily", dataMb: 1024 });
    expect(parseDataText("Daily 500MB")).toEqual({ planType: "daily", dataMb: 500 });
    expect(parseDataText("1 GB per day")).toEqual({ planType: "daily", dataMb: 1024 });
    // "1 GB" total is not daily
    expect(parseDataText("1 GB")?.planType).toBe("fixed");
  });

  it("reads unlimited", () => {
    expect(parseDataText("Unlimited")).toEqual({ planType: "unlimited", dataMb: null });
  });

  it("returns null instead of guessing", () => {
    expect(parseDataText("")).toBeNull();
    expect(parseDataText("Lots of data")).toBeNull();
    expect(parseDataText(null)).toBeNull();
  });
});

describe("parseUnlimitedLimits", () => {
  it("reads an explicit daily cap and the speed after it", () => {
    expect(parseUnlimitedLimits("Japan Daily Unlimited 1GB/day for 1 Day (then 1 Mbps)")).toEqual({
      dailyCapMb: 1024,
      throttleText: "1 Mbps",
    });
    expect(parseUnlimitedLimits("3 GB per day high speed, then 512 kbps")).toEqual({
      dailyCapMb: 3072,
      throttleText: "512 kbps",
    });
  });
  it("states nothing when nothing is stated", () => {
    expect(parseUnlimitedLimits("Japan Unlimited 5 Days")).toEqual({ dailyCapMb: null, throttleText: null });
    // A product code hint is not an explicit statement
    expect(parseUnlimitedLimits("UNLIMITEDJPN3GB5DAYS")).toEqual({ dailyCapMb: null, throttleText: null });
  });
});

describe("parseValidityDays / parseCountriesCount", () => {
  it("reads days only", () => {
    expect(parseValidityDays("30 days")).toBe(30);
    expect(parseValidityDays("1 Day")).toBe(1);
    expect(parseValidityDays("1 month")).toBeNull();
  });
  it("reads country counts", () => {
    expect(parseCountriesCount("63 countries")).toBe(63);
    expect(parseCountriesCount("This destination")).toBeNull();
  });
});
