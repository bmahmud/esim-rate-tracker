import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { SITE_STATUS_LABEL, STATE_LABEL, ago, sourceLabel } from "@/lib/admin/labels";
import { listSites, openReviewCount, sourceState } from "@/lib/admin/store";
import { requestNow } from "@/lib/data/site";

export default function AdminHome() {
  return (
    <section>
      <h1 className="admin-h1">Sites</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Sites />
      </Suspense>
    </section>
  );
}

async function Sites() {
  await requireAdmin();
  const now = new Date(await requestNow());
  const [sites, reviews] = await Promise.all([listSites(), openReviewCount()]);
  const shown = sites.filter((s) => s.status === "active").length;
  return (
    <>
      <p className="admin-lede">
        {shown} of {sites.length} sites shown.{" "}
        {reviews > 0 ? (
          <Link href="/admin/review">
            {reviews} item{reviews === 1 ? "" : "s"} to review
          </Link>
        ) : (
          "Nothing to review."
        )}{" "}
        <Link href="/admin/sites/new">Add a site</Link>
      </p>
      <div className="atable-wrap">
        <table className="atable">
          <caption className="sr-only">All sites</caption>
          <thead>
            <tr>
              <th scope="col">Site</th>
              <th scope="col">On the site</th>
              <th scope="col">Price sources</th>
              <th scope="col">Prices</th>
              <th scope="col">Last checked</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((s) => {
              const prices = s.sources.reduce((n, x) => n + x.priceCount, 0);
              const last = s.sources.map((x) => x.lastCheckedAt).filter(Boolean).sort().at(-1) ?? null;
              const failing = s.sources.reduce((n, x) => n + x.failingCountries.length, 0);
              return (
                <tr key={s.slug} className={s.status === "removed" ? "muted" : ""}>
                  <th scope="row">
                    <Link href={`/admin/sites/${s.slug}`}>{s.name}</Link>
                    {s.openReviews > 0 && <span className="pill warn">{s.openReviews} to review</span>}
                  </th>
                  <td>{SITE_STATUS_LABEL[s.status]}</td>
                  <td>
                    {s.sources.length === 0 ? (
                      <span className="muted">Link only</span>
                    ) : (
                      <ul className="plain">
                        {s.sources.map((x) => (
                          <li key={x.id}>
                            {sourceLabel(x.kind, x.sourceRef)}: <span className={`state-${sourceState(x)}`}>{STATE_LABEL[sourceState(x)]}</span>
                            {x.publishException && <span className="muted small"> (not live-checked, owner exception)</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {failing > 0 && <span className="pill bad">{failing} failing</span>}
                  </td>
                  <td className="num">{prices}</td>
                  <td>{ago(last, now)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
