# 9. Hybrid and realism options for the system wizard (specification)

**Status: specification, not yet built.** Nothing in this document is in `app/js/` yet. When a part is built, move its interpretations into [../DECISIONS.md](../DECISIONS.md), add its options to the table in [04-system-generator.md](04-system-generator.md), and delete it here.

This adds two option presets to the WBH wizard ([04-system-generator.md](04-system-generator.md)):

- **Hybrid** keeps WBH throughout and borrows four mechanics from *GURPS Traveller: First In* (FI): carrying-capacity population (MSPR), an overpopulation tech floor, a cap on secondary-world populations, and a First In world-type label.
- **Hybrid + realism** adds four changes that bring the astronomy closer to current science: a realistic star mix, a physical habitable zone, realistic gas giant frequencies, and gas giants placed beyond the snow line.

Every change is a separate rule option, so each can be switched on alone. With all options at their defaults the wizard behaves exactly as it does now.

## Conventions

- "FI p.91" is a printed page of *GURPS Traveller: First In* (`Other pdfs/GURPs/Traveller GURPS - First In.pdf`). The scan's printed page = PDF page − 2 up to p.39, and PDF page − 1 after it (pp.38-39 are one scan). "GT p.123" is *GURPS Traveller* 2nd edition.
- **House** marks a value invented for this specification, not taken from either book. Each one must be marked "interpretation" in the roll log and listed in `DECISIONS.md` when built.
- **Realism** marks a value taken from published astronomy. The figures are approximate, rounded and from memory, not checked against the papers. They live in named constants so they can be corrected without code changes.

## Rule options

New keys in `RULE_DEFAULTS` (`wizard.js`). The last two columns are the values each preset sets.

| Option | Values | Default | Hybrid | Hybrid + realism | Effect |
|---|---|---|---|---|---|
| `starMix` | `wbh`, `real` | `wbh` | `wbh` | `real` | Primary star type table |
| `hzModel` | `wbh`, `conservative`, `optimistic` | `wbh` | `wbh` | `optimistic` | Edges of the habitable zone |
| `giants` | `wbh`, `real` | `wbh` | `wbh` | `real` | Gas giant presence and count |
| `giantPlacement` | `random`, `snowline` | `random` | `random` | `snowline` | Which slots gas giants fill |
| `popModel` | `wbh`, `mspr` | `wbh` | `mspr` | `mspr` | Mainworld population roll |
| `mainworldBy` | `habitability`, `population` | `habitability` | `habitability` | `habitability` | How the mainworld is chosen |
| `tlFloor` | `warn`, `raise` | `warn` | `raise` | `raise` | What a TL below the minimum does |
| `secondaryCap` | on, off | off | on | on | First In cap on secondary populations |
| `fiType` | on, off | off | on | on | Adds a First In world-type label |
| `bdPrimaries` | on, off | off | off | on | Brown dwarfs in the realistic primary mix (weight 250) |
| `fMultDM` | `wbh`, `real` | `wbh` | `wbh` | `real` | `real` drops the DM+1 for F primaries on companion and secondary rolls |

- **Plumbing.** The wizard copies the draft options into `sys.rules` (`wizard.js`, before each step), and the steps already read options from there (for example `R.hill` in `allowable`). The new options are read the same way. `stepPrimary` gets its options as an argument instead, so `wizard.js` must add `starMix` and `bdPrimaries` to that call.
- **Seeded callers must not change.** Sketch systems (`travel.js`) run `stepPrimary`, `stepOrbits` and `stepSizes` inside `withSeed` with no `sys.rules`, so they get the defaults. With every option at its default, no step may make an extra random draw or change the order of draws. Otherwise existing sketch systems and their world orbits would change (README, "What a rebuild must reproduce exactly"). MSPR and the world-type label draw no random numbers, so they are safe to compute always.
- A **Preset** dropdown on the wizard's start page sets these options in one go: WBH (the defaults), Hybrid, or Hybrid + realism. Changing any single option afterwards shows the preset as "Custom".
- `mainworldBy: population` is offered but left off in both presets. It changes which body is the mainworld after physical detail is done, which surprises users; see step 8.
- When `keepUWP` is on and the hex already has a UWP, `popModel`, `mainworldBy` and `tlFloor: raise` do nothing to the mainworld. The published digits win, and the log notes any conflict (see step 8).

