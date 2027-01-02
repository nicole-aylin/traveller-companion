# Character creation wizard

**All stages built 2026-12-29** (the Core rules, SPICA appearance and family, the house careers, SPICA Life Events, the CB1 career-wide tables, the CB1–CB3 assignment tables, Licensed Physicians, and stage 4: see [Build stages](#build-stages)). Aliens are not built: the player doesn't want them (2026-12-29). A step-by-step wizard that takes a new Traveller from rolled characteristics to a finished Crew sheet. It runs the Mongoose 2e Core rules (Core p.8–57), adds the Companion characteristics and contact ratings this campaign uses (HR-6), and adds optional SPICA background steps: physical features, family background and family events (SPICA Career Book 3), and alternative life events, injuries and benefits (Career Books 1–3).

**Create with the wizard** on the Crew tab starts a draft character; until it is finished the Crew tab shows the wizard in place of its sheet. The wizard writes the same character record ([01](01-architecture.md#records)), plus the new fields listed under [Record fields](#record-fields).

Book codes in this document: **Core** = Core Rulebook 2022, **Comp** = Traveller Companion, **CB1/CB2/CB3** = SPICA Career Books 1, 2 and 3 (index codes `spica1`, `spica2`, `spica3`). Page numbers are printed pages. As in the other app docs, the rule tables are not copied here; each step names the table and its page, and the reference code would hold each one as a named constant.

> **SPICA books are Mongoose 1st edition** (2008–2009). Their careers and tables use 1e skill names and refer to the 1e Main Rulebook ("TMB"). The wizard converts them on entry; see [SPICA conversion](#spica-to-2e-conversion). Their background and family rules are system-neutral and need little change.

---

## Build stages

| Stage | What | Status |
|---|---|---|
| 1 | Core rules: identity, characteristics, homeworld and background skills, university and military academy, the 12 Core careers and Prisoner (qualification, the Draft and Drifter, basic training, skill tables, survival, mishaps, events, life and unusual events, commission, advancement, ageing and ageing crises, injuries), mustering out (Cash and Benefits, ship shares, pensions, medical bills), skills packages, people known, Companion characteristics if their options are on, the jump sickness number (HR-1) | **Built 2026-12-29** |
| 2 | SPICA physical features with ageing looks, and family background (steps 3–4) | **Built 2026-12-29** |
| 3a | The HR-12 house careers (Agent: Bounty Hunter, Drifter: Wastelander, Clergy, Mariner, Companion) with their SPICA mishap and event tables, and SPICA Life and Unusual Events (HR-12 point 6) | **Built 2026-12-29** |
| 3b part 1 | The CB1 career-wide tables for Agent, Drifter, Entertainer, Merchant, Noble, Rogue and Scholar (CB1 p.4–11) | **Built 2026-12-29** |
| 3b part 2a | Assignment links with conditions, and the six CB1 assignment tables: Adventurer, Colonist, Corporate Citizen, Militant Religious, Space Patrol, Worker | **Built 2026-12-29** |
| 3b part 2b | The CB2 assignment tables: Athlete, Chancer, Cosmonaut, Enforcer, Insurgent, Media Practitioner, Politician, Port Authority, Prisoner, Secret Police | **Built 2026-12-29** |
| 3b part 2c | The CB3 assignment tables: Assistant, Broker, Field Researcher, Free Trader, Journalist, Merchant Marine, Physician, Privateer, Scientist | Built 2026-12-29 |
| 4 | The Connections rule (step 9), Companion contact ratings, anagathics, the Enter and Choose roll modes, and the optional SPICA injury and benefit tables | Built 2026-12-29. Aslan and Vargr dropped (the player doesn't want aliens) |

Code: `js/careers.js` (the Core tables and the house careers), `js/spica-tables.js` (SPICA Life and Unusual Events and the house careers' tables), `js/spica-core-tables.js` (the CB1 career-wide tables), `js/spica-assign-tables.js` (the assignment tables), `js/chargen.js` (rules), `js/looks-family.js` (SPICA appearance and family), `js/chargen-ui.js` (screens). Tests: `test/chargen.html`.

### How stage 1 works

- The steps are Identity, Characteristics, Homeworld (with background skills), Careers, Mustering out and Finish. The draft is saved on the character record (`creation.status: 'draft'`, state in `wiz`) after every action, so it can be left and resumed. **Discard draft** deletes it.
- A side panel shows the UPP, age, terms, rank, skills (with the 3 × (INT + EDU) limit), connections, benefits and the roll log. Every roll also goes to the app's roll log.
- **Careers:** each term is a checklist: basic training, skills and training, survival, mishap or event, commission, advancement, ageing (from the fourth term), then stay or leave. The career list shows each assignment's qualification target, DM and chance.
- **Events and mishaps** are shown as short paraphrases with a button for each effect: gain a skill (with a choice where the table gives one), a connection, a DM, a characteristic change, a check (characteristic checks add the DM; skill checks add only the skill level, Core p.11), a choice, an injury, a nested mishap, life or unusual event, and so on. The player applies them; anything unusual is noted for the referee.
- **Mustering out:** Cash and Benefits rolls per career, with the rank and Gambler DMs and any event DMs; choices where a benefit offers one; medical bills for each injury, with the option to restore the points (the cost goes to debt).
- **Finish:** a skills package (tick the skills this Traveller takes, choosing specialities), names for the people met, and why they travel. **Create character** writes the finished record: skills, characteristics, age, careers and rank, credits, pension, debt, gear, Ship Shares (in the notes), the term history and hooks.

### How stage 2 works

- Two options on the Identity screen, both on: **Family background** and **Appearance and ageing looks**. Turned off, their steps leave the wizard.
- The steps run Identity, Characteristics, **Family**, Homeworld, **Appearance**, Careers, Mustering out, Finish. Family comes before the homeworld because its skills count against the background allowance; appearance comes after it, so the homeworld's Size is known for height.
- **Family:** roll each part (structure, grandparents, siblings, the optional extended family, events) or **Roll the whole family**. The structure can be picked by hand. Each event shows a short paraphrase with buttons for its skill, connection or SOC change; until one is taken, it can be re-rolled or swapped for a chosen event. Events that contradict the family (a parent's death when no such parent is alive) are flagged.
- **Skills from family events** count against the background skills (CB3 p.17): the Homeworld step shows them and how many are left to choose, and asks you to drop some if they exceed the allowance.
- **Appearance:** one roll fills height, mass, skin, hair and eyes; every field can then be changed. Optional female offset (−10 cm, −4 kg). Red or violet eyes tick Albinism (it can be unticked); violet sets white hair.
- **Ageing looks:** at the end of every term (education too) height and mass change per CB3 p.13–14, logged.
- The finished record has `physical` and `family` (see [Record fields](#record-fields)); the notes start with an Appearance line and a Family line. Family hooks (Vanished, Secret, Treasure, Inheritance Due with amount and age, Hidden Twin, Sect or Cult) join the record's hooks.

### How stage 3a works

- Two more options on the Identity screen, both on: **SPICA Life Events** and **SPICA mishaps and events in linked assignments**.
- The career list marks the five house careers and assignments "(house)"; their page reference is the SPICA book.
- **Which table:** Clergy, Mariner and Companion roll their SPICA tables always (2D mishaps, D66 events). Bounty Hunter and Wastelander roll 1D first: 1–3 the Core career table, 4–6 their SPICA table. The roll is logged and the block title names the table and page. A "Disaster!" from a SPICA table rolls that SPICA mishap table; one from a Core table rolls Core's.
- **Life Events:** 1D picks SPICA table 1 or 2, then D66; their 66 goes to Unusual Events table 1 (2D) or 2 (1D). Pre-career Life Events use them too. With the option off, Core p.46.
- New effects: lose a rank; change a Contact, Ally or Rival into another kind; lose a Contact or Ally; raise a level-0 skill to 1; radiation in tens of rads, totalled on the record (Core p.81).

### Stage 3a interpretations

- **SP1.** SPICA's "lose a benefit throw" is a lost Benefit roll; "DM on one benefit throw" goes on this career's Benefit rolls, as Core's.
- **SP2.** 1e skills in the tables are read through the conversion table, and: Zero-G → Athletics (dexterity); Interrogation → Persuade; Instruction (Clergy event 45) has no 2e skill and is dropped from the choice; Discipline (Wastelander event 21) becomes a DEX check that gains Vacc Suit.
- **SP3.** "Gain X" with no level is +1 (or level 1), as Core's "gain a level".
- **SP4.** Results that keep your rank in another career (Bounty Hunter mishap 12) are noted; set the rank by hand.
- **SP5.** "You may transfer to another career with DM+2" gives the DM+2 to the next qualification roll; the player chooses the career. "Prisoner (Convict)" is Core's Prisoner career.
- **SP6.** Language 0 three times (Life Event table 2, 63) is one Language 0 entry: 2e has no separate level-0 languages.
- **SP7.** Psionic results do nothing (R-8 Q3). Addictions and amnesia are hooks for the referee.
- **SP8.** The Wastelander's environment (gas giant, hellworld, radlands) is flavour and not asked for; its radiation results are tracked in rads.
- **SP9.** With no career yet (a Life Event during university), results that touch this career's Benefit rolls do nothing.

### How stage 3b part 1 works

- Agent, Drifter, Entertainer, Merchant, Noble, Rogue and Scholar roll 1D for each mishap and event: 1–3 the Core table, 4–6 the CB1 career-wide table. When part 2 adds an assignment table, the split becomes 1–3 Core, 4 career-wide, 5–6 assignment. The house assignments (Bounty Hunter, Wastelander) keep their own split.
- New effects: Ship Shares; a Personal Development roll; one roll on another assignment's table of this career; an Enemy only if you have none; an Ally who turns Enemy, or a new Enemy if you have no Ally.

### How stage 3b part 2 works

- `ALINKS` in `js/chargen.js` lists each Core assignment's linked tables from [Linked tables](#spica-mishap-and-event-tables-hr-12); only built tables are used.
- The term screen lists them. A table marked *if* shows a checkbox ("only if serving in a patrol squadron"); tick it when it fits your Traveller. The tick is kept per career and assignment for later terms. Unconditional tables are always on.
- The 1D follows the table above: 1–3 Core, 4 career-wide (or the assignment table if there is none), 5–6 the assignment table (or career-wide if there is none). With two assignment tables on, a second 1D picks one: odd the first, even the second.
- Built in part 2a: Citizen (Corporate: Corporate Citizen; Worker: Worker; Colonist: Colonist), Scout (Explorer: Adventurer), Army (Infantry: Militant Religious, *if*), Navy (all: Space Patrol, *if*), Marine (Star Marine: Space Patrol, *if*).
- Built in part 2b: Agent (Law Enforcement: Port Authority, *if*; Intelligence: Secret Police, *if*, and Insurgent, *if*), Citizen (Worker: Cosmonaut, *if*), Drifter (Scavenger: Cosmonaut), Entertainer (Artist: Media Practitioner; Performer: Athlete, *if*, and Media Practitioner), Navy (Flight: Cosmonaut), Noble (Administrator and Diplomat: Politician), Rogue (Thief: Chancer, *if*; Enforcer: Enforcer), Merchant (Broker: Chancer, *if*), Prisoner (all: Prisoner).
- SPICA's Prisoner tables are shaped like Core's (1D mishaps, 2D events), and the wizard rolls them that way.

### Stage 3b interpretations

- **SP10.** Psion's career-wide table (CB1 p.9) is not used: psionics are hidden (R-8 Q3).
- **SP11.** Specialities in SPICA checks are dropped where the app checks a skill by name (the noble's duel is Melee 8+, not Melee (blade)); the skill gained keeps its speciality.
- **SP12.** "Lose your benefit throw for this term" is a lost Benefit roll; "lose all benefit throws from this career" removes them all, as Core's.
- **SP13.** Rogue mishap 12 "Severely injured, as a 2 on the Injury table" uses Core's severe injury. Agent mishap 9 (someone close is hurt) is a note: the wizard does not track family injuries.
- **SP14.** Rogue and Citizen events (Agent event 41) use those careers' own table choice, so they can come from the Rogue career-wide table too.
- **SP16.** "An extra throw on your Specialty table" (Space Patrol event 23) is a free skill roll on any table. Commission rolls in Space Patrol events (INT 9+ or 8+) give "automatic promotion (or commission)" on a pass, as Core's; officers take the DM instead.
- **SP17.** "Transfer to another specialty" is a note: the wizard lets you choose any assignment next term anyway. Space Patrol's psionic test (event 26) does nothing (SP7).
- **SP18.** Careers SPICA names that are not adopted become the nearest Core career: Guerrilla → Army, Politician → Noble, Space Patrol → Navy, the gulag → Prisoner. Port Authority event 43 rolls the Space Patrol event table and a Navy assignment table.
- **SP19.** Lasting DMs ("–1 to all later advancement rolls in this career", "DM−1 on all Cash rolls") are applied once where they fit and noted as hooks; apply the rest by hand. A DM for one named career ("+1 to qualify as a Merchant") goes on the next qualification roll.
- **SP20.** Recruiting (Insurgent) → Leadership. Instruction (Port Authority, Prisoner) is dropped. Interrogation (Secret Police) is dropped from the choice, since Persuade is already there.
- **SP21.** Prisoner: "you stay another term" (mishap 4) is Parole Threshold +2; "released at the end of this term" and "released on parole" end the Prisoner career. Undercover terms in another career (Secret Police events 41–44) take that career next term with no qualification roll; returning is a normal qualification.
- **SP22.** "Exposed! You can never return to this career" (Chancer mishap 10) bars that career for the rest of creation.
- **SP23.** CB3 links: Assistant on Citizen (Corporate) only when ticked as personal staff to a patron; Broker beside Chancer on Merchant (Broker); Field Researcher on Scholar (Field Researcher) and Scout (Surveyor); Free Trader, Journalist, Merchant Marine, Physician, Privateer (Rogue: Pirate) and Scientist on their namesake assignments, always on.
- **SP24.** Licensed Physicians (CB3 p.18, p.36–37) are built on Core's Scholar (Physician), with the SPICA option on. Once a term, after the event, a Physician may sit the exam: Medic 10+ with the EDU DM (Difficult). Passing gives SOC +1, the title Doctor, licensed rank 0 (Intern), the Licensed skill table (Admin, Advocate, Science, Leadership, Medic, Persuade), DM+1 on Scholar Benefit rolls while in Physician, and an automatic rank 1 commission (with its bonus) on first entering a career that has commissions. The exam takes the place of the term's advancement, as a commission does (the player's decision, 2026-12-29): advancement DMs apply to it, an automatic promotion passes it, a pass means no advancement roll that term, and a fail still allows one. Each advancement as a licensed Physician also raises the licensed rank (1 Admin 1, 2 Resident, 3 Diplomat 1, 4 Attending, 5 Leadership 1, 6 Chief), on top of the Scholar rank. Event 66 licenses you, or promotes you if already licensed; malpractice (mishap 6) revokes the licence, and SOC −1 either way (the licence's +1 is lost). Medical school doesn't arise (Core university only). Tenure for Scientist professors belongs to SPICA's own Scientist career, which isn't used, so it is not built.
- **SP25.** Anagathics from an Assistant's employer (event 65): see SP31. The Wanderer career (Merchant Marine mishap 9) is not adopted, so it is the Drifter (SP18).
- **SP26.** "Any Specialty Skill 8+" (Merchant Marine event 25) is the best of the Merchant Marine assignment skills; the change of assignment it forces is a note (SP17). "Lose half the benefits" (Broker mishap 3) gives up half this career's Benefit rolls, rounded up. Radiation "1D × 5" is 1D × 5 rads.
- **SP28.** Stage 4 options sit on the first screen: `spicaInjury` and `spicaAltBenefits` (both off), and `rollMode`. Companion contact ratings follow the campaign's Companion option "Structured allies, contacts, rivals and enemies" rather than a wizard option: when it is on, every Contact, Ally, Rival and Enemy gets Affinity, Enmity, Power, Influence and any special characteristics (Comp p.24–29) when the Traveller is created, with the special characteristics' extra people added; "Rival or Enemy" rolls as a Rival.
- **SP29.** SPICA 2D benefit tables (CB3 p.4–10): every app career has one. Core careers use CB3's tables for the 1e TMB careers of the same name; Clergy, Companion, Mariner and Prisoner use their SPICA careers' tables; Bounty Hunter and the other house assignments use their parent career's, as with 1D. 1e names converted: Combat Implant → Cybernetic Implant, TAS → TAS Membership, Agent's "+1 Trust, Network" → a Contact; passages, vehicles and ships are gear. 2− gives nothing. 13+ is Roll Twice: that roll comes back with one more, and a Cash 13+ doesn't count towards the three Cash rolls, its two rolls may go past them.
- **SP30.** SPICA Injury table (CB2 p.5), 2D: "severely injured" (Core's row 2) is SPICA row 3; "roll twice, take the lower or higher" rolls 2D twice; row 8's radiation is added at once (2D × 10 rads) and row 10's trauma becomes a hook. Medical bills work as for Core.
- **SP31.** Anagathics (Core p.49) are offered at the start of a career term, before the first skill roll: SOC 10+, a natural 2 ends the current career and makes this term a Prisoner (Inmate) term. On them: two Survival rolls (either failing is a mishap), ageing DM + terms on them including this one, 1D × Cr25,000 per term, paid from Cash at the end and any shortfall as debt. Stopping, at the start of a term, rolls Ageing at once without the DM. The Assistant's employer (event 65) supplies them free for 1D terms: no cost, but still two Survival rolls (the drugs' effect on the body) and the ageing DM; afterwards they continue at the normal cost unless stopped. Companion WLT −3 if anagathics were used.
- **SP32.** The Connections rule (Core p.19) is on the Finish screen: up to two links, each with a different finished Traveller in the crew, naming the event; this Traveller and the other each pick a skill (not Jack-of-All-Trades, not above 3). Creating the Traveller writes the other's skill and a note to their record.
- **SP33.** Roll modes: **Enter** asks for every wizard roll by name in a prompt (dice only; the app adds any modifier), and Cancel lets the app roll that one. **Choose** adds no new pickers: appearance fields, the family structure and family events can already be set or swapped by hand, so Choose only marks rolling as optional on those screens (CB3 p.11); everywhere else it rolls as Roll does, since Core doesn't allow choosing.
- **SP27.** "Throw X 8+ or Y 10+" is offered as a choice of the two checks. Journalist event 55's Noble or Politician offer is DM+2 to qualify for the Noble career (Politician is linked to Noble assignments). "Seconded into the Navy" (Privateer event 52) is a Navy event, a Navy assignment roll and DM+2 to qualify for the Navy.
- **SP15.** 1e skills: Remote Operations → Electronics (remote ops); Sensors → Electronics (sensors); Comms → Electronics (comms); Computers → Electronics (computers); Trade → Profession; Social Science → Science (psychology, sophontology or linguistics); Physical Science → Science (physics or chemistry); Life Science → Science (biology); Mechanical → Mechanic; Animals (riding) → Animals (handling).

### Stage 2 interpretations

- **PF1.** Heterochromia: each eye is rolled on the 4D eye colour row. CB3 p.12 says 3D, but the row is a 4D table; 3D would make the last columns impossible.
- **PF2.** Physical skills can cut a term's mass gain to nothing but not below it, up to term 8; from term 9 they count as loss (CB3 p.14 allows loss from term 9 only). Each speciality at level 1+ counts as one skill. 1e skill names are mapped: Animals (Handling, Training), Science (Biology, Cybernetics, Genetics), Seafarer (any).
- **PF3.** Physically active careers (CB3 p.14) mapped to Core assignments: Agent, Army, Citizen (Colonist, Worker), Drifter, Entertainer (Performer), Marine, Navy, Noble (Diplomat), Rogue, Scholar (Field Researcher), Scout (Explorer). Military academy terms count as active, university terms do not.
- **PF4.** The TL12+ rule (height lost only with ageing effects) and anagathics are not built.
- **FM1.** Family events are applied in order to the family: a death marks that parent dead; Forever Alone and Sole Survivor kill every relative. A parental death with no such parent alive is flagged as a conflict (CB3 p.17), except Wicked Step-parent, which the book allows. Sibling deaths for an only child are noted as died in infancy.
- **FM2.** 1e skills in family events: Zero-G becomes Athletics 0 (Vacc Suit is already offered with it), Social Science becomes Science 0.
- **FM3.** A non-parental family still has two birth parents for the grandparent rolls, marked "did not raise you". Same-gender parents are both shown as "parent". An orphan rolls no grandparents.
- **FM4.** Family members are summarised on the record and in the notes; saving them as NPCs and the sheet's Family tab are not built yet.

### Stage 1 interpretations

- **CG1. Basic training replaces the first term's skill roll** in each career, as Core p.18 reads ("instead of rolling for a skill"). The spec's step 8 said two rolls in the first term of the first career; that is not in the Core text. The engine has a `firstTermRoll` option for one roll as well, off.
- **CG2.** A commission (Core p.19) gives rank 1 and its bonus but no extra skill roll; only advancement gives the extra roll.
- **CG3.** "Automatically promoted" counts as this term's advancement (no roll, the rank bonus and the extra skill roll). The Navy's "pass your next promotion or commission roll" works the same way.
- **CG4.** Benefits are rolled together at the end (step 11), not as each career is left. Nothing changes except the order.
- **CG5.** A pension counts all career terms, if the last career pays one (Core p.48 does not say whether the five terms must be in one career).
- **CG6.** Gambling Benefit rolls (Merchant, Rogue): success adds half the wager, rounded up; failure loses the wager.
- **CG7.** Prisoners are never ejected: a failed survival roll means a mishap but no ejection; they are released when the advancement roll beats the Parole Threshold (Core p.52).
- **CG8.** In solo play the skills package is ticked by the player: take what this Traveller should have (Core has the party pick in turns).
- **CG9.** Until stage 3, Life Events use Core p.46, not the SPICA tables of HR-12 point 6.
- **CG10.** Psionic results (Pre-career Event 2, Unusual Event 1) have no effect (R-8 Q3).
- **CG11.** A drafted Traveller picks the assignment; the Draft table's fixed ones (Merchant Marine, Law Enforcement) are preselected.
- **CG12.** (Fixed with stage 2.) An effect with a note, such as an Enemy who is "your jailer", now shows its button; before, the note hid it.

### HR-20 interpretations (no sentient aliens, built 2026-12-29)

`campaign/HOUSE_RULES.md` HR-20: every sophont is human. The creation tables were edited in place (`careers.js`, `spica-tables.js`, `spica-core-tables.js`, `spica-assign-tables.js`); each changed text says "HR-20".

- **CG13. Aliens are read as an unusual human culture, not rerolled.** HR-20 point 1 rerolls an "Alien" result in play, but at creation a reroll would change the career's odds. So the event stays and keeps its skills, checks and DMs, and the people in it become an isolated or unusual human culture: Core Unusual Event 2 (Core p.46: Science 1 and a Contact), SPICA Life and Unusual Events ("Time among aliens"), "A trade deal with aliens" (the Enemy on a failure), "Aliens try to stop your research", "Alien researchers", the Wastelander's "Something close to intelligent life in the wastes" (a strange, isolated human community), the Scout's intelligence and frontier events, and the rest of the "aliens" entries.
- **CG14. Connections are human.** Every Contact, Ally, Rival or Enemy those events give carries the note "unusual human culture (HR-20)", where the books said "alien" or gave no note.
- **CG15. Artefacts stay.** Core Unusual Event 3, the two SPICA alien artefacts and the Journalist's Ancient artefact give the same gear, named "a relic of a vanished species or a dead human civilisation (HR-20)" (HR-20 point 5). Which one it is waits for the oracle or the referee when it matters.
- **CG16. Non-sentient alien life is unchanged:** surveying an alien world, alien diseases, attacks by alien life, and Ancient technology (gear, not people) keep their text. "Alien physiology" becomes "a minor human race or alien animal life", and "uplifted sea creatures or aquatic aliens" becomes "an aquatic human culture or trained sea creatures".
- **CG17.** The Companion's Special Characteristics 32 and 33 (used for contact ratings) read "an unusual human culture" and "a very strange human culture" ([02 §7.2](02-crew-ship-dice.md#72-generating-one-roll-details-button), CT4).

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
| `spicaLifeEvents` | **on** | Use CB1 p.12–13 Life Events and Unusual Events in place of Core p.46: 1D picks the table, 1–3 table 1, 4–6 table 2 (HR-12 point 6, the player's decision 2026-12-29) |
| `spicaInjury` | off | Use the CB2 p.5 injury table in place of Core p.49 |
| `spicaAltBenefits` | off | 2D mustering-out tables (CB3 p.4–10). The book says not to mix these with 1D tables in one party |
| `spicaEvents` | **on** (HR-12) | Mishaps and events can come from the linked SPICA tables as well as Core's; see [SPICA mishap and event tables](#spica-mishap-and-event-tables-hr-12) |
| `aliens` | — | Dropped: the player doesn't want aliens (2026-12-29) |
| `rollMode` | roll | **Roll** (app rolls, logged), **Enter** (player rolls real dice and types results) or **Choose** (pick freely, where the book allows choosing; CB3 explicitly allows it for physical features) |

Every roll goes through the app roller (`setRoller` in tests) and is written to the roll log with the step name.

---

## The steps

Each step is one screen. **Back** is allowed until step 7 starts; after that, career terms are a log and only the last term can be undone. A side panel shows the sheet as it grows (UPP, skills, connections, age, cash).

### Step 1: Concept and identity

| Field | Type | Notes |
|---|---|---|
| `name` | text + name button | Name generator ([01 Names](01-architecture.md#names)) |
| `species` | select | Human only (aliens dropped) |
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

A list of careers with their qualification target, the Traveller's DM, and the chance of success (2D) shown beside each. Sources: [Career catalogue](#career-catalogue-core-and-companion), including the house careers and assignments of HR-12 (Agent: Bounty Hunter, Drifter: Wastelander, Clergy, Mariner, Companion), which are always offered. Other SPICA careers are not offered.

| Field | Notes |
|---|---|
| `career`, `assignment` | Picked from the list |
| qualification roll | Characteristic check; DM−1 per previous career (Core p.18), plus the career's own DMs |
| on failure | **Drifter** or **the Draft** (1D: Navy, Army, Marine, Merchant Marine, Scout, Agent Law Enforcement; Core p.19). Draft once per character |

### Step 8: Career term (repeat; Core p.18–20)

One screen per term, laid out as a vertical checklist so the sequence is always visible:

1. **Basic training** (first term in a career; Core p.18): all Service Skills at 0 (or one at 0 when it isn't the first career). Citizen, Drifter, Prisoner and similar use the assignment table, as their career notes say.
2. **Skills and training:** pick a table (Personal Development, Service, Assignment, Advanced Education if EDU 8+, Officer if commissioned); 1D. Two rolls in the first term of the first career, one otherwise; plus one per advancement.
3. **Survival:** the assignment's check. Failure → **Mishap** (pick the table per [HR-12](#spica-mishap-and-event-tables-hr-12): 1D on the Core table or 2D on the linked SPICA table) and the career ends this term, with no benefit for this term (Core p.18). Injury results go to the injury table (Core p.49, or CB2 p.5 if `spicaInjury`), and medical debt (Core p.52).
4. **Event** (on survival): pick the table per [HR-12](#spica-mishap-and-event-tables-hr-12): 2D on the Core table or D66 on the linked SPICA table. The roll log names the table used. **Life Event** results go to CB1 p.12–13 (1D: 1–3 table 1, 4–6 table 2; HR-12 point 6), or Core p.46 if `spicaLifeEvents` is off. Events that give connections open the connections dialog.
5. **Commission** (military careers, once; Core p.19).
6. **Advancement:** the assignment's check. Success: rank +1, the rank bonus, and an extra skill roll. A natural 12 forces staying; a result equal to or under the terms served forces leaving (Core p.19).
7. **Ageing** (from the end of the fourth term; Core p.48): 2D − terms served on the Ageing table. Anagathics option (Core p.52). With `spicaPhysical`: height and mass change per the CB3 p.13 Height, Mass & Aging table; physically active careers delay mass gain to term 5 (CB3 p.14 list: Agent, Army, Citizen (Colonist, Worker), Drifter, Entertainer (Performer), Marine, Navy, Noble (Diplomat), Rogue, Scholar (Field Researcher), Scout (Explorer), and the SPICA careers named there, which include Bounty Hunter and Wastelander, so Agent: Bounty Hunter and Drifter: Wastelander count; Clergy, Mariner and Companion do not); each physical skill at 1+ cuts 1 kg of gain per term (CB3 p.14 list, converted to 2e names). TL 12+ living and anagathics adjust these (CB3 p.14).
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
| Agent | INT 6+ | Law Enforcement, Intelligence, Corporate, **Bounty Hunter** (HR-12) | — | Core p.22–23 |
| Army | END 5+ | Support, Infantry, Cavalry | SOC 8+ | Core p.24–25 |
| Citizen | EDU 5+ | Corporate, Worker, Colonist | — | Core p.26–27 |
| Drifter | Automatic | Barbarian, Wanderer, Scavenger, **Wastelander** (HR-12) | — | Core p.28–29 |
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


### House careers and assignments (HR-12)

Adopted by the player on 2026-12-29. Two are new assignments inside Core careers, designed here from the SPICA careers of the same name; three are SPICA careers converted to 2e. All five use their SPICA Mishap and Event tables, per [HR-12](#spica-mishap-and-event-tables-hr-12).

#### Agent: Bounty Hunter (from CB1 p.18–19)

*You are a private bounty hunter: you track fugitives for the reward and repossess stolen ships and goods for whoever is paying.* A fourth Agent assignment. Everything not listed here (qualification, Service, Personal Development and Advanced Education tables, mustering-out table) is the Agent career's (Core p.22–23). Changing between Law Enforcement and Bounty Hunter is an assignment change within the career (Core p.20).

| Item | Value | Notes |
|---|---|---|
| Survival | END 6+ | As Law Enforcement and SPICA's Skip Tracer |
| Advancement | INT 6+ | SPICA's Skip Tracer and Repossessor |
| Assignment table (1D) | 1 Investigate · 2 Streetwise · 3 Recon · 4 Gun Combat or Melee · 5 Pilot (any) or Drive (any) · 6 Vacc Suit | Skip tracing (1–4) and ship repossession (5–6), merged from SPICA's three assignment tables |
| Ranks | No titles. Rank 1: Streetwise 1 · Rank 3: Investigate 1 · Rank 5: Admin 1 | SPICA's rank bonuses |
| Pension | None for terms in this assignment | SPICA Bounty Hunters get no retirement pay (CB1 p.15) |
| Mishaps / events | CB1 p.19 Bounty Hunter tables, with the Agent's | |

#### Drifter: Wastelander (from CB3 p.46–47)

*You work where people don't belong: skimming gas giants, sealed into habitats on corrosive or poisoned worlds, or crossing radiation-blasted land.* A fourth Drifter assignment. Like the other Drifter assignments it uses its assignment table for basic training (Core p.28). Qualification (automatic), Service and Personal Development tables and mustering-out table are the Drifter's.

| Item | Value | Notes |
|---|---|---|
| Survival | END 7+ | In line with the other Drifter assignments (7+), between SPICA's Gasdiver (END 7+) and Radlander (END 8+) |
| Advancement | INT 7+ | Drifter-level difficulty |
| Environment | Gas giant / Hellworld / Radlands (pick one) | Flavour, and it decides which SPICA events fit; a matching homeworld (WBH generator) is a good fit |
| Assignment table (1D) | 1 Vacc Suit · 2 Engineer (life support) · 3 Mechanic · 4 Electronics (sensors or remote ops) · 5 Survival · 6 Pilot (small craft) or Flyer (any) | Drawn from SPICA's Service and three assignment tables |
| Ranks | Rank 1 Roustabout: Vacc Suit 1 · Rank 3 Roughneck: Electronics (remote ops) 1 · Rank 5 Toolpusher: Admin 1 | SPICA's titles and bonuses |
| Mishaps / events | CB3 p.47 Wastelander tables, with the Drifter's | Radiation results use Core p.81 |

#### Clergy (CB1 p.20–21)

*A life given to a faith: helping the poor, living under vows in a religious community, or leading a congregation.*

| Item | Value |
|---|---|
| Qualification | INT 5+, DM−1 per previous career |
| Assignments (survival / advancement) | Missionary (END 6+ / INT 6+), Monastic (DEX 4+ / INT 8+), Preacher (INT 5+ / EDU 7+) |
| Commission | None |
| Skill, rank and benefit tables | CB1 p.20, converted with the [table below](#spica-to-2e-conversion) and these entries: Trade (any) → Profession (any); Art (act or write) → Art (performer or write); Computers → Electronics (computers); Engineering (any) → Engineer (any); Social Science (any) → Science (philosophy, history or psychology) |
| Ranks | Novice (0) to Cardinal (6); rank bonuses as CB1 p.20, Social Science 1 read as Science (philosophy) 1 |
| Benefits | CB1 p.20 table; the Holy Relic benefit is described on CB1 p.15 (worth Cr1,000 × 1D on the market, priceless to the faithful) |
| Pension | Yes (Core p.48) |
| Mishaps / events | CB1 p.21, SPICA tables only (no Core table to mix) |

#### Mariner (CB3 p.32–33)

*Life on, in and under the oceans of water worlds.*

| Item | Value |
|---|---|
| Qualification | DEX 5+, DM−1 per previous career |
| Assignments (survival / advancement) | Aquafarmer (END 5+ / INT 7+), Diver (DEX 6+ / END 6+), Marine Biologist (INT 5+ / EDU 7+) |
| Commission | None |
| Skill, rank and benefit tables | CB3 p.32, converted: Computers → Electronics (computers); Sensors → Electronics (sensors); Remote Operations → Electronics (remote ops); Life Science (any) → Science (biology or genetics); Any Science (any) → Science (any); Trade (any) → Profession (any) |
| Ranks | No titles; bonuses as CB3 p.32 |
| Benefits | CB3 p.32; Vehicle = a boat or submersible of similar value (Vehicle Handbook); Scientific Equipment per CSC |
| Pension | Yes |
| Mishaps / events | CB3 p.33, SPICA tables only. Prisoner (Convict) results → Core Prisoner |
| Homeworld | Best with Water World or Fluid Ocean homeworlds; on a dry world the referee may veto it |

#### Companion (CB2 p.18–19)

*Paid company, from the street to the courts of the powerful, and the agents who manage them.*

| Item | Value |
|---|---|
| Qualification | END 4+, DM−1 if aged 34 or more. The page gives no DM per previous career; the wizard applies Core's DM−1 per previous career as well (Q8) |
| Assignments (survival / advancement) | Hetaerae/Oiran (END 5+ / DEX 6+), Geisha/Courtesan (EDU 5+ / INT 6+), Pimp/Agent (SOC 5+ / INT 6+) |
| Commission | None |
| Skill, rank and benefit tables | CB2 p.18, converted: Computers → Electronics (computers); Any Science (any) → Science (any). Personal Development lists END +1 twice; kept as written |
| Ranks | No titles; bonuses as CB2 p.18 |
| Benefits | CB2 p.18 |
| Pension | None (CB2 p.12) |
| Mishaps / events | CB2 p.19, SPICA tables only. Drifter results → Core Drifter; Prisoner (Convict) → Core Prisoner; addiction results add a condition to the sheet |

### SPICA mishap and event tables (HR-12)

SPICA tables are 1e and differ in shape from Core 2e: **SPICA mishaps are 2D (2–12), SPICA events are D66 (36 entries)**, where Core uses 1D mishaps and 2D events. The wizard never mixes entries; it picks a table, then rolls that table's own dice.

**Which table.** When a term calls for a mishap or an event, roll 1D:

| Assignment | 1D 1–3 | 1D 4 | 1D 5–6 |
|---|---|---|---|
| Core assignment with linked SPICA tables | Core career table | Career-wide SPICA table (CB1 expanded), or the assignment's table if there is none | Assignment's SPICA table, or the career-wide one if there is none |
| Core assignment with no linked table | Core table always | | |
| Agent: Bounty Hunter, Drifter: Wastelander | Core career table | Assignment's SPICA table | Assignment's SPICA table |
| Clergy, Mariner, Companion | SPICA table always | | |

Where an assignment lists two SPICA tables, choose the one that fits the Traveller's story that term, or roll 1D (odd: first, even: second). A table marked *if* applies only when its condition holds; otherwise skip it.

**Linked tables.** Printed pages. The CB1 expanded tables (CB1 p.4–11) are replacements for whole careers; the rest come from SPICA careers that do the same job as the Core assignment (see [the comparison](#spica-careers-compared-with-core)).

| Core career | Career-wide (CB1) | Assignment tables |
|---|---|---|
| Agent | Agent, CB1 p.4 | Law Enforcement: Port Authority, CB2 p.33 (*if* customs or port police) · Intelligence: Secret Police, CB2 p.39 (*if* serving an authoritarian state); Insurgent, CB2 p.25 (*if* a double agent for a resistance) · Corporate: — · Bounty Hunter: Bounty Hunter, CB1 p.19 |
| Army | — | Infantry: Militant Religious, CB1 p.27 (*if* in a faith's army) |
| Citizen | — | Corporate: Corporate Citizen, CB1 p.25; Assistant, CB3 p.21 (*if* personal staff to a patron) · Worker: Worker, CB1 p.31; Cosmonaut, CB2 p.21 (*if* on a station or in orbit) · Colonist: Colonist, CB1 p.23 |
| Drifter | Drifter, CB1 p.5 | Scavenger: Cosmonaut, CB2 p.21 (vacuum work) · Wastelander: Wastelander, CB3 p.47 |
| Entertainer | Entertainer, CB1 p.6 | Artist: Media Practitioner, CB2 p.27 · Journalist: Journalist, CB3 p.31 · Performer: Athlete, CB2 p.15 (*if* a sportsperson); Media Practitioner, CB2 p.27 |
| Marine | — | Star Marine: Space Patrol, CB1 p.29 (*if* in a patrol force) |
| Merchant | Merchant, CB1 p.7 | Merchant Marine: Merchant Marine, CB3 p.35 · Free Trader: Free Trader, CB3 p.27 · Broker: Broker, CB3 p.23; Chancer, CB2 p.17 (*if* a shady dealer) |
| Navy | — | All three: Space Patrol, CB1 p.29 (*if* in a patrol squadron) · Flight: Cosmonaut, CB2 p.21 (small-craft work) |
| Noble | Nobility, CB1 p.8 | Administrator, Diplomat: Politician, CB2 p.31 |
| Rogue | Rogue, CB1 p.10 | Thief: Chancer, CB2 p.17 (*if* a con artist) · Enforcer: Enforcer, CB2 p.23 · Pirate: Privateer, CB3 p.39 |
| Scholar | Scholar, CB1 p.11 | Field Researcher: Field Researcher, CB3 p.25 · Scientist: Scientist, CB3 p.45 · Physician: Physician, CB3 p.37 |
| Scout | — | Explorer: Adventurer, CB1 p.17 · Surveyor: Field Researcher, CB3 p.25 · Courier: — |
| Prisoner | — | All: Prisoner, CB2 p.35 |

**Reading a SPICA entry in 2e:**
- Skill names go through the [conversion table](#spica-to-2e-conversion). "Throw *X* 8+" is a 2e check at Average (8+).
- "Injury table (37 TMB)" → Core p.49 (or CB2 p.5 with `spicaInjury`). "Severely injured: roll twice, take the lower" matches Core.
- "Take the Drifter career next term" → Core Drifter. "Prisoner (Convict)" or "Prisoner" → Core Prisoner (Core p.52, 56). Any other named SPICA career that isn't adopted → the nearest Core career from [the comparison](#spica-careers-compared-with-core), with the same qualification bonus.
- Rads → Core radiation (p.81). Addiction → a condition on the sheet ([02](02-crew-ship-dice.md#01-shared-character-conditions)). "Lose a rank" → rank −1, keeping skills already gained.
- "Disaster! Roll on the Mishap table, but you are not ejected" (event 11) works as Core's event 2: roll the mishap on the same table set, chosen as above.
- Psionic results do nothing, since psionics are hidden (R-8 Q3; SP7).
- A SPICA mishap that says you may stay in the career overrides Core's "a mishap ends the career" for that term.
- Where a CB1 expanded entry repeats a Core entry, use the Core 2e wording (2e added some results, such as the Prisoner chance on Agent and Drifter mishaps).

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

| #   | Question                                                                                                                                                      | Proposed answer                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Companion careers Truther and Believer                                                                                                                        | **Settled 2026-12-29:** not used (HR-6). Not offered by the wizard                                                                                                                                                                                            |
| Q2  | SPICA family events can give SOC +1 or set SOC to 10 (Dynasty, Political or Religious Family). SOC then rolls into WLT and the Noble career's automatic entry | **Settled 2026-12-29 (R-8):** family events only for the years up to 18, as CB3 p.17 has them, applied before step 5 so they affect career entry; the referee may veto a SOC 10 result. Life during careers uses the SPICA Life Events tables (HR-12 point 6) |
| Q3  | The Psionic Guild (CB3) and Psionic Community (Comp, excluded) need psionics. Core 2022 has no psionics; the Psion book is not in this folder                 | **Settled 2026-12-29 (R-8):** psionic careers are hidden; the wizard rolls no PSI                                                                                                                                                                             |
| Q4  | SPICA's University and Graduate School (CB2 p.7–10) differ from Core's university                                                                             | **Settled 2026-12-29 (R-8):** Core's university only; SPICA's University and Graduate School are not offered                                                                                                                                                  |
| Q5  | SPICA height uses homeworld Size with 1e's assumption that small worlds have grav plates                                                                      | **Settled 2026-12-29 (R-8):** use the homeworld's WBH Size; Size 0–1 counts as +0 unless the homeworld is a known low-tech world, where the referee can apply Size 2's value                                                                                  |
| Q6  | Ageing mass and height (CB3) vs Core ageing (characteristics only)                                                                                            | **Settled 2026-12-29 (R-8):** both: Core ageing for characteristics, CB3 for height and mass only. They never touch the same numbers                                                                                                                          |
| Q7  | Mixing 1e SPICA careers with 2e careers                                                                                                                       | **Settled 2026-12-29 (HR-12, R-8):** only the five house careers and assignments are offered; one Traveller may mix Core and house careers across terms; SPICA tables are mixed in by the HR-12 1D split and read through the conversion rules                |
| Q8  | Companion (CB2) gives no DM per previous career                                                                                                               | **Settled 2027-01-03 (R-8):** apply Core's DM−1 per previous career anyway, as every Core career has it                                                                                                                                                                                     |
| Q9  | The HR-12 split (1–3 Core, 4–6 SPICA) is a design choice, not from either book                                                                                | **Settled 2027-01-03 (R-8):** keep it. Change the split here and in HR-12 if SPICA results come up too often or too rarely                                                                                                                                                                           |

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
| **Wastelander** (CB3 p.46) · *adopted as Drifter: Wastelander* | Drifter: Scavenger; Citizen: Worker | Not drifters: it's paid industrial work in deadly places (ranks Roustabout, Roughneck, Toolpusher, like an oil rig). Drifter: Scavenger covers belters and salvage crews; Citizen: Worker covers industrial labour, but its table has no Vacc Suit or Survival. Gasdiver (gas-giant skimming) and Hellworlder (corrosive or insidious atmospheres) have no Core match; Radlander is close to Drifter: Barbarian or Scavenger | **Partly covered.** Gasdiver and Hellworlder are new |
| **Bounty Hunter** (CB1 p.18) · *adopted as Agent: Bounty Hunter* | Agent: Law Enforcement | Skip Tracer (Streetwise, Recon, Melee, Persuade, Flyer, Drive) ≈ Agent: Law Enforcement, which is why the book gives DM+1 to ex-police. Repossessor (Vacc Suit, Zero-G, Pilot, Astrogation, sensors, Gunner) recovers stolen ships, which no Core assignment does. Freelance work for rewards is the new part | **Partly covered.** Repossessor is new |
| **Cosmonaut** (CB2 p.20) | Navy: Flight; Drifter: Scavenger; Citizen: Worker | Boat Jockey ≈ a civilian Navy: Flight. Vac Monkey (Vacc Suit, Mechanic, remote ops, Zero-G) is a space-station Citizen: Worker; Core's Worker table has no Vacc Suit. Search & Rescue (Medic, Zero-G, Athletics) has no Core match | **Partly covered.** A civilian orbital-labour career Core lacks; Search & Rescue is new |
| **Port Authority** (CB2 p.32) | Agent: Law Enforcement; Citizen: Worker | Inspector (Investigate, Advocate, sensors, Persuade, Broker, Diplomat) is customs work, near Agent: Law Enforcement. Stevedore ≈ Citizen: Worker in a starport. Controller (traffic control: sensors, computers, comms, remote ops, Astrogation) has no Core match | **Partly covered.** Controller and the port setting are new; useful with HR-7 |
| **Insurgent** (CB2 p.24) | Agent: Intelligence; Rogue | Informer ≈ Agent: Intelligence as a double agent; Transporter is a people-smuggler, near Rogue. Core has no career for working *for* a resistance movement | **Partly covered.** The rebel context is new |
| **Mariner** (CB3 p.32) · *adopted* | Drifter: Barbarian; Scholar: Field Researcher | Core has no ocean career: Seafarer appears only on the Barbarian table and Scout Advanced Education. Marine Biologist is close to Scholar: Field Researcher | **New** (Marine Biologist aside) |
| **Clergy** (CB1 p.20) · *adopted* | none | No Core career is religious, and Believer is not used. Its skills (Persuade, Diplomat, Admin, Leadership, Medic, languages) are spread across Noble and Citizen, but the job is new | **New** |

**What this leaves.** Only Mariner and Clergy are new careers. Cosmonaut, Port Authority, Wastelander, Bounty Hunter, Chancer and Insurgent each add one or two new assignments. Privateer, Space Patrol, Secret Police, Politician and Militant Religious are Core careers with a different employer.

**Adopted (HR-12, 2026-12-29):** Agent: Bounty Hunter, Drifter: Wastelander, Clergy, Mariner and Companion; see [House careers and assignments](#house-careers-and-assignments-hr-12). The "Same job" careers are not offered, but their Mishap and Event tables feed the matching Core assignments ([SPICA mishap and event tables](#spica-mishap-and-event-tables-hr-12)).

### Not covered, interesting but setting-specific

| SPICA career | Assignments | Notes |
|---|---|---|
| **Adventurer** (CB1 p.16) | Explorer, Treasure Seeker, Hunter | Tri-V-style thrill seekers. Explorer overlaps Scout; Treasure Seeker and Hunter are new. No retirement pay |
| **Companion** (CB2 p.18) · *adopted* | Hetaerae/Oiran, Geisha/Courtesan, Pimp/Agent | Professional companions and courtesans. Social skills career; no retirement pay |
| **Renaissancer** (CB3 p.42) | Farmer, Musketeer, Worker | Life on a world at about TL 3–4 (black powder, early factories). Good for low-TL homeworlds; Drifter: Barbarian covers lower TLs |
| **Inheritor** (CB3 p.28) | Librarian, Scavenger, Technarch | Survivors of a fallen civilisation, guarding or ruling with relic tech. Referee permission. Fits Long Night ruins and *Deepnight Revelation* style settings |
| **Psionic Guild** (CB3 p.40) | Advisor, Attaché, Investigator | Needs psionics (Q3). In the Third Imperium psionics are suppressed, so this suits other settings |
| **Mystic Warrior** (CB2 p.28) | Explorer, Guardian, Seeker | Written for an aggressive, philosophical alien species |
| **Puppeteer** (CB2 p.36) | Ambassador, Covert Contact, Manipulator | Covert manipulators who use the new Psychohistory skill. Very setting-specific; no 2e skill equivalent |
| **Slave** (CB2 p.40) | Labourer, Recreation, Servant | Referee approval only; mostly backstory (CB3's Slavery family event covers the same ground) |
