# System wizard: decisions and reasons

This file records the choices made when building the World Builder's Handbook (WBH) rules into the system wizard. Page numbers are printed WBH pages unless noted.

Most of the wizard follows the book exactly. The decisions below fall into five groups:

1. **Gaps**: the book leaves a value open or says "Referee's choice", and the wizard needs a number.
2. **Breakdowns at extremes**: a formula works for normal worlds but gives impossible results at the edges.
3. **Readings of unclear text**: the printed rule is garbled or ambiguous.
4. **App design**: how the rules are organised and shown.
5. **Hybrid and realism options**: values borrowed from GURPS First In and from astronomy, or invented to join them to WBH.

Every rule decision from groups 1 to 3 is also marked "interpretation" in the wizard's roll log, so you can see where it was used. The wizard's start page lists the main ones.

---

## 1. Gaps in the rules

### Pressure of extremely dense atmospheres
- **Decision:**
  - Corrosive atmospheres listed as "10+ bar" are rolled between 10 and 1,000 bar.
  - Insidious ones are rolled between 10 and 10,000 bar.
  - Gas atmospheres G (100+ bar) and H (1,000+ bar) are rolled up to ten times their minimum.
  - All of these are rolled on a log scale.
- **Why:**
  - The book gives a minimum but no maximum (p.89, 96).
  - It does say only insidious atmospheres go above 1,000 bar, which sets the corrosive limit.
  - A log scale spreads results evenly across the range. A straight roll from 10 to 10,000 would put nine results in ten above 1,000 bar.

### Pressure of Unusual (F) atmospheres
- **Decision:**
  - The three dense types use the pressure range in their names (10-100, 100-1,000 and over 1,000 bar).
  - Every other F type (ellipsoid, high radiation, layered and so on) takes its pressure from a random exotic density, 2D on the exotic subtype scale.
  - Panthalassic worlds are raised to at least 1.0 bar and steam worlds to at least 2.5 bar, the minimums the book sets for them.
- **Why:** The book describes these atmospheres but gives no pressure for most of them (p.96-97). The temperature and habitability rules all need a pressure, so one had to be chosen. A random exotic density gives a believable spread.

### Gas giants and the tidal lock Size DM
- **Decision:** A gas giant counts as Size F (15) for the Size DM on the tidal lock table.
- **Why:**
  - The DM is +Size/3 (p.106), but gas giants have no Size code.
  - F is the largest terrestrial code, so this treats a gas giant as at least as resistant to locking as the biggest rocky world.
  - Using its diameter in Terran units would give absurd DMs (+30 or more).

### Life on worlds outside the habitable zone
- **Decision:**
  - Make one 2D roll for the whole system. On a natural 12, one of those worlds, picked at random, rolls for life normally.
  - The mainworld and habitable-zone worlds always roll for life.
- **Why:**
  - The book says to check the mainworld and habitable-zone worlds, and to make one system-wide check for the rest, with a natural 12 meaning life exists on one of them (p.128).
  - It does not say which world. A random pick is the neutral choice.

### Secondary worlds: dependent or independent
- **Decision:**
  - Every settled secondary world answers to the mainworld (Case 1 government) by default.
  - If the mainworld is balkanised (Government 7), each one is independent on 1D 4+.
  - A world that rolls the Freeport classification becomes independent.
- **Why:**
  - The book leaves this to the Referee and mentions balkanised mainworlds as the case where independence is most likely (p.162).
  - Most settlements in a system are colonies, outposts or bases of the mainworld, so dependence is the sensible default.
  - Freeports are independent by definition.

### Secondary world population
- **Decision:**
  - The population limit is the mainworld's Population − 1D, rolled once per system.
  - Each other body then rolls 1D. On 5-6 it is unsettled; otherwise its Population is that roll, up to the limit.
  - A body whose minimum sustainable TL is higher than the mainworld's TL stays empty.
- **Why:**
  - The book offers this as its example method (p.155) and leaves the details open.
  - The TL rule comes from p.180: settlers cannot survive where their technology cannot keep them alive.

### Freeport tech level
- **Decision:**
  - A freeport rolls its own TL with the Core TL table, treated as having a Class D spaceport.
  - The result is never lower than its minimum sustainable TL.
- **Why:**
  - The book says only that freeport TL is "determined independently" (p.180).
  - The Core table is the standard way to roll a TL.
  - Class D is a typical secondary-world port, so it adds no large bonus or penalty.

