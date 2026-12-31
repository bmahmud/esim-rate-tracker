import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeEsimdataPlan } from "@/lib/prices/adapters/esimdata";
import { normalizeEsimadviceItem, toIsoUtc } from "@/lib/prices/adapters/esimadvice";
import { NormalizedPlan } from "@/lib/prices/types";

const fx = (n: string) => JSON.parse(readFileSync(path.join(__dirname, "..", "fixtures", n), "utf8"));
const URL_ED = "https://esimdata.app/api/v1/plans?country=JP";
const URL_EA = "https://esimadvice.com/api/countries/japan/plans?promo=0";

describe("esimdata normalizer (fixture)", () => {
  const plans = fx("esimdata-plans-jp.json").plans as Parameters<typeof normalizeEsimdataPlan>[0][];
  const norm = plans.map((p) => NormalizedPlan.parse(normalizeEsimdataPlan(p, "JP", URL_ED)));
  const byId = (prefix: string) => norm.find((p) => p.sourcePlanId.startsWith(prefix))!;

  it("keeps the original currency as source of truth", () => {
    const eur = norm.find((p) => p.currency === "EUR")!;
    expect(eur.amountMinor).toBe(19);
    expect(eur.priceText).toBe("0.19 EUR");
  });

  it("keeps coupons separate from the list price", () => {
    const eur = norm.find((p) => p.currency === "EUR")!;
    expect(eur.coupon?.code).toBe("ESIMDATA");
    expect(eur.amountMinor).toBe(19); // not the discounted 0.17
  });

  it("types daily plans as per-day allowances", () => {
    const daily = norm.find((p) => p.planType === "daily" && p.scope === "country")!;
    expect(daily.dataMb).toBe(500);
    expect(daily.throttleText).toBe("384 kbps");
  });

  it("types unlimited plans without a fake data size", () => {
    const u = norm.find((p) => p.planType === "unlimited")!;
    expect(u.dataMb).toBeNull();
    expect(u.dailyCapMb).toBeNull();
  });

  it("maps region scope with country count and label", () => {
    const r = norm.find((p) => p.scope === "regional")!;
    expect(r.countriesCovered).toBe(54);
    expect(r.coverageLabel).toMatch(/54 Countries/);
  });

  it("marks esimdata buy links as third-party redirects", () => {
    expect(norm.every((p) => p.buyUrlViaThirdParty)).toBe(true);
    expect(byId("roamzo").checkedAt).toBe("2026-12-30T18:15:02.741Z");
  });
});

describe("eSIMAdvice normalizer (fixture)", () => {
  const items = fx("esimadvice-plans-jp.json").items as Parameters<typeof normalizeEsimadviceItem>[0][];
  const norm = items.map((i) => NormalizedPlan.parse(normalizeEsimadviceItem(i, "JP", URL_EA, null)));
  const byName = (re: RegExp) => norm.find((p) => re.test(p.name))!;

  it("uses the per-plan sync time as check time", () => {
    expect(toIsoUtc("2026-12-27 03:50:44")).toBe("2026-12-27T03:50:44.000Z");
    expect(byName(/AlpineSIM/).checkedAt).toBe("2026-12-29T03:53:50.000Z");
  });

  it("detects daily plans from the plan name", () => {
    const d = byName(/^eSIM Japan - 1 Day \/ Daily 500MB/);
    expect(d.planType).toBe("daily");
    expect(d.dataMb).toBe(500);
  });

  it("reads unlimited daily caps only when stated", () => {
    const capped = byName(/1GB\/day/);
    expect(capped.planType).toBe("unlimited");
    expect(capped.dailyCapMb).toBe(1024);
    expect(capped.throttleText).toBe("1 Mbps");
    const plain = byName(/Fully Unlimited/);
    expect(plain.dailyCapMb).toBeNull();
  });

  it("maps regional coverage", () => {
    const r = byName(/Japan & South Korea/);
    expect(r.scope).toBe("regional");
    expect(r.countriesCovered).toBe(2);
  });

  it("refuses items with a promo applied", () => {
    expect(() => normalizeEsimadviceItem({ ...items[0], promoApplied: true }, "JP", URL_EA, null)).toThrow(/promo/);
  });

  it("does not use eSIMAdvice redirects as buy links", () => {
    expect(norm.every((p) => p.buyUrl === null)).toBe(true);
  });
});
