# 1. Architecture, storage and records

## Screens and routing

The app is a single page with five views. The current view is the URL hash.

| Hash | View | Module | Purpose |
|---|---|---|---|
| `#crew` | Crew | `crew.js` | Character sheets and rolls |
| `#ship` | Ship | `ship.js` | Ship sheets, crew roles, fuel, finances, ship rolls |
| `#map` | Map | `map.js` | Sector hex map, system panel, import, system and world maps |
| `#create` | Create | `wizard.js` | WBH system wizard |
| `#trade` | Trade | `trade.js` | Speculative trade, freight and passengers |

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

## Storage and sync

There are six collections, each holding one document per item, keyed by `id`:

| Collection | Holds |
|---|---|
| `chars` | Characters |
| `ships` | Ships |
| `systems` | One record per occupied hex (the id is the 4-digit hex, e.g. `0304`) |
| `drafts` | Wizard drafts in progress (one per hex) |
| `markets` | Rolled market results per world (id = hex) |
| `meta` | Singletons: `sector` (sector and subsector names), `travel` (campaign date and jump-shadow method) |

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

`ancestry` is free text: the character's descent or lineage within their species (for a Human, for example, Solomani, Vilani or Zhodani stock, or mixed). It defaults to empty. **Not built yet:** the field is specified here and in [02](02-crew-ship-dice.md#characters-crew-view), but the code doesn't have it. A character saved without it loads as empty.

### Ship (`ships`)
```
{ id, name, cls, type, tl, tons,
  hull: { max, cur }, armour, thrust, jump, power,
  fuel: { max, cur }, unrefined: false, streamlined: true, fuelProc: 0, maintMonths: 0,
  computer, software, sensors: { type, dm },
  weapons: [ { mount, name, count, damage, dm, range, gunner } ],
  crew: [ { role, charId } ], staterooms, lowBerths,
  cargo: { cap, lots: [ { good, tons, paid, from, fromName, at } ] },
  location: { hex },
  finance: { funds, mortgage, maintenance, crewPay, life, other },
  ledger: [ { at, desc, amount } ], crits, notes }
```
- `streamlined` and `fuelProc` (tons of fuel processor) are used by the refuelling options in the travel panel.
- Adding a ledger entry also adds its amount to `finance.funds`.
- The "current ship" is the one picked in this session, or else the first ship.

### System (`systems`)
```
{ id: '0304', hex: '0304', name, uwp: 'A788899-C', bases: 'NS', codes: ['Ag','Ri'],
  remarks, zone: '' | 'A' | 'R', pbg: '503', allegiance, stars: 'G2 V M3 V',
  source: 'import' | 'quick' | 'wbh' | undefined, notes,
  wbh: <full WBH system object, present only if made or detailed in the wizard> }
```
`pbg` is Population multiplier, Planetoid belts, Gas giants (one digit each). `stars` is a TravellerMap-style stellar string.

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

## Ask Claude

Some screens (character and wizard) have "Ask Claude" buttons. These send a prompt built from the record to the artifact's language-model capability and stream back plain text. It is shown as paragraphs and bullets and never interpreted as HTML. The buttons are hidden when the capability isn't available.

## Downloads

The system map SVG and the world map PNG and SVG are saved with `saveFile(filename, blob)`:

- **In the artifact viewer:** the page can't start downloads itself, so it uses the artifact's `downloads` capability. The viewer confirms each save, and declining is silent.
- **Elsewhere:** an ordinary link download.

## UI conventions

- Mobile first: 44 px minimum touch targets, bottom navigation on phones, top navigation on desktop.
- Light and dark themes follow the system (CSS `light-dark()`).
- Every roll shows its dice, modifiers and result, and is added to the roll log (last 60 rolls, kept in `localStorage`).
- Money is shown as `Cr1,234`, with a true minus sign for negatives.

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
