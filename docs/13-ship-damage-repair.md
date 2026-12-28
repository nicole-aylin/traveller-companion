# 13. Ship damage, repair and maintenance (built: index)

**Status: built 2026-12-29.** The specification that was here has been moved into the other documents, as it asked. This page only says where each part went.

It turns the Ship view's free-text damage box, Repair roll and maintenance cost into the Mongoose 2e procedures (Core Rulebook with High Guard): recording damage and critical hits, sustained damage, jury-rigging, proper repairs with spare parts, hull repair, starport repair, and maintenance with the Poor Maintenance table. Core rules, so no option switch. Code: `js/damage.js` (rules) and `js/damage-ui.js` (the card and dialogs), wired into `js/ship.js`, `js/shipx.js` (the Companion jump sequence, Pay one month with escrow) and `js/ports.js` (the Spot inspection).

| Part | Now in |
|---|---|
| Ship fields (`cost`, `spares`, `critHits`, `sustained`, `workshops`, `repairDrones`, `autoRepair`, `lastYard`, weapon `mount`) | [01 Ship](01-architecture.md#ship-ships); the system's `berthing` in [01 System](01-architecture.md#system-systems) |
| §1 Recording damage, critical hits, sustained damage, effects | [02 1. Recording damage](02-crew-ship-dice.md#1-recording-damage) |
| §2 Jury-rigging | [02 2. Jury-rigging](02-crew-ship-dice.md#2-jury-rigging-the-repair-system-action-core-p172) |
| §3 Proper repair, §4 hull repair | [02 3.](02-crew-ship-dice.md#3-proper-repair-of-a-critical-hit-core-p159) and [4.](02-crew-ship-dice.md#4-hull-repair-core-p159) |
| §5 Spare parts and starports | [02 5.](02-crew-ship-dice.md#5-spare-parts-and-starports) |
| §6 Maintenance and Poor Maintenance | [02 6.](02-crew-ship-dice.md#6-maintenance-core-p154-p183) |
| Effects on other features | [02 Effects on other features](02-crew-ship-dice.md#effects-on-other-features), the ship rolls table in [02 Ships](02-crew-ship-dice.md#ships-ship-view) |
| Interpretations 1-13 (now D1-D13, ruling R-3), and D14-D28 added when built (provisional, R-6) | [02 Interpretations: Ship damage and repair](02-crew-ship-dice.md#ship-damage-and-repair) |
| Tests to add | [08 Test pages](08-testing.md#test-pages) (`test/ship-damage.html`; the spec named it `test/ship.html`) |

## Changed from the specification when built

- **The clock.** The campaign hour ([05 §0.2](05-travel.md#02-shared-the-campaign-hour)) already existed, so repairs advance it, with the "Advance the clock" tick box.
- **Berthing** is a weekly fee in Core p.258, not a daily one: port repairs charge the weekly fee ÷ 7 per day (D21). The fee can be rolled and is kept on the system record.
- **Gaps the spec left** are settled as D14-D28: what can be jury-rigged, replacement clearing a hit, fuel in a destroyed tank, ongoing versus one-off effects, the Poor Maintenance fuel leak record, the Spot inspection and jury-rigs, ships with no yard record, failed port repairs, new hits on jury-rigged locations, ships over 5,000 tons, cargo and spares, Hull at Severity 6, port mechanics' DM and Engineer specialities.

## Open questions

1. **Vehicles.** Settled: vehicle records, damage and repair are specified in [15-vehicles.md](15-vehicles.md).
2. **Fleet combat.** HG p.121's fleet Repair System (Crew Skill × 5 minus Severity) is for fleet battles, which the app doesn't run.
3. **Combat rounds.** Leaks "per round", life support "within 1D rounds" and Auto-Repair's extra attempts per round aren't counted: the dialogs show them and the user applies them. The space combat tracker ([16-space-combat-tracker.md](16-space-combat-tracker.md) §3.4) will count them on its round clock.
