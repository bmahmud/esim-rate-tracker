import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ago, sourceLabel } from "@/lib/admin/labels";
import { listRuns, listSourceErrors } from "@/lib/admin/store";
import { requestNow } from "@/lib/data/site";

export const metadata: Metadata = { title: "Refresh log" };

const TRIGGER: Record<string, string> = { cron: "Daily", manual: "Manual", on_demand: "Visitor" };
const STATUS: Record<string, string> = { running: "Running", done: "Done", partial: "Done with errors", failed: "Failed" };

export default function LogPage() {
  return (
    <section>
      <h1 className="admin-h1">Refresh log</h1>
      <p className="admin-lede">The daily refresh runs at 05:00 UTC. A failed source never erases or re-dates old prices: they keep their real check time and age out.</p>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Body />
      </Suspense>
    </section>
  );
}

async function Body() {
  await requireAdmin();
  const [runs, errors, nowMs] = await Promise.all([listRuns(), listSourceErrors(), requestNow()]);
  const now = new Date(nowMs);
  return (
    <>
      <h2 className="admin-h2">Sources failing now ({errors.length})</h2>
      {errors.length === 0 ? (
        <p className="muted">No enabled source is failing.</p>
      ) : (
        <div className="atable-wrap">
          <table className="atable">
            <caption className="sr-only">Failing sources</caption>
            <thead>
              <tr>
                <th scope="col">Site</th>
                <th scope="col">Source</th>
                <th scope="col">Country</th>
                <th scope="col">Error</th>
                <th scope="col">Tried</th>
                <th scope="col">Last worked</th>
              </tr>
            </thead>
            <tbody>
              {errors.map((e, i) => (
                <tr key={i}>
                  <td>
                    <Link href={`/admin/sites/${e.provider}`}>{e.provider}</Link>
                  </td>
                  <td>{sourceLabel(e.kind, e.sourceRef)}</td>
                  <td>{e.country}</td>
                  <td className="wrap-any">{e.error}</td>
                  <td>{ago(e.attemptAt, now)}</td>
                  <td>{ago(e.lastSuccessAt, now)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="admin-h2">Recent runs</h2>
      {runs.length === 0 ? (
        <p className="muted">No runs yet.</p>
      ) : (
        <div className="atable-wrap">
          <table className="atable">
            <caption className="sr-only">Recent refresh runs</caption>
            <thead>
              <tr>
                <th scope="col">Started</th>
                <th scope="col">Kind</th>
                <th scope="col">Status</th>
                <th scope="col">Countries</th>
                <th scope="col">Errors</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.startedAt.slice(0, 16).replace("T", " ")} UTC
                    <span className="muted small"> ({ago(r.startedAt, now)})</span>
                  </td>
                  <td>{TRIGGER[r.trigger] ?? r.trigger}</td>
                  <td>
                    {STATUS[r.status] ?? r.status}
                    {r.status === "running" && r.inProgress && <span className="muted small"> · on {r.inProgress}</span>}
                  </td>
                  <td>
                    {r.done} done{r.queued ? `, ${r.queued} to go` : ""}
                    {r.failedCountries.length > 0 && <span className="muted small"> · sources failed in {r.failedCountries.slice(0, 8).join(", ")}{r.failedCountries.length > 8 ? "…" : ""}</span>}
                  </td>
                  <td className="wrap-any">
                    {r.errors.length === 0 ? (
                      <span className="muted">None</span>
                    ) : (
                      <details>
                        <summary>{r.errors.length}</summary>
                        <ul className="small">
                          {r.errors.map((e, i) => (
                            <li key={i}>{e}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
