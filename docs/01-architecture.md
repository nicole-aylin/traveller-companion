# 1. Architecture, storage and records

## Screens and routing

The app is a single page with seven views, six of them in the nav bar. The current view is the URL hash.

| Hash | View | Module | Purpose |
|---|---|---|---|
| `#crew` | Crew | `crew.js` | Character sheets and rolls |
| `#ship` | Ship | `ship.js` | Ship sheets, crew roles, fuel, finances, ship rolls; the space combat tracker on its second tab (`combat-ui.js`, [19](19-space-combat.md)); vehicles on its third (`vehicles-ui.js`, [15](15-vehicles.md)) |
| `#map` | Map | `map.js` | Sector hex map, system panel, import, system and world maps |
| `#create` | Create | `wizard.js` | WBH system wizard. Not in the nav bar: it is the **Create system** tab of the Map view (`under: 'map'` in `VIEWS`), and the Map item stays lit while it is shown |
| `#trade` | Trade | `trade.js` | Speculative trade, freight and passengers (with **Book passengers…** on each destination) |
| `#oracle` | Oracle | `oracle-ui.js` | The Mythic Fate Chart, random events, scene check, Solo NPC reactions and colourful locals ([26 §3](26-play-aids.md#3-oracle)) |
| `#log` | Log | `log-ui.js` | The captain's log: one page per campaign day, notes, entries the app records, Claude's summaries, export and import ([20](20-captains-log.md)); the Calendar tab (`calendar-ui.js`, [26 §1](26-play-aids.md#1-calendar)); the Missions tab (`missions-ui.js`, [25](25-missions.md)) |

**Tabs that are views.** `SUBTABS` in `app.js` lists views shown as tabs of another: the Map view has **Sector map** (`#map`) and **Create system** (`#create`). The tab bar (`#subtabs`, above the view containers) is drawn with the nav and hidden on other views. Each tab is still its own view, so links to `#create` and `go('create', { hex })` work as before.

Each view module exposes two functions:

- `render(root)` redraws the view's HTML into its container.
- `bind(root, rerender, go)` attaches event handlers once.

`go(view, params)` switches views and can pass a hex:

- **Create with a hex:** opens the wizard for that hex.
- **Trade with a hex:** sets the current world.
- **Map with a hex:** selects that hex.

**Redrawing.** Every data change re-renders the current view, except while the user is typing in a text field of that view. In that case the redraw waits until the field loses focus, or until 2 seconds pass with no typing. Re-rendering keeps the focused element and caret position (`renderInto`).

**Dialogs.** These are modal sheets (`modal(title, html, {wide})`) and close with Escape, the close button or a click outside. The system and world map dialogs use an extra-wide variant, up to 1,240 px. On phones (under 600 px) dialogs slide up from the bottom.

**Global controls.** A dice button opens a quick roller and the roll log. A sync indicator shows "Synced", "This device only" or "Loading…".

## Loading and updates

`index.html` loads the app through a short inline script. It fetches `version.json` with the browser cache bypassed (`{ v, files }`: a version stamp and every script in `js/`). It then adds an import map that sends each of those scripts to `<file>?v=<stamp>`, and loads `css/app.css` and `js/app.js` with the same suffix. A new push therefore loads as a whole: no file is mixed with one cached from the last version (GitHub Pages lets browsers keep files for 10 minutes). Without `version.json` everything loads by its plain name.

`version.json` is written on every commit by `tools/hooks/pre-commit`, turned on with `git config core.hooksPath tools/hooks` (see [SETUP.md](../SETUP.md)). The test pages import the scripts directly and don't use it.

## Storage and sync

The main collections each hold one document per item, keyed by `id`:

| Collection | Holds |
|---|---|
| `chars` | Characters |
| `ships` | Ships |
| `systems` | One record per occupied hex (the id is the 4-digit hex, e.g. `0304`) |
| `drafts` | Wizard drafts in progress (one per hex) |
| `markets` | Rolled market results per world (id = hex) |
| `meta` | Singletons: `sector` (sector and subsector names), `travel` (campaign date and jump-shadow method); `names` (name-generator options and retired names, see [Name records](#name-records)); `routesView` (which route types the map shows: `{ xboat, trade, other }`, all `true` by default); `xboatGen` (the Xboat generator's options: `{ wBases, capitals, shortcuts }`); `log` (the captain's log options: `{ auto, style }`); `adventure` (the current adventure's Chaos Factor and Characters list, see [Thread](#thread-threads)); `oracle` (the last 40 oracle answers), `oracleTables` (the imported Mythic and Solo tables), `initiative` (the personal combat in progress) and `shop` (equipment search attempts), see [26](26-play-aids.md) |
| `names` | The name lists, one document per kind: `system`, `npc`, `ship` (see [Where the lists live](#where-the-lists-live)) |
| `routes` | Xboat, trade and other route links, one document per link (see [Route](#route-routes)) |
| `combats` | Space combats, one document per combat: its ships, ranges, salvoes, timers and log (see [19 The combat record](19-space-combat.md#1-the-combat-record-combats)) |
| `log` | The captain's log, one document per campaign day that has anything in it, id `1105-042` (see [20 The log record](20-captains-log.md#1-the-log-record-log)) |
| `threads` | Mythic threads (missions, personal goals, loose ends), one document per thread, each with its progress clock and pay (see [Thread](#thread-threads)) |
| `events` | Calendar event notes, one document per event: `{ id, year, day, hour, title, note, kind, done, repeat, created }` (see [26 §1.2](26-play-aids.md#12-the-record-events-one-document-per-event)) |
| `vehicles` | Vehicles, one document per vehicle (see [15 The vehicle record](15-vehicles.md#1-the-vehicle-record-vehicles)); also `inBay`, `halfShip`, `payer` (`ship:<id>` or `char:<id>`; empty = the carrying ship), `preset`, `used`, `lastWorkshop`, and on critical hits `bands`, `leak`, `lost`, `armourLoss` (by facing), `cargoLost`, `weapons` |

**Back ends** (chosen in this order):

- **Shared Firebase mode.** Used when `js/firebase-config.js` has an `apiKey`. The app shows a Google sign-in screen, then uses Firestore under `campaigns/<CAMPAIGN>/<collection>/<id>`. Each record is stored as `{ json, updated }` (one JSON string), because Firestore can't hold arrays of arrays. Access is limited to the Google accounts listed in `firestore.rules`. This is for running the app as a website (GitHub Pages) that several people can change; see `SETUP.md`. Otherwise it behaves like database mode below, and Firestore's offline cache keeps it usable without a connection.
- **Database mode.** Used when the page runs as a Claude artifact and `window.claude.use('db')` returns a database.
  - Each collection is subscribed with `onSnapshot`.
  - Snapshots arrive frozen, so every document is deep-copied before it is edited.
  - Local edits not yet written are kept over incoming snapshots.
- **Local mode.** Used otherwise, or if the database doesn't answer within 12 seconds. Each collection is saved as one JSON object in `localStorage` under a per-collection key.

**Writes:**

- `put(c, obj, delay)` updates the in-memory cache at once, notifies listeners, then writes after `delay` ms. The delay is debounced per document, and edits made during a write are written again after it.
- `del(c, id)` removes a document.
- `putMany` writes in batches of 20 with a progress callback (used by sector import).
- Every saved document gets `updated = Date.now()`.

**Ids** are `Date.now()` in base 36 plus 5 random base-36 characters, except systems (hex) and the meta singletons (fixed names).

## Records

Only fields the app reads or writes are listed. Missing fields fall back to the defaults shown.

### Character (`chars`)
```
{ id, name: 'New Traveller', species: 'Human', ancestry: '', age: 18, homeworld, careers, rank,
  chars: { STR, DEX, END, INT, EDU, SOC [, PSI] },   // scores, default 7
  dmg:   { STR, DEX, END },                          // damage taken
  skills: [ { name, spec, level } ],
  weapons: [ { name, skill, spec, damage, range, traits, mag } ],
  armour:  [ { name, prot, rad } ],
  gear, contacts, augments, notes, credits, pension, debt }
```
The current score of a characteristic is `max(0, score − damage)`. All rolls use the current score.

Characters made with the wizard ([21](21-character-creation.md)) also carry `gender`, `concept`, `homeworldRef`, `shipShares`, `physical` (height, mass, skin, hair, eyes, albinism…), `family` (structure, parents, grandparents, siblings, events), `hooks[]` (`{ text, source }`, with `amount` and `dueAge` for an inheritance), `terms[]` (each term as the wizard ran it) and `creation` (`{ status: 'done', finishedAt, options, log }`). A draft has `creation.status: 'draft'` and the wizard's state in `wiz`; the Crew tab shows the wizard for it.

`ancestry` is free text: the character's descent or lineage within their species (for a Human, for example, Solomani, Vilani or Zhodani stock, or mixed). It defaults to empty, and a character saved without it loads as empty.

### Ship (`ships`)
```
{ id, name, cls, type, tl, tons,
  hull: { max, cur }, armour, thrust, jump, power,
  fuel: { max, cur }, unrefined: false, streamlined: true, fuelProc: 0, maintMonths: 0,
  computer, software, sensors: { type, dm },
  weapons: [ { mount: 'turret' | 'barbette' | 'small bay' | 'medium bay' | 'large bay' | 'spinal', name, count, damage, dm, range, gunner, ammo, ammoMax } ],
  crew: [ { role, charId } ], staterooms, lowBerths,
  cargo: { cap, lots: [ { good, tons, paid, from, fromName, at } ] },
  location: { hex },
  finance: { funds, mortgage, maintenance, crewPay, life, other },
  ledger: [ { at, desc, amount } ], crits, notes,
  // damage, repair and maintenance (02 "Damage, repair and maintenance"); all optional, empty on old ships
  cost, spares, workshops, repairDrones, autoRepair, lastYard,
  sustained, critHits: [ { id, loc, sev, at, source, jury: { until } | null, tries, destroyed: [], weapons: [ { i, name, state } ], armourLoss, note } ],
  // design details (02 "Ship design details"); all optional
  bridge: { kind: 'standard' | 'small' | 'cockpit' | 'dual', holo, command, detachable }, computer2,
  rooms: [ { kind: 'standard' | 'high' | 'luxury', double, occ: [ { charId } | { paxId } | null ] } ],
  ls: { food, plant, at, weekStart, acc, accP, ration, adj, airUntil, visit, open, variety, varietyFrom, forage },   // life support stores (HR-8, 22 §2; open, variety, forage: 23)
  locker: { general, utility, chest, extra: [{ kind, section }] },   // ship's locker (HR-11), 24
  manifest: [ { id, name, cls, berth, from, dest, fare, paid, boarded, charId, species, end, state, group, note, revived } ],   // the passenger list, 20 §7.1
  fit: [ { key, n, name?, tons?, effect? } ], craft: [ { name, tons, bay: 'docking' | 'hangar' | 'clamp' } ] }
```
- Design fields: `sensors.grade` is a key of `SENSORS` (it sets `sensors.type` and `sensors.dm`); `staterooms` is kept equal to `rooms.length`, and a ship without `rooms` shows `staterooms` empty standard rooms; `occ` points at a character or a `manifest` row, and the passenger's details live only on the row (a ship saved with `{ cls, name }` occupants or a `lowOcc` list has them moved to `manifest` when shown); `fit[].key` is a key of `FITTINGS` in `shipdesign.js` (`custom` uses `name`, `tons` and `effect`), and `n` is a count, or tons for options bought by the ton.
- `ammo` and `ammoMax` on a weapon are the missiles, torpedoes, sand canisters or railgun rounds left and the full load. They are filled when the ship joins a space combat and spent there ([19](19-space-combat.md#32-attack-step-core-p166-168-hg-p28-41)).
- `streamlined` and `fuelProc` (tons of fuel processor) are used by the refuelling options in the travel panel.
- Adding a ledger entry also adds its amount to `finance.funds`, and writes a `money` entry in the captain's log unless the caller passes `{ logged: true }` because it logs the action itself ([20 §4](20-captains-log.md#4-hooks-where-entries-come-from)).
- `crits` is free text, shown as "Damage notes". Before ship damage was built it was the only damage record; it is now notes only.
- Damage fields: `cost` purchase price in MCr (empty: unknown), `spares` tons of spare parts aboard (they count as cargo), `workshops` (HG p.63), `repairDrones` (boolean), `autoRepair` 0-2, `lastYard` campaign stamp of the last annual shipyard maintenance, `sustained` how many 10% thresholds have given a Sustained hit, `critHits` one record per hit location. `maintMonths` and `hull` are as before. A mount typed before the list existed loads lower-cased if it matches one, else as its own text.
- The "current ship" is the one picked in this session, or else the first ship.

### System (`systems`)
```
{ id: '0304', hex: '0304', name, uwp: 'A788899-C', bases: 'NS', codes: ['Ag','Ri'],
  remarks, zone: '' | 'A' | 'R', pbg: '503', allegiance, stars: 'G2 V M3 V',
  source: 'import' | 'quick' | 'wbh' | undefined, notes,
  wbh: <full WBH system object, present only if made or detailed in the wizard> }
```
`pbg` is Population multiplier, Planetoid belts, Gas giants (one digit each). `stars` is a TravellerMap-style stellar string.
`berthing` (optional, Cr a week) is the starport's berthing fee, rolled once per port as Core p.258 says, or typed in; port repairs use it ([02 5.2](02-crew-ship-dice.md#52-starport-repairs-core-p257-258)).

### Route (`routes`)
```
{ id: 'rt-xboat-1910-2109', a: '1910', b: '2109',   // the end with the lower absolute column, then row, first
  aOff: [0, 0], bOff: [0, 0],                       // sector offsets [x, y] (TravellerMap convention)
  type: 'xboat' | 'trade' | 'other', allegiance,     // allegiance only when imported with one
  source: 'import' | 'manual' | 'generated', note }
```
The id is `rt-<type>-<a>-<b>`, where an end outside the sector is written `<hex>_<x>.<y>`. See [03 Xboat and other routes](03-sector-map-trade.md#xboat-and-other-routes). The backup includes the collection; `firestore.rules` needs no change.

### Thread (`threads`)
```
{ id, title, kind: 'mission' | 'personal' | 'loose', patronName, patron: { charId, contactId } | null,
  jobSize: 4 | 6 | 8 | 10 | 12, clock: { size, filled } | null, resizes: [ { at, from, to, why } ],
  status: 'open' | 'achieved' | 'failed', deadline: stamp | null, pay: { agreed, paid },
  opened: stamp, closed: stamp | null, notes, created }
```
With `meta/adventure`: `{ id: 'adventure', name, chaos: 1-9 (default 5), started: stamp, characters: [ { id, name, kind: 'npc' | 'group', note, patron } ] }`. See [25 The records](25-missions.md#2-the-records). The hidden twist of a mission is never stored. The backup includes the collection; `firestore.rules` needs no change.

### Hired crew and morale (`ships[].hired`, `ships[].morale`)
```
hired:  [ { id, name, pos, quality, pay, shares, note, joined: stamp, leaving } ]
morale: { mor: 0-15 | null, startedAt, lastDivision, chargedTo, history: [ { at, from, to, why } ] }
```
See [26 §4](26-play-aids.md#4-hired-crew-pay-and-morale-hr-22). The gear catalogue (`meta/gear`) gained `items` (the CSC's other equipment) in catalogue version 3, used by the Shopping tab ([26 §5](26-play-aids.md#5-shopping)).

### WBH system object (`systems[].wbh`, `drafts[].sys`)
This is the complete output of the wizard. It is described step by step in [04-system-generator.md](04-system-generator.md). The parts the travel and map features read are:

```
sys.stars[]:  { desig: 'A'|'Aa'|'Ab'|'B'…, role: 'primary'|'companion'|'close'|'near'|'far',
                parent (index), orbit (Orbit# around its parent), au, ecc,
                type 'O'…'M', sub 0-9, cls 'Ia'…'VI', special ('White Dwarf', 'Brown Dwarf', 'Neutron Star',
                'Pulsar', 'Black Hole', …), mass (Sol = 1), diam (Sol = 1), temp (K), lum (Sol = 1), mao }
sys.groupInfo[]: { label ('A', 'Aab', 'B', 'Bab'…), role, hzco (Orbit#), mao, ranges, alloc }
sys.worlds[]: { id, slot, group, orbit (Orbit#), au, ecc, period (years), type ('Terrestrial'|'Gas Giant'|
                'Planetoid Belt'|'Station'), name, size (0-15, 0.5 = Size S), code, gg ('GS'|'GM'|'GL'),
                diamE, massE (gas giants, Terran units), moons[], rings, ringList, phys{…}, social{…} }
moon:         { size, code ('R' = ring, 'S', 'GS' = small gas giant…), name,
                orbit: { pd, zone, ecc, retro, km, period (hours) }, phys{…}, social{…} }
phys:         { diameter (km), density, gravity (G), mass (⊕), atm, hyd, hydPct, liquid ('H2O',
                'H2O ice', 'CH4', …), pressure (bar), albedo, greenhouse, temp, high, low (K), tilt (°),
                locked ('star', 'star 3:2', 'planet', 'moon'…), plates, stress, surfaceDist, biomass,
                magma, molten, scaleHeight (km), … }
sys.main:     { world: <world id>, moon: <moon index or null> }
sys.social:   { port, pop, gov, law, tl, uwp, codes, bases, p (population multiplier), pcr, culture }
```

Fields added by the hybrid and realism options ([04-system-generator.md](04-system-generator.md#hybrid-and-realism-options)). Each is absent until its step runs, so older saved systems still load:

| Field | Step | Type |
|---|---|---|
| `drafts[].opts.starMix`, `bdPrimaries`, `fMultDM`, `giants`, `giantPlacement`, `hzModel`, `fiType`, `popModel`, `mainworldBy`, `tlFloor`, `secondaryCap`, `preset` | draft | string or boolean (`preset`: `wbh`, `hybrid`, `real` or `custom`) |
| `meta/wizard.preset` | start page | the preset for new drafts |
| `sys.counts.ggClass` | 3 | `{ jovian, ice }` (realistic giants only) |
| `slot.ggClass`, `slot.hotJupiter` | 4 | `'jovian'`, `'ice'`; boolean |
| `sys.snowLine` | 4 | `{ <group label>: AU }` (snow-line placement only) |
| `phys.mspr` | 7 | integer 0-9 for terrestrial bodies, `null` for gas giants and belts (always computed) |
| `phys.fiType` | 7 | First In world type (when `fiType` is on) |
| `social.popModel` | 8 | `'wbh'` or `'mspr'` |
| `social.tlFloor` | 8 | `{ fi, wbh, raisedFrom }` (when MSPR population or the TL raise is on) |
| `sys.fiPops` | 8 | `{ "<world id>|<moon index>": pop }` (mainworld by population) |
| `obj.social.cap` | 9 | integer (First In cap) |

### Companion rule fields

All new fields are optional, so old saved data loads unchanged. Each is absent until its feature is used.

| Field | Record | Type | § |
|---|---|---|---|
| `meta/companion` | meta | `{ <option>: boolean }` | options |
| `meta/treaties` | meta | `{ "<hex>-<hex>": boolean }` | 3.3 |
| `meta/travel.hour` | meta | integer 0-23 | 0.2 |
| `conditions[]` | character | see §0.1 | 0.1 |
| `jumpTN` | character | `{ tn, roll, endDM, psiDM, at }` | 1.7 |
| `wanted[]` | character | see 3.4 | 3 |
| `weapons[].cat`, `.wtype`, `.cap`, `.mode`, `.maxMode`, `.empty`, `.spare` | character | number, string, boolean | 3, 9 |
| `chars.WLT`, `.LCK`, `.MRL`, `.STY` | character | number | 6 |
| `lckSpent`, `effSoc`, `title`, `homeG` | character | number, string | 6, 10 |
| `contacts[]` (structured), `contactsText` | character | see 7.1 | 7 |
| `xp[]` | character | see §8 | 8 |
| `survival` | character | `{ foodSince, waterSince, hot, someWater, checksMade }` (stamps or null) | 10.4 |
| `plot` | ship | `{ dest, at, decayAt, ea }` | 1.1 |
| `jdrive` | ship | `{ state, days, note }` | 1.5 |
| `inJump` | ship | `{ at, dest }` (only with `jumpSickness` on and `jumpVariance` off) | 1.7 |
| `transponder` | ship | see 4.1 | 4 |
| `finance.escrow`, `finance.missed` | ship | number | 4.3 |
| `automation`, `daysInSpace` | ship | string, number | 5 |
| `shipConditions[]` | ship | `{ dm, note, applies }` | 10.8 |
| `weapons[].cat` | ship | number | 3.5 |
| `port` | system | `{ cls, feature, specialist, event, installations[], law, enforcement: {roll, key}, defence: {roll, key}, corpMarkup, piracyMarkup, newMarket: {hexes[], bonus}, rolledAt }` | 2 |
| `creatures` | new collection | see 12.1 | 12 |
| `markets[].indep` | market | `{ <good D66>: d3 }` | 2.6 |


## Randomness

Ordinary rolls use the platform random generator (`Math.random`). Anything that must look the same every time the user opens it is **seeded** with the generator in `rng.js`:

- **Hash:** FNV-1a 32-bit over the string's UTF-16 code units. Start at `0x811c9dc5`; for each unit, `h ^= unit; h = imul(h, 0x01000193)`; return `h >>> 0`.
- **Generator:** mulberry32. State `a`. Each call:
  ```
  a = (a + 0x6d2b79f5) >>> 0
  t = imul(a ^ (a >>> 15), a | 1)
  t ^= t + imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 2^32
  ```
- **`withSeed(seed, fn)`** temporarily replaces `Math.random` with a seeded mulberry32 stream while `fn` runs. This is how the existing dice code and the WBH steps become repeatable for sketch systems.
- **Noise:** 3D gradient noise (Ken Perlin's "improved noise").
  - The 0-255 permutation is shuffled by a seeded Fisher-Yates and doubled to 512 entries.
  - Fade curve: `6t⁵ − 15t⁴ + 10t³`.
  - Gradients come from the low 4 bits of the hash, using the standard 12-edge selection.
  - fBm sums `octaves` layers. Amplitude starts at 1 and is multiplied by `gain` (0.5) per octave; frequency is multiplied by 2. The sum is divided by the total amplitude and multiplied by 1.6, giving roughly −1 to 1.

| Seeded thing | Seed string |
|---|---|
| Sketch system | `sketch:<hex>:<uwp>:<pbg>:<stars>` |
| Phase of a world in its orbit | `<hex>:<world id>` |
| Phase of a moon | `<hex>:<world id>:m<moon index>` |
| Phase of a secondary star | `<hex>:star:<star index>` |
| World map | `world:<hex>:<body key>:<uwp>` (body key = world id, or `<world id>:m<i>` for a moon) |
| Estimated world parameters (tilt, plates, PCR) | `params:<hex>:<body key>` |
| Terrain, warp, moisture and cloud noise | world-map seed + `:elev`, `:warp`, `:moist`, `:cloud` |
| Cities | world-map seed + `:cities` |

## Names

The app suggests names for **star systems** (and the bodies in them), **NPCs** (characters and contacts) and **ships**, from the referee's lists. No rulebook gives name tables for the Third Imperium, so every weight and chance here is marked **house**.

### Source lists

| Kind | Campaign file | What the app takes from it |
|---|---|---|
| System | [`campaign/NAMES_STAR_SYSTEMS.md`](../../campaign/NAMES_STAR_SYSTEMS.md) | 150 names in 7 categories; the builder's roots, suffixes and modifiers |
| NPC | [`campaign/NAMES_NPCS.md`](../../campaign/NAMES_NPCS.md) | 23 cultural groups (male, female, surnames each); gender-neutral first names; spacer nicknames |
| Ship | [`campaign/NAMES_SHIPS.md`](../../campaign/NAMES_SHIPS.md) | Ready-made names in 7 owner groups (pirates split three ways); the four d66 tables; the registry prefixes |

The sample lines in the files (the "Quick mix-and-match samples", the builder examples) are illustrations and are not loaded.

### Where the lists live

The lists the app uses are in the campaign database, in the **`names`** collection, one document per kind:

```
names/system: { id: 'system', categories: [ { key, label, names: [...] } ],   // 7 categories
                roots: [...], suffixes: [...], modifiers: ['New ___', '___ Prime', ...] }
names/npc:    { id: 'npc', cultures: [ { key, label, male: [...], female: [...], surnames: [...] } ],  // 23
                neutral: [...], nicknames: [...] }
names/ship:   { id: 'ship', lists: { merchant, corporate, scout, naval, yacht, pirateFearsome,
                pirateMocking, transponder, religious }, tables: { adjective, noun, possessive, ofThe } }
```

- With Firebase they are at `campaigns/<CAMPAIGN>/names/<kind>`, stored like every other record (`{ json, updated }`). `firestore.rules` needs no change: the campaign rule covers every collection.
- **Defaults.** `js/names-data.js` (`NAME_DEFAULTS`) holds the same three documents, built from the campaign files by `python app/tools/build_names.py`. Don't edit it by hand. A name struck out in a campaign file (`~~Name~~`) is left out.
- **Seeding.** Once the `names` collection has loaded, any kind with no document gets the default copied in (`seedDefaults` in `js/names.js`, once per kind per session). It uses `store.seed`, which writes only if the database has no such document. With Firebase that is a transaction against the server, so a new device whose offline cache is still empty can't overwrite lists edited elsewhere. Offline, nothing is written and the defaults are used until a later session.
- **Reading.** The generators use the database copy. Until it arrives, or if a document is damaged (missing its `categories`, `cultures`, or `lists` and `tables`), they use the defaults.
- **Editing.** The picker's **Edit lists** panel changes the database copy (see [The name picker](#the-name-picker)). **Reset** puts the defaults back for one kind.
- The campaign files are now only the source of the defaults. A change to them reaches the app only after `build_names.py` is run and that kind is reset, which loses edits made in the app.
- `tables` entries are in d66 order: index `(tens − 1) × 6 + (units − 1)`, exactly 36 each.
- The backup (Settings) includes the `names` collection.

### Names in use

A suggested name must not belong to anything already in the campaign. The **used set** is built fresh each time the picker opens, case-insensitive, from:

| Kind | Names in the used set |
|---|---|
| System | every `systems[].name`; every world and moon name in every `systems[].wbh` and every draft's `sys` |
| NPC | every `chars[].name`; every `chars[].contacts[].name` |
| Ship | every `ships[].name` |
| All | `meta/names.retired` |

For NPCs a name counts as used if its full form matches. A first name or surname on its own does not: two NPCs can share a surname. **House.**

**Retired names.** The picker has a "Never suggest" action on each suggestion. It adds the name to `meta/names.retired`. This is how the referee strikes a name out from inside the app. It doesn't change the campaign files. The retired list can be viewed and cleared in the same picker (under **Options**).

### Generators

All three use `Math.random`, not a seed: a name is a suggestion the user takes or rerolls, and nothing has to look the same on reopening. Name draws are **not** added to the roll log, because rerolling would flood it. **House.**

Every generator returns `{ text, kind, source }`, where `source` says how the name was made (`list:classical`, `builder`, `npc:anglo+korean`, `ship:table 23+42` and so on). The picker shows the source in small text.

**Drawing without repeats.** A generator draws up to 50 times until it gets a name that isn't in the used set and isn't already on screen. If every try fails, it falls back as each kind describes below. It never returns an empty name and never loops forever.

#### Star system names

Options (`prefs.system`):

| Option | Values | Default |
|---|---|---|
| `categories` | any subset of the 7 list categories | all |
| `builder` | chance from 0 to 1 that a name is built instead of drawn from a list | 0.25 (house) |
| `fit` | on / off: weight categories by the system's data | on |

**List draw.** Pick a category, then a name from it uniformly. Without `fit`, each chosen category is weighted by its length, so every name is equally likely.

**Fit to the system (house).** With `fit` on and system data available (from the draft, or from the hex record), multiply the category weights:

| Condition | Multiply |
|---|---|
| Mainworld Population 0 | catalogue ×4, every other category ×0.5 |
| Population 1-5 | explorer ×2, descriptive ×2 |
| Population 9+ | classical ×2, colonial ×2, catalogue ×0 |
| Government D (religious dictatorship) | virtue ×4 |
| Zone A or R | descriptive ×2 |

Before the mainworld has a UWP (wizard steps 1-7), there's nothing to fit, so the weights stay plain. The multipliers combine. A category the user hasn't ticked stays at 0. If every weight comes out 0, drop `fit` for this draw.

**Builder.** Root + suffix (uniform), then a modifier with chance 0.3 (house), else none. When the root ends in the vowel the suffix starts with, one is dropped (`Dra` + `-ara` → `Drara`). A modifier's `___` is replaced by the built name, so `___'s World` gives `Talion's World`.

**Fallback.** When the list draws all fail, use the builder. When the builder fails 50 times, add a Roman numeral (II, III…) to the last name built.

#### Body names (the wizard)

The wizard names bodies by group and orbit (`A I`, `A II`, moons `A II a`). The generator doesn't change that default. It adds two things:

- A name button on each body's name field in the bodies table. It draws a system name, with `fit` judged on that body's own UWP when it has one.
- On the mainworld step and the review, **Mainworld takes the system name**. With the system name set, this renames the mainworld to match, which is how Traveller systems are usually listed. It is offered, not automatic, because some systems should keep a different mainworld name.

#### NPC names

Options (`prefs.npc`):

| Option | Values | Default |
|---|---|---|
| `gender` | any, male, female, neutral | any |
| `mix` | `mixed`, `matched` | mixed |
| `cultures` | any subset of the 23 groups | all |
| `double` | chance of a double-barrelled surname | 0.1 (house) |
| `nickname` | chance of adding a spacer nickname | 0 (house; the contacts picker uses 0.15) |

Steps:

1. **First name.**
   - `male` or `female`: pick a culture from `cultures` uniformly, then a name from its list.
   - `neutral`: pick from `neutral`.
   - `any`: male 45%, female 45%, neutral 10% (house), then as above.
2. **Surname.**
   - `matched`: from the first name's culture. A neutral first name has none, so pick a culture from `cultures`.
   - `mixed`: from a culture picked again, independently.
3. **Double-barrelled** with chance `double`: add a second surname from another culture, joined with a hyphen (`Haraldsen-Wu`). Skip it if the first surname already has a hyphen or a space (`Walker-Rangi`, `van der Berg`).
4. **Nickname** with chance `nickname`: put a nickname from `nicknames` in quotes between the names (`Dmitri "Sparks" Bautista`).

The result's `source` names the cultures used (`npc:anglo+korean`), so the referee can see the mix. The name is stored as plain text: the character record has no gender or culture field, and the generator adds none.

**Fallback.** After 50 used draws, double-barrel the surname whatever `double` says, for up to 100 more draws. If those fail too, add a Roman numeral. A name with a nickname also counts as used if its plain form (without the nickname) is.

#### Ship names

Options (`prefs.ship`):

| Option | Values | Default |
|---|---|---|
| `type` | `any`, `merchant`, `corporate`, `scout`, `naval`, `yacht`, `pirate`, `religious` | any |
| `tables` | chance from 0 to 1 that a name comes from the d66 tables instead of a list | 0.3 (house) |

**Type.** The user picks the type in the picker, from a row of chips at the top: Any, Merchant, Corporate, Scout, Naval, Yacht, Pirate, Religious. The app doesn't guess it from the ship's class, because classes are too many and too varied to match reliably. The last type picked is saved in `prefs.ship.type`, so it stays selected the next time the picker opens. Changing the chip redraws the six suggestions at once.

| Type | Lists drawn from |
|---|---|
| Merchant | merchant (free traders and merchants) |
| Corporate | corporate (liners and line ships) |
| Scout | scout |
| Naval | naval |
| Yacht | yacht |
| Pirate | fearsome 50%, mocking 30%, transponder 20% (house) |
| Religious | religious |
| Any | merchant 30%, scout 15%, corporate 15%, naval 10%, yacht 10%, religious 10%, pirate 10% (house) |

**Tables.** Roll d66 on each table needed, by pattern (house weights):

| Pattern | Weight | Example |
|---|---|---|
| Adjective + Noun | 50% | *Restless Heron* |
| Possessive + Noun | 30% | *Widow's Lantern* |
| Noun + "of the ___" | 15% | *Lantern of the Rim* |
| Adjective + Noun + "of the ___" | 5% | *Copper Dragon of the Rim* |

The table rolls are shown in the source line (`ship:table 23+42`).

**Prefix.** The picker shows a suggested prefix next to each name by type: INS for Naval, ISS for Scout, PS for Yacht, IMS for Merchant, Corporate and Religious, none for Pirate. With Any, the prefix follows the list the name came from. It isn't added to the name. The ship record has no prefix field, and adding the prefix to the name would break matching with the used set.

**Fallback.** When list draws fail, use the tables. When the tables fail 50 times, add a Roman numeral, as for systems.

### The name picker

One component, used by every name field below.

- **The name button** is a die icon just right of the field: 44 px touch target, `aria-label="Suggest a name"` (`nameBtn(kind, fieldId, ctx)` in `js/names-ui.js`; one document-level click handler opens the picker).
- Tapping it opens a dialog (a bottom sheet on phones) with **six suggestions**. Each row shows the name, its source in small muted text and, for ships, the suggested prefix. For ships, a row of type chips sits above the suggestions; for NPCs, gender chips (Any, Male, Female, Neutral).
- Tapping a suggestion **puts it in the field** and closes the picker. The picker fires the field's `input` and `change` events, so the field saves as it would after typing. The picker never changes a field that the user hasn't tapped a suggestion for.
- **Reroll** replaces the six. The ones replaced count as "on screen" only for that draw, so the next six differ from the last.
- **Never suggest** (a small ✕ on each row) retires the name and draws a replacement in that row.
- **Options** opens the options for that kind (the tables above) and the retired list. Option changes save to `meta/names.prefs` and redraw the suggestions.
- **Edit lists** opens the list editor: pick any list of that kind, edit it one name per line, then **Save list**. Blank lines and repeats are dropped; a list can't be saved empty, and a d66 table needs exactly 36 lines. **Reset all … lists to the defaults** (after a confirmation) puts back `NAME_DEFAULTS` for that kind. New categories or cultures can't be added here: add them to the campaign file, run `build_names.py` and reset.
- The picker works offline and doesn't need Ask Claude.

### Where the button appears

| Screen | Field | Kind | Context passed |
|---|---|---|---|
| WBH wizard: the draft header (every step) | `wz-name` (system name) | system | the draft's `sys` (mainworld UWP from step 8 on, zone) |
| WBH wizard: bodies table (sizes step) | each `wd<i>-name` | system | that body's social UWP when it has one |
| WBH wizard: mainworld step (once rolled) and review | "Mainworld takes the system name" button | (none) | the system name |
| Map: system panel | `sys-name` | system | the hex record (UWP, zone) |
| Crew: character sheet | character name | NPC | none |
| Crew: contacts (Companion option `contacts`) | each contact name | NPC | nickname chance 0.15 |
| Ship sheet | ship name | ship | none (the type is picked in the picker) |
| Map: quick roll and blank system | (none) | (none) | unchanged; these still default to `World <hex>` and `Unnamed` |

The **wizard** is the main place. A new draft opens with its name field empty and the name button beside it. Saving with an empty name keeps today's fallback (`summarise()` → mainworld name → `Unnamed`), so the generator never names a system the user didn't choose.

The **Dice** dialog has **NPC name**, **Ship name** and **System name** buttons. They open the picker with a kind switch at the top, for naming an NPC or a passing ship during play without making a record. Its suggestions are copied to the clipboard on tap instead of filling a field.

### Name records

The lists are in `names/<kind>` ([above](#where-the-lists-live)). The options and retired names are in:

```
meta/names: { retired: [ string ],
              prefs: { system: { categories, builder, fit },
                       npc:    { gender, mix, cultures, double, nickname },
                       ship:   { type, tables } } }
```

`meta/names` is missing until the picker is first used; missing options take the defaults above. It syncs like the other `meta` singletons.

## Ask Claude

Some screens (character and wizard) have "Ask Claude" buttons. These send a prompt built from the record to the artifact's language-model capability and stream back plain text. It is shown as paragraphs and bullets and never interpreted as HTML. The buttons are hidden when the capability isn't available.

## Downloads

The system map SVG and the world map PNG and SVG are saved with `saveFile(filename, blob)`:

- **In the artifact viewer:** the page can't start downloads itself, so it uses the artifact's `downloads` capability. The viewer confirms each save, and declining is silent.
- **Elsewhere:** an ordinary link download.

## UI conventions

- Mobile first: 44 px minimum touch targets, bottom navigation on phones, top navigation on desktop.
- Light and dark themes follow the system (CSS `light-dark()`).
- Every roll shows its dice, modifiers and result, and is added to the roll log (last 60 rolls, kept in `localStorage` on each device, not in the database). The Dice dialog's **Clear** button (after a confirmation) empties it on this device (`clearRolls` in `js/ui.js`).
- Money is shown as `Cr1,234`, with a true minus sign for negatives.

## Starports rule options

Section numbers refer to the starports sections of [03](03-sector-map-trade.md#starports-rules-system-panel) (§1, §2, §5) and [02](02-crew-ship-dice.md#starports-rules-ship-and-crew) (§3, §4).

The switches are in `meta/trade` (`tradeOpts()` and `setTradeOpt()` in `ports.js`), shown as the **Starports** group of the Campaign settings sheet. Spec 11 added its own options to the same singleton.

| Option | Default | Effect |
|---|---|---|
| `economy` | on | The World Trade Number line in the port card (trade economics §1). Display only |
| `portSize` | on | Port size after the starport code (`B-6`), and the port size and traffic card (§1, §2). Display only |
| `certification` | off | Certificate line on the ship sheet, Recertify, Spot inspection and arrival warnings (§3) |
| `detention` | off | The Arrest and detention tool on the Wanted card (§4). Needs the Companion `law` option |
| `imperialRelation` | on | The relation menu and its summary in the system panel (§5). Display only |

### Starports rule fields

All new fields are optional, so old saved data loads unchanged.

| Field | Record | Type | § |
|---|---|---|---|
| `meta/trade.economy`, `.portSize`, `.certification`, `.detention`, `.imperialRelation` | meta | boolean | options |
| `xboat` | system | `'yes'` or `'no'`; absent means derived from the routes. An old `true` reads as `'yes'` ([03 The Xboat flag](03-sector-map-trade.md#the-xboat-flag)) | 1.1 |
| `portTraffic` | system | `{ sysFreight, transFreight, sysPax, transPax, highport, locals, localShare }` (yearly figures; each optional) | 1.2, 2 |
| `relation` | system | `'imperial' \| 'friendly' \| 'neutral' \| 'opposed' \| 'war'` | 5 |
| `cert` | ship | `{ at, until }` (campaign stamps) | 3 |
| `carriedTons` | ship | number | 3 |
| `wanted[].reported` | character | boolean | 4.4 |

## Trade economics rule options

Section numbers refer to the trade economics section of [03](03-sector-map-trade.md#trade-economics-far-trader-and-suns-of-gold). The switches share `meta/trade` with the Starports options (`tradeOpts()`, `setTradeOpt()` and `setTradeOpts()` in `js/tradeopts.js`, re-exported by `ports.js`) and show as the **Trade rules** group of the Campaign settings sheet, with a preset menu. Typed options are numbers or choices; `setTradeOpt` clamps or falls back to the default. The **business** collection holds one record per world with a headquarters, keyed by hex.

#### 12.1 Rule options

A new meta singleton `meta/trade` holds the switches. It sits beside `meta/companion` ([10](01-architecture.md#rule-options)), in the same settings sheet under "Trade rules".

| Option | Values | Default | Effect |
|---|---|---|---|
| `economy` | on, off | on | Shows WTN, GWP and traffic class (§1). Display only |
| `routes` | on, off | off | Computes BTN and routes, and adds the map layer (§2) |
| `routeJump` | 1-6 | 2 | Jump length for route paths (§2.1) |
| `routeJump3` | on, off | on | Jump-3 hops where a Feeder or Main route saves a jump by them (§2.4, FT p.18) |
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

#### 12.2 Data

| Where | New fields | Rolled or derived |
|---|---|---|
| `systems[].trade` | `friction` (override), `troubleType` (override), `table` (10 good ids), `tags` ([key]), `slots` ({authority, antagonist, thing, place, complication, regulation}), `routes` (user edits: `add` and `remove` partner hexes, and accepted `merge` segments by the hex at the other end) | Overrides and referee choices only; everything else is derived |
| `markets[]` | `month` (campaign month index), `series` ({ dest hex: { rate, vol, pRate, pVol, week } }), `rerolls` (count this month), `table` (the two best-deal rolls) | Rolled |
| `routes` (meta singleton `meta/routes`) | Cached route list, `[ { a, b, btn, pbtn, cls, pc, path: [hex…], added?, jump3?, promoted?, from?, sum? } ]`, plus a hash of the inputs. Segments and merges are worked out from it on load (`routeNetwork` in `econ.js`) | Derived. Rebuilt when any system's UWP, PBG, allegiance, bases, remarks or route edits change, or `routeJump` / `routeRange` / `routeJump3` change |
| `business` (new collection) | §7.4 | User data |
| `ships[].finance` | `balances` ({ currency: amount }) when `currency: local`; `inPort` ({ hex, since, delayWeeks, loadHours }); `loans` ([ { lender: 'bank' \| 'short' \| 'shark', principal, rate, months, paid } ]); `transfers` ([ { from, to, amount, fee, arrives } ]) | User data |
| `ships[]` | `ownHandling` (bool, §11.3); `adverts` ([ { hex, posted, spend } ], §11.7) | User data |
| `ships[].crew[]` | `share` (fraction of profits, §11.6) | User data |
| `business[]` | `org` (`sole` \| `partnership` \| `corporation`), `partners` ([charId]), and with `stocks`: `shares`, `price`, `exchange` (hex) | User data |
| `ships[].cargo.lots[]` | `type` (`core` / `ft`), `risk`, `affinity`, `origin` (origin price, for FT lots), `terms` (`EXW` … `DFD`, §11.4), `packing` (§11.2) | User data |

#### 12.3 Seeding

All seeds follow [01-architecture.md](01-architecture.md#randomness):

| Seeded thing | Seed string |
|---|---|
| Route volume roll (§2.2) | `btn:<hexA>:<hexB>:<uwpA>:<uwpB>` (hexes sorted) |
| A world's trade table (§5.1) | `tradetable:<hex>:<uwp>` |
| Weekly price series step (§3.2) | `series:<hex>:<dest>:<week index>` |
| Suggested trade tags (§9) | `tags:<hex>:<uwp>` |
| Stock exchange level and monthly stock step (§10.4) | `stock:<exchange hex>:<month index>` and `stock:<company id>:<month index>` |

Trouble checks, price rolls, forecasts and lot finding are ordinary rolls. They go in the roll log.

#### 12.4 Time

All of this needs a campaign calendar. `meta/travel` already holds the campaign date ([05](05-travel.md)).

- **Week index** = ⌊days since 001-0000 ÷ 7⌋. **Month index** = ⌊days ÷ 28⌋ (house: the Imperial calendar has no months, and SoG's month is read as four weeks).
- **Docking time:** a ship's `inPort.since` is set when it arrives (set location or jump). The Trade view shows the weeks in port.
- **Trouble delays** add to `inPort.delayWeeks`. The Ship screen can charge the pro-rata costs to the ledger with one button.
- The price series and month-fixed prices step only when the campaign date moves. If nobody advances the date, the market stays frozen, which is a fair result.

#### 12.5 Modules

| File | Contents |
|---|---|
| `js/econ-rules.js` (new) | All new constants (`FT_*`, `FRICTION_*`, `TROUBLE_*`, `HQ_LEVELS`, `HOLDINGS`, `GOOD_TYPES`, `GOOD_PACKING`, `TRADE_TAGS`, `BANK_DMS`). Data only, like `rules.js` |
| `js/econ.js` (new) | Pure functions: `uwtn`, `wtn`, `portMod`, `gwp`, `pci`, `wtcm`, `btn`, `pbtn`, `volume`, `friction`, `troubleThreshold`, `sogType`, `jumpPath`, `buildRoutes`, `exchangeRate`, `transferTerms`, `loadHours`, `portFees`. No DOM, so they're easy to test |
| `js/trade.js` | Reads `meta/trade`. Routes the market, freight and passenger panels to Core or FT and SoG paths. The buy and sell dialogs gain Friction lines, the trouble roll and the "Friction waived" tick |
| `js/map.js` | Route layer toggle and drawing |
| `js/ui.js` or the system panel code | Economy card and trade profile card |
| `js/ship.js` | Business tab, balances, transfers, loans, crew shares, adverts, in-port costs |
| `test/econ.html` (new) | Invariants (below) |

## Companion rule options

Built from the Traveller Companion specification (formerly doc 10) on 2026-12-28. Each Companion feature is a campaign option, set in the top bar's **Campaign settings** sheet (gear button) and stored in `meta/companion`. The features themselves are described in [02](02-crew-ship-dice.md#companion-rules-crew-and-ship), [03](03-sector-map-trade.md#companion-rules-system-panel-and-trade), [05](05-travel.md#companion-rules-jumps-and-the-campaign-hour) and [07](07-world-map.md#companion-rules-environmental-hazards).

### Conventions

- **Page references** are printed pages. In this book, printed page = PDF page − 1. "Core p.225" is the Core Rulebook.
- **Tables.** Dice, DMs and number bands are given in the moved sections, so the code can be checked against them (and rebuilt from them). Outcome text is paraphrased in a few words, not quoted. Each table has a named constant, given in brackets after its heading; most live in `js/companion.js`, `js/hazards.js` and `js/animals.js`.
- **Interpretation** marks a choice the book leaves open. Each is listed again, numbered C1-C30, under "Companion rules" in the Interpretations section of the document it belongs to ([02](02-crew-ship-dice.md#interpretations), [03](03-sector-map-trade.md#interpretations), [05](05-travel.md#interpretations), [07](07-world-map.md#interpretations)), and its roll-log line says "interpretation".
- **Conditions.** Several features leave a lasting DM on a character: bad-jump sickness, hypothermia, Sanity loss, shaken morale. All of them use one new record, the character condition ([§0.1](02-crew-ship-dice.md#01-shared-character-conditions)), so the task dialog has one place to pick up DMs.
- **Time.** The campaign clock gains an hour ([§0.2](05-travel.md#02-shared-the-campaign-hour)). Effects lasting hours, days or weeks expire against it. Effects measured in minutes (hypothermia intervals, breath-holding, vacuum rounds) are rolled step by step in their tool dialogs and don't use the clock.


### Rule options

The meta singleton `meta/companion` holds the switches (`js/companion.js` `OPTIONS`; read with `opts()` in `js/campaign.js`). The **Campaign settings** sheet, opened from the gear button or the clock in the top bar, has a tick box per option and the campaign clock (year, day, hour, +1 h, +6 h, +1 day, +1 week).

| Option | Default | Effect |
|---|---|---|
| `charDM` | on | Characteristic DM table extended above 15 (§6). It changes nothing for scores of 15 or less. |
| `jumpVariance` | off | The jump sequence of §1 replaces the separate Plot jump and Jump rolls |
| `jumpSickness` | on | **House rule.** Every jump risks jump sickness, and every jump sickness check (Bad Jump ones included) uses the character's own jump sickness number (§1.7). Works with or without `jumpVariance` |
| `portDetail` | off | Rolls and shows starport detail (§2). Its trade effects apply only when `portTrade` is on |
| `portTrade` | off | Port features and events change Trade view figures (§2.6) |
| `law` | off | Wanted records, weapon categories, arms-dealer roll (§3) |
| `transponder` | off | Transponder block and mortgage escrow (§4) |
| `automation` | off | Automation level on ships (§5) |
| `wlt`, `lck`, `mrl`, `sty` | off | Each adds that characteristic (§6) |
| `effSoc` | off | Effective SOC field (§6.6) |
| `contacts` | off | Structured contacts (§7). The free-text field stays, as `contactsText` |
| `xp` | off | Experience tracking (§8) |
| `ammo` | off | Reload Threshold die on attacks (§9) |
| `hazards` | on | Hazard card on world panels and hazard tools (§10). Display only, no stored rolls |
| `uwpFlavour` | on | UWP interpretation lines (§11). Display only |
| `animals` | off | Creature records, the bestiary presets and the encounter tool (§12) |
| `missions` | on | **House rules HR-17 to HR-19.** The Missions tab on the Log view ([25](25-missions.md)) |
| `upkeep` | on | **House rule HR-13.** Personal incidentals with Pay one month, and Nights ashore ([25 §4](25-missions.md#4-upkeep-hr-13)) |

Options marked "display only" are on by default, because they change no stored data and no roll.

---


## Companion rules: effects on other features

- **Task dialog** ([02](02-crew-ship-dice.md#task-checks-core-p59-62)): gains active conditions, the Luck spend, the SOC / Effective SOC switch, the automation DM line and the wind DM.
- **Ship rolls:** Plot jump and Jump merge into the jump sequence when `jumpVariance` is on. New rolls: Find landing site and Wilderness landing.
- **Travel panel** ([05](05-travel.md)):
  - the jump facts line uses 160 h ± variance when `jumpVariance` is on;
  - with `jumpVariance` on, **Jump from** buttons (clear of all limits, inside 100 diameters, inside 10) open the jump dialog with that gravity-well DM already chosen; the dialog's own "Jumping from" select does the same from the Ship view;
  - **Travel** buttons beside each transit time advance the clock by the trip and make that body the "from" body (and the ship's `location.body`, when the ship is in this hex); **Travel to the jump point** advances the clock by the time to the safe jump distance;
  - the jump result shows the emergence distance and the transit time from it at the ship's Thrust.
- **Campaign clock** ([05](05-travel.md#inputs)): gains the hour (§0.2). The jump sequence and the new Travel button advance it. Conditions, plots, study timers, survival checks and agents' contracts expire against it. Body positions use the fractional day, unchanged at hour 0.
- **Trade view** ([03](03-sector-map-trade.md#speculative-trade-core-p238-245)): `portTrade` effects change the market roll, the expected values and the freight and passenger estimates. Every effect is listed with its source, so the figures can be checked by hand.
- **Ship finances:** Pay month routes the mortgage to escrow when `transponder` is on. Maintenance shows the piracy markup.
- **Sector map:** badges for hexes where a crew member is wanted.
- **World map** ([07](07-world-map.md)): the tooltip gains the terrain type, the speed factors and the temperature band.
- **Storage** ([01](01-architecture.md#storage-and-sync)): a seventh collection, `creatures`, subscribed and saved like the others.
- **Crew view:** a Creatures tab (§12.1).
- **System panel and world map:** an Animal encounter button where creatures fit (§12.6).
- **Ask Claude:** the WBH wizard's review-step prompt includes the §11 notes and the port detail when present, and the names of creatures placed on that world (`claudeContext` in `js/mapx.js`).
- **System panel tools** (with `law` on): **Customs check** (Deception or Persuade against a chosen difficulty) and **Find an arms dealer** (Streetwise − Law: clean and hot categories, the hot weapon's story and the under-the-counter price).
- **Top bar:** the campaign clock (with the hour) and a gear button, both opening the Campaign settings sheet.
- **Sketch systems and seeded maps:** unaffected. Nothing here draws random numbers inside `withSeed`, and the §10 and §11 cards draw none at all.

### Companion rules left out

1. **Jump duration under Core.** With `jumpVariance` off, the jump facts keep "148 + 6D hours" (Core). Settled: this campaign uses `jumpVariance`, so its jumps take 160 hours ± the §1.3 variance.
2. **Character creation.** The Companion's package-based and point-buy creation (p.11-23), pre-careers and the Truther and Believer careers (p.30-37) are left out, because the app has no character creation. The user has also ruled them out of the campaign, along with alternate initiative and hit locations (HR-6).
3. **Left out on purpose:** broad skill sub-specialities (p.40-43), narrative task resolution and the mundane events check (p.44-45), other combat options (alternate initiative, material destruction, wound effects, hit locations, weapon searches; p.46-54), vehicle damage (p.104-105), referee advice (p.105-111), TravellerMap guide (p.117-124), slower-than-light and alternate jump concepts (p.139, 144-146), travelling in normal space and its distance table (p.147-150; the app computes real distances), mine warfare (p.151-154), missiles, gravitic shielding and new ship weapons (p.160-161, 163-165). Gas giant operations (p.155-157) are already partly in [05](05-travel.md#refuelling).
