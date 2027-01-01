import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { requestNow, loadProviders, type SiteProvider } from "@/lib/data/site";
import { checkedAgoLabel } from "@/lib/prices/freshness";

export const metadata: Metadata = {
  title: "Providers",
  description: "Every eSIM provider we track, how each one is priced and when its prices were last checked.",
};

const KIND: Record<string, string> = {
  esimdata: "esimdata.app",
  esimadvice: "eSIMAdvice",
  page: "its own website",
  manual: "manual checks",
  partner: "its own API",
};

function howPriced(p: SiteProvider): string {
  if (!p.sources.length) return p.linkOnlyNote ?? "Link only: we don't track its prices.";
  const primary = p.sources.filter((s) => s.role === "primary");
  const backup = p.sources.filter((s) => s.role === "backup");
  let t = `Prices from ${(primary.length ? primary : p.sources).map((s) => KIND[s.kind] ?? s.kind).join(" and ")}`;
  if (backup.length && primary.length) t += `, with ${backup.map((s) => KIND[s.kind] ?? s.kind).join(" and ")} for plans the main source lacks`;
  t += ".";
  if (p.sources.some((s) => s.exception)) t += " Not checked against the provider's live site (owner decision); freshness rules still apply.";
  if (p.isComparisonSite) t += " This is a comparison site, not a seller.";
  return t;
}

async function ProviderList() {
  await connection();
  let providers: SiteProvider[];
  let now: number;
  try {
    providers = await loadProviders();
    now = await requestNow();
  } catch (e) {
    console.error("[providers] database read failed", e);
    return (
      <p className="notice notice-fail">
        <strong>We can&apos;t load the provider list right now.</strong> Please try again in a minute.
      </p>
    );
  }
  return (
    <>
      <p className="muted">{providers.length} providers.</p>
      <ul className="ptable">
        {providers.map((p) => (
          <li key={p.slug}>
            <span className="pname">
              <a href={p.siteUrl} target="_blank" rel="noopener noreferrer">
                {p.name} <span aria-hidden="true">↗</span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </span>
            <span>{howPriced(p)}</span>
            <span className="pwhen">
              {p.lastCheckedAt ? checkedAgoLabel(now - Date.parse(p.lastCheckedAt)) : p.sources.length ? "No price checked yet" : "Not tracked"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function ProvidersPage() {
  return (
    <div className="prose" style={{ maxWidth: "none" }}>
      <h1>Providers</h1>
      <p style={{ maxWidth: "68ch" }}>
        Every provider we know of, how we get its prices, and when we last checked one. &ldquo;Link only&rdquo; providers
        appear on country pages as links, without a price. See <Link href="/how-prices-work">how prices work</Link>.
      </p>
      <Suspense fallback={<p className="muted">Loading providers…</p>}>
        <ProviderList />
      </Suspense>
    </div>
  );
}
