import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Filters } from "@/components/filters";
import { BuyButton, features, PlanRow } from "@/components/plan-row";
import { PriceGrid } from "@/components/price-grid";
import { RefreshControl } from "@/components/refresh-control";
import { loadCountryOffers } from "@/lib/data/offers";
import { countryBySlug, loadCountryStatus, loadProviders, siteCountries, type SiteCountry, type SiteProvider } from "@/lib/data/site";
import { checkedAgoLabel } from "@/lib/prices/freshness";
import { dataLabel, matchOffers, priceGrid } from "@/lib/prices/match";
import type { Offer } from "@/lib/prices/offers";
import { countryRefreshDue } from "@/lib/site/country-state";
import { buyLink, countryPageUrl } from "@/lib/site/buy-link";
import { activeFilterCount, choicesQuery, filtersOf, parseChoices, SORTS, type Choices } from "@/lib/site/choices";
import { dataChoiceLabel, daysLabel, priceDisplay } from "@/lib/site/format";

const PAGE_SIZE = 25;

export function generateStaticParams() {
  return siteCountries().map((c) => ({ country: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/esim/[country]">): Promise<Metadata> {
  const c = countryBySlug((await params).country);
  if (!c) return { title: "Country not found" };
  return {
    title: `eSIM prices for ${c.name}`,
    description: `Compare eSIM prices for ${c.name}: every provider's current list price, cheapest first, with the time each price was checked.`,
  };
}

export default async function CountryPage({ params, searchParams }: PageProps<"/esim/[country]">) {
  const country = countryBySlug((await params).country);
  if (!country) notFound();
  return (
    <>
      <div className="country-top">
        <Link className="back" href="/">
          ← Search another country
        </Link>
        <h1 className="country-name">{country.name}</h1>
      </div>
      <Suspense fallback={<CountryLoading />}>
        <CountryBody country={country} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function CountryLoading() {
  return (
    <div className="country-grid">
      <div className="grid-col">
        <p className="country-meta">Loading prices…</p>
        <div style={{ height: 16 }} />
        <PriceGrid grid={null} choices={parseChoices({})} loading />
      </div>
    </div>
  );
}

function linkInfo(c: SiteCountry) {
  return { code: c.code, slug: c.slug, sourceSlugs: c.sourceSlugs };
}

async function CountryBody({ country, searchParams }: { country: SiteCountry; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const choices = parseChoices(await searchParams);
  // Prices age by the minute: always render this part for the real request.
  await connection();
  const now = new Date();

  let offers: Offer[];
  let providers: SiteProvider[];
  let status: Awaited<ReturnType<typeof loadCountryStatus>>;
  try {
    [offers, providers, status] = await Promise.all([loadCountryOffers(country.code, now), loadProviders(), loadCountryStatus(country.code)]);
  } catch (e) {
    console.error(`[country ${country.code}] database read failed`, e);
    return (
      <p className="notice notice-fail">
        <strong>We can&apos;t load prices right now.</strong> Please try again in a minute.
      </p>
    );
  }

  const byProvider = new Map(providers.map((p) => [p.slug, p]));
  const filters = filtersOf(choices);
  const grid = priceGrid(offers, filters);
  const { results, payg, intro } = matchOffers(offers, { ...filters, data: choices.data, days: choices.days, sort: choices.sort });
  const shown = choices.all ? results : results.slice(0, PAGE_SIZE);

  const visible = offers.filter((o) => o.freshness.state !== "hidden");
  const withPrices = new Set(visible.map((o) => o.providerSlug));
  const newest = visible.reduce<string | null>((a, o) => (!a || o.checkedAt > a ? o.checkedAt : a), null);
  const staleShare = visible.length ? visible.filter((o) => o.freshness.state !== "fresh").length / visible.length : 0;
  const link = (o: Offer | null, slug: string) => {
    const p = byProvider.get(slug);
    return p ? buyLink(o, p, linkInfo(country)) : { url: "#", kind: "home" as const };
  };

  const filterProviders = [...withPrices]
    .map((slug) => ({ slug, name: byProvider.get(slug)?.name ?? slug }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const noPrice = providers.filter((p) => !withPrices.has(p.slug) && (!p.countriesServed || p.countriesServed.includes(country.code)));
  const compare = choices.compare.map((id) => results.find((r) => r.planId === id) ?? offers.find((o) => o.planId === id)).filter((o): o is Offer => !!o);

  const heading =
    choices.data || choices.days
      ? [choices.data ? dataChoiceLabel(choices.data) : "Any size", choices.days ? daysLabel(choices.days) : "any length"].join(" · ")
      : "All plans";

  return (
    <>
      <div className="country-top" style={{ marginTop: -8 }}>
        <p className="country-meta">
          {withPrices.size
            ? `Prices from ${withPrices.size} provider${withPrices.size === 1 ? "" : "s"}${newest ? ` · newest ${checkedAgoLabel(now.getTime() - Date.parse(newest)).toLowerCase()}` : ""}`
            : "No prices stored yet"}
        </p>
        <RefreshControl
          code={country.code}
          countryName={country.name}
          lastRefreshedAt={status.lastRefreshedAt}
          lastAttemptAt={status.lastRefreshAttemptAt}
          auto={countryRefreshDue(status.lastRefreshedAt, visible.length, now)}
        />
        {status.failedSources.length ? (
          <p className="notice notice-fail">
            <strong>⚠ Couldn&apos;t reach {status.failedSources.map((f) => f.providerName).join(", ")} on the last check.</strong> Their
            earlier prices, if any, are shown with their real check time.
          </p>
        ) : null}
        {staleShare > 0.5 ? (
          <p className="notice">Most prices here are over 3 days old and may have changed. They can&apos;t win &ldquo;Lowest price&rdquo;.</p>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <p className="notice" style={{ marginBottom: 20 }}>
          We have no prices for {country.name} yet. We&apos;re checking now; this takes about two minutes. The provider links below
          still work.
        </p>
      ) : null}

      <div className="country-grid">
        <div className="grid-col">
          <PriceGrid grid={grid} choices={choices} />
        </div>

        <section id="plans" aria-labelledby="plans-h" style={{ scrollMarginTop: 16 }}>
          <div className="perf" aria-hidden="true" />
          <div className="list-head">
            <h2 id="plans-h">
              {heading}
              <span className="count">
                {results.length} plan{results.length === 1 ? "" : "s"} {choices.data || choices.days ? "fit" : "found"}
              </span>
            </h2>
          </div>
          <Filters
            data={choices.data}
            days={choices.days}
            compare={choices.compare}
            exact={choices.exact}
            single={choices.single}
            fiveG={choices.fiveG}
            hotspot={choices.hotspot}
            sort={choices.sort}
            selectedProviders={choices.providers}
            providers={filterProviders}
            sorts={SORTS}
            activeCount={activeFilterCount(choices)}
          />
          {results.length === 0 ? (
            <p className="notice">
              {activeFilterCount(choices) ? "No plans match these filters." : visible.length ? "No plan covers this size and trip length." : "No plans yet."}
            </p>
          ) : (
            <ul className="plans">
              {shown.map((o) => (
                <PlanRow key={o.planId} o={o} countryName={country.name} link={link(o, o.providerSlug)} />
              ))}
            </ul>
          )}
          {results.length > shown.length ? (
            <p className="more">
              <Link className="btn" href={`${choicesQuery(choices, { all: true })}#plans`} scroll={false}>
                Show all {results.length} plans
              </Link>
            </p>
          ) : null}

          {intro.length ? (
            <section className="section" aria-labelledby="intro-h">
              <h2 id="intro-h">Trials and new-customer offers</h2>
              <p>Listed separately and never counted as the lowest price.</p>
              <ul className="plans">
                {intro.map((o) => (
                  <PlanRow key={o.planId} o={o} countryName={country.name} link={link(o, o.providerSlug)} />
                ))}
              </ul>
            </section>
          ) : null}

          {payg.length ? (
            <section className="section" aria-labelledby="payg-h">
              <h2 id="payg-h">Pay as you go</h2>
              <p>Charged by use, not a fixed bundle, so they aren&apos;t ranked with the plans above.</p>
              <ul className="plans">
                {payg.map((o) => (
                  <PlanRow key={o.planId} o={o} countryName={country.name} link={link(o, o.providerSlug)} />
                ))}
              </ul>
            </section>
          ) : null}

          {noPrice.length ? (
            <section className="section" aria-labelledby="noprice-h">
              <h2 id="noprice-h">Other providers</h2>
              <p>We have no current price from these for {country.name}. Check on their sites.</p>
              <ul className="link-list">
                {noPrice.map((p) => {
                  const url = countryPageUrl(p, linkInfo(country)) ?? p.siteUrl;
                  return (
                    <li key={p.slug}>
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        Check on {p.name} <span aria-hidden="true">↗</span>
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                      <span className="why">
                        {p.linkOnlyNote ?? (p.sources.length ? "No price checked in the last 7 days." : "Price not tracked.")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </section>
      </div>

      {compare.length ? <CompareTray offers={compare} choices={choices} country={country} link={link} /> : null}
    </>
  );
}

function CompareTray({
  offers,
  choices,
  country,
  link,
}: {
  offers: Offer[];
  choices: Choices;
  country: SiteCountry;
  link: (o: Offer | null, slug: string) => ReturnType<typeof buyLink>;
}) {
  const rows: [string, (o: Offer) => React.ReactNode][] = [
    ["Price", (o) => priceDisplay(o).label],
    ["Data", (o) => dataLabel(o)],
    ["Validity", (o) => daysLabel(o.validityDays)],
    ["Coverage", (o) => (o.scope === "country" ? `${country.name} only` : (o.coverageLabel ?? "Regional"))],
    ["Features", (o) => features(o).join(" · ") || "Not stated"],
    ["Checked", (o) => (o.freshness.state === "fresh" ? o.freshness.label : `May have changed · ${o.freshness.label.toLowerCase()}`)],
    ["", (o) => <BuyButton link={link(o, o.providerSlug)} providerName={o.providerName} />],
  ];
  return (
    <section className="compare-tray" aria-labelledby="compare-h">
      <div className="compare-bar">
        <h2 id="compare-h" style={{ fontSize: 17 }}>
          Compare ({offers.length} of 3)
        </h2>
        <Link href={`${choicesQuery(choices, { compare: [] })}#plans`} scroll={false}>
          Clear comparison
        </Link>
      </div>
      <div className="compare-table-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <td />
              {offers.map((o) => (
                <th scope="col" key={o.planId}>
                  {o.providerName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label || "buy"}>
                <th scope="row">{label}</th>
                {offers.map((o) => (
                  <td key={o.planId}>{cell(o)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