### Anomaly stars
- **Decision:** The wizard rolls an ordinary star to sit at the centre and flags the system as an anomaly for you to define.
- **Why:** The book says an anomaly is anything the Referee wants (p.17). The wizard cannot invent it, but it still needs a star to place worlds around.

### Stars inside a nebula
- **Decision:** For a dark nebula or an ionised hydrogen nebula, the wizard rolls a normal star inside it.
- **Why:**
  - Planetary nebulae and supernova remnants have a defined central object (a white dwarf, a pulsar or a black hole).
  - The other two types are clouds the system sits in (p.229-231), so the system still needs a star.

### Star cluster rolls that give another cluster or an anomaly
- **Decision:** These become a brown dwarf.
- **Why:** The book says this for star clusters (p.231). The wizard applies the same rule to an anomaly rolled inside a cluster, to avoid a cluster inside a cluster.

### Anomalous moons
- **Decision:** Not generated.
- **Why:** This is an optional rule (p.77). It adds one rare moon on a 12 per planet and changes little else, so it was left out for now. Add one by hand if you want it.

---

## 2. Where formulas break down at extremes

### Tidal heating cap
- **Decision:**
  - If a moon's tidal heating factor would be more than 1,000, its orbital eccentricity is lowered until the factor is exactly 1,000.
  - The log shows the original figure.
- **Why:**
  - The book's formula gives Io about 101 and Enceladus about 11 (p.126). Those checks confirm the wizard's formula is right.
  - But moons close to a gas giant can roll an eccentricity of 0.05-0.3. One test moon came out at 58,000 K.
  - The book itself says tidal forces circularise orbits over time, and that most locked worlds have near-zero eccentricity.
  - A moon flexed a thousand times harder than Io would not keep that orbit. Lowering the eccentricity keeps the result within the range the book's examples describe.

### Seismic heating cap
- **Decision:**
  - Seismic stress is recorded as rolled.
  - Its effect on temperature, (T⁴ + stress⁴)^¼, counts it as no more than 1,500 K. Worlds that reach the cap are marked molten and have no life.
- **Why:**
  - The tidal stress from a star is Star Mass × Size / (32 × AU³) (p.107).
  - A planet at 0.006 AU from a red dwarf gets a stress over 20,000, which the formula turns into a 20,000 K surface: hotter than the star.
  - The book's examples only cover stresses up to about 100, where the temperature effect is tiny.
  - 1,500 K matches the book's own temperature for magma surfaces (p.225). A world under that stress would be molten, which is the useful result for play.

### Very hot greenhouse cases
- **Decision:**
  - A runaway greenhouse world has its greenhouse factor raised until its mean temperature is at least 354 K.
  - Corrosive and insidious subtypes D and E have theirs raised until the world reaches 500 K.
- **Why:**
  - The book states the outcome: a runaway world "becomes boiling" (p.98), and subtypes D and E are 500 K or hotter (p.89).
  - The temperature, however, comes from the albedo and greenhouse rolls.
  - Raising the greenhouse factor is the one change that reaches the stated temperature without altering the star, the orbit or the surface.

### Magma surfaces
- **Decision:** Young protostar and primordial worlds with magma surfaces get temperatures of at least 1,500 K.
- **Why:** The book says such surfaces are over 1,500 K (p.225). The normal temperature formula, which only counts starlight, would give a much colder result.

### Temperature floor of 3 K
- **Decision:** No temperature goes below 3 K.
- **Why:**
  - Around an old neutron star with almost no light, the formula gives 0 K.
  - Nothing in space is colder than about 3 K, the cosmic background.

### Dead companion stars
- **Decision:**
  - If a dead companion star's progenitor would not have died within the system's age, its progenitor mass is increased (×1.1 at a time) until it would have.
  - A white dwarf's progenitor is capped at 8 solar masses.
  - A pulsar older than 100 Myr becomes a neutron star.
- **Why:**
  - The book rolls the progenitor mass for a dead primary (p.22) but does not say what to do when a companion's rolled progenitor is younger than the system. That would mean a star that died before it could have.
  - Heavier stars burn out faster, so raising the mass is the smallest change that keeps the system consistent.
  - Stars above about 8 solar masses end as neutron stars or black holes, not white dwarfs.
  - The book defines a pulsar as under 100 Myr old (p.228).

### Mainworld fallback
- **Decision:** If no world is in the habitable zone, the mainworld defaults to:
  1. the largest terrestrial planet;
  2. if there is none, the largest moon;
  3. if there is none, a planetoid belt;
  4. if there is none, a Size 0 orbital station at the habitable zone centre.

  If you pick a gas giant yourself, its UWP shows Size 0, Atmosphere 0 and Hydrographics 0, as people would live in orbital habitats.
