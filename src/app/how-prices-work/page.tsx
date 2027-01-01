import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How prices work",
  description: "Where our eSIM prices come from, how often they are checked, the rules that keep them honest, and their limits.",
};

export default function HowPricesWork() {
  return (
    <article className="prose">
      <h1>How prices work</h1>
      <p>
        We compare eSIM prices. We sell nothing, take no payments and add no fees. Every price shows when it was checked, and
        the &ldquo;Buy&rdquo; button takes you to the provider, where the final price is set.
      </p>

      <h2>Where prices come from</h2>
      <ul>
        <li>
          <a href="https://esimdata.app" rel="noopener noreferrer">
            esimdata.app
          </a>
          , our main source, which collects plans from many providers.
        </li>
        <li>
          <a href="https://esimadvice.com" rel="noopener noreferrer">
            eSIMAdvice
          </a>
          , used for some providers and to cross-check others. Its data is shared under{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer">
            CC BY 4.0
          </a>
          .
        </li>
        <li>A few providers&apos; own websites, read politely (one request every two seconds, following their robots rules).</li>
      </ul>
      <p>
        Before a source&apos;s prices are shown, we compare several of them with the provider&apos;s live website. Providers we
        can&apos;t check that way are shown as links only, unless the site owner decided otherwise; those prices are labelled
        &ldquo;not checked against the provider&apos;s site&rdquo;. The <Link href="/providers">provider list</Link> shows how
        each one is priced.
      </p>

      <h2>When prices are checked</h2>
      <ul>
        <li>Every day for the 40 most popular destinations and any country someone searched in the last 14 days.</li>
        <li>
          When you open a country whose prices are more than a day old, we check again in the background and update the page when
          done. &ldquo;Check prices again&rdquo; does the same, at most once per country per hour.
        </li>
        <li>A failed check never changes the time shown on older prices. They keep their real check time and age out.</li>
      </ul>

      <h2>The rules</h2>
      <ul>
        <li>We show the provider&apos;s current list price. Coupons are shown separately and never used for ranking.</li>
        <li>Prices in other currencies are converted with the European Central Bank&apos;s daily rate and shown as &ldquo;about $2.90 (€2.49)&rdquo;. The original price is always shown too.</li>
        <li>Checked up to 72 hours ago: shown normally.</li>
        <li>Checked 3 to 7 days ago: marked &ldquo;May have changed&rdquo; and never called the lowest price.</li>
        <li>Older than 7 days: hidden. You&apos;ll see a link to check on the provider&apos;s site instead.</li>
        <li>If two sources differ by more than 5% for the same plan, we show the most recent one, mark it &ldquo;Sources disagree&rdquo; and send it for review.</li>
        <li>Prices of zero or less, changes of more than 40% and missing currencies are held for review, not shown.</li>
        <li>Free trials, new-customer offers and pay-as-you-go plans are listed separately and never ranked.</li>
      </ul>

      <h2>Matching your trip</h2>
      <p>
        A plan fits if it has at least the data and at least the days you asked for, so a 5 GB, 30-day plan fits a 5-day trip.
        Each result says &ldquo;Exact match&rdquo; or &ldquo;Covers your trip&rdquo;, and always shows the plan&apos;s real size
        and length. Regional and global plans that include the country are shown with their coverage.
      </p>

      <h2>Limits</h2>
      <ul>
        <li>Providers change prices and run sales without notice. The provider&apos;s site always has the final price.</li>
        <li>Some providers don&apos;t publish prices we can read reliably. They appear as links only.</li>
        <li>A few currencies have no European Central Bank rate. Those prices are shown in their own currency and not ranked.</li>
        <li>Buy links go to the provider&apos;s country page where we&apos;ve confirmed it. Otherwise they may go through esimdata.app, which may earn a commission (we say so beside the button), or to the provider&apos;s homepage.</li>
      </ul>
    </article>
  );
}