## Changes by wizard step

### Step 1: primary star (`starMix`)

With `starMix: real`, `rollStarType` for the **primary only** draws from a weighted table instead of the 2D Type column. Companions and secondaries still use the WBH Non-Primary tables, because WBH's multiplicity is already close to observed rates (see "Unchanged on purpose").

New constant `REAL_PRIMARY` (realism, approximate shares of star systems within about 10 pc, per 1,000):

| Result | Weight | Then |
|---|---|---|
| M V | 700 | Subtype from WBH (`rollSubtype`) |
| K V | 120 | Subtype from WBH |
| G V | 70 | Subtype from WBH |
| F V | 30 | Subtype from WBH |
| A V | 8 | Subtype from WBH |
| B V | 1 | Subtype from WBH |
| White dwarf | 50 | `specialPhysics` as now |
| Class VI (subdwarf) | 10 | Roll the type with DM+1, as the code already does for a Special class result (p.16) |
| Class IV (subgiant) | 6 | As above |
| Class III (giant) | 5 | As above |

- Draw with one uniform random number against the cumulative weights. Log it as `Primary: realistic mix d1000=<n> → <result> (realism)`.
- **Brown dwarf primaries.** A new option `bdPrimaries` (default off; off in Hybrid, **on** in Hybrid + realism, see Settled questions 2) adds a `Brown dwarf` row with weight 250. Real brown dwarfs are about this common, but most such hexes would hold no useful world. When it's on, brown dwarf primaries use the WBH brown dwarf rules (p.226-227) as now.
- **Peculiar objects** (black holes, pulsars, neutron stars, nebulae, protostars, clusters, anomalies) don't appear as primaries in the realistic mix: locally they are far rarer than 1 in 1,000. The `peculiar` option has no effect while `starMix: real` is on.
- Mass, diameter, luminosity and age (`starPhysics`, `stepAge`) are unchanged.

**Effect:** about 70% of systems orbit red dwarfs (WBH: about 39%), and G stars fall from about 19% to 7%. Expect fewer garden worlds, many more habitable-zone worlds tidally locked to their star, and lower mainworld populations under `popModel: mspr`.

### Steps 4 and 6: the habitable zone (`hzModel`)

New function `hzBand(sys, group)` in `wbh.js` returns `[lo, hi]` in Orbit#s.

- `wbh`: HZCO ± 1, or ± 0.1 when the HZCO is below Orbit# 1 (as now).
- `conservative`: `auToOrbit(0.95 × √L)` to `auToOrbit(1.67 × √L)`.
- `optimistic`: `auToOrbit(0.75 × √L)` to `auToOrbit(1.77 × √L)`.

Here L is the luminosity used for the group's HZCO (`lumAt` at the HZCO), so `hzBand` and the HZCO always agree on which stars count. The constants live in `HZ_EDGES = { conservative: [0.95, 1.67], optimistic: [0.75, 1.77] }` (realism: Kopparapu et al. 2013 values for a Sun-like star).

Use `hzBand` in place of the current tests in these three places:

1. `inHZ` (`wbh.js`): the zone shading on the slot and world tables, and secondary-world settlement (`wbh-social.js`).
2. The candidate filter in `stepCandidates` (`wbh-world.js`), currently `|effDev| > 1`.
3. The life check in `physBody` (`wbh-world.js`, the `inHZ` local), currently `|dev| ≤ 1`.

**Not changed:** `rawTempRoll`, the HZDEV table, the non-habitable-zone atmosphere tables and every temperature formula still use the WBH deviation from the HZCO. Those are WBH rules keyed to Orbit#s. The mean temperature formula (p.111) is already physical, so actual temperatures need no change.

