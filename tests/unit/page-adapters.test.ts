import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseBlueesimPage } from "@/lib/prices/adapters/pages/blueesim";
import { parseEsimdubaiPage, parseVariationAttr, readWooPriceHtml } from "@/lib/prices/adapters/pages/esimdubai";
import { parseEsimioPage } from "@/lib/prices/adapters/pages/esimio";
import { parseSimoptionsPage } from "@/lib/prices/adapters/pages/simoptions";
import { loadHtml, struckTexts, textHasPrice, visibleTextWithoutStruck } from "@/lib/prices/adapters/pages/common";

const html = (n: string) => readFileSync(path.join(__dirname, "..", "fixtures", n), "utf8");
const T = "2026-12-31T12:00:00.000Z";

describe("textHasPrice", () => {
  it("matches common price formats", () => {
    expect(textHasPrice("from €2.49 for 1 GB", 249, "EUR")).toBe(true);
    expect(textHasPrice("2,49 € pro Plan", 249, "EUR")).toBe(true);
    expect(textHasPrice("5 GB 14.90 USD", 1490, "USD")).toBe(true);
    expect(textHasPrice("Unlimited 27 USD", 2700, "USD")).toBe(true);
    expect(textHasPrice("US$4.00", 400, "USD")).toBe(true);
  });
  it("does not match a different amount that shares digits", () => {
    expect(textHasPrice("$4.50", 400, "USD")).toBe(false);
    expect(textHasPrice("$14.90", 490, "USD")).toBe(false);
    expect(textHasPrice("14.90 USD", 490, "USD")).toBe(false);
    expect(textHasPrice("€2.49", 249, "USD")).toBe(false);
  });
});

describe("struck-through prices", () => {
  it("are removed from visible text", () => {
    const $ = loadHtml(html("simoptions-japan.html"));
    expect(struckTexts($)).toContain("$39.90");
    const vis = visibleTextWithoutStruck($);
    expect(textHasPrice(vis, 3990, "USD")).toBe(false);
    expect(textHasPrice(vis, 2490, "USD")).toBe(true);
  });

  it("SimOptions skips a plan whose only visible price is struck", () => {
    // Wrap the 1 GB plan's price in a line-through element: it must be skipped, not read.
    const src = html("simoptions-japan.html").replace(
      '<span class="text-sm font-bold text-primary">$2.50</span>',
      '<span class="line-through">$2.50</span>',
    );
    const r = parseSimoptionsPage(src, "https://www.simoptions.com/esim-japan/", "JP", T);
    expect(r.plans.find((p) => p.amountMinor === 250)).toBeUndefined();
    expect(r.problems.some((p) => /not in visible/.test(p.message))).toBe(true);
  });

  it("eSIM Dubai uses the current price, never the regular (was) price", () => {
    const r = parseEsimdubaiPage(html("esimdubai-uae.html"), "https://esimdubai.net/product/esim-uae-fixed-data/", "AE", T);
    const p500 = r.plans.find((p) => p.dataMb === 500)!;
    expect(p500.amountMinor).toBe(399);
    expect((p500.raw as { display_regular_price: number }).display_regular_price).toBe(5.32);
    expect(p500.priceText).toMatch(/Current price is: \$3\.99 USD/);
  });
});

describe("Blue eSIM (EUR)", () => {
  const r = parseBlueesimPage(html("blueesim-japan.html"), "https://blue-esim.com/en/japan", "JP", T);
  it("reads every JSON-LD offer in EUR", () => {
    expect(r.plans).toHaveLength(6);
    expect(r.plans.every((p) => p.currency === "EUR")).toBe(true);
    const p = r.plans.find((x) => x.dataMb === 1024 && x.validityDays === 7)!;
    expect(p.amountMinor).toBe(249);
  });
  it("skips an offer whose price is not visible on the page", () => {
    const src = html("blueesim-japan.html").replace(/€2\.49/g, "€9.99");
    const r2 = parseBlueesimPage(src, "https://blue-esim.com/en/japan", "JP", T);
    expect(r2.plans.find((p) => p.amountMinor === 249)).toBeUndefined();
  });
  it("gives the USD a US visitor sees when Blue's conversion was read, keeping the EUR in raw", () => {
    const conv = { rate: "1.17", scriptUrl: "https://blue-esim.com/x.js" };
    const u = parseBlueesimPage(html("blueesim-japan.html"), "https://blue-esim.com/en/japan", "JP", T, conv);
    const p = u.plans.find((x) => x.dataMb === 1024 && x.validityDays === 7)!;
    expect(p).toMatchObject({ currency: "USD", amountMinor: 289 });
    expect(p.raw).toMatchObject({ eurMinor: 249, rate: "1.17" });
  });
});

describe("SimOptions", () => {
  it("reads JSON-LD products with data, validity and network", () => {
    const r = parseSimoptionsPage(html("simoptions-japan.html"), "https://www.simoptions.com/esim-japan/", "JP", T);
    expect(r.plans).toHaveLength(4);
    const p = r.plans.find((x) => x.dataMb === 5120)!;
    expect(p.validityDays).toBe(7);
    expect(p.amountMinor).toBe(1050);
    expect(p.fiveG).toBe(true);
  });
});

describe("esim.io", () => {
  const r = parseEsimioPage(html("esimio-japan.html"), "https://esim.io/destinations/esim-japan", "JP", T);
  it("reads packages from the flight payload", () => {
    expect(r.plans).toHaveLength(3);
    const p5 = r.plans.find((p) => p.dataMb === 5120)!;
    expect(p5.amountMinor).toBe(1490);
    expect(p5.validityDays).toBe(30);
    expect(p5.hotspot).toBe(true);
  });
  it("does not invent a daily cap for unlimited plans", () => {
    const u = r.plans.find((p) => p.planType === "unlimited")!;
    expect(u.dataMb).toBeNull();
    expect(u.dailyCapMb).toBeNull();
    expect(u.amountMinor).toBe(2700);
  });
});

describe("WooCommerce helpers", () => {
  it("reads the current price and currency", () => {
    expect(readWooPriceHtml('<del>$5.32 USD</del> Original price was: &#036;5.32 USD.<ins>$3.99 USD</ins>Current price is: &#036;3.99 USD.')).toEqual({
      text: "Current price is: $3.99 USD",
      amount: "3.99",
      currency: "USD",
    });
    expect(readWooPriceHtml("<span>&#36;4.99 USD</span>")?.amount).toBe("4.99");
    expect(readWooPriceHtml("<span>4.99</span>")).toBeNull(); // missing currency → not published
  });
  it("reads variation attributes", () => {
    expect(parseVariationAttr("500mb-30days")).toEqual({ dataMb: 500, unlimited: false, days: 30 });
    expect(parseVariationAttr("10gb-30days")).toEqual({ dataMb: 10240, unlimited: false, days: 30 });
    expect(parseVariationAttr("unlimited-7days")).toEqual({ dataMb: null, unlimited: true, days: 7 });
    expect(parseVariationAttr("weird")).toBeNull();
  });
});

describe("bot protection", () => {
  it("recognises a challenge interstitial and does not treat it as a page", async () => {
    const { isChallengePage } = await import("@/lib/prices/adapters/pages");
    expect(isChallengePage('<!DOCTYPE html><html><head><title>Just a moment...</title></head><body></body></html>')).toBe(true);
    // A normal product page that merely loads Cloudflare's JS detection script is not a challenge.
    const normal = `<html><head><title>eSIM UAE</title></head><body>${"x".repeat(100_000)}<script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script></body></html>`;
    expect(isChallengePage(normal)).toBe(false);
  });
});
