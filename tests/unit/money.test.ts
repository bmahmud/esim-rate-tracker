import { describe, expect, it } from "vitest";
import { decimalToMinor, formatMinor, parseAmountWithCode, relativeDiff } from "@/lib/prices/money";

describe("decimalToMinor", () => {
  it("converts decimal strings without floating point drift", () => {
    expect(decimalToMinor("14.90", "USD")).toBe(1490);
    expect(decimalToMinor("0.19", "EUR")).toBe(19);
    expect(decimalToMinor("27", "USD")).toBe(2700);
    expect(decimalToMinor("1,299.00", "USD")).toBe(129900);
    expect(decimalToMinor("0.1", "USD")).toBe(10);
  });

  it("converts JSON numbers via their exact decimal form", () => {
    expect(decimalToMinor(14.9, "USD")).toBe(1490);
    expect(decimalToMinor(0.29, "USD")).toBe(29); // 0.29*100 = 28.999… in floats
    expect(decimalToMinor(1.15, "EUR")).toBe(115);
  });

  it("respects zero-decimal currencies", () => {
    expect(decimalToMinor("1500", "JPY")).toBe(1500);
    expect(() => decimalToMinor("1500.5", "JPY")).toThrow();
  });

  it("refuses sub-minor precision instead of rounding", () => {
    expect(() => decimalToMinor("0.0048", "USD")).toThrow(/precision/);
    expect(decimalToMinor("4.500", "USD")).toBe(450);
  });

  it("rejects non-plain input", () => {
    expect(() => decimalToMinor("$4.50", "USD")).toThrow();
    expect(() => decimalToMinor("-1", "USD")).toThrow();
    expect(() => decimalToMinor("4,50", "EUR")).toThrow();
    expect(() => decimalToMinor("4.50", "XXX")).toThrow(/Unknown currency/);
  });
});

describe("parseAmountWithCode", () => {
  it("reads esimdata price strings in the original currency", () => {
    expect(parseAmountWithCode("0.19 EUR")).toEqual({ amountMinor: 19, currency: "EUR" });
    expect(parseAmountWithCode("14.90 USD")).toEqual({ amountMinor: 1490, currency: "USD" });
    expect(parseAmountWithCode("USD 5")).toEqual({ amountMinor: 500, currency: "USD" });
  });
  it("throws when the currency is missing", () => {
    expect(() => parseAmountWithCode("14.90")).toThrow();
  });
});

describe("formatMinor / relativeDiff", () => {
  it("formats minor units", () => {
    expect(formatMinor(1490, "USD")).toBe("14.90 USD");
    expect(formatMinor(5, "EUR")).toBe("0.05 EUR");
    expect(formatMinor(1500, "JPY")).toBe("1500 JPY");
  });
  it("computes the difference relative to the lower price", () => {
    expect(relativeDiff(1000, 1050)).toBeCloseTo(0.05);
    expect(relativeDiff(1050, 1000)).toBeCloseTo(0.05);
    expect(relativeDiff(0, 100)).toBe(Infinity);
  });
});
