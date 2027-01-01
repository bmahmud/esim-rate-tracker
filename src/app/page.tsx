import { cacheLife } from "next/cache";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CountrySearch } from "@/components/country-search";
import { loadFromPrices, popularCountries, siteCountries } from "@/lib/data/site";
import { flagEmoji, money } from "@/lib/site/format";

async function fromPrices(codes: string[]): Promise<Record<string, number>> {
  "use cache";
  cacheLife("minutes");
  return loadFromPrices(codes, new Date());
}

function Board({ prices }: { prices: Record<string, number> | null }) {
  return (
    <ul className="board">
      {popularCountries().map((c) => (
        <li key={c.code}>
          <Link href={`/esim/${c.slug}`}>
            <span aria-hidden="true">{flagEmoji(c.code)}</span>
            <span className="bn">{c.name}</span>
            {prices?.[c.code] !== undefined ? (
              <span className="from">
                from <b className="num">{money(prices[c.code], "USD")}</b>
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function BoardWithPrices() {
  await connection();
  let prices: Record<string, number> | null = null;
  try {
    prices = await fromPrices(popularCountries().map((c) => c.code));
  } catch (e) {
    console.error("[home] from prices unavailable", e);
  }
  return <Board prices={prices} />;
}

export default function Home() {
  const countries = siteCountries().map(({ code, name, slug, aliases, popular }) => ({ code, name, slug, aliases, popular }));
  return (
    <div className="home">
      <section aria-labelledby="where">
        <h1 id="where">Where are you going?</h1>
        <p className="home-lede">
          Pick a country, a data size and a trip length. See what each eSIM provider charges, cheapest first, and when
          every price was checked.
        </p>
        <CountrySearch countries={countries} />
      </section>
      <section className="popular" aria-labelledby="popular">
        <h2 id="popular">Popular destinations</h2>
        <Suspense fallback={<Board prices={null} />}>
          <BoardWithPrices />
        </Suspense>
        <p className="muted" style={{ fontSize: 14, marginTop: 10 }}>
          &ldquo;From&rdquo; prices count only plans of 1 GB or more, checked in the last 72 hours, where our sources agree.
        </p>
      </section>
    </div>
  );
}
