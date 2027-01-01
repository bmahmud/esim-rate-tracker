import { describe, expect, it } from "vitest";
import { decideBatch, shapeKey, type CurrentPrice, type Observation } from "@/lib/refresh/decide";
import { countryNeedsRefresh, dailyQueue, onDemandRefreshAllowed, runAction, type RunState } from "@/lib/refresh/queue";
import type { NormalizedPlan } from "@/lib/prices/types";

/** A test observation. Prices are made up for tests only. */
function plan(o: Partial<NormalizedPlan> = {}): NormalizedPlan {
  return {
    providerSlug: "airalo", source: "esimdata", sourcePlanId: "p1", sourceUrl: "https://example.test/api",
    countryCode: "JP", name: "Japan 5 GB", amountMinor: 1000, currency: "USD", priceText: "10.00 USD",
    planType: "fixed", dataMb: 5120, dataText: "5 GB", dailyCapMb: null, throttleText: null, validityDays: 30,
    scope: "country", coverageLabel: null, countriesCovered: null, fiveG: null, hotspot: null, networks: null,
    coupon: null, introOffer: null, buyUrl: null, buyUrlViaThirdParty: false,
    checkedAt: "2026-12-31T10:00:00.000Z", raw: {}, ...o,
  };
}
const obs = (planId: number, o: Partial<NormalizedPlan> = {}): Observation => ({ planId, plan: plan(o) });
const cur = (entries: [number, CurrentPrice][]) => new Map(entries);
const OLD: CurrentPrice = { amountMinor: 1000, currency: "USD", checkedAt: "2026-12-30T10:00:00.000Z" };

describe("shapeKey", () => {
  it("is the same for the same plan from two sources", () => {
    expect(shapeKey(plan({ source: "esimdata" }))).toBe(shapeKey(plan({ source: "esimadvice", sourcePlanId: "other", name: "x" })));
  });
  it("differs by type, data, validity and coverage", () => {
    const base = shapeKey(plan());
    expect(shapeKey(plan({ planType: "daily", dataMb: 1024 }))).not.toBe(base);
    expect(shapeKey(plan({ validityDays: 7 }))).not.toBe(base);
    expect(shapeKey(plan({ countryCode: "KR" }))).not.toBe(base);
    const asia = shapeKey(plan({ scope: "regional", countriesCovered: 13 }));
    expect(asia).toBe("airalo|fixed|5120|30|regional|13c");
    // A regional plan keeps its key whichever country it was fetched for.
    expect(shapeKey(plan({ scope: "regional", countriesCovered: 13, countryCode: "KR" }))).toBe(asia);
  });
});

describe("decideBatch", () => {
  it("first sighting: a new price to store", () => {
    const d = decideBatch([obs(1)], cur([]), null);
    expect(d.changed.map((o) => o.planId)).toEqual([1]);
    expect(d).toMatchObject({ confirmed: [], held: [], unchanged: 0, stale: 0, countDropped: false });
  });

  it("same price and same check time: nothing to write", () => {
    const d = decideBatch([obs(1, { checkedAt: OLD.checkedAt })], cur([[1, OLD]]), 1);
    expect(d.unchanged).toBe(1);
    expect(d.changed).toEqual([]);
  });

  it("same price, newer check: only the check time moves forward", () => {
    const d = decideBatch([obs(1)], cur([[1, OLD]]), 1);
    expect(d.confirmed.map((o) => o.planId)).toEqual([1]);
    expect(d.changed).toEqual([]);
  });

  it("an older check never replaces a newer one (no going back in time)", () => {
    const d = decideBatch([obs(1, { amountMinor: 900, checkedAt: "2026-12-29T00:00:00.000Z" })], cur([[1, OLD]]), 1);
    expect(d.stale).toBe(1);
    expect(d.changed).toEqual([]);
    expect(d.held).toEqual([]);
  });

  it("a normal price change is stored", () => {
    const d = decideBatch([obs(1, { amountMinor: 1200 })], cur([[1, OLD]]), 1);
    expect(d.changed.map((o) => o.plan.amountMinor)).toEqual([1200]);
  });

  it("a change over 40% is held for review", () => {
    const d = decideBatch([obs(1, { amountMinor: 1500 })], cur([[1, OLD]]), 1);
    expect(d.held).toHaveLength(1);
    expect(d.held[0].reasons).toEqual(["large_change"]);
    expect(d.changed).toEqual([]);
  });

  it("a zero price is held", () => {
    const d = decideBatch([obs(1, { amountMinor: 0 })], cur([]), null);
    expect(d.held[0].reasons).toEqual(["non_positive"]);
  });

  it("a currency change is held", () => {
    const d = decideBatch([obs(1, { currency: "EUR" })], cur([[1, OLD]]), 1);
    expect(d.held[0].reasons).toEqual(["currency_changed"]);
  });

  it("plan count falling by more than half: changes are held, confirmations still pass", () => {
    const observations = [obs(1), obs(2, { amountMinor: 1100, sourcePlanId: "p2" })];
    const d = decideBatch(observations, cur([[1, OLD], [2, OLD]]), 10);
    expect(d.countDropped).toBe(true);
    expect(d.confirmed.map((o) => o.planId)).toEqual([1]);
    expect(d.held.map((o) => [o.planId, o.reasons])).toEqual([[2, ["plan_count_drop"]]]);
  });

  it("an empty result after a non-empty one counts as a drop", () => {
    expect(decideBatch([], cur([]), 8).countDropped).toBe(true);
    expect(decideBatch([], cur([]), null).countDropped).toBe(false);
  });
});

