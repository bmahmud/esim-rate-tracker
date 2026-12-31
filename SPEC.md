# Build: eSIM price comparison website

You are in an empty project folder (WSL, VS Code). Scaffold everything from scratch.

A traveler picks a country, a data size and a trip length. The site shows what each eSIM provider charges, cheapest first, and a button opens the provider's own site to buy there. We sell nothing and take no payments.

**The top requirement is correct prices.** A missing price is acceptable. A wrong, stale or invented price is a bug. Never write a price from memory, never add sample prices to production data, never estimate one.

## How to work

1. Save this prompt as `SPEC.md`. Write a short `CLAUDE.md` with the stack, commands and the price rules below.
2. Begin in plan mode. Show me the plan, then build in the phases at the end, stopping where a phase says to stop.
3. Ask me for Supabase keys when you need them. Never print or commit secrets. Keep `.env.example` current.
4. Source details below were checked on 31 Dec 2026. Re-verify each against the live source before coding against it. If something differs, tell me and trust the live source.
5. Use the `frontend-design` skill for all UI work. If it is missing, ask me to run `/plugin install frontend-design@claude-plugins-official`.

## Stack

- Next.js (latest stable, App Router), React, TypeScript strict, Node.js runtime
- Tailwind CSS; accessible headless primitives (Radix or shadcn/ui), restyled to our design
- Supabase: Postgres, plus Auth for the admin area only
- Zod for validation, Vitest for unit tests, Playwright for end-to-end tests
- Vercel for hosting and a daily cron; GitHub Actions only if a source needs a real browser

**Why a database:** use Supabase, not Firebase. Prices need saved check times and history, sites must be addable without a redeploy, and the data is relational (provider, plan, country, price). Search must read stored prices quickly instead of waiting on 20 websites. Visitors need no account.

## Providers to seed

Seed all 21. `esimdata` and `eSIMAdvice` are the two data APIs described in the next section.

| Provider | Site | First source to try |
|---|---|---|
| Airalo | https://www.airalo.com/ | esimdata, cross-check eSIMAdvice |
| MobiMatter | https://mobimatter.com/ | esimdata, cross-check eSIMAdvice |
| Nomad | https://www.getnomad.app/ | esimdata, cross-check eSIMAdvice |
| GigSky | https://www.gigsky.com/ | esimdata, cross-check eSIMAdvice |
| Ubigi | https://cellulardata.ubigi.com/esim-all-destinations/ | esimdata, cross-check eSIMAdvice |
| Breeze | https://breezesim.com/ | esimdata, cross-check eSIMAdvice |
| Roamless | https://roamless.com/ | esimdata only (eSIMAdvice copy was 168 days old) |
| RedteaGO | https://esim.redteago.com/ | esimdata only (eSIMAdvice copy was 49 days old) |
| Keepgo | https://www.keepgo.com/ | esimdata |
| Airhub | https://www.airhubapp.com/ | esimdata |
| Jetpac | https://www.jetpacglobal.com/ | esimdata |
| Saily | https://saily.com/ | eSIMAdvice |
| nadanada | https://nadanada.me/ | eSIMAdvice |
| esim.io | https://esim.io/ | Page adapter: `/destinations/esim-{country}`, USD plans in the page text |
| Blue eSIM | https://blue-esim.com/en | Page adapter: `/en/{country}`, prices in **EUR** |
| SimOptions | https://www.simoptions.com/esim-europe/ | Page adapter: `/esim-{country-or-region}/`, struck-through "was" price beside the current one |
| eSIM Dubai | https://esimdubai.net/product/esim-uae-fixed-data/ | Page adapter: UAE only, WooCommerce variations, also has struck-through prices |
| YFi Net | https://yfinet.app/ | Investigate `/store`: loads with JavaScript, no prices in the HTML |
| Monty eSIM | https://www.montyesim.com/shop-plans | Investigate `/esim/{country}`: no prices found in the HTML |
| Trip.com | https://us.trip.com/sale/w/10229/esim.html?locale=en-US&curr=USD | Link only: no prices on the page |
| eSIMDB | https://esimdb.com/ | Link only: it is another comparison site, not a seller. Offer "Also check eSIMDB" |

If a source can't give a reliable price, make the provider link-only: "Price not tracked. Check on {provider}." Do not guess and do not hide the provider.

## Price sources

### 1. esimdata REST API (primary)
- Base `https://esimdata.app/api/v1`, GET, JSON, no key. Catalogues are read once a day.
- `/providers`, `/countries`, `/plans?country=JP&days=7&gb=5&sort=...&limit=...`. Other parameters: `unlimited`, `single_country_only`, `one_per_provider`.
- Set `one_per_provider=false`. The default returns only each provider's best plan and would hide most sizes.
- Plans include price, currency, data, validity, networks, hotspot, promo code, `checked_at` and `buy_url`. Null means the provider did not state it: show nothing, not "No".
- Confirm the result limit, paging and whether `days`/`gb` mean "at least". Fetch complete results per country and do our own matching.
- Terms: visible credit to esimdata.app, stay within fair limits, do not resell bulk copies.

