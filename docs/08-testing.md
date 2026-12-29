# 8. Testing and parity checklist

## Test pages

Open these through a local web server (the app uses ES modules, so `file://` won't work):

| Page | What it does |
|---|---|
| `test/wbh.html?n=300` | Runs the full WBH wizard N times. Reports NaN, Infinity, `undefined` or `[object` in any log line, bad UWPs, NaN orbits, bad physical values, moons without orbits, impossible temperatures, stars without mass or luminosity, and crashes. Add `&force=1` to cycle through every peculiar star type. Add `&preset=hybrid` or `&preset=real` to run with those options; it then also checks that MSPR is null or 0-9 (and 0 for Atmosphere 0-3 and 10-12), every body has a world type, every habitable zone band has lo < hi, no candidate lies outside its band, the TL is at least the combined floor, and secondary populations are under the First In cap. With `&preset=real&n=1000` or more it checks the star mix (M V 67-73% and G V 5.5-8.5% of non-brown-dwarf primaries) and jovian presence for G primaries (12-18%; use n=5000, since only about 7% of systems are G). |
| `test/frozen.html` | Checks that editing works on frozen (database snapshot) objects. |
| `test/maps.html?n=40` | Builds N sketch systems (from fixed UWP, PBG and star lines) and N full WBH systems. For every body: jump point, distances and fuel sources. Generates world maps for up to two terrestrial bodies per system (every fourth with method 2). Reports errors, average map time, biome totals, and city and river counts. |
| `test/companion.html` | The Companion rules tests listed below (60 checks: tables, the jump sequence with forced dice, the clock, contacts, ammunition, hazards, animals, and jump sickness counts against an in-memory store). It keeps the app's saved data out of the way by redirecting the app's localStorage keys to memory. |
| `test/econ.html` | The trade economics tests (124 checks), from the invariants below: the Core preset, WTN for the six hand-checked worlds and all 32 District 268 worlds of FT p.131, BTN symmetry, cap and band edges, routes and their gaps (jump-3 only on Feeder+), promotion (a made-up world and the whole Spinward Marches), merge suggestions on the District 268 links and accepting one, Friction bounds and override, the price series stepped lazily, the supply cap, trouble tables, exchange, transfers, loading, options and presets, local money, and render smoke tests. Reads `test/data/spinward-marches.tab` (travellermap.com, 1105). Uses the in-memory store and needs no sign-in. |
| `test/ports.html` | The Starports rules tests (81 checks): the Mertactor example (WTN 4.5, port size 6), allegiance and relation, route minimums and the jump-1 main, volume bands, the book's traffic split (highport 185,000, downport 28,300, each local 2,925 tons a week), no highport, certification (Cr220, five years), the spot inspection, detention days and the advocate, and options off. Uses the in-memory store like `companion.html` and needs no sign-in. |
| `test/vehicles.html` | Vehicles (74 checks), with forced dice: spec 15's tests 1-7 (presets; extra armour equal to TL against under 4D and Stun; the size DM capped at +6; Severity and stacking; Sustained hits on Hull 60 and their reset by repair; head-on collision dice, a quarter for the secured, collisions without the TL armour; cruise range and trip fuel), plus the effects of each location (bands, control DM, armour by facing, lost systems, weapons, fuel leaks running dry on the clock, Hull bumps, 6D at Severity 6), repair and jury-rigging, trips by terrain, towing and aircraft worlds, used-vehicle quirks, detection DMs, carried vehicles in the ship's cargo and monthly costs, and the Vehicles tab clicked through (attack, trip, new vehicle paid by the ship). |
| `test/ship-damage.html` | Ship damage, repair and maintenance (118 checks), with forced dice: spec 13's tests 1-10 (Severity from Effect; stacking, and 6D at Severity 6; Sustained hits at 17 damage on Hull 80, none at 20, back again after repair to 75; High Guard mount rules; rerolls for no jump drive, no weapons and Armour 0; the spare parts table; hull repair stopping when the spares run out, a failure costing an hour and no parts; Cr3,078 maintenance from MCr36.9405, no roll on the first skip, 2D+1 and a Poor Maintenance hit when 1 behind; a jury-rig suspending the Sensors DM−2 for 1D hours; an old ship with `crits` text and no `critHits`), plus the other effects (armour, jump DM and refusal, destroyed and replaced drives, sensor range, cargo from the largest lot, over 5,000 tons, Power Plant Hull +1, fuel tank, spares in cargo, the port bill and rush job, port classes and shipyards, Companion drive damage, the Spot inspection), and the ship sheet clicked through (Damage, Jury-rig, Repair, Repair hull, Buy spares, a port repair with labour and berthing, Set from cost, skipping and paying maintenance, the Repair chooser, the yard visit). Uses the in-memory store. Leaves the test ships on screen to try by hand. |
| `test/combat.html` | The space combat tracker (91 checks), with forced dice: spec 16's tests 1-7 (movement progress and carry-over, fleeing, salvo flight and halving, point defence and the salvo attack, damage multiples and HG immunity, cumulative overloads, writing back to the ship record), the attack, detection, dogfight, boarding, ion and timer rules, and a click-through on the Ship view from Start to End combat. Uses the in-memory store. See [19 Tests](19-space-combat.md#tests). |
| `test/log.html` | The captain's log (45 checks): spec 18's log tests (day ids and the year turn, `chronicle` and sorting, the auto switch, a 168-hour jump across days, money logged once, `edited` and the summary basis, empty days deleted, Markdown export and import round trip and re-import, Claude's pasted notes, the summary prompt), the L11 cap, and the Log view and quick log without signing in. |
| `test/manifest.html` | The passenger list (43 checks), with forced dice: staterooms with crew in two roles and Basic in the hold, baggage, steward levels, booking (one ledger line, one log entry), revival at TL12 and for a non-human at TL11, no lottery stake, two crew sharing a double stateroom (P4), setting down short with a refund, arrivals, P9, an old ship, and booking, revival and disembarking on the Ship view card. |
| `test/lifesupport.html` | Life support stores, HR-8 (66 checks, food score off), with forced dice: capacity and setup, weekly use by class, rations, crowding and biosphere, the weekly tally (part weeks, rounding up, clock backwards), running out and the air plant, buying at A, C, D (supply limit), E and X ports, shortage prices, the hold and cargo space, Cargo hits, the monthly figure with and without HR-8, the clock hook, and the card (setup, buying, rations, option off, a new ship starting full). |
| `test/food.html` | Food score and foraging, HR-10 and HR-9 (66 checks), with forced dice: scores and bands for sample UWPs (gap-fills, the TL cap, zones, Law 9+ variety), the price table and supply by band, buying on Starvation, Scarce and E worlds, plant stores alone, the Common Consumables DMs, the Survival difficulty, gathering, kinds of food, nutrition, meat, water and air, storing foraged food, harmful food hidden until it is eaten, a week open to the air, and the card and Forage dialog (gather, test, collect water, store). `test/lifesupport.html` runs with the food score off. |
| `test/locker.html` | The ship's locker, HR-11 (56 checks), with forced dice: starting points (new and older ships), caps, space, task costs, paying (General then Utility, doubled at Effect −4), restocking by port class and price, extra lockers and the hope chest, and the card and dialogs (set up, issue, a failed check, improvised parts, restock at A and D, fitting a hope chest, the Jack-of-All-Trades limit, option off). |
| `test/chargen.html` | The character creation wizard, stages 1–3b part 2b (1,622 checks; part 2b: the ten CB2 tables valid, Prisoner's 1D/2D shape, two ticked tables picked odd/even, always-on and ticked tables together, doubled and −D3 Benefit rolls, every Ally turned Enemy, a named table's event, a barred career; part 2a: every link names a real assignment and a built table, the six CB1 assignment tables valid, no-career-wide 4–6 split, conditional tables only when ticked and per assignment, 1–3/4/5–6 with two tables picked odd/even, D3 extra Benefit rolls; stage 3b: the seven CB1 career-wide tables complete and valid, the 1D split for Core careers, Army with none, a career-wide Disaster staying in its table, Ship Shares, a Personal Development roll, another assignment's table, Enemy-if-none, Ally-or-Enemy; stage 3a: every SPICA table complete and every entry's effects and skill cells valid 2e skills, the house careers' tables, table choice by link and 1D, Disaster staying in its table, SPICA Life and Unusual Events and the option off, pensions by assignment, Five Ship Shares, Holy Relic, the Companion's age DM, radiation, and the new effects; stage 2: SPICA height, mass, skin, hair and eye rolls including grey, violet and heterochromia, the female offset, ageing looks with active careers and physical skills, family structures, grandparents, siblings, extended family, event conflicts, hooks, family skills against the background allowance, the family and appearance screens, and the options turning their steps off), with forced dice: parsing skill-table cells, gaining skills and specialities, background skills, characteristics and SOC over 15, qualification DMs and chances, the Draft, a full term (basic training, survival, commission, advancement, skill rolls), mishaps and lost Benefit rolls, being forced out, ageing and an ageing crisis, injuries and medical bills, Cash and Benefits, pensions, university and academy, Prisoner parole, the finished record, and a Traveller taken through every screen to a finished sheet. |
| `test/xboat.html` | The Xboat routes tests (57 checks): spec 14 tests 1-6 (metadata XML with offsets and types, MSEC lines with offsets, duplicates either way round, the derived flag and the old boolean, the port size minimum, Replace keeping manual routes, news delay of 40 days on a 5-link chain and 60 with the destination 2 pc off it, separate networks, fewest hops over fewer parsecs, a 5-pc link drawn as too long), and TravellerMap's Spinward Marches metadata (`test/data/spinward-marches-routes.xml`: 127 links, 91 Xboat, none over 4 pc, Regina to Rhylanor connected); the generator (a stop between two key worlds, no Red zone or non-Imperial stops, the key-world options, Keep replacing earlier generated links but not hand-made ones, import Replace keeping generated links, and on the Spinward Marches systems: no link over 4 pc, the same result twice, Regina on it, 80-100 links, at least 50 of the official 84 network hexes, under 3 s). It prints the Spinward Marches comparison as an info line. Uses the in-memory store. |
| `test/xboat-ui.html` | The sector map with the Spinward Marches systems and routes, without signing in (22 checks): routes drawn under the world symbols, the legend and its toggle, the panel's link list and way station tag, the news tool and its highlighted path, adding a link by hand, the Xboat flag choice, the import dialog's Routes tab with its preview, and Generate Xboat routes (banner, preview lines, Keep, Discard). Leaves the map on screen. |
| `test/names.html` | The name generator (171 checks): data shape (150 system names, 23 cultures, four 36-entry d66 tables, no repeats), parity of the defaults with `campaign/NAMES_*.md`, seeding the `names` collection, no used or retired name suggested in 1,000 draws per kind, exhaustion fallbacks and Roman numerals, options (female only, matched cultures, nicknames, one category, the UWP fit), ship types and prefixes, the table patterns at their weights (±3%), edited and damaged database lists. Parity needs the server rooted at the `Traveller` folder (`python app/tools/serve.py`); otherwise it is reported as skipped. |
| `test/names-ui.html` | The name picker in the WBH wizard without signing in: the button, six suggestions, reroll and retire leave the field alone, a tap fills and saves the draft name, the options and editor panels, the kind switch and the saved ship type (11 checks). |

All of them should report **0 errors** (`companion.html`, `ports.html`, `econ.html`, `xboat.html` and `xboat-ui.html`: 0 failed). `wbh.html` now and then flags an impossible temperature (over 3,000 K) for a world very close to its star; that check predates the Companion work, and the realism preset shows it at about the same rate (11 in 5,000 systems), mostly for worlds hugging red dwarfs.

**Default parity for the hybrid and realism options.** When those options were built, a one-off page ran 300 seeded systems through the old and new generator code, both the full wizard and the sketch steps, and found them identical apart from the new `phys.mspr` and `social.popModel` fields. Repeat a check like this whenever a WBH step changes: keep a copy of the old modules, run both inside `withSeed`, and compare the JSON. On a desktop browser a world map takes about 35 ms to generate (without drawing); the flat raster and the globe texture take one to three seconds each.

## Invariants (checked by `test/maps.html`)

- Every jump point distance is a finite number ≥ 0.
- For every pair of bodies: closest ≤ now ≤ farthest (within 1 km), and all three are finite.
- A sketch system built twice from the same hex data has identical world orbits.
- Every world map hex has a known biome and finite temperature and height.
- A populated mainworld with a starport other than X always has the starport on a city.
- World parameters contain no NaN or Infinity.

## Checks worth doing by hand

1. **Transit time:** 1 AU (149.6 Mkm) at 1G is 2 × √(1.496 × 10¹¹ m / 10 m/s²) ≈ 244,600 s ≈ 68 h. At 4G it is half that (34 h).
2. **Core table:** close gas giant (600 Mkm) at 1G ≈ 489,900 s ≈ 136.1 hours, the same as the Transit Times table (Core p.163). This confirms 1G = 10 m/s².
3. **Shadow:** a G2 V star (diameter about 1) has a 139 Mkm (0.93 AU) shadow with the diameter method. A world at 0.62 AU from it must travel about 46 Mkm to clear it, and the panel says "masked by the star".
4. **Moon:** a moon at 384,400 km from a 12,742 km world is inside that world's 1.27 Mkm shadow and must travel about 890,000 km.
5. **Temperature:** a world at 1 AU from a 1.0 L star, with albedo 0.3 and greenhouse 0.5, has a mean of 279 × (0.7 × 1.5)^¼ ≈ 282 K. With tilt 23°, the equator is warmer and the poles colder; the polar summer high is above the winter low.
6. **Locked world:** mean temperature 290 K, airless. The bright side reaches 290 × 2^¼ ≈ 345 K at 15° from the terminator and beyond; the dark side falls to 3 K.
7. **Hex count:** method 1 gives 492 hexes for any world; method 2 for Size 8 gives 642.
8. **Repeatability:** reopen the same world map; it must look identical. Change the UWP and it changes.

## Parity checklist for a rebuild

- [ ] All six collections and every field in [01-architecture.md](01-architecture.md) load and save.
- [ ] FNV-1a, mulberry32, the noise permutation and fBm match exactly (only needed for identical maps).
- [ ] The seeded call order is kept: the same sequence of random draws in the same order (the plates, then interactions, then craters, from the world seed stream; params tilt → plates → PCR).
- [ ] Every formula in documents 2-7, with the same rounding: jump fuel rounds up; distances use the formats in [05-travel.md](05-travel.md#transit-time-core-p163).
- [ ] The rule tables named in the reference code (`GOODS`, `PURCHASE_PCT`, `SALE_PCT`, `PASSAGE`, the WBH star, orbit, size, atmosphere, hydrographics and social tables) are re-entered from the books.
- [ ] Every interpretation in [../DECISIONS.md](../DECISIONS.md), [05-travel.md](05-travel.md#interpretations) and [07-world-map.md](07-world-map.md#interpretations) is either kept or deliberately changed and recorded.
- [ ] The test pages (or their equivalent) pass with 0 errors.

## Companion rules tests (`test/companion.html`)

All 21 are in the page (19 and 20 use the in-memory store). Last run 2026-12-28: 60 passed, 0 failed.

A new page, `test/companion.html`, reports pass and fail counts like the others.

1. `DM(score)` matches Core for 0-15 and gives +4 at 18, +5 at 21, +6 at 24.
2. **Jump sequence:** with forced dice, Ea + Ee = 0 gives a misjump. Ea = −1 with Ee = +2 gives a Bad Jump with no misjump. Both failed gives a Serious Misjump. A distance result below 100 gives precipitation.
3. **Time variance** never gives a duration below 1 h. With 2D + Ee ≥ 12 the duration is exactly 160 h.
4. **Very Bad Jump DM selection** picks the numerically highest applicable DM.
5. **Port law** is never negative. The enforcement and defence bands cover every total from −10 to 30 with no gaps.
6. **`portTrade` off** gives Trade figures identical to today's for the same market.
7. **Extradition:** the book's example (Law 6 and Law 0, 2 parsecs) gives DM+1.
8. **Contacts:** every generated contact has Affinity in 0..6 and Enmity in −6..0, and a value at ±6 is never changed by later specials.
9. **XP costs:** skill levels 0-6 cost 1, 1, 2, 4, 8, 16, 32. Characteristic 9 costs 9 for STR and 18 for INT.
10. **Reload Threshold:** the book's example (semi-automatic pistol, 24 rounds, full-auto, two rows down) gives RT 3. Aimed fire with the same pistol gives RT 1. A 42-round assault rifle counts as +50%.
11. **Gravity type:** Size 0-10 maps as in the table. A WBH world of 1.5 G is High. Below 0.01 G is Microgravity.
12. **Temperature bands:** 283 K (10 °C) is Routine hypothermia. 313 K (40 °C) is Routine heatstroke. 300 K is no danger. 360 K (87 °C) can't be tolerated.
13. **Three Hs:** A867974-C → Habitable; A877974-C → Borderline (taint); X200000-0 → Hazard (Rockball); X8B0000-0 → Hostile.
14. **Clock:** `addHours` rolls 23:00 + 2 h into the next day and day 365 + 24 h into day 1 of the next year; `hoursBetween` inverts it. With `hour` 0 or missing, every body position matches the current code exactly (compare `test/maps.html` output before and after).
15. **Plot decay:** a plot made at 10:00 with `decayAt` 18:00 is fresh at 17:00 and decayed at 18:01.
16. **Animal damage:** 3D−3 against Reduced Damage rolls 3D3−3; 3D+2 against Minimum Damage does exactly 3; a Dispersed creature takes full damage from a blade.
17. **Fight or Flight:** every behaviour in `ANIMAL_BEHAVIOURS` has a `FIGHT_OR_FLIGHT` row, and no plain-number row has its flee number at or above its attack number.
18. **Habitat:** a world with biomass 0 offers no land or water creatures but still offers exotic ones whose habitat matches; a Size 0 / Atmosphere 0 world offers the shade and the death-cloud.
19. **Old data:** a saved character, ship and system from before this change load and save without gaining any field they didn't use.
20. **Jump sickness number:** with forced dice, 2D = 7, END 12 (DM+2) and no PSI gives TN 5. The same roll with END 3 (DM−1) and PSI 11 (DM+1) gives TN 9. Changing END afterwards leaves the stored TN unchanged.
21. **Jump sickness on a normal jump:** with `jumpSickness` on, a jump with no Bad Jump makes exactly two END and two INT checks per character, all against that character's TN. A Bad Jump makes three of each. With `jumpSickness` off, a normal jump makes none.

## Trade economics invariants

From spec 11 §12.7, all in `test/econ.html`. Test 2 covers District 268 and six other worlds, not the whole table. Test 9 is automated for the main District 268 links; the full comparison with the FT p.125 map is written up in [03 §2.4](03-sector-map-trade.md#24-trade-routes-ft_route).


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
