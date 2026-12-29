# 2. Dice, task checks, crew and ships

## Dice

| Function | Result |
|---|---|
| `d6`, `d3`, `d10` | One die (D3 = 1-3) |
| `nd(n)` | An array of n six-sided dice |
| `roll(n)` | `{ dice, total }` |
| `d66()` | First die × 10 + second die |
| `parseDice(expr)` / `rollExpr(expr)` | Parse and roll "2D", "3D+2", "1DD" (= 1D × 10), "D3", "4D-6", "2D x 10", "1D×5" |
| `distribution(n)` | Exact probability of each total of nD6 (by convolution) |
| `chance2D(dm, target)` | Probability that 2D + DM ≥ target |

The quick roller accepts any `parseDice` expression.

## Task checks (Core p.59-62)

The task dialog takes:

- a skill and speciality, a characteristic, a difficulty and an extra DM;
- Boon or Bane;
- optionally, a damage expression.

**The modifier** is skill level + characteristic DM + other DM.

- **Skill level:**
  - The character's level in that skill, or in the named speciality.
  - With "any speciality", the best one they have.
  - If they have the skill but not the named speciality, the level is 0.
  - If they don't have the skill at all, they are untrained: DM−3 + Jack-of-All-Trades level, never above 0 (Core p.59).
- **Characteristic DM** (Core p.9), from the current score (score − damage):

  | Score | 0 | 1-2 | 3-5 | 6-8 | 9-11 | 12-14 | 15+ |
  |---|---|---|---|---|---|---|---|
  | DM | −3 | −2 | −1 | 0 | +1 | +2 | +3 |

- **Difficulties** (Core p.60): Simple 2+, Easy 4+, Routine 6+, Average 8+, Difficult 10+, Very Difficult 12+, Formidable 14+, Impossible 16+.

**The roll** is 2D. With a Boon, roll 3D and keep the highest two. With a Bane, roll 3D and keep the lowest two.

- Effect = total − target.
- Outcome by Effect:

  | Effect | −6 or less | −5 to −2 | −1 | 0 | 1-5 | 6+ |
  |---|---|---|---|---|---|---|
  | Outcome | Exceptional failure | Failure | Marginal failure | Marginal success | Success | Exceptional success |

- Dropped dice are shown greyed out. Every roll is written to the roll log.

If no character is assigned, the roll is made as an unskilled average person (characteristic 7, DM+0).

## Characters (Crew view)

**Names.** The character name, each contact name (nickname chance 15%) and the ship name have a name button that suggests six names; ship names are picked by type, not by the ship's class. The Dice dialog has NPC, ship and system name buttons for naming things in play without a record. See [01 Names](01-architecture.md#names).

- **Sheet:** name, species, ancestry, age, homeworld, rank, careers.
  - **Ancestry** is a free-text box beside Species, for the character's descent or lineage within their species, such as Solomani, Vilani or mixed. It's empty by default and no roll uses it. In the sheet's top row it sits between Species and Age.
- **UPP:** the six characteristics as eHex digits, from current scores. eHex digits are `0123456789ABCDEFGHJKLMNPQRSTUVWXYZ`; I and O are skipped.
- **Optional PSI:** a seventh characteristic.
- **Damage:** STR, DEX and END each have a damage field. A box with damage is highlighted and shows "Now N".
- **Rolls:**
  - Tap a characteristic name for a characteristic check.
  - Tap a skill to roll it, using its usual characteristic from the skill list (Core p.64-73).
  - "Untrained skill" opens the dialog with a skill the character lacks.
- **Skills:** pick from the Core skill list, with a speciality where the skill has them. Adding a skill that already exists updates its level. The list is kept sorted.
- **Weapons:** name, skill (Gun Combat, Melee, Heavy Weapons, Explosives, Athletics), speciality, damage, range, traits, magazine.
  - "Attack" rolls the weapon skill.
  - The characteristic is DEX, except Melee, which uses STR (or DEX with Blade).
  - The dialog offers the damage roll.
- **Armour** (protection and radiation), finances (credits, pension, debt), augments, equipment, contacts and notes are free text or number fields.

## Ships (Ship view)

