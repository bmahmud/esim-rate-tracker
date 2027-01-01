import { coverageText, dataLabel, unlimitedLimitsText, type MatchedOffer } from "@/lib/prices/match";
import type { Offer } from "@/lib/prices/offers";
import type { BuyLink } from "@/lib/site/buy-link";
import { daysLabel, money, perGb, priceDisplay } from "@/lib/site/format";
import { CompareToggle } from "./compare-toggle";

const SOURCE_NAMES: Record<string, string> = {
  esimdata: "esimdata.app",
  esimadvice: "eSIMAdvice",
  page: "the provider's page",
  manual: "a manual check",
  partner: "the provider's API",
};

export function features(o: Offer): string[] {
  const f: string[] = [];
  if (o.fiveG === true) f.push("5G");
  if (o.hotspot === true) f.push("Hotspot");
  if (o.hotspot === false) f.push("No hotspot");
  if (o.networks?.length) f.push(o.networks.slice(0, 3).join(", ") + (o.networks.length > 3 ? ` +${o.networks.length - 3}` : ""));
  return f;
}

export function BuyButton({ link, providerName }: { link: BuyLink; providerName: string }) {
  return (
    <>
      <a className="btn btn-primary" href={link.url} target="_blank" rel="noopener noreferrer">
        Buy on {providerName} <span aria-hidden="true">↗</span>
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      {link.kind === "via_esimdata" ? <span className="plan-fine">Link via esimdata.app, which may earn a commission.</span> : null}
      {link.kind === "home" ? <span className="plan-fine">Opens {providerName}&apos;s homepage.</span> : null}
    </>
  );
}

/** One plan in the list: real size and validity, price, check time and every warning in words. */
export function PlanRow({ o, countryName, link }: { o: MatchedOffer | Offer; countryName: string; link: BuyLink }) {
  const m = "match" in o ? o : null;
  const price = priceDisplay(o);
  const stale = o.freshness.state === "may_have_changed";
  const coverage = coverageText(o) ?? `${countryName} only`;
  const limits = unlimitedLimitsText(o);
  const gb = m ? perGb(m.usdPerGbMinor) : null;
  const feats = [...features(o), ...(gb ? [gb] : [])];
  const label = `${o.providerName} ${dataLabel(o)} for ${daysLabel(o.validityDays)}`;

  return (
    <li className={`plan${stale ? " stale" : ""}`}>
      <div className="plan-name">
        {m?.isLowest ? <span className="tag">Lowest price</span> : null}
        {o.providerName}
      </div>
      <div className="plan-price" aria-label={price.label}>
        {price.main}
        {price.original ? <span className="orig">{price.original}</span> : null}
      </div>
      <div className="plan-lines">
        <span className="real">
          {dataLabel(o)} · {daysLabel(o.validityDays)}
          {m ? ` · ${m.match === "exact" ? "Exact match" : "Covers your trip"}` : ""}
        </span>
        <span>{coverage}</span>
        {limits ? <span>{limits}</span> : null}
        {feats.length ? <span>{feats.join(" · ")}</span> : null}
        {o.coupon ? <span>Coupon, not included above: {o.coupon.text}</span> : null}
        {o.introOffer ? <span>{o.introOffer}</span> : null}
        {stale ? (
          <span className="mark">◷ May have changed · {o.freshness.label.toLowerCase()}</span>
        ) : (
          <span>{o.freshness.label}</span>
        )}
        {o.sourcesDisagree ? <span className="mark mark-stamp">⚠ Sources disagree: this is the most recent price</span> : null}
        {!o.liveChecked ? (
          <span>
            Price from {SOURCE_NAMES[o.sourceKind] ?? o.sourceKind}, not checked against {o.providerName}&apos;s site
          </span>
        ) : null}
      </div>
      {o.otherSources.length ? (
        <details className="other-sources">
          <summary>Other sources for this plan</summary>
          <ul>
            {o.otherSources.map((s, i) => (
              <li key={i}>
                {SOURCE_NAMES[s.sourceKind] ?? s.sourceKind}: <span className="num">{money(s.amountMinor, s.currency)}</span>, checked{" "}
                {new Date(s.checkedAt).toISOString().slice(0, 10)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="plan-buy">
        <BuyButton link={link} providerName={o.providerName} />
        {m ? <CompareToggle planId={o.planId} label={label} /> : null}
      </div>
      <p className="plan-fine">Final price is set on the provider&apos;s site.</p>
    </li>
  );
}
