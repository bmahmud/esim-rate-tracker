import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportForm } from "@/components/admin/import-form";
import { requireAdmin } from "@/lib/admin/auth";
import { PRICE_COLUMNS, SITE_COLUMNS } from "@/lib/admin/forms";

export const metadata: Metadata = { title: "Import / export" };

export default function DataPage() {
  return (
    <section>
      <h1 className="admin-h1">Import and export</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Body />
      </Suspense>
    </section>
  );
}

async function Body() {
  await requireAdmin();
  return (
    <>
      <h2 className="admin-h2">Export (CSV)</h2>
      <ul className="plain alist">
        <li>
          <a href="/admin/export/sites" download>
            Sites
          </a>{" "}
          <span className="muted small">: every site, its price sources and page settings.</span>
        </li>
        <li>
          <a href="/admin/export/prices" download>
            Manual prices
          </a>{" "}
          <span className="muted small">: edit and import back.</span>
        </li>
        <li>
          <a href="/admin/export/all-prices" download>
            All current prices
          </a>{" "}
          <span className="muted small">: every source, for checking. For your own use: source data isn&apos;t ours to republish.</span>
        </li>
      </ul>

      <h2 className="admin-h2">Import</h2>
      <p className="admin-lede">
        Every row is checked first; nothing is imported unless all rows are valid. Imported prices are saved as manual prices, so each row needs the page you read
        it on and when you checked. Prices exported from esimdata, eSIMAdvice or page readers are refused: they come from their source. Imported sites arrive hidden,
        and new API or page sources stay off until you test and approve them.
      </p>
      <ImportForm />
      <details className="acard">
        <summary>Columns</summary>
        <p className="small">
          <strong>Manual prices:</strong> <code>{PRICE_COLUMNS.join(",")}</code>. Required: provider (short name), country (two-letter code), data (&ldquo;5 GB&rdquo;,
          &ldquo;1 GB per day&rdquo;, &ldquo;Unlimited&rdquo;), days, price (list price, e.g. 8.50), currency, source_url, checked_at (2027-01-01, or 2027-01-01T14:30:00Z).
          five_g and hotspot: yes, no or blank.
        </p>
        <p className="small">
          <strong>Sites:</strong> <code>{SITE_COLUMNS.join(",")}</code>. Required: slug, name, site_url. sources: e.g. <code>esimdata:airalo; manual:owner</code>.
        </p>
      </details>
    </>
  );
}
