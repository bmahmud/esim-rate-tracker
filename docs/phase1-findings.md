# Phase 1 findings: proving the prices

Checked on 31 Dec 2026. Generated detail lives in [coverage.md](coverage.md); this page explains it.

## Where the live sources differ from SPEC.md

| Topic | SPEC said | Live source showed | What we did |
|---|---|---|---|
| esimdata paging | "confirm limit and paging; fetch complete results per country" | `limit` max **50**, **no paging**, **no provider filter** (REST and MCP). Japan has 8,334 plans from 93 providers. | Query each grid tier (1/5/10 GB, Unlimited × 1/5/10/30 days) with one plan per provider: 54 queries per country. 12 of 16 tier queries per country were still cut off at 50. Where a tracked provider was not reached, we fall back to eSIMAdvice (your decision). |
| esimdata `days` / `gb` | "confirm whether they mean at least" | They do mean "at least". | Our matching uses the same rule. |
| esimdata price | price, currency | `price` is a string in the provider's own currency ("0.19 EUR", "21.00 AUD"); `price_usd` is a conversion. | We store the original string as the source of truth. |
| esimdata buy links | `buy_url` redirects via esimdata | `GET /api/v1/plans/{id}` also returns `url`: the provider's own deep link. | We use the deep link and never fetch `/go/` (robots.txt disallows it). |
| eSIMAdvice timestamps | "plans have no timestamp" | Each plan has `source.lastSyncedAt`. | We use it, with `/freshness.json` as fallback. |
| eSIMAdvice currency | — | Only USD values; the original currency is not given. | Flagged: for non-USD sellers the amount may be eSIMAdvice's conversion. |
| eSIMAdvice ages | Roamless 168 d, RedteaGO 49 d | Same. Others are 0–7 days old, so most fallback prices fall in "May have changed" and cannot win Lowest price. | — |

## Results by provider (status from coverage.md)

**Verified** (at least 3 live matches, none unverified): RedteaGO, Airhub, esim.io, eSIM Dubai (UAE only).

**Primary source verified, fallback not:** MobiMatter (esimdata 3/3 match), Nomad (4/5) and Ubigi (esimdata 3/3). Their misses are eSIMAdvice fallback prices, or pages where the plan sits behind a selector. They count as unpublished until the fallback is either verified or dropped.

**Unverified: the live page could not be read reliably** (no mismatches were found, but none were confirmed):
- Airalo, GigSky, Roamless, Breeze: the plan is picked with sliders or selectors, and Airalo sometimes serves a bot check. These need a per-site script that selects the plan, or a manual spot check.
- Jetpac: 1 match. Its other plans sit behind validity tabs, and the checker refuses to guess which tab a price belongs to.
- Keepgo: robots.txt disallows `/products/`, so we do not fetch its pages. Buy links can still point there, but we cannot check them automatically.
- Saily: our client could not read robots.txt (blocked), so we fetch nothing there. Prices come from eSIMAdvice only.
- nadanada: no country page found, so prices come from eSIMAdvice only.
- Blue eSIM: the server-side page gives **EUR** (as SPEC says), but a browser in the US is shown **USD**, so the two cannot be compared directly. Choose: store EUR and verify with a EUR session, or read the USD price.
- Breeze: esimdata gives **AUD**, while the site shows USD in a US browser. Same currency question.

**Mismatches found:** none. The first run flagged two Jetpac mismatches; both were a checker error (validity tabs) and are fixed, with a unit test.

**Not tracked (link only):**
- SimOptions: Cloudflare challenges our server client (`cf-mitigated: challenge`). We do not bypass it.
- YFi Net: prices load from the site's own private backend; there is no public endpoint.
- Monty: no prices in the HTML, but a real browser renders a clean price table. A permitted browser adapter (GitHub Actions + Playwright) would work.
- Trip.com and eSIMDB: link only, as specified.

## Other things to know
- MobiMatter is a marketplace. esimdata vs eSIMAdvice differences for MobiMatter in the US are probably different merchants' plans with the same size and validity, not real disagreements. Phase 2 matching must key MobiMatter plans by merchant.
- esim.io unlimited plan codes hint at a daily cap ("UNLIMITEDJPN3GB…"), but the data field disagrees, so we show "Limits not stated".
- Buy links: deep links landed on the right country for nearly every esimdata provider. RedteaGO Bahamas only has a Caribbean regional plan, and the Breeze US template 404s.

## Decisions needed from you before Phase 2
1. **Unverified providers.** Publish only the verified ones for now, or should I write per-site verification scripts for Airalo, GigSky, Roamless, Breeze and Jetpac?
2. **Currency for Blue eSIM and Breeze.** Keep the source currency (EUR / AUD, converted for display), or use the USD a US visitor sees?
3. **eSIMAdvice fallback.** It stays unpublished until verified. Keep it, or drop it and accept gaps?
4. **Monty.** Build a browser adapter (GitHub Actions), or keep it link-only?
5. **SimOptions.** Link-only, or ask SimOptions for permission or a feed?
