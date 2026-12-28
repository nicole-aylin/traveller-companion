# 18. Captain's log and passenger list (built: index)

**Status: built 2026-12-29.** The specification that was here has been moved into [20-captains-log.md](20-captains-log.md), which describes what was built. This page only says where each part went.

Code: `js/log.js` and `js/log-ui.js` (the Log view, `#log`, the sixth view), `js/manifest.js` and `js/manifest-ui.js` (the passenger list, on the Ship view's Staterooms, berths and passengers card).

| Part | Now in |
|---|---|
| §1 The log record (`log`) | [20 §1](20-captains-log.md#1-the-log-record-log); the collection and `meta/log` in [01 Storage and sync](01-architecture.md#storage-and-sync) |
| §2 The Log view and the quick log | [20 §2](20-captains-log.md#2-the-log-view-log); the route in [01 Screens and routing](01-architecture.md#screens-and-routing) |
| §3-4 What the app records, the hooks | [20 §3-4](20-captains-log.md#4-hooks-where-entries-come-from), as built, with the hooks left out |
| §5 Claude and the log | [20 §5](20-captains-log.md#5-claude-and-the-log) |
| §6 Export and import format | [20 §6](20-captains-log.md#6-export-and-import-format) |
| §7 The passenger list | [20 §7](20-captains-log.md#7-the-passenger-list-shipmanifest); the card in [02 Ship design details](02-crew-ship-dice.md#ship-design-details); the `manifest` field in [01 Ship](01-architecture.md#ship-ships) |
| §8-9 Effects and code | [20 §8-9](20-captains-log.md#8-effects-on-other-features) |
| §10 Tests | [20 §10](20-captains-log.md#10-tests) and [08 Test pages](08-testing.md#test-pages) (`test/log.html`, `test/manifest.html`) |
| Interpretations L1-L12, P1-P12 | [20 Interpretations](20-captains-log.md#interpretations), with P13 added when built; the passenger ones are ruling R-7 |

## Changed from the specification when built

- **Doc layout.** The spec asked for its parts to be spread over 01, 02 and the feature docs. As with the space combat tracker (16 → 19), they are kept together in one document, 20, with short pointers in 01, 02 and 08.
- **Hooks left out:** `encounter` (no "accept" step to hang it on), refuelling in the system travel panel, a condition's end and wounds, vehicle combat and hits inside the space combat tracker. See [20 §4](20-captains-log.md#4-hooks-where-entries-come-from).
- **Summary context** uses the ship's state when the button is pressed (the app keeps no history of the ship).
- **Booking** uses the Core fares (editable) and the Core traffic roll; the Far Trader traffic tables have no Book button. Passenger rows show their destination instead of being regrouped by it.
- **P13** (added): Broker and Streetwise use INT, Carouse SOC, to find passengers.
