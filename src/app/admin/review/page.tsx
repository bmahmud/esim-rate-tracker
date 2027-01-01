import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { requireAdmin } from "@/lib/admin/auth";
import { REVIEW_HELP, REVIEW_KIND_LABEL, ago, moneyText } from "@/lib/admin/labels";
import { APPROVABLE, listReviews, type ReviewRow } from "@/lib/admin/store";
import { requestNow } from "@/lib/data/site";
import { reviewAction } from "../actions";

export const metadata: Metadata = { title: "Review" };

export default function ReviewPage({ searchParams }: PageProps<"/admin/review">) {
  return (
    <section>
      <h1 className="admin-h1">Review</h1>
      <p className="admin-lede">
        Prices the rules held back instead of publishing, and plans where sources disagree. Nothing here is on the site until you approve it.
      </p>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/admin/review">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const closed = sp.show === "closed";
  const [items, nowMs] = await Promise.all([listReviews(closed ? "closed" : "open"), requestNow()]);
  const now = new Date(nowMs);
  return (
    <>
      <p className="tabs">
        {closed ? <Link href="/admin/review">Open</Link> : <strong aria-current="page">Open</strong>} ·{" "}
        {closed ? <strong aria-current="page">Decided</strong> : <Link href="/admin/review?show=closed">Decided</Link>}
      </p>
      {items.length === 0 && <p className="muted">{closed ? "Nothing decided yet." : "Nothing to review."}</p>}
      {items.map((r) => (
        <Item key={r.id} r={r} now={now} />
      ))}
    </>
  );
}

function Details({ r }: { r: ReviewRow }) {
  const d = r.details as Record<string, unknown>;
  if (r.kind === "sources_disagree") {
    const shown = d.shown as { source?: string; amountMinor?: number; currency?: string; checkedAt?: string } | undefined;
    const others = (d.others ?? []) as { source?: string; sourceKind?: string; amountMinor?: number; currency?: string; checkedAt?: string }[];
    return (
      <ul className="plain">
        {shown && (
          <li>
            Shown: {shown.source} {moneyText(shown.amountMinor ?? 0, shown.currency ?? null)} (checked {shown.checkedAt?.slice(0, 16).replace("T", " ")} UTC)
          </li>
        )}
        {others.map((o, i) => (
          <li key={i}>
            Other: {o.source ?? o.sourceKind} {moneyText(o.amountMinor ?? 0, o.currency ?? null)}
            {o.checkedAt && ` (checked ${o.checkedAt.slice(0, 16).replace("T", " ")} UTC)`}
          </li>
        ))}
      </ul>
    );
  }
  if (r.kind === "plan_count_drop") {
    return (
      <p>
        {String(d.source)} returned {String(d.newCount)} plans; it had {String(d.previousCount)}.
      </p>
    );
  }
  if (r.kind === "rejected_plan") {
    const examples = (d.examples ?? []) as string[];
    return (
      <>
        <p>{String(d.count)} plan(s) from {String(d.source)} failed validation.</p>
        <ul className="small">{examples.slice(0, 5).map((e, i) => <li key={i}>{e}</li>)}</ul>
      </>
    );
  }
  const prev = d.previous as { amountMinor?: number; currency?: string; checkedAt?: string } | null | undefined;
  const next = d.next as { amountMinor?: number; currency?: string; checkedAt?: string; priceText?: string } | undefined;
  return (
    <p>
      {prev ? `Was ${moneyText(prev.amountMinor ?? 0, prev.currency ?? null)}` : "No earlier price"}
      {next && ` → now ${moneyText(next.amountMinor ?? 0, next.currency ?? null)} (source text "${next.priceText}")`}
    </p>
  );
}

function Item({ r, now }: { r: ReviewRow; now: Date }) {
  const held = r.heldChecks.filter((c) => c.status === "held").length;
  return (
    <article className="acard">
      <h2 className="admin-h3">
        {REVIEW_KIND_LABEL[r.kind] ?? r.kind}
        {r.status !== "open" && <span className={`pill ${r.status === "approved" ? "ok" : ""}`}>{r.status}</span>}
      </h2>
      <p className="muted small">
        {r.provider ? <Link href={`/admin/sites/${r.provider}`}>{r.providerName ?? r.provider}</Link> : "—"}
        {r.country && ` · ${r.country}`}
        {r.planName && ` · ${r.planName}`} · first seen {ago(r.createdAt, now)}
        {r.lastSeenAt !== r.createdAt && `, last seen ${ago(r.lastSeenAt, now)}`}
      </p>
      <Details r={r} />
      {held > 0 && <p className="small">{held} held price{held === 1 ? "" : "s"} waiting.</p>}
      {r.status === "open" ? (
        <>
          <p className="muted small">{REVIEW_HELP[r.kind]}</p>
          <ActionForm action={reviewAction} submit="Decide" className="review-form">
            <input type="hidden" name="review_id" value={r.id} />
            <fieldset className="afield-set plain">
              <legend className="sr-only">Decision</legend>
              {APPROVABLE.has(r.kind) && held > 0 && (
                <label className="check">
                  <input type="radio" name="decision" value="approve" required /> Approve: publish the held price{held === 1 ? "" : "s"}
                </label>
              )}
              {held > 0 && (
                <label className="check">
                  <input type="radio" name="decision" value="reject" required /> Reject: keep {held === 1 ? "it" : "them"} off the site
                </label>
              )}
              <label className="check">
                <input type="radio" name="decision" value="resolve" required /> Mark resolved{held > 0 ? " (held prices stay unpublished)" : ""}
              </label>
            </fieldset>
            <label className="afield">
              <span>Note (optional)</span>
              <input name="note" maxLength={500} />
            </label>
          </ActionForm>
        </>
      ) : (
        <p className="muted small">
          {r.status} by {r.resolvedBy ?? "—"} {ago(r.resolvedAt, now)}
          {r.note && `: ${r.note}`}
        </p>
      )}
    </article>
  );
}