### 2. eSIMAdvice API (second source)
- Base `https://esimadvice.com`, GET, no key, spec at `/openapi.json`. Main call: `/api/countries/{slug}/plans?limit=100&currency=USD&promo=0`, paged with `cursor`.
- **Always send `promo=0`.** The default subtracts coupons, which would make prices look lower than list price.
- Refreshed about weekly. Plans have no timestamp, so read `/freshness.json` and store each provider's `lastSyncedUtc` as the check time.
- Use ETag, honor `Retry-After`, cache for at least an hour. License is CC BY 4.0: visible link credit required.

### 3. Page adapters (sites neither API covers)
- Check robots.txt and the site's terms first. If automated reading is disallowed, use manual or link-only.
- Never bypass bot protection, logins or CAPTCHAs. Rate limit to one request every 2 seconds per site with an honest user agent.
- Extraction order: the page's structured data, then its embedded JSON, then HTML. Do not use an AI model to read prices.
- Save the source URL and the exact price text each price came from.

### 4. Official partner APIs (optional, later)
Leave an adapter slot for the Airalo Partner API (needs partner credentials). Use the recommended retail price, never `net_price`. Do not use MobiMatter's partner API for display prices: its `retailPrice` is set by the merchant, not the public price.

## Price accuracy rules

1. Every price stores: amount, original currency, source, source URL, checked time, and raw text or payload.
2. Show the current list price as the main price. Show coupons separately ("$8.50 with code X") and never rank by them. Never read a struck-through price as current.
3. Convert non-USD prices with a daily exchange rate, display as "about $2.90 (€2.49)", and store the rate and its date. Keep the original amount as the source of truth.
4. Freshness, from the check time:
   - Up to 72 hours: normal, labeled "Checked 5 hours ago"
   - 72 hours to 7 days: shown with a visible "May have changed" note, and not eligible for "Lowest price"
   - Over 7 days: hide the price, show "Check on {provider}"
5. If two sources differ by more than 5% for the same plan, show the most recently checked one, mark it "Sources disagree", make it ineligible for "Lowest price", and add it to the admin review list.
6. Hold for review instead of publishing: prices of zero or below, a change of more than 40% since the last check, missing currency, or a provider's plan count falling by more than half.
7. A failed refresh never erases or re-dates old prices. They keep their real check time and age out.
8. Free trials and new-customer offers go in their own section, not in the lowest-price ranking.
9. Store money as integer minor units plus a currency code. No floats.

## Matching plans to a search

Quick choices: **1 GB, 5 GB, 10 GB, Unlimited** and **1, 5, 10, 30 days**.

Providers rarely sell exactly those lengths (7, 15 and 30 days are common), so:
- A plan fits if it has at least the data requested **and** at least the days requested. A 5 GB / 30-day plan fits a 5-day trip.
- Label each result "Exact match" or "Covers your trip". Offer an "Exact only" filter.
- Always display the plan's real size and validity, never the searched values.
- Unlimited search returns only unlimited plans. Show the daily high-speed cap and the speed after it when known, otherwise "Limits not stated". Omit price per GB.
- A daily plan such as 1 GB/day for 5 days is its own type, labeled "1 GB per day". Do not mix it up with 1 GB total.
- Include regional and global plans that cover the country, labeled "Europe, 39 countries", with a "Single country only" filter.
- Pay-as-you-go plans are labeled as such and never shown as a fixed bundle.
- Default sort is total price, low to high. Also offer price per GB, longest validity and most recently checked.

Put all matching in one pure function with thorough unit tests.

## Buy links

- The button reads "Buy on {provider}", opens a new tab and uses `rel="noopener noreferrer"`.
- Link as deep as possible: exact plan, then the provider's country page, then its homepage. Store URL templates per provider and confirm each one lands on the right country.
- esimdata's `buy_url` redirects through esimdata and may earn them commission. Prefer our direct provider link. Use `buy_url` only when we have no working direct link, and disclose it.
- Beside the button: "Final price is set on the provider's site."

## Pages

**Home:** country search with flags, aliases (UAE, UK, USA, Türkiye/Turkey) and full keyboard support; the data and day choices; popular destinations.

**`/esim/[country]`:** the main page. All choices live in the URL so results can be shared.
- **Price grid:** rows are 1 GB, 5 GB, 10 GB, Unlimited; columns are 1, 5, 10, 30 days. Each cell shows the lowest eligible price and its provider. Selecting a cell filters the list below. Empty cells say "None found".
- **Plan list:** provider, data, validity, price, price per GB, network/5G, hotspot, coverage, check time, buy button.
- Filters: provider, single country, exact only, 5G, hotspot. Compare up to 3 plans side by side.
- "Check prices again" refreshes that country from the APIs, rate limited to once per country per hour.

