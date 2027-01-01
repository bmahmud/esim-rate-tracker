import Link from "next/link";
import { DATA_CHOICES, DAY_CHOICES, dataLabel, type GridCell } from "@/lib/prices/match";
import { choicesQuery, type Choices } from "@/lib/site/choices";
import { dataChoiceLabel, daysLabel, priceDisplay } from "@/lib/site/format";
import { GridKeys } from "./grid-keys";

/**
 * The price grid, the page's signature element: rows 1 GB, 5 GB, 10 GB, Unlimited; columns
 * 1, 5, 10, 30 days. Each cell is the lowest eligible price (fresh, sources agree) and always
 * prints the plan's real size and validity. Selecting a cell filters the list below.
 */
export function PriceGrid({ grid, choices, loading = false }: { grid: GridCell[][] | null; choices: Choices; loading?: boolean }) {
  return (
    <div className={`sheet${loading ? " grid-loading" : ""}`}>
      <span className="sheet-corner" aria-hidden="true" />
      <GridKeys>
        <table className="fare">
          <caption>
            {loading ? "Loading prices…" : "Lowest price for each size and trip length. Prices that may have changed or that sources disagree on are left out."}
          </caption>
          <thead>
            <tr>
              <td />
              {DAY_CHOICES.map((d) => (
                <th scope="col" key={d}>
                  {daysLabel(d)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DATA_CHOICES.map((data, r) => (
              <tr key={data}>
                <th scope="row">{dataChoiceLabel(data)}</th>
                {DAY_CHOICES.map((days, c) => {
                  const cell = grid?.[r]?.[c] ?? null;
                  const o = cell?.offer ?? null;
                  const selected = choices.data === data && choices.days === days;
                  const href = `${choicesQuery(choices, { data, days, all: false })}#plans`;
                  const where = `${dataChoiceLabel(data)} for ${daysLabel(days)}`;
                  if (loading || !o) {
                    return (
                      <td key={days}>
                        <Link
                          href={href}
                          scroll={false}
                          className="cell none"
                          data-r={r}
                          data-c={c}
                          aria-current={selected ? "true" : undefined}
                          aria-label={loading ? `${where}: loading` : `${where}: none found`}
                        >
                          <span className="pr">{loading ? " " : "None found"}</span>
                        </Link>
                      </td>
                    );
                  }
                  const price = priceDisplay(o);
                  const real = `${dataLabel(o)} · ${daysLabel(o.validityDays)}`;
                  // Short form for the cell ("5 GB · 15d", "Unl. · 30d"); the label keeps the full text.
                  const short = `${o.planType === "unlimited" ? "Unl." : dataLabel(o).replace(" per day", "/day")} · ${o.validityDays}d`;
                  return (
                    <td key={days}>
                      <Link
                        href={href}
                        scroll={false}
                        className="cell"
                        data-r={r}
                        data-c={c}
                        aria-current={selected ? "true" : undefined}
                        aria-label={`${where}: lowest ${price.label}, ${o.providerName}, ${real}, ${o.freshness.label.toLowerCase()}`}
                      >
                        <span className="pr">
                          <span className="flap" key={price.main}>
                            {price.main.replace(/^about /, "≈")}
                          </span>
                        </span>
                        <span className="pv">{o.providerName}</span>
                        <span className="pl">{short}</span>
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </GridKeys>
    </div>
  );
}