describe("dailyQueue", () => {
  const NOW = new Date("2026-12-31T05:00:00Z");
  it("takes the 40 most popular, then countries searched in the last 14 days, without duplicates", () => {
    const countries = [
      // listed in reverse rank order to check sorting
      ...Array.from({ length: 45 }, (_, i) => ({ code: `C${44 - i}`, popularRank: 45 - i, lastSearchedAt: null })),
      { code: "XA", popularRank: null, lastSearchedAt: "2026-12-30T00:00:00Z" },
      { code: "XB", popularRank: null, lastSearchedAt: "2026-12-10T00:00:00Z" }, // 21 days ago
      { code: "XC", popularRank: null, lastSearchedAt: "2026-12-31T01:00:00Z" },
      { code: "XD", popularRank: null, lastSearchedAt: null },
    ];
    const q = dailyQueue(countries, NOW);
    expect(q).toHaveLength(42);
    expect(q.slice(0, 3)).toEqual(["C0", "C1", "C2"]);
    expect(q).not.toContain("C40"); // rank 41
    expect(q.slice(-2)).toEqual(["XC", "XA"]); // most recent search first
    expect(q).not.toContain("XB");
  });
  it("does not repeat a popular country that was also searched", () => {
    const q = dailyQueue([{ code: "JP", popularRank: 1, lastSearchedAt: "2026-12-30T00:00:00Z" }], NOW);
    expect(q).toEqual(["JP"]);
  });
});

describe("runAction", () => {
  const NOW = new Date("2026-12-31T06:00:00Z");
  const run = (o: Partial<RunState>): RunState => ({
    status: "running", startedAt: "2026-12-31T05:00:00Z", leaseUntil: null, queue: ["TR"], inProgress: null, ...o,
  });
  it("starts a new run when none is running", () => {
    expect(runAction(null, NOW)).toEqual({ action: "start_new" });
    expect(runAction(run({ status: "done" }), NOW)).toEqual({ action: "start_new" });
  });
  it("leaves a run alone while another step holds the lease", () => {
    expect(runAction(run({ leaseUntil: "2026-12-31T06:03:00Z" }), NOW)).toEqual({ action: "busy" });
  });
  it("resumes a run whose lease was released", () => {
    expect(runAction(run({}), NOW)).toEqual({ action: "resume", requeue: null });
  });
  it("puts back a country whose step died, once", () => {
    const died = run({ leaseUntil: "2026-12-31T05:50:00Z", inProgress: { code: "JP", startedAt: "2026-12-31T05:45:00Z", attempts: 1 } });
    expect(runAction(died, NOW)).toEqual({ action: "resume", requeue: { code: "JP", attempts: 1 } });
    const twice = run({ inProgress: { code: "JP", startedAt: "2026-12-31T05:45:00Z", attempts: 2 } });
    expect(runAction(twice, NOW)).toEqual({ action: "resume", requeue: null });
  });
  it("closes a run that is too old instead of resuming it", () => {
    expect(runAction(run({ startedAt: "2026-12-30T05:00:00Z" }), NOW)).toEqual({ action: "close_partial" });
  });
});

describe("on-demand refresh rules", () => {
  const NOW = new Date("2026-12-31T12:00:00Z");
  it("allows 'Check prices again' once per country per hour", () => {
    expect(onDemandRefreshAllowed(null, NOW)).toBe(true);
    expect(onDemandRefreshAllowed("2026-12-31T11:30:00Z", NOW)).toBe(false);
    expect(onDemandRefreshAllowed("2026-12-31T11:00:00Z", NOW)).toBe(true);
  });
  it("refreshes in the background when there is no data or it is over 24 h old", () => {
    expect(countryNeedsRefresh(null, NOW)).toBe(true);
    expect(countryNeedsRefresh("2026-12-30T13:00:00Z", NOW)).toBe(false);
    expect(countryNeedsRefresh("2026-12-30T11:59:00Z", NOW)).toBe(true);
  });
});
