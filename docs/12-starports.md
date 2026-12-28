# 12. Starports: port size, traffic, certification, arrest and Imperial relations (specification)

**Status: specification, not yet built.** Nothing in this document is in `app/js/` yet. When a part is built:

- move its section into the document for that screen ([02](02-crew-ship-dice.md) or [03](03-sector-map-trade.md));
- add its fields to the records in [01-architecture.md](01-architecture.md#records);
- move its interpretations into that document's "Interpretations" section;
- delete it here.

This adds five pieces of ***GURPS Traveller: Starports*** (`Other pdfs/GURPs/Traveller GURPS - Starports.pdf`, index code `gports`) that fit what the app already does or already plans:

| § | Feature | Screen | Starports | Builds on |
|---|---|---|---|---|
| [1](#1-port-size-and-trade-volume) | Port size number and yearly trade volume | System panel | p.58-60 | WTN and routes, [11](11-trade-economics.md) §1, §2.4 |
| [2](#2-port-traffic-highport-downport-and-ships-served) | Weekly traffic split between highport, downport and local spaceports, and the shipping they serve | System panel | p.60-63 | §1 |
| [3](#3-ship-certification) | Spaceworthiness certificate: cost, expiry, inspections | Ship | p.29 | Campaign date, [05](05-travel.md#inputs) |
| [4](#4-arrest-and-detention) | Pre-trial detention, bail and settling charges | Crew | p.47 | Law, [10](10-companion-rules.md) §3 |
| [5](#5-relations-with-the-imperium) | How the world treats the Imperial starport | System panel | p.40-42 | Allegiance |

Starports uses the GURPS rules engine, not Mongoose 2e (CLAUDE.md, "Other systems"). As in [11](11-trade-economics.md), this specification keeps the Mongoose engine for every roll and takes structure and numbers from the book. With every option at its default, the app behaves exactly as it does now.

## Conventions

- **Page references** are printed pages. In this book, printed page = PDF page − 1.
- **Starport classes.** Starports uses the GURPS classes V-0. Read them as A = V, B = IV, C = III, D = II, E = I, X = 0, as in [11](11-trade-economics.md#conventions).
- **Control Rating.** GURPS Control Rating is read as the Mongoose Law Level, as in [11](11-trade-economics.md) §10.3.
- **Tables** get a named constant, given in brackets after the heading. Numbers are given where the code needs them. Descriptions are paraphrased, not quoted.
- **Interpretation** marks a choice the book leaves open or that converts between systems. **House** marks a value made up for this specification. Both are listed again under [Interpretations](#interpretations). An interpretation's roll-log or tooltip line must say "interpretation".

## Rule options

The switches go in `meta/trade` ([11](11-trade-economics.md#121-rule-options)), in a "Starports" group on the same settings sheet.

| Option | Default | Effect |
|---|---|---|
| `portSize` | on | Port size and trade volume card (§1, §2). Display only. Needs `economy` |
| `certification` | off | Certificate block on the ship sheet, the Recertify button and arrival warnings (§3) |
| `detention` | off | The Arrest tool (§4). Needs the Companion `law` option |
| `imperialRelation` | on | The relation field and its summary (§5). Display only |

---

## 1. Port size and trade volume

Starports p.58-60. System panel.

### 1.1 Port size

Starports derives port size from the Far Trader World Trade Number. The app computes the WTN in [11](11-trade-economics.md) §1.2 (UWTN = TL modifier + Population ÷ 2, plus the port modifier). Starports p.58 repeats the same two steps.

```
system size = ⌈ WTN + distance modifier + allegiance modifier ⌉
port size   = max(system size, route minimum)
```

- **Distance modifier:** +1.5 if the nearest other system is 1 parsec away, +1 if it is 2 parsecs away, otherwise 0. "Nearest system" is the nearest hex with a system record that has a UWP, using the app's hex distance ([03](03-sector-map-trade.md#the-sector-grid)).
- **Allegiance modifier:** −0.5 for a world that isn't Imperial or an Imperial client state. The §5 relation decides this when it is set: Imperial and Friendly count as Imperial, the others don't. With no relation set, allegiance codes starting `Im` or `CsIm` count as Imperial (TravellerMap codes). An **empty** allegiance also counts as Imperial (interpretation: most campaigns using the app are set in the Imperium).
- **Rounding:** fractions round up (p.58).
- **Route minimum** (`PORT_ROUTE_MIN`, p.59). Traffic passing through on a trade route sets a floor:

  | Route through the hex | Minimum |
  |---|---|
  | Xboat route, or a Main route | 6 |
  | Feeder route | 5 |
  | Minor route, or a jump-1 main | 4 |
  | None | none |

  - **Main, Feeder and Minor** come from the computed routes of [11](11-trade-economics.md) §2.4, when `routes` is on.
  - **Xboat route** is a new tick box on the system edit form (`xboat`). The app has no Xboat data: sector imports don't carry routes.
  - **Jump-1 main** (GT p.48: a chain of systems each one parsec from the next) is computed (interpretation): the hex belongs to a group of 3 or more systems linked by 1-parsec steps. Two systems alone aren't a chain.
- A size below 0 shows as 0.

**Shown** after the starport code in the system panel, as `A-6` (Starports writes it `P/V-6`). A tooltip lists each step: UWTN, port modifier, WTN, distance, allegiance, rounding and route minimum.

**Book example** (p.58-59), used as a test: Mertactor, Class IV (B), TL 9, population 60 million (digit 7), Imperial, nearest neighbour 1 parsec, on an Xboat route. UWTN 1 + 3.5 = 4.5; port modifier 0; WTN 4.5; + 1.5 = 6; route minimum 6; port size 6.

### 1.2 Trade volume (`PORT_VOLUME`, p.59)

Each port size gives a band of yearly traffic, imports and exports together. Each step up multiplies the band by ten.

| Port size | Freight (tons/year) | Passengers/year | Revenue/year |
|---|---|---|---|
| 0 | under 10 | under 1 | under Cr2,500 |
| 1 | 10-100 | 1-5 | Cr2,500-25,000 |
| 2 | 100-1,000 | 5-50 | Cr25,000-250,000 |
| 3 | 1,000-10,000 | 50-500 | MCr0.25-2.5 |
| 4 | 10,000-100,000 | 500-5,000 | MCr2.5-25 |
| 5 | 100,000-1M | 5,000-50,000 | MCr25-250 |
| 6 | 1M-10M | 50,000-500,000 | MCr250-2,500 |
| 7 | 10M-100M | 500,000-5M | MCr2,500-25,000 |
| 8 | 100M-1,000M | 5M-50M | MCr25,000-250,000 |
| 9 | 1,000M-10,000M | 50M-500M | MCr250,000-2,500,000 |

- **Above 9** the bands continue at ×10 per step (interpretation).
- **System and transient traffic.** Starports splits a port's traffic into **system** traffic (starting or ending in the system) and **transient** traffic (passing through). Its example lets the referee pick figures within the bands (p.60). The app does this (interpretation):
  - system traffic comes from the band of the **system size**;
  - transient traffic comes from the band of the **route minimum** (none off-route);
  - the figure used is the band's geometric middle: lower bound × √10 (house). Size 6 freight, for example, is about 3.2 million tons a year.
- **Override.** The referee can type the four yearly figures (system freight, transient freight, system passengers, transient passengers) into `portTraffic`. A typed figure replaces the computed one, and the card shows "set by hand".
- **Far Trader.** Starports p.60 offers a more exact method from the BTNs of each trading partner. With `routes` on, the card can show the largest freight and passenger BTN + 0.5 as an alternative port size (p.60's shortcut), for comparison only.

---

## 2. Port traffic: highport, downport and ships served

Starports p.60-63. System panel, in the same card as §1. Display only.

### 2.1 Which subports exist (p.60-61)

- **Highport** (interpretation of "almost all Class IV and V", "most Class III at TL8+"): Class A and B ports have one. Class C has one at TL 8 or more. Class D, E and X don't. The referee can override with `portTraffic.highport` (true or false).
- **Downport:** every port has at least one.
- **Local spaceports:** Starports puts their number at 0.5 to 2 times the GURPS class number (so 1-6 for Class III). The card shows that range. The count used is the class number (A 5, B 4, C 3, D 2, E 1, X 0) unless the referee types one into `portTraffic.locals` (house default).

### 2.2 Weekly figures

Weekly = yearly ÷ 50 (p.61).

**Freight** (`PORT_FREIGHT_SPLIT`, p.61-62). System freight is 50% bulk, 30% breakbulk, 10% container and 10% roll-on/roll-off.

| | Highport | SPA downport | Local spaceports |
|---|---|---|---|
| Transient freight | all | — | — |
| System freight handled | 60% (bulk and container) | the rest of the 40% | 13% on average |
| System freight, lighter transfer | — | the highport's 60% again, moved by lighter | — |

- **Downport load** = all system freight: its own 40% plus the highport's 60% coming down by lighter (p.62: transfer traffic counts at both ends).
- **Local spaceports' share** comes out of the downport's 40%. It defaults to 13% of system freight (house, the book's average) when there are any spaceports, and 0 when there are none. The referee can set it from 0% to 40% (`portTraffic.localShare`). The book says it varies from none to 70% at a world with many spaceports. The app caps it at 40% (interpretation), so the highport's share never changes.
- **No highport:** everything is handled at the downport, and the card notes that unstreamlined ships are served by shuttles, lighters and tankers.

**Passengers** (p.62-63):

- **Highport:** all transient passengers, plus 90% of system passengers who change to bigger ships there.
- **Downport:** all system passengers, plus 20% of the transient figure (10% stop over to see the sights, counted both ways).
- Local spaceports handle no passengers.

### 2.3 Shipping served (`PORT_SHIPS`, p.63)

```
ship tons per week = 1.5 × freight tons per week + 5 × passengers per week
```

Transfer traffic isn't counted. The split:

| Subport | Ships carrying |
|---|---|
| Highport | all transient freight and passengers, 60% of system freight, 90% of system passengers |
| SPA downport | 27% of system freight, 10% of system passengers |
| Local spaceports | 13% of system freight, shared between them |

With a different local share (§2.2), the downport takes 40% minus that share. With no highport, the downport takes the highport's share too.

**Shown:** weekly freight, passengers and ship tonnage for each subport, and a rough count of ships: tonnage ÷ 400 tons (house: a typical merchant ship), labelled "about N ships a week". This is meant for scene-setting: how busy the port is when the Travellers arrive.

**Book example** (p.61-63), used as a test: weekly figures of 60,000 tons each of transient and system freight, 1,000 transient and 8,000 system passengers, four local spaceports sharing 13%. Highport ship tonnage 185,000; downport 28,300; each local spaceport 2,925. Total 225,000 (180,000 for cargo and 45,000 for passengers). Highport passengers 8,200; downport passengers 8,200.

---

## 3. Ship certification

Starports p.29. Ship view. Option `certification`.

- **The certificate** proves the ship is spaceworthy. It is valid for **5 years**.
- **Getting one:** a Recertify button.
  - It costs **Cr1 per ton** of the ship, plus the tonnage of any small craft carried. A new ship field, `carriedTons`, defaults to 0.
  - It takes **one day**. A tick box, "Done during annual maintenance", records it without advancing the clock. Otherwise the clock moves forward 1 day ([10](10-companion-rules.md) §0.2), with the usual "Advance the clock" tick box.
  - It writes a ledger entry and sets `cert: { at, until }`, with `until` = `at` + 5 years.
- **Sheet:** a "Certificate" line shows the expiry date, amber in the last 3 months and red once expired. With no `cert`, it shows "No certificate on record".
- **Arrival warning.** When the ship's location is set to a Class A, B or C port (III or better) while the certificate has expired or is missing, the app warns that the port may berth the ship apart and inspect it at once, and may refuse departure until it passes.
- **Spot inspections.** Inspectors can check any Imperial-registered ship at any time, though they rarely do unless something draws their attention. The book gives no odds, so the app doesn't roll for them. A "Spot inspection" button runs a compliance list for the referee:
  - the certificate is valid;
  - maintenance isn't overdue (`maintMonths` 0);
  - there are no unrepaired critical hits (`crits` empty);
  - the jump drive state is `ok` (Companion §1.5, when on);
  - the transponder isn't tampered (Companion §4, when on).

  A pass costs nothing but time. A failure cancels the certificate (`cert.until` set to now). The fine is left to the referee; the book gives none.

---

## 4. Arrest and detention

Starports p.47. Crew view. Option `detention`. It needs the Companion `law` option ([10](10-companion-rules.md) §3), because it uses that section's crime severities and wanted records.

### 4.1 Before arrest

A Traveller in trouble short of arrest (a botched Streetwise deal, slow to leave a brawl) can usually talk their way out and pay. The Arrest tool offers a Persuade or Deception check (Average 8+, interpretation of the GURPS reaction or Fast-Talk roll). On a success the matter ends, and the referee enters the payment, which is logged.

### 4.2 Detention (`DETENTION`, p.47)

Pre-trial detention, in days:

```
days = (Law Level + 1) × severity multiplier
```

| Starports band | Companion severities (§3.1) | Multiplier | Settled by |
|---|---|---|---|
| Minor | Insignificant, Trivial, Very minor, Minor | ×1 | Plea, fine or promise to leave |
| Average | Moderate | ×3 | Plea, fine or promise to leave |
| Serious | Serious and worse | ×10 | Trial: Core Sentencing (p.225) |

The mapping of Companion severities to the three bands is an interpretation. Starports says serious crimes give "10 or more" times the minor time; the app uses ×10 and the referee can edit it.

### 4.3 Bail and an advocate

Posting bail and hiring an advocate cuts one day of detention per point of Effect on the advocate's check (p.47). The app makes it an Advocate (EDU) check, Average 8+ (interpretation of the GURPS Law roll). The advocate can be a crew member or a hired NPC with a skill level typed in. The book leaves fees and bail to the referee, so they are typed in and logged. Detention can't go below 0 days.

### 4.4 Results

- The Traveller gets a condition ([10](10-companion-rules.md) §0.1) named "Detained", with no DM, `until` = now + the days. A tick box can advance the campaign clock by those days.
- **Minor and average charges** end with the settlement the referee picks: plea, fine, or a promise not to return. "Promise not to return" adds a wanted record (§3.4) with the response "banned from the world".
- **Serious charges** go to trial. The Traveller's local record is reported to Imperial authorities even if they escape a sentence or skip bail (p.47). The wanted record gets `reported: true`, and the Companion extradition check (§3.3) treats the record as known on every Imperial world.

---

## 5. Relations with the Imperium

Starports p.40-42. System panel. Option `imperialRelation`. Display only, apart from the §1.1 allegiance modifier.

A new system field `relation` records how the world's government treats the Imperial starport:

| Value | Summary (paraphrase) |
|---|---|
| `imperial` | Loyal member. Locals don't interfere with the port and help when asked; the port helps local authorities in return |
| `friendly` | Client state or independent ally. Cooperates for mutual benefit but argues about money; asks to be paid for emergency help |
| `neutral` | Tolerates the port for its trade. No help and no interference past the extraterritorial (XT) line; help comes only when forced |
| `opposed` | Wants the Imperium gone but stops short of war. No cooperation; insults, vandalism and sabotage are possible |
| `war` | Open hostility. A marine garrison and economic sanctions; the port may face a siege of two weeks or more before help arrives |

- **Default** (interpretation): empty, shown as "not set". The panel suggests a value from the allegiance code: `Im…` → Imperial, `CsIm` → Friendly, any other non-empty code → Neutral. The referee confirms it.
- **The XT line.** The panel adds a line: inside the starport's extraterritorial line, Imperial law applies instead of the world's (p.42). This fits the Companion's separate port Law Level (§2.4).
- **Effects elsewhere:** the §1.1 allegiance modifier, and the Ask Claude world prompt. Nothing else changes.

---

## Stored data

All new fields are optional, so old saved data loads unchanged.

| Field | Record | Type | § |
|---|---|---|---|
| `meta/trade.portSize`, `.certification`, `.detention`, `.imperialRelation` | meta | boolean | options |
| `xboat` | system | boolean | 1.1 |
| `portTraffic` | system | `{ sysFreight, transFreight, sysPax, transPax, highport, locals, localShare }` (yearly figures; each optional) | 1.2, 2 |
| `relation` | system | `'imperial' \| 'friendly' \| 'neutral' \| 'opposed' \| 'war'` | 5 |
| `cert` | ship | `{ at, until }` (campaign stamps) | 3 |
| `carriedTons` | ship | number | 3 |
| `wanted[].reported` | character | boolean | 4.4 |

## Tests to add

On `test/econ.html` ([11](11-trade-economics.md) §12.7), or a new `test/ports.html`:

1. **Mertactor** (§1.1): Class B, TL 9, Population 7, Imperial, neighbour at 1 parsec, Xboat route → WTN 4.5, system size 6, port size 6. The same world off-route with its nearest neighbour 3 parsecs away → port size 5 (4.5 rounded up).
2. **Allegiance:** the same world with allegiance `ZhCo` loses 0.5 before rounding (4.5 + 1.5 − 0.5 = 5.5 → 6). With relation `friendly` and allegiance `ZhCo`, there's no penalty.
3. **Route minimum** never lowers a port size. A world of size 2 on a Feeder route shows 5.
4. **Jump-1 main:** two systems 1 parsec apart with no others near don't make a main. Three in a chain do, for all three.
5. **Volume bands:** every size 0-12 gives a band, and each band's lower bound is ten times the one below.
6. **Traffic split** (§2.3): the book's weekly figures give highport 185,000, downport 28,300, each local 2,925, and passengers 8,200 and 8,200.
7. **No highport:** a Class D port puts all freight, passengers and ships at the downport and local spaceports.
8. **Certification:** a 200-ton ship carrying a 20-ton launch pays Cr220. A certificate made on 1105-001 expires on 1110-001. A Spot inspection with `maintMonths` 1 fails and cancels the certificate.
9. **Detention:** Law 5, Minor crime → 6 days; Moderate → 18; Serious → 60. An advocate's Effect of 4 on 6 days → 2 days; on 3 days → 0.
10. **Options off:** with every option at its default, the system panel, ship sheet and Trade figures are identical to today's.

## Interpretations

All of these are accepted for now as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28). The ones marked house (4, 6 and 7) are adopted as HR-4.

1. **Empty allegiance** counts as Imperial for the allegiance modifier; `Im…` and `CsIm` codes count as Imperial (§1.1).
2. **Jump-1 main** = a group of 3 or more systems linked by 1-parsec steps (§1.1).
3. **Bands above size 9** continue at ×10 per step (§1.2).
4. **System and transient traffic** come from the system size band and the route minimum band, at the band's geometric middle (house) (§1.2).
5. **Highports:** Class A and B always, Class C at TL 8+ (§2.1).
6. **Local spaceports** default to the class number in count (house) and 13% of system freight in share (house), capped at 40% (§2.1, §2.2).
7. **"About N ships"** uses 400 tons as a typical ship (house) (§2.3).
8. **Certification ports:** "Class III or larger" read as Mongoose Class A, B or C (§3).
9. **Talking out of trouble** is a Persuade or Deception check at Average 8+ (§4.1).
10. **Severity bands** mapped from the Companion's crime list, and serious crimes at ×10 (§4.2).
11. **The bail check** is Advocate (EDU) at Average 8+ (§4.3).
12. **Relation suggestion** from the allegiance code (§5).

## Open questions

1. **Xboat routes.** Settled: routes are imported or drawn as records, and the `xboat` flag is derived from them ([14-xboat-routes.md](14-xboat-routes.md) §4).
2. **Left out on purpose:** SPA organisation and departments (p.17-39), employee ranks and pay (p.48-49), character templates and GURPS skills (p.49-56), starport construction and costs (p.63-88), the starport campaign and adventure seeds (p.88-94), and the equipment and ship designs in the appendices (p.95-109). They are setting material or GURPS-only design rules. The exchange rate table (p.62) repeats Far Trader's, which [11](11-trade-economics.md) §8 already covers.
