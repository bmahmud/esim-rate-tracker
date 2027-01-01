"use client";

import { useActionState } from "react";
import { approvePreviewAction, testSourceAction } from "@/app/admin/actions";
import { Result, useKeepFieldsSubmit } from "./action-form";

/**
 * Test a source for one country, then approve what it found after comparing with the live page.
 * Approval is what turns a source on.
 */
export function TestPanel({
  slug,
  sourceId,
  countries,
  defaultCountry,
  hasTemplate,
}: {
  slug: string;
  sourceId: number;
  countries: { code: string; name: string }[];
  defaultCountry: string;
  hasTemplate: boolean;
}) {
  const [test, testAction, testing] = useActionState(testSourceAction, null);
  const [approval, approveAction, approving] = useActionState(approvePreviewAction, null);
  const onTest = useKeepFieldsSubmit(testAction);
  const onApprove = useKeepFieldsSubmit(approveAction);
  const p = test?.preview;
  return (
    <div className="test-panel">
      <form action={testAction} onSubmit={onTest} className="aform-inline">
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="source_id" value={sourceId} />
        <label className="afield">
          <span>Test with</span>
          <select name="country" defaultValue={defaultCountry}>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn" disabled={testing}>
          {testing ? "Testing… (up to 2 minutes)" : "Test"}
        </button>
      </form>
      {test && !p && <Result state={test} />}
      {p && (
        <div className="preview">
          <p className={p.planCount ? "ok" : "err"} role="status">
            {test.message}{" "}
            {p.liveUrl && (
              <a href={p.liveUrl} target="_blank" rel="noopener noreferrer">
                Open the live page ↗
              </a>
            )}
          </p>
          {p.problems.length > 0 && (
            <details className="problems">
              <summary>
                {p.problems.length} note{p.problems.length === 1 ? "" : "s"} from the reader
              </summary>
              <ul>
                {p.problems.slice(0, 40).map((x, i) => (
                  <li key={i} className={x.level === "error" ? "err" : ""}>
                    {x.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {p.sample.length > 0 && (
            <div className="atable-wrap">
              <table className="atable">
                <caption className="sr-only">Plans found</caption>
                <thead>
                  <tr>
                    <th scope="col">Plan</th>
                    <th scope="col">Data</th>
                    <th scope="col">Days</th>
                    <th scope="col">Covers</th>
                    <th scope="col">Price</th>
                    <th scope="col">Price text</th>
                  </tr>
                </thead>
                <tbody>
                  {p.sample.map((s, i) => (
                    <tr key={i}>
                      <td>{s.name}</td>
                      <td>{s.data}</td>
                      <td className="num">{s.days}</td>
                      <td>{s.coverage}</td>
                      <td className="num">{s.price}</td>
                      <td className="muted">{s.priceText}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {p.planCount > p.sample.length && <p className="muted small">Showing {p.sample.length} of {p.planCount}.</p>}
            </div>
          )}
          {p.planCount > 0 && !approval?.ok && (
            <form action={approveAction} onSubmit={onApprove} className="aform">
              <input type="hidden" name="preview_id" value={p.previewId} />
              <label className="check">
                <input type="checkbox" name="compared" value="yes" required />I compared these prices with the live page and they match.
              </label>
              {hasTemplate && (
                <label className="check">
                  <input type="checkbox" name="template_ok" value="yes" />
                  The live page link opened this country&apos;s page (buy buttons may use it).
                </label>
              )}
              <div className="aform-foot">
                <button type="submit" className="btn btn-primary" disabled={approving}>
                  {approving ? "Approving…" : "Approve and turn on"}
                </button>
              </div>
            </form>
          )}
          <Result state={approval} />
        </div>
      )}
    </div>
  );
}
