# 13. Ship damage, repair and maintenance (specification)

**Status: specification, not yet built.** Nothing in this document is in `app/js/` yet. When it is built:

- move its sections into the Ships part of [02-crew-ship-dice.md](02-crew-ship-dice.md#ships-ship-view);
- add its fields to the ship record in [01-architecture.md](01-architecture.md#ship-ships);
- move its interpretations into 02's text, marked "interpretation";
- delete it here.

These are the **Mongoose 2e rules** (Core Rulebook, with High Guard where it changes them). Today the Ship view has a free-text "Critical hits and damage notes" box, a Repair button that only rolls Mechanic (EDU), a typed-in monthly maintenance cost and a "Months behind on maintenance" box that gives DM−1 per month on the Jump roll (Core p.157). This document turns those into the full Core procedures: recording damage and critical hits, jury-rigging, proper repairs with spare parts, hull repair, starport repair, and maintenance with the Poor Maintenance table.

They are core rules, so they have no option switch. Old ships load unchanged: their `crits` text stays, shown as "Damage notes", and every new field starts empty.

## Conventions

- **Page references** are printed pages: "Core p.159" is the Core Rulebook, "HG p.27" is High Guard. In both, printed page = PDF page − 1.
- **Tables** get a named constant in brackets after the heading. Outcome text is paraphrased; the app's labels are written fresh from it.
- **Interpretation** marks a choice the book leaves open. Each is listed again under [Interpretations](#interpretations), and its roll-log line must say "interpretation".
- **Time.** Repairs take hours, so they advance the campaign clock, with the hour from [10](05-travel.md#02-shared-the-campaign-hour) §0.2 ("Advance the clock" tick box, on by default). Until §0.2 is built, they log the time taken and don't move the clock. Jury-rigs last 1D hours and use the same clock.
- **Who rolls.** Repairs use the character in the Engineer role, or the user picks any crew member. The task dialog ([02](02-crew-ship-dice.md#task-checks-core-p59-62)) shows both skills where either may be used, and the characteristic choice where the book allows two.

## Ship fields

| Field | Type | Use |
|---|---|---|
| `cost` | number (MCr) | Purchase price, for maintenance (§6.1). Empty means unknown |
| `spares` | number (tons) | Spare parts aboard (§5) |
| `critHits[]` | see §1.2 | Structured critical hits |
| `sustained` | integer | How many 10% damage thresholds have already given a Sustained Damage hit (§1.3) |
| `workshops` | integer | Workshops aboard, HG p.63 (§3) |
| `repairDrones` | boolean | Repair drones aboard, Core p.185 (§2) |
| `autoRepair` | 0, 1, 2 | Auto-Repair software level, Core p.161 (§2) |
| `lastYard` | campaign stamp | Last annual maintenance at a shipyard (§6.2) |
| `mount` on each weapon | `turret` / `barbette` / `small bay` / `medium bay` / `large bay` / `spinal` | For High Guard's large-ship rule (§1.1) |

`maintMonths` and `hull` already exist. `crits` (text) stays as free notes.

---

## 1. Recording damage

### 1.1 Damage and critical hits (Core p.168-169; HG p.27)

A **Damage** button on the ship sheet opens a dialog:

1. **Damage after armour.** The user types the damage that got through. It comes off `hull.cur` (never below 0).
2. **Critical hit?** A tick box, on by default when the user also types an attack **Effect of 6 or more** (Core p.168: a critical hit needs Effect 6+ and damage that gets past the armour).
   - **Severity** = Effect − 5 (Core p.169).
   - **High Guard, large ships** (HG p.27). The dialog asks the attacking weapon's mount, and ignores the critical hit when:
     - the target is over 2,000 tons and the weapon is a turret or barbette;
     - the target is over 10,000 tons and the weapon is anything but a medium bay, large bay or spinal mount;
     - the target is over 100,000 tons and the weapon is anything but a large bay or spinal mount.

     Spinal mounts always cause critical hits.
3. **Location** (`CRIT_LOCATION`, Core p.169): 2D.

   | 2D | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
   |---|---|---|---|---|---|---|---|---|---|---|---|
   | Location | Sensors | Power Plant | Fuel | Weapon | Armour | Hull | M-Drive | Cargo | J-Drive | Crew | Bridge |

   A location the ship doesn't have is rerolled (Core p.169): Weapon with no weapons, J-Drive with `jump` 0, Cargo with `cargo.cap` 0, Armour with `armour` 0 (interpretation: an unarmoured hull has nothing there to damage).
   The user can pick the location instead, for a called shot (Core p.169: DM−2 to the attack at Short range or closer, with the attacker choosing the location).
4. **Stacking** (Core p.169). If the location already has a critical hit, its Severity becomes the higher of the new Severity and the old one + 1. Severity never goes above 6. A location already at 6 takes **6D extra damage** instead, ignoring armour.
5. **Apply.** The dialog shows the effect (§1.4), applies what the app can track, and writes the hit and the damage to the roll log and to `critHits`.

### 1.2 Critical hit records

```
critHits: [ { id, loc, sev, at, source: 'combat' | 'sustained' | 'maintenance', jury: null | { until }, destroyed: [ ... ], note } ]
```

- One record per location. Stacking (1.1 step 4) changes `sev` on the existing record.
- `destroyed` lists anything the hit destroyed outright: a weapon (by index), the fuel tank, the jump drive, a bridge station, the computer. Those can't be repaired with spare parts (§3).
- `jury.until` is set by a successful jury-rig (§2). While it is in the future, the hit's effects are suspended.
- The ship sheet shows a **Critical hits** panel: one row per location with the Severity, the current effect, any "jury-rigged until 14:00" note, and Jury-rig and Repair buttons.

### 1.3 Sustained damage (Core p.169)

Each time the ship's total damage reaches another 10% of its **starting** Hull (`hull.max`), it takes a Severity 1 critical hit at a random location (rolled as in 1.1 step 3, stacking as in step 4).

```
thresholds reached = floor( (hull.max − hull.cur) / (hull.max × 0.1) )
```

When that number is higher than `sustained`, the Damage dialog rolls one Sustained hit for each new threshold and raises `sustained` to match. Hull repair (§4) lowers `sustained` when the damage drops back below a threshold (interpretation), so a repaired ship can take those hits again. This applies to ships of every size (HG p.27).

**Hull 0** (Core p.168): the ship is wrecked, inoperable and beyond economic repair. The sheet shows "Wrecked". The app doesn't delete the ship.

### 1.4 Critical hit effects (`CRIT_EFFECTS`, Core p.170)

"Hull +1" means the Hull location's Severity also rises by 1 (or by 1D where marked), which applies the Hull effect for the new Severity. Hull effects are extra damage that ignores armour, so they can set off Sustained hits.

| Location | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Sensors | Sensor checks DM−2 | Out beyond Medium | Out beyond Short | Out beyond Close | Out beyond Adjacent | Disabled |
| Power Plant | Power −10% | Power −10% | Power −50% | Power 0 | Power 0; Hull +1 | Power 0; Hull +1D |
| Fuel | Leak 1D tons/hour | Leak 1D tons/round | Lose 1D × 10% of fuel | Tank destroyed | Tank destroyed; Hull +1 | Tank destroyed; Hull +1D |
| Weapon | Random weapon DM−1 | Random weapon disabled | Random weapon destroyed | Random weapon explodes; Hull +1 | D3 weapons explode; Hull +1 | 1D weapons explode; Hull +1 |
| Armour | −1 | −D3 | −1D | −1D | −2D; Hull +1 | −2D; Hull +1 |
| Hull | 1D damage | 2D | 3D | 4D | 5D | 6D |
| M-Drive | Control checks DM−1 | DM−1, Thrust −1 | DM−1, Thrust −1 | DM−1, Thrust −1 | Thrust 0 | Thrust 0; Hull +1 |
| Cargo | 10% destroyed | 1D × 10% | 2D × 10% | All | All; Hull +1 | All; Hull +1 |
| J-Drive | Jump checks DM−2 | Disabled | Destroyed | Destroyed; Hull +1 | Destroyed; Hull +1 | Destroyed; Hull +1 |
| Crew | Random occupant 1D damage | Life support fails in 1D hours | 1D occupants 2D damage | Life support fails in 1D rounds | All occupants 3D damage | Life support fails |
| Bridge | Random station disabled | Computer reboots (no software this round and next) | Computer bandwidth −50% | Random station destroyed; occupant 1D × 1D damage | Computer destroyed | Random station destroyed; occupant 1D × 1D damage; Hull +1 |

**Ships over 5,000 tons** (HG p.27): Cargo and Weapon hits use HG's percentage table (Severity 1: 2D% disabled; 2: D3 × 10% disabled; 3: 1D × 10% destroyed; 4: all destroyed; 5-6: all destroyed and Hull +1). Crew hits use HG's crew table (1% to 25% of the crew lost, with DMs and life support failure). These are shown as text; the app doesn't track crew numbers.

**What the app applies** while a hit is active (not jury-rigged):

| Location | Applied by the app |
|---|---|
| Sensors | Sev 1: DM−2 on the Sensors roll. Sev 2-5: the range limit is shown, and the range list in Fire weapon greys out bands beyond it. Sev 6: Sensors roll refused |
| Power Plant | Shown as effective Power beside `power` |
| Fuel | Sev 3: `fuel.cur` reduced when applied. Sev 4+: fuel capacity shown as 0 until repaired. Leaks (Sev 1-2) are shown; the user takes the fuel off |
| Weapon | The weapon is picked at random from `weapons[]` when applied and named in the record. DM−1 is added to its Fire roll; disabled or destroyed weapons can't fire |
| Armour | Shown as effective Armour |
| Hull | Damage applied at once |
| M-Drive | DM−1 on Manoeuvre and Skim fuel rolls; effective Thrust shown and used for initiative |
| Cargo | The percentage is applied to cargo lots by tonnage, largest first (interpretation), with a ledger note |
| J-Drive | Sev 1: DM−2 on the Jump roll. Sev 2+: Jump roll refused (disabled or destroyed) |
| Crew, Bridge | Shown as text; the referee applies them |

---

## 2. Jury-rigging: the Repair System action (Core p.172)

A **Jury-rig** button on a critical hit row.

- **Check:** Engineer, Average 8+, INT or EDU, 1 combat round. DM −Severity.
- **Persistence:** DM+1 for each earlier round spent on the same hit (cumulative). The dialog counts the attempts, and resets the count if that location takes another hit.
- **Success:** the hit's effects stop for **1D hours** (`jury.until` = now + 1D hours). After that they return.
- **Limits:** only the effects of critical hits can be jury-rigged. Hull damage and anything destroyed can't, and need the ship out of combat (§3, §4).
- **Repair drones** (Core p.185; HG p.54). With `repairDrones` on, a Traveller with Electronics (remote ops) can make the attempt. Their Engineer level counts as 1 or their Electronics (remote ops) level, whichever is lower. Under High Guard this is an extra Repair System action, on top of the engineer's.
- **Auto-Repair software** (Core p.161, needs repair drones). Level 1 or 2 gives that many extra attempts per round, or that much DM on one attempt, or a split of the two. The dialog offers both.

## 3. Proper repair of a critical hit (Core p.159)

A **Repair** button on a critical hit row.

- **Check:** Engineer or Mechanic, Average 8+ (interpretation: the book gives no difficulty, so this uses the Repair System action's), EDU or INT, **1D hours**.
- **Workshop** (HG p.63): each workshop lets two Travellers use Mechanic aboard with DM+2. The dialog adds it when `workshops` ≥ 1.
- **Spare parts** (`CRIT_REPAIR_PARTS`, Core p.159): look up **Effect − Severity** (interpretation of "the Effect of the check determines how many spare parts are required, minus the Severity"):

  | Effect − Severity | 1 or less | 2 | 3 | 4 | 5 | 6+ |
  |---|---|---|---|---|---|---|
  | Spare parts | 1 ton | 0.8 tons | 0.6 tons | 0.4 tons | 0.2 tons | none |

  A result of 0 or less counts as 1 (interpretation: the table starts at 1).
- **Success** with enough `spares` aboard: the parts are used up, the hit is cleared (the whole location, all its Severity; interpretation) and its effects end.
- **Success without enough parts:** the repair can't be finished. The dialog says how many tons are missing and nothing is used up (interpretation).
- **Failure:** the hours are spent, no parts are used and the hit stays (interpretation).
- **Destroyed items** (weapons, the fuel tank, the jump drive, bridge stations, the computer) can't be repaired with spare parts (Core p.159). They must be replaced. A **Replace** button asks for the cost, which the referee enters because the app doesn't track component prices. It writes a ledger entry and clears the item. Replacement needs a shipyard (§5.2).

## 4. Hull repair (Core p.159)

A **Repair hull** button, shown when `hull.cur` < `hull.max`.

- **Each Hull point** is a Routine (6+) Mechanic check, INT or EDU, taking **1 hour** and using **1 ton of spare parts**.
- **The dialog** asks how many points to try. It rolls them one at a time and stops when the points are done, the spares run out, or the user stops it. It reports points restored, failures, hours spent and tons used.
- **A failure** costs the hour but no parts (interpretation).
- Workshop DM+2 applies (§3).
- Points restored raise `hull.cur`, and may lower `sustained` (§1.3).
- **A wrecked ship** (Hull 0) can't be repaired this way (Core p.168).

## 5. Spare parts and starports

### 5.1 Spare parts (Core p.159)

- They cost **Cr100,000 per ton**. A **Buy spares** button takes the tons and writes the ledger entry.
- **Storage** (interpretation): spares take cargo space. Cargo used = lots + `spares`.
- **Where to buy** (Core p.258): starports with **Repair** facilities (Class A, B and C) have plenty of spare parts. The button warns, but still allows it, when the ship's location isn't a Class A-C port.

### 5.2 Starport repairs (Core p.257-258)

- **Class A, B and C** have Repair facilities: any damage and critical hit can be fixed there.
- **Class D** has Limited Repair: Hull damage only.
- **Class E and X:** no repairs.
- **Shipyards** replace destroyed items: Class A (all ships), Class B (spacecraft, 100-5,000 tons), Class C (small craft under 100 tons).

The book gives no price for port labour. A **Port repairs** option in the repair dialogs uses the port's mechanics instead of the crew. They roll with Mechanic 2 (house, a competent dock crew), charge the spare parts at Cr100,000 a ton, and add a **labour charge of 25% of the parts cost, minimum Cr1,000** (house, confirmed by the user). The ship also pays the port's daily berthing fee (Core p.257) for each day the work takes. A **Rush job** tick doubles the labour charge and halves the repair time (round up). The labour figure can still be edited. The dialog refuses work the port class can't do.

## 6. Maintenance (Core p.154, p.183)

### 6.1 Monthly cost

```
maintenance per month = purchase cost / 12,000      (0.1% a year, Core p.154; ÷1,000 then ÷12, Core p.183)
```

Leave out the cost of carried craft (Core p.183). A **Set from cost** button beside "Maintenance / month" fills `finance.maintenance` from `cost`. The Core free trader (MCr36.94) gives Cr3,078 a month, as printed on Core p.190.

### 6.2 Annual shipyard maintenance

- Once a year, maintenance must be done at a shipyard (Core p.154).
- An **Annual maintenance done** button sets `lastYard` to now. It warns if the ship's location isn't a Class A-C port.
- The sheet shows the last date, amber after 11 months and red after 12.
- **Interpretation:** an overdue yard visit counts as one skipped period for the Poor Maintenance roll (§6.3) until it is done.

### 6.3 Skipped maintenance and the Poor Maintenance table (`POOR_MAINT`, Core p.154)

The **Pay one month** button gains a tick box, "Skip maintenance this month".

- **Skipping** leaves maintenance out of the payment and adds 1 to `maintMonths`.
- **Paying** sets `maintMonths` to 0. Only this month's cost is charged; arrears aren't (interpretation).
- **The roll.** Core says that after maintenance is skipped, every following period rolls 2D + the number of periods skipped. When Pay one month is pressed and the ship is already behind (`maintMonths` ≥ 1 before this month's choice), the app rolls 2D + `maintMonths` (+1 if the yard visit is overdue). On **8+** the ship takes a Poor Maintenance critical hit:

  | 2D | Result |
  |---|---|
  | 2-4 | Fuel leak: lose 1D × 10% of fuel capacity |
  | 5-7 | Drive damaged. 1D: 1-3, M-drive: Thrust −1 and Pilot checks DM−1; 4-6, J-drive disabled until repaired |
  | 8-9 | Weapon faulty: one random turret (or weapon) DM−1 to attack |
  | 10-12 | Power plant: Power −25%, 1D damage ignoring armour, all crew 2D × 10 rads per week |

- **Records:** each result is added to `critHits` with `source: 'maintenance'`, at the matching location. M-drive is Severity 2, J-drive Severity 2, Weapon Severity 1, Power Plant Severity 3 (interpretation: the Core severity whose effect is closest), so §2-§4 repair them the same way.
- **Radiation** is shown on the crew as a note. The app doesn't track rads.
- The existing **Jump roll DM** of −1 per month behind (Core p.157) stays.

---

## Effects on other features

- **Ship rolls** ([02](02-crew-ship-dice.md#ships-ship-view)):
  - Sensors, Manoeuvre, Skim fuel, Jump and Fire weapon take the DMs of active hits (§1.4).
  - Initiative uses effective Thrust.
  - The old Repair button opens a chooser: jury-rig a hit, repair a hit, or repair hull.
- **Finances:** Buy spares, Replace, port labour and Pay one month write ledger entries as now.
- **Cargo:** used tonnage includes `spares`. Cargo critical hits remove tonnage from lots.
- **Companion jump sequence** ([10](10-companion-rules.md) §1): an active J-Drive hit gives DM−2 (Severity 1) or blocks the jump (Severity 2+), as for the Jump roll. The Companion's Very Bad Jump drive states (`jdrive`, §1.5) are separate. Their "minor" and "major" repairs are done with the §3 Repair dialog as a J-Drive hit of Severity 2 and 4 (interpretation).
- **Starports spec** ([12](12-starports.md) §3): a Spot inspection counts any active critical hit as a failure, in place of the `crits` text check.

## Tests to add

On a new `test/ship.html`, with forced dice:

1. **Severity:** Effect 6 gives Severity 1; Effect 9 gives 4.
2. **Stacking:** a Severity 2 hit on a location at Severity 3 makes it 4. A Severity 5 hit on a location at 2 makes it 5. A hit on a location at 6 adds 6D damage and leaves it at 6.
3. **Sustained damage:** a ship of Hull 80 taking 17 damage from full gets two Sustained hits. Taking 3 more gets none. Repairing back to 75 Hull, then taking 4 damage, gets one again.
4. **High Guard:** a 3,000-ton ship hit by a turret takes no critical hit; by a medium bay, it does. A 200,000-ton ship hit by a medium bay takes none; by a spinal mount, it does.
5. **Rerolls:** a ship with `jump` 0 and no weapons never records a J-Drive or Weapon hit.
6. **Parts table:** Effect 4 on a Severity 1 hit uses 0.6 tons. Effect 2 on Severity 3 uses 1 ton. Effect 8 on Severity 1 uses none.
7. **Hull repair:** with 2 tons of spares and 5 points to fix, the dialog stops after the second success. A failure uses an hour and no parts.
8. **Maintenance:** cost MCr36.9405 gives Cr3,078 a month (rounded). Skipping one month makes no roll. Pressing Pay one month while 1 month behind rolls 2D+1, and an 8+ adds a Poor Maintenance hit.
9. **Jury-rig:** a successful jury-rig suspends a Sensors Severity 1 hit, so the Sensors roll has no DM−2 until `jury.until` passes.
10. **Old data:** a ship saved before this change loads with its `crits` text shown as Damage notes and no `critHits`.

## Interpretations

All of these were confirmed by the user.

1. **Armour 0** counts as a location the ship doesn't have, so it is rerolled (§1.1).
2. **Sustained hits come back** after hull repair lowers the damage below a threshold (§1.3).
3. **Cargo losses** are taken from the largest lots first (§1.4).
4. **Proper repair difficulty** is Average 8+, as for the Repair System action (§3).
5. **Parts lookup** uses Effect − Severity, with 0 or less read as 1 (§3).
6. **A proper repair clears the whole location** (§3).
7. **No parts are used** on a failed repair or a repair without enough parts (§3, §4).
8. **Spares take cargo space** (§5.1).
9. **Port mechanics** roll at Mechanic 2 (house); labour is 25% of parts cost, minimum Cr1,000, plus berthing for the days taken; a rush job doubles labour and halves the time (house) (§5.2).
10. **An overdue yard visit** counts as a skipped period for the Poor Maintenance roll (§6.2).
11. **Paying maintenance clears arrears** without charging the missed months (§6.3).
12. **Poor Maintenance results** are recorded as critical hits of Severity 2, 2, 1 and 3 (§6.3).
13. **Companion drive damage** is repaired as a J-Drive hit of Severity 2 (minor) or 4 (major) (Effects on other features).

## Open questions

1. **Vehicles.** Settled: vehicle records, damage and repair are specified in [15-vehicles.md](15-vehicles.md).
2. **Fleet combat.** HG p.121's fleet Repair System (Crew Skill × 5 minus Severity) is for fleet battles, which the app doesn't run.
3. **Combat rounds.** Settled: the space combat tracker ([16-space-combat-tracker.md](16-space-combat-tracker.md) §3.4) counts leaks, life support "within 1D rounds" and jury-rig durations on its round clock. Outside a tracked combat, the dialogs still count them as now.
