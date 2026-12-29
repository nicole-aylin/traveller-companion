# Traveller Companion: feature documentation

This folder describes everything the Traveller Companion app does, and how, in enough detail to rebuild it in another language with the same behaviour. The JavaScript in `app/js/` is the reference implementation. Where these documents and the code disagree, the code is what currently runs, and the difference is a documentation bug.

The app supports a Mongoose Traveller 2nd edition campaign. It runs in a browser (or as a Claude artifact) and keeps its data on the device or in the artifact database.

## The documents

| File | Covers |
|---|---|
| [01-architecture.md](01-architecture.md) | Screens, routing, data storage and sync, every record type and its fields, randomness, UI conventions |
| [02-crew-ship-dice.md](02-crew-ship-dice.md) | Dice and task checks, the roll log, character sheets, ship sheets, finances, ship actions |
| [03-sector-map-trade.md](03-sector-map-trade.md) | The sector hex map, hex distance, quick Core mainworlds, sector import, speculative trade, freight and passengers, Companion and Starports rules, and the Far Trader and Suns of Gold trade economy |
| [04-system-generator.md](04-system-generator.md) | The World Builder's Handbook (WBH) system wizard, step by step |
| [05-travel.md](05-travel.md) | In-system distances, transit times, jump shadows and jump points, refuelling, body positions over time, "sketch" systems |
| [06-system-map.md](06-system-map.md) | The system map drawing |
| [07-world-map.md](07-world-map.md) | The world map generator (terrain, plates, climate, biomes, rivers, cities, starport) and the globe |
| [08-testing.md](08-testing.md) | Test pages, invariants to check, and a parity checklist for a rebuild |
| [09-hybrid-realism.md](09-hybrid-realism.md) | **Built 2026-12-29.** Index stub. The Hybrid (WBH + GURPS First In) and realism options are in [04-system-generator.md](04-system-generator.md#hybrid-and-realism-options), their stored fields in 01, their decisions in [../DECISIONS.md](../DECISIONS.md#5-hybrid-and-realism-options) and their tests in 08 |
| [10-companion-rules.md](10-companion-rules.md) | **Built 2026-12-28.** Index of where the Traveller Companion optional rules now live: jump variance, misjumps and jump sickness on every jump ([05](05-travel.md)); starport detail, law and crime, UWP interpretation ([03](03-sector-map-trade.md)); conditions, transponders, automation, extra characteristics, contacts, experience, ammunition, creatures and encounters ([02](02-crew-ship-dice.md)); environmental hazards ([07](07-world-map.md)); options and record fields ([01](01-architecture.md)) |
| [11-trade-economics.md](11-trade-economics.md) | **Built 2026-12-29.** Index stub. The Far Trader and Suns of Gold trade economy (WTN and BTN, routes, weekly freight and passenger traffic, Friction and trouble, best-deals tables, speculative lots, port operations, headquarters and holdings, local currency, transfers, loans and stocks, trade tags) is in [03](03-sector-map-trade.md#trade-economics-far-trader-and-suns-of-gold), its options and fields in [01](01-architecture.md#trade-economics-rule-options), its invariants in 08 |
| [12-starports.md](12-starports.md) | **Built 2026-12-29.** Index stub. The GURPS Starports rules (port size and traffic, certification, arrest and detention, Imperial relations) are in [03](03-sector-map-trade.md#starports-rules-system-panel) and [02](02-crew-ship-dice.md#starports-rules-ship-and-crew), their options and fields in [01](01-architecture.md#starports-rule-options) |
| [13-ship-damage-repair.md](13-ship-damage-repair.md) | **Built 2026-12-29.** Index stub. Mongoose 2e ship damage and repair (Core with High Guard: critical hits and sustained damage, jury-rigging, proper repairs with spare parts, hull repair, starport repair, maintenance and the Poor Maintenance table) is in [02 Damage, repair and maintenance](02-crew-ship-dice.md#damage-repair-and-maintenance), its fields in 01, the interpretations D1-D28 in 02, the tests in 08 |
| [14-xboat-routes.md](14-xboat-routes.md) | **Built 2026-12-29.** Index stub. Xboat and trade routes on the sector map (generating a network from the systems, import from TravellerMap, drawing, hand editing, the derived Xboat flag, the news-delay tool) are in [03](03-sector-map-trade.md#xboat-and-other-routes), the `routes` record in 01, the interpretations X1-X8 in 03, the tests in 08 |
| [15-vehicles.md](15-vehicles.md) | **Built 2026-12-29.** The Vehicles tab of the Ship view: vehicle records (Core with the Vehicle Handbook's general rules): presets, movement and trips, vehicle actions and combat, critical hits, collisions, repair, maintenance, used vehicles |
| [16-space-combat-tracker.md](16-space-combat-tracker.md) | **Built 2026-12-29.** Index stub. The space combat tracker is in [19-space-combat.md](19-space-combat.md) |
| [17-name-generator.md](17-name-generator.md) | **Built 2026-12-29.** Index stub. The random name generator for star systems and bodies, NPCs and contacts, and ships (lists in the campaign database, a name button on the WBH wizard and every other name field) is in [01 Names](01-architecture.md#names) |
| [18-captains-log.md](18-captains-log.md) | **Built 2026-12-29.** Index stub. The captain's log and passenger list are in [20-captains-log.md](20-captains-log.md) |
| [19-space-combat.md](19-space-combat.md) | The space combat tracker on the Ship view's second tab (Core with High Guard): detection, initiative, per-pair ranges and Thrust, attacks and reactions, missile and torpedo salvoes, the actions step, dogfights, boarding, ending a combat |
| [20-captains-log.md](20-captains-log.md) | The captain's log (the Log view: one page per campaign day, the user's notes, entries the app records from jumps, moves, damage, repairs, passengers, cargo, money, fuel, crew, conditions, combat and the clock, Claude's day summaries and pasted notes, Markdown export and import) and the passenger list on the ship (booking with fares, baggage, stewards, arrival, disembarking, revival, the low lottery) |
| [21-character-creation.md](21-character-creation.md) | Character creation wizard. **All stages built 2026-12-29:** the Core rules from characteristics to a finished Crew sheet (careers, terms, events, ageing, mustering out), SPICA appearance (with ageing looks) and family background, the five HR-12 house careers with SPICA Life Events, the CB1 career-wide mishap and event tables, and the CB1, CB2 and CB3 assignment tables with their conditions, and SPICA Licensed Physicians. stage 4's Connections rule, Companion contact ratings, anagathics, Enter and Choose roll modes and the optional SPICA injury and 2D benefit tables. No aliens (the player's decision); interpretations CG1-CG12, PF1-PF4, FM1-FM4, SP1-SP33 |
| [22-life-support.md](22-life-support.md) | **Built 2026-12-29.** Life support stores (house rule HR-8): LSU on the Ship sheet, used by the week on the campaign clock, bought at starports by class, crowding, half rations, running out and the air plant, stores in the hold and Cargo hits; interpretations LS1-LS11 |
| [23-food-and-foraging.md](23-food-and-foraging.md) | **Built 2026-12-29.** The food availability score (HR-10: food band on the system panel, food prices, supply and variety when buying stores, plant stores alone, the Common Consumables DM) and foraging (HR-9: the Forage dialog, kinds of food and testing, water, open air); interpretations FS1-FS2, F1-F6 |
| [24-ships-locker.md](24-ships-locker.md) | **Built 2026-12-29.** The ship's locker (HR-11, General and Utility only): points set from the ship's price, used on tasks by difficulty, restocked at ports, extra lockers and the hope chest; interpretations LK1-LK6 |
| [../DECISIONS.md](../DECISIONS.md) | Every place where the WBH rules were interpreted, and why |

## Conventions

- **Page references** are printed page numbers: "Core p.157" is the Core Rulebook, "WBH p.18" the World Builder's Handbook, "Companion p.155" the Traveller Companion, "HG" High Guard, "FI p.91" GURPS Traveller: First In, "GT p.123" GURPS Traveller 2nd edition, "Starports p.58" GURPS Traveller: Starports, "FT p.24" GURPS Traveller: Far Trader, "SoG p.13" Stars Without Number: Suns of Gold, "CB1"–"CB3" SPICA Career Books 1–3. The rule tables themselves are not copied into these documents. A rebuild needs the books, and the reference code names the constant that holds each table.
- **Interpretation** marks a choice the books leave open. These are also listed in `DECISIONS.md` (WBH generator) or in the "Interpretations" section of each document (travel and maps).
- **Units**: distances in km unless stated; 1 AU = 149,597,870.7 km; the Sun's diameter is 1,392,700 km; 1G = 10 m/s² (the Core Transit Times table uses 10); temperatures in kelvin.
- **Dice**: `2D` is two six-sided dice summed; `D3` is a three-sided die (1D halved, rounded up); `D66` is two dice read as tens and units; `d10` and `d100` are ten- and hundred-sided dice; `D2` is 1 or 2.

## What a rebuild must reproduce exactly

Most results are random, so two builds won't produce the same rolls. Three things must match exactly, because they are derived from stored data and users will notice if they change:

1. **Formulas**: everything written as a formula here (transit time, jump fuel, temperature, distances).
2. **Seeded results**: sketch systems, body positions on a date, and world maps are seeded from the hex's data (see [01-architecture.md](01-architecture.md#randomness)). A rebuild that copies the hash, the generator and the call order exactly will draw identical maps. A rebuild that doesn't will draw different but equally valid ones. Decide which you need before you start.
3. **Stored data shapes**: the record fields in [01-architecture.md](01-architecture.md#records), so existing saved data loads.