- **Why:**
  - The book lets the Referee choose any body (p.59), but a UWP needs one.
  - Systems around dead stars often have only gas giants or nothing at all. Without a fallback, the UWP came out as "???".
  - A gas giant has no Size code, so an orbital habitat is the closest thing a UWP can describe.

---

## 3. Readings of unclear text

### Belt bulk
- **Decision:** Bulk = 1D + 2 − (age ÷ 2) + (c-type % ÷ 10), minimum 1.
- **Why:**
  - The formula is printed as "2D2+DMs" (p.73). That is probably a typesetting error.
  - Both of the book's worked examples read "roll + 2" (4 + 2 and 5 + 2; p.74-75).
  - Two low rolls in a row are likely on 1D and unlikely on 2D (about 7%), so 1D+2 fits the examples best.
  - **Uncertain:** if you think the book means 2D+2 or 2D−2, this is a one-line change in `belt()` in `js/wbh-world.js`.

### Very small bodies have no atmosphere
- **Decision:** Bodies smaller than Size 2 (Size 0, 1 and S) get Atmosphere 0.
- **Why:**
  - The Core rule (2D−7+Size) cannot give such bodies an atmosphere in practice.
  - Size 1 worlds are too small to hold one.
  - This also keeps thousands of small moons from rolling on the exotic tables.

### Choice of liquid
- **Decision:**
  - Water is used whenever the mean temperature is 273-373 K and the atmosphere is not exotic, corrosive, insidious or unusual.
  - Otherwise, the liquid is picked at random from the substances that are liquid at that temperature, weighted by the abundance column (p.102).
  - Below every melting point the surface is water ice. Above 1,000 K it is magma.
- **Why:** The book lists the liquids and their abundances but gives no procedure for picking one. Weighting by abundance is what that column seems to be for.

### Geographic factor in temperature swings
- **Decision:** Geographic Factor = (10 − Hydrographics) ÷ 20; if Hydrographics is 2–8, surface distribution 9+ adds 0.1 and 1 or less subtracts 0.1.
- **Why:** This is the book's rule as printed (p.113), checked against the page image on 2026-12-28. It is listed here only because the extracted text loses the formula and the signs.

### Tidal lock: which case to roll
- **Decision:** Only the case with the highest DM is rolled: planet to star, moon to planet, or planet to moon. On a tie, the moon case wins.
- **Why:** This is the book's instruction (p.106), applied literally. Planet-to-moon locks are only checked for moons that are themselves locked, so moons are worked out before their planets.

### Tidal lock side effects
- **Decision:**
  - Any 3:2 or 1:1 lock with tilt over 3° resets tilt to (2D−2)/10.
  - This includes a moon whose slowed day exceeds its orbit and so ends up 1:1 locked.
- **Why:** The book attaches the tilt reset to locks (p.107). A moon that ends up locked by the "day longer than orbit" rule is just as locked as one that rolled 12.

### Gas mixes
- **Decision:**
  - The gas table is rolled repeatedly. Each new gas takes (1D+4)×10 + (d10−5) per cent of what remains, until 95% is filled or six rolls are made.
  - A repeated gas is added to its earlier share.
- **Why:** The book gives the percentage formula and the tables (p.92-93). It does not say how to handle a repeated result or when to stop, so these are the simplest choices.

### Insidious hazards
- **Decision:**
  - Hazards are rolled on the Insidious Atmosphere Hazard table (p.90).
  - Each one gets a severity and persistence roll, with the insidious DM.
  - Subtypes D and E always have a temperature hazard plus one more roll.
- **Why:** This follows the table. The book's own hazard codes are: B biologic, R radioactivity, G gas mix and T temperature.

---

## 4. App design decisions

### Every body gets full detail
- **Decision:** Atmosphere, liquid, rotation, lock, temperature, seismic stress, life, resources and habitability are worked out for every world and moon, not just the mainworld.
- **Why:** This is what you asked for. It also makes other worlds usable as destinations, colonies and mining sites.

### Three rule modules
- **Decision:** The rules are split into three files:
  - `js/wbh.js`: stars, orbits, world counts and sizes.
  - `js/wbh-world.js`: physical detail.
  - `js/wbh-social.js`: society.
- **Why:**
  - The single file had grown past 800 lines and was about to double.
  - The split follows the book's chapters, so a rule is easy to find from its page number.
  - Imports only run one way, so the files cannot depend on each other in a loop.

