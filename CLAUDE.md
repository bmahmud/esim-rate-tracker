# CLAUDE.md

**Read `SPEC.md` in full before starting any work.** It is the source of truth for scope, phases and price rules.

## Stack
Next.js (App Router, TypeScript strict, Node runtime), React, Tailwind, Radix/shadcn primitives, Supabase (Postgres + Auth for admin only), Zod, Vitest, Playwright, Vercel (hosting + daily cron).

Runs **Windows native** in this folder (npm, Playwright). If you switch to WSL, reinstall `node_modules` there.
Next.js 16 differs from older versions: follow `AGENTS.md` and read `node_modules/next/dist/docs/` before writing Next code.

## Layout
- `src/lib/prices/`: money, parsing, Zod types, polite HTTP, robots check, countries, provider seed
- `src/lib/prices/adapters/`: `esimdata.ts`, `esimadvice.ts`, `pages/*` (one parser per site, pure + tested)
- `scripts/`: probe / buy-link check / live verify / report → `docs/coverage.md`
- `tests/unit/` (Vitest) with small fixtures in `tests/fixtures/` (never production data)

## Commands
- `npm run dev`: local dev server
- `npm run lint` / `npm run typecheck` / `npm test` (Vitest) / `npm run e2e` (Playwright)
- `npm run prices:probe`: run every price adapter for the Phase 1 countries; writes `docs/coverage.md`
- `npm run prices:links`: check buy-link templates
- `npm run prices:verify`: compare source prices with live provider pages

## Price rules (non-negotiable)
- Never invent, estimate, or write a price from memory. No sample prices in production data. Missing beats wrong.
- Store money as integer minor units + ISO currency. No floats. The original currency amount is the source of truth.
- Show the list price. Coupons are separate and never ranked. Never read a struck-through ("was") price as current.
- Every price keeps its source, source URL, real check time, and raw text/payload. A failed refresh never re-dates old prices.
- Freshness: ≤72 h normal; 72 h–7 d "May have changed" (not eligible for Lowest price); >7 d hidden.
- Sources >5% apart → "Sources disagree", not eligible, goes to review.
- Don't mark a source as working unless it was compared with the live site. Owner-approved exceptions are flagged with `publishWithoutLiveCheck` in `providers.seed.ts` and labelled as not live-checked.

## Sources
- esimdata (`/api/v1`): `limit` max 50, no paging, no provider filter. Slice queries by tier. Never fetch `/go/` or `/*/rows/`.
- eSIMAdvice: always `promo=0`; query per provider with `provider=`; honor ETag/Retry-After; cache ≥1 h.
- Page adapters: check robots + terms first, 1 request / 2 s per host, honest UA, no bot-protection bypass, no AI extraction.
- Credit esimdata.app and eSIMAdvice (CC BY 4.0) visibly.

## Repo hygiene
The GitHub repo is **public**. Never commit secrets, `.env*` with values, or bulk copies of source data (`data/raw/` is gitignored; test fixtures stay small). One branch per phase; ask before pushing.
