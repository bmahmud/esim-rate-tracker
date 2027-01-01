"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { searchCountries, type CountryOption } from "@/lib/site/country-search";
import { flagEmoji } from "@/lib/site/format";

const DATA = [
  { v: "1", label: "1 GB" },
  { v: "5", label: "5 GB" },
  { v: "10", label: "10 GB" },
  { v: "unlimited", label: "Unlimited" },
];
const DAYS = [1, 5, 10, 30];

/**
 * Home search: an ARIA 1.2 combobox (arrow keys, Enter, Escape, Home/End), plus the data and
 * day choices as radio groups. Without JavaScript the form still submits to /search.
 */
export function CountrySearch({ countries }: { countries: CountryOption[] }) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<CountryOption | null>(null);
  const [error, setError] = useState<string | null>(null);

  const results = useMemo(() => searchCountries(countries, query, 8), [countries, query]);

  function choose(c: CountryOption) {
    setPicked(c);
    setQuery(c.name);
    setOpen(false);
    setError(null);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setActive(results.length - 1);
    } else if (e.key === "Enter" && open && results[active]) {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === "Escape") {
      if (open) setOpen(false);
      else setQuery("");
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const country = picked && picked.name === query ? picked : searchCountries(countries, query, 1)[0];
    if (!query.trim() || !country) {
      setError(query.trim() ? `We couldn't find "${query.trim()}". Try another spelling.` : "Pick a country first.");
      inputRef.current?.focus();
      return;
    }
    const form = new FormData(e.currentTarget);
    const q = new URLSearchParams();
    const data = form.get("data");
    const days = form.get("days");
    if (data) q.set("data", String(data));
    if (days) q.set("days", String(days));
    router.push(`/esim/${country.slug}${q.size ? `?${q}` : ""}`);
  }

  const activeId = open && results[active] ? `${id}-opt-${results[active].code}` : undefined;

  return (
    <form className="search-form" action="/search" method="get" onSubmit={onSubmit} noValidate>
      <div>
        <label className="field-label" htmlFor={`${id}-input`}>
          Country
        </label>
        <div className="combo">
          <input
            ref={inputRef}
            id={`${id}-input`}
            name="q"
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            placeholder="Japan, UAE, Türkiye…"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-err` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked(null);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
          <ul id={listId} role="listbox" aria-label="Countries" className="combo-list" hidden={!open}>
            {results.length === 0 ? (
              <li role="presentation" className="combo-empty">
                No country matches
              </li>
            ) : (
              results.map((c, i) => {
                const alias = c.aliases.find((a) => a.toLowerCase().startsWith(query.trim().toLowerCase()) && query.trim().length > 1);
                return (
                  <li
                    key={c.code}
                    id={`${id}-opt-${c.code}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(c)}
                    onMouseMove={() => setActive(i)}
                  >
                    <span aria-hidden="true">{flagEmoji(c.code)}</span>
                    {c.name}
                    {alias && alias !== c.name ? <span className="alias">{alias}</span> : null}
                  </li>
                );
              })
            )}
          </ul>
        </div>
        {error ? (
          <p id={`${id}-err`} className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field-label">Data</legend>
        <div className="seg">
          {DATA.map((d) => (
            <span key={d.v} style={{ display: "contents" }}>
              <input type="radio" name="data" id={`${id}-d${d.v}`} value={d.v} defaultChecked={d.v === "5"} />
              <label htmlFor={`${id}-d${d.v}`}>{d.label}</label>
            </span>
          ))}
        </div>
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field-label">Trip length</legend>
        <div className="seg">
          {DAYS.map((d) => (
            <span key={d} style={{ display: "contents" }}>
              <input type="radio" name="days" id={`${id}-t${d}`} value={d} defaultChecked={d === 10} />
              <label htmlFor={`${id}-t${d}`}>
                {d} {d === 1 ? "day" : "days"}
              </label>
            </span>
          ))}
        </div>
      </fieldset>

      <button type="submit" className="btn btn-primary">
        Compare prices
      </button>
    </form>
  );
}
