# 15. Vehicles

**Status: built 2026-12-29.** This is now the screen document for vehicles. The rules are in `js/vehicles.js` (no DOM; dice go through `setRoller`, so tests can force them), the screen in `js/vehicles-ui.js`, and the tests in `test/vehicles.html`.

**Where it is:** the **Vehicles** tab of the Ship view, after Ship sheet and Space combat. It lists every vehicle as chips, with **New vehicle** (blank or a Core preset, carried by a ship or on a world, optionally bought used, optionally paid for by a ship or a character). Each vehicle has a sheet with these cards: the stats (skill, Agility, speed and cruise bands, range, crew, cargo, shipping, cost, traits, where it is, driver, who pays); **Status** (Hull and fuel bars, armour per facing, what critical hits are doing, and the Trip, Refuel, Collision and Detect tools); **Driving and vehicle combat** (our band, the target's band, the evasive and dogfight DMs, dogfight enemies and weave score, kept for the session only, and the Control check, Dogfight, Evasive action, Weave, Ram, Stunt and Vehicle mishap buttons); **Weapons** (Fire rolls Heavy Weapons (vehicle) with the band, dogfight, evasive and critical-hit DMs, and spends ammunition by the Auto score); **Damage and repair** (Attack this vehicle, the critical-hit table with Jury-rig, Repair and Replaced, Repair hull, Pay maintenance, the yearly workshop day); **Equipment**; **Quirks and notes**.

On the Ship sheet, carried vehicles are listed under Cargo with their shipping tons and maintenance (the name opens the vehicle), their tons count in the cargo used, and **Pay one month** adds a ledger line for each one's maintenance.

**Not built yet:** the Companion hazard tools don't pick a vehicle (the Vehicle mishap button opens them as they are); a grav vehicle can't join the space combat tracker; fuel leaks of minutes or rounds empty the tank at once.

This adds vehicle records: the ship's air/raft, a rented ground car, a captured g/carrier. Each has a sheet with its stats, damage and critical hits, and tools for driving, vehicle combat, collisions, repair and maintenance. These are the **Mongoose 2e Core rules** (Core p.136-143) with the Vehicle Handbook's general rules (VH p.3-4). Vehicle design from the Vehicle Handbook is not included.

It closes open question 1 of [13-ship-damage-repair.md](13-ship-damage-repair.md#open-questions).

## Conventions

- **Page references** are printed pages: "Core p.140" is the Core Rulebook, "VH p.3" the Vehicle Handbook. In both, printed page = PDF page − 1.
- **Tables** get a named constant in brackets after the heading. Outcome text is paraphrased.
- **Interpretation** marks a choice the books leave open, listed under [Interpretations](#interpretations).
- **Time** uses the campaign hour of [10](05-travel.md#02-shared-the-campaign-hour) §0.2 where repairs take hours.
- **Who rolls:** the character assigned as driver, or any character the user picks. With no character, R-4 applies (characteristic 7, unskilled DM−3).

## 1. The vehicle record (`vehicles`)

```
{ id, name, model, tl, skill: 'Drive (wheel)' | 'Drive (track)' | 'Drive (walker)' | 'Flyer (grav)' | 'Flyer (wing)' | 'Flyer (rotor)' | 'Seafarer (…)',
  agility,                          // DM on every control check
  speed: 0-10, cruise: 0-10,        // Speed Band Numbers (max and cruise; cruise defaults to speed − 1)
  range, cruiseRange,               // km (cruiseRange defaults to range × 1.5)
  rangeLeft,                        // km of fuel or charge left, default = cruiseRange
  crew, passengers, cargo,          // cargo in tons
  hull: { max, cur },
  armour: { front, rear, sides },   // roof = half sides, floor = half rear unless set
  armourRoof, armourFloor,          // optional overrides
  shipping,                         // tons aboard a ship
  spaces,                           // optional, Vehicle Handbook Spaces (for the detection size DM)
  cost,                             // Cr
  traits: [ 'open', 'afv', 'atv', 'offroad', 'tracked', 'aquatic' ],
  equipment: { autopilot: skill level or null, comms: km, nav: DM, sensors: { dm, km }, lifeSupport: days },
  weapons: [ { name, mount: 'turret' | 'front' | 'rear' | 'left' | 'right', damage, range /* km */, traits, mag, magMax, magCost } ],
  critHits: [ { location, severity, at, jury } ],   // as ship critical hits, 13 §1.2
  sustained,                        // 10% thresholds already counted
  homeSA: { size, atm },            // for aircraft (Flyer other than grav)
  location: { shipId } | { hex, place },
  driver,                           // charId
  quirks: [ text ], notes }
```

- A vehicle aboard a ship (`location.shipId`) uses its **shipping** tons of the ship's space. The Ship view lists carried vehicles under Cargo, and their shipping tons count against `cargo.cap` unless the user marks them as in a hangar or vehicle bay (`inBay: true`).
- Vehicles over 30 shipping tons may ship at half their tonnage, minimum 30 (VH p.3).

### Presets (`VEHICLE_PRESETS`, Core p.136-148)

"New vehicle" offers the Core vehicles as presets. The three most used are given here (checked against the page images):

| Vehicle | TL | Skill | Agility | Speed (cruise) | Range (cruise) km | Crew | Pass. | Cargo t | Hull | Shipping t | Cost | Armour F/R/S | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Air/raft (Core p.144) | 8 | Flyer (grav) | +1 | High (Medium) | 1,000 (1,500) | 1 | 5 | 0.25 | 16 | 4 | Cr250,000 | 10/10/10 | Open; autopilot (improved), comms (improved), Computer/1, nav (basic), sensors (basic). Cargo version: 0 passengers, 1.5 t |
| ATV (Core p.144) | 12 | Drive (wheel) | −2 | High (Medium) | 600 (900) | 1 | 7 | 2.5 | 60 | 10 | Cr155,000 | 6/6/6 | Aquatic drive, comms and nav and sensors (improved), Computer/1, life support (short term), small turret (empty). Tracked version: Drive (track), Medium (Slow), Cr175,000 |
| Ground car (Core p.137) | 8 | Drive (wheel) | +0 | Medium (Slow) | 400 (600) | 1 | 3 | 0.5 | 12 | 3 | Cr6,500 | 2/2/2 | Entertainment, nav (basic) |

The other Core vehicles (Brutus heavy cargo truck, cargo lifter, g/bike, g/racer, Gecko assault vehicle, gunskiff, personal land yacht, g/carrier; Core p.145-148) are transcribed **from the page images** when building, because the extracted text interleaves the two stat blocks on each page.

## 2. Movement (Core p.136-138)

**Speed bands** (`SPEED_BANDS`):

| No. | Band | km/h | No. | Band | km/h |
|---|---|---|---|---|---|
| 0 | Stopped | 0 | 6 | Fast | 300-500 |
| 1 | Idle | 1-20 | 7 | Very Fast | 500-800 |
| 2 | Very Slow | 20-50 | 8 | Subsonic | 800-1,200 |
| 3 | Slow | 50-100 | 9 | Supersonic | 1,200-6,000 |
| 4 | Medium | 100-200 | 10 | Hypersonic | 6,000+ |
| 5 | High | 200-300 | | | |

- A vehicle changes speed by one band per combat round at Fast or below, or one band per minute above it.
- **Cruising** at one band below maximum gives 50% more range.
- **Off-road** ground vehicles (Drive skill): DM−2 to control and maximum speed −2 bands, unless the vehicle is off-road capable (`offroad`, `atv`, `tracked`, or Drive (track)). Rough terrain (heavy forest, broken ground, 20-50% slopes) is impassable to ordinary ground vehicles; capable ones cross it at DM−2 and −2 bands.
- **Aircraft** (Flyer other than grav) work only on worlds within 2 of their home Size and Atmosphere, at DM−1 if not exactly matching, and need Atmosphere 1+. Grav vehicles ignore Size and Atmosphere.
- **Terrain traits** (VH p.4): ATV DM+2, off-roader DM+1, tracked DM+4 to Drive checks in difficult terrain.
- **Towing** (VH p.4): DM−2 on Agility checks, and −1 band per 25% of the vehicle's Spaces towed (or part).

### Trip tool

A **Trip** button on the sheet: distance (typed, or picked as two points on the world map, [07](07-world-map.md)), band, terrain (road / off-road / rough). It shows the time at the middle of the band's km/h range (interpretation), the fuel used (distance, against `rangeLeft`, scaled by range ÷ cruiseRange when not cruising), and any control check the terrain calls for. **Go** subtracts the fuel and advances the campaign clock. **Refuel** resets `rangeLeft`.

## 3. Vehicle actions and combat (Core p.138-139)

The vehicle moves on the driver's Initiative. The driver spends a Minor action each round for simple driving, or a Significant action for any of the actions below. Every control check adds the vehicle's **Agility**, and the Drive System critical-hit DM if any.

A **Vehicle action** dialog lists:

| Action | Check | Effect |
|---|---|---|
| Dogfight | Opposed skill checks, DM−1 per extra enemy; needs to be within 1 km and one Speed Band | Winner places the loser in a chosen fire arc and picks which of the loser's arcs it sits in; winner DM+2, loser DM−2 to attacks this round. A draw: only turrets can fire. Next round the previous winner adds the difference |
| Evasive action | Skill check | Effect as a negative DM to attacks on the vehicle and its passengers, and to attacks made from it, until the driver's next action |
| Manoeuvre | None | Avoid obvious obstacles, move from one enemy fire arc to another |
| Ram | Skill check | Collision (§5); dodging and evasive action apply |
| Stunt | Referee sets the difficulty | One extra fire arc for a round, a task chain for passengers, up to three manoeuvres, or an otherwise impossible move |
| Weave | Skill check at DM − weave score (1 to current band number) | Failure: crash (§5). Success: pursuers must weave at the same DM or break off |

**Attacking from a vehicle:**

- Vehicle weapons use **Heavy Weapons (vehicle)**; ranges are in km.
- Beyond 1 km is Extreme range unless the weapon has Scope.
- Weapons on a closed vehicle can't fire at targets within 5% of their range.
- Fire arcs apply (turrets fire in any direction).
- DM−1 per Speed Band difference between attacker and target, for passengers too.
- **Closed vehicles:** visible occupants have cover equal to the armour of the facing; hidden occupants can't be attacked. Up to two people per arc can fire out of a civilian vehicle, one per arc from a military one. **Open vehicles:** no cover; anyone aboard can fire in any direction.

**Attacking a vehicle** (an attack dialog option, "Target is a vehicle"):

- DM+1, plus +1 per full 10 shipping tons (max +6).
- The facing hit sets the armour: front, rear or sides; roof = half sides, floor = half rear.
- Against weapons of less than 4D damage, or with Stun, the vehicle has **extra armour equal to its TL** on every facing.
- Damage − armour comes off `hull.cur`. At 0 the vehicle is wrecked.

## 4. Critical hits and sustained damage (Core p.140-141)

- **Critical hit:** an attack with Effect 6+ that does damage. Roll 2D on `VEHICLE_CRIT_LOCATION`: 2-3 Fuel, 4 Power Plant, 5 Weapon, 6 Armour, 7 Hull, 8 Cargo, 9 Occupants, 10 Drive System, 11-12 Systems. Reroll a location the vehicle lacks. **Severity = Effect − 5.**
- **Repeat hits:** a location already hit takes the higher of the new Severity and the old + 1. At Severity 6 it takes no more criticals; instead each further one does 6D extra damage.
- **Sustained damage:** each time cumulative damage passes another 10% of starting Hull, a Severity 1 critical at a random location. (As for ships, R-3 point 2: repairs that bring damage back below a threshold reset it.)
- Extra damage from critical effects ignores armour.

**Effects** (`VEHICLE_CRIT_EFFECTS`, Severity 1 → 6):

| Location | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Fuel | Leak, dry in 2D hours | Dry in 1D hours | Dry in 1D minutes | Dry in 1D rounds | Explodes, Hull Severity +1 | Explodes, Hull Severity +1D |
| Power plant | Speed −1 band | −D3 bands | −1D bands | Speed 0 | Speed 0, Hull +1 | Speed 0, Hull +1D |
| Weapon | Random weapon DM−2 | Disabled | Destroyed | Explodes, Hull +1 | Explodes, Hull +1 | Explodes, Hull +1 |
| Armour | Facing −1 | −1D | −1D | −2D | −2D, Hull +1 | −2D, Hull +1 |
| Hull | 1D damage | 2D | 3D; watercraft take on water | 4D; watercraft sink in 1D hours | 5D; sink in 1D minutes | 6D; sink in D3 rounds |
| Cargo | 10% destroyed | 1D × 10% | 2D × 10% | All | All, Hull +1 | All, Hull +1 |
| Occupants | One takes 1D | One takes 2D | D3 take 2D | 1D take 2D | 1D take 3D | All take 4D |
| Drive system | Control DM−1 | DM−2, speed −1 band | DM−3, −D3 bands | DM−4, −1D bands | Speed 0 | Speed 0, Hull +1 |
| Systems | Comms, sensors and computer DM−2 | Lose one (1D: 1-2 comms, 3-4 sensors, 5-6 computer) | Lose one | Lose one | Hull +1 | Hull +1 |

- "Hull Severity +n" adds a Hull critical hit at that Severity, resolved at once.
- The book prints Drive System Severity 2 as "DM+2"; it is read as **DM−2** (interpretation: the column worsens from −1 to −4).
- Occupant damage goes to character sheets as now; passengers without sheets are reported only.
- Fuel leaks set a countdown on `rangeLeft`; the sheet shows "Fuel leak: empty at <time>".

## 5. Collisions (Core p.142)

A **Collision** button: speed band at impact (both, for head-on), what was hit, and who aboard was secured.

- Damage = 1D per Speed Band Number (head-on: the two numbers added), to whatever was hit and, if it is solid, to the vehicle too. Armour applies to the vehicles.
- **Unsecured occupants** take the same damage, ignoring personal armour; in an open vehicle they are also thrown 10 m per band (a fall is then resolved as Core p.80).
- **Secured occupants** take a quarter (round down).

## 6. Repair and maintenance (Core p.142; VH p.3)

- **Hull repair:** in a facility with suitable maintenance capabilities, Average (8+) Mechanic, INT or EDU, 1D hours + 1 hour per point repaired, spare parts **Cr500 per point**. Logged in the owner's ledger (the carrying ship's, or a character's credits).
- **Critical hit repair:** Average (8+) Mechanic, INT or EDU, 1D hours, DM − Severity. Success clears the location (as R-3 point 6 for ships). Destroyed weapons and equipment must be replaced at full cost.
- **Failed repairs** spend the time but no money (as R-3 point 7; interpretation).
- **Jury-rigging in a fight:** the book gives none for vehicles. The Repair dialog offers the ship rule (Average 8+ Mechanic, DM − Severity, lasting 1D hours; [02 2.](02-crew-ship-dice.md#2-jury-rigging-the-repair-system-action-core-p172)) as an option (interpretation).
- **Maintenance:** 0.5% of the vehicle's cost per month covers fuel and routine upkeep, except ammunition (VH p.3). A carried vehicle's maintenance is added to its ship's "Pay month" total as a separate line; others to a character's monthly costs. Every vehicle should spend a day in a well-equipped workshop each year (shown as a reminder, not enforced).

## 7. Sensors and detection (VH p.3)

A **Detect** button: Average (8+) Electronics (sensors), 1D seconds, INT, + the sensor DM, if the target is within the sensors' range. DM+2 within half range, +4 within a quarter; +1 per full 25 Spaces of the target vehicle (only if `spaces` is set); −2 if hidden (and TL10 or lower sensors can't see without line of sight). With no sensors, it's a Recon check.

## 8. Buying used (VH p.3-4)

"Bought used" on a new vehicle: the price is cut by 1D × 10%, and on 2D 8+ the vehicle has a quirk from `USED_QUIRKS` (2D: bad luck, junk, concealed compartment, gutless −1 band, sloppy controls DM−1, poor economy −10% range, faulty sensors, boy racer +1 band and D3 more quirks, difficult to modify, smell, jalopy −1D × 10% Hull). Mechanical quirks change the stats; the rest are stored as text.

## Effects on other features

- **Ship view:** carried vehicles listed with shipping tons and a link to their sheets; their maintenance is in "Pay month".
- **Companion hazards** ([10](10-companion-rules.md) §10): the terrain, wind and landing tools can pick a vehicle and use its skill and Agility.
- **Combat tracker** ([16](16-space-combat-tracker.md)): a grav vehicle that fights a spacecraft uses that tracker's dogfight mode with the vehicle rules (Core p.174: spacecraft DM−2 against vehicles).

## Stored data

| Field | Where | Type |
|---|---|---|
| `vehicles[]` | new collection | see §1 |
| `inBay` | vehicle | boolean, only with `location.shipId` |

## Tests to add

1. Presets: an air/raft has Hull 16, armour 10 on all facings, shipping 4; an ATV Hull 60, armour 6.
2. A 3D attack on an air/raft (TL8) faces armour 10 + 8 = 18; a 4D attack faces 10.
3. Attack DM against a 40-ton-shipping vehicle is +5; against a 70-ton one +6 (capped).
4. A critical hit at Effect 8 is Severity 3; a second Severity 2 hit to the same location makes it 4.
5. Damage passing 10%, then 20% of Hull gives two Sustained hits; a repair back under 10% resets one.
6. A head-on collision at bands 4 and 5 does 9D; a secured passenger takes a quarter.
7. Cruise range defaults to 1.5 × range; a 300 km trip at cruise uses 300 km of `rangeLeft`.

## Interpretations

The app cites these as V1-V9. 1-6 are accepted for now as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28); 7-9 were added when the feature was built (2026-12-29) and are provisional under R-6 too.

1. Trip time uses the middle of the band's km/h range (§2).
2. Fuel use away from cruise is scaled by range ÷ cruise range (§2).
3. Drive System Severity 2 "DM+2" read as DM−2 (§4).
4. Failed vehicle repairs cost no parts (§6), matching R-3 point 7.
5. The ship jury-rig rule offered for vehicles in a fight (§6).
6. Shipping tons count against ship cargo unless the vehicle is marked as in a bay (§1).
7. An Armour critical hit takes its armour from the facing that was hit (a roof hit from the sides, a floor hit from the rear); the book doesn't say which facing (§4).
8. Collisions use the facing's plain armour: the extra armour equal to TL is only against weapons of under 4D or with Stun (§5, Core p.139).
9. Vehicles over 30 shipping tons ship at half (minimum 30) only when the user ticks it ("may", VH p.3) (§1).

## Open questions

1. **Vehicle design.** The Vehicle Handbook's design system (chassis, Spaces, customisation) is left out. Core presets have no Spaces, so the detection size DM only applies when Spaces are typed in.
2. **Vehicle Handbook presets.** The handbook's many ready-made vehicles could be added as presets, transcribed from the page images.