**Why `optimistic` in the preset:** the band only decides which bodies are mainworld candidates and which get a life roll. Step 7 then computes real temperatures, so a wide band loses nothing. A narrow band would leave many red-dwarf systems with no candidate at all.

**Settled:** the zone edges shift with star temperature (Kopparapu et al. 2014); see Settled questions 1.

### Step 3: number of worlds (`giants`)

With `giants: real`, `stepWorldCounts` replaces the gas giant presence and quantity rolls with two separate checks. Belts and terrestrial planets are unchanged. The dead-star survival check (p.229) still runs first.

New constant `GIANT_ODDS` (realism, approximate chance that a star has at least one planet of each kind):

| Primary | Jovian (GM or GL) | Ice giant (GS) |
|---|---|---|
| A, B | 0.25 | 0.35 |
| F | 0.20 | 0.35 |
| G | 0.15 | 0.35 |
| K | 0.10 | 0.30 |
| M | 0.04 | 0.25 |
| White dwarf (if its system survived) | 0.03 | 0.10 |
| Brown dwarf | 0.01 | 0.05 |

- Class III, IV and VI primaries use the row for their spectral type.
- **Quantity (house):** jovians, if present, 1D: 1-3 → 1, 4-5 → 2, 6 → 3. Ice giants, if present, 1D: 1-4 → 1, 5-6 → 2.
- **Multiple stars:** roll once for the system using the primary's row, then apply the existing WBH DMs as count changes: −1 jovian (minimum 0) for 4 or more stars, and −1 per dead star.
- **Storage:** `sys.counts.gg` stays the total. Also store `sys.counts.ggClass = { jovian, ice }`, so later steps know the classes.
- Log: `Jovian giants: d100=<n> vs <odds×100> → present, 1D=<r> → <q> (realism)`, and the same for ice giants.

**Step 5 change (`stepSizes`):** when `ggClass` exists, deal the classes to the gas giant slots: ice giants become GS, jovians roll 1D, 1-3 = GM, 4-6 = GL (house). Then roll diameter and mass with the WBH dice for that class. The current class roll (`r <= 2` GS, `r <= 4` GM, else GL) is skipped.

**Effect:** WBH gives a gas giant in about 83% of systems; this gives a jovian in about 4-25% depending on the star, and an ice giant in about 25-35%. Fewer systems offer gas giant refuelling (see "Effects on other features").

### Step 4: filling the slots (`giantPlacement`)

With `giantPlacement: snowline`, item 9 of step 4 (fill the slots at random) changes for gas giants only. Empty orbits are still placed first, and belts and terrestrial planets fill the rest at random as now.

- **Snow line (realism):** `SNOW_LINE_K = 2.7`; snow line AU = 2.7 × √L, with L the luminosity of the group's star or stars (`lumAt`).
- Place jovian giants first, one at a time, each in a random free slot at or beyond the snow line. If none is free, use the outermost free slot.
- **Hot Jupiters (realism):** each jovian has a 1-in-100 chance (`HOT_JUPITER = 0.01`) of taking the innermost free slot instead, logged as a hot Jupiter.
- Then place ice giants the same way, in slots at or beyond the snow line.
- Anomalous slots still never get gas giants placed by this rule.

### Step 7: physical detail (`fiType`, MSPR)

Two new values are computed for every terrestrial world and moon, at the end of `physBody` after `resHab`.

**MSPR** (maximum sustainable population rating, FI p.91), new function `mspr(o, p)` in `wbh-world.js`, stored as `p.mspr`. It's computed whatever the options, because it costs nothing and the review table can show it.

- 0 if Atmosphere is 0-3 or 10-12, or 15 or higher (house for 15+: First In has no unusual or gas-only atmospheres).
- Otherwise start at 9 and add every modifier that fits:

