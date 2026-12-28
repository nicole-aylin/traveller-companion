# Character creation wizard

**Specification, not yet built.** A step-by-step wizard that takes a new Traveller from rolled characteristics to a finished Crew sheet. It runs the Mongoose 2e Core rules (Core p.8–57), adds the Companion characteristics and contact ratings this campaign uses (HR-6), and adds optional SPICA background steps: physical features, family background and family events (SPICA Career Book 3), and alternative life events, injuries and benefits (Career Books 1–3).

Today the app has no character creation: the Crew sheet is filled in by hand ([02](02-crew-ship-dice.md#characters-crew-view)). The wizard writes the same character record ([01](01-architecture.md#records)), plus the new fields listed under [Record fields](#record-fields).

Book codes in this document: **Core** = Core Rulebook 2022, **Comp** = Traveller Companion, **CB1/CB2/CB3** = SPICA Career Books 1, 2 and 3 (index codes `spica1`, `spica2`, `spica3`). Page numbers are printed pages. As in the other app docs, the rule tables are not copied here; each step names the table and its page, and the reference code would hold each one as a named constant.

> **SPICA books are Mongoose 1st edition** (2008–2009). Their careers and tables use 1e skill names and refer to the 1e Main Rulebook ("TMB"). The wizard converts them on entry; see [SPICA conversion](#spica-to-2e-conversion). Their background and family rules are system-neutral and need little change.

---

## Contents

1. [Wizard options](#wizard-options)
2. [The steps](#the-steps)
3. [Career catalogue: Core and Companion](#career-catalogue-core-and-companion)
4. [SPICA to 2e conversion](#spica-to-2e-conversion)
5. [Record fields](#record-fields)
6. [Interpretations and open questions](#interpretations-and-open-questions)
7. [SPICA careers compared with Core](#spica-careers-compared-with-core)

---

## Wizard options

Set on the first screen. Defaults follow the campaign's house rules.

| Option | Default | Effect |
|---|---|---|
| `companionChars` | **on** (HR-6) | Roll WLT, LCK, MRL, STY; track Effective SOC (Comp p.3–10) |
| `companionContacts` | **on** (HR-6) | Each Contact, Ally, Rival, Enemy gets Affinity/Enmity, Power, Influence (Comp p.24–29) |
| `spicaPhysical` | on | Step 3: height, mass, skin, hair, eyes (CB3 p.11–14), and the ageing-appearance rules in step 9 |
| `spicaFamily` | on | Step 4: family structure, grandparents, siblings, extended family, family events (CB3 p.15–17) |
| `spicaBackgroundAlt` | off | Background skill count from CB2 p.4–5 (method 1: EDU and homeworld TL; method 2: INT or EDU, habitability and TL) instead of Core |
| `spicaLifeEvents` | off | Use CB1 p.12–13 Life Events and Unusual Events in place of Core p.46 |
| `spicaInjury` | off | Use the CB2 p.5 injury table in place of Core p.49 |
| `spicaAltBenefits` | off | 2D mustering-out tables (CB3 p.4–10). The book says not to mix these with 1D tables in one party |
| `spicaCareers` | off | Adds SPICA careers to the career list (converted, flagged "SPICA 1e") |
| `aliens` | off | Aslan and Vargr creation (Core p.52–54) |
| `rollMode` | roll | **Roll** (app rolls, logged), **Enter** (player rolls real dice and types results) or **Choose** (pick freely, where the book allows choosing; CB3 explicitly allows it for physical features) |

Every roll goes through the app roller (`setRoller` in tests) and is written to the roll log with the step name.

---

## The steps

Each step is one screen. **Back** is allowed until step 7 starts; after that, career terms are a log and only the last term can be undone. A side panel shows the sheet as it grows (UPP, skills, connections, age, cash).

### Step 1: Concept and identity

| Field | Type | Notes |
|---|---|---|
| `name` | text + name button | Name generator ([01 Names](01-architecture.md#names)) |
| `species` | select | Human (default); Aslan, Vargr if `aliens` |
| `ancestry` | text | Existing sheet field (Solomani, Vilani, mixed…) |
| `gender` | text | Free text. Used only by the optional SPICA gender height/mass offset (step 3) |
| `concept` | text | One line: what the player wants this Traveller to be |
| `playerOrNpc` | select | PC / NPC. NPCs may skip steps 3–4 |

### Step 2: Characteristics (Core p.9; Comp p.3–10)

| Field | Type | Notes |
|---|---|---|
| `STR DEX END INT EDU SOC` | 2D each | Rolled in order, or rolled as six and assigned (Core p.9 allows either; option on screen) |
| `PSI` | optional | Only if the campaign uses psionics; needed for the SPICA Psionic Guild career |
| DMs | derived | Core p.9 table; above 15 per Comp p.3 (HR-6) |
| `SOC title` | derived | Core p.11 noble titles for SOC 10+. The CB3 p.15 Social Standing table gives a one-line description for every SOC 0–15; shown as a hint |
| `WLT` | derived later | Starts at SOC; adjusted at muster-out (step 11) |
| `LCK` | 2D | Fixed; only the referee changes it |
| `MRL` | 2D | +1 per military term, +1 per two disciplined non-military terms (filled in after step 8) |
| `STY` | 2D | |
| `effSoc` | derived | Starts equal to SOC |

### Step 3: Physical features (SPICA CB3 p.11–14), if `spicaPhysical`

Generated as at age 18. Every field can be rolled, entered or chosen.

| Field | Roll | Source and notes |
|---|---|---|
| `heightBase` | from STR | CB3 p.12 Height & Mass table, Base Height column |
| `heightWorld` | from homeworld Size | Same table, World Size column. Needs the homeworld (step 5), so the wizard takes Size from step 5 if it was filled in, or asks for it here; skip if unknown. Size 0–1 counts as +0 (assumed artificial gravity) |
| `heightVar` | 3D−3 | Same table, ± cm column |
| `height` | sum | cm at 18 |
| `massBase` | from END | Base Mass column |
| `massDex` | from DEX | Dex column |
| `massVar` | 3D−3 | ± kg column |
| `mass` | sum | kg at 18 |
| `genderOffset` | tick box | Optional per CB3 p.12: −10 cm and −4 kg for female characters. Off by default |
| `skinTone` | 1D | CB3 p.12 Skin Tone table (six tones from pale to dark brown) |
| `hair` | 4D | CB3 p.12 Hair & Eye Colour table: black, brown or blonde (blonde includes red and ginger; player picks the shade) |
| `eyes` | 4D | Same table, on the row for the hair colour |
| `eyesUnique` | 3D, then 3D | Only on a Grey* result: a second 3D of 18 means a unique colour, rolled on the Unique Eye Colour table (heterochromia, red, violet; CB3 p.12–13) |
| `eyeIntensity` | text | Player's choice ("jade green", "pale grey") |
| `albinism` | tick box | Offered for red or violet eyes (CB3 p.13) |
| `distinguishing` | text | Free text: scars, tattoos, augments. Injuries from step 8 append here |
| `build` | derived hint | Shown only: height and mass as slight / average / heavy, for description |

### Step 4: Family background (SPICA CB3 p.15–17), if `spicaFamily`

Run in the book's order. The results go on a **Family** tab on the sheet.

| # | Field | Roll | Source and notes |
|---|---|---|---|
| 4.1 | `familyStructure` | 2D | CB3 p.15 Family Structure table: plural, polyandrous, polygamous, traditional, serial, non-parental, same-gender, orphan |
| 4.1a | `parents` | by structure | Number of parents: 1D+2 (plural), 1D3+1 fathers or mothers (polyandrous, polygamous). Traditional: years together 2D+19. Serial: 1D which parent (1–3 mother, 4–6 father) and 1D+1 partners (CB3 p.16) |
| 4.2 | `grandparents[]` | 1D per parent | CB3 p.16 Grandparents table: which grandparents are alive |
| 4.3 | `siblings` | 1D | CB3 p.16 Siblings table, number of children including the character |
| 4.3a | `birthOrder` | 1D | Same table, age position row; skipped for an only child |
| 4.4 | `auntsUncles` | 2D (optional) | Split between parents (CB3 p.16) |
| 4.4a | `cousins` | 1D per aunt/uncle | |
| 4.4b | `niecesNephews` | 1D per sibling | |
| 4.5 | `familyEvents[]` | 1D events, each D66 | CB3 p.17 Family Events table (36 events: deaths, feuds, inheritances, upbringing, secrets) |
| 4.6 | effects | applied | Each event may give a level-0 skill, Ally/Contact/Rival/Enemy, or a SOC change. Connections go to the connections list (step 10) with source "family". SOC changes apply now and update `effSoc` and the SOC hint |

Rules the wizard enforces (CB3 p.17):
- **Conflicts.** An event that contradicts what is already known (a parental death when the character is an orphan, a sibling death for an only child) shows the book's guidance and offers *re-roll*, *choose another* or *keep and explain*.
- **Skills count against background skills.** Skills from family events are taken out of the step 5 allowance, not added to it. If they exceed it, the player drops some.
- **Hooks.** Events with an open thread (Vanished, Family Secret, Family Treasure, Inheritance Due, Hidden Twin, Sect or Cult) are copied to `hooks[]` for the referee; Inheritance Due records the amount (1D × Cr100,000) and the campaign date it arrives (4D years after age 18).

Each family member generated can be saved as an NPC stub (name button, relation, alive/dead), so they can later become contacts.

### Step 5: Homeworld and background skills (Core p.9–10)

| Field | Type | Notes |
|---|---|---|
| `homeworld` | link or text | Pick a world from the sector map (fills UWP, trade codes, TL, Size, Atmosphere) or type a name and UWP by hand |
| `homeworldCodes` | derived | Trade codes, shown as hints for skill picks |
| `bgSkillCount` | derived | **Core:** 3 + EDU DM. **CB2 method 1:** by EDU and homeworld TL band (low 0–5, mid 6–11, high 12+; CB2 p.4). **CB2 method 2:** 3 + the higher of INT DM or EDU DM (CB2 p.4–5). Minus family-event skills (step 4) |
| `bgSkills[]` | picks, level 0 | **Core list** (Core p.9). CB2 methods use their own homeworld and education lists (CB2 p.4–5), converted to 2e names |

Core gives no table tying skills to trade codes; it suggests picking skills that fit the world (Core p.10). The wizard shows the CB2 trade-code suggestions as hints even in Core mode.

### Step 6: Pre-career education (Core p.16–17), optional

| Field | Notes |
|---|---|
| `preCareer` | None / University / Military Academy (Army, Marine or Navy) |
| entry, graduation, honours | Core p.16–17; logged as rolls |
| `preCareerEvent` | 2D on Core p.17 Events during Pre-Career Education |
| skills, EDU gains | per Core p.16 |
| `preCareerCommission` | academy graduates' commission check bonus |

The Companion pre-career options (Colonial Upbringing, Merchant Academy, Psionic Community, School of Hard Knocks, Spacer Community; Comp p.30–32) are **not offered**: HR-6 leaves Companion alternative creation out. CB2's University and Graduate School (CB2 p.7–10) are 1e alternatives to the Core university; not offered unless the player asks (Q4).

### Step 7: Career choice (Core p.18–20)

A list of careers with their qualification target, the Traveller's DM, and the chance of success (2D) shown beside each. Sources: [Career catalogue](#career-catalogue-core-and-companion); SPICA careers under a separate heading if `spicaCareers`.

| Field | Notes |
|---|---|
| `career`, `assignment` | Picked from the list |
| qualification roll | Characteristic check; DM−1 per previous career (Core p.18), plus the career's own DMs |
| on failure | **Drifter** or **the Draft** (1D: Navy, Army, Marine, Merchant Marine, Scout, Agent Law Enforcement; Core p.19). Draft once per character |

### Step 8: Career term (repeat; Core p.18–20)

One screen per term, laid out as a vertical checklist so the sequence is always visible:

1. **Basic training** (first term in a career; Core p.18): all Service Skills at 0 (or one at 0 when it isn't the first career). Citizen, Drifter, Prisoner and similar use the assignment table, as their career notes say.
2. **Skills and training:** pick a table (Personal Development, Service, Assignment, Advanced Education if EDU 8+, Officer if commissioned); 1D. Two rolls in the first term of the first career, one otherwise; plus one per advancement.
3. **Survival:** the assignment's check. Failure → **Mishap** (1D on the career's Mishap table) and the career ends this term, with no benefit for this term (Core p.18). Injury results go to the injury table (Core p.49, or CB2 p.5 if `spicaInjury`), and medical debt (Core p.52).
4. **Event** (on survival): 2D on the career's Event table. **Life Event** results go to Core p.46 (or CB1 p.12–13 if `spicaLifeEvents`). Events that give connections open the connections dialog.
5. **Commission** (military careers, once; Core p.19).
6. **Advancement:** the assignment's check. Success: rank +1, the rank bonus, and an extra skill roll. A natural 12 forces staying; a result equal to or under the terms served forces leaving (Core p.19).
7. **Ageing** (from the end of the fourth term; Core p.48): 2D − terms served on the Ageing table. Anagathics option (Core p.52). With `spicaPhysical`: height and mass change per the CB3 p.13 Height, Mass & Aging table; physically active careers delay mass gain to term 5 (CB3 p.14 list: Agent, Army, Citizen (Colonist, Worker), Drifter, Entertainer (Performer), Marine, Navy, Noble (Diplomat), Rogue, Scholar (Field Researcher), Scout (Explorer), and the SPICA careers named there); each physical skill at 1+ cuts 1 kg of gain per term (CB3 p.14 list, converted to 2e names). TL 12+ living and anagathics adjust these (CB3 p.14).
8. **Stay, change or muster out:** stay (another term), change career (Core p.20; assignment change within the same career needs no new qualification for some careers, see p.20), or leave.

Each term is stored in `terms[]` with every roll, so the history reads back as a career log and can seed the [captain's log](18-captains-log.md) backstory.

Running totals in the side panel: age (18 + 4 per term, plus pre-career), benefit rolls earned, rank, the Connections rule count.

### Step 9: Connections between Travellers (Core p.19)

**The Connections rule:** up to two events can be tied to another party member, each giving both a skill. In a solo campaign this applies to crew NPCs created with the wizard; the screen lists the other characters and their events.

### Step 10: Contacts, Allies, Rivals and Enemies (Core p.20; Comp p.24–29)

All connections gathered in steps 4 and 8 in one list.

| Field | Notes |
|---|---|
| `kind` | Contact / Ally / Rival / Enemy |
| `name` | Name button |
| `source` | Family event, career event, mishap, connection |
| `relation` | Free text ("my old CO", "rival family's heir") |
| `affinity` / `enmity` | Comp p.24–25 (with `companionContacts`) |
| `power`, `influence` | Comp p.26–27 |
| `alive` | default yes |

### Step 11: Mustering out (Core p.46–48)

| Field | Notes |
|---|---|
| benefit rolls | 1 per term, +rank bonuses (Core p.46); minus any lost to mishaps or events |
| table per roll | Cash (max three rolls in all careers) or Benefits; DM+1 on Cash with Gambler 1+; DM+1 on Benefits at rank 5+ |
| alt tables | 2D tables (CB3 p.4–10) if `spicaAltBenefits` |
| ship shares, ship | Core p.48; "Ships with benefits" for pooling shares |
| pensions | Core p.48 (five or more terms, not for some careers) |
| `WLT` | SOC +1 per Cash roll taken (max 15), −1 if injured during a career, −3 if anagathics were used (Comp p.3–4; HR-6) |
| `MRL` | +1 per military term, +1 per two disciplined non-military terms |
| medical debt | Core p.52; written to the character's ledger as a debt |

### Step 12: Finishing (Core p.50–52)

| Field | Notes |
|---|---|
| skill package | Core p.50: one package for the party (in solo: for the ship's crew) |
| `whyTravelling` | Core p.52, D66 or chosen |
| `equipment` | Starting cash goes to the character ledger; a link opens the equipment list |
| `jumpSicknessTN` | HR-1: 2D − END DM + PSI DM, rolled now |
| `hooks[]` | From family events and career events; shown to the referee |
| review | Full sheet, the term log, and a summary paragraph; **Create character** writes the record |

---

## Career catalogue: Core and Companion

Page numbers are printed pages. Qualification shown without its extra DMs; every career has DM−1 per previous career unless noted (Core p.18), and some have age or other DMs on their page.

### Core Rulebook

| Career | Qualification | Assignments | Commission | Page |
|---|---|---|---|---|
| Agent | INT 6+ | Law Enforcement, Intelligence, Corporate | — | Core p.22–23 |
| Army | END 5+ | Support, Infantry, Cavalry | SOC 8+ | Core p.24–25 |
| Citizen | EDU 5+ | Corporate, Worker, Colonist | — | Core p.26–27 |
| Drifter | Automatic | Barbarian, Wanderer, Scavenger | — | Core p.28–29 |
| Entertainer | DEX or INT 5+ | Artist, Journalist, Performer | — | Core p.30–31 |
| Marine | END 6+ | Support, Star Marine, Ground Assault | SOC 8+ | Core p.32–33 |
| Merchant | INT 4+ | Merchant Marine, Free Trader, Broker | — | Core p.34–35 |
| Navy | INT 6+ | Line/Crew, Engineer/Gunner, Flight | SOC 8+ | Core p.36–37 |
| Noble | SOC 10+ (automatic at SOC 10+) | Administrator, Diplomat, Dilettante | — | Core p.38–39 |
| Rogue | DEX 6+ | Thief, Enforcer, Pirate | — | Core p.40–41 |
| Scholar | INT 6+ | Field Researcher, Scientist, Physician | — | Core p.42–43 |
| Scout | INT 5+ | Courier, Surveyor, Explorer | — | Core p.44–45 |
| Prisoner | Special (sentenced, by mishap or event) | Inmate, Thug, Fixer | — | Core p.52, 56–57 |

Also in Core: pre-career University and Military Academy (p.16–17), Drifters and the Draft (p.19), Life Events (p.46), Aslan and Vargr (p.52–54).

### Companion

The Companion's only careers are Truther and Believer (Comp p.33–37). **The wizard does not offer them** (HR-6; the player confirmed 2026-12-29 that they stay out). Its career packages (Comp p.16) and pre-career options (p.30–32) are excluded by HR-6 too. So the Companion adds no careers; it adds the extra characteristics and contact ratings used in steps 2, 10 and 11.

---

## SPICA to 2e conversion

The SPICA tables use 1e skill names. The wizard maps them when it reads a SPICA table:

| SPICA (1e) | Mongoose 2e |
|---|---|
| Comms, Computers, Sensors, Remote Operations | Electronics (comms / computers / sensors / remote ops) |
| Engineer (Electronics) | Electronics (any) |
| Engineer (Life Support) | Engineer (life support) |
| Zero-G | Vacc Suit, or Athletics (dexterity) for unsuited free-fall work |
| Life / Physical / Social / Space Science (x) | Science (the matching 2e speciality) |
| Trade (x) | Profession (x) |
| Investigator | Investigate |
| Security (skill) | Electronics (computers) or Recon, by context |
| Melee Combat (x) | Melee (x) |
| Talent (psionic) | A psionic talent (needs psionic rules; Q3) |
| Psychohistory, Manipulation (CB2 p.6) | No 2e equivalent; Science (sociology) and Deception are the nearest |
| Benefits: TAS membership, Holy Relic, Specialist/Surveillance/Scientific Equipment, Vehicle, Travel Passages | Keep as written; Travel Passages = Core passage types; Vehicle = Vehicle Handbook vehicle of similar value |
| Benefits: Free Trader, Lab Ship, Scout Ship, Explorer Ship | The Core or High Guard ship of the same type (Explorer Ship: a TL15 200 t J-3, CB2 p.13; no 2e equivalent, referee's choice) |
| "TMB" page references | Core 2e equivalents: TMB 6 → Core p.9–10, TMB 8–9 → p.18–20, TMB 34 → p.46, TMB 35 → p.48, TMB 37 → p.49 |

1e careers have no Event-table "connection" structure and use 1e Advanced Education (EDU 8+), which matches 2e. Their rank-0 skills are given in addition to basic training (CB1 p.15, CB3 p.19).

---

## Record fields

Added to the character record ([01](01-architecture.md#records)). All optional, so existing records load unchanged.

```
physical: { height, mass, skinTone, hair, eyes: [left, right], eyeIntensity, albinism, distinguishing, genderOffset }
family: {
  structure, parents: [{ role, alive, note }], grandparents: [{ side, alive }],
  siblings: [{ order, alive, note }], birthOrder, auntsUncles, cousins, niecesNephews,
  events: [{ d66, name, effect, note }]
}
homeworld: { hexRef | null, name, uwp, codes }
background: { method: 'core' | 'cb2-1' | 'cb2-2', skills: [] }
preCareer: { kind, graduated, honours, event }
terms: [{ n, career, assignment, source: 'core' | 'comp' | 'spica1' | 'spica2' | 'spica3',
          rolls: [...], survived, mishap, event, rank, skillsGained: [], ageAtEnd, agingResult }]
creation: { options: {...}, startedAt, finishedAt, status: 'draft' | 'done' }
hooks: [{ text, source, dueDate? }]
```

A wizard left half-way is saved with `status: 'draft'` and reopens at its last step.

---

## Interpretations and open questions

| # | Question | Proposed answer |
|---|---|---|
| Q1 | Companion careers Truther and Believer | **Settled 2026-12-29:** not used (HR-6). Not offered by the wizard |
| Q2 | SPICA family events can give SOC +1 or set SOC to 10 (Dynasty, Political or Religious Family). SOC then rolls into WLT and the Noble career's automatic entry | Apply before step 5, so they do affect career entry. It is a strong result; the referee may veto |
| Q3 | The Psionic Guild (CB3) and Psionic Community (Comp, excluded) need psionics. Core 2022 has no psionics; the Psion book is not in this folder | Hide psionic careers unless PSI is rolled in step 2 |
| Q4 | SPICA's University and Graduate School (CB2 p.7–10) differ from Core's university | Use Core. Offer Graduate School (Law, Medicine, Doctorate) only on request, as it has no Core equivalent |
| Q5 | SPICA height uses homeworld Size with 1e's assumption that small worlds have grav plates | Use WBH Size; treat Size 0–1 as +0 unless the homeworld is a known low-tech world, where the referee can apply Size 2's value |
| Q6 | Ageing mass and height (CB3) vs Core ageing (characteristics only) | Run both: Core for characteristics, CB3 for appearance only. They never touch the same numbers |
| Q7 | Mixing 1e SPICA careers with 2e careers | Allowed, flagged "SPICA 1e" in the term log. Mishap/event outcomes that refer to 1e rules are read through the conversion table |

When the player settles any of these, record it in `campaign/HOUSE_RULES.md` as a ruling, per CLAUDE.md.

---

## SPICA careers compared with Core

The three SPICA books have 36 careers: 8 in CB1, 14 in CB2, 14 in CB3. Each one below is a full career with its own qualification, ranks, skill, mishap and event tables; none is an extra assignment for a Core career. Assignment names are taken from each career's own page: **CB2's career summary table (CB2 p.12) gives wrong assignment names** for Athlete, Chancer, Companion, Cosmonaut and Puppeteer, so don't use it. CB1 also gives replacement Mishap and Event tables for the Agent, Drifter, Entertainer, Merchant, Noble, Rogue and Scholar careers (CB1 p.4–11), which could freshen those Core careers.

### Mostly covered already (skip unless you want the extra detail)

| SPICA career | Core equivalent |
|---|---|
| Colonist (CB1 p.22) | Citizen: Colonist |
| Corporate Citizen (CB1 p.24) | Citizen: Corporate |
| Worker (CB1 p.30) | Citizen: Worker |
| Enforcer (CB2 p.22) | Rogue: Enforcer |
| Prisoner (CB2 p.34) | Core Prisoner (Core has its own 2e version) |
| Broker (CB3 p.22) | Merchant: Broker (but its Fence assignment is new) |
| Field Researcher (CB3 p.24) | Scholar: Field Researcher (Terraformer and Planetologist add flavour) |
| Free Trader (CB3 p.26) | Merchant: Free Trader (Subsidised merchant is a nice extra) |
| Journalist (CB3 p.30) | Entertainer: Journalist |
| Merchant Marine (CB3 p.34) | Merchant: Merchant Marine (Purser and Security are new) |
| Physician (CB3 p.36) | Scholar: Physician |
| Scientist (CB3 p.44) | Scholar: Scientist |
| Athlete (CB2 p.14; Manager, Player, Trainer) | Entertainer: Performer covers athletes |
| Media Practitioner (CB2 p.26) | Entertainer: Artist or Journalist |

### The recommended careers, compared with Core by context

Each of the 14 careers recommended earlier is compared with the Core career it most resembles: what the job *is*, and how far its skill tables (Service and Assignment), ranks and survival checks match. Core pages: Agent p.22, Army p.24, Citizen p.26, Drifter p.28, Marine p.32, Merchant p.34, Navy p.36, Noble p.38, Rogue p.40.

**Verdicts:**
- **Same job:** Core already does this; the SPICA career is a reskin. Play the Core career and describe it the SPICA way.
- **Partly covered:** one or two assignments match a Core assignment; the rest is new.
- **New:** no Core career does this job.

| SPICA career | Closest Core | How alike | Verdict |
|---|---|---|---|
| **Privateer** (CB3 p.38) | Rogue: Pirate; Navy | It's a pirate with a writ. Weapons (Gunner, Gun Combat, Melee, Tactics) matches Pirate's assignment table; Bridge and Engineering match Navy Line/Crew and Engineer/Gunner. The real difference is the letter of marque: Service skills drop Rogue's Deception, Streetwise and Stealth for Gunner, Mechanic, Vacc Suit; ranks run Recruit to Captain like a navy; mishaps are about contracts and employers. Even the book's top mishap turns you into Rogue: Pirate | **Same job.** Use Rogue: Pirate and call the employer a patron with a writ |
| **Space Patrol** (CB1 p.28) | Navy; Marine: Star Marine | Core's Navy already "protects society from lawless elements in the trade channels" (Core p.36). Operations ≈ Navy Line/Crew (Pilot, Astrogation, sensors, comms, computers, naval tactics); Technical ≈ Navy Engineer/Gunner; Trooper (Gunner, Gun Combat, Melee, Battle Dress) ≈ Marine: Star Marine. Investigate and Advocate on the tables are the only police touch | **Same job.** Navy (or Marine) in a patrol squadron |
| **Secret Police** (CB2 p.38) | Agent | Analyst ≈ Agent: Intelligence (comms, computers, sensors); Plain Clothes ≈ Agent: Law Enforcement (Investigate, Melee, Streetwise, Persuade); Spetznaz ≈ Army: Infantry. Adds an Interrogation skill (no 2e equivalent; use Persuade or Deception) | **Same job.** Agent working for an authoritarian state |
| **Politician** (CB2 p.30) | Noble: Administrator, Diplomat | Legislator's table (Advocate, Admin, Diplomat, Persuade, Deception, Leadership) is almost the same as Noble: Administrator (Admin, Advocate, Broker, Diplomat, Leadership, Persuade); Technocrat ≈ Administrator or Citizen: Corporate. The one real difference: entry is EDU or SOC 6+, where Noble needs SOC 10+. Apparatchik (party enforcer) is the only new assignment | **Same job,** for a Traveller without a noble's SOC |
| **Militant Religious** (CB1 p.26) | Army: Infantry | Warrior (Gun Combat, Tactics, Melee, Survival, Heavy Weapons, Battle Dress) is Army: Infantry; ranks Private to General are army ranks. Monk and Zealot are commando variants. The faith is the only thing Core lacks | **Same job.** Army (or a mercenary unit) for a church |
| **Assistant** (CB3 p.20) | Citizen: Corporate; Noble; Rogue: Enforcer | Secretary ≈ Citizen: Corporate (Admin, Advocate, computers, Diplomat); Steward ≈ Noble: Administrator (Admin, Broker, Diplomat); Bodyguard ≈ Rogue: Enforcer or Agent. What's new is the idea: a career spent serving one powerful employer, with a noble Ally as a benefit | **Partly covered.** Skills are all in Core; the concept is a good hook |
| **Chancer** (CB2 p.16) | Merchant: Broker; Rogue: Thief | Wheeler-Dealer (Profession, Admin, Advocate, Streetwise, Persuade, Broker) is nearly Merchant: Broker's table (Admin, Advocate, Broker, Streetwise, Deception, Persuade). Grifter ≈ Rogue: Thief without the breaking-in. Gambler has no Core assignment; Core puts Gambler only on Personal Development tables | **Partly covered.** Gambler is new |
| **Wastelander** (CB3 p.46) | Drifter: Scavenger; Citizen: Worker | Not drifters: it's paid industrial work in deadly places (ranks Roustabout, Roughneck, Toolpusher, like an oil rig). Drifter: Scavenger covers belters and salvage crews; Citizen: Worker covers industrial labour, but its table has no Vacc Suit or Survival. Gasdiver (gas-giant skimming) and Hellworlder (corrosive or insidious atmospheres) have no Core match; Radlander is close to Drifter: Barbarian or Scavenger | **Partly covered.** Gasdiver and Hellworlder are new |
| **Bounty Hunter** (CB1 p.18) | Agent: Law Enforcement | Skip Tracer (Streetwise, Recon, Melee, Persuade, Flyer, Drive) ≈ Agent: Law Enforcement, which is why the book gives DM+1 to ex-police. Repossessor (Vacc Suit, Zero-G, Pilot, Astrogation, sensors, Gunner) recovers stolen ships, which no Core assignment does. Freelance work for rewards is the new part | **Partly covered.** Repossessor is new |
| **Cosmonaut** (CB2 p.20) | Navy: Flight; Drifter: Scavenger; Citizen: Worker | Boat Jockey ≈ a civilian Navy: Flight. Vac Monkey (Vacc Suit, Mechanic, remote ops, Zero-G) is a space-station Citizen: Worker; Core's Worker table has no Vacc Suit. Search & Rescue (Medic, Zero-G, Athletics) has no Core match | **Partly covered.** A civilian orbital-labour career Core lacks; Search & Rescue is new |
| **Port Authority** (CB2 p.32) | Agent: Law Enforcement; Citizen: Worker | Inspector (Investigate, Advocate, sensors, Persuade, Broker, Diplomat) is customs work, near Agent: Law Enforcement. Stevedore ≈ Citizen: Worker in a starport. Controller (traffic control: sensors, computers, comms, remote ops, Astrogation) has no Core match | **Partly covered.** Controller and the port setting are new; useful with HR-7 |
| **Insurgent** (CB2 p.24) | Agent: Intelligence; Rogue | Informer ≈ Agent: Intelligence as a double agent; Transporter is a people-smuggler, near Rogue. Core has no career for working *for* a resistance movement | **Partly covered.** The rebel context is new |
| **Mariner** (CB3 p.32) | Drifter: Barbarian; Scholar: Field Researcher | Core has no ocean career: Seafarer appears only on the Barbarian table and Scout Advanced Education. Marine Biologist is close to Scholar: Field Researcher | **New** (Marine Biologist aside) |
| **Clergy** (CB1 p.20) | none | No Core career is religious, and Believer is not used. Its skills (Persuade, Diplomat, Admin, Leadership, Medic, languages) are spread across Noble and Citizen, but the job is new | **New** |

**What this leaves.** Only Mariner and Clergy are new careers. Cosmonaut, Port Authority, Wastelander, Bounty Hunter, Chancer and Insurgent each add one or two new assignments. Privateer, Space Patrol, Secret Police, Politician and Militant Religious are Core careers with a different employer.

A cheaper way to use the "Same job" careers: keep the Core career and borrow only SPICA's **Mishap and Event tables** for flavour (letter-of-marque troubles for a Pirate, patrol incidents for a Navy Traveller). The wizard could offer that as a per-term choice of event table, with the 1e-to-2e conversion applied.

### Not covered, interesting but setting-specific

| SPICA career | Assignments | Notes |
|---|---|---|
| **Adventurer** (CB1 p.16) | Explorer, Treasure Seeker, Hunter | Tri-V-style thrill seekers. Explorer overlaps Scout; Treasure Seeker and Hunter are new. No retirement pay |
| **Companion** (CB2 p.18) | Hetaerae/Oiran, Geisha/Courtesan, Pimp/Agent | Professional companions and courtesans. Social skills career; no retirement pay |
| **Renaissancer** (CB3 p.42) | Farmer, Musketeer, Worker | Life on a world at about TL 3–4 (black powder, early factories). Good for low-TL homeworlds; Drifter: Barbarian covers lower TLs |
| **Inheritor** (CB3 p.28) | Librarian, Scavenger, Technarch | Survivors of a fallen civilisation, guarding or ruling with relic tech. Referee permission. Fits Long Night ruins and *Deepnight Revelation* style settings |
| **Psionic Guild** (CB3 p.40) | Advisor, Attaché, Investigator | Needs psionics (Q3). In the Third Imperium psionics are suppressed, so this suits other settings |
| **Mystic Warrior** (CB2 p.28) | Explorer, Guardian, Seeker | Written for an aggressive, philosophical alien species |
| **Puppeteer** (CB2 p.36) | Ambassador, Covert Contact, Manipulator | Covert manipulators who use the new Psychohistory skill. Very setting-specific; no 2e skill equivalent |
| **Slave** (CB2 p.40) | Labourer, Recreation, Servant | Referee approval only; mostly backstory (CB3's Slavery family event covers the same ground) |