### Diameters and moon orbits run with the sizes step
- **Decision:** These are worked out at the end of the "Sizes, moons and rings" step, not the physical step.
- **Why:**
  - Moon orbits can turn moons into rings or remove them (p.76). That has to happen before you pick a mainworld, or a chosen moon could vanish.
  - If a chosen mainworld moon would be removed, it is kept and the log says so.

### Mainworld data in two places
- **Decision:**
  - Each body stores its detail in `phys`.
  - The mainworld's detail is also copied to `sys.mw`, under the field names the map already used.
  - Edits on the physical step are written to both.
- **Why:** This kept the map panel and trade screens working without changes. Systems saved before this update still display.

### Sectioned roll logs
- **Decision:** In the physical and secondary-world steps, the log has a collapsible section for each body. The mainworld's section is open by default.
- **Why:**
  - A large system produces up to 900 log lines.
  - Opening one body at a time keeps the page usable, especially on a phone.

### Optional rules as switches
- **Decision:** Each optional rule is a checkbox or menu on the step it affects. The defaults are:

  | Rule | Default | Book page |
  |---|---|---|
  | Unusual column | off | p.15 |
  | Mass and diameter variance | on | p.19 |
  | Peculiar primary | "use as rolled" | p.16 |
  | Very dim stars in close pairs keep their own planets | on | p.38 |
  | Hill sphere method | off | p.40-41 |
  | Runaway greenhouse | on | p.97-98 |
  | Reduced oxygen on young worlds | off | p.81 |
  | Outer-system hydrographics | off | p.101 |

- **Why:**
  - The book marks these rules as optional, so the choice belongs to you.
  - The defaults match the book's standard procedure.
  - The dim-star rule and the runaway greenhouse are on because the book presents them as the normal case.

### Testing
- **Decision:** `app/test/wbh.html` generates large numbers of random systems and reports:
  - any NaN or infinite value;
  - a moon without an orbit;
  - an invalid UWP;
  - a temperature of 0 or over 3,000 K.

  Add `?force=1` to the address to build every system around a peculiar star. Add `&preset=hybrid` or `&preset=real` to run with the hybrid or realism options (see section 5).
- **Why:** Random rolls only rarely hit the special-object rules, so they need to be forced to be tested. The last runs (500 ordinary and 240 peculiar systems) had no errors. The only results over 3,000 K were worlds close to extremely bright O and B stars, which is what the rules give.


### Name generator
- **Decision:** the wizard's system-name field, each body name, the map's system name, character, contact and ship names get a name button that suggests six names. The lists are kept in the campaign database (`names` collection), seeded from the referee's files in `campaign/NAMES_*.md` and editable in the app. The default body names (`A I`, `A II a`) stay, and a new draft still opens unnamed. Details: [docs/01-architecture.md](docs/01-architecture.md#names).
- **Why:**
  - Naming is the referee's choice, so the app suggests and never fills a name by itself.
  - The lists are in the database so every device and player shares them, and so they can be edited in play. The artifact can't read the campaign folder, so the files only provide the defaults (`js/names-data.js`, built by `tools/build_names.py`).
  - Seeding writes only when the server has no document, so a device with an empty offline cache can't wipe lists edited elsewhere.
  - Ship names are picked by type (merchant, naval, pirate…), not guessed from the ship's class: there are too many classes to match reliably.
  - Names already used anywhere in the campaign, and names the referee retires, are never suggested. This does in the app what striking out a name does in the files.
  - Name draws are unseeded and stay out of the roll log, since rerolling names isn't a game roll.

## 5. Hybrid and realism options

