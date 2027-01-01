"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

type Props = {
  data: string | null;
  days: number | null;
  compare: number[];
  exact: boolean;
  single: boolean;
  fiveG: boolean;
  hotspot: boolean;
  sort: string;
  selectedProviders: string[];
  providers: { slug: string; name: string }[];
  sorts: { key: string; label: string }[];
  activeCount: number;
};

/**
 * Filters and sort. A plain GET form, so it works without JavaScript ("Apply");
 * with JavaScript every change updates the URL at once.
 */
export function Filters(p: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();

  function apply(form: HTMLFormElement) {
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === "string" && v !== "") q.append(k, v);
    if (q.get("sort") === "price") q.delete("sort");
    start(() => router.replace(`${pathname}${q.size ? `?${q}` : ""}#plans`, { scroll: false }));
  }

  return (
    <form
      method="get"
      onChange={(e) => apply(e.currentTarget)}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      aria-busy={pending}
    >
      {p.data ? <input type="hidden" name="data" value={p.data} /> : null}
      {p.days ? <input type="hidden" name="days" value={p.days} /> : null}
      {p.compare.length ? <input type="hidden" name="compare" value={p.compare.join(",")} /> : null}
      <div className="list-head" style={{ marginBottom: 10 }}>
        <label className="sort">
          <span className="field-label" style={{ display: "inline", marginRight: 8 }}>
            Sort
          </span>
          <select name="sort" defaultValue={p.sort}>
            {p.sorts.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details className="filters" open={p.activeCount > 0 ? true : undefined}>
        <summary>Filters{p.activeCount ? ` (${p.activeCount})` : ""}</summary>
        <div className="filters-body">
          <div className="checks">
            <label className="check">
              <input type="checkbox" name="single" value="1" defaultChecked={p.single} /> Single country only
            </label>
            <label className="check">
              <input type="checkbox" name="exact" value="1" defaultChecked={p.exact} /> Exact match only
            </label>
            <label className="check">
              <input type="checkbox" name="5g" value="1" defaultChecked={p.fiveG} /> 5G
            </label>
            <label className="check">
              <input type="checkbox" name="hotspot" value="1" defaultChecked={p.hotspot} /> Hotspot
            </label>
          </div>
          {p.providers.length > 1 ? (
            <fieldset>
              <legend>Providers (none ticked = all)</legend>
              <div className="provider-checks">
                {p.providers.map((pr) => (
                  <label className="check" key={pr.slug}>
                    <input type="checkbox" name="provider" value={pr.slug} defaultChecked={p.selectedProviders.includes(pr.slug)} />{" "}
                    {pr.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="filter-actions">
            <noscript>
              <button type="submit" className="btn">
                Apply
              </button>
            </noscript>
            {p.activeCount ? (
              <a className="btn" href={`${pathname}?${new URLSearchParams([...(p.data ? [["data", p.data]] : []), ...(p.days ? [["days", String(p.days)]] : [])])}#plans`}>
                Clear filters
              </a>
            ) : null}
          </div>
        </div>
      </details>
    </form>
  );
}
