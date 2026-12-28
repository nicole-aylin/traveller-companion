# 16. Space combat round tracker (built: index)

**Status: built 2026-12-29.** The specification that was here has been moved into [19-space-combat.md](19-space-combat.md), as it asked. This page only says where each part went.

It runs ship-to-ship combat round by round (Core p.164-175 with High Guard). Code: `js/combat.js` (rules) and `js/combat-ui.js` (the screen and dialogs), on the **Space combat** tab of the Ship view (`js/ship.js`).

| Part | Now in |
|---|---|
| §1 The combat record (`combats`) | [19 §1](19-space-combat.md#1-the-combat-record-combats); the collection in [01 Storage and sync](01-architecture.md#storage-and-sync) |
| §2 Setup: ships, detection, starting range, surprise, initiative | [19 §2](19-space-combat.md#2-setup-core-p165-hg-p76-77) |
| §3 The round: manoeuvre, attack, actions, end of round | [19 §3](19-space-combat.md#3-the-round) |
| §4 Missile salvoes | [19 §4](19-space-combat.md#4-missile-and-torpedo-salvoes-core-p172-173-hg-p36-40) |
| §5 Dogfight mode | [19 §5](19-space-combat.md#5-dogfights-core-p174-hg-p103-104) |
| §6 Boarding | [19 §6](19-space-combat.md#6-boarding-core-p175) |
| §7 Ending a combat | [19 §7](19-space-combat.md#7-ending-a-combat) |
| Effects on other features, stored data | [19](19-space-combat.md#effects-on-other-features); weapon `ammo` and `ammoMax` in [01 Ship](01-architecture.md#ship-ships) |
| Tests to add 1-7 | [19 Tests](19-space-combat.md#tests) and [08 Test pages](08-testing.md#test-pages) (`test/combat.html`) |
| Interpretations 1-5 (now SC1-SC5, ruling R-6), and SC6-SC11 added when built | [19 Interpretations](19-space-combat.md#interpretations) |

## Changed from the specification when built

- **Place.** It is the second tab of the Ship view ("Space combat"), not a view of its own, at the user's request. The sheet's Ship actions card has a Space combat button that opens it.
- **Saved ships aren't copied.** The tracker works on the ship record itself, so the Ship sheet is always current; no separate write-back is needed at the end.
- **Time.** The campaign hour existed already, so the tracker moves the clock an hour every 10 rounds (a tick box) and jury-rigs run on that clock (SC3).
- **Dogfights** are one opposed roll per 6-minute round that sets the ±2 for that round, not a separate run of 6-second rounds (SC8).
- **Gaps the spec left** are settled as SC6-SC11: salvo size per mount, ammunition per mount, transponders in detection, sensor DMs in combat checks, point defence from allies.

## Not built

Angle Screens, HG sand canister types, a full Power budget, fragmentation, jumpbreaker and shockwave effects beyond a log note, radiation DMs on large ships, sensor hand-offs, fleet battles, and vehicles in dogfights. See [19 Not built](19-space-combat.md#not-built).