These options borrow rules from *GURPS Traveller: First In* (FI, a setting source with a different rules engine) and from published astronomy. They are described in [docs/04-system-generator.md](docs/04-system-generator.md#hybrid-and-realism-options). The campaign uses the Hybrid + realism preset (house rule HR-5). Each decision below is marked "interpretation", "house rule" or "realism" in the log.

### Defaults reproduce the book wizard
- **Decision:** every option defaults to the WBH rule, and with defaults no step makes an extra random draw or changes the draw order. The new MSPR value is computed from values already rolled.
- **Why:** sketch systems for map hexes are rebuilt from a seed every time they are shown, so any change to the draws would move their worlds. A one-off check ran 300 seeded systems through the old and new code (full wizard and sketch steps) and found them identical apart from the new `mspr` and `popModel` fields.

### Realistic values (realism)
- **Decision:** the star mix (`REAL_PRIMARY`, brown dwarfs 250 per 1,000), the gas giant odds (`GIANT_ODDS`), the snow line at 2.7 × √L AU, the 1-in-100 hot Jupiter and the Kopparapu et al. 2014 habitable zone coefficients are approximate published figures, kept in named constants.
- **Why:** they are meant to be corrected without code changes. The habitable zone coefficients were checked against Kopparapu's own 2014 calculator (`hzcalc.py` on his Penn State page, 1 Earth mass rows), which also uses the 2,600-7,200 K range; at 5,780 K they give the familiar 0.75-1.77 and 0.95-1.67 × √L AU.
- **Check:** in 5,000 realism systems the primary was M V in 70.5% of non-brown-dwarf systems and G V in 7.5%, and 13.6% of G-star systems had a jovian (targets 67-73%, 5.5-8.5%, 12-18%).

### Habitable zone luminosity and temperature
- **Decision:** `hzBand` uses the summed luminosity of the group's stars (the HZCO's luminosity, unrounded) and the temperature of the group's brightest star, clamped to 2,600-7,200 K.
- **Why:** the stored HZCO is rounded to three decimals, which collapses to 0 for brown dwarfs and white dwarfs. The clamp keeps the fit inside the range it was made for; brown dwarfs, white dwarfs and black holes use the clamped value.

### Gas giant quantities and classes (house rule)
- **Decision:** jovians 1D 1-3 → 1, 4-5 → 2, 6 → 3; ice giants 1D 1-4 → 1, 5-6 → 2; a jovian is GM on 1D 1-3 and GL on 4-6. The WBH DMs become count changes: −1 jovian for 4+ stars, and −1 per dead star taken from the jovians first.
- **Why:** the observed figures give presence, not counts or sizes. Taking dead-star losses from the largest planets first is a reading of "−1 per dead star".

### MSPR, resources and world types (house rule)
- **Decision:** MSPR follows FI p.91 with these additions: Atmosphere E counts as thin; mean temperature 304-352 K or 123-222 K is −1, and 353 K+ or under 123 K is −2 (the `gasMix` band edges standing in for FI's Very Hot, Very Cold, Frozen and Uninhabitable); unusual atmospheres that may have livable bands or layers (ellipsoid, layered, panthalassic, variable pressure, variable composition) are worked out as breathable, then −2. The WBH Resource rating maps to FI's resource modifier as 2-3 −2, 4-5 −1, 6-8 0, 9-10 +1, 11-12 +2. The FI world type is worked backwards from the WBH codes, with `Barren` for a watered, lifeless world FI has no name for.
- **Why:** FI derives these from its own world-building, which the WBH codes don't map onto exactly.

### TL floor warning with the book options
- **Decision:** the combined First In and WBH floor is used whenever `popModel` is `mspr` or `tlFloor` is `raise`. With both at their defaults, the step keeps the old WBH-only warning.
- **Why:** WBH populations often exceed MSPR, so the First In floor would add warnings to systems built with the book rules alone.

### Mainworld by population
- **Decision:** the bodies that lose keep their rolled populations for step 9 (as FI does), still limited by the WBH limit and the First In cap, and still needing the mainworld's TL to be settled. The option is off in both presets and does nothing when the hex keeps its published UWP.
- **Why:** it can move the mainworld after the physical step, which is surprising, so it stays a choice. Keeping the WBH limit stops a kept population from exceeding what WBH allows the system's other worlds.

### Secondary cap at low TL
- **Decision:** with `secondaryCap` on, no other world is settled when the mainworld is TL 6 or lower.
- **Why:** FI gives this as an optional rule; applying it whenever the cap is on keeps the cap formula (which goes negative below TL 7) meaningful.

### F-star multiplicity
- **Decision:** `fMultDM: real` drops the DM+1 for F-type primaries on the companion and secondary presence rolls; hotter stars keep it.
- **Why:** WBH gives about 73% of F primaries a companion; the observed figure is about 50%, which the roll without the DM gives (about 52%). M, G and K rates already match.


---

## Travel, system maps and world maps

The interpretations used by the travel panel, system map and world map generator are listed with the maths they affect:

- [docs/05-travel.md](docs/05-travel.md#interpretations): positions on circular orbits, the star mass shadow scale, jump point distances, skimming times, and how sketch systems are built for hexes with only a UWP.
- [docs/07-world-map.md](docs/07-world-map.md#interpretations): continents from noise and plates, biome thresholds, seasonal swing, rivers, urbanisation DMs, and city placement.

The full feature documentation, enough to rebuild the app in another language, is in [docs/README.md](docs/README.md).
