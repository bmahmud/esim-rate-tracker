# Design plan (Phase 3)

Status: **approved by the owner on 1 Jan 2027**, with a warmer, brownish background. Site name: **eSIM Rate Tracker**.

## The idea: "fare table at the gate"

The person using this is standing in an arrivals hall, with one hand free, a weak signal and a bright screen. They want one answer: *which eSIM, how much, is that price real?*

So the site borrows from three printed things travellers already trust:

- **The fare table** (rail and airline tariff sheets): ruled lines, aligned figures, nothing decorative inside the numbers. This is the price grid, and it is the one bold element on the page.
- **The paper ticket and passport page**: a warm, light brown ticket-stock paper (owner's choice), with a small number of official marks on it. These are the background and the status marks.
- **The SIM card**: gold contacts and a clipped corner. Gold marks the lowest price. The clipped corner is the grid's outline.

Everything around the grid stays quiet: plain text, rules instead of boxes, no cards, no gradients.

## Colours (6 named)

| Name | Light | Dark | Used for |
|---|---|---|---|
| **Ticket stock** | `#E8E1D4` page, `#F4F0E8` raised | `#15120F` page, `#201C18` raised | Backgrounds |
| **Ink** | `#15212B` | `#ECE6DC` | Text, selected grid cell (filled) |
| **Pencil** | `#4F5660` text, `#857D70` control rules, `#D3CABB` hairlines | `#A9A39A` text, `#746B60` control rules, `#2E2822` hairlines | Secondary text, table rules |
| **Contact gold** | `#D9A93A` | `#E2B54B` | Lowest price. Used only as a fill behind Ink text, never as text |
| **Route blue** | `#1C5FA8` | `#7DB2EE` | Links, buy buttons, focus ring |
| **Stamp red** | `#A3262E` | `#F08A7E` | "Sources disagree", failed source, errors |

Contrast, measured with the WCAG 2.2 formula (AA needs 4.5 for text and 3 for controls):

- Ink on Ticket stock is 12.6 (light); text on the dark page is 15.0. Pencil text is 5.7 (light) and 7.5 (dark).
- Route blue is 5.0 (light) and 8.4 (dark). Stamp red is 5.6 (light) and 7.7 (dark).
- Ink on gold is 7.5. Control rules are 3.1 to 3.6.
- Gold on Ticket stock is too low to read as text. That is why gold never carries meaning alone: the winning row also has an Ink "Lowest price" tag, and the selected cell is also Ink-filled.

"May have changed" gets no colour of its own. It is shown with a diagonal hatch pattern, a clock mark and the words, so it works in greyscale and for colour-blind readers. The same applies to every state: each one has a word and a shape, and colour only adds to them.

## Type

- **Prices and figures:** *Atkinson Hyperlegible Mono*. It was drawn by the Braille Institute for low-vision reading. It is monospaced, so every price lines up with no extra settings, and its 0/O and 1/l/I look different, which matters on a glaring phone. Tabular figures are built in.
- **Text and controls:** *Atkinson Hyperlegible Next*, the same family's proportional version. It is calm, reads at a glance and is made for the reader this site has.
- **Country name only:** *Big Shoulders Display*, a condensed face that started as wayfinding signage. It is used once per page, large, like the destination on an arrivals board ("JAPAN"). It is not used anywhere else, not even for other headings.

All three are free Google Fonts, loaded with `next/font` (self-hosted, no layout shift). Sizes on a phone: 16 px body text, 17 px grid prices and 44 px country name. Sentence case everywhere. Small labels above headings are never set in capitals.

## The price grid (signature element)

```
 ┌───────────────────────────────────────────────┐◣  ← clipped corner (SIM)
 │ JAPAN                 Checked prices from 19   │
 │                       sources · 34 h ago       │
 ├─────────┬─────────┬─────────┬─────────┬────────┤
 │         │  1 day  │ 5 days  │ 10 days │30 days │  column heads: days
 ├─────────┼─────────┼─────────┼─────────┼────────┤
 │ 1 GB    │  $1.99  │  $1.99  │  $2.50  │ $2.50  │  prices: mono, 17px, right-aligned
 │         │ Airhub  │ Airhub  │RedteaGO │RedteaGO│  provider: 12px Pencil
 │         │ 1GB·7d  │ 1GB·7d  │1GB·30d  │1GB·30d │  real plan size and days, always shown
 ├─────────┼─────────┼─────────┼─────────┼────────┤
 │ 5 GB    │  $5.49  │  $5.49  │▀▀▀▀▀▀▀▀▀│ $5.99  │  selected cell: Ink fill, paper   
 │         │Mobimatt.│         │█ $5.49 █│        │  text, gold "contact strip" on top
 ├─────────┼─────────┼─────────┼─────────┼────────┤
 │ 10 GB   │  $5.50  │  $7.99  │  $7.99  │ $7.99  │
 │         │RedteaGO │         │         │        │
 │         │12GB·4d  │         │         │        │
 ├─────────┼─────────┼─────────┼─────────┼────────┤
 │Unlimited│  $3.29  │  $6.99  │ $12.99  │ $65.00 │
 │         │         │         │         │  None  │  empty cell: "None found", dashed rule
 └─────────┴─────────┴─────────┴─────────┴────────┘
  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─   ← perforation: the grid "tears off"
  12 plans fit 10 GB for 10 days        Sort: price ▾    into the plan list below
```

The prices in these sketches are real. They are the Japan results stored in Supabase today (the 5 GB/10-day cell is Mobimatter 5 GB/15 days at $5.49).

- **It is a real table** (`<table>` with row and column headers). Each cell is a button with a full label, for example "5 GB for 10 days: lowest $5.49, Mobimatter, 5 GB for 15 days, checked 34 hours ago". Arrow keys move between cells, and Enter selects one.
- **It fits on a phone without sideways page scrolling.** At 375 px the grid is one 56 px header column plus four 74 px columns. The provider name is cut to one line with an ellipsis, and the full name is in the label and the list below. Below 340 px the plan-size line is hidden (it stays in the label).
- **Selecting a cell** fills it with Ink and updates the URL (`?data=5&days=10`). The list below is filtered, and the page scrolls just enough to show the first result.
- **Only eligible prices appear in the grid.** Prices that may have changed, or that sources disagree on, never appear there, so a stale price can never look like the lowest. Those prices only appear in the list, with their marks.
- **Motion (one moment only):** when a filter changes a cell's price, its figures change with a 120 ms vertical slide, like a split-flap board. It is turned off when the reader asks for reduced motion. No other section animates in.

## Page wireframes

### Home (phone, 375 px)

```
┌─────────────────────────────┐
│ ◣ eSIM Rate Tracker    ◐    │  ◐ = theme toggle
│                             │
│ Where are you going?        │  Atkinson Next, 28px
│ ┌─────────────────────────┐ │
│ │ 🇯🇵  Japan            ↵ │ │  combobox: flags, aliases (UAE, UK,
│ └─────────────────────────┘ │  USA, Türkiye); arrow keys, Enter, Esc
│ Data   [1 GB][5 GB][10][∞]  │  segmented controls, real radio groups
│ Days   [ 1 ][ 5 ][10 ][30]  │
│ [ Compare prices → ]        │  Route blue, full width
│                             │
│ Popular                     │
│ 🇯🇵 Japan        from $1.99  │  ruled list, not cards; "from" price only
│ 🇺🇸 United States from …     │  when a fresh, eligible price exists
│ 🇹🇷 Türkiye       from …     │
│ …                           │
│ ─────────────────────────── │
│ Prices from esimdata.app and│  credits, always in the footer
│ eSIMAdvice (CC BY 4.0)      │
└─────────────────────────────┘
```

On desktop the search sits on the left third, and the popular list becomes a 3-column ruled index, like a departures board sorted A to Z.

### Country page (phone)

```
┌─────────────────────────────┐
│ ← Search       ◐            │
│ JAPAN                       │  Big Shoulders, 44px
│ 19 sources · checked 34 h   │
│ [Check prices again]        │  disabled with "Checked 12 min ago, try
│                             │  again after 13:40" inside the hour
│ [ price grid, as above ]    │
│ ─ ─ ─ ─ perforation ─ ─ ─ ─ │
│ 5 GB · 10 days              │
│ Filters (2) ▾   Sort: price │  filters open in a bottom sheet
│ ─────────────────────────── │
│ Mobimatter         $5.49    │  compact row: provider + price on top
│ 5 GB · 15 days  Covers trip │  real size/days + match label
│ 5G · Hotspot · $1.10/GB     │
│ Checked 34 hours ago        │
│ [Buy on Mobimatter ↗]  ☐ Compare
│ Final price is set on the   │
│ provider's site.            │
│ ─────────────────────────── │
│ nadanada  ╱╱╱╱╱    $7.99    │  ╱╱ = hatch: may have changed
│ ◷ May have changed · 6 days │  clock mark + words
│ …                           │
│ ─────────────────────────── │
│ Trials and new-customer     │  their own section, never ranked
│ offers                      │
│ Pay as you go               │  their own section, labelled
└─────────────────────────────┘
```

### Country page (desktop, 1440 px)

```
┌────────────────────────────────────────────────────────────────────────┐
│ ◣ eSIM Rate Tracker      Providers   How prices work              ◐    │
├──────────────────────────────┬─────────────────────────────────────────┤
│ JAPAN                        │  Filters: provider ▾  ☐ Single country │
│ 19 sources · checked 34 h    │  ☐ Exact only  ☐ 5G  ☐ Hotspot         │
│ [Check prices again]         │  Sort: price ▾                          │
│                              ├─────────────────────────────────────────┤
│ [ price grid, 4 × 4 ]        │ Provider  Plan      Price  /GB  Net Hot │
│   (sticky while scrolling)   │ Mobimatter 5GB·15d  $5.49 $1.10 5G  ✓   │
│                              │ Mobimatter 5GB·30d  $5.99 $1.20 5G  ✓   │
│                              │ Airhub     7GB·30d  $6.90 $0.99  –  ✓   │
│                              │ …                          [Buy ↗] ☐    │
├──────────────────────────────┴─────────────────────────────────────────┤
│ Compare (2 of 3) ▸  tray slides up from the bottom when 1+ is ticked   │
└────────────────────────────────────────────────────────────────────────┘
```

The grid sits on the left and stays in view. The list has ruled rows, aligned price columns and no zebra stripes. Compare opens a 3-column sheet with the same rows.

### Providers and How prices work

These are plain reading pages: one column, 68 characters wide, ruled lists. On Providers, each row shows the provider, how it is priced (API, page, link only), when it was last checked and its site link. Link-only and "not live-checked" states are written out in words, not shown as badges.

## Price display rules (visual)

| Case | How it looks |
|---|---|
| USD price | `$5.49` |
| Other currency | `about $7.55` on the first line, `€6.45` in Pencil beside it. The original currency is always visible |
| No exchange rate (AED, SAR, BSD) | `AED 35.00` shown as is. Not in the grid, and no "about $" |
| Coupon | On its own line under the price: "$4.94 with code SAVE10". Never used for sorting |
| Lowest price (list) | Gold tab with Ink "Lowest price" on the one row that wins. The selected grid cell shows the same gold as a strip along its top edge |
| May have changed | Hatch + ◷ + "May have changed · 6 days" |
| Sources disagree | Stamp red ⚠ + "Sources disagree", with a toggle that shows both sources and their times |
| Hidden (over 7 days) | The row stays, with no price: "Check on nadanada ↗" |
| Not live-checked (owner exception) | "Price from eSIMAdvice, not checked against nadanada's site" in the row details |
| Via esimdata link | "Link via esimdata.app" under the button |

## States (copy is final unless you change it)

| State | Display |
|---|---|
| Loading | The grid outline with the rules drawn and the cells empty. There is no shimmer; a static pulse is used only if motion is allowed. "Loading prices…" for screen readers |
| Empty country | "We have no prices for Bhutan yet. We're checking now; this takes about two minutes." The provider links below still work |
| Refreshing | A thin Route blue line runs along the top rule of the grid, plus "Checking 19 sources… 7 done". Stored prices stay visible and usable |
| Refresh done | The cells that changed show their split-flap change once, plus "Updated just now" |
| Source failed | Under the grid: "Couldn't reach Airalo today. Showing its prices from 2 days ago." with Stamp red ⚠. Old prices keep their real age |
| Stale (whole country) | "Most prices here are over 3 days old and may have changed." The grid still shows only eligible cells |
| Grid cell empty | "None found" |
| Filtered list empty | "No plans match these filters." plus a button to clear them |

## Principles

1. **The grid is the only loud thing.** It gets the bold type, the gold and the clipped corner. Everything else is text and rules.
2. **Every number shows where it came from.** A price always sits next to its check time, and its source is one tap away.
3. **Real values, never searched values.** The grid and list always print the plan's actual size and days.
4. **Rules, not boxes.** Content is separated by lines and space, never by rounded cards.
5. **Two meanings, two signals.** Every state has words and a shape. Colour only ever adds to them.
6. **Fast on a bad connection.** Pages are rendered on the server with stored prices. The only JavaScript is the search box, the grid buttons, filters and compare. There are no images beyond flag emoji and provider names in text. The target is a Lighthouse mobile score of 90+.

## Critique of this plan (what could turn out generic, and what I changed)

- **Navy and gold can look like a bank.** So the background is warm ticket stock, not white. Gold appears only on lowest-price tabs and the selected cell, and the red is a stamp red, not a brand red.
- **A warm brown page is close to the spec's banned "cream with serif and terracotta".** It stays clear of it: there is no serif anywhere, the paper is a greyed kraft rather than cream, the red was moved from orange-red to crimson, and the main accent is a cool Route blue with cool navy Ink.
- **"Airport" themes often turn into a black departure board with yellow type.** That is close to the spec's "black with neon" ban, so I dropped it. The board idea stays only in the split-flap price change and the condensed country name.
- **Monospaced prices can look like code.** Atkinson Mono was drawn for reading, not code, and mono is used only for figures. Labels and names use the proportional face.
- **A clipped corner and perforation could become a gimmick.** Each appears once per page, on the grid only.
- **I checked the spec's banned list:** no indigo or purple, no rows of rounded stat cards, no capital mini labels, no cream, serif or terracotta, no black with neon, and no fade-up sections.
- **Known risk:** Big Shoulders is condensed and strong. If it feels shouty in the build, I'll set the country name in Atkinson Next Bold instead. Screenshots at 375, 768 and 1440 px in both themes will decide.

## Owner decisions (1 Jan 2027)

- Direction approved.
- Background changed to a warm, light brown ticket stock (colours above).
- Site name: **eSIM Rate Tracker**.
- Confirmed scope (from the spec): visitors type or pick any country on the home page (combobox with aliases), and the owner adds, edits, pauses and removes providers in `/admin` (Phase 5) without code or a redeploy.
