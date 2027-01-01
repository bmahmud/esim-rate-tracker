import { countryNeedsRefresh } from "../refresh/queue";

/** Start a background refresh when the page opens: no prices to show, or the last refresh is over 24 hours old. */
export function countryRefreshDue(lastRefreshedAt: string | null, visibleOffers: number, now: Date): boolean {
  return visibleOffers === 0 || countryNeedsRefresh(lastRefreshedAt, now);
}
