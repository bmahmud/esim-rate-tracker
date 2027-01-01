"use client";

import { useState } from "react";

export type PageConfigDefaults = {
  mode?: string; currency?: string; scope?: string; item?: string; price?: string; data?: string; validity?: string; name?: string; exclude?: string;
};

const KINDS: { value: string; label: string; hint: string }[] = [
  { value: "esimdata", label: "esimdata", hint: "Prices from esimdata.app. Give the provider's name there, as in esimdata.app/providers." },
  { value: "esimadvice", label: "eSIMAdvice", hint: "Prices from eSIMAdvice (list price, coupons removed). Give the provider's name there." },
  { value: "page", label: "Provider's page", hint: "Read prices from the provider's own country pages (uses the country URL template)." },
  { value: "manual", label: "Manual", hint: "You enter prices by hand on the Prices page, with a source link and check time." },
  { value: "none", label: "Link only", hint: "No prices: the site is listed with a link." },
];

/** Price source choice for a site. Field names match parseSource / parsePageConfig. */
export function SourceFields({ allowNone = true, defaultKind = "esimdata" }: { allowNone?: boolean; defaultKind?: string }) {
  const [kind, setKind] = useState(defaultKind);
  const kinds = allowNone ? KINDS : KINDS.filter((k) => k.value !== "none");
  return (
    <fieldset className="afield-set">
      <legend>Price source</legend>
      <div className="achoices">
        {kinds.map((k) => (
          <label key={k.value} className="check">
            <input type="radio" name="source_kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} />
            {k.label}
          </label>
        ))}
      </div>
      <p className="muted small">{kinds.find((k) => k.value === kind)?.hint}</p>
      {(kind === "esimdata" || kind === "esimadvice") && (
        <label className="afield">
          <span>Name on {kind === "esimdata" ? "esimdata" : "eSIMAdvice"}</span>
          <input name="source_ref" required pattern="[a-z0-9][a-z0-9._\-]*" placeholder="e.g. airalo" autoCapitalize="none" spellCheck={false} />
        </label>
      )}
      {kind === "page" && <PageConfigFields />}
    </fieldset>
  );
}

export function PageConfigFields({ defaults = {} }: { defaults?: PageConfigDefaults }) {
  const [mode, setMode] = useState(defaults.mode ?? "jsonld");
  return (
    <div className="agrid">
      <p className="muted small span2">
        First check the site&apos;s terms and robots.txt allow reading prices; the reader checks robots.txt itself and never gets past bot protection.
        Struck-through &ldquo;was&rdquo; prices are removed before reading, and a plan it can&apos;t read clearly is skipped.
      </p>
      <fieldset className="span2 afield-set plain">
        <legend>How to read the page</legend>
        <label className="check">
          <input type="radio" name="page_mode" value="jsonld" checked={mode === "jsonld"} onChange={() => setMode("jsonld")} />
          Structured data (JSON-LD offers)
        </label>
        <label className="check">
          <input type="radio" name="page_mode" value="css" checked={mode === "css"} onChange={() => setMode("css")} />
          CSS selectors
        </label>
      </fieldset>
      <label className="afield">
        <span>Currency the page shows</span>
        <input name="page_currency" required defaultValue={defaults.currency ?? "USD"} maxLength={3} pattern="[A-Za-z]{3}" autoCapitalize="characters" />
      </label>
      <label className="afield">
        <span>Plans cover</span>
        <select name="page_scope" defaultValue={defaults.scope ?? "country"}>
          <option value="country">Just that country</option>
          <option value="regional">A region</option>
          <option value="global">Global</option>
        </select>
      </label>
      {mode === "css" && (
        <>
          <label className="afield">
            <span>Each plan (selector)</span>
            <input name="page_item" defaultValue={defaults.item} placeholder=".plan-card" spellCheck={false} />
          </label>
          <label className="afield">
            <span>Price inside a plan</span>
            <input name="page_price" defaultValue={defaults.price} placeholder=".price" spellCheck={false} />
          </label>
          <label className="afield">
            <span>Data inside a plan</span>
            <input name="page_data" defaultValue={defaults.data} placeholder=".data (optional if the name says it)" spellCheck={false} />
          </label>
          <label className="afield">
            <span>Days inside a plan</span>
            <input name="page_validity" defaultValue={defaults.validity} placeholder=".validity (optional if the name says it)" spellCheck={false} />
          </label>
          <label className="afield">
            <span>Plan name</span>
            <input name="page_name" defaultValue={defaults.name} placeholder="h3 (optional)" spellCheck={false} />
          </label>
        </>
      )}
      <label className="afield">
        <span>Leave out (selector, optional)</span>
        <input name="page_exclude" defaultValue={defaults.exclude} placeholder=".old-price" spellCheck={false} />
      </label>
    </div>
  );
}