| Condition | Modifier | Source |
|---|---|---|
| Size 2-4 | −1 | FI (2,000-4,000 miles; GT p.123 gives 1 Size = 1,000 miles) |
| Size under 2 | −2 | FI |
| Hydrographics 1-3 or 10 | −1 | FI (1-30% or over 90%) |
| Hydrographics 0 | −2 | FI |
| Atmosphere 4, 5 or 14 (thin, low) | −1 | FI "Thin"; E counted as thin is house |
| Atmosphere 13 (very dense) | −1 | FI |
| Atmosphere 4, 7 or 9 (tainted) | −1 | FI "Polluted" (GT p.123) |
| Mean temperature 304-352 K, or 123-222 K | −1 | House, for FI's Very Hot, Very Cold and Frozen |
| Mean temperature 353 K or more, or under 123 K | −2 | House, for FI's Uninhabitable |

- The temperature bands reuse the band edges in `gasMix`.
- The minimum is 0. Gas giants and belts have no MSPR (`null`).

**First In world type** (FI p.67-69), new function `fiWorldType(o, p)`, stored as `p.fiType` when `fiType` is on. It's a label only and changes no other value. The rules below are house, because First In derives type from size and zone, while this works backwards from WBH codes. Take the first rule that matches:

1. Gas giant → no label.
2. Planetoid belt or Size 0 → `Planetoid`.
3. Atmosphere 0-1: `Icy` if the liquid is `H2O ice` or the mean temperature is under 200 K, otherwise `Rockball`.
4. Atmosphere 11-12 with mean temperature 500 K or more, or a runaway greenhouse (`p.runaway`) → `Greenhouse`.
5. Atmosphere 10 or 15+: check the largest gas in `p.gases`. H2 or He → `Hostile (SG)`; NH3 or CH4 at 10% or more → `Hostile (A)`; N2 → `Hostile (N)`; anything else → `Hostile`.
6. Hydrographics 0-2 → `Desert`.
7. Biomass 1+ and Atmosphere 4-9 → `Garden`.
8. Hydrographics 9-10 → `Ocean`.
9. Otherwise → `Barren` (house: an Earthlike world with water but no life, which First In has no name for).

Show the label in the world table and the mainworld summary. If the label is `Garden` but the habitability rating is 5 or lower, log `World type and habitability disagree: check the rolls`.

### Step 8: mainworld society (`popModel`, `mainworldBy`, `tlFloor`)

**Population** in `stepSocial` (`wbh-social.js`), with `popModel: mspr` (FI p.91):

```
Population = 2D − 2 + popDM + RES_MOD(resources) − max(0, 5 − MSPR), clamped 0-12
```

