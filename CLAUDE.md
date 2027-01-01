# CLAUDE.md

**Read `SPEC.md` in full before starting any work.** It is the source of truth for scope, phases and price rules.

## Stack
Next.js (App Router, TypeScript strict, Node runtime), React, Tailwind, Radix/shadcn primitives, Supabase (Postgres + Auth for admin only), Zod, Vitest, Playwright, Vercel (hosting + daily cron).

Runs **Windows native** in this folder (npm, Playwright). If you switch to WSL, reinstall `node_modules` there.
Next.js 16 differs from older versions: follow `AGENTS.md` and read `node_modules/next/dist/docs/` before writing Next code.

## Layout
- `src/lib/prices/`: money, parsing, Zod types, polite HTTP, robots check, countries, provider seed
- `src/lib/prices/adapters/`: `esimdata.ts`, `esimadvice.ts`, `pages/*` (one parser per site, pure + tested)
- `src/lib/prices/` also: `freshness.ts`, `rules.ts` (holds, 5% disagreement), `fx.ts` (ECB rates, BigInt maths), `offers.ts` (merge sources per plan), `match.ts` (the one matching function + price grid)
- `src/lib/refresh/`: `decide.ts` (pure batch decisions), `store.ts` (DB writes, one transaction per batch), `country.ts`, `run.ts` (resumable daily queue), `on-demand.ts`
- `src/lib/db.ts` (server-only Postgres), `src/lib/data/offers.ts` (published offers for a country), `src/lib/data/site.ts` (page reads; the country list is static)
- `src/lib/site/`: pure page helpers: `format.ts` (money display), `choices.ts` (all country-page choices in the URL), `buy-link.ts` (deepest confirmed link), `country-search.ts`
- `src/app/`: `/`, `/esim/[country]`, `/providers`, `/how-prices-work`, `/search` (no-JS form), `/api/refresh/[country]` (on-demand refresh, hourly per country); `src/components/` (grid, plan row, filters, refresh control)
- Admin (Phase 5): `src/app/admin/` (sites, test + approve, manual prices, review, refresh log, CSV import/export; every action calls `requireAdmin()`), `src/components/admin/`, `src/lib/admin/` (`auth.ts` owner check, `store.ts` DB reads/writes, `forms.ts` + `csv.ts` pure parsing, `preview.ts` test runs), `src/proxy.ts` (session cookie refresh + noindex for `/admin`; it doesn't decide access)
- `src/lib/net/`: `public-address.ts` + `safe-fetch.ts` (admin-entered URLs: public http/https only, re-checked after redirects, time and size caps); `src/lib/prices/adapters/custom-page.ts` (selector/JSON-LD pages set up in admin)
- Design: `docs/design-plan.md` (approved palette, type, states) is the reference for all UI; tokens live in `src/app/globals.css`
- `supabase/migrations/`: SQL schema with RLS; `src/app/api/cron/refresh/route.ts` + `vercel.json` (daily cron)
- `scripts/`: probe / buy-link check / live verify / report → `docs/coverage.md`; db migrate / seed / refresh / local
- `tests/unit/` (Vitest) with small fixtures in `tests/fixtures/` (never production data); `db.test.ts` runs against in-process Postgres (PGlite)
- `tests/e2e/` (Playwright, phone + desktop): needs `npm run build` and the database; external pages are stubbed (never load esimdata `/go/` links)

## Commands
- `npm run dev`: local dev server
- `npm run lint` / `npm run typecheck` / `npm test` (Vitest) / `npm run e2e` (Playwright, after `npm run build`)
- `npm run e2e:admin`: admin Playwright suite against a local stack (in-memory Postgres, stand-in auth server, `next start` on 4174); run `npm run build` first. Never touches the real Supabase Auth
- Local servers: ports 2366–3165 are reserved on this PC (Hyper-V); use `npx next start -p 4173 -H 127.0.0.1`
- `npm run prices:probe`: run every price adapter for the Phase 1 countries; writes `docs/coverage.md`
- `npm run prices:links`: check buy-link templates
- `npm run prices:verify`: compare source prices with live provider pages
- `npm run db:migrate` / `npm run db:seed` (`-- --update` to overwrite seed fields) / `npm run db:ping`: need `SUPABASE_DB_URL` (session pooler)
- `npm run refresh -- JP AE` (countries now) / `-- --step` (one cron step) / `-- --all` (whole daily queue)
- `npm run db:local`: throwaway in-memory Postgres on port 54329 for trying the above (set `SUPABASE_DB_URL` and `DB_POOL_MAX=1`)
- `npm run countries:build`: regenerate `countries.data.ts` from the live source country lists
- If Vitest fails at startup with "reading 'config'" or "failed to find the current suite": the working directory has a lowercase `c:` drive letter (Git Bash does this). Run it from PowerShell after `Set-Location C:\Users\...` (uppercase). Otherwise delete `node_modules/.vite` (stale cache)

## Price rules (non-negotiable)
- Never invent, estimate, or write a price from memory. No sample prices in production data. Missing beats wrong.
- Store money as integer minor units + ISO currency. No floats. The original currency amount is the source of truth.
- Show the list price. Coupons are separate and never ranked. Never read a struck-through ("was") price as current.
- Every price keeps its source, source URL, real check time, and raw text/payload. A failed refresh never re-dates old prices.
- Freshness: ≤72 h normal; 72 h–7 d "May have changed" (not eligible for Lowest price); >7 d hidden.
- Sources >5% apart → "Sources disagree", not eligible, goes to review.
- Hold for review (don't publish): price ≤ 0, change > 40%, missing/changed currency, plan count per source × country falling by more than half.
- `price_checks` is append-only history (a row per change, first sighting or hold); `current_prices` holds the latest confirmed check time and raw payload.
- Don't mark a source as working unless it was compared with the live site. Owner-approved exceptions are flagged with `publishWithoutLiveCheck` in `providers.seed.ts` and labelled as not live-checked.

## Sources
- esimdata (`/api/v1`): `limit` max 50, no paging, no provider filter. Slice queries by tier. Never fetch `/go/` or `/*/rows/`.
- eSIMAdvice: always `promo=0`; query per provider with `provider=`; honor ETag/Retry-After; cache ≥1 h.
- Page adapters: check robots + terms first, 1 request / 2 s per host, honest UA, no bot-protection bypass, no AI extraction.
- Credit esimdata.app and eSIMAdvice (CC BY 4.0) visibly.

## Repo hygiene
The GitHub repo is **public**. Never commit secrets, `.env*` with values, or bulk copies of source data (`data/raw/` is gitignored; test fixtures stay small). One branch per phase; ask before pushing.
