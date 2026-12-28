# 3. Sector map and trade

## The sector grid

- A sector is 32 columns × 40 rows of hexes, numbered `CCRR` from `0101` to `3240`.
- It is split into 16 subsectors A-P of 8 × 10 hexes, lettered across then down. Subsector index = ⌊(row−1)/10⌋ × 4 + ⌊(col−1)/8⌋.
- The view shows one subsector, or the whole sector at a smaller scale. Zoom runs from 0.6× to 3×.
- Sector and subsector names are stored in `meta/sector`.

**Hex layout.** Flat-topped hexes with circumradius R = 40 and height H = √3·R. Odd columns sit higher:

```
centre(c, r) = ( (c−1) × 1.5R + R ,  (r−1) × H + (c−1 is odd ? H : H/2) )
```

**Hex distance** converts to cube coordinates with q = c − 1, r' = (r − 1) − (q − (q & 1)) / 2, s = −q − r'. The distance is max(|Δq|, |Δr'|, |Δs|).

**Drawing each hex:**

- the hex number;
- a world disc: blue if Hydrographics 4+, tan otherwise; Size 0 is drawn as a cluster of belt dots;
- a gas giant dot if the PBG's third digit is above 0;
- an amber or red ring for travel zones;
- base letters, the name and the UWP.

**Jump shading.** If the current ship has a location, every hex within its jump rating is shaded, and the ship's hex is outlined.

## The system panel

Selecting a hex opens its panel. The panel shows:

- **Header:** the name (editable), the UWP, the zone, and trade code tags with full names on hover.
- **UWP table:** each digit with its Core description (Core p.249-261), the atmosphere gear needed, contraband by government, and law restrictions.
- **Summary:** PBG, stars and allegiance. If the system has WBH detail, a list of every world and moon with its key data.
- **Edit form:** UWP (changing it recomputes the trade codes), bases, zone, PBG, stars, allegiance, remarks. Also a delete button.
- **Notes.**
- **Buttons:**
  - **System map and travel:** see [05-travel.md](05-travel.md) and [06-system-map.md](06-system-map.md).
  - **Mainworld map:** see [07-world-map.md](07-world-map.md). Refused for a belt or station mainworld.
  - **Set as ship location**, **Trade from here** and **Detail with the WBH wizard**.
- **Nearby systems:** those within the ship's jump rating (at least 1), nearest first, up to 12.

An empty hex offers: create with the WBH wizard, quick-roll a Core mainworld, or add a blank system.

## Quick Core mainworld (Core p.248-261)

```
Size        = 2D−2
Atmosphere  = Size ≤ 1 ? 0 : clamp(2D−7+Size, 0, 15)
Temperature = 2D + atmosphere DM
              (Atm 0-1: 0; 2-3: −2; 4, 5, 14: −1; 6-7: 0; 8-9: +1; 10, 13, 15: +2; else +6)
Hydro DM    = −4 if Atm ≤ 1 or ≥ 10; unless Atm is 13 or 15: −6 if temperature ≥ 12, −2 if ≥ 10
Hydrographics = Size ≤ 1 ? 0 : clamp(2D−7+Atm+Hydro DM, 0, 10)
Population  = 2D−2
Government  = Pop ? clamp(2D−7+Pop, 0, 15) : 0
Law         = Pop ? max(0, 2D−7+Gov) : 0
Starport    = 2D + (Pop 10+: +2; 8-9: +1; 3-4: −1; ≤2: −2)
              → ≤2 X, 3-4 E, 5-6 D, 7-8 C, 9-10 B, 11+ A
Tech Level  = Pop ? max(0, 1D + TL DMs) : 0     (TL DMs: Core p.259, function tlDMs)
Bases       = for each base the starport allows (Core p.257, BASE_TARGETS; Highport skipped):
              2D (+2 Corsair if Law 0, −2 if Law ≥ 2) ≥ target, and only if Pop > 0
Gas giants  = 2D ≤ 9 ? D3 : 0;   Belts = 2D ≥ 8 ? 1 : 0
PBG         = (Pop ? 1-9 at random : 0), belts, gas giants
Stars       = one random main-sequence star: type from M M M K K G G F, subtype 0-9, class V
```

- **Trade codes** come from the UWP (Core p.260, function `tradeCodes`).
- **Fill empty hexes** puts a system in each empty hex of the view on 1D 4+ (Core p.247), each a quick mainworld.

## Sector import

The user pastes text from travellermap.com, or older SEC files. Three formats are recognised, tried in order:

1. **Tab-delimited.** The first line has headers. The importer reads `Hex`, `Name`, `UWP`, `Bases`, `Remarks`, `Zone`, `PBG`, `Allegiance` and `Stars`, and treats `-` as empty.
2. **Column (T5 Second Survey).** A header line followed by a line of dashes marks the column spans. Columns are matched by name prefix: hex, name, uwp, b(ases), remarks, z(one), pbg, a(llegiance), stellar/stars.
3. **Loose lines.** Any line with a UWP (`[A-HXY][0-9A-Z]{6}-[0-9A-Z]`) and a 4-digit hex:
   - the name is the text before the hex;
   - the PBG is the first 3-digit group after the UWP;
   - the zone is a single A or R before the PBG;
   - the stars are the trailing stellar data.

**Other rules:**

- Subsector names are read from `# Subsector X: Name` comment lines, and the sector name from `# Sector:` or `# Name:` lines, where present. A `?` is accepted in any UWP digit.
- The user previews the count, then imports.
- Existing hexes are kept unless "Replace" is ticked.
- Trade codes are read from the remarks, or computed from the UWP if there are none.

## Speculative trade (Core p.238-245)

**Setup:** ship, current world, comparison range (1-6 parsecs), negotiator, local broker, supplier's Broker skill (default 2), and whether to show black-market goods.

- **Negotiator:** a character's Broker skill. With no one chosen, the DM is −3.
- **Local broker:** counts as Broker 2 with a further DM+2, and takes a 10% fee on the sale value.

**Goods.** The Core trade goods table (code: `GOODS`). Each good has:

- a D66 number, name and base price;
- a tons expression (`nD` or `nD×m`);
- availability (`All`, or a list of trade codes);
- purchase DMs and sale DMs by trade code;
- an illegal flag.

Amber and Red zones count as the trade codes "Amber" and "Red".

**DMs:**

```
best(table, codes) = the largest DM in the table among the world's codes, or 0
purchase DM = negotiation + best(buy, here) − best(sell, here) − supplier Broker
sale DM     = negotiation + best(sell, there) − best(buy, there) − supplier Broker
negotiation = Broker skill (+2 more with a local broker)
```

**Prices.** Price % comes from the Modified Price table (Core p.243; `PURCHASE_PCT` and `SALE_PCT` by roll −3 to 25+).

- **Unrolled markets** show the expected price over the 3D distribution: Σ P(3D = t) × pct(t + DM) × base price.
- **Expected sale value** also subtracts the broker's fee.

**Available goods:**

- all goods with availability `All`;
- goods matching a trade code of the world;
- plus one random D66 good per point of Population. Rerolls: 66 always, and 61-65 (illegal) unless black-market goods are shown.

**Rolling the market** fixes this world's results:

- **Tonnage** for each good = (its dice + DM) × multiplier, at least 0. DM: Population ≤3 gives −3; Population ≥9 gives +3.
- A good that was also a random extra, and is normally available, rolls its tonnage twice.
- **Price** for each good = purchase % from 3D + purchase DM.

**Profit per ton** is compared against every world in range. Goods sort by best profit or by table order.

**Buying:**

- The purchase can't exceed the tonnage on offer, the free hold space or the ship's funds.
- The broker's fee is added to the cost.
- A cargo lot is created at the per-ton price paid (fee included).
- The cost is logged in the ledger and the market's tonnage goes down.

**Selling:**

- Roll 3D + sale DM on the sale column. The user may also type a price.
- Profit = gross − fee − price paid × tons.
- There's a warning when selling on the world the cargo was bought on.

## Freight and passengers (Core p.239-241)

These are expected values for each destination in range.

**World DMs**, summed for both worlds:

- **Freight:** Population ≤1 gives −4, 6-7 gives +2, 8+ gives +4. TL ≤6 gives −1, 9+ gives +2. Amber −2, Red −6.
- **Passengers:** Population ≤1 gives −4, 6-7 gives +1, 8+ gives +3. Amber +1, Red −4.
- **Both:** Starport A +2, B +1, E −1, X −3.
- **Both:** −1 per parsec beyond the first.

**Tables.** The traffic tables turn a 2D + DM result into a number of dice (`trafficDice` and `freightDice`). The expected count is Σ P(2D = t) × dice(t + DM) × 3.5.

- **Freight tons** = 35 × E[major lots at DM−4] + 17.5 × E[minor lots at DM] + 3.5 × E[incidental at DM+2]. Major lots are 1D × 10 tons, minor 1D × 5, incidental 1D.
- **Passengers:** High at DM−4, Middle and Basic at DM, Low at DM+1.

**Rates and fares** by parsecs 1-6 come from Core p.239 (`PASSAGE`).

## Companion rules: system panel and trade

Traveller Companion optional rules on the System panel and in the Trade view (built 2026-12-28; code in `js/mapx.js`, `js/trade.js`, `js/hazards.js`, `js/companion.js`).

### 2. Starport detail

Companion p.125-133. System panel. Options `portDetail` and `portTrade`.

#### 2.1 What is rolled

A **Port detail** button on the system panel rolls once and stores the result in `systems[].port`. A "Reroll" button replaces it, and the user can edit every field. The port class is the UWP starport digit. Secondary worlds with WBH spaceport codes (F, G, H, Y) can be rolled too, from the WBH world list.

#### 2.2 Features and events (p.126-127, 130)

- **A feature** is present on 2D ≥ 8. Roll 2D on `PORT_FEATURES`.
- **An event** is taking place on 2D ≥ 6. Roll 2D on `PORT_EVENTS`.
- Classes E, X and Y can't roll Trade nexus (10) or Corporate-run (9). Reroll those (interpretation, from the book's advice on p.126).

