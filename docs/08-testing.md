# 8. Testing and parity checklist

## Test pages

Open these through a local web server (the app uses ES modules, so `file://` won't work):

| Page | What it does |
|---|---|
| `test/wbh.html?n=300` | Runs the full WBH wizard N times. Reports NaN, Infinity, `undefined` or `[object` in any log line, bad UWPs, NaN orbits, bad physical values, moons without orbits, impossible temperatures, stars without mass or luminosity, and crashes. Add `&force=1` to cycle through every peculiar star type. |
| `test/frozen.html` | Checks that editing works on frozen (database snapshot) objects. |
| `test/maps.html?n=40` | Builds N sketch systems (from fixed UWP, PBG and star lines) and N full WBH systems. For every body: jump point, distances and fuel sources. Generates world maps for up to two terrestrial bodies per system (every fourth with method 2). Reports errors, average map time, biome totals, and city and river counts. |
| `test/companion.html` | The Companion rules tests listed below (60 checks: tables, the jump sequence with forced dice, the clock, contacts, ammunition, hazards, animals, and jump sickness counts against an in-memory store). It keeps the app's saved data out of the way by redirecting the app's localStorage keys to memory. |

All four should report **0 errors** (`companion.html`: 0 failed). `wbh.html` now and then flags one impossible temperature for a world very close to a bright star; that check predates the Companion work. On a desktop browser a world map takes about 35 ms to generate (without drawing); the flat raster and the globe texture take one to three seconds each.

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
