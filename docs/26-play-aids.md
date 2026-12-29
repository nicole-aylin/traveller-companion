# 26. Play aids: calendar, initiative, oracle, crew morale and pay, shopping

**Built 2026-12-30.** Five table aids:

| § | Feature | Where | Code |
|---|---|---|---|
| 1 | Calendar with event notes | Log view, **Calendar** tab | `js/calendar.js`, `js/calendar-ui.js` |
| 2 | Initiative tracker (personal combat) | Crew view, **Initiative** tab | `js/initiative.js`, `js/initiative-ui.js` |
| 3 | Oracle (Mythic Fate Chart, events, scenes; Solo NPC reactions and locals) | The **Oracle** view (`#oracle`, in the nav bar); Dice dialog → "Oracle (Fate Chart)…" | `js/oracle.js`, `js/oracle-ui.js` |
| 4 | Hired crew, pay rates, crew morale, division of the spoils (house rule HR-22) | Ship view, **Crew & morale** tab | `js/crewpay.js`, `js/crewpay-ui.js` |
| 5 | Searching for and buying equipment (CSC shopping rules) | Trade view, **Shopping** tab | `js/shop.js`, `js/shop-ui.js` |

Each `*.js` file holds the rules and records; each `*-ui.js` holds the tab and its dialogs. Tests: `test/play-aids.html` (§6).

## 1. Calendar

### 1.1 The Imperial year

365 days. Day 001 is **Holiday**, outside any week. Days 002–365 are 52 weeks of 7 days. The calendar shows the year as Holiday and then **13 blocks of four weeks** (002–029, 030–057 … 338–365).

**Interpretation CA1.** The Imperial calendar has no months. The four-week block is the same 28-day "month" the trade rules, upkeep and crew morale already use, so a block on the calendar is a month in every other part of the app.

`blockOf(day)` (0 for Holiday, 1–13), `blockDays(m)`, `weekOf(day)` (1–52), `weekday(day)` (1–7).

### 1.2 The record (`events`, one document per event)

```
{ id, year, day, hour: 0-23 | null, title, note,
  kind: 'note' | 'appointment' | 'deadline' | 'reminder' | 'holiday',
  done: boolean, repeat: '' | 'yearly', created }
```

A yearly event shows on its day in its own year and every later year. Adding an event writes a `calendar` entry to the captain's log.

### 1.3 The tab

- **The grid** shows one block at a time, with ‹ › to move and "Today" to return to the campaign date. Each day shows its event titles. ● marks a day with captain's log entries, ⚑ a day with an open mission deadline (read from the Missions tab's threads, never stored here).
- **The day panel** lists the day's events (add, edit, tick done, delete), the mission deadlines that fall on it, and "Open the log for this day", which switches to the Captain's log tab on that day.
- **Coming up** lists events in the next 28 days. **Overdue** lists past deadlines, reminders and appointments not ticked done.

## 2. Initiative tracker

Core p.73–75. One fight at a time, kept in `meta/initiative` so it survives a reload and syncs between devices.

### 2.1 The record (`meta/initiative`)

```
{ id: 'initiative', active, round, current: rowId | null,
  ambush: '' | 'pc' | 'foe',                 // the side that is aware
  tactics: { pc: Effect | null, foe: Effect | null },
  started: stamp | null,
  list: [ { id, name, charId | null, side: 'pc' | 'ally' | 'foe', dex, int, use: 'dex' | 'int', dm,
            dice, init (the check's Effect) | null, reactions, out, acted, delayed, note } ] }
```

Allies fight on the Travellers' side for Tactics and ambush.

### 2.2 The rules

- **Initiative** is the Effect of a DEX or INT check: 2D + characteristic DM + `dm` − 8. For a crew member the characteristic is the current score (damage counted, `curScore` in `crew.js`).
- **Tactics:** one check per side. Its Effect is added to everyone on that side. A surprised side gets no Tactics for the whole fight.
- **Ambush:** the aware side gets DM+6 and the surprised side DM−6, in round 1 only.
- **The order** is `init` + Tactics + ambush, highest first. Ties go to the higher DEX. Unrolled combatants come last, and combatants who are out are left out.
- **Reactions:** each one is DM−1 on that combatant's next set of actions. The count resets when they act.
- **Delay** steps the current combatant aside until later in the round. **Act now** takes a delayed combatant's turn at once.
- When nobody is left to act, **Next** ends the round. The round number goes up and acted, delayed and reactions are cleared. The ambush DM falls away after round 1. **End the fight** writes one `combat` entry to the captain's log.

### 2.3 The tab

