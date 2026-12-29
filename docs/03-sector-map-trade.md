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
- **World tags:** the mainworld's two tags ([World tags](#world-tags)), with their lists, Fits line and controls.
- **Summary:** PBG, stars and allegiance, and whether the system is on an Xboat route. Then its route links and the news tool ([Xboat and other routes](#system-panel)). If the system has WBH detail, a list of every world and moon with its key data.
- **Edit form:** UWP (changing it recomputes the trade codes), bases, zone, PBG, stars, allegiance, remarks.
- **Notes.**
- **Buttons:**
  - **System map and travel:** see [05-travel.md](05-travel.md) and [06-system-map.md](06-system-map.md).
  - **Mainworld map:** see [07-world-map.md](07-world-map.md). Refused for a belt or station mainworld.
  - **Set as ship location**, **Trade from here** and **Detail with the WBH wizard**.
- **Nearby systems:** those within the ship's jump rating (at least 1), nearest first, up to 12.
- **Delete system** (at the foot of the panel; `deleteSystem` in `js/map.js`). After a confirmation that names what goes, it deletes the system record and the records keyed to its hex: its trade market, any WBH wizard draft for the hex, and a business there. It keeps Xboat routes (a route can end at an empty hex), ships located at the hex (their location shows "no system recorded") and log entries that name it. Trade routes rebuild from the remaining systems. Added 2026-12-29; before that the button sat in the edit form and deleted only the system record.

An empty hex offers: create with the WBH wizard, quick-roll a Core mainworld, or add a blank system.

## Xboat and other routes

**Built 2026-12-29** from spec 14 (now an index stub). Code: `js/xboat.js` (records, parsing, the derived flag, news delay, map layer), `js/xboat-gen.js` (generating a network) and `js/xboat-ui.js` (panel, news tool, legend, import tab, generator). This adds the Imperial express boat (Xboat) network: routes as records, generated from the sector's systems, imported from TravellerMap or drawn by hand, shown on the map, used by the starport rules, and used by a tool that says how old the news is.

**Background:** Xboats are 100-ton, jump-4 couriers with no manoeuvre drive; tenders recover, refuel and relaunch them in each system on the route (HG p.158, p.204). The Scout Service runs designated routes reaching nearly every important system (HG p.158). Way stations are base code **W** (Core p.260). The longest delay apart from the jump is the in-system transfer between the 100-diameter limit and the hub (HG p.66). Mail not urgent enough for the Xboats goes by ordinary ship as freight (Core p.241). A way station adds +1 to Importance (WBH p.186).

### Route records (`routes`)

One record per link (fields in [01](01-architecture.md#route-routes)). A link is undirected: the end with the lower absolute column, then row, comes first (for two hexes in the sector that is the lower hex number). The id is built from the type and both ends (`rt-xboat-1910-2109`), so a second import of the same link, either way round, replaces the first. Links of different types between the same two hexes are separate records.

- **Sector offsets** (`aOff`, `bOff`, TravellerMap convention): `[1, 0]` is the sector to trailing, `[0, 1]` the one to rimward. A hex's absolute position is its column + 32 × x and its row + 40 × y.
- **Length** = hex distance ([The sector grid](#the-sector-grid)) between the absolute positions.
- An Xboat link longer than 4 parsecs is allowed but is drawn red and flagged "longer than an Xboat can jump" (HG p.158).

### Import (Routes tab)

The **Import sector data** dialog has two tabs, **Systems** ([Sector import](#sector-import)) and **Routes**. The user pastes text and previews the count by type, with the skipped lines listed, then imports. The app fetches nothing itself. Three forms are read:

1. **TravellerMap sector metadata XML** (`https://travellermap.com/api/metadata?sector=<name>`). Each `<Route Start End …/>` is a link; `StartOffsetX`, `StartOffsetY`, `EndOffsetX`, `EndOffsetY` fill the offsets (either may be left out: 0). `Type` containing "trade" gives `trade`, "xboat" or "comm" gives `xboat`, anything else `other`. **No `Type`** gives `xboat` (X1), unless the route has a non-Imperial `Allegiance`, which gives `other` (X5). `Allegiance` is kept. The rest of the file (subsectors, borders, credits) is ignored.
2. **MSEC route lines:** `route [x y] HHHH [x y] HHHH [type]`; an optional pair of signed integers before a hex is that end's sector offset. A last word `trade` or `other` sets the type; anything else (MSEC colours) leaves `xboat`.
3. **Plain pairs:** any line with two 4-digit hexes, optionally followed by `xboat`, `trade` or `other` (default `xboat`).

Blank lines, `#` comments and other XML lines are ignored silently; a link from a hex to itself is skipped. **Replace** deletes every imported route first; routes added by hand or generated are kept.

Checked against TravellerMap's Spinward Marches metadata (1105, `test/data/spinward-marches-routes.xml`): 127 routes, none typed. 91 are the Imperial network through Regina (1910), all of 4 parsecs or less; 36 carry the allegiance `ZhCo`, `DaCf` or `SwCf` (the Zhodani, Darrian and Sword Worlds networks) and import as `other`.

### Generating a network

**Built 2026-12-29** (`js/xboat-gen.js`). **Generate Xboat routes** on the map toolbar builds a network from the systems, so a custom or rolled sector gets one without any import. The Core Rulebook's advice (p.247) is to connect key worlds with communication routes, using starports as the guide: the best routes are the shortest connections between Class A starports and naval bases. High Guard (p.158) limits each link to jump-4.

1. **Options** (kept in `meta/xboatGen`): way stations and capitals as extra key worlds, and shortcuts. All on by default.
2. **Key worlds** (X7): Imperial systems with a Class A starport or a naval base (`N` or `K`), plus, when ticked, a way station (`W`) or a capital (remarks `Cp`, `Cs` or `Cx`). "Imperial" is the starport rules' test (S1: `Im…`, `CsIm` or an empty allegiance, or the relation when set), so a sector with no allegiances counts as all Imperial.
3. **Stops:** any other Imperial system can be a stop. Red zones are stops only if they are key worlds (X7). Non-Imperial systems are left out.
4. **Paths** (X8): between two hexes the path has the fewest jumps of up to 4 pc, then the fewest parsecs, then the lower hex numbers (so the result is the same every time).
5. **The tree** (X6): the key worlds are joined by a minimum spanning tree over those path lengths, and each tree link becomes its path, stops included.
6. **Shortcuts** (X6): one at a time, biggest saving first, a single jump of up to 4 pc is added between two hexes already on the network when the network would otherwise take 4 or more jumps between them (`scSave` 3).
7. **Gaps:** key worlds that no chain of stops can join are not bridged. The banner names the separate networks and the worlds left unconnected.
8. **Preview:** the proposal is drawn as white dashed lines with a banner (links, key worlds joined, stops, shortcuts, separate networks, non-Imperial systems left out). **Keep** saves it as `source: 'generated'`, replacing links generated earlier. Imported and hand-made links are never changed and win when they match a generated link. **Discard** saves nothing.

**Checked against the Spinward Marches** (TravellerMap data, 1105): 77 Imperial key worlds give 89 links (8 shortcuts) over 82 hexes, against the official network's 91 links over 84 hexes, with 57 hexes in both. Fewer of the individual links match (29), because the official network often takes different stops between the same worlds. A rolled sector (631 quick Core worlds) gives 85 key worlds joined by 103 links in about 0.4 s.

### On the map

- Each link is a line between hex centres, drawn **above the hex fill and under the world symbols** (the map draws hex cells, then the trade-economics and Xboat route layers, then the symbols, which let clicks through to the cell). Xboat: solid blue; trade: dashed amber; other: dotted grey. An Xboat link over 4 pc is red.
- A link is drawn when either end is in the subsector on screen.
- **Links leaving the sector:** a line 1.5 hex radii long from the inside hex towards the far one, ending in an arrow; hovering it gives the type, the far hex, its sector offset and the length.
- **Legend** below the map, once any route exists: one tick box per type present, with its count. The choice is kept in `meta/routesView`.
- **Jump shading** is unchanged.

### System panel

- The PBG line says "· Xboat route" when the derived flag is on (adding "(set by hand)" for **Always**), or "off the Xboat network (set by hand)" when **Never** overrides a route.
- A line per type: "Xboat route: links to 1810 (1 pc), 1912 (2 pc), 2007 (3 pc)", with the far sector offset where there is one, "by hand" or "generated" for links not imported, and a ✕ button to remove each link (with a confirmation). Empty hexes list their links too.
- Bases including **W** get a tag "W: Xboat way station".
- **Add route to…:** the hex is outlined, the next hex tapped is the other end, then a picker offers Xboat, Trade or Other (with the length and the too-long warning). Hand-made links are `source: 'manual'`. Cancel leaves linking.

### The Xboat flag

The edit form's **On an Xboat route** is a choice (`xboat` on the system):

| Value | Meaning |
|---|---|
| From the routes (`auto`, default; stored as no field) | On a route if any `xboat` link ends at this hex (inside the sector) |
| Always (`yes`) | Always on a route |
| Never (`no`) | Never on a route |

An old saved `xboat: true` reads as `yes`; `false` or missing as `auto`. Nothing is rewritten on load. The starport route minimum ([1.1 Port size](#11-port-size)) uses the derived flag.

### How old is the news?

A tool on the system panel. **From hex** defaults to the selected hex, **At hex** to the ship's location (or the same hex). It shows the delay, a range, the path, and the date the news left (campaign clock minus the days). The path is highlighted on the map until another hex is selected.

1. **On the network:** nodes are the ends of `xboat` links (off-sector ends included), edges the links. The path has the fewest hops, ties going to fewer parsecs (X4).
2. **Hop time** 8 days, shown as 7-9 a hop (X2, house: about a week in jump plus a day for the transfer and the tender's turnaround, HG p.66).
3. **Off the network:** a source or destination with no `xboat` link reaches the nearest route hex by ordinary ship at **10 days a parsec** (X3, house). Where several route hexes are equally near, the one giving the shortest total is used.
4. **No connection** (the two ends reach different networks, or there are no Xboat routes): "No Xboat connection: news travels only by ship", at 10 days a parsec of hex distance.
5. Example output: "News from Regina (1910) at Rhylanor (2716) is about 56 days old (49-63 days): 7 Xboat hops, 1910 → 1912 → … → 2716." Paths over 8 hexes are shortened with "…".

Nothing is rolled: it's a reference figure for the referee.

### Effects on other features

- **Starports:** the port size route minimum uses the derived flag.
- **Trade economics:** the computed Far Trader routes are a separate layer, unchanged; imported `trade` routes can be shown with them for comparison. Jump-3 along Xboat routes (§2.4) is still not built.
- **World generation:** Importance already counts the **W** base; routes don't add or remove bases.
- **Sketch systems and seeded maps:** unaffected; routes are not part of any seed.

### Not built

- Message costs: Mongoose 2e gives no price for sending an Xboat message.
- Subsector names in the metadata XML aren't read by the Routes tab (the Systems tab reads them from tab-delimited data).

## World tags

**Status: built 2026-12-29** (ruling R-10 in campaign/HOUSE_RULES.md). Code: `js/worldtags-data.js` (the tag text, generated from [campaign/WORLD_TAGS.md](../../campaign/WORLD_TAGS.md) by `tools/build_worldtags.py`; edit the markdown and rerun it), `js/worldtags.js` (the fit rules, rolling and repair), `js/worldtags-ui.js` (system panel and wizard). Stored on the system record as `worldTags: [{ key, roll, rerolls, chosen? }]`, at most one per table; `key` is `A11`-`A66` or `B11`-`B66`. Tests: `test/worldtags.html` ([08](08-testing.md#test-pages)).

- **When they are rolled:** in the quick Core mainworld and Fill empty hexes (`quickWorld`), and in the WBH wizard at the end of the Mainworld society step, where they are shown and can be changed before saving. Reopening a saved system in the wizard keeps its tags, rerolling only any that the new society contradicts. Imported, hand-added and older systems get tags from the panel's **Roll a Table A/B tag** buttons.
- **How a tag is rolled:** d66 on the table; a result whose hard rules fail is rolled again (the roll log lists the rerolls and why). After 30 clashes, a random tag from those that fit. A Population 0 world gets no Table A tag, since every Table A tag describes a society.
- **Hard rules (a contradiction):** the numeric clauses of each Fits line. Government lists are always hard. So are Population, Law, Starport, TL, Atmosphere and Hydrographics ranges. With WBH detail, Hostile Biosphere and Exotic Life need native life (biomass 1+), and Twilight Band needs a lock to the star. Under house rule HR-20, Native Sophonts is a lost human colony from thousands of years ago, so it doesn't need WBH native sophonts; the panel shows that reading (and Psionic Divide's) as "In this campaign" (`WT.NOTES`).
- **Soft rules (usual fit):** trade codes and "often" or "strongest with" clauses. They show as "outside its usual fit" and never block a tag.
- **Panel controls:** Reroll (a different fitting tag), Choose another (the list holds only fitting tags), Remove. Editing the UWP rerolls any tag that now clashes and says so in a toast; a tag that clashes for another reason shows a warning.
- **Ask Claude:** the tags and their descriptions are added to the world context (`mapx.claudeContext`).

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
- **World tags:** two, rolled to fit the UWP ([World tags](#world-tags)).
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
- The dialog's **Routes** tab imports Xboat and trade routes: see [Xboat and other routes](#xboat-and-other-routes).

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


## Starports rules: system panel

From ***GURPS Traveller: Starports*** (index code `gports`) and the World Trade Number of *Far Trader* (trade economics §1.1-1.2, below). They are GURPS books: the app keeps the Mongoose engine for every roll and takes only structure and numbers. Built 2026-12-29 (`js/ports.js`, `js/econ.js`); the original specification was doc 12, now an index. Options are in the **Starports** group of the Campaign settings sheet ([01](01-architecture.md#starports-rule-options)). Interpretations are numbered S1-S15 under [Interpretations](#starports-rules).

**Conventions** (from the specification):

- **Page references** are printed pages. In this book, printed page = PDF page − 1.
- **Starport classes.** Starports uses the GURPS classes V-0. Read them as A = V, B = IV, C = III, D = II, E = I, X = 0, as in the trade economics conventions below.
- **Control Rating.** GURPS Control Rating is read as the Mongoose Law Level, as in the trade economics §10.3 below.
- **Tables** get a named constant, given in brackets after the heading. Numbers are given where the code needs them. Descriptions are paraphrased, not quoted.
- **Interpretation** marks a choice the book leaves open or that converts between systems. **House** marks a value made up for this specification. Both are listed again under [Interpretations](#interpretations). An interpretation's roll-log or tooltip line must say "interpretation".

### 1. Port size and trade volume

Starports p.58-60. System panel.

#### 1.1 Port size

*Built:* `wtn()` in `js/econ.js` holds Far Trader's tables (`FT_TL_MOD`, `FT_PORT_MOD`, read from the scan of FT p.11-12) for spec 11 to reuse; `portSize()` in `js/ports.js` does the rest. The `economy` option (default on) shows the WTN line in the port card; spec 11 will add GWP and traffic class to it.

Starports derives port size from the Far Trader World Trade Number. The app computes the WTN as in the trade economics §1.2 below (UWTN = TL modifier + Population ÷ 2, plus the port modifier). Starports p.58 repeats the same two steps.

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

  - **Main, Feeder and Minor** come from the computed routes of the trade economics §2.4, when `routes` is on (`routeKind` in `ports.js`, built 2026-12-29). With `routes` off, only the Xboat flag and the jump-1 main set a minimum.
  - **Xboat route** is derived from the route records unless set by hand (the `xboat` choice: from the routes, always, never; see [The Xboat flag](#the-xboat-flag)).
  - **Jump-1 main** (GT p.48: a chain of systems each one parsec from the next) is computed (interpretation): the hex belongs to a group of 3 or more systems linked by 1-parsec steps. Two systems alone aren't a chain.
- A size below 0 shows as 0.

**Shown** after the starport code in the system panel, as `A-6` (Starports writes it `P/V-6`). A tooltip lists each step: UWTN, port modifier, WTN, distance, allegiance, rounding and route minimum.

**Book example** (p.58-59), used as a test: Mertactor, Class IV (B), TL 9, population 60 million (digit 7), Imperial, nearest neighbour 1 parsec, on an Xboat route. UWTN 1 + 3.5 = 4.5; port modifier 0; WTN 4.5; + 1.5 = 6; route minimum 6; port size 6.

#### 1.2 Trade volume (`PORT_VOLUME`, p.59)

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
- **Far Trader.** *Built 2026-12-29:* with `routes` on, the port card shows this line. Starports p.60 offers a more exact method from the BTNs of each trading partner. With `routes` on, the card can show the largest freight and passenger BTN + 0.5 as an alternative port size (p.60's shortcut), for comparison only.

### 2. Port traffic: highport, downport and ships served

Starports p.60-63. System panel, in the same card as §1. Display only.

#### 2.1 Which subports exist (p.60-61)

- **Highport** (interpretation of "almost all Class IV and V", "most Class III at TL8+"): Class A and B ports have one. Class C has one at TL 8 or more. Class D, E and X don't. The referee can override with `portTraffic.highport` (true or false).
- **Downport:** every port has at least one.
- **Local spaceports:** Starports puts their number at 0.5 to 2 times the GURPS class number (so 1-6 for Class III). The card shows that range. The count used is the class number (A 5, B 4, C 3, D 2, E 1, X 0) unless the referee types one into `portTraffic.locals` (house default).

#### 2.2 Weekly figures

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

#### 2.3 Shipping served (`PORT_SHIPS`, p.63)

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

### 5. Relations with the Imperium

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

- *Built:* the relation menu and its summary sit under the PBG line; the Ask Claude world prompt gets the relation and the port size (`claudeContext` in `ports.js`).

## Trade economics: Far Trader and Suns of Gold

**Status: built 2026-12-29** (spec 11, now an index stub at [11-trade-economics.md](11-trade-economics.md)). Code: `js/econ-rules.js` (tables), `js/econ.js` (pure rules), `js/tradeopts.js` (options and presets), `js/routes.js` (route cache), `js/econ-ui.js` (system panel and map layer), `js/trade.js` (Trade view), `js/traffic.js` (freight and passenger traffic shared with the passenger booking), `js/biz.js` (Business card on the Ship screen). Options and stored fields: [01 Trade economics rule options](01-architecture.md#trade-economics-rule-options). Tests: `test/econ.html` ([08](08-testing.md#test-pages)). Interpretations E1-E36 are at the end of this document.

- ***GURPS Traveller: Far Trader*** (FT) supplies the **economy**. Each world gets a World Trade Number (WTN) and a Gross World Product. Each pair of worlds gets a Bilateral Trade Number (BTN), and from it a trade volume in credits and tons. Those figures give **trade routes** you can draw on the map, and **freight and passenger traffic**, with rates and volumes that drift week by week. Its later chapters add **banking and loans**, **exchange rates by TL**, and the costs of **port operations** (loading time, handling fees, terms of shipping, advertising).
- ***Stars Without Number: Suns of Gold*** (SoG) supplies the **friction of doing business**: a per-world Friction score (taxes, bribes, middlemen), a trouble check on every deal, a short "best deals this month" trade table, a monthly supply cap, and the long game of headquarters, factors and holdings.

Neither book uses the Mongoose 2e engine (CLAUDE.md, "Other systems"). This specification keeps the **Mongoose 2e engine** for every task roll and price roll. From the two books it takes **structure**: numbers derived from the UWP, and procedures for markets, time and risk. Every borrowed piece is a separate option. With every option at its default, the Trade view behaves exactly as it does now ([03](03-sector-map-trade.md#speculative-trade-core-p238-245)).

**Where it shows in the app:**

- **System panel:** an Economy block (WTN, per-capita income, GWP, traffic class, top trade partners with add and remove route buttons) and a Trade profile (Friction with a hand override, trouble threshold and table, the editable ten-goods trade table, trade tags with slots, schemes, Ask Claude hooks and rivals).
- **Sector map:** Main, Feeder and Minor route lines when `routes` is on.
- **Trade view:** Friction on both price rolls; the trouble check (once rolled, closing the dialog completes the deal); Suns of Gold best deals, rerolls and special orders with prices held for a month; Far Trader freight (basic daily rolls, or advanced weekly series with contracts, booking lead, express, the jump-3 premium and hidden forecasts); frontier traffic; speculative lots with an Ask Claude description; port operations (packing, terms, loading time, handling and lighterage fees, customs when Friction is off); trading through a factor into a warehouse when the ship is elsewhere.
- **Ship screen, Business card:** crew shares, own handling gear, advertising, general average; headquarters, factors, holdings, production and warehouses; loans (bank, short-term, sharks), paid with the monthly costs; money transfers with arrival dates; local currency balances and exchange; corporations and the monthly stock step. Arriving at a world starts the port-time count (`finance.inPort`), shown in the Trade view.

**Not built:** jump-3 along Xboat routes; the traffic tie-break between equal paths; the full Spinward Marches WTN comparison (test 2) beyond District 268 and the six hand-checked worlds. Route merge, promote and jump-3 were built afterwards on 2026-12-29 (§2.4).

### Conventions

- **Page references** are printed pages.
  - **FT** is `Other pdfs/GURPs/Traveller GURPS - Far Trader.pdf`. It's a scan; its OCR text is in the index as `gfar` (good for finding pages, unreliable for table numbers). Printed page = PDF page − 1. To read a table, render the original page to an image (PyMuPDF is installed: `fitz.open(...)[pdf_page − 1].get_pixmap(dpi=120)`).
  - **SoG** is `SWN/Stars Without Number - Suns of Gold.pdf`, index code `swnsog`. Printed page = PDF page − 4.
- **Tables** are named here with the constant that will hold them, not copied. A rebuild needs the books.
- **Interpretation** marks a choice the books leave open or that converts between systems. Each one is listed again under [Interpretations](#interpretations). When built, its roll-log line must say "interpretation" and it goes into `DECISIONS.md`.
- **House** marks a value made up for this specification. Each lives in a named constant so it can be tuned.
- **Starport classes.** FT uses the GURPS classes V-0. Read them as A = V, B = IV, C = III, D = II, E = I, X = 0.
- **Tech levels.** FT's TL bands use the Traveller TL scale (the UWP digit), not GURPS TLs.

### How the three systems divide the work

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

### 1. World economics

FT p.11-14. Everything in this section is derived from the UWP, PBG, allegiance and trade codes. Nothing is rolled or stored.

#### 1.1 Unmodified WTN (`FT_TL_MOD`, `FT_POP_MOD`)

```
UWTN = TL modifier + Population modifier
```

- **TL modifier** (FT p.11) has five bands, from TL 0-2 (−0.5) to TL 12-13 (+1.5).
- **Population modifier** = Population digit ÷ 2 (FT p.11 says so directly; the table steps 0.5 per factor of ten).
- **Interpretation:** FT stops at TL 13. TL 14-15 continue the pattern at +2.0, and TL 16+ at +2.5.
- **Interpretation:** a population of 0 gives a UWTN of 0 and a WTN of 0, whatever the TL.

#### 1.2 Port modifier and WTN (`FT_PORT_MOD`)

```
WTN = UWTN + Port modifier
```

The **port modifier** (FT p.12) is looked up by UWTN band (rows 7+ down to below 1) and starport class (columns V-0).

- A good starport on a small economy raises the WTN, up to +1.5.
- A poor starport on a large economy lowers it, down to −5.
- The book's example is a world of 1.6 billion at TL9 with only a Class II (D) port. The port modifier marks it as hostile to off-world trade.

#### 1.3 Tariffs (`FT_TARIFF`)

FT p.13 (sidebar) links the port modifier to a tariff range, from 0-10% at modifier 0 to 200%+ at −2 or worse.

This range is what feeds SoG Friction (§4.1). It's the main bridge between the two books.

#### 1.4 Trade classifications

FT p.13 defines Ag, As, Ba, De, Ex, Fl, Hi, Ic, In, Lo, Na, Ni, Po, Ri, Va, Wa with physical thresholds (atmospheres in atm, hydrographics in %).

- **Interpretation:** use the app's existing Mongoose trade codes (`tradeCodes`, Core p.260). FT's definitions are close enough for trade purposes.
- **FT's "Extreme" (Ex)** has no Mongoose code. Read it as any of:
  - Atmosphere 0, 1, A, B or C;
  - Size 0;
  - a world that already has the Fl code.

  If WBH detail exists, also count a surface temperature outside 220-330 K.

  This is a house rule, read from FT's description "domed habitats required". It's used only by WTCM (§2.1) and the per-capita table (§1.5).

#### 1.5 GWP and per-capita income (`FT_PCI`, `FT_PCI_CLASS`)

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

#### 1.6 Traffic class

FT p.13 labels each world by the routes through it: Main Route, Feeder Route, Backwater (Minor routes only) or Frontier (no routes). The label is computed from §2.4 and shown on the system panel.

---

### 2. Bilateral trade and routes

FT p.14-19. The figures are derived from two worlds and the distance between them. Nothing is rolled except the optional volume roll in §2.2.

#### 2.1 BTN (`FT_DIST_MOD`)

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

#### 2.2 Credits and tons (`FT_BTN_VOLUME`)

FT p.16 turns a BTN (0 to 12, in steps of 0.5) into a range for each of: credits per year, tons per year, tons per week and tons per day.

- **Expected value:** the geometric mean of the band's ends. The bands are decades, so the arithmetic mean would overstate them (interpretation).
- **Rolled value** (FT p.16):
  - for a band whose range starts with 1, roll 1D−1 (rerolling 1s) for the first digit and 2D−2 for the second;
  - for a band whose range starts with 5, roll 1D+4 for the first digit and 2D−2 for the second.

  Rolled values are seeded (§12.3), so a route keeps its volume.
- **Long distances:** FT p.16 lowers the BTN for long-haul tonnage (not credits), from −0.5 to −2.
- **Free traders' share.** FT marks the tons-per-day column as what's available to free traders. §2.4 decides how much of the total that is.

#### 2.3 Passenger BTN

FT p.17.

```
PBTN = BTN + 0.5 per Ri world + 0.5 per subsector capital + 1 per sector capital
```

FT p.17 turns the PBTN into passengers per year, week and day.

- **Capitals:** a subsector capital is a system whose bases or remarks contain `Cp`. A sector capital contains `Cs` (TravellerMap convention; interpretation).

#### 2.4 Trade routes (`FT_ROUTE`)

FT p.18-19.

| Route | BTN | Free-trader share of freight (FT p.24) |
|---|---|---|
| Main | 10+ | Almost none: liners and large freighters take it |
| Feeder | 9+ | 10-20% (house: 15%) |
| Minor | 8+ | 10-20% (house: 15%) |
| None | < 8 | All of it |

**Drawing them on the map** (FT p.18-19, read from the page images). Starting with the highest-WTN world and working down, draw all of its Main routes, then all Feeder routes the same way, then all Minor routes. Routes follow jump-2 paths. Then:

- **Jump-3:** a longer jump is allowed along Xboat routes, or where a route of at least Feeder size saves a jump by it.
- **Merge:** if three or more routes of one size pass between the same two worlds, replace them with one route of the next size up. FT's example is three Feeder routes between Collace and Mertactor becoming one Main route.
- **Promote:** a world with no routes whose trade through one neighbour adds up to a Minor route gets one.
- **Edit:** add a route the background calls for, or downgrade or remove one it doesn't. Where a route could take two paths, take the one with the most traffic already on it.

*Built 2026-12-29:*

- Every pair within `routeRange` parsecs (default 6, house) with BTN 8 or more is laid along its shortest jump-`routeJump` path. Drawing all routes of each class for every world is the same thing as FT's world-by-world order.
- **Jump-3** (`routeJump3`, on by default): a pair whose BTN is 9 or more uses the fewest-jumps path with jumps of up to 3 parsecs if that saves a jump, and its BTN is worked out at that path's length (interpretation E35). The Xboat case isn't built.
- **Merge** works segment by segment: between two neighbouring worlds on route paths, if three or more Minor (or Feeder) routes share it, the system panels at both ends suggest drawing it as one Feeder (or Main) route. The user accepts each one (stored as `trade.routes.merge` on one end), or accepts them all from any panel, and can undo it. A merged segment lifts both its worlds' traffic class. Merging doesn't reroute the routes that use it (interpretation E36).
- **Promote** is automatic. For each world on no route, the app adds up the trade (Cr a year, the middle of each BTN's band) to every partner, grouped by the first neighbour on the path. If the largest total reaches a BTN 8 route's worth, the world gets a Minor route to that neighbour, marked "promoted" in the panel, where it can be removed (interpretation E34).
- Where two paths tie, the app takes whichever it found first, not the one with more traffic (left out).
- Removing a route, or adding one below BTN 8, is done from the partner table (§12.2).

**Against the book** (FT p.125 District 268 map and the p.131 table; `test/econ.html` with `test/data/spinward-marches.tab` from travellermap.com, milieu 1105):

- All 32 District 268 WTNs, worked out from the table's population, TL and port class, match the book.
- The book's map has no legend, and it uses 1120 data. The comparison is by which worlds are linked:
  - **Collace-Mertactor**, the book's big link: its own BTN is 8.5, a Minor route (Cs and Im are different allegiances, −0.5). It runs through Judice, and the app suggests merging both segments, Collace-Judice and Judice-Mertactor, into Feeders.
  - **Avastan-Collace** (the Five Sisters trade) and **Dallia-Pagaton**: merges to Feeder are suggested, matching the book's lighter lines.
  - **Collace-Trexalon** is Main in the app but lighter in the book, because travellermap gives Trexalon TL 12, where the book has TL 10.
  - The book's Minor-looking dashed links (Asteltine, Talos-Judice, Tarsus-Pavabid) all appear. The app draws more Minor routes than the book shows; the book probably left out minor ones the referee judged insignificant.
  - The book's jump-3 lifeline from Trexalon to Kwai Ching is a story element, not a computed route.
- Whole sector: 910 routes, 158 using jump-3, 108 merges suggested (97 to Feeder, 11 to Main), no promotions. A build takes about 1.5 s and is cached in `meta/routes`.

**Map layer.** A new "Trade routes" toggle draws lines between hex centres: Main thick, Feeder medium, Minor thin. The system panel shows each world's WTN, traffic class and top five partners by BTN.

---

### 3. Freight and passengers from BTN

FT p.19-25 and p.30-36. Option `traffic`: `core` (today) | `ftBasic` | `ftAdvanced`.

#### 3.1 Basic (`ftBasic`, FT p.19)

- **Freight:** 2D × BTN tons is available to the destination today. Lots follow the Core lot sizes, so freight handling stays the same.
- **Passengers:** (1D−1) × BTN of each class.
  - **Interpretation:** to keep the result in the Core range, use the PBTN, and roll High, Middle and Basic/Low separately as FT says ("roll 1d for each category…").
- **Rates and fares:** keep the Core figures (`PASSAGE`, Core p.239).
  - FT's Cr600 and Cr650 per ton per parsec, and its GURPS ticket prices, would break the Mongoose ship economics (mortgages, fuel and crew costs are all Mongoose numbers).
  - **Interpretation:** FT figures are shown only as "FT reference" in the detail view.

#### 3.2 Advanced (`ftAdvanced`)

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

#### 3.3 Frontier worlds (FT p.37)

A world with no routes (§1.6) has no scheduled traffic on its links of BTN 6.5 or less. Links above 6.5 are handled normally.

- To find freight or passengers there, roll 1D under its WTN. Repeat until a roll fails; each freight success finds one lot, each passenger success 1D passengers.
- *Built 2026-12-29:* the finds are saved for the week and can be taken (freight) or booked (passengers); see E37-E39. The nearest routed world can make the same roll for freight and passengers bound for the frontier world.
- Each week of advance notice gives +1 to these rolls, up to +2.
- Their destination is always the nearest world with routes.

---

### 4. Friction and trouble

SoG p.13-14, p.19-23. Option `friction`: off | on.

#### 4.1 Friction score (`FRICTION_BASE`)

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

#### 4.2 How Friction enters a Mongoose roll

The Core price roll is 3D + DM on the Modified Price table, where a higher purchase roll is cheaper and a higher sale roll pays more. Friction always hurts:

```
purchase DM −= (Friction − frictionBaseline)
sale DM     −= (Friction − frictionBaseline)
```

- **`frictionBaseline`** defaults to 2 (house). The Core tables already balance a trader's profit with no taxes. With baseline 2, a Friction-2 world plays exactly like Core, and every point above it is about one 5% step on the Core table.
- SoG's own chart moves about 10% per point, so its Friction is about twice as strong. A "harsh" setting with a ×2 factor is offered as `frictionScale: 1 | 2`.
- **Adventure override:** SoG p.15 lets a deal's Friction drop to 0 when the travellers pull off a scheme. The buy and sell dialogs get a "Friction waived" tick, logged as a referee decision.

#### 4.3 Trouble check (`TROUBLE_THRESHOLD`, `TROUBLE_TABLES`)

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

### 5. The trade table and supply cap

SoG p.13-14, p.16-17. Option `sogMarket`: off | on.

#### 5.1 Ten goods per world

SoG gives each world a d10 table of the ten goods it exports.

- **Five characteristic goods:** the world's trade-code goods from the Core `GOODS` table (Core p.244).
- **Five common goods** fill it up to ten: the availability-`All` goods (D66 11-16), then random D66 rolls as Core does now.
- The table is seeded (§12.3), so it's stable for a world.
- The user can edit it per world (`systems[].trade.table`). SoG expects the referee to hand-tune these.

**Cargo types.** SoG gives goods "types" (Agricultural, Luxury, Medical…). Each Core good already has purchase and sale DMs by trade code, which does the same job as SoG's type modifiers.

- **Interpretation:** don't import SoG's types or price modifiers. Keep the Core DMs.
- SoG types are added to each good only as tags (constant `GOOD_TYPES`), for the trouble text and the Ask Claude prompts.
- SWN-specific types are left out: Postech, Pretech, Maltech, and spike drive parts.

#### 5.2 Finding the best deals

Instead of listing every available good at once (Core), **roll 1D10 twice** on the table. The two results are the best deals this month.

- **Reroll both:** +1 Friction on the next deal, cumulative (SoG p.14).
- **Special order** any good on the table, or any Core good the world's TL can make: +4 Friction (SoG p.14).
- The Core "show all goods" view stays available as a referee toggle. The SoG mode is a player-facing constraint.

#### 5.3 Monthly supply cap and fixed prices

- **Cap:** SoG p.14 allows 1 ton per month of any good per 5,000 inhabitants.
  - The cap is the smaller of the Core tonnage roll and population ÷ 5,000 (interpretation).
  - It only bites on small worlds: below Pop 5, or Pop 5 with a low multiplier.
  - Market Access holdings (§7) multiply it.
- **Price held for a month:** SoG p.18 fixes a price for one month. The rolled market (`markets/<hex>`) gets a `month` stamp from the campaign date. It can't be re-rolled until the month changes, unless the referee forces it.
  - This replaces today's "roll market whenever you like".
- **Sales are unlimited** (SoG p.14), as now.

---

### 6. Speculative lots (Far Trader)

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

### 7. Headquarters, factors and holdings

SoG p.24-30. Option `business`: off | on.

This turns a ship's crew into a trading house, as in SoG's "Merchant Princes" campaign (p.58).

#### 7.1 Headquarters (`HQ_LEVELS`)

A headquarters has a level from 1 (storefront, 3 holding points) to 10 (private city, 90 points). Costs are in SoG p.24.

- **Interpretation:** SoG's credits are read as Mongoose credits one for one. SoG's costs are low for the Third Imperium (a full office building for Cr100,000).
- A cost multiplier is added: `businessCost`, default ×10 (house), scaled by the world's per-capita income ÷ the TL 9 base (§1.5). So a Ri / Hi world costs more than a backwater.
- **Upgrade limits** (SoG p.24): free up to level 5. Corrupt worlds (Friction 4+) need an adventure from level 3, and trade hubs (Main route plus Friction ≤ 2) only from level 7.
- **One build or upgrade per world per month** (SoG p.24).

#### 7.2 Factors

- A factor is a character record (`chars`) marked `role: 'factor'`, or a named NPC with a Broker skill.
- **Remote trading** (SoG p.30): with a factor on a world, the user can buy and sell there without the ship present.
  - The factor's Broker skill is used instead of the ship's negotiator.
  - Trouble results can't be argued down, because the factor can't adventure.
  - Goods bought remotely are held in a **warehouse** on that world until a ship collects them.

#### 7.3 Holdings (`HOLDINGS`)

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

#### 7.4 Records

New collection `business`, one document per world where the user has a presence:

```
{ id: <hex>, hq: 0-10, factor: <char id> | { name, broker },
  holdings: [ { key, level: 'minor' | 'major', built: <campaign date> } ],
  warehouse: [ { good, tons, paid, at } ],
  balance: <local credits, §8>, notes }
```

The Ship screen gets a "Business" tab listing these, with total holding points used against capacity.

---

### 8. Local currency, exchange and moving money

SoG p.30; FT p.18-19 sidebar, p.46-48, p.73-74. Option `currency`: `imperial` (default) | `local`.

#### 8.1 Currencies

- **`imperial`:** one credit everywhere, as now. This fits the Third Imperium and any Mongoose setting.
- **`local`:** for frontier, non-aligned or Rift campaigns. Each allegiance (or, with the sub-option `perWorld`, each world) has its own currency. Ship funds become balances per currency (`finance.balances`).

#### 8.2 Exchange rates (`FT_EXCHANGE`, FT p.48)

FT's Exchange Rate Table gives, for each TL from 0 to 12, two columns: local credits per Imperial credit, and its inverse.

- TL 12 is 1 : 1. The rate climbs steeply below it, to a few local credits per Imperial credit at TL 9-10 and hundreds at TL 0-2.
- The table assumes a typical TL 12 person earns Cr15,000 a year. FT p.48 scales the first column by a world's local credits per person ÷ 15,000. **Interpretation:** use the per-capita income of §1.5 for this, so a rich world's currency is worth more than a poor one's at the same TL.
- **Interpretation:** TL 13+ is 1 : 1, as at TL 12. FT says the TL 12 "leading edge" sets Imperial prices.
- A currency shared by several worlds (`currency: local`, per allegiance) uses the TL and per-capita income of its capital, or of its most populous world if there is no capital.

**Local cost of living** (sub-option `localPrices`, off by default). FT p.48 says worlds that use Imperial credits should multiply the price of anything that can't be traded between systems (lodging, meals, local labour, local transport) by the second column. That's a strong effect: at TL 9 those costs drop to a fifth.

- **Interpretation:** normalise to TL 10, since Mongoose Core prices are already "average Imperial". The multiplier is column 2 at the world's TL ÷ column 2 at TL 10. So TL 9 is about ×0.65, TL 7 about ×0.25, and TL 12 about ×3.
- It applies to the Core cost-of-living figures the app shows: berthing stays as Core, but crew and passenger living costs ashore use the multiplier.

#### 8.3 Moving money between worlds (`FT_TRANSFER`, FT p.46-47)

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

### 9. Trade tags and adventure hooks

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

### 10. Loans and high finance

FT p.41-52. Option `finance`: off | on. The app already has the ship mortgage (`finance.mortgage`). This adds the other ways a trader raises money. It matters most with `business` on (§7), where a crew can grow into a company.

FT resolves loans with GURPS reaction rolls on 3D. Here they become Mongoose checks. Every DM table below is **house**, scaled down from FT's modifiers because 2D has a narrower spread than 3D. The constants hold them so they can be tuned.

#### 10.1 Business organisation (FT p.41-42)

The Business tab records how the venture is organised: **sole proprietorship**, **partnership** or **corporation**.

- Proprietors and partners are personally liable: if the business can't pay a debt, the referee may take a character's own credits and gear. Corporations limit losses to what was invested.
- Partners share profits equally (FT p.41), unless the record says otherwise. This feeds the crew-shares split of §11.6.
- FT's alien business forms (Aslan, Vargr, Droyne, K'kree, Hiver, Vilani, Zhodani; p.41-43 sidebars) are flavour for the Ask Claude prompts, not mechanics.

#### 10.2 Bank loans (`BANK_DMS`, FT p.43-45)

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

#### 10.3 Loan sharks (FT p.45-46)

- **Finding one:** Streetwise 8+, DM −(Law ÷ 3) (FT uses Control Rating; Mongoose Law level stands in). One attempt a day. Effect −6 or worse brings trouble with the law or with criminals.
- **Amount:** up to 200% of annual income or collateral, by Effect (house: −1 or less 10%, 0-1 25%, 2-3 50%, 4-5 100%, 6-7 150%, 8+ 200%).
- **Terms:** 20% or more, one year, monthly. Default means an Enemy contact (the shark's collectors), or an offer to work it off with illegal jobs (FT p.46). The second is a good adventure hook for §9's schemes.

#### 10.4 Corporations and the stock market (FT p.46-52)

Lowest priority, and optional even within `finance` (sub-option `stocks`). It suits a "Merchant princes" campaign.

- **Incorporation** and **public offering** (FT p.46-48). The offering is an opposed check: the company's best Broker against the market. The market's skill is the world's WTN + the Distance modifier for the company's range − the venture's risk. The result sets the share price and how fast the shares sell.
- **Market performance** (FT p.50-51): each stock exchange has a level (Boom, Growing, Stable, Declining, Bust), rolled yearly on 3D. Each stock's yearly change comes from a 3D chart in the column for that level. Step it monthly by dividing by 12, as FT suggests. The step is seeded like the price series of §3.2.
- **Dividends** (FT p.49-50): on average 1% a year at Negligible risk, doubling with each risk level (so 8% at High).
- **Brokers' commission** is a percentage equal to the world's Law level (FT uses Control Rating). A **trading licence** costs Cr10,000 × WTN a year and removes the commission (FT p.52).

---

### 11. Port and ship operations

FT p.53-75. Option `portOps`: off | on. These rules make time in port cost something. Mongoose Core keeps berthing, fuel, mail and maintenance; FT adds what Core leaves out.

#### 11.1 Time is money (FT p.53-54)

A free trader spends about half its time in system: getting to the mainworld, unloading, finding cargo and getting back out to the jump point. A liner cuts this to about three days.

- The Trade view shows the ship's **days in port** (from `inPort`, §12.4), and **revenue per week** since the last jump. This makes the cost of waiting for a better market roll visible.
- FT's jump-point masking table (p.60) is **not** used: the app already computes jump shadows and transit times ([05](05-travel.md)).

#### 11.2 Loading and discharge time (`FT_LOAD_RATE`, FT p.58)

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

#### 11.3 Port fees (`FT_PORT_FEES`, FT p.66)

Charged in addition to Core berthing and fuel, which stay as they are:

- **Handling fees:** Cr20 a ton for breakbulk, Cr4 for containers, Cr1 for bulk by pipeline; minimum Cr500 a visit. None for RO/RO. A ship with its own freight-handling equipment pays none (a new ship flag `ownHandling`).
- **Lighterage** where the ship can't land and there's no highport. That's any ship with `streamlined: false` at a port with no highport. Cr10 a ton between surface and orbit. This is the first use of the `streamlined` field outside refuelling.
- **Customs duties:** FT says 1-6% of the value of imported goods (p.65-66). **Interpretation:** they count as part of SoG Friction (§4). So with `friction` on there's no separate duty; with `friction` off and `portOps` on, the sale of speculative cargo pays 1D% duty.
- **Shuttle tickets** to a highport-only port: Cr50 a person.

#### 11.4 Terms of shipping (FT p.54-55)

FT's standard terms say who pays for handling and who bears the risk at each step: **EXW** (buyer collects from the seller), **FAS**, **FOB** (seller delivers through the ship's hatch), **CIF** (seller pays carriage and 0.1% insurance), **DES**, **DEQ** (seller delivers cleared on the quay), **DFD** (seller delivers to a named place).

- Each lot gets a `terms` field. The defaults follow FT: speculative goods are **bought FOB** and **sold DEQ**; freight is **CIF**.
- **Who pays the handling fees** of §11.3 follows the terms.
- **Bargaining:** offering terms one step more favourable to the other side gives DM+1 per step on the Broker check for that deal; insisting on less favourable terms gives DM−1 per step (FT's ±1 on reactions).

#### 11.5 Damage to cargo (FT p.71)

When a lot is damaged, the terms of shipping say whose loss it is:

- **Routine transit:** the owner can claim against the ship only if the captain was negligent. The ship's log is the defence, so the app keeps a voyage log (the ledger and roll log already do most of this).
- **Particular average:** cargo damaged directly by an emergency is its owner's loss.
- **General average:** cargo lost to save the ship (jettisoned, or flooded to put out a fire) is shared by every owner with cargo aboard, in proportion to its value.

This settles who pays for SoG trouble results (§4.3) and ship damage (Cargo critical hits, [02](02-crew-ship-dice.md#damage-repair-and-maintenance)) that hit freight. The app offers the split as a calculation; the referee confirms.

#### 11.6 Crew, shares and working passage (FT p.70-71)

- **Crew shares:** a crewmember can take shares in the ship's profits instead of part or all of their salary. A new crew field `share` (fraction). Profits on sales are split by shares when the sale is confirmed, before they reach `finance.funds`.
- **Working passage:** someone can work their passage in a vacant position for up to three jumps. After that they're owed standard pay, backdated.
- Mongoose Core salaries stay as they are.

#### 11.7 Advertising and advance notice (FT p.74)

Announcing the ship's schedule ahead of time brings cargo and passengers to the dock.

- A posting at the next port of call costs Cr30 and gives **+1 per week** it's up before arrival. Each tenfold increase in spending adds 1 more per week: Cr300 gives +2 a week, Cr3,000 gives +3.
- **Interpretation:** the bonus is a DM on the Core Broker, Carouse or Streetwise checks to find freight and passengers (Core p.240), capped at +4 (house; FT gives no cap). With `ftAdvanced`, it's also the advance-notice bonus for frontier worlds (§3.3), still capped at +2 there.
- Changing route after advertising loses the bonus. Doing it repeatedly gives the ship a bad name at that port: DM−1 on later checks there (house).
- Postings are stored on the ship (`ships[].adverts`: `{ hex, posted, spend }`).

#### 11.8 Left to the Core rules

FT also covers mail contracts, starport traffic control, inspections, the extrality line, container types, ship health and maintenance. Mongoose Core and the Companion already cover these, or they're flavour. They're not adopted, though the referee can read them for colour.

### Sources read

- **Suns of Gold:** trade rules p.13-30 (Friction, trouble, trade tables, holdings), trade tags p.32-44, campaign notes p.56-58. Text from the index (`swnsog`).
- **Far Trader:** chapters 1-4 (p.5-78) and the District 268 / Spinward Marches data (p.125-135), as page images for tables and OCR text (`gfar`) for prose.
- **Not read, and not needed for this spec:** FT chapter 5 (merchant characters and certification, p.79-103) and chapter 6 (campaign styles and adventure seeds, p.104-124). They're worth a look for flavour when building §9's schemes. FT's appendices (ship modules and sample merchant ships, p.136-140) are GURPS ship designs.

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

### Starports rules

From the Starports specification (S1-S12 keep its numbers; S13-S15 were added when it was built). All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28); S4, S6, S7 and S13 are house values (HR-4). Roll-log and tooltip lines say "interpretation" with these numbers.

S1. **Empty allegiance** counts as Imperial for the allegiance modifier; `Im…` and `CsIm` codes count as Imperial (§1.1).
S2. **Jump-1 main** = a group of 3 or more systems linked by 1-parsec steps (§1.1).
S3. **Bands above size 9** continue at ×10 per step (§1.2).
S4. **System and transient traffic** come from the system size band and the route minimum band, at the band's geometric middle (house) (§1.2).
S5. **Highports:** Class A and B always, Class C at TL 8+ (§2.1).
S6. **Local spaceports** default to the class number in count (house) and 13% of system freight in share (house), capped at 40% (§2.1, §2.2).
S7. **"About N ships"** uses 400 tons as a typical ship (house) (§2.3).
S8. **Certification ports:** "Class III or larger" read as Mongoose Class A, B or C (§3).
S9. **Talking out of trouble** is a Persuade or Deception check at Average 8+ (§4.1).
S10. **Severity bands** mapped from the Companion's crime list, and serious crimes at ×10 (§4.2).
S11. **The bail check** is Advocate (EDU) at Average 8+ (§4.3).
S12. **Relation suggestion** from the allegiance code (§5).
S13. **A band that starts at 0** (size 0) uses its upper bound ÷ √10 as its middle (house, with S4).
S14. **Population 0** gives a UWTN and WTN of 0 whatever the TL (trade economics §1.1).
S15. **TL 14 and above** continue Far Trader's TL modifier pattern: TL 14-15 +2.0, TL 16+ +2.5 (trade economics §1.1).

### Trade economics

From the trade economics specification (E1-E29 keep its numbers; E30-E33 were added when it was built, E34-E36 with the route steps). All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28). The house ones are HR-2 (E14-E15) and HR-3 (E16, E24); E9, E13, E31-E33 add house values. Section numbers refer to the trade economics section above. Roll-log and tooltip lines say "interpretation" with these numbers.

E1. **FT TL bands extended above 13** (§1.1, 1.5).
E2. **Pop 0 means WTN 0** (§1.1).
E3. **Mongoose trade codes used instead of FT's physical definitions; Ex defined from the UWP** (§1.4).
E4. **Per-capita class multipliers stack** (§1.5).
E5. **Route distance = shortest jump-`routeJump` path through occupied hexes** (§2.1).
E6. **Empty allegiance matches anything** (§2.1).
E7. **Expected volume = geometric mean of the band** (§2.2).
E8. **Capitals read from `Cp` / `Cs` in bases or remarks** (§2.3).
E9. **Free-trader share 15% on Feeder and Minor routes, 2% on Main routes (house), all of it off-route** (§2.4).
E10. **Route edits:** merges are suggested and accepted one by one (or all at once), promotion is automatic, and the user can still add or remove any route (§2.4; changed 2026-12-29: the spec skipped merge and promote).
E11. **Core rates and fares kept; FT rate tables used as ratios to the tramp row, so a tramp booking pays the Core rate (changed when built: the spec normalised to the Cr450 cell)** (§3.1, 3.2).
E12. **Price series stepped lazily with seeded rolls** (§3.2).
E13. **Forecasts and lot finding use Broker or Streetwise instead of Merchant / Area Knowledge. Locating lots takes DM −⌊WTN⌋ (FT's −2 × WTN halved, as E24); Effect −6 or worse is a swindle (house, added when built)** (§3.2, 6).
E14. **Friction formula derived from tariff, Law, Government and zone (house)** (§4.1).
E15. **Friction enters the Core roll as a DM above a baseline of 2** (§4.2).
E16. **Trouble threshold and SoG world type from Mongoose codes (house)** (§4.3).
E17. **SoG cargo types kept as tags only; Core DMs do the pricing** (§5.1).
E18. **Supply cap = the smaller of the Core tonnage and population ÷ 5,000** (§5.3).
E19. **SoG month = 4 weeks** (§12.4).
E20. **SoG credits = Mongoose credits × `businessCost` × the per-capita ratio** (§7.1).
E21. **Money-changing fee 2D × 5%, bank conversion 1D%** (§8.3).
E22. **Exchange rate scaled by the TL's base per-capita income ÷ the world's own (§1.5), so a richer world's money is worth more; TL 13+ treated as TL 12** (§8.2).
E23. **Local cost of living normalised to TL 10** (§8.2).
E24. **Loan and loan-shark checks converted from GURPS 3D reactions to Mongoose checks with halved DMs and Effect bands (house)** (§10.2, 10.3).
E25. **Control Rating read as Law level (loan sharks, brokers' commission)** (§10.3, 10.4).
E26. **Default packing per Core good** (§11.2).
E27. **Customs duties are inside Friction; 1D% duty only when Friction is off** (§11.3).
E28. **Terms-of-shipping bargaining as ±1 per step on the Broker check** (§11.4).
E29. **Advertising bonus as a DM on the Core find-cargo checks, capped at +4** (§11.7).
E30. **Imperial worlds pay in Imperial credits** with `currency: local`, unless `perWorld` is on: the Imperial credit is the base every rate is measured against (§8.1, added when built).
E31. **A bad name at a port:** cancelling a posted schedule there twice gives DM−1 on finding freight and passengers there (house, §11.7, added when built).
E32. **Transfer time** by bank is a week a jump each way between the two worlds (house, §8.3, added when built).
E33. **Special handling** on a weekly freight lot comes up on 12 on 2D, with DM−1 or DM−2 on handling checks (house, §3.2, added when built).
E34. **Promotion** adds up trade as Cr a year at the middle of each BTN's band, per first neighbour on the path, against a BTN 8 route's worth; only worlds on no route qualify (§2.4, added 2026-12-29).
E35. **Jump-3** is used for a pair with BTN 9 or more on the fewest-jumps path when it saves a jump; the BTN uses that path's length (§2.4, added 2026-12-29).
E36. **Merge per segment:** three or more routes of exactly one size on one segment suggest one size up, once (no cascade); merged segments don't reroute their routes (§2.4, added 2026-12-29).
E37. **One passenger offer for Ship and Trade:** both booking buttons open the same dialog, with the same fares and the same cap on passengers from where the ship is (`js/traffic.js`). Core traffic: the Find passengers roll caps it, once a day for each destination. Far Trader basic: today's roll. Advanced: this week's volume. Frontier: this week's find. Passengers booked count against it for that day or week. A referee tick allows more (logged with the booking). Added 2026-12-29.
E38. **A frontier world with no routed world nearby** sends its freight and passengers to the nearest world instead, the larger WTN breaking ties (house; FT p.37 assumes a routed world). Links of BTN above 6.5 trade normally (FT p.37). At the nearest routed world to a frontier world, the same roll against the frontier world's WTN finds freight and passengers bound for it (FT p.37, inbound). Added 2026-12-29.
E39. **One frontier search per destination a campaign week** (house; FT p.37 gives no limit). The finds are kept for the week: each lot can be taken once, at the Core freight rate, and the passengers (1D per success, FT p.37) booked in any class at Core fares. The referee can search again. Added 2026-12-29.
E40. **Advanced passengers by class:** FT's weekly passenger volume is split into High, Middle, Basic and Low in the proportions of the Core expected traffic for that pair (house; FT gives one figure). Added 2026-12-29.
E41. **Freight booked ahead** pays the FT advance rate (E11) and loads on its departure date. The space is held from booking. Leaving the port before then, by jump or by moving the ship on the map, breaks the contract: the lot is dropped and logged, after a warning (house). Added 2026-12-29.
E42. **Legality of trade goods:** goods marked illegal (D66 61-65) are illegal everywhere (Core p.243). Of the rest, only weapon goods get a ban level, since Core's Law Level table covers only weapons and armour (p.256): Advanced Weapons are banned from Law 3 (Core p.243's own example), Illegal Weapons from Law 1. A good banned on the buyer's world sells at DM+(Law − ban level) if that beats its table DM (Core p.243). Other bans are the referee's call. Added 2026-12-29.

### Xboat routes

From the Xboat routes specification (X1-X4 keep its numbers; X5-X8 were added when it was built, X6-X8 with the generator). All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28; X5-X8 added 2026-12-29); X2 and X3 are house values.

X1. **An untyped TravellerMap route is an Xboat route.** Checked against the Spinward Marches metadata: its Imperial network has no `Type`.
X2. **Hop time** 8 days, shown as 7-9.
X3. **Ordinary-ship message speed** 10 days a parsec.
X4. **Fewest hops, not fewest parsecs,** chooses the path, because each hop costs about the same time whatever its length.
X5. **An untyped route with a non-Imperial allegiance** (TravellerMap's Zhodani, Darrian and Sword Worlds networks) is stored as `other`, so it doesn't set the Xboat flag (spec open question 2).
X6. **Generated network shape:** a minimum spanning tree over the key worlds, each link following its shortest path through stops, plus single-jump shortcuts where the network would take 4 or more jumps between two of its hexes. Tuned on the Spinward Marches so the size matches the official network (a looser rule, a shortcut path wherever it saved 2 jumps, gave 371 links).
X7. **Key worlds and stops:** Class A starports and naval bases (Core p.247), plus way stations and capitals by default; any Imperial system can be a stop, but a Red zone only if it is a key world.
X8. **Shortest connection** means the fewest jumps (each costs about a week), then the fewest parsecs.
