import { DATA_CHOICES, DAY_CHOICES, type DataChoice, type MatchQuery, type SortKey } from "../prices/match";

/**
 * Every choice on the country page lives in the URL so results can be shared.
 * ?data=5&days=10&exact=1&single=1&5g=1&hotspot=1&provider=airalo&provider=nomad&sort=price&compare=12,34&all=1
 */

export type Choices = {
  data: DataChoice | null;
  days: number | null;
  exact: boolean;
  single: boolean;
  fiveG: boolean;
  hotspot: boolean;
  providers: string[];
  sort: SortKey;
  /** Plan ids picked for side-by-side comparison, at most 3. */
  compare: number[];
  /** Show the whole list instead of the first page. */
  all: boolean;
};

export const SORTS: { key: SortKey; label: string }[] = [
  { key: "price", label: "Total price" },
  { key: "price_per_gb", label: "Price per GB" },
  { key: "validity", label: "Longest validity" },
  { key: "recent", label: "Most recently checked" },
];

export const MAX_COMPARE = 3;

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const list = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const flag = (v: string | string[] | undefined) => first(v) === "1";

export function parseChoices(sp: Raw): Choices {
  const d = first(sp.data);
  const data = (DATA_CHOICES as readonly string[]).includes(d ?? "") ? (d as DataChoice) : null;
  const n = Number(first(sp.days));
  const days = (DAY_CHOICES as readonly number[]).includes(n) ? n : null;
  const s = first(sp.sort);
  const sort = SORTS.some((x) => x.key === s) ? (s as SortKey) : "price";
  const providers = [...new Set(list(sp.provider).filter((p) => /^[a-z0-9][a-z0-9-]{0,40}$/.test(p)))].sort();
  const compare = [
    ...new Set(
      (first(sp.compare) ?? "")
        .split(",")
        .map(Number)
        .filter((x) => Number.isSafeInteger(x) && x > 0),
    ),
  ].slice(0, MAX_COMPARE);
  return {
    data,
    days,
    exact: flag(sp.exact),
    single: flag(sp.single),
    fiveG: flag(sp["5g"]),
    hotspot: flag(sp.hotspot),
    providers,
    sort,
    compare,
    all: flag(sp.all),
  };
}

/** Query string for a set of choices, with only non-default values: "?data=5&days=10". */
export function choicesQuery(c: Choices, patch: Partial<Choices> = {}): string {
  const x = { ...c, ...patch };
  const q = new URLSearchParams();
  if (x.data) q.set("data", x.data);
  if (x.days) q.set("days", String(x.days));
  if (x.exact) q.set("exact", "1");
  if (x.single) q.set("single", "1");
  if (x.fiveG) q.set("5g", "1");
  if (x.hotspot) q.set("hotspot", "1");
  for (const p of x.providers) q.append("provider", p);
  if (x.sort !== "price") q.set("sort", x.sort);
  if (x.compare.length) q.set("compare", x.compare.join(","));
  if (x.all) q.set("all", "1");
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** The filters that apply to both the grid and the list. */
export function filtersOf(c: Choices): Omit<MatchQuery, "data" | "days" | "sort"> {
  return {
    exactOnly: c.exact,
    singleCountryOnly: c.single,
    providers: c.providers.length ? c.providers : null,
    fiveG: c.fiveG,
    hotspot: c.hotspot,
  };
}

/** How many filters are on (for the "Filters (2)" button). */
export function activeFilterCount(c: Choices): number {
  return [c.exact, c.single, c.fiveG, c.hotspot].filter(Boolean).length + (c.providers.length ? 1 : 0);
}
