# 11. Trade economics: Far Trader and Suns of Gold (specification)

**Status: specification, not yet built.** Nothing in this document is in `app/js/` yet. When a part is built:

- move its section into [03-sector-map-trade.md](03-sector-map-trade.md) (or the screen it belongs to);
- add its fields to the records in [01-architecture.md](01-architecture.md#records);
- move its interpretations into that document's "Interpretations" section;
- delete it here.

This adds two outside rule sets to the Trade view, the sector map and the system panel:

- ***GURPS Traveller: Far Trader*** (FT) supplies the **economy**. Each world gets a World Trade Number (WTN) and a Gross World Product. Each pair of worlds gets a Bilateral Trade Number (BTN), and from it a trade volume in credits and tons. Those figures give **trade routes** you can draw on the map, and **freight and passenger traffic**, with rates and volumes that drift week by week. Its later chapters add **banking and loans**, **exchange rates by TL**, and the costs of **port operations** (loading time, handling fees, terms of shipping, advertising).
- ***Stars Without Number: Suns of Gold*** (SoG) supplies the **friction of doing business**: a per-world Friction score (taxes, bribes, middlemen), a trouble check on every deal, a short "best deals this month" trade table, a monthly supply cap, and the long game of headquarters, factors and holdings.

Neither book uses the Mongoose 2e engine (CLAUDE.md, "Other systems"). This specification keeps the **Mongoose 2e engine** for every task roll and price roll. From the two books it takes **structure**: numbers derived from the UWP, and procedures for markets, time and risk. Every borrowed piece is a separate option. With every option at its default, the Trade view behaves exactly as it does now ([03](03-sector-map-trade.md#speculative-trade-core-p238-245)).

## Contents

| § | Feature | Source | Screen |
|---|---|---|---|
| [1](#1-world-economics) | WTN, GWP, per-capita income, port modifier, tariffs | FT p.11-14 | System panel |
| [2](#2-bilateral-trade-and-routes) | BTN, trade volume, passenger BTN, trade routes on the map | FT p.14-19 | Sector map |
| [3](#3-freight-and-passengers-from-btn) | Freight and passenger availability, rate tables, weekly price series | FT p.19-25, p.30-36 | Trade view |
| [4](#4-friction-and-trouble) | Friction, the trouble check, trouble tables | SoG p.13-14, p.19-23 | Trade view, system panel |
| [5](#5-the-trade-table-and-supply-cap) | Best-deals table, rerolls, special orders, monthly supply cap, prices held for a month | SoG p.13-14, p.16-17 | Trade view |
| [6](#6-speculative-lots-far-trader) | Far Trader's speculative lots: origin price, risk and reaction | FT p.36-39 | Trade view |
| [7](#7-headquarters-factors-and-holdings) | HQ levels, factors, holdings, remote trading | SoG p.24-30 | New "Business" tab on the Ship screen |
| [8](#8-local-currency-exchange-and-moving-money) | Local credits, exchange rates by TL, local cost of living, moving money between worlds | SoG p.30, FT p.18-19, p.46-48, p.73-74 | Ship finance |
| [9](#9-trade-tags-and-adventure-hooks) | Trade tags (Authority, Antagonist, Thing, Place, Complication, Regulation), adventure templates, rivals | SoG p.32-56, p.76 | System panel |
| [10](#10-loans-and-high-finance) | Business loans, loan sharks, business organisation, the stock market | FT p.41-52 | Ship finance, Business tab |
| [11](#11-port-and-ship-operations) | Port time, loading rates, handling and lighterage fees, customs, terms of shipping, cargo liability, advertising, crew shares | FT p.53-75 | Trade view, Ship screen |
| [12](#12-how-it-fits-the-app) | Options, data, seeding, time, modules, build order | — | — |

## Conventions

- **Page references** are printed pages.
  - **FT** is `Other pdfs/GURPs/Traveller GURPS - Far Trader.pdf`. It's a scan; its OCR text is in the index as `gfar` (good for finding pages, unreliable for table numbers). Printed page = PDF page − 1. To read a table, render the original page to an image (PyMuPDF is installed: `fitz.open(...)[pdf_page − 1].get_pixmap(dpi=120)`).
  - **SoG** is `SWN/Stars Without Number - Suns of Gold.pdf`, index code `swnsog`. Printed page = PDF page − 4.
- **Tables** are named here with the constant that will hold them, not copied. A rebuild needs the books.
- **Interpretation** marks a choice the books leave open or that converts between systems. Each one is listed again under [Interpretations](#interpretations). When built, its roll-log line must say "interpretation" and it goes into `DECISIONS.md`.
- **House** marks a value made up for this specification. Each lives in a named constant so it can be tuned.
- **Starport classes.** FT uses the GURPS classes V-0. Read them as A = V, B = IV, C = III, D = II, E = I, X = 0.
- **Tech levels.** FT's TL bands use the Traveller TL scale (the UWP digit), not GURPS TLs.

## How the three systems divide the work

| Question | Today (Core) | With this spec |
|---|---|---|
| How big is this world's economy? | Not modelled | FT: WTN and GWP (§1) |
| How much traffic is there between two worlds? | Core traffic DMs + dice tables | FT: BTN to tons per week (§2, §3) |
| Where are the trade lanes? | Not modelled | FT: Main / Feeder / Minor routes on the map (§2.4) |
| What do freight and passage cost? | Core flat rates by parsec | Core rates by default; FT rate tables and weekly drift as options (§3) |
| What goods are on offer? | Core goods by trade code + D66 extras | Core goods, filtered through a SoG-style best-deals table (§5) |
| What price do I get? | Core 3D + DMs on the Modified Price table | Same roll, plus Friction as a DM (§4) |
| What can go wrong? | Nothing systematic | SoG trouble check (§4.3) |
| How much can I buy? | Core tonnage dice | Core tonnage, capped by SoG's monthly supply (§5.3) |
| How do I grow beyond one ship? | Not modelled | SoG headquarters, factors and holdings (§7); FT loans and companies (§10) |
| What does a port call cost in time and money? | Core berthing and fuel | Plus FT loading time, handling fees and lighterage (§11) |
| How do I move money between worlds? | It's all one account | FT banking by BTN, or SoG's own banks (§8.3) |

The rule of thumb: **FT decides how much, SoG decides how hard, Core decides the dice.**

---

## 1. World economics

FT p.11-14. Everything in this section is derived from the UWP, PBG, allegiance and trade codes. Nothing is rolled or stored.

### 1.1 Unmodified WTN (`FT_TL_MOD`, `FT_POP_MOD`)

```
UWTN = TL modifier + Population modifier
```

- **TL modifier** (FT p.11) has five bands, from TL 0-2 (−0.5) to TL 12-13 (+1.5).
- **Population modifier** = Population digit ÷ 2 (FT p.11 says so directly; the table steps 0.5 per factor of ten).
- **Interpretation:** FT stops at TL 13. TL 14-15 continue the pattern at +2.0, and TL 16+ at +2.5.
- **Interpretation:** a population of 0 gives a UWTN of 0 and a WTN of 0, whatever the TL.

### 1.2 Port modifier and WTN (`FT_PORT_MOD`)

```
WTN = UWTN + Port modifier
```

The **port modifier** (FT p.12) is looked up by UWTN band (rows 7+ down to below 1) and starport class (columns V-0).

- A good starport on a small economy raises the WTN, up to +1.5.
- A poor starport on a large economy lowers it, down to −5.
- The book's example is a world of 1.6 billion at TL9 with only a Class II (D) port. The port modifier marks it as hostile to off-world trade.

### 1.3 Tariffs (`FT_TARIFF`)

FT p.13 (sidebar) links the port modifier to a tariff range, from 0-10% at modifier 0 to 200%+ at −2 or worse.

This range is what feeds SoG Friction (§4.1). It's the main bridge between the two books.

### 1.4 Trade classifications

FT p.13 defines Ag, As, Ba, De, Ex, Fl, Hi, Ic, In, Lo, Na, Ni, Po, Ri, Va, Wa with physical thresholds (atmospheres in atm, hydrographics in %).

- **Interpretation:** use the app's existing Mongoose trade codes (`tradeCodes`, Core p.260). FT's definitions are close enough for trade purposes.
- **FT's "Extreme" (Ex)** has no Mongoose code. Read it as any of:
  - Atmosphere 0, 1, A, B or C;
  - Size 0;
  - a world that already has the Fl code.

  If WBH detail exists, also count a surface temperature outside 220-330 K.

  This is a house rule, read from FT's description "domed habitats required". It's used only by WTCM (§2.1) and the per-capita table (§1.5).

### 1.5 GWP and per-capita income (`FT_PCI`, `FT_PCI_CLASS`)

FT p.14.

```
population     = PBG multiplier × 10^Population   (multiplier 1 if the PBG is missing)
per-capita     = base by TL × product of class multipliers
GWP (Cr/year)  = per-capita × population
```

- **Base per-capita income** by TL comes from FT p.14. It runs from Cr55 at TL 0 to Cr24,400 at TL 13.
  - **Interpretation:** extend above TL 13 by about ×1.6 per TL, the ratio of the top rows.
- **Class multipliers:** Ri ×1.6, In ×1.4, Ag ×1.2, Po ×0.8, Ex ×0.8, Ni ×0.8.
  - **Interpretation:** the multipliers stack.

These figures are display-only, with one use: they scale the holding costs of §7 and the "can this world afford it" warnings.

### 1.6 Traffic class

FT p.13 labels each world by the routes through it: Main Route, Feeder Route, Backwater (Minor routes only) or Frontier (no routes). The label is computed from §2.4 and shown on the system panel.

---

## 2. Bilateral trade and routes

FT p.14-19. The figures are derived from two worlds and the distance between them. Nothing is rolled except the optional volume roll in §2.2.

### 2.1 BTN (`FT_DIST_MOD`)

```
WTCM = 0
     + 0.5  if one world is Ag and the other is Ex or Na
     + 0.5  if one world is In and the other is Ni
     − 0.5  if the worlds' allegiances differ
BTN  = WTN₁ + WTN₂ + WTCM − Distance modifier
BTN  = min(BTN, min(WTN₁, WTN₂) + 5)
```

- **Distance modifier** (FT p.14-15) goes up by 0.5 in bands: 0-1 pc gives 0, 2 pc 0.5, 3-5 pc 1, 6-9 pc 1.5, 10-19 pc 2, and so on.
- **The cap** at the smaller WTN + 5 is FT p.15. It stops a giant world swamping a tiny neighbour.
- **Distance** is the **jump route** distance, not the straight-line hex distance (FT p.14: "use the shortest navigable route").
  - **Interpretation:** the length of the shortest path through occupied hexes using jumps of up to `routeJump` parsecs. Default 2 (house), matching FT's jump-2 Imperium (p.23).
  - If there's no such path, there is no trade between the two worlds.
  - Distance is counted in parsecs along the path. The cost of each jump is its length, not 1.
- **Allegiance** is the system's `allegiance` field. An empty allegiance counts as matching anything (interpretation).

### 2.2 Credits and tons (`FT_BTN_VOLUME`)

FT p.16 turns a BTN (0 to 12, in steps of 0.5) into a range for each of: credits per year, tons per year, tons per week and tons per day.

- **Expected value:** the geometric mean of the band's ends. The bands are decades, so the arithmetic mean would overstate them (interpretation).
- **Rolled value** (FT p.16):
  - for a band whose range starts with 1, roll 1D−1 (rerolling 1s) for the first digit and 2D−2 for the second;
  - for a band whose range starts with 5, roll 1D+4 for the first digit and 2D−2 for the second.

  Rolled values are seeded (§12.3), so a route keeps its volume.
- **Long distances:** FT p.16 lowers the BTN for long-haul tonnage (not credits), from −0.5 to −2.
- **Free traders' share.** FT marks the tons-per-day column as what's available to free traders. §2.4 decides how much of the total that is.

### 2.3 Passenger BTN

FT p.17.

```
PBTN = BTN + 0.5 per Ri world + 0.5 per subsector capital + 1 per sector capital
```

FT p.17 turns the PBTN into passengers per year, week and day.

- **Capitals:** a subsector capital is a system whose bases or remarks contain `Cp`. A sector capital contains `Cs` (TravellerMap convention; interpretation).

### 2.4 Trade routes (`FT_ROUTE`)

FT p.18-19.

| Route | BTN | Free-trader share of freight (FT p.24) |
|---|---|---|
| Main | 10+ | Almost none: liners and large freighters take it |
| Feeder | 9+ | 10-20% (house: 15%) |
| Minor | 8+ | 10-20% (house: 15%) |
| None | < 8 | All of it |

**Drawing them on the map.** FT's mapping procedure (p.18) works one route class at a time:

1. Rank the worlds by WTN.
2. For each world, link it to its highest-BTN partner(s) at that route class.
3. Then move to the next class (Main, then Feeder, then Minor).

Two more steps from p.18-19:

- **Merge parallel routes:** where three or more parallel routes of one class run between the same areas, replace them with one route of the next class up.
- **Promote busy hexes:** a world whose through-traffic adds up to a Minor route gets one.

Interpretation for the code:

- Compute the BTN for every pair within `routeRange` parsecs (default 6, house).
- Keep only pairs at BTN 8 or more.
- Lay each kept pair along its jump path.
- A hex's route class is the best class passing through it.
- Skip the merge and promote steps at first. They're judgement calls, and the user can edit routes (§12.2).

**Map layer.** A new "Trade routes" toggle draws lines between hex centres: Main thick, Feeder medium, Minor thin. The system panel shows each world's WTN, traffic class and top five partners by BTN.

---

## 3. Freight and passengers from BTN

FT p.19-25 and p.30-36. Option `traffic`: `core` (today) | `ftBasic` | `ftAdvanced`.

### 3.1 Basic (`ftBasic`, FT p.19)

- **Freight:** 2D × BTN tons is available to the destination today. Lots follow the Core lot sizes, so freight handling stays the same.
- **Passengers:** (1D−1) × BTN of each class.
  - **Interpretation:** to keep the result in the Core range, use the PBTN, and roll High, Middle and Basic/Low separately as FT says ("roll 1d for each category…").
- **Rates and fares:** keep the Core figures (`PASSAGE`, Core p.239).
  - FT's Cr600 and Cr650 per ton per parsec, and its GURPS ticket prices, would break the Mongoose ship economics (mortgages, fuel and crew costs are all Mongoose numbers).
  - **Interpretation:** FT figures are shown only as "FT reference" in the detail view.

### 3.2 Advanced (`ftAdvanced`)

The FT rate tables become **multipliers on the Core rates**, so Mongoose ship economics still hold.

- **Advance-purchase and jump factor** (`FT_FREIGHT_RATE`, FT p.22).
  - Divide each cell by the 16-week, 1-parsec cell (Cr450).
  - Freight booked in advance is cheaper. Short-notice, express and jump-3 freight costs more.
  - The Trade view gets a "booking lead time" control for contracts.
- **Jump-3 premium** (FT p.23):

  ```
  J3 price = (J2 voyage time ÷ J3 voyage time) × J2 price
  ```

  Only where no dedicated jump-3 route exists. The voyage times come from the travel module.
- **Weekly price series** (FT p.24, sidebar p.36). Each world keeps a current freight rate and a current volume per destination. They move each campaign week:

  ```
  current = last + volatility × (4D − 14) + regress × (average − last)
  freight rate:    volatility = 0.025 × average, regress 0.2
  freight volume:  volatility = 0.25  × average, regress 0.2
  passenger price: volatility = 0.02  × average, regress 0.2   (FT p.35)
  passenger vol.:  volatility = 0.25  × average, regress 0.2
  ```

  - The **average rate** is the Core rate.
  - The **average volume** is the free-trader share of §2.4 applied to §2.2's tons per week.
  - FT p.25 suggests rolling only when the travellers ask, or on a 1 on 1D each week. **Interpretation:** advance the series lazily. When a world's market is opened, step it once for each campaign week since its last step, using a seeded stream, so it costs the same however often the user looks.
- **Lot sizes** (FT p.25): 4D−4 tons per lot, taken from the current volume until it runs out.
  - Shown as a list of contracts, each with a destination, tons, rate, booking lead and special handling (FT p.30 sidebar: biohazard, corrosive, explosive, flammable).
  - Special handling adds a DM to the Core freight-handling checks (house).
- **Forecasts** (FT p.30-31, p.36).
  - The user can ask for a forecast of a destination's rate or price.
  - It's a Mongoose task: **Broker (INT) 8+** at a Main-route port, **Streetwise (INT) 10+** elsewhere. This is the Mongoose stand-in for FT's Merchant / Area Knowledge rolls (interpretation).
  - **Success:** the next week's series value, ±Effect × volatility.
  - **Failure:** a believable false value.
  - **Effect −6 or worse:** a confident false value (FT's critical failure).
  - The roll is hidden from the user, as in FT; the log reveals it once the week arrives.

### 3.3 Frontier worlds (FT p.37)

A world with no routes (§1.6) has no scheduled traffic.

- To find freight or passengers there, roll 1D under its WTN. Repeat until a roll fails; each success finds one lot or one passenger.
- Each week of advance notice gives +1 to these rolls, up to +2.
- Their destination is always the nearest world with routes.

---

## 4. Friction and trouble

SoG p.13-14, p.19-23. Option `friction`: off | on.

### 4.1 Friction score (`FRICTION_BASE`)

SoG gives each world a Friction of 2-5, never below 1 (p.13), but doesn't say how to derive it. Derive it from the UWP, with FT's tariff band (§1.3) as the main input:

```
Friction = 2
         + tariff term   (port modifier 0: 0; −0.5: 0; −1: +1; −1.5: +1; −2 or worse: +2)
         + law term      (Law 0-3: 0; 4-7: 0; 8-9: +1; A+: +2)
         + government term (Gov 0, 7: +1 disorder; 6, B, D, E, F: +1 rapacious; 1: 0 corporate; 2, 4, 8, 9: 0)
         + zone term     (Amber +1, Red +2)
         − 1             if the system has a Trade nexus starport feature (Companion §2) or the code Hi + Ri
Friction = clamp(Friction, 1, 6)
```

- **This formula is house.** The terms are taken from SoG's description: "taxes, extortion, payoffs, bribes". The target is most worlds at 2-3, troubled worlds at 4-5, and red-zone hellholes at 6.
- The system panel shows the score with its terms. The user can override it per world (stored in `systems[].trade.friction`), as SoG intends Friction to be hand-tuned.

### 4.2 How Friction enters a Mongoose roll

The Core price roll is 3D + DM on the Modified Price table, where a higher purchase roll is cheaper and a higher sale roll pays more. Friction always hurts:

```
purchase DM −= (Friction − frictionBaseline)
sale DM     −= (Friction − frictionBaseline)
```

- **`frictionBaseline`** defaults to 2 (house). The Core tables already balance a trader's profit with no taxes. With baseline 2, a Friction-2 world plays exactly like Core, and every point above it is about one 5% step on the Core table.
- SoG's own chart moves about 10% per point, so its Friction is about twice as strong. A "harsh" setting with a ×2 factor is offered as `frictionScale: 1 | 2`.
- **Adventure override:** SoG p.15 lets a deal's Friction drop to 0 when the travellers pull off a scheme. The buy and sell dialogs get a "Friction waived" tick, logged as a referee decision.

### 4.3 Trouble check (`TROUBLE_THRESHOLD`, `TROUBLE_TABLES`)

On every buy or sell that goes ahead, roll **1D10**. On a result at or below the world's trouble threshold, roll 1D on its trouble table (SoG p.14, p.19).

**Threshold** (SoG p.19 guidance, read through Mongoose codes; house):

| Base | Condition |
|---|---|
| 1 | Starport A and Law 1-7 and Gov 1-5, 8, 9 ("cosmopolitan, law-abiding") |
| 2 | Ag or Ga with no worse condition |
| 3 | Default |
| 4 | Gov 6, A-F (dictatorships and theocracies), or Amber zone |
| 5 | Gov 0 or 7 with Pop 6+, or Red zone |

**Trouble table.** SoG's rule for building one (p.19) is:

- 2 entries are **delays** (1D4 to 1D8 weeks);
- 2 are **cargo losses** (1D4-1D6 × 10%);
- 2 are **Friction spikes** for this deal (+1 to +1D6).

The app ships one generic table per SoG world type (Agricultural, Alien, Cosmopolitan, Decadent, Industrial, Primitive, Savage, Tyrannical; SoG p.20-23). It maps the world to a type from its trade codes and UWP:

| SoG type | Mongoose test (first match wins; interpretation) |
|---|---|
| Alien | Allegiance or remarks mark a non-human world |
| Savage | Red zone, or Gov 7 with Law 0 |
| Tyrannical | Gov A, B, D, E, F with Law 9+ |
| Primitive | Lt, or TL ≤ 5 |
| Decadent | Ri with Law ≤ 3, or Ht with Pop ≤ 6 |
| Industrial | In |
| Agricultural | Ag or Ga |
| Cosmopolitan | Everything else |

- Entry text is written fresh, paraphrasing SoG's sample tables. It names Mongoose things: a quarantine board, the starport authority, a noble's levy.
- **Effects are applied, not just shown:**
  - a **delay** advances the ship's "in port" counter. The ship's monthly costs (`finance.crewPay`, `life`, `maintenance`) are charged pro rata for the weeks lost;
  - a **cargo loss** reduces the lot;
  - a **Friction spike** re-prices the deal. The user may still back out, as SoG p.14 allows before the trouble roll but not after it; the dialog makes this order clear.

---

## 5. The trade table and supply cap

SoG p.13-14, p.16-17. Option `sogMarket`: off | on.

### 5.1 Ten goods per world

SoG gives each world a d10 table of the ten goods it exports.

- **Five characteristic goods:** the world's trade-code goods from the Core `GOODS` table (Core p.244).
- **Five common goods** fill it up to ten: the availability-`All` goods (D66 11-16), then random D66 rolls as Core does now.
- The table is seeded (§12.3), so it's stable for a world.
- The user can edit it per world (`systems[].trade.table`). SoG expects the referee to hand-tune these.

**Cargo types.** SoG gives goods "types" (Agricultural, Luxury, Medical…). Each Core good already has purchase and sale DMs by trade code, which does the same job as SoG's type modifiers.

- **Interpretation:** don't import SoG's types or price modifiers. Keep the Core DMs.
- SoG types are added to each good only as tags (constant `GOOD_TYPES`), for the trouble text and the Ask Claude prompts.
- SWN-specific types are left out: Postech, Pretech, Maltech, and spike drive parts.

### 5.2 Finding the best deals

Instead of listing every available good at once (Core), **roll 1D10 twice** on the table. The two results are the best deals this month.

- **Reroll both:** +1 Friction on the next deal, cumulative (SoG p.14).
- **Special order** any good on the table, or any Core good the world's TL can make: +4 Friction (SoG p.14).
- The Core "show all goods" view stays available as a referee toggle. The SoG mode is a player-facing constraint.

### 5.3 Monthly supply cap and fixed prices

- **Cap:** SoG p.14 allows 1 ton per month of any good per 5,000 inhabitants.
  - The cap is the smaller of the Core tonnage roll and population ÷ 5,000 (interpretation).
  - It only bites on small worlds: below Pop 5, or Pop 5 with a low multiplier.
  - Market Access holdings (§7) multiply it.
- **Price held for a month:** SoG p.18 fixes a price for one month. The rolled market (`markets/<hex>`) gets a `month` stamp from the campaign date. It can't be re-rolled until the month changes, unless the referee forces it.
  - This replaces today's "roll market whenever you like".
- **Sales are unlimited** (SoG p.14), as now.

---

## 6. Speculative lots (Far Trader)

FT p.36-39. Option `ftSpec`: off | on.

This is an alternative to the Core goods table for referees who want named, one-off lots ("40 tons of Vilani ceramics") instead of the 36 Core categories.

1. **Locating goods** (FT p.36-37). Roll a Mongoose **Broker (INT)** check.
   - DM: −2 × WTN, +1 if the world is not rolled against, +2 at a subsector capital or above.
   - Effect bands replace FT's margins: Effect 0-5 finds 1 lot, 6-7 finds 1 lot at −1 on the origin price roll, 8+ finds 2 lots at −2 (interpretation).
   - Each attempt takes 30 minutes for a lead and a day for the deal.
2. **Origin price** (3D on `FT_ORIGIN_PRICE`, Cr10,000 to Cr1,000,000 per ton).
3. **Risk** (3D on `FT_RISK`): High, Moderate or Low.
4. **Lot size** (3D on `FT_LOT_SIZE`): Large 6D−6, Medium 4D−4 or Small 2D−2 tons.
5. **Trade class affinity** (3D on `FT_CLASS_MOD`): the trade codes where this lot sells well.
6. **Sale** (FT p.39). Roll 3D on `FT_REACTION` in the column for the lot's risk. It gives the destination price as a % of the origin price, from 0% (disaster, high risk) to 170% (excellent, high risk).
   - Mongoose Broker replaces FT's Merchant skill.
   - The other modifiers are kept: WTN, BTN 8+ (common merchandise, so harder to sell), distance, and +1 if the destination has the lot's affinity code.
   - Friction (§4.2) also applies.

The good's name and description come from FT's sample list (p.38-39, numbered 000-760). The code can use only the category names. An "Ask Claude" button can write a one-line description.

---

## 7. Headquarters, factors and holdings

SoG p.24-30. Option `business`: off | on.

This turns a ship's crew into a trading house, as in SoG's "Merchant Princes" campaign (p.58).

### 7.1 Headquarters (`HQ_LEVELS`)

A headquarters has a level from 1 (storefront, 3 holding points) to 10 (private city, 90 points). Costs are in SoG p.24.

- **Interpretation:** SoG's credits are read as Mongoose credits one for one. SoG's costs are low for the Third Imperium (a full office building for Cr100,000).
- A cost multiplier is added: `businessCost`, default ×10 (house), scaled by the world's per-capita income ÷ the TL 9 base (§1.5). So a Ri / Hi world costs more than a backwater.
- **Upgrade limits** (SoG p.24): free up to level 5. Corrupt worlds (Friction 4+) need an adventure from level 3, and trade hubs (Main route plus Friction ≤ 2) only from level 7.
- **One build or upgrade per world per month** (SoG p.24).

### 7.2 Factors

- A factor is a character record (`chars`) marked `role: 'factor'`, or a named NPC with a Broker skill.
- **Remote trading** (SoG p.30): with a factor on a world, the user can buy and sell there without the ship present.
  - The factor's Broker skill is used instead of the ship's negotiator.
  - Trouble results can't be argued down, because the factor can't adventure.
  - Goods bought remotely are held in a **warehouse** on that world until a ship collects them.

### 7.3 Holdings (`HOLDINGS`)

SoG's holdings table (p.25) lists each holding with a cost, holding points, minimum population, minimum TL and benefit. The app uses the holdings with trade effects:

| Holding | Effect in the app |
|---|---|
| Bribery ring (minor / major) | Before each deal, the factor rolls Streetwise 8+. On a success, Friction −1 / −2. A natural 2 destroys the ring, and the world's Friction rises by 1 (SoG p.26) |
| Friendship society | Diplomat (SOC) 9+ for Friction −1 / −2 |
| Market access | Supply cap ×2 / ×4 (§5.3) |
| Production centre | Tens / hundreds of tons a month of one table good at 50% of base price |
| Commercial bank | Transfers Cr100,000 / Cr1,000,000 a month between banked worlds (§8) |
| Ship service depot | Fuel and maintenance at a world with no proper port |
| Corp security | DM−1 on the trouble threshold (house) |
| Disavowed ops | Friction −1 / −2. On each deal, a natural 2 on 2D exposes it (SoG p.26) |

- Holdings with no trade effect (fleet command, shipyard, sovereignty, colony housing…) can still be recorded as notes with their point cost.
- SoG's colony rules (p.60-67) are out of scope.

**Monthly upkeep** isn't charged separately; SoG folds it into holding points (p.24). The Mongoose ship ledger isn't charged for holdings after purchase.

### 7.4 Records

New collection `business`, one document per world where the user has a presence:

```
{ id: <hex>, hq: 0-10, factor: <char id> | { name, broker },
  holdings: [ { key, level: 'minor' | 'major', built: <campaign date> } ],
  warehouse: [ { good, tons, paid, at } ],
  balance: <local credits, §8>, notes }
```

The Ship screen gets a "Business" tab listing these, with total holding points used against capacity.

---

## 8. Local currency, exchange and moving money

SoG p.30; FT p.18-19 sidebar, p.46-48, p.73-74. Option `currency`: `imperial` (default) | `local`.

### 8.1 Currencies

- **`imperial`:** one credit everywhere, as now. This fits the Third Imperium and any Mongoose setting.
- **`local`:** for frontier, non-aligned or Rift campaigns. Each allegiance (or, with the sub-option `perWorld`, each world) has its own currency. Ship funds become balances per currency (`finance.balances`).

### 8.2 Exchange rates (`FT_EXCHANGE`, FT p.48)

FT's Exchange Rate Table gives, for each TL from 0 to 12, two columns: local credits per Imperial credit, and its inverse.

- TL 12 is 1 : 1. The rate climbs steeply below it, to a few local credits per Imperial credit at TL 9-10 and hundreds at TL 0-2.
- The table assumes a typical TL 12 person earns Cr15,000 a year. FT p.48 scales the first column by a world's local credits per person ÷ 15,000. **Interpretation:** use the per-capita income of §1.5 for this, so a rich world's currency is worth more than a poor one's at the same TL.
- **Interpretation:** TL 13+ is 1 : 1, as at TL 12. FT says the TL 12 "leading edge" sets Imperial prices.
- A currency shared by several worlds (`currency: local`, per allegiance) uses the TL and per-capita income of its capital, or of its most populous world if there is no capital.

**Local cost of living** (sub-option `localPrices`, off by default). FT p.48 says worlds that use Imperial credits should multiply the price of anything that can't be traded between systems (lodging, meals, local labour, local transport) by the second column. That's a strong effect: at TL 9 those costs drop to a fifth.

- **Interpretation:** normalise to TL 10, since Mongoose Core prices are already "average Imperial". The multiplier is column 2 at the world's TL ÷ column 2 at TL 10. So TL 9 is about ×0.65, TL 7 about ×0.25, and TL 12 about ×3.
- It applies to the Core cost-of-living figures the app shows: berthing stays as Core, but crew and passenger living costs ashore use the multiplier.

### 8.3 Moving money between worlds (`FT_TRANSFER`, FT p.46-47)

Money moves at the speed of ships. FT ties the banking available on a pair of worlds to their BTN (§2.1):

| BTN | Banking | Cost and time |
|---|---|---|
| > 10 | A **branch bank** of the user's bank exists on the destination | No fee. Time = the round trip between the worlds. The bank advances up to the short-term loan limit (§10.2) in the meantime, interest-free |
| > 8 | A **correspondent bank** exists | 1% fee. Time = the round trip |
| ≤ 8 | Nothing | Carry cash, or post it: 3% by mail under Cr10,000, 5% by courier up to Cr100,000. Larger sums need a courier (or the ship). Or chain through correspondent banks: 2% × the Distance modifier (§2.1), taking 3 weeks per parsec of distance (FT p.47) |

- **Payment forms** (FT p.73-74): letters of credit, bank drafts, and cash. Cash is normal for speculative trade and small deals. Converting to a local currency costs "a few percent at both ends". **House:** 1D% each way at a bank, and 2D × 5% from a money-changer with no bank (SoG p.30's "extortionate rates"). Money-changers are limited to a few thousand credits per visit unless the world is on a Main or Feeder route.
- **SoG commercial banks** (§7.3) are the user's own banks. They move up to their monthly limit between the user's banked worlds with no fee, whatever the BTN.
- **Transfers in transit** are shown on the Ship screen as pending, with their arrival date on the campaign calendar (§12.4).

---

## 9. Trade tags and adventure hooks

SoG p.32-56, p.76. Option `tradeTags`: off | on. Display and notes only; no effect on rolls.

- **Trade tags** (SoG p.32, 24 tags in two D12 lists): each world can have one or two (Kleptocratic, Laissez Faire, Megacorps, Restricted, Vendor…).
  - Each tag gives example Authorities, Antagonists, Things, Complications and Regulations. The Place comes from the world itself.
  - **Suggested tags** from the UWP (house): Gov 1 → Megacorps; Gov 6 → Usurped; Gov D-F → Theocratic or Tyrannical; Law 0-1 → Laissez Faire or Disorganized; Law A+ → Panopticon or Restricted; Red zone → Closed or Xenophobic; Lt → Primitive; Ht + Ri → Sophisticated; a unique trade-table good → Vendor.
  - The referee confirms or rerolls.
- **Planetary trade profile** (SoG p.80 sheet): the system panel gets a "Trade profile" card. It shows Friction, the trouble threshold, the trade table, type mods, tags with the six slots, HQ level and local balance.
- **Adventure templates** (SoG p.45-51: Do a Favor, Unseat Authority, Kill Target, Establish Holding, Retrieve Plunder, Incite Rebellion).
  - A "Plan a scheme" button fills a template from the world's six slots.
  - With the Ask Claude capability, it drafts a one-paragraph hook.
  - Finishing a scheme lets the referee waive Friction for one deal (§4.2), cancel a trouble result, or allow an HQ upgrade (§7.1).
- **Rival businesses** (SoG p.76 one-roll table).
  - Rivals can be generated and attached to a world.
  - Referee's Briefing 1 (*Companies and Corporations*, `rb1`) gives ready-made Mongoose firms to use as rivals or patrons.

---

## 10. Loans and high finance

FT p.41-52. Option `finance`: off | on. The app already has the ship mortgage (`finance.mortgage`). This adds the other ways a trader raises money. It matters most with `business` on (§7), where a crew can grow into a company.

FT resolves loans with GURPS reaction rolls on 3D. Here they become Mongoose checks. Every DM table below is **house**, scaled down from FT's modifiers because 2D has a narrower spread than 3D. The constants hold them so they can be tuned.

### 10.1 Business organisation (FT p.41-42)

The Business tab records how the venture is organised: **sole proprietorship**, **partnership** or **corporation**.

- Proprietors and partners are personally liable: if the business can't pay a debt, the referee may take a character's own credits and gear. Corporations limit losses to what was invested.
- Partners share profits equally (FT p.41), unless the record says otherwise. This feeds the crew-shares split of §11.6.
- FT's alien business forms (Aslan, Vargr, Droyne, K'kree, Hiver, Vilani, Zhodani; p.41-43 sidebars) are flavour for the Ask Claude prompts, not mechanics.

### 10.2 Bank loans (`BANK_DMS`, FT p.43-45)

1. **Business plan** (FT p.43). An Admin (EDU) check. DM by the size of the venture: +1 under Cr100,000, 0 to Cr1M, −1 to Cr10M, −2 to Cr100M, −3 above (house, halving FT's +2 to −6). One attempt a week. Effect 6+ gives DM+1 on the application.
2. **Application.** Broker or Admin (SOC) 8+. DMs (house, from FT p.44):
   - collateral: +1 per full 20% of the loan it covers;
   - bank location (traffic class, §1.6): Main +1, Feeder 0, Backwater −1, Frontier −2;
   - interest rate: +1 per 2 full points above 4% a year (the borrower offers more to get approved);
   - amount: −1 per full MCr20;
   - term: −1 per full 20 years;
   - risk of the venture (FT p.44): Extreme −2, High −1, Moderate 0, Minor +1, Negligible +2. Speculative trading is High; scheduled freight is Moderate.
   - Effect 6+ on the business plan: +1.

   Repayment is the Core mortgage formula: principal plus simple interest, in equal monthly payments, recorded in `finance.loans`.
3. **Short-term loans** (FT p.44-45). Up to the borrower's collateral: their share of owned ships (FT's example: 25% of an MCr30 ship gives MCr7.5) plus cash. Broker (SOC) check:
   - Effect 0-1 gives 10%, 2-3 gives 25%, 4-5 gives 50%, and 6+ gives 100% of the limit (house bands for FT's reaction results).
   - DMs: Admin 1+ gives +1; −1 per other loan outstanding.
   - Fixed 10% a year, monthly payments. Late payments damage the borrower's reputation, which is recorded on the character (Companion §7 contacts, if on).

### 10.3 Loan sharks (FT p.45-46)

- **Finding one:** Streetwise 8+, DM −(Law ÷ 3) (FT uses Control Rating; Mongoose Law level stands in). One attempt a day. Effect −6 or worse brings trouble with the law or with criminals.
- **Amount:** up to 200% of annual income or collateral, by Effect (house: −1 or less 10%, 0-1 25%, 2-3 50%, 4-5 100%, 6-7 150%, 8+ 200%).
- **Terms:** 20% or more, one year, monthly. Default means an Enemy contact (the shark's collectors), or an offer to work it off with illegal jobs (FT p.46). The second is a good adventure hook for §9's schemes.

### 10.4 Corporations and the stock market (FT p.46-52)

Lowest priority, and optional even within `finance` (sub-option `stocks`). It suits a "Merchant princes" campaign.

- **Incorporation** and **public offering** (FT p.46-48). The offering is an opposed check: the company's best Broker against the market. The market's skill is the world's WTN + the Distance modifier for the company's range − the venture's risk. The result sets the share price and how fast the shares sell.
- **Market performance** (FT p.50-51): each stock exchange has a level (Boom, Growing, Stable, Declining, Bust), rolled yearly on 3D. Each stock's yearly change comes from a 3D chart in the column for that level. Step it monthly by dividing by 12, as FT suggests. The step is seeded like the price series of §3.2.
- **Dividends** (FT p.49-50): on average 1% a year at Negligible risk, doubling with each risk level (so 8% at High).
- **Brokers' commission** is a percentage equal to the world's Law level (FT uses Control Rating). A **trading licence** costs Cr10,000 × WTN a year and removes the commission (FT p.52).

---

## 11. Port and ship operations

FT p.53-75. Option `portOps`: off | on. These rules make time in port cost something. Mongoose Core keeps berthing, fuel, mail and maintenance; FT adds what Core leaves out.

### 11.1 Time is money (FT p.53-54)

A free trader spends about half its time in system: getting to the mainworld, unloading, finding cargo and getting back out to the jump point. A liner cuts this to about three days.

- The Trade view shows the ship's **days in port** (from `inPort`, §12.4), and **revenue per week** since the last jump. This makes the cost of waiting for a better market roll visible.
- FT's jump-point masking table (p.60) is **not** used: the app already computes jump shadows and transit times ([05](05-travel.md)).

### 11.2 Loading and discharge time (`FT_LOAD_RATE`, FT p.58)

Cargo moves at a rate set by how it's packed, not by the ship's size:

| Packing | Tons per hour | Typical cargo |
|---|---|---|
| Breakbulk | 30 | Anything in units under 1 ton, or not standardised: most speculative goods |
| Ride on / ride off | 120 | Vehicles, livestock that walks, passengers |
| Container | 180 | Units of 1 ton or more, standardised: most freight lots |
| Dry bulk | 360 | Ore, grain, by conveyor or pipe |
| Liquid bulk | 540 | By pipeline |

- Extra stevedores and equipment raise the rate by a third at 50% more in handling fees (§11.3). Hazardous or special-handling cargo is a third slower.
- **Interpretation:** each Core trade good gets a default packing in `GOOD_PACKING` (for example: ores and grain dry bulk, liquor and petrochemicals liquid bulk, vehicles RO/RO, the rest breakbulk). Freight lots are containers.
- The hours are added to the ship's time in port, and so to the campaign date when the user confirms the deal.

### 11.3 Port fees (`FT_PORT_FEES`, FT p.66)

Charged in addition to Core berthing and fuel, which stay as they are:

- **Handling fees:** Cr20 a ton for breakbulk, Cr4 for containers, Cr1 for bulk by pipeline; minimum Cr500 a visit. None for RO/RO. A ship with its own freight-handling equipment pays none (a new ship flag `ownHandling`).
- **Lighterage** where the ship can't land and there's no highport. That's any ship with `streamlined: false` at a port with no highport. Cr10 a ton between surface and orbit. This is the first use of the `streamlined` field outside refuelling.
- **Customs duties:** FT says 1-6% of the value of imported goods (p.65-66). **Interpretation:** they count as part of SoG Friction (§4). So with `friction` on there's no separate duty; with `friction` off and `portOps` on, the sale of speculative cargo pays 1D% duty.
- **Shuttle tickets** to a highport-only port: Cr50 a person.

### 11.4 Terms of shipping (FT p.54-55)

FT's standard terms say who pays for handling and who bears the risk at each step: **EXW** (buyer collects from the seller), **FAS**, **FOB** (seller delivers through the ship's hatch), **CIF** (seller pays carriage and 0.1% insurance), **DES**, **DEQ** (seller delivers cleared on the quay), **DFD** (seller delivers to a named place).

- Each lot gets a `terms` field. The defaults follow FT: speculative goods are **bought FOB** and **sold DEQ**; freight is **CIF**.
- **Who pays the handling fees** of §11.3 follows the terms.
- **Bargaining:** offering terms one step more favourable to the other side gives DM+1 per step on the Broker check for that deal; insisting on less favourable terms gives DM−1 per step (FT's ±1 on reactions).

### 11.5 Damage to cargo (FT p.71)

When a lot is damaged, the terms of shipping say whose loss it is:

- **Routine transit:** the owner can claim against the ship only if the captain was negligent. The ship's log is the defence, so the app keeps a voyage log (the ledger and roll log already do most of this).
- **Particular average:** cargo damaged directly by an emergency is its owner's loss.
- **General average:** cargo lost to save the ship (jettisoned, or flooded to put out a fire) is shared by every owner with cargo aboard, in proportion to its value.

This settles who pays for SoG trouble results (§4.3) and ship damage (`crits`) that hit freight. The app offers the split as a calculation; the referee confirms.

### 11.6 Crew, shares and working passage (FT p.70-71)

- **Crew shares:** a crewmember can take shares in the ship's profits instead of part or all of their salary. A new crew field `share` (fraction). Profits on sales are split by shares when the sale is confirmed, before they reach `finance.funds`.
- **Working passage:** someone can work their passage in a vacant position for up to three jumps. After that they're owed standard pay, backdated.
- Mongoose Core salaries stay as they are.

### 11.7 Advertising and advance notice (FT p.74)

Announcing the ship's schedule ahead of time brings cargo and passengers to the dock.

- A posting at the next port of call costs Cr30 and gives **+1 per week** it's up before arrival. Each tenfold increase in spending adds 1 more per week: Cr300 gives +2 a week, Cr3,000 gives +3.
- **Interpretation:** the bonus is a DM on the Core Broker, Carouse or Streetwise checks to find freight and passengers (Core p.240), capped at +4 (house; FT gives no cap). With `ftAdvanced`, it's also the advance-notice bonus for frontier worlds (§3.3), still capped at +2 there.
- Changing route after advertising loses the bonus. Doing it repeatedly gives the ship a bad name at that port: DM−1 on later checks there (house).
- Postings are stored on the ship (`ships[].adverts`: `{ hex, posted, spend }`).

### 11.8 Left to the Core rules

FT also covers mail contracts, starport traffic control, inspections, the extrality line, container types, ship health and maintenance. Mongoose Core and the Companion already cover these, or they're flavour. They're not adopted, though the referee can read them for colour.

---

## 12. How it fits the app

### 12.1 Rule options

A new meta singleton `meta/trade` holds the switches. It sits beside `meta/companion` ([10](01-architecture.md#rule-options)), in the same settings sheet under "Trade rules".

| Option | Values | Default | Effect |
|---|---|---|---|
| `economy` | on, off | on | Shows WTN, GWP and traffic class (§1). Display only |
| `routes` | on, off | off | Computes BTN and routes, and adds the map layer (§2) |
| `routeJump` | 1-6 | 2 | Jump length for route paths (§2.1) |
| `routeRange` | 1-12 | 6 | Pair search radius in parsecs (§2.4) |
| `traffic` | `core`, `ftBasic`, `ftAdvanced` | `core` | Freight and passengers (§3) |
| `friction` | on, off | off | Friction DMs (§4.2) |
| `frictionBaseline` | 0-3 | 2 | Friction that equals Core (§4.2) |
| `frictionScale` | 1, 2 | 1 | Friction strength (§4.2) |
| `trouble` | on, off | off | Trouble checks (§4.3) |
| `sogMarket` | on, off | off | Best-deals table, supply cap, monthly prices (§5) |
| `ftSpec` | on, off | off | Far Trader speculative lots (§6) |
| `business` | on, off | off | HQs, factors, holdings, warehouses (§7) |
| `businessCost` | number | 10 | Holding cost multiplier (§7.1) |
| `currency` | `imperial`, `local` | `imperial` | Local credits (§8) |
| `localPrices` | on, off | off | Local cost of living by TL (§8.2) |
| `finance` | on, off | off | Bank loans, loan sharks, business organisation (§10) |
| `stocks` | on, off | off | Corporations and the stock market; needs `finance` (§10.4) |
| `portOps` | on, off | off | Loading time, port fees, terms of shipping, cargo liability, crew shares, advertising (§11) |
| `tradeTags` | on, off | off | Trade tags and schemes (§9) |

**Presets** on the sheet:

- **Core:** everything off except `economy`.
- **Living economy:** `routes`, `ftAdvanced`.
- **Merchant campaign:** Living economy plus `friction`, `trouble`, `sogMarket`, `tradeTags`, `portOps`.
- **Merchant princes:** all on except `localPrices`, with `currency: local` offered but not set.

### 12.2 Data

| Where | New fields | Rolled or derived |
|---|---|---|
| `systems[].trade` | `friction` (override), `troubleType` (override), `table` (10 good ids), `tags` ([key]), `slots` ({authority, antagonist, thing, place, complication, regulation}), `routes` (user edits: added or removed partner hexes) | Overrides and referee choices only; everything else is derived |
| `markets[]` | `month` (campaign month index), `series` ({ dest hex: { rate, vol, pRate, pVol, week } }), `rerolls` (count this month), `table` (the two best-deal rolls) | Rolled |
| `routes` (meta singleton `meta/routes`) | Cached route list, `[ { a, b, btn, pbtn, cls, path: [hex…] } ]`, plus a hash of the inputs | Derived. Rebuilt when any system's UWP, PBG, allegiance or bases change, or `routeJump` / `routeRange` change |
| `business` (new collection) | §7.4 | User data |
| `ships[].finance` | `balances` ({ currency: amount }) when `currency: local`; `inPort` ({ hex, since, delayWeeks, loadHours }); `loans` ([ { lender: 'bank' \| 'short' \| 'shark', principal, rate, months, paid } ]); `transfers` ([ { from, to, amount, fee, arrives } ]) | User data |
| `ships[]` | `ownHandling` (bool, §11.3); `adverts` ([ { hex, posted, spend } ], §11.7) | User data |
| `ships[].crew[]` | `share` (fraction of profits, §11.6) | User data |
| `business[]` | `org` (`sole` \| `partnership` \| `corporation`), `partners` ([charId]), and with `stocks`: `shares`, `price`, `exchange` (hex) | User data |
| `ships[].cargo.lots[]` | `type` (`core` / `ft`), `risk`, `affinity`, `origin` (origin price, for FT lots), `terms` (`EXW` … `DFD`, §11.4), `packing` (§11.2) | User data |

### 12.3 Seeding

All seeds follow [01-architecture.md](01-architecture.md#randomness):

| Seeded thing | Seed string |
|---|---|
| Route volume roll (§2.2) | `btn:<hexA>:<hexB>:<uwpA>:<uwpB>` (hexes sorted) |
| A world's trade table (§5.1) | `tradetable:<hex>:<uwp>` |
| Weekly price series step (§3.2) | `series:<hex>:<dest>:<week index>` |
| Suggested trade tags (§9) | `tags:<hex>:<uwp>` |
| Stock exchange level and monthly stock step (§10.4) | `stock:<exchange hex>:<month index>` and `stock:<company id>:<month index>` |

Trouble checks, price rolls, forecasts and lot finding are ordinary rolls. They go in the roll log.

### 12.4 Time

All of this needs a campaign calendar. `meta/travel` already holds the campaign date ([05](05-travel.md)).

- **Week index** = ⌊days since 001-0000 ÷ 7⌋. **Month index** = ⌊days ÷ 28⌋ (house: the Imperial calendar has no months, and SoG's month is read as four weeks).
- **Docking time:** a ship's `inPort.since` is set when it arrives (set location or jump). The Trade view shows the weeks in port.
- **Trouble delays** add to `inPort.delayWeeks`. The Ship screen can charge the pro-rata costs to the ledger with one button.
- The price series and month-fixed prices step only when the campaign date moves. If nobody advances the date, the market stays frozen, which is a fair result.

### 12.5 Modules

| File | Contents |
|---|---|
| `js/econ-rules.js` (new) | All new constants (`FT_*`, `FRICTION_*`, `TROUBLE_*`, `HQ_LEVELS`, `HOLDINGS`, `GOOD_TYPES`, `GOOD_PACKING`, `TRADE_TAGS`, `BANK_DMS`). Data only, like `rules.js` |
| `js/econ.js` (new) | Pure functions: `uwtn`, `wtn`, `portMod`, `gwp`, `pci`, `wtcm`, `btn`, `pbtn`, `volume`, `friction`, `troubleThreshold`, `sogType`, `jumpPath`, `buildRoutes`, `exchangeRate`, `transferTerms`, `loadHours`, `portFees`. No DOM, so they're easy to test |
| `js/trade.js` | Reads `meta/trade`. Routes the market, freight and passenger panels to Core or FT and SoG paths. The buy and sell dialogs gain Friction lines, the trouble roll and the "Friction waived" tick |
| `js/map.js` | Route layer toggle and drawing |
| `js/ui.js` or the system panel code | Economy card and trade profile card |
| `js/ship.js` | Business tab, balances, transfers, loans, crew shares, adverts, in-port costs |
| `test/econ.html` (new) | Invariants (below) |

### 12.6 Build order

Each step is usable on its own.

1. **Economy display** (§1). No rolls and no stored data, so there's no risk. Check the WTN numbers against FT's Spinward Marches table (test 2).
2. **Routes** (§2): BTN, jump paths, the map layer. This is the most visible payoff, and it exercises imported sectors.
3. **Friction and trouble** (§4): small changes to existing dialogs, with large effects on play.
4. **Advanced traffic** (§3) with the weekly series. This needs the week and month plumbing of §12.4.
5. **SoG market** (§5).
6. **Port operations** (§11). Small, self-contained additions to the buy, sell and freight dialogs.
7. **Business** (§7), **currency and transfers** (§8) and **loans** (§10.1-10.3).
8. **FT speculative lots** (§6) and **trade tags** (§9). These are flavour-heavy and benefit most from Ask Claude.
9. **Stock market** (§10.4), last and optional.

### 12.7 Testing invariants (for `test/econ.html` and [08-testing.md](08-testing.md))

1. With the **Core preset**, the Trade view gives identical figures to today for the same stored market.
2. **WTN against the book.** FT p.127-135 lists the population digit, TL, starport class and WTN of every world in the Spinward Marches. Import the sector from travellermap.com and compare every world's WTN with the table. They should all match, apart from worlds whose UWP has changed since the book (FT is set in 1120; travellermap defaults to 1105) and the few where FT's text (p.125-126) says the referee adjusted the port modifier.
   - Hand-checked for this spec: Zeycude (6, 9, III → 4.0), Reno (7, 9, III → 4.5), Chronor (9, 10, V → 5.5), Rasatt (4, 7, 0 → 0.0), Plaven (3, 5, I → 1.5) and Frond (3, 9, I → 2.5) all match §1.1-1.2.
   - The same table marks each world's trade classes, Ex included, so it also tests the Ex rule of §1.4.
   - Read the table from the page images, not the OCR text: the OCR misreads digits there.
3. **BTN** is symmetric. It never exceeds the smaller WTN + 5. It drops by 0.5 at each distance band edge.
4. **Routes:** no route crosses a gap longer than `routeJump`. Every route's path starts and ends on its two worlds.
5. **Friction** stays within 1-6, whatever the UWP. An override wins.
6. **Price series:** stepping 52 weeks in one go gives the same value as stepping one week at a time (same seeds).
7. **Supply cap:** never above the Core tonnage roll. Market Access multiplies the cap, not the roll.
8. **Trouble:** after the trouble roll, backing out of the deal is refused.
9. **Routes against the book.** The District 268 map (FT p.125) draws that subsector's routes. With `routeJump` 2, the built routes should be close to it. Differences need a reason, such as the merge and promote steps of §2.4, which aren't built.
10. **Exchange:** a TL 12 world with per-capita income Cr15,000 trades 1 : 1 with Imperial credits. `localPrices` at TL 10 gives a multiplier of exactly 1.
11. **Transfers:** a BTN 10.5 pair has no fee; BTN 9 has 1%; BTN 8 has neither kind of bank (§8.3).
12. **Loading:** 180 tons of containers take 1 hour, and 30 tons of breakbulk take 1 hour; hazardous cargo takes 1.5 times as long.

## Interpretations

All of these are accepted for now as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28). The ones marked house are adopted house rules: 14-15 are HR-2, and 16 and 24 are HR-3.

| # | Choice | § |
|---|---|---|
| 1 | FT TL bands extended above 13 | 1.1, 1.5 |
| 2 | Pop 0 means WTN 0 | 1.1 |
| 3 | Mongoose trade codes used instead of FT's physical definitions; Ex defined from the UWP | 1.4 |
| 4 | Per-capita class multipliers stack | 1.5 |
| 5 | Route distance = shortest jump-`routeJump` path through occupied hexes | 2.1 |
| 6 | Empty allegiance matches anything | 2.1 |
| 7 | Expected volume = geometric mean of the band | 2.2 |
| 8 | Capitals read from `Cp` / `Cs` in bases or remarks | 2.3 |
| 9 | Free-trader share 15% on Feeder and Minor routes | 2.4 |
| 10 | Route merge and promote steps skipped; user edits instead | 2.4 |
| 11 | Core rates and fares kept; FT rate tables used as ratios | 3.1, 3.2 |
| 12 | Price series stepped lazily with seeded rolls | 3.2 |
| 13 | Forecasts and lot finding use Broker or Streetwise instead of Merchant / Area Knowledge | 3.2, 6 |
| 14 | Friction formula derived from tariff, Law, Government and zone (house) | 4.1 |
| 15 | Friction enters the Core roll as a DM above a baseline of 2 | 4.2 |
| 16 | Trouble threshold and SoG world type from Mongoose codes (house) | 4.3 |
| 17 | SoG cargo types kept as tags only; Core DMs do the pricing | 5.1 |
| 18 | Supply cap = the smaller of the Core tonnage and population ÷ 5,000 | 5.3 |
| 19 | SoG month = 4 weeks | 12.4 |
| 20 | SoG credits = Mongoose credits × `businessCost` × the per-capita ratio | 7.1 |
| 21 | Money-changing fee 2D × 5%, bank conversion 1D% | 8.3 |
| 22 | Exchange rate scaled by §1.5 per-capita income; TL 13+ treated as TL 12 | 8.2 |
| 23 | Local cost of living normalised to TL 10 | 8.2 |
| 24 | Loan and loan-shark checks converted from GURPS 3D reactions to Mongoose checks with halved DMs and Effect bands (house) | 10.2, 10.3 |
| 25 | Control Rating read as Law level (loan sharks, brokers' commission) | 10.3, 10.4 |
| 26 | Default packing per Core good | 11.2 |
| 27 | Customs duties are inside Friction; 1D% duty only when Friction is off | 11.3 |
| 28 | Terms-of-shipping bargaining as ±1 per step on the Broker check | 11.4 |
| 29 | Advertising bonus as a DM on the Core find-cargo checks, capped at +4 | 11.7 |

## Sources read

- **Suns of Gold:** trade rules p.13-30 (Friction, trouble, trade tables, holdings), trade tags p.32-44, campaign notes p.56-58. Text from the index (`swnsog`).
- **Far Trader:** chapters 1-4 (p.5-78) and the District 268 / Spinward Marches data (p.125-135), as page images for tables and OCR text (`gfar`) for prose.
- **Not read, and not needed for this spec:** FT chapter 5 (merchant characters and certification, p.79-103) and chapter 6 (campaign styles and adventure seeds, p.104-124). They're worth a look for flavour when building §9's schemes. FT's appendices (ship modules and sample merchant ships, p.136-140) are GURPS ship designs.
