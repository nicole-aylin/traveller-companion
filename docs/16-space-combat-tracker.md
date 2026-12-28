# 16. Space combat round tracker (specification)

**Status: specification, not yet built.** Nothing in this document is in `app/js/` yet. It needs ship damage and critical hits ([02 Damage, repair and maintenance](02-crew-ship-dice.md#damage-repair-and-maintenance), built 2026-12-29 from spec 13) and works best with the campaign hour of [10](05-travel.md#02-shared-the-campaign-hour) §0.2. When it is built:

- move its sections into a new screen document for the Combat view;
- add the `combats` record to [01-architecture.md](01-architecture.md#records);
- move its interpretations into that document, marked "interpretation";
- delete it here.

This adds a **Combat** view that runs ship-to-ship combat round by round: detection, initiative, range bands between every pair of ships, Thrust allocation, attacks and reactions, missile salvoes in flight, the actions step, dogfights and boarding. It follows the **Core space combat rules** (Core p.164-175) with **High Guard** additions (HG; summarised in `campaign/MECHANICS.md` §6), and it writes damage to the player ship through the damage dialogs of [02](02-crew-ship-dice.md#damage-repair-and-maintenance).

It closes open question 3 of [13-ship-damage-repair.md](13-ship-damage-repair.md#open-questions): leaks per round, "life support fails in 1D rounds" and jury-rig durations are now counted on the combat clock. Fleet battles (HG p.105-124) are left out.

## Conventions

- **Page references** are printed pages: "Core p.166" is the Core Rulebook, "HG p.37" High Guard. Printed page = PDF page − 1.
- **Interpretation** marks a choice the books leave open, listed under [Interpretations](#interpretations), and its log line says "interpretation".
- **The referee is the user.** The tracker proposes rolls and DMs and the user confirms them; every number can be edited before applying, as in the task dialog ([02](02-crew-ship-dice.md#task-checks-core-p59-62)).
- **NPCs without sheets** roll with a crew skill level set on their ship card (default 1) and characteristic DM+0 (R-4 for "average", with the skill the situation implies).

## 1. The combat record (`combats`)

```
{ id, name, startedAt (campaign stamp), round: 1, step: 'setup' | 'manoeuvre' | 'attack' | 'actions' | 'ended',
  ships: [ CombatShip ], ranges: { 'idA|idB': { band, progress } },
  salvoes: [ Salvo ], dogfights: [ { ships: [idA, idB], round, lastWinner, lastMargin } ],
  boarding: [ Boarding ], timers: [ { label, ship, at round, effect } ], log: [ … ] }

CombatShip:
{ id, shipId | null,              // a saved ship, or an NPC ship that lives only in this record
  name, side: 'A' | 'B' | …, tons, tl, hull: { max, cur }, armour, reflec,
  thrust, power, sensors: { grade, dm }, stealth: 0 | −2 | −4 | −6,
  computer: { bandwidth }, software: [ … ],    // Fire Control, Evade, Auto-Repair, Battle System, EW, Launch Solution…
  weapons: [ { id, mount, name, count, damage, range, dm, traits, ammo, ammoMax, gunner } ],
  screens: [ … ], pd: [ { type, intercept } ],
  crew: [ { charId | null, skill, duty, station } ],  // duty: pilot | captain | engineer | sensop | gunner | marine | passenger
  npcSkill: 1,
  initiative, initBonusNext, surprised,
  detected: { <shipId>: true },                // which ships this one has a fix on
  locks: [ <shipId> ],                         // sensor locks it holds
  thrustUsed: { move, manoeuvre, evasive },    // this round
  overload: { drive: n, plant: n },            // attempts this battle (cumulative DM−2)
  aid: { gunners: chainDM | null },
  status: 'active' | 'fled' | 'jumped' | 'surrendered' | 'wrecked' | 'boarded' }

Salvo:
{ id, from, to, type: 'standard' | …, count, thrust, smart: true, tl, launchedRound, launchBand,
  roundsLeft, roundsFlown, detected: { <shipId>: true }, ewThisRound: false }
```

A saved ship's damage, ammunition and fuel are read from its record when the combat starts and written back by **Apply** in each dialog, so the Ship view stays current. NPC ships are only in the combat record; at the end they can be discarded or saved as ships (a prize, a wreck).

## 2. Setup

1. **Add ships:** pick saved ships, or add an NPC ship from a quick form (name, tons, TL, hull, armour, Thrust, sensors, weapons, crew skill). Each ship gets a side.
2. **Detection** (HG p.76-77): for each pair on opposite sides, a "Detect" roll: Average (8+) Electronics (sensors), EDU, with the Initial Detection DMs (TL difference, active sensors, Thrust in use, power plant, transponder +6, extended array, stealth). Success sets `detected`. A ship can only attack, lock or launch at ships it has detected.
3. **Starting range** for each pair: typed by the user, or from how the encounter began (default Very Long; Core p.165: most encounters start at Very Long or Distant).
4. **Surprise:** tick for any ship surprised (Core p.165). It takes no actions in round 1.
5. **Initiative** for each ship: 2D + pilot's Pilot + Thrust, + the captain's Tactics (naval) Effect (+ Battle System score, HG p.74). Ties go to the higher Thrust, then a reroll (interpretation).

**Start** sets round 1, step Manoeuvre.

## 3. The round

The header shows the round, the elapsed time (6 minutes a round), the step, and the initiative order. Each step lists the ships in initiative order; the user works through them and presses **Next step**.

### 3.1 Manoeuvre step (Core p.165-166)

For each ship, the pilot allocates its **Thrust** (current Thrust: base, minus M-Drive critical effects from [02 1.3](02-crew-ship-dice.md#13-critical-hit-effects-crit_effects-core-p170), plus 1 if an Overload Drive succeeded last round):

- **Movement** against one or more opponents: each Thrust point is put towards closing or opening the range to a chosen ship.
- **Combat manoeuvres**, 1 Thrust each, each at most once: **Aid gunners** (a Pilot check that starts a task chain for this ship's gunners this round), **Docking** (Pilot check; opposed, at DM−2 for the docking ship, if the other doesn't want it).
- **Held for evasion:** everything left is the Evasive Action pool for this round.

**Range change** (`SHIP_MOVEMENT`: Thrust to move one band from Adjacent → Distant: 1, 1, 2, 5, 10, 25, 50). For each pair, once both ships have allocated:

- both closing: their movement Thrust towards each other is added;
- one closing, one opening: the lower is subtracted from the higher, in the direction of the higher;
- the net goes into `progress` for that pair. Each time `progress` reaches the Thrust needed to leave the current band (in that direction), the band changes and the excess carries over (Core p.166: Thrust can be spent over several rounds).

Ranges between ships are tracked **per pair** and don't have to be geometrically consistent (interpretation: the books only use range bands between pairs). When a pair reaches **Close or Adjacent**, the tracker offers dogfight mode (§5).

### 3.2 Attack step (Core p.166-168; HG)

First, **salvoes arriving this round** (§4) attack, in initiative order of the firing ship. Then each ship fires, in initiative order. For each weapon (or linked group in one turret):

1. **Target:** a detected ship within the weapon's range band. A turret with mixed weapons fires one type per round.
2. **Defender's reactions**, offered before the roll: **Evasive Action** (spend 1 from the pool: DM − pilot's Pilot skill on this attack); and against lasers, **Disperse Sand** (Gunner (turret): +1D + Effect armour against this attack, uses a canister; linked sandcasters +1 each).
3. **Attack roll:** 2D + Gunner + DEX DM, with DMs filled in: range (Short +1, Long −2, Very Long −4, Distant −6), pulse laser +2, beam laser +4 (barbettes the same), target tons +1 per 1,000 (max +6), Fire Control or Advanced Fire Control (not both), sensor lock +2, Aid gunners chain DM, evasion, dogfight ±2, critical-hit DMs (Bridge, Sensors, Weapon), radiation DM on large ships (HG p.31), and the pilot's DM−2 if the pilot fires.
4. **Damage:** dice + Effect + linked weapons (+1 per damage die per extra weapon) − armour (− Reflec +3 against lasers, − sand). **× damage multiple** (barbette 3, small bay 10, medium 20, large 100, spinal 1,000). **Angle Screens** (HG p.41) is offered for screens against the right weapons, after armour.
5. **Ion weapons** (HG p.30) reduce Power instead (a timer until the target's next actions; D3 rounds on Effect 6+).
6. **Apply:** opens the [02 1.1](02-crew-ship-dice.md#11-the-damage-dialog-core-p168-169-hg-p27) Damage dialog for that ship with the damage, Effect and mount filled in, so critical hits, HG large-ship immunity and sustained damage are handled there. For an NPC ship the same dialog runs on the combat record.

Missile racks and torpedo launchers create a **salvo** (§4) instead of rolling.

### 3.3 Actions step (Core p.171-172)

Each crew member makes one action for their duty. The tracker lists the actions for each duty, with the check filled in:

| Duty | Action | Check |
|---|---|---|
| Captain | Improve Initiative | Leadership; Effect (even negative) to next round's Initiative |
| Engineer | Jump | The Companion jump sequence ([10](10-companion-rules.md) §1), both checks one level harder, 1D minutes |
| Engineer | Offline System | Engineer (power), 1 round, EDU; frees Power from next round |
| Engineer | Overload Drive | Difficult (10+) Engineer (m-drive), INT; +1 Thrust next round; Effect ≤ −6: M-Drive Severity 1; cumulative DM−2 |
| Engineer | Overload Plant | Difficult (10+) Engineer (power), INT; +10% Power next round; Effect ≤ −6: Power Plant Severity 1; cumulative DM−2 |
| Engineer | Repair System | [02 2.](02-crew-ship-dice.md#2-jury-rigging-the-repair-system-action-core-p172) (jury-rig), including repair drones and Auto-Repair |
| Gunner | Reload Turret | Turret can't attack this round |
| Sensop | Sensor Lock | Electronics (sensors); DM+2 to this ship's attacks on that target until broken |
| Sensop | Electronic Warfare | Opposed Electronics (comms) to jam, or (sensors) to break a lock; or against a salvo (§4) |
| Sensop | Reacquire | HG stealth reacquisition, after the range opened by a band |
| Marine | Boarding Action | Only at Adjacent (§6) |
| Any | Reassignment | Change duty from next round |

Gunners whose weapon fired or made point defence this round have already acted.

### 3.4 End of round

- The clock advances 6 minutes (10 §0.2; or the elapsed time is only shown until §0.2 is built).
- Salvo flight times count down (§4).
- **Timers** run: jury-rigs (1D hours = 10 × 1D rounds, interpretation), fuel leaks, "life support fails in 1D rounds", Ion Power loss, the HG Crew critical "1D hours". When one runs out the tracker says so and applies what it can.
- Thrust pools reset; `initBonusNext` becomes this round's bonus and clears.
- Ships that have fled beyond Distant of every enemy, or jumped, leave the combat.

## 4. Missile salvoes (Core p.172-173; HG p.36-40)

- **Launch:** all missiles one ship fires at one target in a round form one salvo (a salvo per missile type). Launching needs the target detected. No Smart trait at Adjacent or Close.
- **Flight time** by the launch range and missile Thrust (`MISSILE_FLIGHT`): standard (Thrust 10) Medium or less immediate, Long 1, Very Long 4, Distant 10; HG Thrust 6 / 12 / 15 columns for its variant missiles. Torpedoes use their own Thrust. Every salvo **halves every full 5 rounds** in flight (HG p.37), except torpedoes and long-range missiles. Core's rule that a missile is inert after 10 rounds applies only to standard Core missiles (interpretation 4).
- **Detecting a launch:** each other ship's sensop may roll at once: Routine (6+) Electronics (sensors), Average (8+) if the launcher is undetected, DM+1 per full 10 missiles (max +6). Undetected salvoes can be rolled for again at the start of each round (Average 8+).
- **Countermeasures** while in flight: Electronic Warfare in the actions step (Difficult (10+) Electronics (sensors); Effect missiles removed; once per salvo per round; Broad Spectrum EW does one free attempt); **Flee** (opening range doesn't outrun missiles but delays them: each band opened adds the flight time difference, interpretation); fighters with a higher Thrust can intercept in flight (HG p.104).
- **Arrival** (attack step): first **point defence**: each laser turret not used to attack makes Gunner (turret), Effect missiles removed (DM+1 double, +2 triple turret); point-defence batteries remove their Intercept (HG p.40). Then the **attack**: 2D + 1 per missile left, + Smart (missile or ship TL vs target TL, min +1, max +6), + Launch Solution, − evasion, DM−2 if launched at Distant; no Gunner or range DMs. **Damage:** one missile's damage − armour, **× Effect**, the Effect capped at the missiles left.
- **HG warheads:** multi-warhead (× 3 missiles before the attack, DM−2 to point defence), fragmentation (attacks up to three others within Adjacent), ion, nuclear (Radiation), jumpbreaker (DM−8 to jump this round and next), shockwave (no sand for the target this round and next) and the rest as HG p.36-40.

The salvo list shows each salvo's launcher, target, count, rounds to impact and who has detected it.

## 5. Dogfight mode (Core p.174; HG p.103-104)

When a pair reaches Close or Adjacent and either ship wants to fight there, the tracker opens a dogfight sub-tracker with **6-second rounds**. It's resolved in full before the space combat round continues (Core p.174).

- **Each round:** opposed Pilot checks, DM −1 for 50 tons or more, −2 for 100 tons, −1 more per further 100 tons, −1 per extra enemy, +1 per Thrust committed; the previous round's winner adds the previous margin. Vehicles in the fight use [15](15-vehicles.md) §3, and spacecraft take DM−2 against them.
- **Winner** chooses the fire arcs, DM+2 to attacks; loser DM−2. A draw: no fixed-mount fire.
- **Attacks** are resolved as §3.2 with personal-scale timing (one attack per weapon per round). Ships outside the dogfight firing in take DM−4 (HG p.104).
- **Leaving:** needs more Thrust than the enemy, or the enemy's consent.

## 6. Boarding (Core p.175; HG p.125-134)

At Adjacent, after Docking or with a breaching tube, a ship's marines can start a boarding action:

- **Core resolution** after 2D rounds: both sides 2D + DMs (superior armour +1, weaponry +1, skills and tactics +2, numbers +1 or vastly superior +3; defender with no marines on duty −2). Attacker − defender on `BOARDING_RESULT` (Core p.175): −7 or less soundly defeated (counter-boarding at DM+4); −4 to −6 defeated; −1 to −3, 0, 1 to 3 fighting continues in 1D rounds (with DM+2 to the side ahead and 2D Hull to the boarded ship on ±1 to 3); 4 to 6 success, 1D damage ignoring armour, control after 2D rounds; 7+ immediate control.
- **HG details** offered as tools: tumbling (start, cancel, ramming to stop), forced entry (Mechanic checks and the Resilience table; cutting tools), the boarding weapon and armour DMs, and missed shots.
- "Fighting continues" can switch to ground-scale combat in the normal combat tools.

## 7. Ending a combat

**End combat** lists each ship's state and writes the player ships back: Hull, critical hits (already written by the damage dialogs), ammunition and missiles used, fuel, and a ledger line for the canisters and missiles spent at their refill prices. NPC ships can be saved as ships or discarded. The log is kept with the combat record and can be exported.

## Effects on other features

- **Ship view:** a **Combat** button starts a combat with the current ship; the ship rolls table (Initiative, Fire weapon, Sensors) stays for quick one-off rolls.
- **Ship damage** ([02](02-crew-ship-dice.md#damage-repair-and-maintenance)): unchanged rules; the tracker calls its dialogs.
- **Companion** ([10](10-companion-rules.md)): the jump action uses the jump sequence; transponder state feeds the detection DM (+6 when on); automation levels give the crew DMs for NPC ships.
- **Sensors (HG)**: detection and stealth DMs are shared with the Ship view's Sensors roll.

## Stored data

| Field | Where | Type |
|---|---|---|
| `combats[]` | new collection | see §1 |
| `ammo`, `ammoMax` | ship weapons | integers (missiles, canisters, railgun rounds) |
| `pd[]`, `screens[]`, `reflec`, `stealth` | ship | HG systems used by the tracker |

## Tests to add

1. Two ships at Long closing with movement Thrust 4 and 3: progress 7 after one round, 10 needed, so still Long; after round 2 (14) they are at Medium with 4 carried over.
2. A ship at Thrust 6 fleeing one at Thrust 4, both all-in: net 2 opening per round.
3. A standard salvo launched at Very Long arrives in round 5. A salvo of 16 Thrust 6 missiles launched at Distant arrives after 21 rounds with 1 missile left (halved at 5, 10, 15 and 20); a torpedo salvo on the same flight keeps its number.
4. A salvo of 6 against a ship with one laser turret: point defence Effect 2 leaves 4; attack 2D + 4 + Smart.
5. A medium bay hit for 12 after armour does 240; a 3,000-ton target ignores a turret's critical hit (HG p.27).
6. Overload Drive twice in a battle: the second attempt has DM−2.
7. Writing back: a player ship hit for 10 in combat shows Hull −10 on the Ship view, and the critical hit is in `critHits`.

## Interpretations

All of these are accepted for now as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28).

1. Initiative ties: higher Thrust, then reroll (§2).
2. Ranges kept per pair, not on a map (§3.1).
3. Jury-rig time 1D hours counted as 10 × 1D rounds (§3.4).
4. Core's 10-round fuel limit is kept only for standard Core missiles, which never fly longer than 10 rounds anyway; HG's flight table lists longer flights, so HG missiles use the halving rule instead. Torpedoes and long-range missiles don't halve (§4).
5. Fleeing from a salvo: each band opened adds the difference in flight time between the new band and the old (§4).

## Open questions

1. **Fleet battles** (HG p.105-124) are left out; for a dozen ships or more, the tracker still works but is slow.
2. **Power budgeting.** The tracker tracks Power only for Ion hits, Overload Plant and Offline System. A full power budget by system (HG p.17-18) could be added later.
