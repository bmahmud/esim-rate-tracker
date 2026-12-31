# Phase 1 price coverage

Generated 2026-12-31 21:24 UTC from a probe run between 2026-12-31 20:26 UTC and 2026-12-31 20:39 UTC.
Ages below are measured from the end of the probe run.

Sources: [esimdata.app](https://esimdata.app) API and [eSIMAdvice](https://esimadvice.com) API (CC BY 4.0), plus our own page adapters.
Regenerate with `npm run prices:probe`, `npm run prices:links`, `npm run prices:verify`, `npm run prices:report`.

## Summary by provider

Status rules: **verified** = every live comparison matched (at least 3). **mismatch** = at least one live price differed. **unverified** = we could not read the live price, so the provider stays unpublished. **no data** = the source returned no plans for these countries.
The eSIMAdvice backup is judged separately on its own live comparisons and stays unpublished until it is verified. Plan counts below exclude an unverified backup.

| Provider | Price source | Countries with plans | Plans | Oldest / newest check | Buy links OK | Live: match / mismatch / unverified | Status | eSIMAdvice backup (live m / mm / uv) |
|---|---|---|---|---|---|---|---|---|
| Airalo | esimdata (+eSIMAdvice) | 6/6 | 109 | 4.7 d (may have changed) / 26 h | 6/6 | 3 / 0 / 0 | verified | verified (3 / 0 / 0) |
| MobiMatter | esimdata (+eSIMAdvice) | 6/6 | 67 | 26 h / 26 h | 6/6 | 3 / 0 / 0 | verified | unpublished (1 / 0 / 2) |
| Nomad | esimdata (+eSIMAdvice) | 6/6 | 167 | 3.7 d (may have changed) / 26 h | 6/6 | 3 / 0 / 0 | verified | verified (3 / 0 / 0) |
| GigSky | esimdata (+eSIMAdvice) | 6/6 | 29 | 26 h / 26 h | 6/6 | 0 / 3 / 0 | **mismatch: unpublished** | **mismatch: unpublished** (0 / 3 / 0) |
| Ubigi | esimdata (+eSIMAdvice) | 6/6 | 64 | 26 h / 26 h | 6/6 | 3 / 0 / 0 | verified | unpublished (0 / 0 / 3) |
| Breeze | page: breeze (+eSIMAdvice) | 6/6 | 104 | 0 h / 0 h | 6/6 | 3 / 0 / 0 | verified | verified (3 / 0 / 0) |
| Roamless | esimdata | 6/6 | 25 | 26 h / 26 h | 6/6 | 3 / 0 / 0 | verified | - |
| RedteaGO | esimdata | 6/6 | 41 | 26 h / 26 h | 5/6 | 3 / 0 / 0 | verified | - |
| Keepgo | link-only | 0/6 | 0 | - | 0/6 | 0 / 0 / 3 | link only | - |
| Airhub | esimdata | 6/6 | 194 | 26 h / 26 h | 6/6 | 3 / 0 / 0 | verified | - |
| Jetpac | esimdata | 6/6 | 50 | 26 h / 26 h | 6/6 | 3 / 0 / 0 | verified | - |
| Saily | link-only | 0/6 | 0 | - | 0/6 | 0 / 0 / 3 | link only | - |
| nadanada | eSIMAdvice | 6/6 | 133 | 5.7 d (may have changed) / 5.7 d (may have changed) | 0/6 | 0 / 0 / 3 | published without live check (owner decision 2026-12-31; freshness rules apply) | - |
| esim.io | page: esimio | 6/6 | 86 | 0 h / 0 h | 6/6 | 3 / 0 / 0 | verified | - |
| Blue eSIM | page: blueesim | 6/6 | 44 | 0 h / 0 h | 6/6 | 3 / 0 / 0 | verified | - |
| SimOptions | link-only | 0/6 | 0 | - | 0/6 | not run | link only | - |
| eSIM Dubai | page: esimdubai | 1/6 | 7 | 0 h / 0 h | 1/6 | 3 / 0 / 0 | verified | - |
| YFi Net | investigate | 0/6 | 0 | - | 0/6 | not run | link only (no reliable source) | - |
| Monty eSIM | link-only | 0/6 | 0 | - | 6/6 | not run | link only | - |
| Trip.com | link-only | 0/6 | 0 | - | 0/6 | not run | link only | - |
| eSIMDB | link-only | 0/6 | 0 | - | 0/6 | not run | link only | - |

## Japan (JP)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice backup (12/16 tiers not reachable in esimdata) | 16 | 4.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| MobiMatter | esimdata, partial (2/16 tiers not reachable); eSIMAdvice backup has 62 plans, unpublished until verified | 23 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:a1d425bf-282f-4af8-a31c-078439a7f0ae |  |
| Nomad | esimdata + eSIMAdvice backup (9/16 tiers not reachable in esimdata) | 40 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:eae2b3d0-6985-4301-adc3-9fa86800f4c2 |  |
| GigSky | esimdata, partial (10/16 tiers not reachable); eSIMAdvice backup has 48 plans, unpublished until verified | 3 | 26 h / 26 h | OK (esimdata-detail) plan gigsky:52687-1024mb-7d |  |
| Ubigi | esimdata, partial (10/16 tiers not reachable); eSIMAdvice backup has 33 plans, unpublished until verified | 10 | 26 h / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_JPN_DF_UNLIMITED_8D_FUP5 |  |
| Breeze | page adapter (breeze) | 15 | 0 h / 0 h | OK (page) 15 plans read from this page |  |
| Roamless | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 1 | 26 h / 26 h | OK (esimdata-detail) plan roamless:JP-RW1 |  |
| RedteaGO | esimdata, partial (2/16 tiers not reachable; no eSIMAdvice copy) | 8 | 26 h / 26 h | OK (esimdata-detail) plan redteago:11822 |  |
| Keepgo | link only: robots.txt disallows its product pages, so prices can't be checked. Link only. | 0 | - | ? (esimdata-detail) plan keepgo:27-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (3/16 tiers not reachable; no eSIMAdvice copy) | 8 | 26 h / 26 h | OK (esimdata-detail) plan airhub:46 |  |
| Jetpac | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 6 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:JAPAN-5GB-1D |  |
| Saily | link only: robots.txt unreadable for our client, so prices can't be checked. Link only. | 0 | - | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 13 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 17 | 0 h / 0 h | OK (page) 17 plans read from this page | 1: 6 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 6 | 0 h / 0 h | OK (page) 6 plans read from this page |  |
| SimOptions | link only: Automated reads get a bot-protection challenge; not bypassed. | 0 | - | ? (template) candidate template HTTP 403: needs a browser check |  |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | link only: Prices are drawn in the browser only; no server-side data. Link only for now. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Turkey (TR)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice backup (12/16 tiers not reachable in esimdata) | 13 | 4.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| MobiMatter | esimdata, partial (3/16 tiers not reachable); eSIMAdvice backup has 68 plans, unpublished until verified | 6 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:4f2e7673-11da-4ed7-ac33-03864200a89f |  |
| Nomad | esimdata + eSIMAdvice backup (12/16 tiers not reachable in esimdata) | 25 | 3.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| GigSky | esimdata, partial (12/16 tiers not reachable); eSIMAdvice backup has 52 plans, unpublished until verified | 1 | 26 h / 26 h | OK (template) candidate template |  |
| Ubigi | esimdata, partial (10/16 tiers not reachable); eSIMAdvice backup has 37 plans, unpublished until verified | 8 | 26 h / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_TURKEY_DF_UNLIMITED_1D_FUP5 |  |
| Breeze | page adapter (breeze) | 19 | 0 h / 0 h | OK (page) 19 plans read from this page |  |
| Roamless | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 2 | 26 h / 26 h | OK (esimdata-detail) plan roamless:TR-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 10 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12155 |  |
| Keepgo | link only: robots.txt disallows its product pages, so prices can't be checked. Link only. | 0 | - | ? (esimdata-detail) plan keepgo:18-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (2/16 tiers not reachable; no eSIMAdvice copy) | 48 | 26 h / 26 h | OK (esimdata-detail) plan airhub:1644 |  |
| Jetpac | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 5 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:TURKEY-UNLIMITEDGB-1D |  |
| Saily | link only: robots.txt unreadable for our client, so prices can't be checked. Link only. | 0 | - | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 24 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 16 | 0 h / 0 h | OK (page) 16 plans read from this page | 1: 1 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 8 | 0 h / 0 h | OK (page) 8 plans read from this page |  |
| SimOptions | link only: Automated reads get a bot-protection challenge; not bypassed. | 0 | - | ? (template) candidate template HTTP 403: needs a browser check |  |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | link only: Prices are drawn in the browser only; no server-side data. Link only for now. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Saudi Arabia (SA)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice backup (9/16 tiers not reachable in esimdata) | 18 | 4.7 d (may have changed) / 26 h | OK (esimdata-detail) plan airalo:saudi-arabia-3days-unlimited |  |
| MobiMatter | esimdata (all 16 grid tiers known) | 11 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:08d2039e-3108-42a8-a134-1afda9d7be7f |  |
| Nomad | esimdata + eSIMAdvice backup (6/16 tiers not reachable in esimdata) | 33 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:900cba67-4fbf-478f-a516-319d4c0a3fff |  |
| GigSky | esimdata, partial (11/16 tiers not reachable); eSIMAdvice backup has 37 plans, unpublished until verified | 2 | 26 h / 26 h | OK (template) candidate template |  |
| Ubigi | esimdata, partial (12/16 tiers not reachable); eSIMAdvice backup has 27 plans, unpublished until verified | 11 | 26 h / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_KSA_DF_UNLIMITED_7D_FUP5 |  |
| Breeze | page adapter (breeze) | 19 | 0 h / 0 h | OK (page) 19 plans read from this page |  |
| Roamless | esimdata (all 16 grid tiers known) | 5 | 26 h / 26 h | OK (esimdata-detail) plan roamless:SA-RW1 |  |
| RedteaGO | esimdata, partial (5/16 tiers not reachable; no eSIMAdvice copy) | 4 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12045 |  |
| Keepgo | link only: robots.txt disallows its product pages, so prices can't be checked. Link only. | 0 | - | ? (esimdata-detail) plan keepgo:22-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (1/16 tiers not reachable; no eSIMAdvice copy) | 56 | 26 h / 26 h | OK (esimdata-detail) plan airhub:5276 |  |
| Jetpac | esimdata, partial (6/16 tiers not reachable; no eSIMAdvice copy) | 10 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:SAUDI-ARABIA-UNLIMITEDGB-1D |  |
| Saily | link only: robots.txt unreadable for our client, so prices can't be checked. Link only. | 0 | - | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 26 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 14 | 0 h / 0 h | OK (page) 14 plans read from this page |  |
| Blue eSIM | page adapter (blueesim) | 5 | 0 h / 0 h | OK (page) 5 plans read from this page |  |
| SimOptions | link only: Automated reads get a bot-protection challenge; not bypassed. | 0 | - | ? (template) candidate template HTTP 403: needs a browser check |  |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | link only: Prices are drawn in the browser only; no server-side data. Link only for now. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## United Arab Emirates (AE)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice backup (12/16 tiers not reachable in esimdata) | 16 | 4.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| MobiMatter | esimdata (all 16 grid tiers known) | 10 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:947d0e13-6de5-43b5-8259-e162c55775ae |  |
| Nomad | esimdata + eSIMAdvice backup (1/16 tiers not reachable in esimdata) | 27 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:413d9024-23bd-45ec-87ee-650b587a93e5 |  |
| GigSky | esimdata, partial (7/16 tiers not reachable); eSIMAdvice backup has 37 plans, unpublished until verified | 6 | 26 h / 26 h | OK (esimdata-detail) plan gigsky:52448-1024mb-15d |  |
| Ubigi | esimdata, partial (6/16 tiers not reachable); eSIMAdvice backup has 21 plans, unpublished until verified | 11 | 26 h / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_UAE_UNLIMITED_1D_FUP7 |  |
| Breeze | page adapter (breeze) | 19 | 0 h / 0 h | OK (page) 19 plans read from this page |  |
| Roamless | esimdata (all 16 grid tiers known) | 5 | 26 h / 26 h | OK (esimdata-detail) plan roamless:AE-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 6 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12167 |  |
| Keepgo | link only: robots.txt disallows its product pages, so prices can't be checked. Link only. | 0 | - | ? (esimdata-detail) plan keepgo:22-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata (all 16 grid tiers known) | 56 | 26 h / 26 h | OK (esimdata-detail) plan airhub:1704 |  |
| Jetpac | esimdata, partial (4/16 tiers not reachable; no eSIMAdvice copy) | 11 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:UNITED-ARAB-EMIRATES-UNLIMITEDGB-1D |  |
| Saily | link only: robots.txt unreadable for our client, so prices can't be checked. Link only. | 0 | - | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 25 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 18 | 0 h / 0 h | OK (page) 18 plans read from this page | 1: 13 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 8 | 0 h / 0 h | OK (page) 8 plans read from this page |  |
| SimOptions | link only: Automated reads get a bot-protection challenge; not bypassed. | 0 | - | ? (template) candidate template HTTP 403: needs a browser check |  |
| eSIM Dubai | page adapter (esimdubai) | 7 | 0 h / 0 h | OK (page) 7 plans read from this page |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | link only: Prices are drawn in the browser only; no server-side data. Link only for now. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Bahamas (BS)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata (all 16 grid tiers known) | 16 | 26 h / 26 h | OK (esimdata-detail) plan airalo:jitney-mobile-7days-1gb-x |  |
| MobiMatter | esimdata (all 16 grid tiers known) | 8 | 26 h / 26 h | OK (template) candidate template |  |
| Nomad | esimdata (all 16 grid tiers known) | 7 | 26 h / 26 h | OK (esimdata-detail) plan nomad:51988163-98aa-452d-8701-0c08b5e35107 |  |
| GigSky | esimdata, partial (1/16 tiers not reachable); eSIMAdvice backup has 40 plans, unpublished until verified | 13 | 26 h / 26 h | OK (esimdata-detail) plan gigsky:52695-1024mb-7d |  |
| Ubigi | esimdata, partial (2/16 tiers not reachable); eSIMAdvice backup has 21 plans, unpublished until verified | 16 | 26 h / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_BAHAMAS_1GB_7D |  |
| Breeze | page adapter (breeze) | 13 | 0 h / 0 h | OK (page) 13 plans read from this page |  |
| Roamless | esimdata (all 16 grid tiers known) | 10 | 26 h / 26 h | OK (esimdata-detail) plan roamless:BS-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 5 | 26 h / 26 h | **wrong/failed** (esimdata-detail) plan redteago:12364 page does not name Bahamas |  |
| Keepgo | link only: robots.txt disallows its product pages, so prices can't be checked. Link only. | 0 | - | ? (esimdata-detail) plan keepgo:20-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (2/16 tiers not reachable; no eSIMAdvice copy) | 9 | 26 h / 26 h | OK (esimdata-detail) plan airhub:6183 |  |
| Jetpac | esimdata, partial (3/16 tiers not reachable; no eSIMAdvice copy) | 9 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:BAHAMAS-1GB-4D |  |
| Saily | link only: robots.txt unreadable for our client, so prices can't be checked. Link only. | 0 | - | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 12 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 5 | 0 h / 0 h | OK (page) 5 plans read from this page |  |
| Blue eSIM | page adapter (blueesim) | 7 | 0 h / 0 h | OK (page) 7 plans read from this page |  |
| SimOptions | link only: Automated reads get a bot-protection challenge; not bypassed. | 0 | - | ? (template) candidate template HTTP 403: needs a browser check |  |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | link only: Prices are drawn in the browser only; no server-side data. Link only for now. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## United States (US)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice backup (11/16 tiers not reachable in esimdata) | 30 | 4.7 d (may have changed) / 26 h | OK (esimdata-detail) plan airalo:change-in-3days-UNL |  |
| MobiMatter | esimdata, partial (2/16 tiers not reachable); eSIMAdvice backup has 61 plans, unpublished until verified | 9 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:5d046f03-5077-41dc-b71c-76aca0d2030b |  |
| Nomad | esimdata + eSIMAdvice backup (2/16 tiers not reachable in esimdata) | 35 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:f2ec21e4-c602-46b1-a1c1-7ce39995b307 |  |
| GigSky | esimdata, partial (9/16 tiers not reachable); eSIMAdvice backup has 41 plans, unpublished until verified | 4 | 26 h / 26 h | OK (esimdata-detail) plan gigsky:52449-51200mb-90d |  |
| Ubigi | esimdata, partial (10/16 tiers not reachable); eSIMAdvice backup has 26 plans, unpublished until verified | 8 | 26 h / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_USA_UNLIMITED_1D_FUP7 |  |
| Breeze | page adapter (breeze) | 19 | 0 h / 0 h | OK (page) 19 plans read from this page |  |
| Roamless | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 2 | 26 h / 26 h | OK (esimdata-detail) plan roamless:US-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 8 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12181 |  |
| Keepgo | link only: robots.txt disallows its product pages, so prices can't be checked. Link only. | 0 | - | ? (esimdata-detail) plan keepgo:29-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata (all 16 grid tiers known) | 17 | 26 h / 26 h | OK (esimdata-detail) plan airhub:3133 |  |
| Jetpac | esimdata, partial (11/16 tiers not reachable; no eSIMAdvice copy) | 9 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:UNITED-STATES-OF-AMERICA-10GB-1D |  |
| Saily | link only: robots.txt unreadable for our client, so prices can't be checked. Link only. | 0 | - | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 33 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 16 | 0 h / 0 h | OK (page) 16 plans read from this page | 1: 1 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 10 | 0 h / 0 h | OK (page) 10 plans read from this page |  |
| SimOptions | link only: Automated reads get a bot-protection challenge; not bypassed. | 0 | - | ? (template) candidate template HTTP 403: needs a browser check |  |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | link only: Prices are drawn in the browser only; no server-side data. Link only for now. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Main source vs eSIMAdvice (same plan, both sources)

Same provider, plan type, data, validity and scope; cheapest price per source. Over 5% apart means "Sources disagree".
Different currencies are listed but not compared: eSIMAdvice returns USD only, possibly converted.

| Country | Provider | Plan | Main source | eSIMAdvice | Diff | Note |
|---|---|---|---|---|---|---|
| US | mobimatter | 5 GB / 30 d (regional 3) | 5.99 USD (2026-12-30 18:15 UTC) | 17.99 USD (2026-12-25 03:53 UTC) | 200.3% | **sources disagree** |
| US | mobimatter | 5 GB / 30 d | 6.99 USD (2026-12-30 18:15 UTC) | 5.99 USD (2026-12-25 03:53 UTC) | 16.7% | **sources disagree** |
| US | mobimatter | 10 GB / 30 d (regional 3) | 9.99 USD (2026-12-30 18:15 UTC) | 29.99 USD (2026-12-25 03:53 UTC) | 200.2% | **sources disagree** |
| US | mobimatter | 10 GB / 30 d | 10.99 USD (2026-12-30 18:15 UTC) | 9.99 USD (2026-12-25 03:53 UTC) | 10.0% | **sources disagree** |

146 plans were found in both sources; 4 differ by more than 5% (listed above, plus any currency mismatches).

## Live comparison with provider pages

Each row compares one stored price with the price read from the provider's own page in a real browser (Playwright, read-only). "unverified" means the live price could not be read reliably; it is not counted as a match.

| Provider | Country | Plan | Source price (source, checked) | Live price text | Result | Page |
|---|---|---|---|---|---|---|
| mobimatter | JP | JP 5 GB / 15 d | 5.49 USD (esimdata, 2026-12-30 18:15 UTC) | 15 days 5 GB $5.49 | match | [link](https://mobimatter.com/travel-esim/tsimtech-japan-5-gb-esim) |
| mobimatter | TR | TR 5 GB / 30 d | 4.49 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 5 GB $4.49 | match | [link](https://mobimatter.com/travel-esim/nextlink-turkey-5-gb-esim) |
| mobimatter | SA | SA 1 GB / 7 d | 3.49 USD (esimdata, 2026-12-30 18:15 UTC) | 7 days 1 GB $3.49 | match | [link](https://mobimatter.com/travel-esim/nextlink-saudi-arabia-1-gb-esim) |
| mobimatter | JP | JP 3 GB / 5 d | $4.49 (esimadvice, 2026-12-25 03:53 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://mobimatter.com/travel-esim/esimplus-japan-unlimited-3-days-esim) |
| mobimatter | TR | TR 3 GB / 15 d | $3.49 (esimadvice, 2026-12-25 03:53 UTC) | 3GB 15 days | unverified: no current (non-struck) price after the plan size | [link](https://mobimatter.com/travel-esim/nextlink-turkey-5-gb-esim) |
| mobimatter | SA | SA 1 GB / 7 d | $3.49 (esimadvice, 2026-12-25 03:53 UTC) | 7 days 1 GB $3.49 | match | [link](https://mobimatter.com/travel-esim/nextlink-saudi-arabia-1-gb-esim) |
| nomad | JP | JP 10 GB / 30 d | 12.00 USD (esimdata, 2026-12-30 18:15 UTC) | 10 GB 30 DAYS USD 16 USD 12 | match | [link](https://www.nomadesim.com/japan-eSIM) |
| nomad | SA | SA 10 GB / 30 d | 18.00 USD (esimdata, 2026-12-30 18:15 UTC) | 10 GB 30 DAYS USD 18 | match | [link](https://www.nomadesim.com/saudi-arabia-eSIM) |
| nomad | AE | AE 1 GB / 7 d | 4.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 DAYS USD 4 | match | [link](https://www.nomadesim.com/united-arab-emirates-eSIM) |
| nomad | JP | JP 1 GB / 7 d | $4.00 (esimadvice, 2026-12-28 03:57 UTC) | 1 GB 7 DAYS USD 4 | match | [link](https://www.nomadesim.com/japan-eSIM) |
| nomad | TR | TR 1 GB / 7 d | $4.00 (esimadvice, 2026-12-28 03:57 UTC) | 1 GB 7 DAYS USD 4 | match | [link](https://www.nomadesim.com/turkey-eSIM) |
| nomad | SA | SA 1 GB / 7 d | $4.50 (esimadvice, 2026-12-28 03:57 UTC) | 1 GB 7 DAYS USD 4.50 | match | [link](https://www.nomadesim.com/saudi-arabia-eSIM) |
| ubigi | AE | AE 10 GB / 7 d | 17.00 USD (esimdata, 2026-12-30 18:15 UTC) | 10 GB 7 days US$17 | match | [link](https://cellulardata.ubigi.com/rates-and-coverage/uae-data-plans/uae-10gb-7-days/) |
| ubigi | BS | BS 1 GB / 7 d | 7.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 days US$7 | match | [link](https://cellulardata.ubigi.com/rates-and-coverage/bahamas-data-plans/bahamas-1gb-7-days/) |
| ubigi | TR | TR 100 GB / 360 d | 79.00 USD (esimdata, 2026-12-30 18:15 UTC) | 100 GB 360 days US$79 | match | [link](https://cellulardata.ubigi.com/rates-and-coverage/turkey-data-plans/turkey-100gb-360-days/) |
| ubigi | JP | JP 1 GB / 3 d | $3.50 (esimadvice, 2026-12-28 03:56 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://cellulardata.ubigi.com/rates-and-coverage/japan-data-plans/japan-unlimited-8-days/) |
| ubigi | TR | TR 1 GB / 7 d | $3.00 (esimadvice, 2026-12-28 03:57 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://cellulardata.ubigi.com/rates-and-coverage/turkey-data-plans/turkey-unlimited-1-day/) |
| ubigi | SA | SA 1 GB / 7 d | $5.00 (esimadvice, 2026-12-28 03:56 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://cellulardata.ubigi.com/rates-and-coverage/saudi-arabia-data-plans/saudi-arabia-unlimited-7-days/) |
| redteago | JP | JP 1 GB / 30 d | 2.50 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 30 Days USD 2.50 | match | [link](https://esim.redteago.com/esim-japan/data-30days-1gb) |
| redteago | TR | TR 1 GB / 30 d | 1.50 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 30 Days USD 1.50 | match | [link](https://esim.redteago.com/esim-turkiye/data-30days-1gb) |
| redteago | SA | SA 1 GB / 30 d | 3.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 30 Days $3.00 | match | [link](https://esim.redteago.com/esim-saudi-arabia/data-30days-1gb) |
| airalo | BS | BS 1 GB / 7 d | 7.00 USD (esimdata, 2026-12-30 18:15 UTC) | 7 days 1 GB $7.00 USD 15 days | match: steps: currency cookie USD | [link](https://www.airalo.com/bahamas-esim) |
| airalo | US | US 50 GB / 30 d | 40.00 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 50 GB $40.00 USD $11.00 USD $5.00 USD | match: steps: currency cookie USD, tab ^fixed data$ | [link](https://www.airalo.com/united-states-esim) |
| airalo | BS | BS 5 GB / 30 d | 26.50 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 5 GB $26.50 USD | match: steps: currency cookie USD | [link](https://www.airalo.com/bahamas-esim) |
| airalo | JP | JP 1 GB / 3 d | $4.00 (esimadvice, 2026-12-27 03:50 UTC) | 3 days 1 GB $4.00 USD | match: steps: currency cookie USD, tab ^fixed data$ | [link](https://www.airalo.com/japan-esim) |
| airalo | TR | TR 1 GB / 3 d | $4.00 (esimadvice, 2026-12-27 03:50 UTC) | 3 days 1 GB $4.00 USD | match: steps: currency cookie USD, tab ^fixed data$ | [link](https://www.airalo.com/turkey-esim) |
| airalo | SA | SA 1 GB / 3 d | $4.50 (esimadvice, 2026-12-27 03:50 UTC) | 3 days 1 GB $4.50 USD | match: steps: currency cookie USD, tab ^fixed data$ | [link](https://www.airalo.com/saudi-arabia-esim) |
| gigsky | JP | JP 1 GB / 7 d | 2.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 days $2.99 $2.39 | **MISMATCH**: live 2.39 USD vs stored 2.99 USD; stored price equals the page's struck-through ("was") price; the page sells it lower now (sale); steps: closed promo pop-up, tab ^fixed data$, size 1 GB | [link](https://www.gigsky.com/country/esim-in-japan) |
| gigsky | AE | AE 1 GB / 15 d | 3.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 15 days $3.99 $3.19 | **MISMATCH**: live 3.19 USD vs stored 3.99 USD; stored price equals the page's struck-through ("was") price; the page sells it lower now (sale); steps: closed promo pop-up, tab ^fixed data$, size 1 GB | [link](https://www.gigsky.com/country/esim-in-united-arab-emirates) |
| gigsky | BS | BS 1 GB / 7 d | 5.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 days $5.99 $4.79 | **MISMATCH**: live 4.79 USD vs stored 5.99 USD; stored price equals the page's struck-through ("was") price; the page sells it lower now (sale); steps: closed promo pop-up, tab ^fixed data$, size 1 GB | [link](https://www.gigsky.com/country/esim-in-bahamas) |
| gigsky | JP | JP 1 GB / 7 d | $2.99 (esimadvice, 2026-12-30 03:55 UTC) | 1 GB 7 days $2.99 $2.39 | **MISMATCH**: live 2.39 USD vs stored 2.99 USD; stored price equals the page's struck-through ("was") price; the page sells it lower now (sale); steps: closed promo pop-up, tab ^fixed data$, size 1 GB | [link](https://www.gigsky.com/country/esim-in-japan) |
| gigsky | TR | TR 1 GB / 7 d | $2.99 (esimadvice, 2026-12-30 03:55 UTC) | 1 GB 7 days $2.99 $2.39 | **MISMATCH**: live 2.39 USD vs stored 2.99 USD; stored price equals the page's struck-through ("was") price; the page sells it lower now (sale); steps: closed promo pop-up, tab ^fixed data$, size 1 GB | [link](https://www.gigsky.com/country/esim-in-turkey) |
| gigsky | SA | SA 1 GB / 7 d | $6.99 (esimadvice, 2026-12-30 03:55 UTC) | 1 GB 7 days $6.99 $5.59 | **MISMATCH**: live 5.59 USD vs stored 6.99 USD; stored price equals the page's struck-through ("was") price; the page sells it lower now (sale); steps: closed promo pop-up, size 1 GB | [link](https://www.gigsky.com/country/esim-in-saudi-arabia) |
| breeze | JP | JP 1 GB / 7 d | 3.99 USD (page:breeze, 2026-12-31 20:28 UTC) | 7 days 1GB $3.99 | match: steps: see more plans | [link](https://breezesim.com/products/esim-japan) |
| breeze | TR | TR 1 GB / 7 d | 3.99 USD (page:breeze, 2026-12-31 20:31 UTC) | 7 days 1GB $3.99 | match: steps: see more plans | [link](https://breezesim.com/products/esim-turkey) |
| breeze | SA | SA 1 GB / 7 d | 3.99 USD (page:breeze, 2026-12-31 20:33 UTC) | 7 days 1GB $3.99 | match: steps: see more plans | [link](https://breezesim.com/products/esim-saudi-arabia) |
| breeze | JP | JP 1 GB / 7 d | $3.99 (esimadvice, 2026-12-29 03:52 UTC) | 7 days 1GB $3.99 | match: steps: see more plans | [link](https://breezesim.com/products/esim-japan) |
| breeze | TR | TR 1 GB / 7 d | $3.99 (esimadvice, 2026-12-29 03:52 UTC) | 7 days 1GB $3.99 | match: steps: see more plans | [link](https://breezesim.com/products/esim-turkey) |
| breeze | SA | SA 1 GB / 7 d | $3.99 (esimadvice, 2026-12-29 03:52 UTC) | 7 days 1GB $3.99 | match: steps: see more plans | [link](https://breezesim.com/products/esim-saudi-arabia) |
| roamless | JP | JP 1 GB / 30 d | 3.95 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 1 GB $3.95 | match: steps: tab ^data plans?$ | [link](https://roamless.com/esim/japan-esim) |
| roamless | TR | TR 1 GB / 30 d | 3.95 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 1 GB $3.95 | match: steps: tab ^data plans?$ | [link](https://roamless.com/esim/turkey-esim) |
| roamless | SA | SA 1 GB / 30 d | 2.45 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 1 GB $2.45 | match: steps: tab ^data plans?$ | [link](https://roamless.com/esim/saudi-arabia-esim) |
| keepgo | US | US 1 GB / 3650 d | 3.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: disallowed by robots.txt | [link](https://www.keepgo.com/products/usa-esim) |
| keepgo | US | US 5 GB / 3650 d | 6.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: disallowed by robots.txt | [link](https://www.keepgo.com/products/usa-esim) |
| keepgo | US | US 10 GB / 3650 d | 9.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: disallowed by robots.txt | [link](https://www.keepgo.com/products/usa-esim) |
| airhub | JP | JP 1 GB / 7 d | 1.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 Days $1.99 USD | match | [link](https://www.airhubapp.com/esim/japan) |
| airhub | TR | TR 1 GB / 7 d | 1.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 Days $1.99 USD | match | [link](https://www.airhubapp.com/esim/turkey) |
| airhub | SA | SA 1 GB / 7 d | 2.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 Days $2.99 USD | match | [link](https://www.airhubapp.com/esim/saudi-arabia) |
| jetpac | JP | JP 5 GB / 1 d | 6.00 USD (esimdata, 2026-12-30 18:15 UTC) | USD 9 USD 13 5 GB USD 6 | match: steps: validity 1 | [link](https://www.jetpacglobal.com/product-details/japan-esim/) |
| jetpac | SA | SA 10 GB / 30 d | 21.00 USD (esimdata, 2026-12-30 18:15 UTC) | USD 25 USD 33 10 GB USD 21 USD 25 | match: steps: validity 30 | [link](https://www.jetpacglobal.com/product-details/saudi-arabia-esim/) |
| jetpac | AE | AE 10 GB / 1 d | 11.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 day 10 GB USD 11 USD 20.5 | match: steps: validity 1 | [link](https://www.jetpacglobal.com/product-details/united-arab-emirates-esim/) |
| saily | JP | JP 1 GB / 7 d | $3.99 (esimadvice, 2026-12-31 03:57 UTC) | - | unverified: robots.txt unavailable | [link](https://saily.com/) |
| saily | TR | TR 1 GB / 7 d | $3.99 (esimadvice, 2026-12-31 03:57 UTC) | - | unverified: robots.txt unavailable | [link](https://saily.com/) |
| saily | SA | SA 1 GB / 7 d | $4.49 (esimadvice, 2026-12-31 03:57 UTC) | - | unverified: robots.txt unavailable | [link](https://saily.com/) |
| nadanada | JP | JP 1 GB / 7 d | $2.99 (esimadvice, 2026-12-26 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (homepage (no verified country link)) | [link](https://nadanada.me/) |
| nadanada | TR | TR 1 GB / 7 d | $0.99 (esimadvice, 2026-12-26 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (homepage (no verified country link)) | [link](https://nadanada.me/) |
| nadanada | SA | SA 1 GB / 7 d | $2.99 (esimadvice, 2026-12-26 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (homepage (no verified country link)) | [link](https://nadanada.me/) |
| esimio | JP | JP 1 GB / 30 d | 4.50 USD (page:esimio, 2026-12-31 20:28 UTC) | 30 Day 1 GB 4.50 USD | match | [link](https://esim.io/destinations/esim-japan) |
| esimio | TR | TR 1 GB / 30 d | 2.20 USD (page:esimio, 2026-12-31 20:31 UTC) | 30 Day 1 GB 2.20 USD | match | [link](https://esim.io/destinations/esim-turkey) |
| esimio | SA | SA 1 GB / 30 d | 4.35 USD (page:esimio, 2026-12-31 20:33 UTC) | 30 Day 1 GB 4.35 USD | match | [link](https://esim.io/destinations/esim-saudi-arabia) |
| blueesim | JP | JP 1 GB / 7 d | 2.89 USD (Blue's USD display of 2.49 EUR, rate 1.17) (page:blueesim, 2026-12-31 20:28 UTC) | 1 GB 7 days $2.89 | match: steps: currency cookie USD | [link](https://blue-esim.com/en/japan) |
| blueesim | TR | TR 1 GB / 7 d | 2.09 USD (Blue's USD display of 1.79 EUR, rate 1.17) (page:blueesim, 2026-12-31 20:31 UTC) | 1 GB 7 days $2.09 | match: steps: currency cookie USD | [link](https://blue-esim.com/en/turkey) |
| blueesim | SA | SA 1 GB / 7 d | 3.49 USD (Blue's USD display of 2.99 EUR, rate 1.17) (page:blueesim, 2026-12-31 20:33 UTC) | 1 GB 7 days $3.49 | match: steps: currency cookie USD | [link](https://blue-esim.com/en/saudi-arabia) |
| esimdubai | AE | AE 1GB / 30 d | Current price is: $4.99 USD (page:esimdubai, 2026-12-31 20:35 UTC) | 1GB 30 days $4.99 | match | [link](https://esimdubai.net/product/esim-uae-fixed-data/) |
| esimdubai | AE | AE 2GB / 30 d | Current price is: $5.99 USD (page:esimdubai, 2026-12-31 20:35 UTC) | 2GB 30 days $5.99 | match | [link](https://esimdubai.net/product/esim-uae-fixed-data/) |
| esimdubai | AE | AE 3GB / 30 d | Current price is: $8.99 USD (page:esimdubai, 2026-12-31 20:35 UTC) | 3GB 30 days $8.99 | match | [link](https://esimdubai.net/product/esim-uae-fixed-data/) |

## Adapter problems (full list)

**JP**

- page esimio: 6 package(s) in page data but price not in visible text; skipped

**TR**

- page esimio: 1 package(s) in page data but price not in visible text; skipped

**AE**

- page esimio: 13 package(s) in page data but price not in visible text; skipped

**US**

- page esimio: 1 package(s) in page data but price not in visible text; skipped

## Publishing decision

A provider is published only when its status is **verified**, or when the owner chose to publish it without a live check (marked below; those prices are labelled as not checked on the live site and still follow the freshness rules). Everything else stays unpublished until fixed, or is shown as link-only ("Price not tracked. Check on {provider}.").

- Airalo: verified; eSIMAdvice backup: verified
- MobiMatter: verified; eSIMAdvice backup: unpublished
- Nomad: verified; eSIMAdvice backup: verified
- GigSky: **mismatch: unpublished**; eSIMAdvice backup: unpublished
- Ubigi: verified; eSIMAdvice backup: unpublished
- Breeze: verified; eSIMAdvice backup: verified
- Roamless: verified
- RedteaGO: verified
- Keepgo: link only
- Airhub: verified
- Jetpac: verified
- Saily: link only
- nadanada: published without live check (owner decision 2026-12-31; freshness rules apply)
- esim.io: verified
- Blue eSIM: verified
- SimOptions: link only
- eSIM Dubai: verified
- YFi Net: link only (no reliable source)
- Monty eSIM: link only
- Trip.com: link only
- eSIMDB: link only
