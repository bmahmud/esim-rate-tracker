"use client";

import { useActionState, useState } from "react";
import { importAction } from "@/app/admin/actions";
import { useKeepFieldsSubmit } from "./action-form";

/** CSV import in two steps: check every row, then import only when all rows are valid. */
export function ImportForm() {
  const [state, action, pending] = useActionState(importAction, null);
  const [kind, setKind] = useState<"prices" | "sites">("prices");
  const onSubmit = useKeepFieldsSubmit(action);
  const checkedOk = state?.ok && state.step === "checked" && state.kind === kind;
  return (
    <form action={action} onSubmit={onSubmit} className="aform">
      <fieldset className="afield-set plain">
        <legend>What the file holds</legend>
        <label className="check">
          <input type="radio" name="kind" value="prices" checked={kind === "prices"} onChange={() => setKind("prices")} />
          Manual prices
        </label>
        <label className="check">
          <input type="radio" name="kind" value="sites" checked={kind === "sites"} onChange={() => setKind("sites")} />
          Sites
        </label>
      </fieldset>
      {checkedOk ? (
        <input type="hidden" name="csv" value={state.csv} />
      ) : (
        <>
          <label className="afield">
            <span>CSV file (UTF-8, up to 1 MB)</span>
            <input type="file" name="file" accept=".csv,text/csv" />
          </label>
          <label className="afield">
            <span>Or paste the rows, with the header line</span>
            <textarea name="csv" rows={6} spellCheck={false} />
          </label>
        </>
      )}
      <input type="hidden" name="step" value={checkedOk ? "import" : "check"} />
      <div className="aform-foot">
        <button type="submit" className={checkedOk ? "btn btn-primary" : "btn"} disabled={pending}>
          {pending ? "Working…" : checkedOk ? `Import ${state.valid} rows` : "Check the file"}
        </button>
        {checkedOk && (
          <a href="/admin/data" className="small">
            Start again
          </a>
        )}
      </div>
      <div role="status" aria-live="polite" className="aresult">
        {state && <p className={state.ok ? "ok" : "err"}>{state.message}</p>}
        {state?.details?.map((d) => (
          <p key={d} className="muted small">
            {d}
          </p>
        ))}
        {state?.rowErrors?.length ? (
          <ul className="err">
            {state.rowErrors.map((r) => (
              <li key={r.line}>
                Line {r.line}: {r.errors.join("; ")}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </form>
  );
}
