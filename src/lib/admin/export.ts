import { toCsv } from "./csv";
import { PRICE_COLUMNS, SITE_COLUMNS } from "./forms";
import { minorToDecimal } from "./labels";
import type { AdminSite, ManualPriceRow } from "./store";

/** CSV exports in the same columns the importer reads, so an export can be edited and imported back. Pure. */

const yn = (v: boolean | null) => (v === null ? "" : v ? "yes" : "no");

export function sitesCsv(sites: AdminSite[]): string {
  return toCsv([
    [...SITE_COLUMNS],
    ...sites.map((s) => {
      const page = s.sources.find((x) => x.kind === "page" && x.sourceRef === "custom");
      return [
        s.slug, s.name, s.siteUrl, s.logoUrl, s.countryUrlTemplate, yn(s.templateVerified), s.countriesServed?.join(" ") ?? "",
        s.status, yn(s.isComparisonSite), s.linkOnlyNote,
        s.sources.filter((x) => x.kind !== "partner").map((x) => `${x.kind}:${x.sourceRef}`).join("; "),
        page ? JSON.stringify(page.config) : "",
      ];
    }),
  ]);
}

/**
 * Prices in the import columns plus `source` (and `enabled` for the all-prices audit file).
 * Only rows with source "manual" can be imported back; the importer refuses the others.
 */
export function pricesCsv(rows: ManualPriceRow[], opts: { audit: boolean }): string {
  const extra = opts.audit ? ["source", "shown"] : ["source"];
  return toCsv([
    [...PRICE_COLUMNS, ...extra],
    ...rows.map((r) => [
      r.provider, r.country, r.name, r.dataText ?? "", r.days, r.scope, r.countriesCovered ?? "", r.coverageLabel ?? "",
      minorToDecimal(r.amountMinor, r.currency), r.currency, r.priceText, r.sourceUrl, r.checkedAt, yn(r.fiveG), yn(r.hotspot),
      r.buyUrl ?? "", r.coupon?.code ?? "", r.coupon?.text ?? "", r.introOffer ?? "",
      r.sourceKind, ...(opts.audit ? [yn(r.enabled)] : []),
    ]),
  ]);
}
