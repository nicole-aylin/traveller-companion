# 19. Space combat tracker (Ship view)

**Status: built 2026-12-29** from spec 16 (now an index stub at [16-space-combat-tracker.md](16-space-combat-tracker.md)). Code: `js/combat.js` (rules, no DOM) and `js/combat-ui.js` (the screen and dialogs), wired into `js/ship.js`. Tests: `test/combat.html` ([08](08-testing.md#test-pages)).

It runs ship-to-ship combat round by round: detection, initiative, range bands between every pair of ships, Thrust allocation, attacks and reactions, missile and torpedo salvoes in flight, the actions step, dogfights and boarding. It follows the **Core space combat rules** (Core p.164-175) with **High Guard** additions (HG; summarised in `campaign/MECHANICS.md` §6). Damage goes through the same rules as the ship sheet's Damage dialog ([02 Damage, repair and maintenance](02-crew-ship-dice.md#damage-repair-and-maintenance)), so critical hits, HG large-ship immunity and sustained damage work the same way. Fleet battles (HG p.105-124) are left out.

## Conventions

- **Page references** are printed pages: "Core p.166" is the Core Rulebook, "HG p.37" High Guard.
- **Interpretation** (SC1-SC11) marks a choice the books leave open, listed under [Interpretations](#interpretations).
- **The referee is the user.** The tracker fills in each check's DMs as a list of tick boxes, with an Other DM box and an editable target. Damage numbers can be edited before **Apply**. Every range can be set by hand at any time.
- **Who rolls:** for a saved ship, the character in the matching crew station: Pilot; Captain (or the pilot); Engineer; Sensor Operator (or the Astrogator, or the pilot); Gunner (or the weapon's own gunner); Marine. A dialog's **Who** menu can pick anyone else. Nobody assigned rolls as an unskilled average person (R-4: characteristic 7, skill −3). **NPC ships** roll with the crew skill on their row (default 1) and characteristic DM+0.
- **Dice** go through `damage.js`'s roller (`D.roll`, `D.check`), so the tests can force them.

## Where it is

The Ship view has two tabs under the ship chips: **Ship sheet** and **Space combat**. The combat tab shows "in progress" while a combat is running. **Space combat** in the sheet's Ship actions card opens the tab, and starts a combat with the current ship if none is running. The ship rolls (Initiative, Fire, Sensor scan) stay on the sheet for one-off rolls.

The combat tab lists every combat with Open, Export log and Delete. **Start a combat with ⟨ship⟩** makes a new one with that ship on side A. **All combats** goes back to the list.

## 1. The combat record (`combats`)

```
{ id, name, startedAt (campaign stamp), endedAt, round: 0, step: 'setup' | 'manoeuvre' | 'attack' | 'actions' | 'ended',
  minutes: 0, clock: true,
  ships: [ CombatShip ], ranges: { 'idA|idB': { band: 0-7, progress } },
  salvoes: [ Salvo ], dogfights: { 'idA|idB': { winner: id | 'draw', margin, round } },
  boarding: [ { id, att, def, at (round), ahead: 'attacker' | 'defender' | null, state: 'fighting' | 'done', counter } ],
  timers: [ { id, label, ship, at (round), done, told } ],
  spent: { <combat ship id>: { 'missile:standard': n, 'torpedo:standard': n, sand: n } },
  log: [ { r (round), s (step), t (text) } ] }        // the last 800 lines

CombatShip:
{ id, shipId | null, npc: { … } | null,        // a saved ship, or an NPC ship that lives only in this record
  side: 'A' | 'B' | 'C' | 'D', npcSkill: 1,
  init, initTie, tactics, initBonus, initBonusNext, surprised,
  detected: { <combat ship id>: true },         // which ships it has a fix on
  locks: [ <combat ship id> ],                  // sensor locks it holds
  alloc: { moves: { <combat ship id>: n }, aid, dock },   // this round's Thrust; + closes, − opens
  evasionUsed, aidDM, pilotFires, pilotFired,
  overload: { drive: n, plant: n },             // attempts this battle
  bonus: { thrust, power }, next: { thrust, power },     // overload results: next round's, then this round's
  fired: [ weapon index ], reloading: [ weapon index ], acted: { <duty>: label }, sandUsed,
  ion: [ { amount, until (round) } ],
  status: 'active' | 'fled' | 'jumped' | 'surrendered' | 'wrecked' | 'boarded', savedAs }

Salvo:
{ id, from, to, kind: 'missile' | 'torpedo', type, count, launched, thrust, smart, tl,
  launchedRound, launchBand, roundsLeft, flown, detected: { <id>: true }, ew: { <round>: true }, pdDone: [ … ], done }
```

A **saved ship** isn't copied: the tracker reads and writes the ship record itself, so Hull, critical hits, fuel and ammunition show on the Ship sheet as they change. An **NPC ship** (`npc`) is ship-shaped (name, tons, TL, hull, armour, Thrust, jump, Power, fuel, sensors, software, weapons, cargo, critical hits), plus `stealth`, `reflec`, `transponderOn` and `pd` (point-defence batteries: `{ name, intercept }`). The same damage rules run on it.

A ship is out of the fight when its status isn't `active` or its Hull is 0.

## 2. Setup (Core p.165; HG p.76-77)

1. **Add ships:** a saved ship from the menu with a side, or **Add an NPC ship…**: name, side, tons, TL, Hull, armour, Thrust, jump, Power, fuel, sensor DM, stealth (none, −2, −4, −6), crew skill, cargo, software text, Reflec, transponder on, and weapons (mount, name, count, damage). The weapon name list offers the Core and HG turret weapons; damage, DM and range fill from the name (§3.2) unless typed.
   - Adding a saved ship fills `ammo` and `ammoMax` on its missile racks, torpedoes, railguns and sandcasters if they have none (§3.2).
2. **Detection:** each pair on opposite sides has two buttons, "X sees Y" and "Y sees X". Each opens the Detect check: Average (8+) Electronics (sensors), EDU, with the Initial Detection DMs listed:
   - the detector's sensor suite DM, and a Sensors critical hit's DM;
   - +1 per TL the detector is above the target;
   - target on active sensors +2; target using Thrust, +1 per Thrust (its Thrust now); power plant running +1;
   - target transponder on +6: a saved ship unless its transponder mode is set to something other than Active (Companion p.158); an NPC ship only if ticked;
   - target stealth (−2, −4, −6), and −1 per TL the target is above the detector when it has stealth.
   Success gives a fix; failure clears it; Exceptional Failure notes "not noticed, or taken for junk". **Lose the fix** clears it by hand. **Roll detection for every pair** rolls them all at once. **Everyone has a fix on everyone** skips detection. A ship can only attack, lock onto or launch at a ship it has a fix on.
3. **Range:** each pair's band is a menu, Very Long by default (Core p.165).
4. **Surprised:** a tick box on each ship. It takes no actions in round 1: no attacks and no actions-step checks.
5. **Initiative:** **Roll** on each ship, or **Roll initiative for all**: 2D + Pilot (spacecraft) + Thrust + the captain's Tactics (naval) Effect (typed in its box), + the Battle System software score when a Tactics Effect is typed (HG p.74), + last round's Leadership Effect. The value can be typed. **Start round 1** rolls any ship still without one.

## 3. The round

The header shows the round, the elapsed time (6 minutes a round), the step chips (Setup, Manoeuvre, Attack, Actions), the initiative order and the next-step button. The ships table shows each ship's side, initiative, Hull with a bar, Thrust now (with the base when it differs), Power now, armour (with Reflec), the evasion pool left, a status menu, the critical hits, and a **Damage…** button that opens the ship sheet's Damage dialog for that ship.

**Advance the campaign clock** (on by default) moves the campaign clock one hour for every 10 rounds, so jury-rigs, conditions and the ship's other timed effects run on it (interpretation SC3).

### 3.1 Manoeuvre step (Core p.165-166)

Each ship, in initiative order, shows its Thrust now: the base from the ship, after M-Drive critical hits ([02 1.3](02-crew-ship-dice.md#13-critical-hit-effects-crit_effects-core-p170)), plus 1 if an Overload Drive succeeded last round. It allocates it:

- **Movement:** a number for each enemy, + to close and − to open.
- **Aid gunners** (1 Thrust): ticked, it offers **Roll Pilot**. The Effect gives this ship's attacks a task chain DM this round (Core p.64: −6 or less −3, −2 to −5 −2, −1 −1, 0 +1, 1-5 +2, 6+ +3).
- **Docking** (1 Thrust): **Roll docking** is a Pilot check; the user sets the pair to Adjacent on success.
- **Evasion pool:** what's left, shown beside the totals. Spending more than the ship has blocks the next step.

**Range change** (`SHIP_MOVEMENT`, the Thrust to leave a band from Adjacent to Distant: 1, 1, 2, 5, 10, 25, 50). On **Resolve movement**, for each pair on opposite sides:

```
net = A's movement towards B + B's movement towards A        (closing positive, opening negative)
progress += net
while progress ≥ cost(band): progress −= cost(band); band −= 1     (closing; stops at Adjacent, where extra closing is dropped)
while −progress ≥ cost(band): progress += cost(band); band += 1    (opening; past Distant the pair is "Beyond")
```

Both closing adds the two; one closing and one opening takes the lower from the higher. The excess carries over to the next round (Core p.166). Ranges are kept per pair and don't have to be geometrically consistent (interpretation SC2). The range menu shows the progress towards the next band. Pairs at Close or Adjacent are noted in the log as able to dogfight (§5).

### 3.2 Attack step (Core p.166-168; HG p.28-41)

First the **salvoes arriving** this round (§4) are listed, each with **Point defence…** and **Attack**. Then each ship, in initiative order, lists its weapons with a target menu (enemies it has a fix on) and **Fire** or **Launch**, or the reason it can't:

- disabled or destroyed by a critical hit; surprised in round 1; already fired or used for point defence this round; reloading; out of ammunition;
- target not detected; sensors disabled, or the target beyond a Sensors critical hit's range; out of the weapon's range.

**Weapons** (`weaponInfo`, by name): beam laser Medium, DM+4, 1D; pulse laser Long, DM+2, 2D; laser drill Adjacent, DM−3, 2D, AP 4; particle beam Very Long, 3D, Radiation; plasma gun Medium 3D; fusion gun Medium 4D, Radiation; meson Long 5D; railgun Short 2D, AP 4, 12 shots; ion Medium; missile rack 4D, 12 missiles; torpedo, 2 a mount; sandcaster, 20 canisters (HG p.28-35). A typed range, DM or damage on the weapon wins. Bays hold ten times the turret ammunition (interpretation SC7). The mount gives the **damage multiple** (turret 1, barbette 3, small bay 10, medium 20, large 100, spinal 1,000; HG p.29) and the Gunner speciality (Turret; Capital for bays and spinal mounts).

**Fire** opens the attack dialog:

1. **Gunner:** the weapon's gunner or the Gunner station, or anyone picked. Gunner (turret or capital) + DEX.
2. **DMs, each a tick box:** range (Short +1, Long −2, Very Long −4, Distant −6); the weapon's DM; target size +1 per full 1,000 tons (max +6); Fire Control or Advanced Fire Control from the software text, the higher only; sensor lock +2; the pilot aiding the gunners; dogfight ±2, or −4 firing into someone else's dogfight (§5); a Weapon critical hit −1; and −2 if **The pilot fires a turret** is ticked on the attacker.
3. **The defender's reactions:** **Evasive Action** (a tick box while the target has evasion left; spends 1, DM − the target pilot's Pilot skill); against lasers and bomb-pumped weapons, **Disperse Sand** if the target has a sandcaster with canisters not used this round: the target's Gunner (turret) check, success adds 1D + Effect (+1 per extra linked sandcaster) armour against this attack and uses a canister.
4. **Roll attack:** 2D + DMs, 8+. It marks the weapon as fired and takes a round from railguns.
5. **Damage**, on a hit, every number editable: the damage dice (rolled), Effect, linked weapons (+1 per damage die per extra weapon in the mount), armour (after Armour critical hits), sand, AP, the damage multiple, and Reflec +3 against lasers. `max(0, dice + Effect + linked − max(0, armour + Reflec + sand − AP)) × multiple`. **Critical hit** is ticked when the Effect is 6+ and damage gets through.
6. **Apply** runs the Damage dialog's rules on the target (`D.applyDamage`): critical hits (no critical from a mount the HG size rule ignores), sustained damage, the effects. Life support failure "in N rounds" or "in N hours" becomes a timer (§3.4).
7. **Ion weapons** take the damage off the target's Power instead of Hull: until the end of this round's actions step (when the target next acts), or for D3 rounds on Effect 6+ (HG p.30).

Angle Screens (HG p.41) aren't offered: apply a screen's reduction with the damage numbers.

**Launch** opens the launch dialog: missile or torpedo type (HG p.36, p.39), number (default one per rack in a turret, 12, 24 or 120 for a small, medium or large bay, interpretation SC6; at most the ammunition), and when it arrives. All missiles one ship fires at one target in a round are one salvo (each launch makes a salvo record). At Adjacent or Close the salvo has no Smart trait. Then every other ship's sensor operator rolls to detect the launch (§4).

**Attack done** clears arriving salvoes that weren't resolved, with a log line.

### 3.3 Actions step (Core p.171-172)

Each ship lists five duties: Captain, Engineer, Sensor operator, Gunner and Marines, each with the person who holds it, a menu of actions and **Go**. Each duty acts once; a done duty shows what it did. Gunners whose weapon fired or made point defence have already acted (the table says so; the tracker doesn't block it).

| Duty | Action | What the tracker does |
|---|---|---|
| Captain | Improve Initiative | Leadership (SOC). The Effect, even negative, is added to next round's Initiative |
| Engineer | Repair System | Picks a hit that can be jury-rigged and opens the ship sheet's jury-rig dialog ([02 2.](02-crew-ship-dice.md#2-jury-rigging-the-repair-system-action-core-p172)), with repair drones and Auto-Repair |
| Engineer | Overload Drive | Difficult (10+) Engineer (m-drive), INT, DM−2 for each earlier attempt this battle. +1 Thrust next round. Effect −6 or worse: M-Drive critical hit, Severity 1 |
| Engineer | Overload Plant | The same with Engineer (power): +10% Power next round; Power Plant Severity 1 on Effect −6 or worse |
| Engineer | Offline System | Logged: the user removes the system from the Power budget |
| Engineer | Jump | Refused if the J-Drive is disabled. With the Companion's jump variance on, it opens the jump sequence for a saved ship. Otherwise Routine (6+) Engineer (j-drive), EDU (Easy, one level harder); success sets the ship's status to jumped |
| Gunner | Reload Turret | Fills a weapon's ammunition; it can't attack this round |
| Sensor operator | Sensor Lock | Electronics (sensors), INT, with the suite DM: DM+2 to this ship's attacks on that ship until broken |
| Sensor operator | EW: break a lock | Opposed Electronics (sensors) against an enemy holding a lock on this ship; Electronic Warfare software adds its score |
| Sensor operator | EW: jam comms | Opposed Electronics (comms), logged with its Effect |
| Sensor operator | EW against a salvo | Difficult (10+) Electronics (sensors) against a detected salvo aimed at this side: Effect missiles removed, once per salvo per round |
| Sensor operator | Detect or reacquire | The detection dialog (§2) |
| Sensor operator | Detect a salvo | Average (8+) Electronics (sensors) for a salvo it hasn't detected, DM+1 per full 10 missiles |
| Marines | Boarding Action | Only against an enemy at Adjacent (§6) |
| Any | Reassignment | Logged: the new duty starts next round |

### 3.4 End of round

**End round**:

- salvoes count down and halve (§4);
- a Fuel critical hit at Severity 2 leaks 1D tons a round from the ship's fuel;
- ion Power losses that have run out end;
- an overload's bonus becomes this round's, and the Leadership Effect becomes this round's Initiative bonus;
- Thrust allocations, evasion, aid, weapons fired, reloads and duties done reset;
- timers due next round fire (a toast and a log line);
- a ship beyond Distant of every active enemy is marked **fled**;
- the round and the 6 minutes are added, and the campaign clock moves when an hour has passed.

Initiative isn't rerolled between rounds (Core p.165).

**Timers** are listed with the rounds to go. Life support from Crew critical hits is added automatically; any other can be added with a label and a number of rounds.

## 4. Missile and torpedo salvoes (Core p.172-173; HG p.36-40)

- **Types** (`MISSILES`, `TORPEDOES`): standard (Thrust 10, 4D), advanced, antimatter, decoy, fragmentation, ion, jumpbreaker, long range, multi-warhead, nuclear and shockwave missiles; standard, advanced, bomb-pumped, nuclear, multi-warhead, plasma and ion torpedoes, each with HG's Thrust, damage, TL and price.
- **Flight** (`MISSILE_FLIGHT`, HG p.37): rounds to impact by launch band and the missile's Thrust column (6, 10, 12, 15; a Thrust between columns uses the lower one):

  | Band | Thrust 6 | 10 | 12 | 15 |
  |---|---|---|---|---|
  | Short and closer | 0 | 0 | 0 | 0 |
  | Medium | 1 | 0 | 0 | 0 |
  | Long | 4 | 1 | 0 | 0 |
  | Very Long | 6 | 4 | 3 | 2 |
  | Distant | 21 | 10 | 9 | 7 |

  0 is immediate: it attacks in the same attack step. Otherwise it arrives in round launch + flight.
- **Halving:** at the end of each round in flight `flown` goes up by 1, and the count halves (rounded down) every full 5 rounds, except torpedoes and long-range missiles (HG p.37; interpretation SC4).
- **Fleeing:** when the range between the launcher and the target opens by a band, the salvo gets the difference in flight time between the new band and the old (interpretation SC5).
- **Detecting a launch:** at launch every other ship rolls Electronics (sensors), EDU, + its suite DM: Routine (6+), or Average (8+) if it has no fix on the launcher, DM+1 per full 10 missiles (max +6). Ships that miss it can try in the actions step.
- **Point defence** (the arrival's **Point defence…** dialog): each unused, undamaged laser turret on the target, or on an ally within Close, makes a Gunner (turret) check, DM+1 for a double turret, +2 triple, and the missile's own point-defence DM (decoy, multi-warhead, bomb-pumped −2). Effect missiles are removed; against torpedoes half the Effect, rounded down (HG p.40). The turret then counts as fired. Each point-defence battery on an NPC ship (`pd`) rolls its Intercept once. Missiles can also be removed by hand.
- **Attack:** 2D + 1 per missile (multi-warheads × 3) + Smart (the higher of the missile's and the launcher's TL, against the target's TL: min +1, max +6; none at Adjacent or Close) + Launch Solution software − evasion; DM−2 if launched at Distant; torpedoes DM−2 against ships under 2,000 tons. No Gunner or range DMs. 8+.
- **Damage:** one missile's damage − armour (− AP for plasma torpedoes), × the Effect, the Effect capped at the missiles left. Ion missiles take 2D × 5 and ion torpedoes 4D × 10, × the times hit, off Power for Effect rounds (HG p.38-39). Jumpbreaker, shockwave, fragmentation and radiation effects are noted in the log for the user to apply.
- **The salvo list** shows each salvo in flight: count, type, launcher, target, rounds to impact, launched count, and who has detected it.

## 5. Dogfights (Core p.174; HG p.103-104)

A pair at Close or Adjacent has **Dogfight roll**: opposed Pilot checks (Pilot (small craft) under 100 tons, (spacecraft) otherwise, DEX), DM −1 at 50 tons or more, −2 at 100 tons, −1 more per further 100 tons, −1 per extra enemy also at Close or nearer, +1 per Thrust committed (typed), and last round's winner adds last round's margin. The higher Effect wins; the result holds for this round: the winner gets DM+2 on attacks against the other and the loser DM−2; a draw is noted as no fixed-mount fire. Ships outside the dogfight firing at either take DM−4.

The dogfight runs inside the 6-minute rounds rather than as a separate 6-second tracker (interpretation SC8).

## 6. Boarding (Core p.175)

A pair at Adjacent has **Boarding…**, and Marines have **Boarding Action** in the actions step. Starting one rolls 2D rounds until it resolves. On that round **Resolve** opens the dialog: each side's DMs as tick boxes (superior armour +1, weaponry +1, skills and tactics +2, numbers +1 or vastly +3; defender with no marines on duty −2; ahead in the fighting +2; counter-boarding +4), both roll 2D, and attacker − defender gives `BOARDING_RESULT`:

| Attacker − defender | Result |
|---|---|
| −7 or less | Attackers soundly defeated: the defenders may counter-board at DM+4 |
| −4 to −6 | Attackers defeated |
| −1 to −3 | Continues for 1D rounds, defenders ahead; the boarded ship takes 2D Hull damage |
| 0 | Continues for 1D rounds |
| 1 to 3 | Continues for 1D rounds, attackers ahead; 2D Hull damage |
| 4 to 6 | Success: 1D damage ignoring armour; control after 2D rounds (a timer) |
| 7+ | Immediate control: the boarded ship's status becomes boarded |

High Guard's tumbling, forced entry and fighting aboard (HG p.125-134) are done with the normal task and combat tools.

## 7. Ending a combat

**End combat…** lists each ship: status, Hull, critical hits, and what it spent. For a saved ship that spent missiles, torpedoes or sand, a tick box adds a ledger entry for the refill at HG prices (missiles and torpedoes p.36, p.39; sand Cr1,250 a canister, p.38). An NPC ship can be **saved as a ship**: a copy goes into the ships list with its damage, no crew and empty finances. The combat's step becomes `ended`; its log stays and can be exported as text.

## Effects on other features

- **Ship view:** the two tabs, and the Space combat button in Ship actions. The ship sheet's rolls are unchanged.
- **Ship damage** ([02](02-crew-ship-dice.md#damage-repair-and-maintenance)): unchanged rules; the tracker calls `D.applyDamage`, the Damage dialog and the jury-rig dialog (`DU.openJury`, exported for it). Fuel leaks per round and life support "in 1D rounds" are now counted on the combat round (spec 13's open question 3).
- **Companion** ([10](10-companion-rules.md)): the transponder mode feeds the detection DM; the Jump action uses the jump sequence when jump variance is on. Automation DMs aren't applied to combat checks.
- **Campaign clock:** an hour every 10 rounds when ticked.

## Stored data

| Field | Where | Type |
|---|---|---|
| `combats[]` | new collection | see §1 |
| `ammo`, `ammoMax` | ship weapons | integers: missiles, torpedoes, canisters or railgun rounds left and the full load; filled when the ship joins a combat |

## Tests

`test/combat.html` (91 checks):

1. Two ships at Long closing with Thrust 4 and 3: progress 7 after one round, still Long; after round 2, Medium with 4 carried over (both `moveBand` and `resolveMovement`).
2. Thrust 6 fleeing Thrust 4: net 2 opening a round; the evasion pool; opening past Distant marks the ship fled at the end of the round.
3. A standard salvo launched at Very Long arrives in round 5. 16 Thrust 6 missiles at Distant arrive after 21 rounds with 1 left; torpedoes and long-range missiles keep their number; no Smart at Close.
4. A salvo of 6, point defence Effect 2 leaves 4; attack DMs +4 missiles and Smart; torpedoes halve the point-defence Effect; turret and warhead point-defence DMs; salvo damage × Effect capped at the missiles left; Smart at least +1.
5. A medium bay hit for 12 after armour does 240; linked weapons; Reflec against lasers only; a 3,000-ton target ignores a turret's critical hit.
6. Overload Drive twice: the second attempt has DM−2; +1 Thrust next round only; Effect −6 gives a Power Plant hit.
7. Writing back: a saved ship hit for 10 shows Hull −10 on its record with the critical hit in `critHits`; ammunition is filled and spent; the refill price.

Also: initiative DMs and the tie on Thrust; detection and range refusals; the attack DM list; one attack per weapon; surprise; dogfight DMs and attack DMs; evasion; detection DMs with stealth and TL; task chain DMs; the boarding table; ion Power loss and its expiry; the life support timer; the elapsed time. And a click-through on the Ship view: start a combat from the sheet, add an NPC ship, give everyone a fix, set a range, start round 1, allocate Thrust, fire and apply edited damage, launch a missile, resolve the salvo, overload the drive, end the round, end the combat with the missile in the ledger and the pirate saved as a ship.

## Interpretations

SC1-SC5 are spec 16's interpretations 1-5, accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28). SC6-SC11 were added when it was built (2026-12-29) and are provisional under R-6.

SC1. **Initiative ties:** higher Thrust, then a reroll (a hidden random tie-break drawn with the initiative).
SC2. **Ranges per pair**, not on a map.
SC3. **Time:** 1D hours of a jury-rig are kept on the campaign clock, which the tracker moves an hour every 10 rounds, rather than counted as 10 × 1D rounds. Same result, one clock.
SC4. **Core's 10-round missile limit** applies only to standard Core missiles, which never fly longer than 10 rounds; HG salvoes halve instead. Torpedoes and long-range missiles don't halve.
SC5. **Fleeing a salvo:** each band the target opens from the launcher adds the flight-time difference.
SC6. **Salvo size:** a turret fires one missile per rack; a small, medium or large missile bay 12, 24 or 120 (the dialog's default, editable). The books give bay salvo sizes only in the design tables.
SC7. **Ammunition:** a turret mount holds 12 missiles per rack, 2 torpedoes, 20 sand canisters or 12 railgun rounds per weapon; a bay ten times that. The user can type `ammo` and `ammoMax`.
SC8. **Dogfights** are resolved inside the 6-minute round (one opposed roll per round, giving the ±2 for that round's attacks) rather than as a separate run of 6-second rounds.
SC9. **Transponders in detection:** a saved ship's transponder counts as on unless its mode is set to something other than Active; with the Companion transponder option off, every saved ship counts as broadcasting. NPC ships only when ticked.
SC10. **Sensors in combat checks:** the suite DM and a Sensors critical hit's DM are added to every Electronics (sensors) check (detection, locks, EW, salvo detection). A Sensors critical hit also limits the range at which the ship can target.
SC11. **Point defence from allies:** an ally's laser turret can defend a ship within Close of it (extending HG p.104's fighter rule to any ship).

## Not built

- Angle Screens (HG p.41) and HG sand canister types (chaff, sandcutter, pebble, anti-personnel).
- A full Power budget (HG p.17-18): Power is shown, and changed by overloads, Power Plant hits and ion weapons, but nothing is switched off for lack of it.
- Fragmentation missiles' extra targets, jumpbreaker and shockwave effects, and HG radiation DMs on large ships: noted in the log for the user to apply.
- Sensor hand-offs, extended arrays and stealth loss on range changes are left to the detection dialog by hand.
- Fleet battles (HG p.105-124).
- Vehicles in dogfights ([15](15-vehicles.md) is not built).
