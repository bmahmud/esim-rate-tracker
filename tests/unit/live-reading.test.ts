import { describe, expect, it } from "vitest";
import { judgeLiveBlock, tokenize, type PlanSpec } from "@/lib/prices/live-reading";

const plan = (o: Partial<PlanSpec>): PlanSpec => ({ planType: "fixed", dataMb: 1024, validityDays: 7, amountMinor: 400, currency: "USD", ...o });
const runs = (...xs: (string | [string, true])[]) => xs.map((x) => (typeof x === "string" ? { text: x, struck: false } : { text: x[0], struck: true }));

describe("tokenize", () => {
  it("ignores per-GB prices and reads daily sizes", () => {
    const t = tokenize(runs("5 GB 14.90 USD 2.98 USD / GB 1 GB/day"));
    expect(t.filter((x) => x.kind === "price")).toHaveLength(1);
    expect(t.filter((x) => x.kind === "size").map((x) => (x as { value: string }).value)).toEqual(["5120", "1024/day"]);
  });
});

describe("judgeLiveBlock", () => {
  it("matches a single-plan card (validity before size)", () => {
    expect(judgeLiveBlock(runs("15 days 5 GB $5.49"), plan({ dataMb: 5120, validityDays: 15, amountMinor: 549 })).result).toBe("match");
  });

  it("matches a card with validity after size and US$ prefix", () => {
    expect(judgeLiveBlock(runs("UAE 10 GB valid 7 days US$17"), plan({ dataMb: 10240, amountMinor: 1700 })).result).toBe("match");
  });

  it("picks this plan's price in a list with one validity", () => {
    const b = runs("30 Day Plans 1 GB 4.50 USD 4.50 USD / GB 2 GB 7.90 USD 3.95 USD / GB 5 GB 14.90 USD");
    expect(judgeLiveBlock(b, plan({ dataMb: 5120, validityDays: 30, amountMinor: 1490 })).result).toBe("match");
    const wrong = judgeLiveBlock(b, plan({ dataMb: 5120, validityDays: 30, amountMinor: 1390 }));
    expect(wrong.result).toBe("mismatch");
    expect(wrong.liveAmountMinor).toBe(1490);
  });

  it("is unverified when a tabbed block shows several validities (not a mismatch)", () => {
    const b = runs("Validity period 30 days 7 days 4 days 1 day 40 GB USD 34.99 5 GB USD 10.00");
    const v = judgeLiveBlock(b, plan({ dataMb: 5120, validityDays: 1, amountMinor: 600 }));
    expect(v.result).toBe("unverified");
    expect(v.reason).toMatch(/several validity/);
  });

  it("never reads a struck-through price as current", () => {
    const b = runs("1GB For 30 days ", ["$6.65", true], " $4.99");
    expect(judgeLiveBlock(b, plan({ validityDays: 30, amountMinor: 499 })).result).toBe("match");
    expect(judgeLiveBlock(b, plan({ validityDays: 30, amountMinor: 665 })).result).toBe("mismatch");
    const onlyStruck = runs("1GB For 30 days ", ["$6.65", true]);
    expect(judgeLiveBlock(onlyStruck, plan({ validityDays: 30, amountMinor: 665 })).result).toBe("unverified");
  });

  it("does not confuse daily plans with totals", () => {
    const b = runs("1 GB/day 5 days $9.00 1 GB 5 days $3.00");
    expect(judgeLiveBlock(b, plan({ planType: "daily", dataMb: 1024, validityDays: 5, amountMinor: 900 })).result).toBe("match");
    expect(judgeLiveBlock(b, plan({ dataMb: 1024, validityDays: 5, amountMinor: 300 })).result).toBe("match");
  });

  it("reports a different currency as unverified", () => {
    const v = judgeLiveBlock(runs("1 GB 7 days €2.49"), plan({ amountMinor: 249 }));
    expect(v.result).toBe("unverified");
    expect(v.reason).toMatch(/EUR/);
  });

  it("handles unlimited plans", () => {
    expect(judgeLiveBlock(runs("Unlimited 5 days USD 16.99"), plan({ planType: "unlimited", dataMb: null, validityDays: 5, amountMinor: 1699 })).result).toBe("match");
  });
});
