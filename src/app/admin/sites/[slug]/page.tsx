import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { PageConfigFields, SourceFields, type PageConfigDefaults } from "@/components/admin/source-fields";
import { TestPanel } from "@/components/admin/test-panel";
import { requireAdmin } from "@/lib/admin/auth";
import { SITE_STATUS_LABEL, STATE_LABEL, ago, sourceLabel } from "@/lib/admin/labels";
import { getSite, recentPreviews, sourceState, type AdminSite, type AdminSource } from "@/lib/admin/store";
import { requestNow, siteCountries } from "@/lib/data/site";
import {
  addSourceAction, pageConfigAction, removeSourceAction, siteStatusAction, sourceEnabledAction, templateVerifiedAction, updateSiteAction,
} from "../../actions";
import { SiteFields } from "../site-fields";

export const metadata: Metadata = { title: "Site" };
// Tests run a source live (esimdata is read in slices at one request per 2 s).
export const maxDuration = 300;

export default function SitePage({ params, searchParams }: PageProps<"/admin/sites/[slug]">) {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <Body params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ params, searchParams }: Pick<PageProps<"/admin/sites/[slug]">, "params" | "searchParams">) {
  await requireAdmin();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const site = await getSite(slug);
  if (!site) notFound();
  const previews = await recentPreviews(slug);
  const now = new Date(await requestNow());
  const countries = siteCountries().map((c) => ({ code: c.code, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));
  const defaultCountry = site.countriesServed?.[0] ?? "JP";

  return (
    <section className="site-admin">
      <p>
        <Link href="/admin">← All sites</Link>
      </p>
      <h1 className="admin-h1">{site.name}</h1>
      {sp.saved === "1" && (
        <p className="notice" role="status">
          Saved. The site is hidden until you activate it or approve a price preview below.
        </p>
      )}
      <StatusBar site={site} />

      <h2 className="admin-h2">Price sources</h2>
      {site.sources.length === 0 && <p className="muted">No price source: shown as a link only.</p>}
      {site.sources.map((s) => (
        <SourceCard key={s.id} site={site} source={s} countries={countries} defaultCountry={defaultCountry} now={now} />
      ))}
      <details className="acard">
        <summary>Add another price source</summary>
        <ActionForm action={addSourceAction} submit="Add source">
          <input type="hidden" name="slug" value={site.slug} />
          <SourceFields allowNone={false} />
        </ActionForm>
      </details>

      <h2 className="admin-h2">Details</h2>
      <ActionForm action={updateSiteAction} submit="Save details">
        <SiteFields site={site} />
      </ActionForm>
      {site.countryUrlTemplate && (
        <div className="acard">
          <p>
            Country links: {site.templateVerified ? "confirmed, buy buttons open the country page." : "not confirmed, buy buttons don't use them."}
          </p>
          <ActionForm action={templateVerifiedAction} submit={site.templateVerified ? "Stop using country links" : "I checked: country links open the right page"} inline>
            <input type="hidden" name="slug" value={site.slug} />
            <input type="hidden" name="verified" value={site.templateVerified ? "no" : "yes"} />
          </ActionForm>
        </div>
      )}

      {previews.length > 0 && (
        <>
          <h2 className="admin-h2">Recent tests</h2>
          <ul className="plain alist">
            {previews.map((p) => (
              <li key={p.id}>
                {sourceLabel(p.kind, p.sourceRef)} · {p.countryCode} · {p.planCount} plan{p.planCount === 1 ? "" : "s"} · {ago(p.createdAt, now)}
                {p.approvedAt ? <span className="pill ok">approved</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function StatusBar({ site }: { site: AdminSite }) {
  const hasLiveSource = site.sources.some((s) => sourceState(s) === "live" || sourceState(s) === "manual");
  return (
    <div className="acard status-bar">
      <p>
        <strong>{SITE_STATUS_LABEL[site.status]}</strong>
        {site.status === "active" && !hasLiveSource && " as a link only (no price source is on)."}
        {site.status === "paused" && " on the public site."}
        {" "}
        <a href={site.siteUrl} target="_blank" rel="noopener noreferrer">
          {site.siteUrl} ↗
        </a>
      </p>
      <div className="abuttons">
        {/* One form that flips between show and hide, so its result message survives the switch. */}
        <ActionForm
          action={siteStatusAction}
          submit={site.status === "active" ? "Hide (pause)" : site.status === "removed" ? "Restore and show" : "Show on the site"}
          inline
        >
          <input type="hidden" name="slug" value={site.slug} />
          <input type="hidden" name="status" value={site.status === "active" ? "paused" : "active"} />
        </ActionForm>
        {site.status !== "removed" && (
          <ActionForm action={siteStatusAction} submit="Remove" inline confirm={`Remove ${site.name}? Its price history is kept and you can restore it.`}>
            <input type="hidden" name="slug" value={site.slug} />
            <input type="hidden" name="status" value="removed" />
          </ActionForm>
        )}
      </div>
    </div>
  );
}

function SourceCard({
  site, source: s, countries, defaultCountry, now,
}: { site: AdminSite; source: AdminSource; countries: { code: string; name: string }[]; defaultCountry: string; now: Date }) {
  const state = sourceState(s);
  const testable = s.kind === "esimdata" || s.kind === "esimadvice" || s.kind === "page";
  return (
    <div className="acard">
      <h3>
        {sourceLabel(s.kind, s.sourceRef)} <span className={`state-${state}`}>{STATE_LABEL[state]}</span>
        {s.role === "backup" && <span className="pill">backup</span>}
      </h3>
      <p className="muted small">
        {s.priceCount} current price{s.priceCount === 1 ? "" : "s"} · last checked {ago(s.lastCheckedAt, now)}
        {s.liveCheckNote && <> · {s.liveCheckNote}</>}
        {s.publishException && <> · Published without a live check (owner exception{s.publishException.reason ? `: ${s.publishException.reason}` : ""})</>}
      </p>
      {s.failingCountries.length > 0 && (
        <details className="problems">
          <summary className="err">Failing for {s.failingCountries.length} countr{s.failingCountries.length === 1 ? "y" : "ies"}</summary>
          <ul>
            {s.failingCountries.slice(0, 20).map((f) => (
              <li key={f.code}>
                {f.code}: {f.error} ({ago(f.at, now)})
              </li>
            ))}
          </ul>
        </details>
      )}
      {s.kind === "page" && s.sourceRef === "custom" && (
        <details>
          <summary>Page settings</summary>
          <ActionForm action={pageConfigAction} submit="Save settings (turns the source off until approved again)">
            <input type="hidden" name="source_id" value={s.id} />
            <PageConfigFields defaults={s.config as PageConfigDefaults} />
          </ActionForm>
        </details>
      )}
      {testable && (state === "draft" || state === "paused" || state === "live") && (
        <TestPanel slug={site.slug} sourceId={s.id} countries={countries} defaultCountry={defaultCountry} hasTemplate={!!site.countryUrlTemplate} />
      )}
      {s.kind === "manual" && (
        <p>
          <Link href={`/admin/prices?provider=${site.slug}`}>Enter or correct prices</Link>
        </p>
      )}
      <div className="abuttons">
        {s.enabled ? (
          <ActionForm action={sourceEnabledAction} submit="Pause source" inline>
            <input type="hidden" name="source_id" value={s.id} />
            <input type="hidden" name="enabled" value="no" />
          </ActionForm>
        ) : (
          (s.published || s.kind === "manual") && (
            <ActionForm action={sourceEnabledAction} submit="Turn back on" inline>
              <input type="hidden" name="source_id" value={s.id} />
              <input type="hidden" name="enabled" value="yes" />
            </ActionForm>
          )
        )}
        <ActionForm action={removeSourceAction} submit="Remove source" inline confirm="Remove this source? Its prices are hidden; history is kept.">
          <input type="hidden" name="source_id" value={s.id} />
        </ActionForm>
      </div>
    </div>
  );
}
