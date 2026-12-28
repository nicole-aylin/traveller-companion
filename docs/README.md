# Traveller Companion: feature documentation

This folder describes everything the Traveller Companion app does, and how, in enough detail to rebuild it in another language with the same behaviour. The JavaScript in `app/js/` is the reference implementation. Where these documents and the code disagree, the code is what currently runs, and the difference is a documentation bug.

The app supports a Mongoose Traveller 2nd edition campaign. It runs in a browser (or as a Claude artifact) and keeps its data on the device or in the artifact database.

## The documents

| File | Covers |
|---|---|
| [01-architecture.md](01-architecture.md) | Screens, routing, data storage and sync, every record type and its fields, randomness, UI conventions |
| [02-crew-ship-dice.md](02-crew-ship-dice.md) | Dice and task checks, the roll log, character sheets, ship sheets, finances, ship actions |
| [03-sector-map-trade.md](03-sector-map-trade.md) | The sector hex map, hex distance, quick Core mainworlds, sector import, speculative trade, freight and passengers |
| [04-system-generator.md](04-system-generator.md) | The World Builder's Handbook (WBH) system wizard, step by step |
| [05-travel.md](05-travel.md) | In-system distances, transit times, jump shadows and jump points, refuelling, body positions over time, "sketch" systems |
| [06-system-map.md](06-system-map.md) | The system map drawing |
| [07-world-map.md](07-world-map.md) | The world map generator (terrain, plates, climate, biomes, rivers, cities, starport) and the globe |
| [08-testing.md](08-testing.md) | Test pages, invariants to check, and a parity checklist for a rebuild |
| [09-hybrid-realism.md](09-hybrid-realism.md) | **Specification, not yet built:** Hybrid (WBH + GURPS First In) and realism options for the system wizard |
| [10-companion-rules.md](10-companion-rules.md) | **Built 2026-12-28.** Index of where the Traveller Companion optional rules now live: jump variance, misjumps and jump sickness on every jump ([05](05-travel.md)); starport detail, law and crime, UWP interpretation ([03](03-sector-map-trade.md)); conditions, transponders, automation, extra characteristics, contacts, experience, ammunition, creatures and encounters ([02](02-crew-ship-dice.md)); environmental hazards ([07](07-world-map.md)); options and record fields ([01](01-architecture.md)) |
| [11-trade-economics.md](11-trade-economics.md) | **Specification, not yet built:** a trade economy from GURPS Far Trader (world and bilateral trade numbers, trade routes, freight and passenger traffic with weekly prices, speculative lots, exchange rates and money transfers, loans, port operations) and Suns of Gold (Friction, trouble checks, best-deals tables, supply caps, headquarters, factors and holdings, local currency, trade tags) on top of the Core trade rules |
| [12-starports.md](12-starports.md) | **Specification, not yet built:** from GURPS Traveller: Starports: port size and trade volume, highport and downport traffic and ships served, ship certification, arrest and detention, and the world's relationship with the Imperium |
| [13-ship-damage-repair.md](13-ship-damage-repair.md) | **Specification, not yet built:** Mongoose 2e ship damage and repair (Core with High Guard): critical hits and sustained damage, jury-rigging, proper repairs with spare parts, hull repair, starport repair, maintenance and the Poor Maintenance table |
| [14-xboat-routes.md](14-xboat-routes.md) | **Specification, not yet built:** Xboat and trade routes on the sector map: import from TravellerMap, drawing, hand editing, the derived Xboat flag, and a news-delay tool |
| [15-vehicles.md](15-vehicles.md) | **Specification, not yet built:** vehicle records (Core with the Vehicle Handbook's general rules): presets, movement and trips, vehicle actions and combat, critical hits, collisions, repair, maintenance, used vehicles |
| [16-space-combat-tracker.md](16-space-combat-tracker.md) | **Specification, not yet built:** a round-by-round space combat tracker (Core with High Guard): detection, initiative, per-pair ranges and Thrust, attacks and reactions, missile salvoes, actions, dogfights, boarding |
| [../DECISIONS.md](../DECISIONS.md) | Every place where the WBH rules were interpreted, and why |

## Conventions

- **Page references** are printed page numbers: "Core p.157" is the Core Rulebook, "WBH p.18" the World Builder's Handbook, "Companion p.155" the Traveller Companion, "HG" High Guard, "FI p.91" GURPS Traveller: First In, "GT p.123" GURPS Traveller 2nd edition, "Starports p.58" GURPS Traveller: Starports. The rule tables themselves are not copied into these documents. A rebuild needs the books, and the reference code names the constant that holds each table.
- **Interpretation** marks a choice the books leave open. These are also listed in `DECISIONS.md` (WBH generator) or in the "Interpretations" section of each document (travel and maps).
- **Units**: distances in km unless stated; 1 AU = 149,597,870.7 km; the Sun's diameter is 1,392,700 km; 1G = 10 m/s² (the Core Transit Times table uses 10); temperatures in kelvin.
- **Dice**: `2D` is two six-sided dice summed; `D3` is a three-sided die (1D halved, rounded up); `D66` is two dice read as tens and units; `d10` and `d100` are ten- and hundred-sided dice; `D2` is 1 or 2.

## What a rebuild must reproduce exactly

Most results are random, so two builds won't produce the same rolls. Three things must match exactly, because they are derived from stored data and users will notice if they change:

1. **Formulas**: everything written as a formula here (transit time, jump fuel, temperature, distances).
2. **Seeded results**: sketch systems, body positions on a date, and world maps are seeded from the hex's data (see [01-architecture.md](01-architecture.md#randomness)). A rebuild that copies the hash, the generator and the call order exactly will draw identical maps. A rebuild that doesn't will draw different but equally valid ones. Decide which you need before you start.
3. **Stored data shapes**: the record fields in [01-architecture.md](01-architecture.md#records), so existing saved data loads.
