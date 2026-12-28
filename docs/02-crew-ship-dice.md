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
  - **Ancestry** (not built yet) is a free-text box beside Species, for the character's descent or lineage within their species, such as Solomani, Vilani or mixed. It's empty by default and no roll uses it. In the sheet's top row it sits between Species and Age.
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
| Initiative | 2D + Pilot (spacecraft) + Thrust. The captain may add the Effect of a Tactics (naval) check (Core p.165). |
| Plot jump | Astrogation (EDU), Easy 4+, DM −jump distance |
| Jump | Engineer (j-drive) (EDU), Easy 4+. DM−2 for unrefined fuel and −1 per month of overdue maintenance. Failure is a misjump. |
| Manoeuvre | Pilot (spacecraft) (DEX) |
| Sensors | Electronics (sensors) (INT) + the sensor DM. Uses the Sensor Operator, or else the Astrogator or Pilot. |
| Repair | Mechanic (EDU) |
| Skim fuel | Pilot (spacecraft) (DEX), Difficult 10+ |
| Fire weapon | Gunner (turret) (DEX) + range DM + weapon DM. Range DMs (Core p.168): Adjacent 0, Close 0, Short +1, Medium 0, Long −2, Very Long −4, Distant −6. Each extra weapon in the same mount adds +1 per damage die: two 2D weapons roll 2D+2, three roll 2D+4. |

**Weapons** chosen from the Core ship weapon list fill in damage, DM and range automatically.

**Cargo** is a list of lots: good, tons, price paid, origin. Freight lots can be added by hand. Speculative cargo is added by the Trade view. Used tonnage is the sum of the lots.

**Finances:**

- Funds, mortgage, maintenance, crew pay, life support and other monthly costs.
- "Pay month" logs the sum of the monthly costs.
- The ledger records every purchase, sale, refuel and manual entry, and keeps funds up to date.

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

New character field: `contacts: [ { id, name, kind: 'ally'|'contact'|'rival'|'enemy', affinity 0-6, enmity 0 to −6, power 0-6, influence 0-6, specials: [ d66 ], notes } ]`. The old text field is kept as `contactsText`.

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
   | 31-36 | Text only: unusual culture, alien, AI, organisation, opposing group, shady figure |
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

---


### 8. Training and experience

Companion p.38-39. Crew view. Option `xp`.

New character field: `xp: [ { id, target, kind: 'general'|'dedicated', have, need, source } ]`. Each entry is one skill level or characteristic point being worked towards. Points can't be pooled (p.38).

**Cost of a skill level** (`xpSkillCost()`): level 0 costs 1, level 1 costs 1, and each level after that costs double the one before: 2, 4, 8, 16, 32. Each level must be bought in turn.

```
need(level) = level ≤ 1 ? 1 : 2^(level − 1)
```

**Cost of a characteristic point** (`xpCharCost()`): STR, DEX and END cost the new value; INT and EDU cost twice the new value. SOC can't be trained.

**Earning points:**

- **Adventure award:** an "Award XP" button gives each selected character 1 General point, +1 for good roleplay. Each point must go to an entry straight away, so the button asks where.
- **Casual study:** 1 Dedicated point per 6 months.
- **Full-time study:** 1 Dedicated point per 4 months.
- **Being taught:** every 4 months, an INT check, Average 8+, with DM − the level being learned. Success gives 1 Dedicated point. The teacher must have the skill at the target level + 1 or higher.
- **Study timer:** an entry marked "studying" or "being taught" has a `nextAt` campaign date. When the date passes, the Crew view prompts for the award or the roll.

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
  - there are no unrepaired critical hits (`crits` empty);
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
