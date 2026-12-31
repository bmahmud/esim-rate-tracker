import { describe, expect, it } from "vitest";
import { parseBreezePage, parseBreezeSku, readShopifyVariantPrices } from "@/lib/prices/adapters/pages/breeze";
import { blueDisplayMinor, readBlueConversion } from "@/lib/prices/adapters/pages/blueesim";

describe("Breeze SKU", () => {
  it("reads size and validity", () => {
    expect(parseBreezeSku("esimd_1GB_7D_JP_V2")).toMatchObject({ planType: "fixed", dataMb: 1024, validityDays: 7, country: "JP" });
    expect(parseBreezeSku("esimd_500MB_7D_US_V2")).toMatchObject({ planType: "fixed", dataMb: 500, validityDays: 7, country: "US" });
    expect(parseBreezeSku("esimd_ULE_3D_JP_V2")).toMatchObject({ planType: "unlimited", dataMb: null, validityDays: 3 });
  });

  it("skips shapes it does not know", () => {
    expect(parseBreezeSku("esimd_ULP_3D_JP_V2")).toBeNull(); // unknown unlimited tier
    expect(parseBreezeSku("gift-card")).toBeNull();
  });
});

// Hand-written page in the shape breezesim.com serves (not real price data).
const breezeHtml = `<html><head>
<script type="application/ld+json">{"@context":"http://schema.org/","@type":"Product","name":"Japan","offers":[
 {"@type":"Offer","sku":"esimd_1GB_7D_JP_V2","availability":"http://schema.org/InStock","price":3.99,"priceCurrency":"USD","url":"https://breezesim.com/products/esim-japan?variant=1"},
 {"@type":"Offer","sku":"esimd_3GB_30D_JP_V2","availability":"http://schema.org/InStock","price":6.99,"priceCurrency":"USD","url":"https://breezesim.com/products/esim-japan?variant=2"},
 {"@type":"Offer","sku":"esimd_5GB_30D_JP_V2","availability":"http://schema.org/InStock","price":9.99,"priceCurrency":"USD","url":"https://breezesim.com/products/esim-japan?variant=3"},
 {"@type":"Offer","sku":"esimd_10GB_30D_TR_V2","availability":"http://schema.org/InStock","price":14.99,"priceCurrency":"USD"}
]}</script>
<script>var meta={"variants":[{"id":"1","price":{"amount":3.99,"currencyCode":"USD"},"sku":"esimd_1GB_7D_JP_V2"},{"id":"2","price":{"amount":6.99,"currencyCode":"USD"},"sku":"esimd_3GB_30D_JP_V2"},{"id":"3","price":{"amount":8.99,"currencyCode":"USD"},"sku":"esimd_5GB_30D_JP_V2"}]};</script>
</head><body><h1>Japan</h1></body></html>`;

describe("Breeze page", () => {
  it("reads Shopify variant prices", () => {
    expect(readShopifyVariantPrices(breezeHtml).get("esimd_3GB_30D_JP_V2")).toEqual({ amount: "6.99", currency: "USD" });
  });

  it("keeps offers whose JSON-LD price equals the variant data, with the variant deep link", () => {
    const r = parseBreezePage(breezeHtml, "https://breezesim.com/products/esim-japan", "JP", "2026-12-31T12:00:00Z");
    expect(r.plans.map((p) => [p.sourcePlanId, p.amountMinor, p.currency])).toEqual([
      ["esimd_1GB_7D_JP_V2", 399, "USD"],
      ["esimd_3GB_30D_JP_V2", 699, "USD"],
    ]);
    expect(r.plans[0].buyUrl).toBe("https://breezesim.com/products/esim-japan?variant=1");
    expect(r.plans[1]).toMatchObject({ dataMb: 3072, validityDays: 30, source: "page:breeze" });
    // 5 GB: JSON-LD 9.99 vs variant data 8.99 → skipped, not guessed. TR SKU on the JP page → skipped.
    expect(r.problems.map((p) => p.message).join("\n")).toMatch(/esimd_5GB_30D_JP_V2: JSON-LD 9.99 USD ≠ variant data 8.99 USD/);
    expect(r.problems.map((p) => p.message).join("\n")).toMatch(/SKU country TR/);
  });
});

describe("Blue eSIM USD display", () => {
  it("matches prices seen on blue-esim.com with the USD setting (rate 1.17)", () => {
    const seen: [number, number][] = [[249, 289], [445, 519], [449, 525], [645, 755], [1179, 1379], [1995, 2335]];
    for (const [eur, usd] of seen) expect(blueDisplayMinor(eur, "1.17")).toBe(usd);
  });

  it("does not round amounts under 1.00", () => {
    expect(blueDisplayMinor(50, "1.17")).toBe(59); // 58.5 → 59, no snapping under 100
  });

  // Same shape as Blue's minified script; written for this test.
  const script = `let t="EUR",o="be_currency",l=a=>"EUR"===a||"USD"===a,_=()=>{let a="1.17",n=a?Number(a):NaN;return!Number.isFinite(n)||n<=0?1:n},r=()=>!0,h=(a,n)=>{if("USD"!==n||!Number.isFinite(a)||!r()||a<100)return a;let e=(a%10+10)%10;if(5===e||9===e)return a;let m=[a+(5-e+10)%10,a-(e-5+10)%10,a+(9-e+10)%10,a-(e-9+10)%10].filter(a=>a>=0),t=a,o=Number.POSITIVE_INFINITY;for(let n of m){let e=Math.abs(n-a);(e<o||e===o&&n<t)&&(t=n,o=e)}return t},g=(a,n)=>"EUR"===n?Math.round(a):h(Math.round(a*_()),n)`;

  it("reads the rate from Blue's script", () => {
    expect(readBlueConversion(script, "https://blue-esim.com/x.js")).toEqual({ rate: "1.17", scriptUrl: "https://blue-esim.com/x.js" });
  });

  it("refuses when the rounding code changed shape", () => {
    expect(readBlueConversion(script.replace("(9-e+10)%10", "(8-e+10)%10"), "x")).toBeNull();
    expect(readBlueConversion(script.replace("a<100", "a<200"), "x")).toBeNull();
    expect(readBlueConversion("no currency code here", "x")).toBeNull();
  });
});
