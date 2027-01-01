# Phase 2: data layer

Built on branch `phase-2-data-layer` (31 Dec 2026). Scope from SPEC: Supabase migrations, matching, freshness, conflict and review rules, daily refresh, tests.

## What exists

| Part | Where | Notes |
|---|---|---|
| Schema | `supabase/migrations/20261231000001_init.sql` | The 10 SPEC tables plus `source_country_status` (last plan count and error per source × country). RLS on every table. |
| Public read rules | same file | The public can read providers, published sources, countries, plans from published sources, and current prices under 7 days old (display columns only, never raw payloads). Price history, review items and refresh runs are server-only. |
| Matching | `src/lib/prices/match.ts` | One pure function `matchOffers` plus `priceGrid`. |
| Sources per plan | `src/lib/prices/offers.ts` | The same plan from two sources becomes one offer. More than 5% apart: shows the most recently checked, marked "Sources disagree", not eligible. |
| Freshness | `src/lib/prices/freshness.ts` | ≤72 h normal, 72 h–7 d "May have changed" (not eligible), >7 d hidden. |
| Review holds | `src/lib/prices/rules.ts`, `src/lib/refresh/decide.ts` | Price ≤ 0, change > 40%, missing or changed currency, plan count falling by more than half. A held price goes to the review list; the old price stays with its real check time. |
| Exchange rates | `src/lib/prices/fx.ts` | ECB daily reference rates (EUR base), stored per day. Integer (BigInt) maths. No rate for AED, SAR, BSD: prices in those currencies are shown but not ranked against USD. |
| Refresh | `src/lib/refresh/*`, `src/app/api/cron/refresh/route.ts`, `vercel.json` | Daily cron at 05:00 UTC, protected by `CRON_SECRET`. 40 popular countries plus any searched in the last 14 days. |
| On-demand | `src/lib/refresh/on-demand.ts` | Records searches; "Check prices again" at most once per country per hour (atomic claim). The page wiring comes in Phase 4. |
| Seeds | `scripts/db-seed.ts`, `src/lib/prices/*.seed.ts`, `countries.data.ts` | 21 providers, 20 price sources with their Phase 1 live-check results (16 published), 239 countries from the live source lists. No prices. |

## How the daily refresh fits in Vercel Hobby

- A function can run for at most 300 s.
- esimdata needs about 54 requests per country at one every 2 s, so a country takes about 2 minutes.
- Each cron call replies at once and does one step in `after()`: as many countries as fit in about 290 s (measured: 2 countries per step without cache).
- It then calls itself for the next step. The queue lives in `refresh_runs`, so a step that dies loses at most one country. That country is retried once, and the next call resumes the queue.
- 40 countries take about 20 steps, roughly 80 minutes in total.

## How it was checked

- `npm test`: 156 tests. They include 15 database tests against an in-process Postgres (PGlite) that use the same code as production: migration, writes, holds, append-only history, and RLS as the `anon` role.
- Full rehearsal on a throwaway local database, with live data: migrate, seed, then refresh JP and AE. Results:
  - 154 JP offers (94 fresh, 60 "May have changed"), the grid filled, no disagreements, no holds.
  - A second run wrote nothing new.
  - One cron-style step did JP, US and TR in 3.6 min and saved its queue (37 left).
- Not yet run against the Supabase project: its direct database host is IPv6-only and cannot be reached from this PC (or from Vercel). It needs the Session pooler connection string.

## Choices made in this phase (please check)

1. **History size.** `price_checks` gets a row only when a price changes, is first seen, or is held. A same-price re-check moves `current_prices.checked_at` forward and keeps the latest raw payload there. Writing a row with its payload on every daily check would be about 100 MB a day.
2. **nadanada can win "Lowest price"** when its eSIMAdvice price is under 72 h old, following the owner decision to show its prices. In practice eSIMAdvice is usually 3–6 days old, so it is mostly "May have changed" and not eligible.
3. **Daily plans** (e.g. 1 GB per day) match a data search when the per-day allowance over the trip reaches it. They are never an "exact match" and are always labelled "per day".
4. **Data searches exclude unlimited plans.** Unlimited plans have their own row in the grid.
5. **The popular-40 list** is an editorial choice of common destinations (`countries.seed.ts`, editable as `countries.popular_rank`). It includes the six Phase 1 countries.
6. **Page adapters only run for countries with a confirmed page slug** (the six Phase 1 countries). Elsewhere those providers show no price until a slug is confirmed.
7. **Unpublished sources are still fetched and stored** (GigSky, the MobiMatter and Ubigi eSIMAdvice backups), so they can be reviewed later. They are never shown publicly.

## Open points

- `SUPABASE_DB_URL` must be the Session pooler string before `db:migrate` / `db:seed` can run against Supabase.
- esimdata load: about 54 requests × 40+ countries ≈ 2,200 requests a day, at one request every 2 s. This is within the SPEC's per-site rate, but it may be worth asking esimdata whether it counts as fair use, or cutting the slices for countries outside the Phase 1 six.
