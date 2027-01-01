import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { CheckedAtField } from "@/components/admin/checked-at-field";
import { requireAdmin } from "@/lib/admin/auth";
import { freshnessLabel, minorToDecimal, moneyText } from "@/lib/admin/labels";
import { listPrices, listSites, manualPrice, type ManualPriceRow } from "@/lib/admin/store";
import { requestNow, siteCountries } from "@/lib/data/site";
import { confirmManualPriceAction, saveManualPriceAction } from "../actions";

export const metadata: Metadata = { title: "Prices" };

export default function PricesPage({ searchParams }: PageProps<"/admin/prices">) {
  return (
    <section>
      <h1 className="admin-h1">Manual prices</h1>
      <p className="admin-lede">
        Enter a price you read on the provider&apos;s own page, with its link and when you checked. Manual prices follow the same rules as the rest: after 72 hours
        they show &ldquo;May have changed&rdquo; and can&apos;t win Lowest price, and after 7 days they are hidden. Re-check them with &ldquo;Still correct&rdquo;.
      </p>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/admin/prices">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const editId = Number(sp.edit);
  const [sites, prices, editing, nowMs] = await Promise.all([
    listSites(),
    listPrices({ manualOnly: true, limit: 300 }),
    Number.isSafeInteger(editId) && editId > 0 ? manualPrice(editId) : Promise.resolve(null),
    requestNow(),
  ]);
  const now = new Date(nowMs);
  const providers = sites.filter((s) => s.status !== "removed");
  const provider = editing?.provider ?? (typeof sp.provider === "string" ? sp.provider : "");
  const countries = siteCountries();

  return (
    <>
      <h2 className="admin-h2" id="form">{editing ? `Correct: ${editing.providerName}, ${editing.name}` : "Add a price"}</h2>
      {editing && (
        <p className="muted">
          Saving with the same data, days and coverage replaces this price (the old one stays in history). <Link href="/admin/prices">Add a new one instead</Link>
        </p>
      )}
      <ActionForm action={saveManualPriceAction} submit="Save price" buttonClass="btn btn-primary" key={editing?.planId ?? "new"}>
        <div className="agrid">
          <label className="afield">
            <span>Provider</span>
            <select name="provider" required defaultValue={provider}>
              <option value="" disabled>
                Choose…
              </option>
              {providers.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="afield">
            <span>Country</span>
            <select name="country" required defaultValue={editing?.country ?? ""}>
              <option value="" disabled>
                Choose…
              </option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="afield">
            <span>Data</span>
            <input name="data" required defaultValue={editing?.dataText ?? ""} placeholder='"5 GB", "1 GB per day" or "Unlimited"' />
          </label>
          <label className="afield">
            <span>Days</span>
            <input name="days" type="number" min={1} max={3650} required defaultValue={editing?.days} inputMode="numeric" />
          </label>
          <label className="afield">
            <span>Price (list price, not a coupon price)</span>
            <input name="price" required defaultValue={editing ? minorToDecimal(editing.amountMinor, editing.currency) : ""} inputMode="decimal" placeholder="8.50" />
          </label>
          <label className="afield">
            <span>Currency</span>
            <input name="currency" required maxLength={3} defaultValue={editing?.currency ?? "USD"} autoCapitalize="characters" />
          </label>
          <label className="afield span2">
            <span>Where you read it (the provider&apos;s page)</span>
            <input name="source_url" type="url" required defaultValue={editing?.sourceUrl ?? ""} />
          </label>
          <CheckedAtField />
          <label className="afield">
            <span>Price exactly as shown (optional)</span>
            <input name="price_text" defaultValue={editing && !editing.priceText.startsWith("Entered by owner") ? editing.priceText : ""} placeholder="US$8.50" />
          </label>
          <label className="afield">
            <span>Plan name (optional)</span>
            <input name="plan_name" defaultValue={editing?.name ?? ""} />
          </label>
          <label className="afield">
            <span>Covers</span>
            <select name="scope" defaultValue={editing?.scope ?? "country"}>
              <option value="country">Just that country</option>
              <option value="regional">A region</option>
              <option value="global">Global</option>
            </select>
          </label>
          <label className="afield">
            <span>Countries covered (regional or global)</span>
            <input name="countries_covered" type="number" min={1} max={300} defaultValue={editing?.countriesCovered ?? ""} />
          </label>
          <label className="afield">
            <span>Coverage name (regional or global)</span>
            <input name="coverage_label" defaultValue={editing?.coverageLabel ?? ""} placeholder="e.g. Europe 42" />
          </label>
          <YesNo name="five_g" label="5G" value={editing?.fiveG ?? null} />
          <YesNo name="hotspot" label="Hotspot" value={editing?.hotspot ?? null} />
          <label className="afield">
            <span>Buy link for this plan (optional)</span>
            <input name="buy_url" type="url" defaultValue={editing?.buyUrl ?? ""} />
          </label>
          <label className="afield">
            <span>Coupon code (optional; shown separately, never ranked)</span>
            <input name="coupon_code" defaultValue={editing?.coupon?.code ?? ""} />
          </label>
          <label className="afield">
            <span>Coupon text (optional)</span>
            <input name="coupon_text" defaultValue={editing?.coupon?.text ?? ""} placeholder="10% off with code X" />
          </label>
          <label className="afield">
            <span>Trial or new-customer offer (optional; listed separately)</span>
            <input name="intro_offer" defaultValue={editing?.introOffer ?? ""} />
          </label>
        </div>
      </ActionForm>

      <h2 className="admin-h2">Manual prices ({prices.length})</h2>
      {prices.length === 0 ? <p className="muted">None yet.</p> : <PriceTable prices={prices} now={now} />}
    </>
  );
}

function YesNo({ name, label, value }: { name: string; label: string; value: boolean | null }) {
  return (
    <label className="afield">
      <span>{label}</span>
      <select name={name} defaultValue={value === null ? "" : value ? "yes" : "no"}>
        <option value="">Not stated</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </label>
  );
}

function PriceTable({ prices, now }: { prices: ManualPriceRow[]; now: Date }) {
  return (
    <div className="atable-wrap">
      <table className="atable">
        <caption className="sr-only">Manual prices</caption>
        <thead>
          <tr>
            <th scope="col">Provider</th>
            <th scope="col">Country</th>
            <th scope="col">Plan</th>
            <th scope="col">Price</th>
            <th scope="col">Checked</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {prices.map((p) => {
            const f = freshnessLabel(p.checkedAt, now);
            return (
              <tr key={p.planId}>
                <td>{p.providerName}</td>
                <td>{p.country}</td>
                <td>
                  {p.dataText} · {p.days} d{p.scope !== "country" && ` · ${p.coverageLabel ?? `${p.countriesCovered} countries`}`}
                </td>
                <td className="num">
                  <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {moneyText(p.amountMinor, p.currency)}
                  </a>
                </td>
                <td className={`tone-${f.tone}`}>{f.text}</td>
                <td>
                  <div className="abuttons">
                    <ActionForm action={confirmManualPriceAction} submit="Still correct" inline>
                      <input type="hidden" name="plan_id" value={p.planId} />
                    </ActionForm>
                    <Link href={`/admin/prices?edit=${p.planId}#form`}>Correct</Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