**`/providers`:** every provider with its site link, how it is priced and when last checked.

**`/how-prices-work`:** sources, refresh timing, limits, and credits to esimdata.app and eSIMAdvice. Credits also go in the footer.

**`/admin`:** one owner, Supabase magic link, only `ADMIN_EMAIL` allowed, checked on the server for every action.
- **Add a site** without code or a redeploy: name, URL, logo, country URL template, and a price source: esimdata slug, eSIMAdvice slug, page adapter with selectors, manual, or link-only.
- **Test before saving:** pick a country and preview the plans found beside a link to the live page. A site can be enabled only after I approve the preview.
- Edit, pause or remove a site. Enter or correct a price by hand with source URL and check date (manual prices follow the same freshness rules).
- Review list, refresh log with errors, CSV import and export.

URLs entered in admin are fetched by our server, so allow only public http/https hosts, block private and metadata IP ranges (re-check after redirects), and cap time and size.

## Database

Tables: `providers`, `provider_sources`, `countries`, `plans`, `plan_countries`, `price_checks` (append-only history), `current_prices`, `exchange_rates`, `refresh_runs`, `review_items`.

- Use SQL migrations in the repo, and indexes for country + data + validity + price.
- Row Level Security on every table: the public can read published data only; writes happen on the server. The service key never reaches the browser.
- Each source implements one typed `PriceAdapter` returning normalized, Zod-validated plans, so one failing source cannot break the others.

## Refresh

- A daily Vercel cron, protected by `CRON_SECRET`, refreshes the 40 most popular destinations plus any country searched in the last 14 days. Work in small resumable batches: Hobby allows daily crons and 300-second functions.
- If a searched country has no data or its last refresh is over 24 hours old, show stored results immediately, refresh in the background, and update the page when done.
- Use GitHub Actions with Playwright only for permitted sites that truly need a browser.

## Design

Modern, beautiful and quick to read on a phone in an airport.

- Follow the `frontend-design` process: write a short design plan (4–6 named colors, type, layout wireframes, principles), critique it for anything generic, then **show me the plan before building**.
- The price grid is the signature element, treated like a well-made fare table. Spend the boldness there and keep everything around it quiet.
- Take cues from the subject: arrivals, borders, signal, fare tables, SIM hardware. Choose a palette and typefaces specific to this, with tabular figures so prices line up.
- Avoid: indigo or purple gradients, rows of identical rounded stat cards, all-caps mini labels above headings, cream with serif and terracotta, black with neon accent, fade-up animation on every section.
- Light and dark themes. On phones the plan table becomes a compact list, and the grid stays usable without sideways page scrolling.
- WCAG 2.2 AA, visible focus, reduced motion respected, no meaning carried by color alone.
- Design the loading, empty, stale, refreshing and source-failed states. Plain, short copy.

**My earlier version**, "eSIM Rate Hub", is a reference for features, not for looks: https://share.gemini.google/0q0SzgsYw0pU. It has lowest-price summaries for 5 GB, 10 GB and unlimited; country, data, duration, text and sort controls; a rate table; a 21-provider directory; add rate, add country, import, export and dark mode. Keep those abilities. Its prices are hand-entered, so **do not import them**.

## Phases

**1. Prove the prices, before any UI.** Build the adapters as scripts. For Japan, Turkey, Saudi Arabia, UAE, Bahamas and the United States, produce `docs/coverage.md`: per provider, the source used, plans found, check time, buy-link result and problems. Then compare at least 3 plans per priced provider with the provider's live page and list both prices. **Stop and show me.** Any provider with a mismatch stays unpublished until fixed.

**2. Data layer.** Supabase migrations, matching, freshness, conflict and review rules, daily refresh, tests.

**3. Design plan.** Stop for my approval.

**4. Public site.** Home, country page, providers, how prices work.

**5. Admin.** Add-site flow, manual prices, review list, import and export.

**6. Ship.** Deploy to Vercel, set environment variables, check that the cron runs in production, and write a README covering setup, adding a site and fixing a broken adapter.

## Done when

- [ ] All 21 providers appear, each with verified prices or an honest link-only state
- [ ] A spot check of 20 displayed prices across 5 countries matches the live provider pages, with results in `docs/price-audit.md`
- [ ] Every price shows when it was checked, and stale or disputed prices never win "Lowest price"
- [ ] I can add a new site from `/admin` without touching code
- [ ] Every buy button opens the correct provider and country
- [ ] Unit tests cover matching, currency, struck-through prices, coupons, daily plans, unlimited plans and freshness; adapters are tested against saved fixtures
- [ ] End-to-end test passes: search a country, pick a grid cell, open a buy link
- [ ] Lint, type check and build pass; Lighthouse mobile is 90+ for performance and accessibility
- [ ] You have looked at screenshots at 375, 768 and 1440 px in both themes and fixed what looked wrong

Report plainly anything that could not be verified. Do not mark a price source as working unless you compared it with the live site.
