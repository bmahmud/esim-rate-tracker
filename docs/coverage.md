# Phase 1 price coverage

Generated 2026-12-31 19:49 UTC from a probe run between 2026-12-31 19:48 UTC and 2026-12-31 19:49 UTC.
Ages below are measured from the end of the probe run.

Sources: [esimdata.app](https://esimdata.app) API and [eSIMAdvice](https://esimadvice.com) API (CC BY 4.0), plus our own page adapters.
Regenerate with `npm run prices:probe`, `npm run prices:links`, `npm run prices:verify`, `npm run prices:report`.

## Summary by provider

Status rules: **verified** = every live comparison matched (at least 3). **mismatch** = at least one live price differed. **unverified** = we could not read the live price, so the provider stays unpublished. **no data** = the source returned no plans for these countries.

| Provider | Price source | Countries with plans | Plans | Oldest / newest check | Buy links OK | Live: match / mismatch / unverified | Status |
|---|---|---|---|---|---|---|---|
| Airalo | esimdata (+eSIMAdvice) | 6/6 | 109 | 4.7 d (may have changed) / 26 h | 6/6 | 0 / 0 / 5 | unverified: unpublished |
| MobiMatter | esimdata (+eSIMAdvice) | 6/6 | 258 | 6.7 d (may have changed) / 26 h | 6/6 | 3 / 0 / 2 | partly verified (2 unverified): unpublished |
| Nomad | esimdata (+eSIMAdvice) | 6/6 | 167 | 3.7 d (may have changed) / 26 h | 6/6 | 4 / 0 / 1 | partly verified (1 unverified): unpublished |
| GigSky | esimdata (+eSIMAdvice) | 6/6 | 284 | 40 h / 26 h | 6/6 | 0 / 0 / 5 | unverified: unpublished |
| Ubigi | esimdata (+eSIMAdvice) | 6/6 | 229 | 3.7 d (may have changed) / 26 h | 6/6 | 3 / 0 / 2 | partly verified (2 unverified): unpublished |
| Breeze | esimdata (+eSIMAdvice) | 6/6 | 97 | 64 h / 26 h | 5/6 | 0 / 0 / 5 | unverified: unpublished |
| Roamless | esimdata | 6/6 | 25 | 26 h / 26 h | 6/6 | 0 / 0 / 3 | unverified: unpublished |
| RedteaGO | esimdata | 6/6 | 41 | 26 h / 26 h | 5/6 | 3 / 0 / 0 | verified |
| Keepgo | esimdata | 6/6 | 191 | 26 h / 26 h | 0/6 | 0 / 0 / 3 | unverified: unpublished |
| Airhub | esimdata | 6/6 | 194 | 26 h / 26 h | 6/6 | 3 / 0 / 0 | verified |
| Jetpac | esimdata | 6/6 | 50 | 26 h / 26 h | 6/6 | 1 / 0 / 2 | unverified: unpublished |
| Saily | eSIMAdvice | 6/6 | 168 | 16 h / 16 h | 0/6 | 0 / 0 / 3 | unverified: unpublished |
| nadanada | eSIMAdvice | 6/6 | 133 | 5.7 d (may have changed) / 5.7 d (may have changed) | 0/6 | 0 / 0 / 3 | unverified: unpublished |
| esim.io | page: esimio | 6/6 | 86 | 1 h / 0 h | 6/6 | 3 / 0 / 0 | verified |
| Blue eSIM | page: blueesim | 6/6 | 44 | 1 h / 0 h | 6/6 | 0 / 0 / 3 | unverified: unpublished |
| SimOptions | page: simoptions | 0/6 | 0 | - | 0/6 | not run | blocked by bot protection: link only |
| eSIM Dubai | page: esimdubai | 1/6 | 7 | 1 h / 1 h | 1/6 | 3 / 0 / 0 | verified |
| YFi Net | investigate | 0/6 | 0 | - | 0/6 | not run | link only (no reliable source) |
| Monty eSIM | investigate | 0/6 | 0 | - | 6/6 | not run | link only (no reliable source) |
| Trip.com | link-only | 0/6 | 0 | - | 0/6 | not run | link only |
| eSIMDB | link-only | 0/6 | 0 | - | 0/6 | not run | link only |

## Japan (JP)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 16 | 4.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| MobiMatter | esimdata + eSIMAdvice fallback (2/16 tiers not reachable in esimdata) | 85 | 6.7 d (may have changed) / 26 h | OK (esimdata-detail) plan mobimatter:a1d425bf-282f-4af8-a31c-078439a7f0ae |  |
| Nomad | esimdata + eSIMAdvice fallback (9/16 tiers not reachable in esimdata) | 40 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:eae2b3d0-6985-4301-adc3-9fa86800f4c2 |  |
| GigSky | esimdata + eSIMAdvice fallback (9/16 tiers not reachable in esimdata) | 51 | 40 h / 26 h | OK (esimdata-detail) plan gigsky:52687-1024mb-7d |  |
| Ubigi | esimdata + eSIMAdvice fallback (10/16 tiers not reachable in esimdata) | 43 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_JPN_DF_UNLIMITED_8D_FUP5 |  |
| Breeze | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 13 | 64 h / 26 h | OK (esimdata-detail) plan breeze:60270935900544 |  |
| Roamless | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 1 | 26 h / 26 h | OK (esimdata-detail) plan roamless:JP-RW1 |  |
| RedteaGO | esimdata, partial (2/16 tiers not reachable; no eSIMAdvice copy) | 8 | 26 h / 26 h | OK (esimdata-detail) plan redteago:11822 |  |
| Keepgo | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 26 | 26 h / 26 h | ? (esimdata-detail) plan keepgo:27-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (3/16 tiers not reachable; no eSIMAdvice copy) | 8 | 26 h / 26 h | OK (esimdata-detail) plan airhub:46 |  |
| Jetpac | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 6 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:JAPAN-5GB-1D |  |
| Saily | eSIMAdvice (synced 2026-12-31T03:18:06Z) | 31 | 16 h / 16 h | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 13 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 17 | 1 h / 1 h | OK (page) 17 plans read from this page | 1: 6 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 6 | 1 h / 1 h | OK (page) 6 plans read from this page |  |
| SimOptions | page adapter (simoptions) | 0 | - | ? (template) candidate template HTTP 403: needs a browser check | 1: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual. |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | not tracked: /esim/{country} has no prices in the HTML; loaded client-side. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Turkey (TR)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 13 | 4.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| MobiMatter | esimdata + eSIMAdvice fallback (3/16 tiers not reachable in esimdata) | 74 | 6.7 d (may have changed) / 26 h | OK (esimdata-detail) plan mobimatter:4f2e7673-11da-4ed7-ac33-03864200a89f |  |
| Nomad | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 25 | 3.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| GigSky | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 53 | 40 h / 26 h | OK (template) candidate template |  |
| Ubigi | esimdata + eSIMAdvice fallback (10/16 tiers not reachable in esimdata) | 45 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_TURKEY_DF_UNLIMITED_1D_FUP5 |  |
| Breeze | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 15 | 64 h / 26 h | OK (esimdata-detail) plan breeze:60270876688768 |  |
| Roamless | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 2 | 26 h / 26 h | OK (esimdata-detail) plan roamless:TR-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 10 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12155 |  |
| Keepgo | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 50 | 26 h / 26 h | ? (esimdata-detail) plan keepgo:18-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (2/16 tiers not reachable; no eSIMAdvice copy) | 48 | 26 h / 26 h | OK (esimdata-detail) plan airhub:1644 |  |
| Jetpac | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 5 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:TURKEY-UNLIMITEDGB-1D |  |
| Saily | eSIMAdvice (synced 2026-12-31T03:18:06Z) | 37 | 16 h / 16 h | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 24 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 16 | 1 h / 1 h | OK (page) 16 plans read from this page | 1: 1 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 8 | 1 h / 1 h | OK (page) 8 plans read from this page |  |
| SimOptions | page adapter (simoptions) | 0 | - | ? (template) candidate template HTTP 403: needs a browser check | 1: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual. |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | not tracked: /esim/{country} has no prices in the HTML; loaded client-side. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Saudi Arabia (SA)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice fallback (9/16 tiers not reachable in esimdata) | 18 | 4.7 d (may have changed) / 26 h | OK (esimdata-detail) plan airalo:saudi-arabia-3days-unlimited |  |
| MobiMatter | esimdata (all 16 grid tiers known) | 11 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:08d2039e-3108-42a8-a134-1afda9d7be7f |  |
| Nomad | esimdata + eSIMAdvice fallback (6/16 tiers not reachable in esimdata) | 33 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:900cba67-4fbf-478f-a516-319d4c0a3fff |  |
| GigSky | esimdata + eSIMAdvice fallback (11/16 tiers not reachable in esimdata) | 39 | 40 h / 26 h | OK (template) candidate template |  |
| Ubigi | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 38 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_KSA_DF_UNLIMITED_7D_FUP5 |  |
| Breeze | esimdata + eSIMAdvice fallback (5/16 tiers not reachable in esimdata) | 19 | 64 h / 26 h | OK (esimdata-detail) plan breeze:48447929352486 |  |
| Roamless | esimdata (all 16 grid tiers known) | 5 | 26 h / 26 h | OK (esimdata-detail) plan roamless:SA-RW1 |  |
| RedteaGO | esimdata, partial (5/16 tiers not reachable; no eSIMAdvice copy) | 4 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12045 |  |
| Keepgo | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 32 | 26 h / 26 h | ? (esimdata-detail) plan keepgo:22-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (1/16 tiers not reachable; no eSIMAdvice copy) | 56 | 26 h / 26 h | OK (esimdata-detail) plan airhub:5276 |  |
| Jetpac | esimdata, partial (6/16 tiers not reachable; no eSIMAdvice copy) | 10 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:SAUDI-ARABIA-UNLIMITEDGB-1D |  |
| Saily | eSIMAdvice (synced 2026-12-31T03:18:06Z) | 26 | 16 h / 16 h | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 26 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 14 | 1 h / 1 h | OK (page) 14 plans read from this page |  |
| Blue eSIM | page adapter (blueesim) | 5 | 1 h / 1 h | OK (page) 5 plans read from this page |  |
| SimOptions | page adapter (simoptions) | 0 | - | ? (template) candidate template HTTP 403: needs a browser check | 1: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual. |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | not tracked: /esim/{country} has no prices in the HTML; loaded client-side. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## United Arab Emirates (AE)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 16 | 4.7 d (may have changed) / 26 h | OK (template) candidate template |  |
| MobiMatter | esimdata (all 16 grid tiers known) | 10 | 26 h / 26 h | OK (esimdata-detail) plan mobimatter:947d0e13-6de5-43b5-8259-e162c55775ae |  |
| Nomad | esimdata + eSIMAdvice fallback (2/16 tiers not reachable in esimdata) | 27 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:413d9024-23bd-45ec-87ee-650b587a93e5 |  |
| GigSky | esimdata + eSIMAdvice fallback (7/16 tiers not reachable in esimdata) | 43 | 40 h / 26 h | OK (esimdata-detail) plan gigsky:52448-1024mb-15d |  |
| Ubigi | esimdata + eSIMAdvice fallback (6/16 tiers not reachable in esimdata) | 32 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_UAE_UNLIMITED_1D_FUP7 |  |
| Breeze | esimdata + eSIMAdvice fallback (3/16 tiers not reachable in esimdata) | 19 | 64 h / 26 h | OK (esimdata-detail) plan breeze:48447900909862 |  |
| Roamless | esimdata (all 16 grid tiers known) | 5 | 26 h / 26 h | OK (esimdata-detail) plan roamless:AE-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 6 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12167 |  |
| Keepgo | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 26 | 26 h / 26 h | ? (esimdata-detail) plan keepgo:22-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata (all 16 grid tiers known) | 56 | 26 h / 26 h | OK (esimdata-detail) plan airhub:1704 |  |
| Jetpac | esimdata, partial (4/16 tiers not reachable; no eSIMAdvice copy) | 11 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:UNITED-ARAB-EMIRATES-UNLIMITEDGB-1D |  |
| Saily | eSIMAdvice (synced 2026-12-31T03:18:06Z) | 26 | 16 h / 16 h | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 25 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 18 | 1 h / 1 h | OK (page) 18 plans read from this page | 1: 13 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 8 | 1 h / 1 h | OK (page) 8 plans read from this page |  |
| SimOptions | page adapter (simoptions) | 0 | - | ? (template) candidate template HTTP 403: needs a browser check | 1: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual. |
| eSIM Dubai | page adapter (esimdubai) | 7 | 1 h / 1 h | OK (page) 7 plans read from this page |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | not tracked: /esim/{country} has no prices in the HTML; loaded client-side. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## Bahamas (BS)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata (all 16 grid tiers known) | 16 | 26 h / 26 h | OK (esimdata-detail) plan airalo:jitney-mobile-7days-1gb-x |  |
| MobiMatter | esimdata (all 16 grid tiers known) | 8 | 26 h / 26 h | OK (template) candidate template |  |
| Nomad | esimdata (all 16 grid tiers known) | 7 | 26 h / 26 h | OK (esimdata-detail) plan nomad:51988163-98aa-452d-8701-0c08b5e35107 |  |
| GigSky | esimdata + eSIMAdvice fallback (1/16 tiers not reachable in esimdata) | 53 | 40 h / 26 h | OK (esimdata-detail) plan gigsky:52695-1024mb-7d |  |
| Ubigi | esimdata + eSIMAdvice fallback (2/16 tiers not reachable in esimdata) | 37 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_BAHAMAS_1GB_7D |  |
| Breeze | esimdata + eSIMAdvice fallback (5/16 tiers not reachable in esimdata) | 17 | 64 h / 26 h | OK (esimdata-detail) plan breeze:48447760924966 |  |
| Roamless | esimdata (all 16 grid tiers known) | 10 | 26 h / 26 h | OK (esimdata-detail) plan roamless:BS-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 5 | 26 h / 26 h | **wrong/failed** (esimdata-detail) plan redteago:12364 page does not name Bahamas |  |
| Keepgo | esimdata, partial (11/16 tiers not reachable; no eSIMAdvice copy) | 7 | 26 h / 26 h | ? (esimdata-detail) plan keepgo:20-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata, partial (2/16 tiers not reachable; no eSIMAdvice copy) | 9 | 26 h / 26 h | OK (esimdata-detail) plan airhub:6183 |  |
| Jetpac | esimdata, partial (3/16 tiers not reachable; no eSIMAdvice copy) | 9 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:BAHAMAS-1GB-4D |  |
| Saily | eSIMAdvice (synced 2026-12-31T03:18:06Z) | 8 | 16 h / 16 h | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 12 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 5 | 1 h / 1 h | OK (page) 5 plans read from this page |  |
| Blue eSIM | page adapter (blueesim) | 7 | 1 h / 1 h | OK (page) 7 plans read from this page |  |
| SimOptions | page adapter (simoptions) | 0 | - | ? (template) candidate template HTTP 403: needs a browser check | 1: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual. |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | not tracked: /esim/{country} has no prices in the HTML; loaded client-side. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## United States (US)

esimdata: 54 queries, catalogue updated 2026-12-31 03:20 UTC. 12/16 grid-tier queries were truncated at 50 results (more providers matched than were returned).

| Provider | Source used | Plans | Checked (oldest / newest) | Buy link | Problems |
|---|---|---|---|---|---|
| Airalo | esimdata + eSIMAdvice fallback (11/16 tiers not reachable in esimdata) | 30 | 4.7 d (may have changed) / 26 h | OK (esimdata-detail) plan airalo:change-in-3days-UNL |  |
| MobiMatter | esimdata + eSIMAdvice fallback (2/16 tiers not reachable in esimdata) | 70 | 6.7 d (may have changed) / 26 h | OK (esimdata-detail) plan mobimatter:5d046f03-5077-41dc-b71c-76aca0d2030b |  |
| Nomad | esimdata + eSIMAdvice fallback (2/16 tiers not reachable in esimdata) | 35 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan nomad:f2ec21e4-c602-46b1-a1c1-7ce39995b307 |  |
| GigSky | esimdata + eSIMAdvice fallback (9/16 tiers not reachable in esimdata) | 45 | 40 h / 26 h | OK (esimdata-detail) plan gigsky:52449-51200mb-90d |  |
| Ubigi | esimdata + eSIMAdvice fallback (10/16 tiers not reachable in esimdata) | 34 | 3.7 d (may have changed) / 26 h | OK (esimdata-detail) plan ubigi:WW_901O_STACK_ONEOFF_USA_UNLIMITED_1D_FUP7 |  |
| Breeze | esimdata + eSIMAdvice fallback (12/16 tiers not reachable in esimdata) | 14 | 64 h / 64 h | ? (template) candidate template HTTP 404: needs a browser check |  |
| Roamless | esimdata, partial (10/16 tiers not reachable; no eSIMAdvice copy) | 2 | 26 h / 26 h | OK (esimdata-detail) plan roamless:US-RW1 |  |
| RedteaGO | esimdata (all 16 grid tiers known) | 8 | 26 h / 26 h | OK (esimdata-detail) plan redteago:12181 |  |
| Keepgo | esimdata, partial (1/16 tiers not reachable; no eSIMAdvice copy) | 50 | 26 h / 26 h | ? (esimdata-detail) plan keepgo:29-1024mb not fetched: disallowed by robots.txt |  |
| Airhub | esimdata (all 16 grid tiers known) | 17 | 26 h / 26 h | OK (esimdata-detail) plan airhub:3133 |  |
| Jetpac | esimdata, partial (11/16 tiers not reachable; no eSIMAdvice copy) | 9 | 26 h / 26 h | OK (esimdata-detail) plan jetpac:UNITED-STATES-OF-AMERICA-10GB-1D |  |
| Saily | eSIMAdvice (synced 2026-12-31T03:18:06Z) | 40 | 16 h / 16 h | ? (template) candidate template not fetched: robots.txt unavailable |  |
| nadanada | eSIMAdvice (synced 2026-12-26T03:18:18Z) | 33 | 5.7 d (may have changed) / 5.7 d (may have changed) | **wrong/failed** (homepage) homepage only (no country page) |  |
| esim.io | page adapter (esimio) | 16 | 0 h / 0 h | OK (page) 16 plans read from this page | 1: 1 package(s) in page data but price not in visible text; skipped |
| Blue eSIM | page adapter (blueesim) | 10 | 0 h / 0 h | OK (page) 10 plans read from this page |  |
| SimOptions | page adapter (simoptions) | 0 | - | ? (template) candidate template HTTP 403: needs a browser check | 1: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual. |
| eSIM Dubai | not sold here | 0 | - | ? (homepage) not sold in this country |  |
| YFi Net | not tracked: /store renders plans with JavaScript from the site's own backend; no public data endpoint. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| Monty eSIM | not tracked: /esim/{country} has no prices in the HTML; loaded client-side. | 0 | - | OK (template) candidate template |  |
| Trip.com | link only: No prices on the page. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |
| eSIMDB | link only: Comparison site, not a seller. Offer 'Also check eSIMDB'. | 0 | - | **wrong/failed** (homepage) homepage only (no country page) |  |

## esimdata vs eSIMAdvice (same plan, both sources)

Same provider, plan type, data, validity and scope; cheapest price per source. Over 5% apart means "Sources disagree".
Different currencies are listed but not compared: eSIMAdvice returns USD only, possibly converted.

| Country | Provider | Plan | esimdata | eSIMAdvice | Diff | Note |
|---|---|---|---|---|---|---|
| JP | breeze | 200 GB / 90 d | 362.00 AUD | 229.49 USD | - | different currency |
| TR | breeze | 200 GB / 90 d | 134.00 AUD | 84.49 USD | - | different currency |
| SA | breeze | 5 GB / 30 d | 21.00 AUD | 12.99 USD | - | different currency |
| SA | breeze | 10 GB / 30 d | 35.00 AUD | 21.99 USD | - | different currency |
| SA | breeze | 2 GB / 15 d | 11.00 AUD | 6.49 USD | - | different currency |
| SA | breeze | 3 GB / 30 d | 13.00 AUD | 7.99 USD | - | different currency |
| SA | breeze | 200 GB / 90 d | 376.00 AUD | 238.49 USD | - | different currency |
| AE | breeze | 5 GB / 30 d | 19.00 AUD | 11.49 USD | - | different currency |
| AE | breeze | 10 GB / 30 d | 31.00 AUD | 19.49 USD | - | different currency |
| AE | breeze | 2 GB / 15 d | 10.00 AUD | 5.99 USD | - | different currency |
| AE | breeze | 3 GB / 30 d | 14.00 AUD | 8.49 USD | - | different currency |
| AE | breeze | 200 GB / 90 d | 316.00 AUD | 199.99 USD | - | different currency |
| BS | breeze | 1 GB / 7 d | 15.00 AUD | 8.99 USD | - | different currency |
| BS | breeze | 5 GB / 30 d | 46.00 AUD | 28.99 USD | - | different currency |
| BS | breeze | 10 GB / 30 d | 67.00 AUD | 42.49 USD | - | different currency |
| BS | breeze | 2 GB / 15 d | 24.00 AUD | 14.99 USD | - | different currency |
| BS | breeze | 3 GB / 30 d | 34.00 AUD | 20.99 USD | - | different currency |
| BS | breeze | 50 GB / 45 d | 315.00 AUD | 199.49 USD | - | different currency |
| US | mobimatter | 5 GB / 30 d (regional 3) | 5.99 USD (2026-12-30 18:15 UTC) | 17.99 USD (2026-12-25 03:53 UTC) | 200.3% | **sources disagree** |
| US | mobimatter | 5 GB / 30 d | 6.99 USD (2026-12-30 18:15 UTC) | 5.99 USD (2026-12-25 03:53 UTC) | 16.7% | **sources disagree** |
| US | mobimatter | 10 GB / 30 d (regional 3) | 9.99 USD (2026-12-30 18:15 UTC) | 29.99 USD (2026-12-25 03:53 UTC) | 200.2% | **sources disagree** |
| US | mobimatter | 10 GB / 30 d | 10.99 USD (2026-12-30 18:15 UTC) | 9.99 USD (2026-12-25 03:53 UTC) | 10.0% | **sources disagree** |

117 plans were found in both sources; 4 differ by more than 5% (listed above, plus any currency mismatches).

## Live comparison with provider pages

Each row compares one stored price with the price read from the provider's own page in a real browser (Playwright, read-only). "unverified" means the live price could not be read reliably; it is not counted as a match.

| Provider | Country | Plan | Source price (source, checked) | Live price text | Result | Page |
|---|---|---|---|---|---|---|
| nomad | JP | JP 10 GB / 30 d | 12.00 USD (esimdata, 2026-12-30 18:15 UTC) | 10 GB 30 DAYS | unverified: no current (non-struck) price after the plan size | [link](https://www.nomadesim.com/japan-eSIM) |
| nomad | SA | SA 10 GB / 30 d | 18.00 USD (esimdata, 2026-12-30 18:15 UTC) | 10 GB 30 DAYS USD 18 | match | [link](https://www.nomadesim.com/saudi-arabia-eSIM) |
| nomad | AE | AE 1 GB / 7 d | 4.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 DAYS USD 4 | match | [link](https://www.nomadesim.com/united-arab-emirates-eSIM) |
| nomad | JP | JP 1 GB / 7 d | $4.00 (esimadvice, 2026-12-28 03:57 UTC) | 1 GB 7 DAYS USD 4 | match | [link](https://www.nomadesim.com/japan-eSIM) |
| nomad | TR | TR 1 GB / 7 d | $4.00 (esimadvice, 2026-12-28 03:57 UTC) | 1 GB 7 DAYS USD 4 | match | [link](https://www.nomadesim.com/turkey-eSIM) |
| redteago | JP | JP 1 GB / 30 d | 2.50 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 30 Days USD 2.50 | match | [link](https://esim.redteago.com/esim-japan/data-30days-1gb) |
| redteago | TR | TR 1 GB / 30 d | 1.50 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 30 Days USD 1.50 | match | [link](https://esim.redteago.com/esim-turkiye/data-30days-1gb) |
| redteago | SA | SA 1 GB / 30 d | 3.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 30 Days $3.00 | match | [link](https://esim.redteago.com/esim-saudi-arabia/data-30days-1gb) |
| keepgo | US | US 1 GB / 3650 d | 3.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: disallowed by robots.txt | [link](https://www.keepgo.com/products/usa-esim) |
| keepgo | JP | JP 1 GB / 3650 d (regional) | 4.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: disallowed by robots.txt | [link](https://www.keepgo.com/products/apac-esim) |
| keepgo | TR | TR 1 GB / 3650 d (regional) | 3.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: disallowed by robots.txt | [link](https://www.keepgo.com/products/esim-europe-prepaid-data) |
| airhub | JP | JP 1 GB / 7 d | 1.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 Days $1.99 | match | [link](https://www.airhubapp.com/esim/japan) |
| airhub | TR | TR 1 GB / 7 d | 1.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 Days $1.99 | match | [link](https://www.airhubapp.com/esim/turkey) |
| airhub | SA | SA 1 GB / 7 d | 2.99 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 Days $2.99 | match | [link](https://www.airhubapp.com/esim/saudi-arabia) |
| jetpac | JP | JP 5 GB / 1 d | 6.00 USD (esimdata, 2026-12-30 18:15 UTC) | USD 16 USD 23 5 GB USD 10 | unverified: block shows several validity periods; cannot tie a price to this plan | [link](https://www.jetpacglobal.com/product-details/japan-esim/) |
| jetpac | SA | SA 10 GB / 30 d | 21.00 USD (esimdata, 2026-12-30 18:15 UTC) | USD 25 USD 33 10 GB USD 21 USD 25 | match | [link](https://www.jetpacglobal.com/product-details/saudi-arabia-esim/) |
| jetpac | AE | AE 10 GB / 1 d | 11.00 USD (esimdata, 2026-12-30 18:15 UTC) | USD 50 10 GB USD 20 USD 37 | unverified: block shows several validity periods; cannot tie a price to this plan | [link](https://www.jetpacglobal.com/product-details/united-arab-emirates-esim/) |
| saily | JP | JP 1 GB / 7 d | $3.99 (esimadvice, 2026-12-31 03:57 UTC) | - | unverified: robots.txt unavailable | [link](https://saily.com/) |
| saily | TR | TR 1 GB / 7 d | $3.99 (esimadvice, 2026-12-31 03:57 UTC) | - | unverified: robots.txt unavailable | [link](https://saily.com/) |
| saily | SA | SA 1 GB / 7 d | $4.49 (esimadvice, 2026-12-31 03:57 UTC) | - | unverified: robots.txt unavailable | [link](https://saily.com/) |
| nadanada | JP | JP 1 GB / 7 d | $2.99 (esimadvice, 2026-12-26 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (homepage (no verified country link)) | [link](https://nadanada.me/) |
| nadanada | TR | TR 1 GB / 7 d | $0.99 (esimadvice, 2026-12-26 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (homepage (no verified country link)) | [link](https://nadanada.me/) |
| nadanada | SA | SA 1 GB / 7 d | $2.99 (esimadvice, 2026-12-26 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (homepage (no verified country link)) | [link](https://nadanada.me/) |
| esimio | JP | JP 1 GB / 30 d | 4.50 USD (page:esimio, 2026-12-31 19:10 UTC) | 30 Day 1 GB 4.50 USD | match | [link](https://esim.io/destinations/esim-japan) |
| esimio | TR | TR 1 GB / 30 d | 2.20 USD (page:esimio, 2026-12-31 19:12 UTC) | 30 Day 1 GB 2.20 USD | match | [link](https://esim.io/destinations/esim-turkey) |
| esimio | SA | SA 1 GB / 30 d | 4.35 USD (page:esimio, 2026-12-31 19:14 UTC) | 30 Day 1 GB 4.35 USD | match | [link](https://esim.io/destinations/esim-saudi-arabia) |
| blueesim | JP | JP 1 GB / 7 d | 2.49 EUR (page:blueesim, 2026-12-31 19:10 UTC) | 1 GB 7 days $2.89 | unverified: page shows USD, source is EUR | [link](https://blue-esim.com/en/japan) |
| blueesim | TR | TR 1 GB / 7 d | 1.79 EUR (page:blueesim, 2026-12-31 19:12 UTC) | 1 GB 7 days $2.09 | unverified: page shows USD, source is EUR | [link](https://blue-esim.com/en/turkey) |
| blueesim | SA | SA 1 GB / 7 d | 2.99 EUR (page:blueesim, 2026-12-31 19:14 UTC) | 1 GB 7 days $3.49 | unverified: page shows USD, source is EUR | [link](https://blue-esim.com/en/saudi-arabia) |
| esimdubai | AE | AE 1GB / 30 d | Current price is: $4.99 USD (page:esimdubai, 2026-12-31 19:16 UTC) | 1GB 30 days $4.99 | match | [link](https://esimdubai.net/product/esim-uae-fixed-data/) |
| esimdubai | AE | AE 2GB / 30 d | Current price is: $5.99 USD (page:esimdubai, 2026-12-31 19:16 UTC) | 2GB 30 days $5.99 | match | [link](https://esimdubai.net/product/esim-uae-fixed-data/) |
| esimdubai | AE | AE 3GB / 30 d | Current price is: $8.99 USD (page:esimdubai, 2026-12-31 19:16 UTC) | 3GB 30 days $8.99 | match | [link](https://esimdubai.net/product/esim-uae-fixed-data/) |
| airalo | BS | BS 1 GB / 7 d | 7.00 USD (esimdata, 2026-12-30 18:15 UTC) | 7 days 1 GB 7.00 € | unverified: page shows EUR, source is USD | [link](https://www.airalo.com/bahamas-esim) |
| airalo | US | US 50 GB / 30 d | 40.00 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://www.airalo.com/united-states-esim) |
| airalo | SA | SA 3 GB a day / 3 d | 12.50 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: bot protection or access block | [link](https://www.airalo.com/saudi-arabia-esim) |
| airalo | JP | JP 1 GB / 3 d | $4.00 (esimadvice, 2026-12-27 03:50 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (template)) | [link](https://www.airalo.com/japan-esim) |
| airalo | TR | TR 1 GB / 3 d | $4.00 (esimadvice, 2026-12-27 03:50 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (template)) | [link](https://www.airalo.com/turkey-esim) |
| mobimatter | JP | JP 5 GB / 15 d | 5.49 USD (esimdata, 2026-12-30 18:15 UTC) | 15 days 5 GB $5.49 | match | [link](https://mobimatter.com/travel-esim/tsimtech-japan-5-gb-esim) |
| mobimatter | TR | TR 5 GB / 30 d | 4.49 USD (esimdata, 2026-12-30 18:15 UTC) | 30 days 5 GB $4.49 | match | [link](https://mobimatter.com/travel-esim/nextlink-turkey-5-gb-esim) |
| mobimatter | SA | SA 1 GB / 7 d | 3.49 USD (esimdata, 2026-12-30 18:15 UTC) | 7 days 1 GB $3.49 | match | [link](https://mobimatter.com/travel-esim/nextlink-saudi-arabia-1-gb-esim) |
| mobimatter | JP | JP 3 GB / 5 d | $4.49 (esimadvice, 2026-12-25 03:53 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://mobimatter.com/travel-esim/esimplus-japan-unlimited-3-days-esim) |
| mobimatter | TR | TR 3 GB / 15 d | $3.49 (esimadvice, 2026-12-25 03:53 UTC) | 3GB 15 days €5 | unverified: page shows EUR, source is USD | [link](https://mobimatter.com/travel-esim/nextlink-turkey-5-gb-esim) |
| gigsky | JP | JP 1 GB / 7 d | 2.99 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://www.gigsky.com/country/esim-in-japan) |
| gigsky | AE | AE 1 GB / 15 d | 3.99 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://www.gigsky.com/country/esim-in-united-arab-emirates) |
| gigsky | BS | BS 1 GB / 7 d | 5.99 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://www.gigsky.com/country/esim-in-bahamas) |
| gigsky | JP | JP 1 GB / 7 d | $2.99 (esimadvice, 2026-12-30 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://www.gigsky.com/country/esim-in-japan) |
| gigsky | TR | TR 1 GB / 7 d | $2.99 (esimadvice, 2026-12-30 03:55 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (template)) | [link](https://www.gigsky.com/country/esim-in-turkey) |
| ubigi | AE | AE 10 GB / 7 d | 17.00 USD (esimdata, 2026-12-30 18:15 UTC) | 10 GB 7 days US$17 | match | [link](https://cellulardata.ubigi.com/rates-and-coverage/uae-data-plans/uae-10gb-7-days/) |
| ubigi | BS | BS 1 GB / 7 d | 7.00 USD (esimdata, 2026-12-30 18:15 UTC) | 1 GB 7 days US$7 | match | [link](https://cellulardata.ubigi.com/rates-and-coverage/bahamas-data-plans/bahamas-1gb-7-days/) |
| ubigi | TR | TR 100 GB / 360 d | 79.00 USD (esimdata, 2026-12-30 18:15 UTC) | 100 GB 360 days US$79 | match | [link](https://cellulardata.ubigi.com/rates-and-coverage/turkey-data-plans/turkey-100gb-360-days/) |
| ubigi | JP | JP 1 GB / 3 d | $3.50 (esimadvice, 2026-12-28 03:56 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://cellulardata.ubigi.com/rates-and-coverage/japan-data-plans/japan-unlimited-8-days/) |
| ubigi | TR | TR 1 GB / 7 d | $3.00 (esimadvice, 2026-12-28 03:57 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://cellulardata.ubigi.com/rates-and-coverage/turkey-data-plans/turkey-unlimited-1-day/) |
| breeze | SA | SA 5 GB / 30 d | 21.00 AUD (esimdata, 2026-12-30 18:15 UTC) | 30 days 5GB $12.99 | unverified: page shows USD, source is AUD | [link](https://breezesim.com/products/esim-saudi-arabia?variant=48447929352486) |
| breeze | AE | AE 5 GB / 30 d | 19.00 AUD (esimdata, 2026-12-30 18:15 UTC) | 30 days 5GB $11.49 | unverified: page shows USD, source is AUD | [link](https://breezesim.com/products/esim-united-arab-emirates?variant=48447900909862) |
| breeze | BS | BS 1 GB / 7 d | 15.00 AUD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://breezesim.com/products/esim-bahamas?variant=48447760924966) |
| breeze | JP | JP 1 GB / 7 d | $3.99 (esimadvice, 2026-12-29 03:52 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://breezesim.com/products/esim-japan?variant=60270935900544) |
| breeze | TR | TR 1 GB / 7 d | $3.99 (esimadvice, 2026-12-29 03:52 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (verified country link (esimdata-detail)) | [link](https://breezesim.com/products/esim-turkey?variant=60270876688768) |
| roamless | JP | JP 1 GB / 30 d | 3.95 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://roamless.com/esim/japan-esim) |
| roamless | TR | TR 1 GB / 30 d | 3.95 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://roamless.com/esim/turkey-esim) |
| roamless | SA | SA 1 GB / 30 d | 2.45 USD (esimdata, 2026-12-30 18:15 UTC) | - | unverified: no block on the page shows this plan's size, validity and a price (provider deep link (esimdata detail)) | [link](https://roamless.com/esim/saudi-arabia-esim) |

## Adapter problems (full list)

**JP**

- page esimio: 6 package(s) in page data but price not in visible text; skipped
- page simoptions: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual.

**TR**

- page esimio: 1 package(s) in page data but price not in visible text; skipped
- page simoptions: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual.

**SA**

- page simoptions: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual.

**AE**

- page esimio: 13 package(s) in page data but price not in visible text; skipped
- page simoptions: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual.

**BS**

- page simoptions: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual.

**US**

- page esimio: 1 package(s) in page data but price not in visible text; skipped
- page simoptions: bot protection challenge (HTTP 403); not bypassed. Treat as link-only or manual.

## Publishing decision

A provider is published only when its status is **verified**. Everything else stays unpublished until fixed, or is shown as link-only ("Price not tracked. Check on {provider}.").

- Airalo: unverified: unpublished
- MobiMatter: partly verified (2 unverified): unpublished
- Nomad: partly verified (1 unverified): unpublished
- GigSky: unverified: unpublished
- Ubigi: partly verified (2 unverified): unpublished
- Breeze: unverified: unpublished
- Roamless: unverified: unpublished
- RedteaGO: verified
- Keepgo: unverified: unpublished
- Airhub: verified
- Jetpac: unverified: unpublished
- Saily: unverified: unpublished
- nadanada: unverified: unpublished
- esim.io: verified
- Blue eSIM: unverified: unpublished
- SimOptions: blocked by bot protection: link only
- eSIM Dubai: verified
- YFi Net: link only (no reliable source)
- Monty eSIM: link only (no reliable source)
- Trip.com: link only
- eSIMDB: link only