Buttons: **Add the crew** (one row per character in the ship's crew roles), **Add a combatant** (with a count of up to 20 for groups, named "Thug 1", "Thug 2"…), **Roll for everyone**, **One roll for the opposition** (made with the best DEX or INT among them, and used for every foe), the ambush select, a Tactics Effect field per side and a **Roll Tactics…** button for the Travellers (the task dialog, INT with Tactics (military), for the first crew member who has the skill), **Start**, **Next**, **End the fight** and **Clear**. Each row has Delay, Act now, Reactions +1, Out, edit and delete.

## 3. Oracle

House rule HR-17. Mythic GM Emulator p.13–16, 25–29 and 49–50 (tables read from the rendered pages), and TCE Solo p.38.

### 3.0 The tables are imported, not in the code

The odds, Fate Chart, Event Focus, Event Meaning, NPC Reactions and Colourful Locals are published tables. Like the gear catalogue, they are kept out of the public app. They live in `campaign/data/oracle-tables.json`, and are loaded into the campaign database with Campaign settings → **Import data file…**. That button takes either file and tells them apart by the tables file's `kind: 'oracle-tables'`.

```
meta/oracleTables: { id: 'oracleTables', kind: 'oracle-tables', v, importedAt,
  odds: [ 11 names ], chart: [ 11 rows ][ Chaos 1-9 ], bands: { "<chance>": [exYes, exNo] },
  focus: [ [max, name, hint] ], action: [ 100 ], subject: [ 100 ],
  reactions: [ [max, name, text] ], reactionDMs: [ [key, label, dm] ], locals: { "11"…"66": name } }
```

The file's source is the rendered pages. The extraction was done once, from the values first typed into `oracle.js`; there is no build script. `tables()` returns the stored tables, or empty lists when there are none, and `hasTables()` says which.

**Before the import,** the Oracle view shows a notice and keeps only what needs no table: the Chaos Factor, the scene check (an interrupt then names no event) and the history. `cell`, `fate`, `focusOf` and `randomEvent` return null.

### 3.1 Fate Chart

`odds` lists the 11 odds from Impossible to Has to be. `chart[odds][chaos − 1]` holds the chance for Chaos Factor 1–9. The book prints the columns from Chaos 9 down to 1; the file stores them 1 to 9. `bands` holds the two small numbers beside each chance: the highest roll that is an exceptional yes, and the lowest that is an exceptional no.

`fate(odds, chaos, roll)` returns `{ chance, roll, answer: 'Exceptional yes' | 'Yes' | 'No' | 'Exceptional no', event }`. `event` is true when the roll is a double from 11 to 99 whose digit is at most the Chaos Factor. A random event is then generated and shown with the answer.

The Chaos Factor is the one on the Missions tab (`meta/adventure.chaos`, [25](25-missions.md)). The ± buttons on both tabs change the same number.

### 3.2 Random events

The Event Focus comes from 1–100 on `focus`. The meaning comes from one roll on `action` and one on `subject`, 100 words each. Two words are corrected from the printed list: "Immitate" is spelt "Imitate", and "Work hard" is kept as one entry.

The focus names who or what the event is about:

- **NPC focus:** a character picked at random from the Characters list.
- **Thread focus:** an open thread.
- **PC focus:** a character in the ship's crew.

An empty list leaves that part blank.

**Interpretation OR1.** Mythic's "Magic" and "Portals" subjects are kept as rolled, with a Traveller reading shown beside them (`SUBJECT_NOTE`):

- Magic: psionics (very rare, HR-20) or strange technology.
- Portals: jump points, doors or airlocks.

### 3.3 Scene check

`sceneCheck(chaos, roll)` rolls 1D10 against the Chaos Factor:

- Above the Chaos Factor: the scene happens as expected.
- At or under it, odd: an **altered** scene.
- At or under it, even: an **interrupt** (a random event replaces the scene).

### 3.4 NPC reactions and colourful locals (Solo p.38)

**NPC reaction:** 2D plus the ticked DMs (`reactionDMs`), read against `reactions`, from Hostile to Friendly.

**Colourful locals:** a D66 roll on `locals` (`localOf`).

**Interpretation OR2.** Solo's 12 is "Alien starship crew". Under HR-20 (humans only) it reads as "Starship crew".

### 3.5 History and the log

Every answer, event, scene check, reaction and local goes to the last 40 answers in `meta/oracle` (`{ id: 'oracle', history: [ { at, kind, text } ] }`). The tab lists them, and **Clear** empties the list. With "Write to the captain's log" ticked (the default), each answer is also written to the log as kind `oracle`.

The referee's own rolls are a separate matter. A hidden twist, or a check the player must not see, still goes through `campaign/tools/roll.py` (HR-16) and never through the app.

## 4. Hired crew, pay and morale (HR-22)

Pirates of Drinax, Book 1 (the Campaign Guide), p.10–12, with Core p.154.

### 4.1 Records (on the ship)

```
ship.hired: [ { id, name, pos, quality: 'green' | 'average' | 'good' | 'excellent' | 'legendary',
                pay (Cr a month), shares, note, joined: stamp, leaving: boolean } ]
ship.morale: { mor: 0-15 | null, startedAt, lastDivision, chargedTo: stamp | null,
               history: [ { at, from, to, why } ] }
```

Hired crew are not characters. They are rows on the ship, with a position and a quality. Signing a crewman on and their leaving each write a `crew` log entry, and so does every change to MOR.

### 4.2 Pay rates

There are two tables, chosen on the tab:

| Position | Drinax p.10 | Core p.154 |
|---|---|---|
| Pilot | 6000 | 6000 |
| Navigator | 5000 | 5000 |
| Engineer | 4000 | 4000 |
| Medic | 4000 | 3000 |
| Gunner | 2000 | 1000 |
| Marine | 2000 | 1000 |
| Steward | 2000 | 2000 |
| Shiphand | 1000 | 1000 |

**Interpretation CM6.** The Drinax table has no steward or shiphand. The steward is taken from Core. The shiphand is a Cr1000 hand whose key skills are Mechanic and Vacc Suit.

**Quality** (p.10–11) sets the DM on rolls for a hired crewman:

| Quality | Key skills | Other skills | Default shares |
|---|---|---|---|
| Green recruit | +0 | −2 | 1 |
| Average crewman | +1 | 0 | 1 |
| Good pirate | +2 | +1 | 1 |
| Excellent crewman | +3 | +2 | 2 |
| Legendary pirate | +4 | +2 | 3 |

**Interpretation CM5.** The book says excellent crewmen deserve extra shares, and legendary ones demand them, but gives no number. The app uses 2 and 3. Shares are editable on each row.

**Use as crew salaries** copies the payroll total into the ship's Crew salaries a month (`finance.crewPay`), which the month's costs already charge.

### 4.3 Morale (p.12)

| Step | Rule |
|---|---|
| Starting MOR | 1D+6 |
| MOR check (CM1) | 2D + the DM of MOR, at 8 or more. A failure costs 1D MOR |
| Check reasons | The ship endangered (Hull under 10%); ordered to risk their lives; undue hardship; leadership under question |
| Loss −1 | A failed attempt to take cargo or a prize. Each month without a division of the spoils |
| Gain +1 | A considerable cargo or a prize taken. Shore leave and its pleasures |
| Range (CM2) | 0 to 15 |
| Discontent (CM3) | MOR 3 or less: the tab warns of discontent |
| Mutiny | MOR 0 |

**Interpretation CM1.** Page 12 calls for a MOR check but gives no difficulty. It is treated as an Average check (8+) using MOR's characteristic DM.

**Interpretation CM2.** No maximum is given. MOR is held between 0 and 15, the characteristic range.

**Interpretation CM3.** "Too low" is read as 3 or less.

**Months without a division.** The tab shows how many 28-day months have gone by since the latest of `startedAt`, `lastDivision` and `chargedTo`. **Apply −n** takes 1 MOR for each and sets `chargedTo`.

### 4.4 Division of the spoils (p.12)

The **Spoils** dialog works in four steps:

1. **Proceeds.** Enter the amount. A tick says whether it is already in the ship's funds; otherwise it is added to them first.
2. **Tithe.** It comes off the top first. The default is 10%, King Oleb's royal tithe; set it to 0 outside Drinax service.
3. **Shares.** The rest is split by shares:
   - The captain (the character in the Captain role) takes 5.
   - Other Travellers in crew roles take 2 each.
   - Hired crewmen take their record's shares.

   Every number can be edited.
4. **Paying out.** Ledger entries are written for the tithe and the hired crew's shares. A tick moves each Traveller's share from the ship's funds into that character's credits.

After a division, `lastDivision` is set and `chargedTo` is cleared.

**Retention** (optional, ticked by default): each hired crewman rolls 2D + MOR (the score itself, not its DM), and stays on 6 or more. A crewman who fails is marked **leaving**. The row then offers Stay (the referee's choice) or Dismiss.

## 5. Shopping

Central Supply Catalogue p.4–6, with Core p.256 for weapon and armour bans.

### 5.1 The items

`all()` merges the gear catalogue's weapons and armour with its other items (`items`, added in catalogue version 3). The catalogue is kept out of the public app. It lives in `campaign/data/gear-catalogue.json`, and is loaded through Campaign settings → **Import data file…** ([02](02-crew-ship-dice.md)).

Each item:

```
{ name, tl, group, chapter, page (CSC printed page), cost, costText, kg, effect }
```

There are 589 items. `campaign/tools/build_csc_items.py` extracts them from CSC PDF pages 21–28, 49–131 and 175–182 with PyMuPDF's `find_tables`.

The extraction is not perfect. A few rows merge, and some tables printed as running text (the Medikit on p.91, for example) are missed. **Something not in the list…** opens the same find dialog for an item the user types in, with its TL and price.

**Search:** every word must appear in the name, group, chapter or effect. There are filters by kind (weapon, armour, other) and CSC chapter, and a tick to hide items above the world's TL. The list shows 50 results at a time, with **Show more**.

### 5.2 Finding an item (CSC p.4)

The check is Broker or Streetwise on the open market and Streetwise only on the black market, at Average (8+), made by the character chosen under "who looks". A failed search can be tried again a week later. The dialog lists every DM before the task dialog opens. Most ordinary gear needs no check (CSC p.4), so **Buy without a check** skips straight to §5.4. On a Population 0 world the roll is disabled: nothing is for sale except in extraordinary circumstances.

**Open market DMs:**

| DM | Condition |
|---|---|
| −1 | Highly specialised item |
| −2 | Reserved for military use |
| −1 / −2 / −3 / −5 | Item TL 1+ / 3–4 / 5–9 / 10+ above the world's TL (**SH1**: the bands are cumulative) |
| +1 / +2 | Willing to pay double / triple |
| +1 | Starport A or B |
| −4 | Starport X |
| +2 | Trade code Hi, Ht, In or Ri (any one) |
| −2 | Trade code Lt, Na, Ni or Po (any one) |
| −2 / −1 / +1 / +2 | Population 1–2 / 3–5 / 9 / 10+ |
| −1 each | Earlier attempt for the same item on the same world this month |
| any | The referee's fiat |

**Interpretation SH1.** The table's TL lines are read as adding up, so an item 5 TLs above the world takes −1, −1 and −1.

**The weekly retry.** Attempts are kept in `meta/shop` (`{ id: 'shop', attempts: [ { key, hex, at, ok } ] }`, the last 200). The dialog warns when the same item was tried on this world less than 7 days ago.

### 5.3 The black market (CSC p.5–6)

The referee picks a **category**. The app suggests one for weapons and armour from their names (`suggestCategory`), and Category 1 for everything else.

| Category | DM | Price |
|---|---|---|
| 1 Unrestricted | +4 | ×2 |
| 2 Civilian use | +2 | ×3 |
| 3 Paramilitary | 0 | ×5 |
| 4 Military | −2 | ×10 |
| 5 Restricted military | −4 | ×20 |
| Prohibited | −6 | ×20 |

The Law Level adds a further DM:

| Law Level | DM |
|---|---|
| 0 | +2 |
| 1–3 | +1 |
| 4–6 | 0 |
| 7–9 | −1 |
| 10+ | −2 |

**Interpretation SH2.** When the buyer offers double or triple on the black market, that multiple applies on top of the category multiple: ×5 × 2 = ×10.

The dialog warns when the world's Law Level bans the item (`bannedAt`, a reading by name of Core p.256's weapon and armour lines; null when it can't tell).

**Law enforcement.** When a black-market check's Effect is −2 or worse, the app rolls 2D + Effect − Law Level, and writes the result to the log:

| Total | Response |
|---|---|
| −6 or less | Apprehend |
| −5 to −2 | Investigate |
| −1 or more | Check |

**Interpretation SH3.** The printed bands skip −1. It is read as Check.

### 5.4 Buying

On a success, **Buy** opens the purchase dialog:

- **Quantity**, the **character** who receives the item, and whether to **pay from** that character's credits or the ship's funds.
- **Where the item goes.** A weapon or armour becomes a row on the character's sheet (`weaponRow` / `armourRow` in `gear.js`). Anything else is added to the character's gear text.
- **The log.** The purchase is written to the log as kind `money`.

## 6. Tests

`test/play-aids.html` runs 56 checks with forced dice, on the in-memory store. It first checks the Oracle with no tables, then loads `campaign/data/oracle-tables.json` (served when the test runs from the rules folder, as with `tools/serve.py`) and imports it. Without the file it skips the table checks and says so.

- **Calendar:** blocks and weekdays, Holiday, yearly events, upcoming and overdue.
- **Fate Chart:** cells at both corners, exceptional bands, random events on doubles, scene checks.
- **Reactions and locals:** the reaction bands, and OR2.
- **Initiative:** order, tie to DEX, ambush round 1 only, no Tactics for a surprised side, delay and act now, round end.
- **Morale:** start, checks, the 0–15 clamp, months due, division and tithe sums, retention.
- **Shopping:** availability DMs (SH1), black-market DMs and prices (SH2), the law response bands (SH3), the month's earlier attempts.

The page also mounts the Log, Crew, Ship and Trade views for clicking through by hand.