**Sheet fields:** see the ship record in [01-architecture.md](01-architecture.md#ship-ships). Hull and fuel are shown as bars. Each crew role (Captain, Pilot, Astrogator, Engineer, Gunner, Sensor Operator, Steward, Medic, Marine, Other) can be linked to a character.

**Fuel:**

- **Jump fuel** = ⌈tons × 0.1 × jump⌉ (Core p.157). "Jump: burn N tons" subtracts it.
- **Refuel to full** fills the tank and logs the cost: refined Cr500/ton, or Cr100/ton if "Unrefined fuel aboard" is ticked (Core p.156).
- **Streamlined** (default on) and **fuel processor tons** feed the refuelling options in the system travel panel ([05-travel.md](05-travel.md#refuelling)).

**Ship rolls.** Each uses the character in the matching crew role:

| Roll | Check |
|---|---|
| Initiative | 2D + Pilot (spacecraft) + Thrust (effective Thrust, after M-Drive critical hits). The captain may add the Effect of a Tactics (naval) check (Core p.165). |
| Plot jump | Astrogation (EDU), Easy 4+, DM −jump distance |
| Jump | Engineer (j-drive) (EDU), Easy 4+. DM−2 for unrefined fuel, −1 per month of overdue maintenance (Core p.157) and −2 for a J-Drive critical hit of Severity 1. Refused while the J-Drive hit is Severity 2 or more. Failure is a misjump. |
| Manoeuvre | Pilot (spacecraft) (DEX). DM−1 for an M-Drive critical hit of Severity 1-4. |
| Sensors | Electronics (sensors) (INT) + the sensor DM. Uses the Sensor Operator, or else the Astrogator or Pilot. DM−2 for a Sensors critical hit of Severity 1; refused at Severity 6. |
| Repair | Opens a chooser: jury-rig a critical hit, repair a hit, or repair the hull ([Damage, repair and maintenance](#damage-repair-and-maintenance)). |
| Skim fuel | Pilot (spacecraft) (DEX), Difficult 10+. DM−1 for an M-Drive critical hit of Severity 1-4. |
| Fire weapon | Gunner (turret) (DEX) + range DM + weapon DM. Range DMs (Core p.168): Adjacent 0, Close 0, Short +1, Medium 0, Long −2, Very Long −4, Distant −6. Each extra weapon in the same mount adds +1 per damage die: two 2D weapons roll 2D+2, three roll 2D+4. DM−1 for a weapon a critical hit made faulty; a disabled or destroyed weapon can't fire, and range bands beyond a Sensors hit's limit are greyed out. |

**Weapons** chosen from the Core ship weapon list fill in damage, DM and range automatically. Each weapon's **mount** is a list: turret, barbette, small bay, medium bay, large bay or spinal mount. An older free-text mount loads lower-cased if it matches one of those, and otherwise stays as its own entry.

**Cargo** is a list of lots: good, tons, price paid, origin. Freight lots can be added by hand. Speculative cargo is added by the Trade view. Used tonnage is the sum of the lots plus the spare parts aboard (`spares`, interpretation D8), and the Trade view's free space follows it.

**Finances:**

- Funds, mortgage, maintenance, crew pay, life support and other monthly costs.
- "Pay month" logs the sum of the monthly costs. A tick box beside it, **Skip maintenance this month**, leaves maintenance (and any piracy markup on it) out. Every press also runs the maintenance step: see [6. Maintenance](#6-maintenance-core-p154-p183).
- **Set from cost**, beside "Maintenance / month", fills it from the purchase price (`cost`).
- The ledger records every purchase, sale, refuel and manual entry, and keeps funds up to date. Each line also goes in the captain's log ([20](20-captains-log.md)).
- A **Today's log (N entries)** link under the class line opens the Log view.

## Ship design details

Module `js/shipdesign.js`. It shows the parts of a ship's design that the sheet had no place for, from Core p.177-188 and High Guard p.9-26 and 43-63 (High Guard wins where they differ). Every field is optional: an old ship shows its stateroom count as that many empty standard rooms. Tests: `test/ship-design.html`.

**Systems card:**

- **Bridge** (`bridge.kind`): standard, smaller, cockpit or dual cockpit, with tick boxes for holographic controls, command bridge and detachable. Its tonnage comes from the Bridges table (HG p.19): one size smaller for a smaller bridge, +40 t for a command bridge, ×1.2 if detachable.
- **Sensors grade** (`sensors.grade`): Basic, Civilian, Military, Improved or Advanced (HG p.21). Picking one sets `sensors.type` and `sensors.dm`; the DM box stays editable for a custom suite. An old ship's grade is read from its type text ("Civilian" → Civilian Grade).
- Computer, software and a **backup computer** (`computer2`, HG p.20) as text.

**Bridge DMs on ship rolls:**

| Fitted | Effect |
|---|---|
| Smaller bridge | DM−1 on Initiative, Plot jump (also in the jump sequence), Manoeuvre, Skim fuel and Wilderness landing (HG p.19, interpretation SD1) |
| Holographic controls | DM+2 on Initiative (Core p.186; HG p.52) |

**Staterooms, berths and passengers card.** Passengers are rows of the ship's passenger list (`manifest`, `js/manifest.js`), the record of the captain's log and passenger list ([20 §7](20-captains-log.md#7-the-passenger-list-shipmanifest)); this card is where it is shown and edited. The rooms only say who sleeps where.

- One row per stateroom (`rooms`): type (Standard 4 t, High 6 t, Luxury 10 t), a **double** tick box, and one or two beds. A bed holds a character (`{ charId }`), a passenger already on the list (`{ paxId }`), or **New … passenger**, which adds a row to the list and puts them there. Picking someone moves them from any other room. `staterooms` is kept equal to the number of rooms.
- A summary line: characters aboard, passengers by class (frozen ones apart), staterooms used of the total (20 §7.3), free beds, low berths used, and DM+1 (High) or DM+2 (Luxury) for finding high passengers (Core p.186). Over the staterooms or low berths, a warning (P6).
- **Not placed in a room yet:** crew-station characters and passengers who aren't in a room are listed; each still counts as the stateroom they need.
- **Passenger list:** name, class (High, Middle, Basic, Working, Guest, Low), room and note for each passenger awake, with ✕ to remove them (the bed is emptied). **Add passenger** puts the new row in the first free bed. Changing a passenger to Low freezes them and takes them out of their room.
- **Low berths:** the count, and the frozen passengers (Low rows of the list) by name and note. **Add a low passenger** adds one, up to the count.
- **Life support:** the ship's one monthly figure from Core p.154 (SD2, 20 P8), with its parts, and **Set life support** to copy it to the finances. With house rule HR-8 on (the default), the people's Cr1,000 is left out and bought as stores instead: see [22](22-life-support.md).
- The jump dialogs' "Passengers aboard" box starts at the number of passengers awake (20 P7).
- Booking with fares, baggage, steward levels, the Arrived block, disembarking, revival and **Make a character** are described in [20 §7](20-captains-log.md#7-the-passenger-list-shipmanifest).

**Components and craft card:**

- Tags: hardpoints used of the total (one per 100 tons; firmpoints under 100 tons; a large bay uses 5, a spinal mount is shown apart; HG p.26), airlocks (SD5), and Library, Medical bay and Fuel scoops when fitted.
- **Components** (`fit`): picked from a catalogue of the Core and High Guard options, grouped as bridge and sensors, accommodation, working spaces, security, fuel and cargo, drones, and external. Each row shows its count (or tons, for options bought by the ton), tonnage and effect with the page. **Other** takes a typed name, tons and effect. Workshops, fuel processor tons and repair drones are shown here but stay in their old fields (SD4).
- **Craft carried** (`craft`): name, tons and bay. A docking space takes the craft's tons +10%, a full hangar twice them, a docking clamp none (Core p.185; HG p.57, 61).
- **Tonnage and power:** the tons listed (bridge, sensors, staterooms, low berths, components, craft bays, fuel, cargo) against the hull, with the rest left for drives, power plant, armour and weapons; and power needed (basic systems 20% of the hull, manoeuvre drive 10% × Thrust, the listed systems, 1 per 10 low berths) against the power plant, with the jump drive's need shown apart (HG p.17-18, SD6). Both are warnings only.

## Damage, repair and maintenance

Mongoose 2e Core with High Guard, built 2026-12-29 from spec 13 (`js/damage.js` for the rules, `js/damage-ui.js` for the card and dialogs). These are core rules, so there is no option switch. Interpretations D1-D13 are the confirmed ruling R-3 in `campaign/HOUSE_RULES.md`; D14-D28, added when it was built, are listed under [Interpretations](#ship-damage-and-repair) and are provisional (R-6). Each roll-log line that applies one says "interpretation".

**The card.** "Damage and repair", under Status on the Ship view:

- the buttons **Damage**, **Repair hull** (when Hull is below its maximum and the ship isn't wrecked) and **Buy spares**, and the count of Sustained hits taken;
- an **In effect** line with what active hits change: effective Thrust, Power and Armour, fuel capacity 0, the sensor limit or DM, the control DM, the jump DM or refusal, leaks;
- the **Critical hits** table: one row per location with Severity, effect, source, any destroyed items, "jury-rigged until …", the attempt count, and the buttons Jury-rig, Repair, Replace (one per destroyed item) and ✕ (remove the record without repairing it, a referee correction);
- the fields spare parts (tons), workshops, Auto-Repair software (none, /1, /2), purchase price (MCr) and repair drones;
- the annual shipyard maintenance line with **Annual maintenance done**;
- **Damage notes**: the old free-text `crits` box, kept as notes.

A ship at Hull 0 shows **Wrecked**: inoperable and beyond economic repair (Core p.168). The app doesn't delete it. Old ships load unchanged: their `crits` text shows as Damage notes and they have no `critHits`.

**Time.** Repairs advance the campaign clock by the hours taken ([05 §0.2](05-travel.md#02-shared-the-campaign-hour)), with an "Advance the clock" tick box, on by default. A jury-rig takes one combat round and doesn't move the clock; it lasts 1D hours of clock time.

**Who rolls.** Every repair dialog has a Who list (the ship's crew, the Engineer by default, or nobody: unskilled), the skills the book allows and the characteristics it allows. It shows each DM: skill, characteristic, active conditions, and the dialog's own DMs. Engineer uses the speciality that matches the location (M-drive, J-drive, Power for the power plant, Life Support for Crew), and otherwise the best one (D28). All dice go through a roller tests can force (`setRoller`).

### 1. Recording damage

#### 1.1 The Damage dialog (Core p.168-169; HG p.27)

1. **Damage after armour** comes off `hull.cur`, never below 0.
2. **Attack Effect.** Typing 6 or more ticks **Critical hit**. A critical hit needs Effect 6+ and damage past the armour (Core p.168). **Severity** = Effect − 5 (Core p.169).
3. **High Guard, large ships** (HG p.27). On a ship over 2,000 tons the dialog asks the attacking weapon's mount, and ignores the critical hit when:
   - the target is over 2,000 tons and the weapon is a turret or barbette;
   - over 10,000 tons, and the weapon is anything but a medium bay, large bay or spinal mount;
   - over 100,000 tons, and the weapon is anything but a large bay or spinal mount.

   Spinal mounts always cause critical hits. "Not known" applies the hit.
4. **Location** (`CRIT_LOCATION`, Core p.169): rolled on 2D, or picked for a called shot (DM−2 to the attack at Short range or closer, Core p.169). A location the ship doesn't have is rerolled and can't be picked: Weapon with no weapons, J-Drive with `jump` 0, Cargo with `cargo.cap` 0, Armour with `armour` 0 (D1).
5. **Stacking** (`stackSeverity`, Core p.169). A hit on a location that already has one sets its Severity to the higher of the new Severity and the old + 1, never above 6. A location at 6 takes **6D extra damage**, ignoring armour, and stays at 6. A new hit ends any jury-rig there and resets the attempt count (D23).
6. **Apply** applies what the app tracks (§1.3), runs the Sustained check (§1.2), and writes every step to the roll log and the dialog.

#### 1.2 Sustained damage (Core p.169)

Each time total damage reaches another 10% of the starting Hull (`hull.max`), the ship takes a Severity 1 hit at a random location, stacking as above. This applies to ships of every size (HG p.27).

```
thresholds = floor( (hull.max − hull.cur) × 10 / hull.max )
```

While `thresholds` > `sustained`, the app adds one to `sustained` and rolls a hit. Hits that cause damage can set off more. Hull repair lowers `sustained` to the current `thresholds`, so a repaired ship can take those hits again (D2). Nothing more is rolled once the ship is wrecked.

#### 1.3 Critical hit effects (`CRIT_EFFECTS`, Core p.170)

The table is paraphrased in `CRIT_EFFECTS`. "Hull Severity +1" (or +1D) raises the Hull location's Severity by that much and applies the Hull effect for the new Severity: that many D of damage, ignoring armour. A Hull location already at 6 takes 6D instead (D26).

**One-off effects** happen when a Severity is reached: damage, fuel lost, cargo lost, armour lost, weapons hit. Only the new Severity's effect applies, not those of any Severity skipped. **Ongoing effects** follow the current Severity: a higher Severity's effect replaces a lower one, it doesn't add to it (D17).

| Location | What the app applies |
|---|---|
| Sensors | Sev 1: DM−2 on the Sensors roll. Sev 2-5: out beyond Medium, Short, Close, Adjacent; the Fire weapon range list greys out the bands beyond. Sev 6: the Sensors roll is refused |
| Power Plant | Effective Power: −10% at Sev 1-2, −50% at 3, 0 at 4-6 |
| Fuel | Sev 1-2: the leak is shown; the user takes the fuel off. Sev 3: 1D × 10% of `fuel.cur` lost. Sev 4+: tank destroyed, the fuel in it lost (D16), capacity shown as 0 |
| Weapon | Sev 1: a random weapon DM−1 on its Fire roll. Sev 2: a random weapon disabled. Sev 3: one destroyed; 4: one explodes; 5: D3; 6: 1D. Disabled and destroyed weapons can't fire. Weapons are picked from those not already destroyed and named in the record by position and name; if that weapon is later removed or renamed, the hit stops applying to it |
| Armour | −1, −D3, −1D, −1D, −2D, −2D, never below 0; shown as effective Armour |
| Hull | 1D to 6D damage at once |
| M-Drive | Sev 1-4: DM−1 on Manoeuvre and Skim fuel. Sev 2-4: Thrust −1. Sev 5-6: Thrust 0. Initiative uses effective Thrust |
| Cargo | 10%, 1D × 10%, 2D × 10%, then all of the cargo lots, taken from the largest lots first (D3), with a ledger note. Spare parts aren't counted or lost (D25) |
| J-Drive | Sev 1: DM−2 on the Jump roll. Sev 2: disabled. Sev 3+: destroyed. The Jump roll, and the Companion jump sequence, are refused at Sev 2+ |
| Crew | The dice are rolled (occupants hit, hours or rounds until life support fails) and shown as text; the referee applies them |
| Bridge | Text, with the occupant's 1D × 1D damage rolled. A destroyed bridge station (Sev 4, 6) and the computer (Sev 5) are recorded as destroyed |

**Ships over 5,000 tons** (HG p.27). Cargo and Weapon hits show High Guard's Cargo and Weapons Severity table (2D% disabled; D3 × 10% disabled; 1D × 10% destroyed; all remaining destroyed; and Hull +1 at 5-6), and Crew hits its Crew table (1% to 25% of the crew lost, with DMs and life support failure). The app shows the text and doesn't remove cargo or pick weapons; Hull +1 still applies (D24).

**Jury-rigged hits** don't apply their effects until `jury.until` passes. Destroyed items always count.

#### 1.4 Critical hit records

```
critHits: [ { id, loc, sev, at, source: 'combat' | 'sustained' | 'maintenance', jury: null | { until }, tries,
              destroyed: [ 'fuel tank' | 'jump drive' | 'bridge station' | 'computer' | 'weapon N' ],
              weapons: [ { i, name, state: 'dm' | 'disabled' | 'destroyed' } ], armourLoss, note } ]
```

One record per location; stacking changes `sev` and `source` on it. `tries` counts jury-rig attempts on it.

### 2. Jury-rigging: the Repair System action (Core p.172)

- **Check:** Engineer, Average 8+, INT or EDU, 1 round. DM −Severity, and DM+1 for each earlier attempt on the same hit (`tries`).
- **Success:** the effects stop for **1D hours**. The count resets.
- **Limits** (`canJury`): only the effects of critical hits can be jury-rigged. Not Hull, Armour or Cargo hits, fuel already lost (Fuel Sev 3+), a destroyed jump drive (Sev 3+) or computer (Bridge Sev 5) (D14). A Weapon hit can be while any weapon it hit isn't destroyed. These need the ship out of combat (§3, §4).
- **Repair drones** (Core p.160; HG p.54). With `repairDrones` on, the Skill list offers the drones: a Traveller with Electronics (remote ops) makes the attempt, with an Engineer level of 1 or their Electronics (remote ops) level, whichever is lower. Under High Guard that is an extra Repair System action; the dialog says so.
- **Auto-Repair** (Core p.161, with repair drones). Level 1 or 2 is offered as a DM of 0 up to the level; the rest is shown as extra attempts this round, made by pressing Roll again.

### 3. Proper repair of a critical hit (Core p.159)

- **Check:** Engineer or Mechanic, Average 8+ (D4), EDU or INT, **1D hours**.
- **Workshop** (HG p.63): DM+2 on Mechanic when `workshops` is 1 or more.
- **Spare parts** (`CRIT_REPAIR_PARTS`): looked up by Effect − Severity, with 0 or less read as 1 (D5): 1 or less 1 ton, 2 0.8, 3 0.6, 4 0.4, 5 0.2, 6+ none.
- **Success with enough `spares`:** the parts are used and the whole location is cleared (D6).
- **Success without enough parts:** the dialog says how many tons are missing and nothing is used (D7).
- **Failure:** the hours pass, no parts are used and the hit stays (D7).
- **Destroyed items** can't be repaired with spare parts (Core p.159). **Replace** asks the cost, which the referee enters, writes a ledger entry and removes the item. Replacing the last destroyed item at a location clears the hit (D15). It warns when the port has no shipyard for the ship's size (§5.2).
- **The Companion's drive damage** (`jdrive` "minor" or "major", [05 §1.5](05-travel.md)) shows as a row and is repaired here as a J-Drive hit of Severity 2 or 4 (D13). Success sets the drive state to OK.

### 4. Hull repair (Core p.159)

- **Each Hull point:** Mechanic, Routine 6+, INT or EDU, **1 hour** and **1 ton** of spare parts. Workshop DM+2 applies.
- **The dialog** asks how many points to try, with **Roll one point** and **Roll them all**. It rolls them one at a time and stops when the points are done, the hull is full or the spares run out, and reports points restored, failures, hours and tons.
- **A failure** costs the hour but no parts (D7).
- Restored points raise `hull.cur` and may lower `sustained` (§1.2).
- **A wrecked ship** (Hull 0) can't be repaired (Core p.168).

### 5. Spare parts and starports

#### 5.1 Spare parts (Core p.159)

- **Cr100,000 a ton.** Buy spares takes the tons and writes the ledger entry.
- **Storage:** spares take cargo space (D8).
- **Where:** Class A-C ports have Repair facilities and plenty of parts (Core p.258). Elsewhere the dialog warns but still allows it.

#### 5.2 Starport repairs (Core p.257-258)

- **Class A, B and C** (Repair): any damage and critical hit. **Class D** (Limited Repair): Hull only. **Class E and X:** none. The port box in each repair dialog says what the port can't do instead of offering it.
- **Shipyards** replace destroyed items: Class A for all ships, Class B for spacecraft of 100-5,000 tons, Class C for small craft under 100 tons.
- **Port repairs** (house rule R-3.9). Ticking "Use the port's mechanics" picks them in the Who list. They roll Mechanic 2, with no characteristic DM and no workshop DM (D27), and the parts come from the port, not the ship's spares. The bill (`portBill`) is written to the ledger as separate entries:
  - parts at Cr100,000 a ton;
  - labour, 25% of the parts cost, minimum Cr1,000, editable;
  - berthing for each day the work takes (days = hours ÷ 24, rounded up, at least 1). Core gives berthing as a **weekly** fee (p.258), so a day costs the weekly fee ÷ 7 (D21). The fee is typed in, or rolled (1D × Cr1,000, 500, 100 or 10 by class) and kept on the system record as `berthing`, since the book says to roll it once per port.
  - **Rush job:** labour doubled, time halved (rounded up).
  - A failed attempt costs the time, the berthing and the minimum labour, and no parts (D22).

### 6. Maintenance (Core p.154, p.183)

#### 6.1 Monthly cost

```
maintenance per month = purchase price / 12,000      (0.1% a year ÷ 12, Core p.154; carried craft left out, Core p.183)
```

**Set from cost** fills `finance.maintenance` from `cost` (MCr). The Core free trader, MCr36.9405, gives Cr3,078 (`maintFromCost`).

#### 6.2 Annual shipyard maintenance

- Once a year at a shipyard (Core p.154). **Annual maintenance done** sets `lastYard` to now, after a warning when the ship isn't at a Class A-C port.
- The line shows the date: amber after 11 months, red after 12. A ship with no visit recorded shows "No yard visit recorded" and isn't overdue (D20).
- An overdue visit counts as one skipped period for the Poor Maintenance roll until it is done (D10).

#### 6.3 Skipped maintenance and the Poor Maintenance table (`POOR_MAINT`, Core p.154)

Each **Pay one month** press:

1. **The roll.** Periods behind = `maintMonths` + 1 if the yard visit is overdue. With 1 or more, the app rolls 2D + periods; on **8+** the ship takes a Poor Maintenance hit, shown in a dialog and the roll log. An overdue yard visit alone is enough for the roll (D20).
2. **Pay or skip.** Skipping adds 1 to `maintMonths` and charges no maintenance. Paying sets `maintMonths` to 0 and charges only this month (D11).

| 2D | Result | Recorded as (D12, D18) |
|---|---|---|
| 2-4 | Fuel leak: lose 1D × 10% of fuel capacity | Fuel Severity 3 (D18), without the Sev 3 loss |
| 5-7 | Drive damaged. 1D: 1-3 M-drive (Thrust −1, Pilot DM−1); 4-6 J-drive disabled | M-Drive Severity 2 or J-Drive Severity 2 |
| 8-9 | Weapon faulty: a random weapon DM−1 | Weapon Severity 1 |
| 10-12 | Power plant: Power −25%, 1D damage ignoring armour, all crew 2D × 10 rads a week | Power Plant Severity 3, shown as −25% while its last hit was Poor Maintenance |

Records have `source: 'maintenance'` and stack like any hit, so §2-§4 repair them. The radiation is shown on each crew member as a condition with no DM ("Radiation leak aboard …"), removed when the power plant hit is repaired or cleared. The app doesn't track rads. The Jump roll keeps its DM−1 per month behind (Core p.157).

### Effects on other features

- **Ship rolls:** see the table above. The Companion jump sequence ([05 §1.1](05-travel.md)) takes the same J-Drive DM and refusal.
- **Finances:** Buy spares, Replace, the port bill and Pay one month write ledger entries. With the `upkeep` option (HR-13), Pay one month also charges personal incidentals and the card has **Nights ashore…** ([25 §4](25-missions.md#4-upkeep-hr-13)).
- **Cargo:** used tonnage includes `spares`; Cargo hits remove tonnage from lots.
- **Spot inspection** ([Starports, 3](#3-ship-certification)): any critical hit record counts as unrepaired, jury-rigged or not (D19). The Damage notes text no longer counts.

## Companion rules: crew and ship

Traveller Companion optional rules on the Crew and Ship views (built 2026-12-28; code in `js/crewx.js`, `js/shipx.js`, `js/creatures.js`, `js/animals.js`, `js/companion.js`, `js/campaign.js`). Options and conventions: [01](01-architecture.md#companion-rule-options).

### 0.1 Shared: character conditions

A new list on the character: `conditions: [ { id, name, source, dm, applies, stat, statLoss, start, until, note } ]`.

- `dm` is a number added to checks. `applies` says which checks: `all`, `physical` (STR, DEX, END and skills that use them), `mental` (INT, EDU and social and interpersonal skills) or `ship` (shipboard tasks).
- `stat` / `statLoss` record a temporary characteristic loss, such as END lost to hypothermia or Sanity damage. It is applied like damage: current score = score − damage − sum of `statLoss` for that stat.
- `start` and `until` are campaign times (`{year, day, hour}`, §0.2) or null. A condition whose `until` has passed is shown struck through, with a "Clear" button. The app doesn't delete it on its own.
- The task dialog lists active conditions with tick boxes, ticked by default where `applies` matches the roll. Their DMs go into the "other DM".
- Every condition is written to the roll log when added and when cleared.


### 4. Transponders, registry and mortgage escrow

Companion p.158-159. Ship view. Option `transponder`.

#### 4.1 Transponder block

New ship field: `transponder: { mode, identities: [ { name, registry, cls, real, plausible } ], active, flags: { disconnect, cracked, defaultFlag }, shortLog: [ { hex, port, in, out, code } ] }`.

- **Modes:** Active (pings), Passive (answers pings), IFF (military only; answers correct codes), Covert (silent). Covert is logged, and most civilian sets still answer an override pulse. The selector shows the mode's paraphrase.
- **Short log:** each port visit adds an entry when the ship arrives (Set as ship location) and when it leaves (jump).
  - Ports A and B always supply a code.
  - C gives one on 2D ≥ 5 and D on 2D ≥ 10 (interpretation of "most" and "some").
  - E and X never do.
- The log is shown as a list. Gaps are highlighted.

#### 4.2 Modification tasks (p.159)

These are task-dialog presets on the ship sheet. Each logs its time taken.

| Task | Check | Time | On failure |
|---|---|---|---|
| Physical disconnect switch | Electronics (comms), Difficult 10+ | 2D days | Still partly active; garbled replies draw attention |
| Crack transponder security | Electronics (computers), Formidable 14+ | 2D3 days | No access |
| Each change (clear default flag, edit short log) | Electronics (computers), Difficult 10+ | — | A close interrogation shows tampering. The change is flagged `traced` |
| Add a false identity | Electronics (computers), Very Difficult 12+, and Admin, Average 8+ | D3 days | Electronics fails: start again. Admin fails: the identity is "thin" (`plausible: false`) |

Changes need `flags.cracked`. Black-market identity packages cost upwards of MCr1. They can be added by hand, with a ledger entry.

#### 4.3 Mortgage escrow

New finance field: `finance.escrow` (Cr) and `finance.missed` (months).

- **Pay month** moves the mortgage amount from `funds` into `escrow`, not out of the ship. Other monthly costs are paid as now.
- When the ship's location is a **Class A or B** port, the escrow is delivered: a ledger line "Mortgage delivered", and `escrow` returns to 0.
- If funds don't cover the mortgage at Pay month, `missed` goes up by 1. Paying the arrears clears it.
- **Skip alert:** shown when `missed ≥ 2` or the transponder's default flag is set (interpretation of "a long time"). While escrow holds money, the ship isn't flagged, and the panel says payments are waiting. A Class A or B port can cancel an alert.

---


### 5. Starship automation

Companion p.162. Ship view. Option `automation`.

New ship field: `automation`, one of the keys below (default `standard`).

| Level | Cost (hull + drives + power plant) | Crew needed | Shipboard task DM |
|---|---|---|---|
| `crew` Crew-intensive | −40% | +100% | −4 |
| `low` Low | −20% | +40% | −1 after a week in space |
| `standard` Standard | ±0 | ±0 | 0 |
| `enhanced` Enhanced | +25% | −10% | 0 |
| `advanced` Advanced | +50% | −25% | +1 |
| `high` High | +100% | −40% | +2 |

- **The DM** goes into every ship roll (initiative excepted, interpretation) as a separate line.
- **Low automation:** the DM applies once `daysInSpace` > 7. `daysInSpace` is a new ship field. The jump sequence (§1) adds the jump's days, and arrival at a port resets it to 0. Users can edit it.
- **Crew requirement:** shown as a percentage beside the crew roles. It never removes a role the ship needs at least one of (astrogator, pilots for craft in use).
- The app doesn't track build costs, so the cost column is shown for reference only.

---


### 6. Characteristics

Companion p.3-10. Crew view.

#### 6.1 DMs above 15 (`charDM`, p.3)

The Characteristic DM table ([02](02-crew-ship-dice.md#task-checks-core-p59-62)) is extended:

| Score | 15-17 | 18-20 | 21-23 | each further +3 |
|---|---|---|---|---|
| DM | +3 | +4 | +5 | +1 |

```
DM(score) = score ≤ 14 ? Core table : 3 + floor((score − 15) / 3)
```

The UPP's eHex digits already cover values above 15.

#### 6.2 Wealth (WLT, `wlt`, p.3-4)

- **Score:** starts equal to SOC, +1 per Cash benefit roll taken at muster-out (max 15), −1 if injured during a career, −3 if anagathics were used. These are entered by hand, since the app has no character creation.
- **Cash to hand per month** (`WEALTH_CASH`):

  | WLT | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | Cr | 100 | 200 | 400 | 800 | 1,200 | 1,500 | 2,000 | 3,000 | 5,000 | 7,500 | 10,000 | 12,500 | 15,000 | 17,500 | 20,000 |

- **A bigger purchase:** a WLT check, Average 8+ (interpretation: the book gives no difficulty), DM −1 per Cr5,000 spent. On a failure the user chooses between two buttons: "Drop the purchase", or "Lose 1 WLT permanently and try again".
- WLT covers personal spending only. Ship finances are unchanged.

#### 6.3 Luck (LCK, `lck`, p.4-5)

- **Score:** 2D, fixed. Only the referee changes it.
- **Spend:** a "Spend Luck" control in the task dialog adds +1 per point spent. "Spend Luck against" on a roll made against the character adds −1 per point. Spent points are tracked in `lckSpent` and come back with a "New adventure" button.
- **Survive a disaster:** a preset check, Very Difficult 12+ with no characteristic DM. The DM equals the points burned, and those points come off the score permanently.
- **Random victim:** a group tool on the Crew view rolls an opposed LCK check (Average 8+) for the selected characters and names the lowest Effect.

#### 6.4 Morale (MRL, `mrl`, p.5-6)

- **Score:** 2D, +1 per military term, +1 per two disciplined non-military terms (entered by hand).
- **Morale check dialog** (`MORALE_CHECKS`): pick a circumstance for the base difficulty, then shift it by the modifiers.

  | Circumstance | Difficulty |
  |---|---|
  | First injury in a fight | Routine 6+ |
  | Significant injury, or casualties taken | Average 8+ |
  | Serious casualties (30%) | Difficult 10+ |
  | Massive casualties (60%) | Very Difficult 12+ |

  | Modifier | Shift |
  |---|---|
  | Unusual danger, or excessive tedium | 1 level harder |
  | Incredible danger, or unbelievable tedium | 2 levels harder |
  | Good odds or a big reward | 1-2 levels easier |
  | Trusted leader present | 1 level easier |
  | Inspiring leader present | 2 levels easier |

- **Outcomes:**
  - Failure adds the condition "Shaken" (no DM; seeks cover or retreats until rallied).
  - Effect ≤ −6: "Panic / rout".
  - Effect ≥ 6: "Resolute". It offers a Boon on later morale checks until one fails.
- **A rally** is a new morale check, which clears "Shaken" on success.
- **Group morale** = the average MRL of the selected characters.

#### 6.5 Sanity (STY, `sty`, p.7-8)

- **Score:** 2D.
- **A failed STY check** (difficulty chosen by the referee) offers D3 or 1D Sanity loss. The loss is added as a condition (`stat: 'STY'`), not as permanent damage.
- **Recovery:** 1 point per day in safe conditions. The app reduces the loss by 1 each campaign day while the condition is marked "safe".
- **At current STY 0**, the sheet shows "Temporarily insane". A "Permanent" tick box on the loss turns it into a lowered score instead.

#### 6.6 Effective SOC (`effSoc`, p.9-10)

- **New field** `effSoc`, defaulting to SOC.
- **Which one rolls use:** etiquette and knowledge rolls use SOC, and reaction or persuasion rolls use Effective SOC. The task dialog has a SOC / Effective SOC switch when the characteristic is SOC.
- **Titles:** a title field. A warning shows when Effective SOC is 3 or more below the title's requirement (Knight 11, Baron 12, Marquis 13, Count 14, Duke 15).
- **Drift** (shown as help text, not automated): if Effective SOC stays below SOC for 3 months, SOC drops by 1, unless the character passes a Difficult 10+ Admin, Carousing, Deception or Diplomat check. Effective SOC 1+ above SOC raises SOC by 1 after 6 months (for SOC up to 10) or 12 months (11+).
- The p.8-9 descriptions of SOC bands are shown as a tooltip on the SOC box (see §11 for style).

---


### 7. Allies, Contacts, Rivals and Enemies

Companion p.24-29. Crew view. Option `contacts`.

#### 7.1 Record

New character field: `contacts: [ { id, name, kind: 'ally'|'contact'|'rival'|'enemy', affinity 0-6, enmity 0 to −6, power 0-6, influence 0-6, specials: [ d66 ], notes, lastMet } ]`. The old text field is kept as `contactsText`. `lastMet` is a campaign stamp (HR-15 point 4); a contact without one, such as one from character creation, shows "last met before play".

Each row shows the net value (affinity + enmity) and the band names for all four values (`AFFINITY_NAMES`, `ENMITY_NAMES`, `POWER_NAMES`, `INFLUENCE_NAMES`, paraphrased from p.25 and 27).

#### 7.2 Generating one ("Roll details" button)

1. **Affinity and Enmity dice by kind** (`RELATIONSHIP_DICE`):

   | Kind | Affinity | Enmity |
   |---|---|---|
   | Ally | 2D | 0 |
   | Contact | 1D+1 | 1D−1 |
   | Rival | 1D−1 | 1D+1 |
   | Enemy | 0 | 2D |

   A fixed 0 means no roll. Convert each rolled total with `affEnm()`: ≤2 → 0; 3-4 → 1; 5-6 → 2; 7-8 → 3; 9-10 → 4; 11 → 5; ≥12 → 6. Enmity takes the negative.
2. **Power and Influence:** 2D each on `powInf()`: ≤5 → 0; 6-7 → 1; 8 → 2; 9 → 3; 10 → 4; 11 → 5; 12 → 6.
3. **Special characteristics:** present on 2D ≥ 8. Roll D66 on `CONTACT_SPECIALS` (p.28-29). The table's mechanical effects are applied; the others are stored as text. Groups:

   | D66 | Kind of effect |
   |---|---|
   | 11-14 | ±1 to Affinity or Enmity (as listed) |
   | 15 | Becomes milder (Enemy → Rival, Ally → Contact); reroll Affinity and Enmity |
   | 16 | Intensifies (Rival → Enemy, Contact → Ally); reroll |
   | 21-26 | ±1 to Power and/or Influence |
   | 31-36 | Text only: unusual culture, unusual human culture (32, HR-20), AI or very strange human culture (33, HR-20), organisation, opposing group, shady figure |
   | 41-42 | Reroll Enmity (41) or Affinity (42) on 2D; keep the higher |
   | 43-46 | Power or Influence changes; 44 sets Power to 0 and Enmity +1; 46 also creates a new Enemy |
   | 51-56 | Situation text: missing, away, in trouble, lucky, imprisoned, reported dead |
   | 61-62 | Life-changing event text |
   | 63 | Creates a new Contact (if Affinity > |Enmity|) or a Rival (otherwise) |
   | 64 | Kind flips (Ally ↔ Enemy, Rival → Contact); Affinity and Enmity swap |
   | 65 | Roll two more specials |
   | 66 | Roll three more specials |

   - Values stay within 0..6 and −6..0.
   - Once either reaches ±6 it is locked, and later specials don't change it.
   - New contacts created by 46 or 63 are added as rows marked "from <name>", with their own details rolled.

#### 7.3 Meeting again (HR-15, built 2026-12-29)

House rule HR-15 uses the Special Characteristics table in play (`campaign/HOUSE_RULES.md`).

- **Met again** (each row; `metAgain()`): if 26 weeks or more of campaign time have passed since `lastMet`, or there is no `lastMet`, roll 2D. On 8+ something has changed: one D66 on `CONTACT_SPECIALS`, applied exactly as in §7.2 (the same locks, the same new rows for 46 and 63). Under 26 weeks there is no roll. Either way `lastMet` becomes now, and the roll log says what happened.
- **Nudge** (− and + beside Affinity and Enmity; `nudgeRelation()`): ±1 by hand after a meeting or an adventure (HR-15 point 2). "+" means more of it, so Enmity + makes the stored value 1 lower. Values stay within 0..6 and −6..0. The ±6 lock of §7.2 applies only to the table, not to the referee's hand.
- **Adding** a contact on the Crew view sets `lastMet` to now; "Roll details" keeps it.

---


### 8. Training and experience

Companion p.38-39. Crew view. Option `xp`.

New character field: `xp: [ { id, target, kind: 'general'|'dedicated', have, need, study: ''|'casual'|'fulltime'|'taught', weeks } ]`. Each entry is one skill level or characteristic point being worked towards. Points can't be pooled (p.38). House rule HR-14 (built 2026-12-29) changes how points are earned: see below.

**Cost of a skill level** (`xpSkillCost()`): level 0 costs 1, level 1 costs 1, and each level after that costs double the one before: 2, 4, 8, 16, 32. Each level must be bought in turn.

```
need(level) = level ≤ 1 ? 1 : 2^(level − 1)
```

**Cost of a characteristic point** (`xpCharCost()`): STR, DEX and END cost the new value; INT and EDU cost twice the new value. SOC can't be trained.

**Earning points (HR-14: study only, counted in study weeks):**

- **No adventure award.** The Companion's 1 General point per adventure is not used, and the "Award XP" button is gone. New entries are Dedicated; old General entries still show and can be finished.
- **Part-time study** (`casual`, studying around crew duties): 1 Dedicated point per **26** study weeks.
- **Full-time study** (`fulltime`, a passenger or a crew member with no duties): 1 Dedicated point per **17** study weeks.
- **Being taught** (`taught`): every **17** study weeks, an INT check, Average 8+, with DM − the level being learned. Success gives 1 Dedicated point. The teacher must have the skill at the target level + 1 or higher.
- **Study weeks** (`weeks`, `addStudyWeeks()`): a week the Traveller actually studies. Every week in jump counts; a week in port counts only if the Traveller spent it studying. Each studied entry shows "n/26" or "n/17 study weeks" and a **+1 study week** button for port weeks.
- **Jumps count themselves:** when a jump ends on the Ship view (Apply in the jump sequence, or the Emergence button), every crew member on that ship gets the jump's study weeks (`jumpStudyWeeks()`: hours ÷ 168, rounded, at least 1) on each entry being studied. The roll log lists them.
- **When the weeks are reached** the entry offers "Award study point" or "Roll taught check". That uses up one period's weeks; extra weeks carry over.
- The `xp` option must be on for the jump to count study weeks.

**Finishing:** when `have ≥ need`, the entry offers "Gain". That raises the skill or characteristic, logs it, and removes the entry.

---


### 9. Ammunition

Companion p.46-47. Crew view. Option `ammo`.

New weapon fields: `wtype` (`manual`, `semi`, `light`, `support`, `rapid`, `vrf`, `single`), `cap` (rounds), `mode` (normal attack mode), `maxMode`, `empty` (boolean) and `spare` (magazines).

**Standard capacity and normal mode** (`RELOAD_TYPES`):

| Type | Standard capacity | Normal mode |
|---|---|---|
| Manual repeater | 6 | Normal attack |
| Semi-automatic | 12 | Normal attack |
| Light automatic | 30 | Burst |
| Support | 50 | Autofire |
| Rapid fire | 250 | Rapid fire |
| Very rapid fire | 1,000 | Very rapid fire |

**Reload Threshold (RT):**

```
base = max(1, 2 + capacity shift)
RT   = max(1, base + mode shift)

capacity shift: cap within ±20% of 1.5 × standard → −1; of 2 × standard → −2;
                of 2/3 × standard → +1; of 1/3 × standard → +2; otherwise 0
mode shift:     rows on the mode ladder from the weapon's normal mode: each row up −1, each row down +1
```

The minimum is applied after the capacity shift and again after the mode shift. That order reproduces the book's example (p.47).

The mode ladder, top to bottom: Aimed, Normal, Burst, Autofire, Rapid, Very rapid. A new weapon field, `maxMode`, holds the weapon's maximum rate of fire (default: its normal mode). The attack dialog lists Aimed and every mode down to `maxMode`.

**Attack:**

- With the option on, the attack dialog rolls one extra die in a different colour.
- If the die ≤ RT, the weapon is empty after this attack: `empty = true`, and "Reload" replaces "Attack".
- Single-shot weapons are always empty after one attack. Double-barrelled weapons are empty after two.
- Reload uses one `spare` magazine, if there is one.

---


### 12. Animals and encounters

Companion p.87-103 (Animal Encounters); Core p.83-90 (Encounters, Animals, Behaviour, Animal Reactions). Option `animals`.

The app has no animal feature today. The nearest existing pieces are the WBH native-life step, which gives every body a life profile (biomass, biocomplexity, biodiversity, compatibility; [04](04-system-generator.md)), and the world-map biomes ([07](07-world-map.md#biomes)). This section builds on both: creatures are offered only where there is life and a matching biome.

#### 12.1 Creature record

A new collection, `creatures`, one document per creature type:

```
{ id, name, source: 'core'|'companion'|'custom', page,
  hits, speed (m per Minor Action, or text such as 'static', 'drifts'),
  skills:  [ { name, spec, level } ],
  attacks: [ { name, damage } ],
  traits:  [ { key, value } ],        // value: '+4', '-2', '1D, 3m', 'Difficult/2D/1D hours', '1D+3D', 'slow'…
  diet: 'herbivore'|'omnivore'|'carnivore'|'scavenger'|'other',
  behaviour: 'grazer'|'pouncer'|…,     // the Core sub-type, used for reactions (12.5)
  habitat: [ <habitat key> ],          // 12.4
  homeworlds: [ <hex> ],               // where the referee has placed it; empty = anywhere it fits
  notes }
```

The Crew view gets a **Creatures** tab beside the characters, listing all records, with "New creature", "Add from bestiary" and "Duplicate".

**Encounter copies.** Starting an encounter (12.6) makes a temporary group: `{ creatureId, count, hitsCur: [ … one per individual ], status }`. These copies live in the encounter dialog and in the roll log, not in the collection. "Save as a new creature" keeps an altered copy.

#### 12.2 Building a custom creature (Core p.84-89)

**How big a beast** (`ANIMAL_SIZE`, Core p.89). Choosing a size fills in suggested Hits, a Large or Small trait and attack damage:

| Hits | Size trait | Damage | Like |
|---|---|---|---|
| 1-2 | Small (−4) | 1 | mouse |
| 3-5 | Small (−3) | D3 | cat |
| 6-7 | Small (−2) | D3 | dog |
| 8-13 | Small (−1) | 1D | goat |
| 14-28 | — | 1D | human |
| 29-35 | Large (+1) | 2D | horse |
| 36-49 | Large (+2) | 3D | shark |
| 50-70 | Large (+3) | 4D | rhino |
| 71-90 | Large (+4) | 5D | elephant |
| 91-125 | Large (+5) | 6D | carnosaur |
| 125+ | Large (+6) | 7D | whale |

These are suggestions only; every field stays editable.

**Behaviour** (`ANIMAL_BEHAVIOURS`, Core p.89) offers each sub-type's suggested skills when chosen:

| Diet | Sub-types (suggested skills) |
|---|---|
| Herbivore | Filter; Intermittent; Grazer |
| Omnivore | Gatherer (Stealth); Hunter (Survival); Eater |
| Carnivore | Pouncer (Stealth, Recon, Athletics); Chaser (Athletics); Trapper; Siren (Deception); Killer (Melee) |
| Scavenger | Hijacker; Intimidator (Persuade); Carrion-eater (Recon); Reducer |

All animals have Athletics 0 and Survival 0 unless listed (Core p.84).

#### 12.3 Traits (`ANIMAL_TRAITS`)

Each trait is a key with an optional value. Traits with a mechanical effect are applied by the app; the rest show their paraphrase as a tooltip.

**Core traits** (Core p.84-85):

| Trait | Effect in the app |
|---|---|
| Alarm | Reaction result can add 2D more of the same creature, or make them all flee (the dialog offers both) |
| Amphibious | Habitat counts both land and water |
| Armour (+X) | Protection X against every hit |
| Bioelectricity (+X) | Each successful attack adds X damage with the Stun trait |
| Camouflaged | Stealth DM+2 |
| Diseased (difficulty/damage/interval) | Contact offers the agent tool (§10.3) with these values |
| Echolocation, IR/UV Vision | Tooltip only |
| Fast Metabolism (+X) | Initiative DM+X |
| Flyer (speed band) | Tooltip and a "flying" speed line |
| Heightened Senses | Recon and Survival DM+1 |
| Large (+X) | Ranged attacks against it DM+X |
| Poison (difficulty/damage/interval) | A hit offers the agent tool (§10.3) with these values |
| Psionic (X) | PSI X shown |
| Slow Metabolism (−X) | Initiative DM−X |
| Small (−X) | Ranged attacks against it DM−X |

**Companion traits** (p.87-88):

| Trait | Effect in the app |
|---|---|
| Clever | Each time it watches someone work a simple control, 2D ≥ 10 means it has learned it (a button on the encounter) |
| Composite (x+y) | x main parts and y detachable parts. Detached parts have a quarter of the Hits each, tracked separately; harming them doesn't harm the main body |
| Dispersed | Reduced Damage, except blades and fire (full) |
| Energy | Conventional weapons do nothing |
| Explosive (damage, radius) | When exposed to air (for the alga worm, oxygen), a button rolls the damage for everything in the radius |
| Floater | Speed 1 m per round; usually also Gossamer |
| Gigantic | Treated at spacecraft scale for damage dealt and taken (Core p.157); the dialog says so and doesn't apply personal-scale damage |
| Gossamer | Minimum Damage from most weapons (stabbing, crushing, projectile, laser) |
| Ornery | Attacks on 2D ≥ 8, or ≥ 10 if heavily outnumbered, replacing its Fight or Flight attack number |
| Particulate | Fire does full damage; everything else Minimum Damage |
| Strange | Everyone who meets it makes an END check, Difficult 10+. On a failure, 2D + that Effect on `STRANGE_ANIMAL` (below) |
| Tough | Reduced Damage. 1D rounds after it goes down, 2D ≥ 8: it rallies with a quarter of its Hits. The referee may allow repeated rallies until one fails |
| Toxic (range, damage) | A tooltip, and a button that rolls the damage for anyone within range |
| Vacuum | Habitat can include vacuum |

**Damage modifiers** (p.87):

- **Reduced Damage:** each damage die becomes a D3; modifiers are kept (3D−3 becomes 3D3−3).
- **Minimum Damage:** 1 point per die, ignoring modifiers (3D−3 and 3D+2 both do 3).

The damage dialog for attacks on a creature has a weapon-type selector (blade, blunt, stab or impale, projectile, laser or energy, fire, explosive). It picks the rule that applies from the traits, shows it, then subtracts Armour. "Most weapons" in Gossamer is read as everything except fire and explosives (interpretation).

**Strange Animal** (`STRANGE_ANIMAL`, p.88): 2D + the failed END check's Effect (a negative number).

| Total | Result | Condition added |
|---|---|---|
| ≤0 | Panics or faints | Out of action for 3D rounds |
| 1-3 | Recoils and flees | Flees for 1D rounds |
| 4-6 | Freezes | Can't act for 1D rounds |
| 7-9 | Stunned | Can't act for 1 round |
| ≥10 | Startled | DM−4 on Initiative |

These are combat-round conditions: shown in the encounter dialog with a round counter, not timed by the clock.

#### 12.4 Habitats

Habitat keys (`HABITATS`):

| Group | Keys |
|---|---|
| Land | `open`, `shrub`, `forest`, `wetland`, `mountain`, `desert`, `arctic`, `caves`, `anyLand` |
| Water | `freshwater` (rivers and lakes), `shallowSea`, `deepSea`, `vents` |
| Exotic | `thinAtm` (Atmosphere 1-3), `vacuum`, `exoticAtm` (A-C, F), `gasGiant` |

**Where a creature can be met.** A body offers a creature when all of these hold:

1. **Life.** The body has native life: WBH `phys.biomass` ≥ 1, or the world map's estimate ([07](07-world-map.md) "life (biomass)"). Exotic-habitat creatures skip this test, because the book describes several of them spreading between worlds (interpretation). They are marked "rare or introduced".
2. **Habitat.** Land and water keys match the biomes present on the body's world map, through `BIOME_HABITAT` below. Without a generated world map, they match the body's UWP: Hydrographics ≥ 1 for water keys, Hydrographics ≤ 9 for land keys, and any land key matches. Exotic keys match the Atmosphere code, or a gas giant for `gasGiant`.
3. **Homeworlds.** If the creature lists `homeworlds`, the hex must be one of them.

`BIOME_HABITAT` (interpretation, using the world-map biomes):

| Biome | Habitats |
|---|---|
| Grassland, Savanna, Steppe and scrub | `open`, `shrub` |
| Temperate forest, Boreal forest, Rainforest | `forest` |
| Tundra, Cold desert, Ice sheet, Sea ice | `arctic` |
| Desert | `desert` |
| Mountains, Snow-capped peaks | `mountain`, `caves` |
| Shallow sea | `shallowSea` |
| Deep ocean | `deepSea`, `vents` |
| A land hex beside a river or coast | `wetland`, `freshwater` |

`caves` also matches desert and mountain hexes, because Core's carthus lives in desert caves.

#### 12.5 Bestiary presets

"Add from bestiary" copies a preset into the collection. The stat lines are held in `BESTIARY` (code), typed from the books' stat blocks; each preset stores `source` and `page`, and a one-line description written fresh. Habitats are read from the book's descriptions; where a description gives none, the preset gets `anyLand` (interpretation).

**Core Rulebook:**

| Creature | Page | Habitat |
|---|---|---|
| Larker | Core p.84 | `open` |
| Carthus | Core p.86 | `caves`, `desert` |
| Erakruul | Core p.86 | `deepSea` |
| Gazaal | Core p.87 | `open` |
| Klian sea sifter | Core p.87 | `shallowSea` |
| Nibbon | Core p.88 | `forest` |
| Ruuta | Core p.88 | `anyLand` (high clouds) |

**Companion: land animals** (worlds humans can live on, with help at most; p.89-96):

| Creature | Page | Habitat |
|---|---|---|
| Alversen's nightmare | p.89 | `anyLand` (burrows) |
| Rajjer | p.89 | `open` |
| Stingstorm | p.90 | `anyLand` |
| Kanderson's greymass | p.90 | `forest`, `shrub` |
| Riverdipper | p.91 | `freshwater` |
| Peak floater | p.91 | `mountain` |
| Krvn | p.92 | `anyLand` (also swamp and snow) |
| Espaan | p.92 | as krvn (lives with them) |
| Cliffhanger | p.93 | `mountain` |
| 'Trator | p.93 | `anyLand` |
| Oieite'aiy | p.94 | `open` (also hills) |
| Brown forester | p.94 | `forest` |
| Skreee! | p.95 | `mountain` |
| Larulli's predator | p.95 | `anyLand` |
| Sesquipin | p.96 | `anyLand` |

**Companion: aquatic animals** (p.97-99):

| Creature | Page | Habitat |
|---|---|---|
| Vent swarmer | p.97 | `vents` |
| Cuttlehorror | p.97 | `shallowSea`, `deepSea` |
| Bootwrap | p.98 | `shallowSea`, `freshwater` |
| Pointer fish | p.98 | `shallowSea`, `deepSea` (cold water) |
| Lakefang | p.99 | `freshwater` |
| Swamp queen | p.99 | `wetland` |

**Companion: exotic-environment animals** (conditions that kill unprotected humans; p.100-103):

| Creature | Page | Habitat |
|---|---|---|
| Hequib ukide | p.100 | `thinAtm` |
| Death-cloud | p.101 | `vacuum`, `thinAtm` |
| Shade | p.101 | `vacuum` |
| Alga worm | p.102 | `exoticAtm` |
| Kasman | p.102 | `exoticAtm` (interpretation: the book places it in this group) |
| Lobug | p.103 | `thinAtm`, `vacuum` (spread by ships) |
| Species D-8071 (hull net) | p.103 | `gasGiant` |

Two stat blocks need care when typed in:

- **Swamp queen:** the extracted columns are shifted. It is read as attack Drag and Bite (2D); traits Composite (1D+3D), Large (+3); behaviour Carnivore, Trapper. Check this against the PDF page.
- **Shade:** Hits "unknown" and behaviour "inexplicable". It is stored as `hits: null` (the encounter dialog asks the referee) and `behaviour: 'other'` (no reaction roll).

#### 12.6 Encounters

An **Animal encounter** button appears on the system panel for each body with possible creatures, and in the world-map hex tooltip (for that hex's biome).

1. **Choose.** The dialog lists the creatures that fit (12.4). "Random" picks one uniformly (interpretation: neither book has an encounter table). The referee can also pick by hand. **Count** defaults to 1 and is editable; the creature's notes show any pack or herd size from its description.
2. **Distance** (`ENCOUNTER_DISTANCE`, Core p.83-84): 2D + DMs.
   - DMs: clear terrain +3 (open, desert, arctic or sea habitats), forest −2, crowded area −2, in space +4, +2 per 10 tons of a vehicle target, + the highest Recon of Travellers actively looking.
   - Result: ≤2 Close (to 5 m), 3 Short (5-10 m), 4-5 Medium (11-50 m), 6-9 Long (51-250 m), 10-11 Very Long (251-500 m), ≥12 Distant (501-5,000 m).
   - A hiding creature must be spotted: Recon (or Electronics (sensors)) opposed by its Stealth, with Camouflaged adding +2.
3. **Strange check** for each Traveller present, if the creature is Strange (12.3).
4. **Reaction** (`FIGHT_OR_FLIGHT`, Core p.90). When the Travellers disturb it, roll 2D:

   | Behaviour | Flees on | Attacks on |
   |---|---|---|
   | Filter | 5− | 10+ if possible |
   | Intermittent | 4− | 10+ |
   | Grazer | 6− | 8+ |
   | Gatherer | 7− | 9+ |
   | Hunter | 5− | 6+ if larger than the target, else 10+ |
   | Eater | 4− | 5+ |
   | Pouncer | flees if surprised | attacks if it has surprise |
   | Chaser | 5− | attacks if the animals outnumber their prey |
   | Trapper | 5− | attacks if it has surprise |
   | Siren | 4− | attacks if it has surprise |
   | Killer | 3− | 6+ |
   | Hijacker | 6− | 7+ |
   | Intimidator | 7− | 8+ |
   | Carrion-eater | 7− | 11+ |
   | Reducer | 7− | 10+ |

   A result in between means it carries on as before until provoked again ("Roll again"). For the conditional rows, the dialog asks the question (surprise? outnumbered? larger?) and answers from it. Ornery replaces the attack number (12.3).
5. **Fight.** The encounter dialog then works like a small combat panel:
   - **Creature attacks:** 2D + the attack skill (Melee (natural) by default), Average 8+, then its damage, with Bioelectricity and Poison added. The target is picked from the characters present, and damage goes to their sheet as now.
   - **Attacks on it:** the characters' attack rolls add Large or Small to ranged attacks; damage goes through the damage dialog (12.3) and comes off `hitsCur`.
   - **Initiative:** 2D + Fast or Slow Metabolism for the creature; the characters roll as now.
   - **Status from Hits** (Core p.85): at half or less, "may be driven off" (a reaction prompt); at a tenth or less, "unconscious"; at 0, "dead"; at −Hits or less, "destroyed: little to harvest".
6. **Close.** Everything is written to the roll log. "End encounter" discards the copies.

---


## Starports rules: ship and crew

From ***GURPS Traveller: Starports*** p.29 and p.47, built 2026-12-29 (`js/ports.js`). GURPS structure and numbers only; every roll stays Mongoose. Options and conventions are in [03](03-sector-map-trade.md#starports-rules-system-panel); interpretations S8-S11 are listed in [03](03-sector-map-trade.md#starports-rules).

### 3. Ship certification

Starports p.29. Ship view. Option `certification`.

- **The certificate** proves the ship is spaceworthy. It is valid for **5 years**.
- **Getting one:** a Recertify button.
  - It costs **Cr1 per ton** of the ship, plus the tonnage of any small craft carried. A new ship field, `carriedTons`, defaults to 0.
  - It takes **one day**. A tick box, "Done during annual maintenance", records it without advancing the clock. Otherwise the clock moves forward 1 day ([Companion §0.2](05-travel.md#02-shared-the-campaign-hour)), with the usual "Advance the clock" tick box.
  - It writes a ledger entry and sets `cert: { at, until }`, with `until` = `at` + 5 years.
- **Sheet:** a "Certificate" line shows the expiry date, amber in the last 3 months and red once expired. With no `cert`, it shows "No certificate on record".
- **Arrival warning.** When the ship's location is set to a Class A, B or C port (III or better) while the certificate has expired or is missing, the app warns that the port may berth the ship apart and inspect it at once, and may refuse departure until it passes.
- **Spot inspections.** Inspectors can check any Imperial-registered ship at any time, though they rarely do unless something draws their attention. The book gives no odds, so the app doesn't roll for them. A "Spot inspection" button runs a compliance list for the referee:
  - the certificate is valid;
  - maintenance isn't overdue (`maintMonths` 0);
  - there are no unrepaired critical hits: no `critHits` records, jury-rigged ones included ([Damage, repair and maintenance](#effects-on-other-features), D19);
  - the jump drive state is `ok` (Companion §1.5, when on);
  - the transponder isn't tampered (Companion §4, when on).

  A pass costs nothing but time. A failure cancels the certificate (`cert.until` set to now). The fine is left to the referee; the book gives none.

- *Built:* the certificate line, the small-craft tonnage, **Recertify** and **Spot inspection** sit in the ship sheet's top card; the arrival warning is added to "Set as ship location" on the map.

### 4. Arrest and detention

Starports p.47. Crew view. Option `detention`. It needs the Companion `law` option ([Companion §3](03-sector-map-trade.md#3-law-crime-and-weapons)), because it uses that section's crime severities and wanted records.

#### 4.1 Before arrest

A Traveller in trouble short of arrest (a botched Streetwise deal, slow to leave a brawl) can usually talk their way out and pay. The Arrest tool offers a Persuade or Deception check (Average 8+, interpretation of the GURPS reaction or Fast-Talk roll). On a success the matter ends, and the referee enters the payment, which is logged.

#### 4.2 Detention (`DETENTION`, p.47)

Pre-trial detention, in days:

```
days = (Law Level + 1) × severity multiplier
```

| Starports band | Companion severities (§3.1) | Multiplier | Settled by |
|---|---|---|---|
| Minor | Insignificant, Trivial, Very minor, Minor | ×1 | Plea, fine or promise to leave |
| Average | Moderate | ×3 | Plea, fine or promise to leave |
| Serious | Serious and worse | ×10 | Trial: Core Sentencing (p.225) |

The mapping of Companion severities to the three bands is an interpretation. Starports says serious crimes give "10 or more" times the minor time; the app uses ×10 and the referee can edit it.

#### 4.3 Bail and an advocate

Posting bail and hiring an advocate cuts one day of detention per point of Effect on the advocate's check (p.47). The app makes it an Advocate (EDU) check, Average 8+ (interpretation of the GURPS Law roll). The advocate can be a crew member or a hired NPC with a skill level typed in. The book leaves fees and bail to the referee, so they are typed in and logged. Detention can't go below 0 days.

#### 4.4 Results

- The Traveller gets a condition ([Companion §0.1](02-crew-ship-dice.md#01-shared-character-conditions)) named "Detained", with no DM, `until` = now + the days. A tick box can advance the campaign clock by those days.
- **Minor and average charges** end with the settlement the referee picks: plea, fine, or a promise not to return. "Promise not to return" adds a wanted record (§3.4) with the response "banned from the world".
- **Serious charges** go to trial. The Traveller's local record is reported to Imperial authorities even if they escape a sentence or skip bail (p.47). The wanted record gets `reported: true`, and the Companion extradition check (§3.3) treats the record as known on every Imperial world.

- *Built:* an **Arrest and detention** button on the Wanted card (shown when the Companion `law` option is on as well). The advocate can be any character or a hired NPC (skill and EDU DM typed in). A record marked `reported` counts as wanted on every Imperial world (§5) for the map badge and the system panel.

## Interpretations

### Ship damage and repair

D1-D13 came with spec 13 and were confirmed by the user: they are the ruling R-3 in `campaign/HOUSE_RULES.md`. D14-D28 were added when it was built (2026-12-29) and are provisional, under R-6.

D1. **Armour 0** counts as a location the ship doesn't have, so it is rerolled (§1.1).
D2. **Sustained hits come back** after hull repair lowers the damage below a threshold (§1.2).
D3. **Cargo losses** are taken from the largest lots first (§1.3).
D4. **Proper repair difficulty** is Average 8+, as for the Repair System action (§3).
D5. **Parts lookup** uses Effect − Severity, with 0 or less read as 1 (§3).
D6. **A proper repair clears the whole location** (§3).
D7. **No parts are used** on a failed repair, a repair without enough parts, or a failed hull point (§3, §4).
D8. **Spares take cargo space** (§5.1).
D9. **Port mechanics** roll Mechanic 2; labour is 25% of the parts cost, minimum Cr1,000, plus berthing for the days taken; a rush job doubles labour and halves the time (house rule) (§5.2).
D10. **An overdue yard visit** counts as a skipped period for the Poor Maintenance roll (§6.2).
D11. **Paying maintenance clears arrears** without charging the missed months (§6.3).
D12. **Poor Maintenance results** are recorded as critical hits: M-drive Severity 2, J-drive 2, Weapon 1, Power Plant 3 (§6.3).
D13. **Companion drive damage** is repaired as a J-Drive hit of Severity 2 (minor) or 4 (major) (§3).
D14. **What can be jury-rigged:** not Hull, Armour or Cargo hits (their effects are losses, not malfunctions), fuel already lost (Fuel Sev 3+), a destroyed jump drive (J-Drive Sev 3+) or a destroyed computer (Bridge Sev 5) (§2).
D15. **Replacing the last destroyed item** at a location clears the whole hit (§3).
D16. **A destroyed fuel tank** loses the fuel in it: `fuel.cur` goes to 0 (§1.3).
D17. **Ongoing effects follow the current Severity** and don't add up: Power −10% at Severity 1 and 2, Thrust −1 at 2-4. One-off effects (damage, fuel, cargo, armour, weapons) happen once for each Severity reached; a Severity skipped by stacking gives none (§1.3).
D18. **A Poor Maintenance fuel leak** is recorded as a Fuel hit of Severity 3 (the Core Severity that loses a share of the fuel), so it is repaired like the other four results (§6.3).
D19. **The Spot inspection** counts every critical hit record, jury-rigged or not, as unrepaired; the Damage notes text doesn't count (Effects on other features).
D20. **No yard visit recorded** means not overdue, so old ships don't start rolling. An overdue yard visit with no months skipped still triggers the roll, at 2D+1 (§6.2, §6.3).
D21. **Berthing for port repairs** is the weekly fee (Core p.258) ÷ 7 per day taken; R-3.9 speaks of a daily fee, which the book doesn't have (§5.2).
D22. **A failed port repair** costs the time, the berthing and the minimum labour (Cr1,000), and no parts (§5.2).
D23. **A new hit on a jury-rigged location** ends the jury-rig and resets the attempt count (§1.1; Core p.172 says the engineer starts again).
D24. **Ships over 5,000 tons:** Cargo, Weapon and Crew hits use High Guard's tables as text; the app removes no cargo and picks no weapons, but applies Hull +1 (§1.3).
D25. **Cargo hits** take their share of the cargo lots only; spare parts aren't counted or lost (§1.3).
D26. **A Hull Severity increase** on a Hull location already at 6 does 6D, as for stacking (§1.3).
D27. **Port mechanics** add no characteristic DM and no workshop DM: Mechanic 2 is the whole DM (§5.2).
D28. **Engineer speciality** for a repair is the one matching the location (M-drive, J-drive, Power, Life Support for Crew); other locations use the best speciality (§1).

### Ship design details

Added when the ship design details were built (2026-12-29); provisional, under R-6.

SD1. **Smaller bridge.** HG p.19's DM−1 on "spacecraft operations made from within the bridge (for example, Astrogation and Pilot checks)" is applied to the Pilot and Astrogation rolls: Initiative, Plot jump, Manoeuvre, Skim fuel and Wilderness landing. Not to the Engineer's jump check, sensor scans or gunnery.
SD2. **Life support** is Core p.154 in full: each stateroom's cost (Cr1,000 standard; High Cr3,000 and Luxury Cr5,000 from HG p.51, in place of the Cr1,000), plus Cr1,000 for each person awake aboard (every character in a crew station or a room, and every passenger on the list who isn't frozen, whether placed in a room or not), plus Cr100 per frozen passenger, plus brig, barracks and cabin space (HG p.50-51), less Cr1,000 for two people per ton of biosphere (HG p.59). It is the only life support figure: the passenger list's P8 ([20](20-captains-log.md#interpretations)) was changed to match, so passengers aren't added again on top.
SD3. **Medical bay patients:** HG p.62 says three patients per bay, Core p.186 five; the app shows High Guard's.
SD4. **Old fields stay the source:** workshops (`workshops`), fuel processor tons (`fuelProc`) and repair drones (`repairDrones`, taken as 1% of the hull, minimum 1 ton) are shown in the component list but stored where the damage and refuelling rules already read them.
SD5. **Airlocks:** one per full 100 tons (HG p.25), none under 100 tons unless fitted. HG p.58 says "every full 100 tons or part of"; the step rule on p.25 is used.
SD6. **Tonnage and power tally** counts only what the sheet records. Weapons add no power (the ship weapon list has no Power figures) and a holographic hull uses 1 Power per 2 hull tons. Going over either total is a warning: the referee decides what is switched off (HG p.18).

### Companion rules

Numbered C1-C30 as in the original specification. All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28).

C11. **Short-log codes** at C and D ports: 2D ≥ 5 and ≥ 10 (§4.1).
C12. **Skip alert** after 2 missed months (§4.3).
C13. **Automation DM** not applied to initiative (§5).
C14. **WLT purchase check** at Average 8+ (§6.2).
C24. **Gossamer** "most weapons" = all but fire and explosives (§12.3).
C25. **Exotic creatures** are offered without native life, marked rare or introduced (§12.4).
C26. **Biome to habitat** mapping, and `caves` matching desert and mountain hexes (§12.4).
C27. **Bestiary habitats** read from the descriptions; `anyLand` where none is given; kasman as `exoticAtm` (§12.5).
C28. **Random encounter** choice is uniform among the creatures that fit; neither book has an encounter table (§12.6).

### House rules HR-14 and HR-15 (built 2026-12-29)

XP1. **Study weeks replace the timer.** The old `nextAt` date is dropped: an entry that had one starts at 0 study weeks, and the time already passed is not converted (calendar time is not study time). Weeks rise only by the jump hook or the +1 button (§8).
XP2. **A jump counts as one study week** for a normal jump of 148-170 hours (`jumpStudyWeeks()` rounds hours ÷ 168, minimum 1). The week in jump is a study week for the whole crew whatever their duties; whether it counts as part-time or full-time is the entry's own setting.
XP3. **Only crew count automatically.** The jump hook ticks characters in a crew station on that ship. A Traveller travelling as a passenger, or a jump made with the plain Engineer jump roll and jumpSickness off (no emergence step), uses the +1 study week button.
XP4. **Changing the kind of study resets the weeks to 0**, so part-time weeks are never spent at the full-time rate.
CT1. **6 months is 26 weeks** (182 days), the same as HR-14's part-time period.
CT2. **A contact with no `lastMet`** (from character creation or older data) is treated as not met for 6 months or more: the first "Met again" rolls.
CT3. **Met again under 26 weeks** makes no roll but still sets `lastMet`, so the clock starts again from the latest meeting.
CT4. **CONTACT_SPECIALS 32 and 33** say "an unusual human culture" and "a very strange human culture" in place of an alien species or being (HR-20). The table's numbers and effects are unchanged.