- `RES_MOD` (house: WBH Resource Rating to FI's resource abundance modifier, FI p.76): 2-3 → −2, 4-5 → −1, 6-8 → 0, 9-10 → +1, 11-12 → +2.
- A mainworld with no MSPR (a gas giant, a belt or the station fallback) uses MSPR 0.
- The result may exceed MSPR, as in First In. The excess is what the TL floor below pays for.
- Log: `Population 2D−2 [2D=<n>] resources <r> (<±m>), MSPR <s> (<−k>) → <pop> (FI p.91)`.

**Mainworld by population** (`mainworldBy: population`, FI p.92). This runs at the start of step 8, before any other social roll:

1. Roll the MSPR population above for every step 6 candidate, and for every other terrestrial world or moon with MSPR 1 or more.
2. The highest result becomes the mainworld. Ties go to a body in `hzBand`, then to the higher habitability rating, then at random.
3. Set `sys.main` to it and run `syncMain`.
4. Keep its rolled population. Discard the others: step 9 rolls secondary populations as now (interpretation, because First In keeps them).
5. Log the full list of rolls and say when the mainworld changed from the step 6 choice.

Not allowed when `keepUWP` applies; the log says so.

**Tech level floor** (FI p.94):

- First In floor: if Population > MSPR, the floor is 6 + ⌊(Population − MSPR) ÷ 2⌋; otherwise 0.
- The combined floor is the higher of the First In floor and the WBH minimum sustainable TL (`p.minTL`, p.133).
- `tlFloor: warn` keeps today's warning, now using the combined floor.
- `tlFloor: raise` sets TL = max(roll, floor) and logs `TL raised from <roll> to <floor>: the population needs it (FI p.94, WBH p.133)`.
- The raise happens before bases and trade codes are worked out, because both depend on TL.

**Published UWPs** (`keepUWP` on, existing UWP): the published Population and TL stand. If Population > MSPR, or TL is below the combined floor, log a note, such as `Population exceeds what the world can feed (MSPR <s>): imports, domes or arcologies`. It doesn't change any digit.

### Step 9: other settled worlds (`secondaryCap`)

With `secondaryCap` on, `stepSecondary` adds a First In cap (FI p.92):

- **Cap:** Population < MSPR + 2 × (mainworld TL − 7), so the largest allowed value is MSPR + 2 × (TL − 7) − 1. A body without an MSPR uses 0.
- Each settled body's population = min(1D roll, the existing WBH limit, the cap).
- A cap below 1 means the body stays unsettled.
- If the mainworld is TL 6 or lower, no secondary world is settled (FI's optional rule; interpretation to apply it whenever the cap is on).
- Log the cap beside the existing limit line.

## Unchanged on purpose

- **Multiplicity.** WBH companion and secondary presence (2D ≥ 10 per position, DM −1 for M dwarfs, +1 for hot stars) already gives about 29% multiple systems for M primaries, 52% for G and K, and 73% for F. Observed rates are about 26%, 45% and 50%. Only the F figure is notably high, so the realism preset drops the F-star DM (Settled questions 3).
- **Terrestrial planet counts, belts, orbit spacing, eccentricity, moons** and all physical rules in step 7.
- **Government, Law, starport, bases, culture.** First In's Political Type and Control Rating use the same dice structure as WBH Government and Law (FI p.93-94), so the WBH codes stay as the record. GT p.123 converts them if a GURPS label is ever wanted.

## Stored data

All new values sit inside the existing `wbh: sys` object (see [01-architecture.md](01-architecture.md#records)), so old saved systems still load. Each field is absent until its step runs.

| Field | Where | Type |
|---|---|---|
| `opts.starMix`, `opts.hzModel`, `opts.giants`, `opts.giantPlacement`, `opts.popModel`, `opts.mainworldBy`, `opts.tlFloor`, `opts.secondaryCap`, `opts.fiType`, `opts.bdPrimaries`, `opts.preset` | draft | string or boolean |
| `sys.counts.ggClass` | step 3 | `{ jovian, ice }` |
| `sys.snowLine` | step 4 | `{ <group label>: AU }` |
| `slot.hotJupiter` | step 4 | boolean |
| `phys.mspr` | step 7 | integer 0-9, or `null` |
| `phys.fiType` | step 7 | string |
| `social.popModel` | step 8 | `'wbh'` or `'mspr'` |
| `social.tlFloor` | step 8 | `{ fi, wbh, raisedFrom }` |
| `obj.social.cap` | step 9 | integer |

## Effects on other features

- **Sector map and PBG** ([03-sector-map-trade.md](03-sector-map-trade.md)): under `giants: real`, most systems show 0 or 1 in the G digit of the PBG.
- **Travel and refuelling** ([05-travel.md](05-travel.md)): fewer gas giant fuel sources. Water worlds, icy moons and belts carry more of the refuelling, so check that the refuelling panel lists them when no gas giant exists.
- **World maps** ([07-world-map.md](07-world-map.md)): many more mainworlds tidally locked to their star. The map generator already handles locked worlds (doc 8, check 6).
- **Trade:** lower average populations under `popModel: mspr` mean more Lo and Ni codes, and fewer Hi and In.
- **Sketch systems:** unaffected, provided the defaults keep the current draw order (see "Rule options"). They never receive the new options.
- **Quick Core mainworlds:** unaffected; they don't use the WBH steps.

## Tests to add

These go in `test/wbh.html`, with a new parameter `&preset=wbh|hybrid|real`. Each must report 0 errors.

1. All existing checks pass under each preset.
2. `phys.mspr` is null or an integer 0-9 on every body, and 0 whenever Atmosphere is 0-3 or 10-12.
3. Under `tlFloor: raise`, the mainworld TL ≥ the combined floor whenever Population > 0.
4. Under `secondaryCap`, every secondary population < MSPR + 2 × (mainworld TL − 7), and there are none when the mainworld TL ≤ 6.
5. `hzBand` returns lo < hi for every group, and no step 6 candidate lies outside its band.
6. **Distribution check** (`&n=2000&preset=real`): primary M share 67-73%, G share 5.5-8.5%. Jovian presence for G primaries 12-18%.
7. **Default parity:** run the full wizard inside `withSeed` with every option at its default, before and after the change, and compare the saved system objects. They must be identical apart from the new `phys.mspr` field. Also check that `test/maps.html` sketch systems keep identical world orbits.

## Settled questions

The user adopted the Hybrid + realism preset on 2026-12-28 ("whatever is more realistic"; `campaign/HOUSE_RULES.md`, HR-5). The former open questions are settled as below. Build them into the preset.

1. **Habitable zone and star temperature: yes.** `hzBand` uses d = √(L ÷ S_eff) AU, where S_eff = S☉ + a·T + b·T² + c·T³ + d·T⁴, T = T_eff − 5,780 K, and T_eff is clamped to 2,600-7,200 K, the range of the fit (Kopparapu et al. 2014, 1 Earth mass). `HZ_EDGES` becomes the coefficient table:

   | Key | Edge | S☉ | a | b | c | d |
   |---|---|---|---|---|---|---|
   | `optimistic.inner` | Recent Venus | 1.776 | 2.136e-4 | 2.533e-8 | −1.332e-11 | −3.097e-15 |
   | `optimistic.outer` | Early Mars | 0.320 | 5.547e-5 | 1.526e-9 | −2.874e-12 | −5.011e-16 |
   | `conservative.inner` | Runaway greenhouse | 1.107 | 1.332e-4 | 1.580e-8 | −8.308e-12 | −1.931e-15 |
   | `conservative.outer` | Maximum greenhouse | 0.356 | 6.171e-5 | 1.698e-9 | −3.198e-12 | −5.575e-16 |

   - The conservative rows were checked against published tables. The optimistic rows are from memory: **check them against the paper before building.** At 5,780 K both sets reproduce the old constants (0.75-1.77 and 0.95-1.67 × √L).
   - T_eff is the temperature of the star (or the brightest star of the group) whose luminosity sets the HZCO. Brown dwarfs and white dwarfs use the clamped value.
   - This replaces the "doesn't shift with star temperature" interpretation in step 4.
2. **Brown dwarf primaries: on in the realism preset, weight 250** (about one brown dwarf for every four stars, the middle of the observed 2:1 to 6:1 range). The Hybrid preset keeps `bdPrimaries` off.
3. **F-star multiplicity: yes.** The realism preset drops the WBH DM+1 for F primaries on the companion and secondary presence rolls (about 52% multiple, observed about 50%). Hotter primaries keep it. New option `fMultDM: wbh | real`, `real` in the realism preset.
4. **Mainworld by population: keep them.** With `mainworldBy: population`, each losing candidate keeps its rolled population as its secondary population (capped by `secondaryCap` if that's on), as First In does. Step 9 skips those bodies. Both presets still choose by habitability.
5. **Unusual atmospheres (house):** subtypes ellipsoid, layered, panthalassic, variable pressure and variable composition get an MSPR computed as if the atmosphere were breathable, then −2 (minimum 0), because some bands or layers may be livable. High radiation, steam and the three dense subtypes stay at 0. This replaces the "15 or higher → 0" rule in step 7 for Atmosphere 15 only; 16+ still gives 0.