`PORT_FEATURES` (p.127):

| 2D | Feature (key) |
|---|---|
| 2 | Built on ruins, or largely ruined (`ruins`) |
| 3 | Large alien quarter (`alienQuarter`) |
| 4 | Lacks a capability normal for its class (`lacks`) |
| 5 | No dedicated downport; the highport serves several competing spaceports (`noDownport`) |
| 6 | Specialist port (`specialist`): roll 1D for the type, see below |
| 7 | An installation is present (`installation`): see 2.3 |
| 8 | Independent freeport (`freeportIndependent`) |
| 9 | Run by a shipping line or political body, favouring its own clients (`corporate`) |
| 10 | Trade nexus (`nexus`) |
| 11 | The main port orbits another body in the system, not the mainworld (`offworld`) |
| 12 | Unusual construction (`unusual`) |

**Specialist type** (interpretation, 1D): 1 Industrial, 2 Launch facility, 3 Makeshift, 4 Military, 5 Passenger, 6 Private (p.128).

**Feature 9** gets the Corporate Freeport effects (interpretation, see 2.6).

`PORT_EVENTS` (p.130):

| 2D | Event (key) |
|---|---|
| 2 | Embargo or boycott by a major body; harassment, no violence (`embargo`) |
| 3 | Long neglect or recent damage; traffic far down (`neglect`) |
| 4 | Flooded with military or law personnel; tight security (`security`) |
| 5 | Run-down, many businesses closed (`rundown`) |
| 6 | Traffic slowdown (`slowdown`) |
| 7 | Boom: entrepreneurs and small ships converging (`boom`) |
| 8 | Traffic surge (`surge`) |
| 9 | Heavy investment; expanding (`investment`) |
| 10 | A new market opened to nearby worlds (`newMarket`) |
| 11 | Piracy and conflict in the region push up repair costs (`piracy`) |
| 12 | Major expansion or reconstruction under way (`rebuild`) |

