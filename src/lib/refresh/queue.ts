/**
 * Pure rules for the daily refresh queue and on-demand refreshes.
 * SPEC "Refresh": the daily cron refreshes the 40 most popular destinations plus any
 * country searched in the last 14 days, in small resumable batches.
 */

export const POPULAR_COUNT = 40;
export const SEARCH_WINDOW_DAYS = 14;
/** "Check prices again": at most once per country per hour. */
export const ON_DEMAND_MIN_INTERVAL_MS = 60 * 60 * 1000;
/** Stored results older than this trigger a background refresh when someone searches. */
export const STALE_COUNTRY_MS = 24 * 60 * 60 * 1000;
/** Lease an invocation holds on the run: longer than the function's 300 s limit. */
export const RUN_LEASE_MS = 330 * 1000;
/** A run older than this is closed as partial instead of resumed; the next cron starts fresh. */
export const RUN_MAX_AGE_MS = 20 * 60 * 60 * 1000;
/** A country is retried at most this many times within one run. */
export const MAX_COUNTRY_ATTEMPTS = 2;

export type CountryQueueInfo = {
  code: string;
  popularRank: number | null;
  lastSearchedAt: string | null;
};

export function dailyQueue(countries: CountryQueueInfo[], now: Date = new Date()): string[] {
  const popular = countries
    .filter((c) => c.popularRank !== null)
    .sort((a, b) => a.popularRank! - b.popularRank!)
    .slice(0, POPULAR_COUNT)
    .map((c) => c.code);
  const since = now.getTime() - SEARCH_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const searched = countries
    .filter((c) => c.lastSearchedAt && Date.parse(c.lastSearchedAt) >= since)
    .sort((a, b) => Date.parse(b.lastSearchedAt!) - Date.parse(a.lastSearchedAt!))
    .map((c) => c.code);
  return [...new Set([...popular, ...searched])];
}

export type RunState = {
  status: "running" | "done" | "partial" | "failed";
  startedAt: string;
  leaseUntil: string | null;
  queue: string[];
  inProgress: { code: string; startedAt: string; attempts: number } | null;
};

export type RunAction =
  | { action: "start_new" }
  | { action: "busy" } // another invocation holds the lease right now
  | { action: "resume"; requeue: { code: string; attempts: number } | null }
  | { action: "close_partial" };

/** What a new invocation should do given the latest running run (or none). */
export function runAction(run: RunState | null, now: Date = new Date()): RunAction {
  if (!run || run.status !== "running") return { action: "start_new" };
  const t = now.getTime();
  if (t - Date.parse(run.startedAt) > RUN_MAX_AGE_MS) return { action: "close_partial" };
  if (run.leaseUntil && Date.parse(run.leaseUntil) > t) return { action: "busy" };
  // No live lease. A country still marked in progress means the last invocation died during it:
  // put it back once, unless it already failed too often.
  const ip = run.inProgress;
  const requeue = ip && ip.attempts < MAX_COUNTRY_ATTEMPTS ? { code: ip.code, attempts: ip.attempts } : null;
  return { action: "resume", requeue };
}

/** Should a visitor's search (or "Check prices again") start a refresh for this country? */
export function onDemandRefreshAllowed(
  lastAttemptAt: string | null,
  now: Date = new Date(),
): boolean {
  if (!lastAttemptAt) return true;
  return now.getTime() - Date.parse(lastAttemptAt) >= ON_DEMAND_MIN_INTERVAL_MS;
}

/** No data, or last refresh over 24 h old: show stored results and refresh in the background. */
export function countryNeedsRefresh(lastRefreshedAt: string | null, now: Date = new Date()): boolean {
  if (!lastRefreshedAt) return true;
  return now.getTime() - Date.parse(lastRefreshedAt) > STALE_COUNTRY_MS;
}
