import type postgres from "postgres";
import { fetchEsimadviceFreshness, type FreshnessMap } from "../prices/adapters/esimadvice";
import { refreshCountry, type CountryRefreshResult } from "./country";
import { ON_DEMAND_MIN_INTERVAL_MS } from "./queue";

/**
 * Searches and "Check prices again". A searched country joins the daily refresh for 14 days.
 * An on-demand refresh runs at most once per country per hour: the claim is one atomic update,
 * so two visitors cannot both start one.
 */

export async function recordCountrySearch(sql: postgres.Sql, code: string): Promise<void> {
  await sql`update countries set last_searched_at = now() where code = ${code}`;
}

/** Claim the hourly on-demand slot for a country. false = refreshed (or attempted) within the hour. */
export async function claimOnDemandRefresh(sql: postgres.Sql, code: string): Promise<boolean> {
  const rows = await sql`
    update countries set last_refresh_attempt_at = now()
     where code = ${code}
       and (last_refresh_attempt_at is null
            or last_refresh_attempt_at <= now() - ${`${ON_DEMAND_MIN_INTERVAL_MS / 1000} seconds`}::interval)
    returning code`;
  return rows.length > 0;
}

/** Refresh one country now if its hourly slot is free. Returns null when it is not. */
export async function refreshOnDemand(sql: postgres.Sql, code: string): Promise<CountryRefreshResult | null> {
  if (!(await claimOnDemandRefresh(sql, code))) return null;
  return runClaimedRefresh(sql, code);
}

/** Run a refresh whose hourly slot was already claimed with claimOnDemandRefresh. */
export async function runClaimedRefresh(sql: postgres.Sql, code: string): Promise<CountryRefreshResult> {
  let freshness: FreshnessMap = {};
  try {
    freshness = await fetchEsimadviceFreshness();
  } catch {
    /* eSIMAdvice plans then use their own per-plan sync time */
  }
  const [run] = await sql`insert into refresh_runs (trigger, status, queue) values ('on_demand', 'partial', ${[code]}) returning id`;
  const result = await refreshCountry(sql, code, { runId: run.id, freshness });
  await sql`
    update refresh_runs set status = 'done', finished_at = now(), queue = '{}', done = ${[code]},
           results = ${sql.json({ [code]: result } as unknown as postgres.JSONValue)}
     where id = ${run.id}`;
  return result;
}