#### 2.3 Installations (p.129-131)

The list (`PORT_INSTALLATIONS`) is: Army base, Defence base, Maintenance facility, Naval base, Naval depot, Research installation, Scout base, Shipyard, Way station.

- Existing base codes come first: N gives Naval base, S gives Scout base, M gives Army base, W gives Way station.
- Feature 7 adds one more, picked uniformly from the list by d9 (interpretation: the book has no table). If it picks one the system already has, roll again.
- Each installation shows a one-line paraphrase of its book description.

#### 2.4 Port Law Level (p.132)

```
port law = max(0, host Law − 2D + class DM)
class DM: A +7, B or F +5, C or G +3, D or H +1, E 0
```

- The panel shows "Starport law" next to the world's Law Level.
- The law restrictions line ([03](03-sector-map-trade.md#the-system-panel)) gets a second row for the port.
- Note from the book, shown as help text: the highport often follows interstellar norms and the downport follows local law.

#### 2.5 Security and defences (p.132-133)

**Enforcement** (`PORT_ENFORCEMENT`): roll 2D + class DM. Class DMs: A +6, B or F +3, C or G 0, D or H −3, E −6.

| Total | Enforcement |
|---|---|
| ≤0 | Lawless and violent |
| 1-2 | Lawless but cooperative |
| 3-4 | Minimal: sheriff and deputies, civilian arms |
| 5-6 | Small professional force, civilian arms |
| 7-8 | Average force, paramilitary kit and automatic weapons |
| 9-10 | Well equipped, with support weapons |
| 11-12 | Large paramilitary service, some heavy weapons |
| 13-14 | Military-style service with heavy weapons |
| ≥15 | Private army with armed vehicles |

**Defences** (`PORT_DEFENCE`): roll 2D + class DM + base DM.

- Class DMs: A +4, B or F +2, C or G 0, D or H −3, E −6.
- Base DM: +4 for a naval or army base, +8 for a naval depot. Use only the larger (interpretation).

| Total | Defences |
|---|---|
| ≤2 | None |
| 3-5 | Minimal: a few missiles or a laser turret |
| 6-8 | Light: civilian turrets |
| 9-11 | Standard: many civilian turrets and a few fighters |
| 12-15 | Heavy: a few small bays and a fighter flotilla |
| 16-19 | Very heavy: some armour, bays and system defence boats |
| ≥20 | Fortress |

#### 2.6 Trade effects (`portTrade`, p.129-130)

When `portTrade` is on and the current world has `port` detail, the Trade view applies these effects and lists each one under the market, with its source.

**Terms.** "Purchase roll" is the 3D roll on the purchase column, and "sale roll" the 3D on the sale column. "Goods tonnage" is each good's tonnage roll. Freight and passenger DMs are the world DMs of [03](03-sector-map-trade.md#freight-and-passengers-core-p239-241). "Common goods" are the goods with availability `All` (D66 11-16). "Trade goods" are the goods available through this world's trade codes.

| Source | Effect in the app |
|---|---|
| Corporate freeport (feature 9) | Fuel, life support and personal purchases cost 10 + (2D − 2)% more, rolled once and stored (interpretation, from "10-20%") |
| Independent freeport | Each good rolls its own D3 when the market is rolled: + D3 on that good's purchase roll and − D3 on its tonnage DM |
| Industrial | DM−4 on goods tonnage and passengers. Freight has no DM, but lot sizes ×5 (major 1D × 50, minor 1D × 25, incidental 1D × 5) |
| Launch facility | DM−3 on goods tonnage, freight and passengers; goods tonnage and passenger numbers halved |
| Makeshift | DM−1 on goods tonnage, freight and passengers; goods tonnage halved |
| Passenger | Passengers ×3; DM−3 on freight and goods tonnage |
| Military, Private | No figures; warning text (restricted access, fees) |
| Trade nexus | DM+2 on goods tonnage and passengers. Each available good rolls tonnage twice and then ×1D. DM−2 on the purchase roll for any lot over 100 tons |
| Event `neglect` | Common goods tonnage × 0.25; trade goods tonnage × 2; purchase roll +3 for common goods and −3 for trade goods |
| Event `rundown` | All goods tonnage halved |
| Event `slowdown` | Common goods tonnage halved; personal purchases 10% cheaper |
| Event `boom` | Passengers, freight and goods tonnage ×2 |
| Event `surge` | Personal purchases 20% worse; DM−2 on both purchase and sale rolls, so buying costs more and selling earns less (user's decision) |
| Event `investment` | All goods tonnage ×2 |
| Event `newMarket` | Freight to D3 random worlds within 2 parsecs ×3, paying (2D × 5)% above the normal rate. The worlds and the bonus are stored |
| Event `piracy` | Repairs, maintenance and refits cost (2D3 × 10)% more, stored. Ship maintenance in finances shows the raised figure |

Multipliers apply after DMs. Lot counts and sizes use the expected-value formulas already in the Freight panel.

---


### 3. Law, crime and weapons

Companion p.134-138; Core p.225 (Sentencing). Option `law`.

#### 3.1 Crime severity (`CRIMES`, p.134)

The crime DM is the world's Law Level plus a severity modifier:

| Severity | Example (paraphrase) | DM |
|---|---|---|
| Insignificant | Harmless technicality | Law − 10 |
| Trivial | Littering, minor traffic | Law − 8 |
| Very minor | Assault, petty theft | Law − 5 |
| Minor | Property damage, larger theft | Law − 3 |
| Moderate | False identity, armed robbery | Law − 2 |
| Serious | Manslaughter, major fraud | Law − 1 |
| Very serious | Murder, crippling a starport | Law + 0 |
| Appalling | Mass murder | Law + 2 |
| Horrific | Atrocity | Law + 5 |

Aggravating or mitigating circumstances move a crime one category (two at most). The dialog has −2 to +2 shift buttons. The same DM is offered on the Core Sentencing roll (p.225), if the app gets one later. A weapon used in the crime adds its category (3.4) as a DM on Sentencing (p.138).

#### 3.2 Government response (`GOV_RESPONSE`, p.135)

This is rolled when a Traveller leaves a world with charges outstanding: 2D + crime DM.

| Total | Response |
|---|---|
| ≤6 | None; the warrant stands if they return |
| 7-9 | Extradition request to worlds within 2D parsecs |
| 10-12 | Bounty |
| 13-15 | Large bounty and D3 agents |
| 16-18 | Huge bounty and D3 agents |
| ≥19 | Huge bounty and a task force of 2D agents |

- **Bounty** = Cr1,000 × max(1, 2D + crime DM) (interpretation of "Cr1000 × 2D + the severity DM"). A large bounty is ×5 and a huge one ×25.
- **Agents' contracts** run for a year: `until` = today + 365 days.

#### 3.3 Extradition treaties (p.135)

Between two worlds, unless the user sets the answer:

```
treaty if 2D + avg(Law₁, Law₂) − parsecs (+4 if same allegiance) ≥ 8
```

- "Same allegiance" stands in for "within a multiworld polity". It counts only when both systems have the same non-empty `allegiance` code.
- The result is rolled once per pair and stored in `meta/treaties` as `{ "0304-0506": true|false }`. The user can override it.
- An extradition request goes to every world within the rolled 2D parsecs. The request reaches a world, and makes the Traveller wanted there, only where a treaty exists.

#### 3.4 Wanted records

New character field: `wanted: [ { hex, world, crime, severity, dm, response, bounty, agents, start, until, note } ]`.

- The Crew view shows a **Wanted** box.
- The map marks hexes where a crew member is wanted with a small badge. The map panel lists the charges.
- **Set as ship location** warns when the destination is one of those hexes, or a treaty world reached by the request.

#### 3.5 Weapon categories (p.135-136)

New field on character weapons and ship weapons: `cat` (1-5).

- Character weapons are filled in from a keyword list (`WEAPON_CAT_HINTS`) and can be edited.
- Ship weapons are filled in from the Core ship weapon list: beam laser 2; pulse laser and missiles 3; torpedoes, fusion and plasma guns, particle accelerators 4; meson guns and ground-attack weapons 5.

| Cat | Name | Buying needs | Examples (paraphrase) |
|---|---|---|---|
| 1 | Unrestricted | Nothing, if legal locally or for export | Melee, bows, stunners, mesh |
| 2 | Civilian smallarms | Proof of safe use (Gun Combat 0+ certificate) | Pistols, revolvers, shotguns, semi-auto rifles, cloth, civil explosives, beam lasers |
| 3 | Paramilitary | Safe use and a suitable need | Assault rifles, SMGs, laser weapons, flak, pulse lasers, missiles |
| 4 | Military | Licence; rarely in shops | ACRs, gauss, grenades, GPMGs, combat armour, torpedoes, plasma and fusion turrets, particle weapons |
| 5 | Restricted military | Accredited buyers only | Plasma and fusion guns, heavy support weapons, combat vehicles, battle dress, meson guns |

The system panel shows "Category 2 is the polite limit; heavier draws attention", plus the world's Law Level restrictions as now.

Carrying Category 4-5 kit anywhere, legal or not, may mean showing paperwork when boarded. A **Customs** check button rolls Deception or Persuade against the referee's chosen difficulty and writes the result to the log.

#### 3.6 Arms dealers (`ARMS_DEALERS`, p.137)

Streetwise check (INT) − Law Level. The total gives the highest category on offer:

| Total | Clean | Hot |
|---|---|---|
| ≤0 | none | 1 |
| 1-4 | 1 | 2 |
| 5-8 | 2 | 3 |
| 9-12 | 3 | 4 |
| 13-16 | 4 | 5 |
| ≥17 | 5 | almost anything |

**Hot weapon story** (`HOT_WEAPONS`, 2D):

| 2D | Story |
|---|---|
| 2-3 | Defective or missing parts (not obvious) |
| 4-5 | Used in a serious crime |
| 6-7 | Worn but working |
| 8-9 | Stolen from a notable owner, who wants it back |
| 10-11 | Taken from the dead, whose friends want revenge |
| 12 | Fine, but the price is ×3 |

**Under-the-counter price** (p.138) = list price × (1 + 0.1 × (2D + Law Level)).

**Weapons carried as documented cargo** are legal to resell at a starport even where they are banned (p.138). The Trade view's illegal-goods note should say so.

---


### 11. UWP interpretation

Companion p.112-116, plus the starport rules of thumb on p.126. Option `uwpFlavour`, display only.

New lines on the system panel under the UWP table. They also go into the "Ask Claude" prompt for the world.

#### 11.1 The three Hs (`threeHs()`, interpretation of p.112-113)

These tests run in order. The first match wins.

1. **Hostile:** Atmosphere B or C; or Red zone (interpretation).
2. **Habitable:** Atmosphere 5, 6 or 8, and Hydrographics 3-9. The book says "5, 7 or 8", but 7 is the tainted standard atmosphere, so 6 is read as intended.
3. **Borderline:** Atmosphere 4, 7 or 9 (tainted), and Hydrographics 3-9.
4. **Hazard:** everything else.

Labels for Hazard and Borderline worlds (several may apply):

| Label | Test |
|---|---|
| Rockball | Atmosphere 0-3 |
| Exotic | Atmosphere A, or F |
| Tainted | Atmosphere 4, 7 or 9 |
| Desert | Hydrographics 0 and Atmosphere ≥ 2 |
| Water world | Hydrographics A |

With WBH data, a world is upgraded from Habitable to Borderline when its mean temperature falls in a hypothermia band of Average or worse, or in any heatstroke band (§10.5). This follows the book's note that a green world with harsh temperatures is a Hazard world.

#### 11.2 Notes shown

Each note is one or two sentences in `UWP_FLAVOUR`, paraphrased from the book:

- **Starport rule of thumb** (p.126), one line each for A, B, C, D, E and X: what a visitor can expect (shipbuilding and huge volume; skilled repairs and regular services; fuel and some maintenance; fuel and supplies; a safe place to land; no port).
- **Class description:** one line each for Habitable, Borderline, Hazard and Hostile, and for each label.
- **Settlement pattern:**
  - Habitable: major cities with fringe areas between them, where society and technology vary; outback homesteads may differ from the capital.
  - Hazard: people gather where living or life support is easiest. Water worlds use islands or seabed cities. Extremely dense or very thin atmospheres give highland or canyon "islands".
  - Hostile and Rockball: a few large settlements, usually near the starport. More, spread-out sites if it is a resource world with Population ≥ 5 (interpretation).
- **Economy:** Population ≥ 7: "a significant economy on the interstellar scale". Lower populations: "a local economy".
- **Technology distribution:**
  - TL ≥ 9 with Population ≤ 3: "high technology is probably imported or provided by an offworld benefactor".
  - Population ≥ 6 with Government 0 or 7: "technology may vary widely between regions".
  - Otherwise: "starport and capital TL; less outside the cities".
  - TL ≥ 10: "grav and orbital craft carry much of the traffic". TL 5-9: "rail, road and sea links between cities".
- **High law** (Law ≥ 8): "travel outside the cities may be restricted".

The notes read only UWP digits, trade codes, zone and WBH temperatures, so they need no stored data.

---


## Interpretations

### Companion rules

Numbered C1-C30 as in the original specification. All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28).

C5. **Port features** 9 and 10 are rerolled for classes E, X and Y. Feature 9 gets the Corporate Freeport effects (§2.2).
C6. **Specialist port type** by 1D; installation by d9 (§2.2, 2.3).
C7. **Port defence:** base DMs don't add together (§2.5).
C8. **Trade terms:** "checks to find cargo" read as goods tonnage DMs; "Common Goods" as availability-`All` goods; the corporate freeport markup as 10 + (2D − 2)% (§2.6).
C9. **Bounty** = Cr1,000 × max(1, 2D + crime DM) (§3.2).
C10. **Polity for extradition** = same non-empty allegiance code (§3.3).
C22. **Three Hs:** Habitable atmospheres read as 5, 6, 8; Red zone counts as Hostile; temperature downgrade (§11.1).
