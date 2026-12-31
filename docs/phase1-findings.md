# Phase 1 findings: proving the prices

Checked on 31 Dec 2026. The generated details are in [coverage.md](coverage.md). This page explains them and records the decisions taken.

## Decisions taken (31 Dec 2026)

| Question | Decision | What changed |
|---|---|---|
| Unverified providers | Write per-site check scripts for Airalo, GigSky, Roamless, Breeze and Jetpac | `scripts/live-checks/sites.ts`. Each check does what a visitor would do: choose USD, decline cookies, close a promo pop-up, pick a tab, validity or size. Nothing logs in, buys, or gets around bot protection. |
| Currency for Blue eSIM and Breeze | Use the USD a US visitor sees | **Breeze**: a new page adapter reads breezesim.com (Shopify JSON-LD, USD) instead of esimdata's AUD. **Blue eSIM**: Blue's server page is EUR, and its own script converts to USD. We read the rate from that script on each run and apply the same rounding. If the script can't be read, or its code has changed, the adapter keeps EUR. |
| eSIMAdvice backup | Keep it, unpublished until checked | It is now checked on its own (3 live comparisons) and reported in its own column. Unverified backup plans are left out of the plan counts and are not published. |
| Monty | You were unsure. **Recommendation: link-only for now.** | Monty's prices exist only after its JavaScript runs. That would need a scheduled browser job (e.g. GitHub Actions + Playwright), which is more moving parts than one provider is worth before launch. Revisit after Phase 3. |
| SimOptions | Link only | Set to link-only in the seed. The page adapter code stays, unused. |
| GigSky during sales | Keep the current rule | GigSky stays unpublished while its page shows a sale price our sources don't have. It comes back by itself once the daily live check matches again. |
| Keepgo and Saily | Link only | Neither can be checked (Keepgo's robots.txt forbids it; Saily's robots.txt can't be read). Shown as "Price not tracked. Check on {provider}." |
| nadanada | Publish its current eSIMAdvice prices without a live check | It is often the cheapest, and it has no country page to check against. Flagged in the seed with `publishWithoutLiveCheck`; its prices must be labelled as not checked on the live site. The freshness rules still apply: its copy is 5.7 days old, so it shows "May have changed", can't win "Lowest price", and is hidden after 7 days until eSIMAdvice syncs it again. |

## Where the live sources differ from SPEC.md

| Topic | SPEC said | Live source showed | What we did |
|---|---|---|---|
| esimdata paging | "confirm limit and paging; fetch complete results per country" | `limit` max **50**, **no paging**, **no provider filter** (REST and MCP). Japan has 8,334 plans from 93 providers. | We query each grid tier (1/5/10 GB, Unlimited × 1/5/10/30 days) with one plan per provider: 54 queries per country. 12 of the 16 tier queries per country were still cut off at 50. Where a tracked provider was not reached, the eSIMAdvice backup fills in, but only once it is verified. |
| esimdata `days` / `gb` | "confirm whether they mean at least" | They do mean "at least". | Our matching uses the same rule. |
| esimdata price | price, currency | `price` is a string in the provider's own currency ("0.19 EUR", "21.00 AUD"); `price_usd` is a conversion. | We store the original string as the source of truth. |
| esimdata buy links | `buy_url` redirects via esimdata | `GET /api/v1/plans/{id}` also returns `url`: the provider's own deep link. | We use the deep link and never fetch `/go/` (robots.txt disallows it). |
| eSIMAdvice timestamps | "plans have no timestamp" | Each plan has `source.lastSyncedAt`. | We use it, with `/freshness.json` as fallback. |
| eSIMAdvice currency | — | USD values only; the original currency is not given. | For non-USD sellers the amount may be eSIMAdvice's own conversion. |
| Blue eSIM currency | EUR | The server sends EUR. A US browser shows USD, converted by Blue's own script (rate 1.17, then rounding to amounts ending in 5 or 9 cents). | We apply Blue's conversion and keep the EUR price and the rate in `raw`. This matched the live page 3 of 3 times. |

## Results by provider (from coverage.md)

**Verified** (3 live matches, no mismatches, none unverified):
- Airalo, Nomad and Breeze: the main source *and* the eSIMAdvice backup are verified.
- MobiMatter and Ubigi: the main source (esimdata) is verified. Their eSIMAdvice backups are not (see below).
- Roamless, RedteaGO, Airhub and Jetpac (esimdata).
- esim.io, Blue eSIM (USD) and eSIM Dubai (UAE only), from page adapters.

**Mismatch: GigSky stays unpublished.** GigSky is running a site-wide sale ("Biggest Sale Ends In 3d"). Its page shows, for example, Japan 1 GB / 7 days as ~~$2.99~~ **$2.39**. esimdata and eSIMAdvice both still have $2.99, the struck "was" price. All 6 checks showed the same pattern: 20% off on 1 GB plans, 30% off on some others. GigSky's own plan data lists this as a discount with a code (`HOLIDAY26`), but the page applies it automatically. Showing $2.99 now would mean showing a struck price as current, so GigSky stays unpublished. The sale should end in about 3 days, after which the next check should match again.

**eSIMAdvice backups that stay unpublished:**
- MobiMatter: 1 match, 2 unverified. The plan sits on a different merchant's page, or the price shown is a "from" price.
- Ubigi: 0 of 3 could be read. The country page doesn't list the eSIMAdvice plan's size together with its validity.

**Published without a live check (your decision):** nadanada. Prices come from eSIMAdvice only (5.7 days old at this check), and no country page exists to compare them with.

**Link only:** Keepgo (robots.txt), Saily (robots.txt unreadable), SimOptions (bot protection), Monty (see the decision above), YFi Net (no public data), Trip.com and eSIMDB (as specified).

## How the live check decides
- It reads the page in a real browser, finds the block showing the plan's size, and takes the first current (not struck-through) price after it.
- The validity must be tied to that size. It can sit next to the size, be the only validity in the block, or, for Airalo and Roamless, be the validity heading the plan sits under.
- A validity shown after a row's price belongs to the next row and is never used.
- A different currency, a missing size, or more than one possible validity gives "unverified", never a match.
- When the stored price equals the page's struck price, the mismatch says so (GigSky).
- Unit tests cover all of these rules (`tests/unit/live-reading.test.ts`).

## Limits of this check
- Each provider is checked on 3 plans (plus 3 for its eSIMAdvice backup), mostly in Japan, Turkey and Saudi Arabia, and mostly 1 GB plans. A verified status means those samples matched. It does not prove every plan in every country.
- Breeze's server HTML shows only its first few prices; the rest are drawn by the browser. So the Breeze adapter requires each JSON-LD price to equal the price in Shopify's own variant data on the same page, and the browser check confirms the visible price.
- Blue's USD price depends on Blue's script keeping its current shape. The adapter refuses to convert if it changes.

## Other things to know
- MobiMatter is a marketplace. The four esimdata vs eSIMAdvice disagreements (all MobiMatter, US) are probably different merchants' plans with the same size and validity. Phase 2 must key MobiMatter plans by merchant.
- esim.io unlimited plan codes hint at a daily cap ("UNLIMITEDJPN3GB…"), but the data field disagrees, so we show "Limits not stated".
- Buy links landed on the right country page for every priced provider, except RedteaGO in the Bahamas (only a Caribbean regional plan) and Keepgo (robots.txt).
- Breeze buy links are exact-plan links (`?variant=…`).

## Open questions
None at the end of Phase 1.
