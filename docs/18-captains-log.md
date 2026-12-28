# 18. Captain's log and passenger list (specification)

**Status: specification, partly built.** The captain's log isn't built. Part of the passenger list is (2026-12-29), because the Ship view's stateroom list needed it: the `manifest` record (§7.1), adding and removing passengers by hand, putting them in staterooms, the space used (§7.3, staterooms and low berths), life support (§7.5) and the jump dialogs' default count. That part is in `js/manifest.js` and the Ship view's **Staterooms, berths and passengers** card ([02 Ship design details](02-crew-ship-dice.md#ship-design-details)), with tests in `test/ship-design.html`. Still to build: the log, booking, fares, baggage, steward lines, disembarking, revival and the lottery. When the rest is built:

- add the Log view to [01 Screens and routing](01-architecture.md#screens-and-routing) and the `log` record to [01 Records](01-architecture.md#records) and [01 Storage and sync](01-architecture.md#storage-and-sync);
- move the hook list (§4) into the documents of the features it touches, as one line each;
- move its interpretations (L1-L12, P1-P11) into a "Captain's log" section of [02 Interpretations](02-crew-ship-dice.md#interpretations), marked "interpretation";
- add the passenger list (§7) to [02 Ships](02-crew-ship-dice.md#ships-ship-view) and the `manifest` field to [01 Ship](01-architecture.md#ship-ships);
- add the tests (§10) to [08](08-testing.md#test-pages);
- turn this page into an index stub, as was done for [13](13-ship-damage-repair.md) and [17](17-name-generator.md).

The captain's log is a diary of the campaign, kept one page per campaign day. It does three things:

1. **The user writes in it.** A text box adds an entry stamped with the current campaign date and hour.
2. **The app writes in it.** Things that happen in the other views (a jump, a move, damage, repairs, passengers taken on, cargo bought and sold, money in and out) add a short entry on their own, so the day's events are on record even if nobody typed them up.
3. **Claude writes in it.** Claude can summarise a day from its entries, and text from the referee (Claude in a chat or in this folder) can be added to a day as Claude's entries.

With it comes a **passenger list** on the ship (§7): who is aboard, in which class, bound where, from booking to arrival. The log's passenger entries come from it.

The log is an app feature, not a game rule, so it needs no option switch and no house rule. The passenger list uses the Core rules as written.

## Conventions

- **Campaign date** is the stamp of [05 §0.2](05-travel.md#02-shared-the-campaign-hour), `{ year, day, hour }`, read with `nowStamp()` from `meta/travel`. It is shown as `1105-042 14:00`.
- **Day id** is the year and day, `1105-042` (day zero-padded to three digits).
- **Real time** is `Date.now()`, kept as `at` on every entry so entries made at the same campaign hour stay in the order they were made.
- **Interpretation** marks a design choice the request left open, listed under [Interpretations](#interpretations).

## 1. The log record (`log`)

One document per campaign day that has anything in it. The id is the day id.

```
{ id: '1105-042', year: 1105, day: 42,
  entries: [ { id, hour: 0-23, at,               // campaign hour, real ms
               source: 'user' | 'app' | 'claude',
               kind: 'note' | 'jump' | 'move' | 'arrive' | 'damage' | 'repair' | 'maint'
                   | 'pax' | 'freight' | 'cargo' | 'money' | 'fuel' | 'crew' | 'condition'
                   | 'combat' | 'encounter' | 'clock',
               text,                              // what is shown; always editable
               shipId, hex,                       // where it happened, when known
               ref: { coll, id } | null,          // the record it came from (a ship, a critHit, a lot)
               data: { … } | null,                // kind-specific numbers, see §4
               edited: false } ],
  summary: { text, source: 'claude' | 'user', at, basis } | null,
  title: '' }                                     // optional day heading the user can type
```

- **Entries are sorted** by `hour`, then `at`. A day's page shows them in that order.
- **`basis`** on the summary is a hash of the entries' ids and texts when it was written. If the entries change afterwards, the summary is marked **out of date** (it is kept, not deleted).
- **`edited`** is set when the user changes the text of an `app` or `claude` entry, so it is clear the words are no longer the original ones.
- A day with no entries, no summary and no title is deleted, so the collection holds only days that happened.
- The backup includes the collection. `firestore.rules` needs no change (it allows every collection under the campaign).
- **Size.** One document a day stays small: a busy day is a few dozen entries. If a day ever passes 400 entries (L11), new `app` entries of kind `money` are merged into one "and N more ledger entries" line.

## 2. The Log view (`#log`)

A sixth view, **Log**, in the navigation after Trade. Module `log.js`.

### 2.1 The day page

- **Heading:** "Captain's log, 1105-042" and the day's title, if any (tap to edit). Below it, in small muted text: the current ship, its captain (the character in the Captain crew role, if any) and where the ship is at the end of the day.
- **Day controls:** previous day with entries, next day with entries, **Today** (the campaign date), and a day picker (year and day). Moving between pages doesn't change the campaign clock (L2).
- **Summary card** at the top, if the day has one: the text, who wrote it (Claude or you), and "Out of date" with a **Redo** button when the entries have changed since.
- **Entries**, one row each:
  - the hour (`14:00`);
  - an icon for the kind (a jump, a hull, a person, a crate, a coin, a pen for notes);
  - the text;
  - a source mark: none for the user's own notes, "auto" for app entries, "Claude" for Claude's;
  - tap to edit the text or the hour, or delete. Deleting asks for confirmation.
- **Filter chips** above the entries: All, Notes, Events, Claude. Events covers every `app` entry. The filter is not saved.

### 2.2 Writing an entry

A text box at the bottom of the page ("Captain's log, 1105-042 14:00 …") with **Add**. It adds a `note` entry with `source: 'user'`, stamped with the **current campaign hour** (L1).

- On today's page, the hour is the campaign hour.
- On an earlier or later page, the text box shows an hour box (default 12:00), because the clock isn't on that day.
- Line breaks are kept. The text is plain text, never HTML.
- The box keeps its draft while the user moves between views (in `sessionStorage`).

### 2.3 Quick log from anywhere

A **Log** button sits next to the dice button in the global controls. It opens a small dialog with the same text box, writing to today's page, so the user can note something without leaving the Ship or Map view. It also has **Open log**.

## 3. What the app records on its own

The app adds an entry when something **changes campaign state**: where the ship is, what it carries, who is aboard, its hull and systems, its money, the clock. It doesn't copy the roll log: rolls are noise, outcomes are events (L4). Where a roll decided the outcome, the entry says so briefly ("Astrogation 9, success").

Every `app` entry goes through one function, so the rule is the same everywhere:

```
chronicle(kind, text, { shipId, hex, ref, data } = {})
```

in `js/log.js`. It reads the campaign stamp, finds or creates the day's document, appends the entry and saves with the usual debounce (`put('log', doc, 400)`).

**Undo.** When an action that logged an entry is undone or reverted by the app (a ledger entry deleted, a cargo lot removed by hand right after it was bought), the matching entry is **not** deleted; the reversal is logged as its own entry if it is itself a change (L5). The user can delete entries by hand.

**Switch.** A tick box on the Log view, "Record events automatically", on by default, stored in `meta/log` as `{ auto: true }`. Off, `chronicle` does nothing; the user's notes and Claude's entries still work.

## 4. Hooks: where entries come from

Each hook is one `chronicle` call added to existing code. The text column shows the shape of the line; the user can edit it afterwards.

| Kind | Where (module) | When | Example text | `data` |
|---|---|---|---|---|
| `jump` | `ship.js`, `shipx.js` jump sequence, **Apply** | jump starts | "Jumped from Regina (0310) for Jenghe (0309), Jump-1. Astrogation 9, success." | `{ from, to, j, fuel, misjump }` |
| `arrive` | `shipx.js` emergence | ship leaves jump space | "Emerged at Jenghe (0309) after 162 hours." Misjump: "Misjumped: emerged at 0507, not Jenghe." | `{ hex, hours, misjump }` |
| `move` | `travel.js` **Travel** button; Ship view location change by hand | ship moves in system or is placed | "Travelled from the jump point to Jenghe highport, 2 days 4 hours." / "Ship placed at 0310 by hand." | `{ from, to, hours }` |
| `damage` | `damage-ui.js` record damage, critical hit, sustained hit | hull or a location takes damage | "Took 7 hull damage (hull 33/40). Critical hit: M-Drive Severity 2." | `{ hull, loc, sev }` |
| `repair` | `damage-ui.js` jury-rig, proper repair, hull repair, port repair | a repair succeeds or fails | "Jury-rigged the M-Drive (lasts 1D hours). Engineer 8." | `{ loc, kind, ok }` |
| `maint` | `shipx.js` **Pay one month**; annual maintenance; Poor Maintenance roll | maintenance paid or missed | "Monthly maintenance paid, Cr3,120." / "Maintenance missed: Poor Maintenance, power plant leak." | `{ amount, result }` |
| `pax` | the passenger list (§7): booking, disembarking, revival | passengers taken on, set down, revived or lost | "Took on 4 passengers for Jenghe: 1 High, 2 Middle, 1 Low. Fares Cr23,500." / "Revived 6 low passengers: 5 survived, Ana Dorn died." | `{ high, middle, basic, low, dest, fares, ids }` |
| `freight` | `trade.js` freight contracts; Ship view freight lots | freight loaded or delivered | "Loaded 30 t freight for Jenghe, Cr30,000 on delivery." | `{ tons, dest, pay }` |
| `cargo` | `trade.js` buy and sell dialogs | speculative goods bought or sold | "Bought 12 t Electronics at Cr18,000/t." / "Sold 12 t Electronics, profit Cr46,000." | `{ good, tons, price, profit }` |
| `money` | `addLedger` in `ship.js` (all callers, including `biz.js`) | any ledger entry not already logged by another hook | "Berthing fee, −Cr500." | `{ amount, funds }` |
| `fuel` | travel panel refuelling; **Refuel to full** | fuel taken on | "Refuelled 40 t refined fuel, Cr20,000." / "Skimmed 40 t unrefined from the gas giant." | `{ tons, refined, cost }` |
| `crew` | Ship view crew roles; character added or retired | crew joins, leaves or changes role | "Mira Tan signed on as Pilot." | `{ charId, role }` |
| `condition` | `crewx.js` condition added or expired; character wounds | a lasting effect starts, ends, or a character is hurt | "Jakob is jump-sick: DM−1 for 3 days." / "Jakob took 6 damage (END 2)." | `{ charId, dm, until }` |
| `combat` | space combat tracker ([16](16-space-combat-tracker.md)) when built; vehicle combat ([15](15-vehicles.md)) when built | a fight starts and ends | "Engaged by a Corsair at Short range. It withdrew after 4 rounds." | `{ rounds, result }` |
| `encounter` | Companion encounter and creature rolls ([02](02-crew-ship-dice.md)) | the user accepts a rolled encounter | "Encounter: customs inspection at the highport." | `{ table, result }` |
| `clock` | date controls | the clock jumps forward more than a day by hand | "Clock advanced 6 days (1105-042 → 1105-048)." | `{ from, to }` |

- **One action, one entry.** Where an action already writes a ledger line as part of something logged above (fares, fuel cost, a cargo sale), the `money` hook is skipped for that ledger line: `addLedger` takes an optional `{ logged: true }` flag (L6).
- **Which day.** An entry goes on the day of the campaign stamp **when it is recorded**. The jump entry goes on the day the jump starts and the arrival on the day it ends, so a week in jump space leaves the days between empty except for anything that happened aboard (L3).
- **The clock hook** fires only for hand changes over a day, because the jump and Travel already record their own time, and stepping the clock an hour at a time would flood the log.

## 5. Claude and the log

### 5.1 Summarise a day (in the app)

A **Summarise the day** button on the day page, shown only when Ask Claude is available ([01 Ask Claude](01-architecture.md#ask-claude)).

- The prompt is built by `summaryPrompt(day)` from:
  - the day id and the ship's name, class and captain;
  - where the ship started and ended the day (from the `jump`, `arrive` and `move` entries, else the ship's location);
  - every entry in order, as `HH:00 [source/kind] text`;
  - the ship's state at the end of the day: hull, fuel, funds, open critical hits, cargo tons, and who is aboard from the passenger list (name, class, destination);
  - the instruction: write a captain's log entry for this day, in the first person, as the captain, 1-3 short paragraphs, keep every fact and number from the entries, invent no events, Third Imperium terms.
- The reply streams into the summary card as plain text (`claudeHTML`). It is saved as the day's `summary` with `source: 'claude'` and the current `basis`.
- **Redo** replaces it. **Edit** lets the user change it, after which `source` becomes `'user'`.
- **Style** choice next to the button: Captain's log (first person, in character), Referee notes (third person, plain), Bullet points. The choice is remembered in `meta/log` as `style`.

### 5.2 Claude's entries (from the referee)

Claude also runs the campaign outside the app, as referee in a chat or in Claude Code in this folder. What it says there can be put in the log in three ways:

1. **Paste.** An **Add Claude's notes** button opens a text box. Each paragraph pasted becomes one entry with `source: 'claude'`, `kind: 'note'`, at the hour given (default: the campaign hour). Lines that start with a time (`14:00 …` or `[14:00] …`) take that hour.
2. **Import a file.** **Import** on the Log view takes a Markdown file in the export format of §6. Entries already present (same `id`) are skipped; new ones are added. This is how a log written by Claude Code in `campaign/log/` gets into the app.
3. **Direct write (artifact mode).** When the app runs as a Claude artifact, Claude can write to the `log` collection itself with the artifact database tools, following §1. It must add entries, never rewrite the user's, and set `source: 'claude'`.

Claude's entries are shown with the "Claude" mark and count towards the summary like any other entry.

### 5.3 Claude reading the log

- **Export** (§6) writes the log as Markdown, so Claude in a chat or in this folder can read it to recall what happened and summarise a day, a week or a whole trip.
- For Claude Code in this folder: the exported files go in `campaign/log/` (one file per campaign year, `campaign/log/1105.md`). When the user asks the referee to summarise a day, Claude reads that day's section, writes the summary, and can append it as a `claude` entry in the same format for the user to import (L9).

## 6. Export and import format

**Export** on the Log view saves a Markdown file of a day range (default: the whole log) with `saveFile` ([01 Downloads](01-architecture.md#downloads)). The format is meant for people and for Claude, and imports back without loss:

```markdown
# Captain's log: Beowulf (Type A Free Trader)

## 1105-042 · Arrival at Jenghe

> **Summary** (Claude, out of date): We came out of jump a day late…

- 06:00 · auto · arrive · Emerged at Jenghe (0309) after 168 hours. <!-- id:lq3k2a7f9x -->
- 09:00 · auto · pax · Took on 4 passengers for Regina: 1 High, 2 Middle, 1 Low. Fares Cr23,500. <!-- id:lq3k4b1c2d -->
- 14:00 · you · note · The broker on the highport knew our name. Not a good sign. <!-- id:lq3k9z0y8w -->
- 22:00 · Claude · note · A customs cutter shadowed us to the jump point. <!-- id:lq3kc1d2e3 -->
```

- The day heading is `## <day id>` plus ` · <title>` if there is one.
- Each entry is `- HH:00 · <you|auto|Claude> · <kind> · <text>` with its id in an HTML comment. Multi-line text is indented two spaces under its bullet.
- `data` and `ref` aren't exported (the text says what happened). An import of an `app` entry without them keeps the text only.
- **Import** reads the same format. An entry with no id comment gets a new id. An entry whose day doesn't exist creates the day. The summary line is imported only if the day has none.

## 7. The passenger list (`ship.manifest`)

Today the app doesn't keep passengers anywhere: the Trade view shows how many might travel, and the jump dialog takes a bare count for jump sickness. The passenger list keeps everyone aboard who isn't crew, from booking to arrival, so the log can say who came and went, and the jump, life support and stateroom figures follow the real numbers.

These are the **Core rules** (Core p.238-239 passage classes and passenger traffic, p.154 life support, p.158 low passage), so no option switch.

### 7.1 The record

The ship record gains one list. Missing on old ships means nobody aboard.

```
manifest: [ { id, name,
              cls: 'high' | 'middle' | 'basic' | 'low' | 'working' | 'guest',
              berth: 'stateroom' | 'shared' | 'cargo' | 'low',   // where they sleep (§7.3)
              from, dest,                // hexes; dest '' = not set
              fare, paid: true,          // Cr; paid goes into the ledger (P3)
              boarded,                   // campaign stamp
              charId: null,              // a character record, for a passenger who matters
              species: '',               // '' human; anything else is non-human for revival (DM−2)
              end: null,                 // END DM for revival; null = 0 (an average person)
              state: 'aboard' | 'frozen', // low passengers are 'frozen' until revived
              group: '',                 // a booking id, so a party of four shows as one block
              note } ]
```

- **One row per passenger**, so each can have a name, a note and their own revival roll. A party is booked together and shares a `group`.
- **Passengers leave the list** when they disembark. Their history is the log's `pax` entries (L5); the list is who is aboard now.
- **`working`** is working passage (Core p.158): no fare, a stateroom, and usually a crew job. It is a passenger so it counts for staterooms and life support; a working passenger with a `charId` can also be given a crew role.
- **`guest`** is anyone else aboard without a fare or a crew job: a patron, a rescued spacer, a prisoner (P12). Needs a stateroom.
- **Which room** a passenger sleeps in is kept on the ship's stateroom list, not here: `rooms[i].occ` holds `{ paxId }` for a passenger and `{ charId }` for a character ([01 Ship](01-architecture.md#ship-ships)). The manifest is the only place passenger details live; a room only points at a row. Removing a row empties its bed; making a passenger Low takes them out of their room. Placing someone is optional: anyone not placed still counts for the stateroom they need (§7.3).
- **Ships saved before the merge** that had passengers typed into rooms (`{ cls, name }`) or low berths (`lowOcc`) have them moved to the manifest when the ship is next shown.

### 7.2 The passenger card (Ship view)

The **Staterooms, berths and passengers** card (Ship view, after Systems) holds the list. Built: the summary line, the room table with each bed's occupant (a character, a passenger aboard, or "New … passenger"), a passenger list of name, class, room and note with remove, and the low passengers as a list under Low berths. To add when the rest is built:

- **Header line:** "Aboard: 2 High, 3 Middle, 0 Basic, 6 Low (6 frozen)". Then the space used, as "Staterooms 9 / 10 · Low berths 6 / 20 · Baggage 2.3 t".
- **Rows grouped by destination**, then by booking: name, class, fare, boarded date, note. Each row has edit and **Disembark**; each destination group has **Disembark all**.
- **Name buttons:** each name field has the name generator's button ([01 Names](01-architecture.md#names)); a new booking fills names from it, or "High passenger 1, 2 …" if the user turns that off in the booking dialog.
- **Add passenger** opens the booking dialog (§7.4) with no rolled numbers, for a passenger met in play.
- **Make a character** on a row creates a `chars` record from the name (the Crew view's quick character) and links it as `charId`, for a passenger who becomes part of the story.

### 7.3 Space, baggage and stewards (Core p.238)

| Class | Needs | Baggage (counts as cargo) | Steward |
|---|---|---|---|
| High | a stateroom of their own | 1 t | 1 level per 10 |
| Middle | a stateroom of their own | 0.1 t | 1 level per 100 |
| Basic | half a stateroom (`shared`), or 2 t of spare cargo space (`cargo`) | 10 kg | none |
| Low | a low berth | 10 kg | none |
| Working | a stateroom (`stateroom` or `shared`) | none | none |

- **Staterooms used** = staterooms with anyone placed in them + everyone not yet placed in a room: each distinct character in a crew role one stateroom (P4); High, Middle, Working and Guest one each; half of everyone `shared`, rounded up. With nobody placed this is the original count. (Built.)
- **Cargo used** (the Ship view's figure and the Trade view's free space) adds passenger baggage and 2 t for each Basic passenger in `cargo`.
- **Steward needed** = ⌈High ÷ 10⌉ + ⌈Middle ÷ 100⌉, compared with the **sum** of Steward levels among the crew (P5).
- **Over a limit** (staterooms, low berths, cargo space, steward levels), the card shows a warning and the booking dialog shows it before Book. It never refuses: the referee may allow crowding (P6).

### 7.4 Booking passengers

A **Book passengers** button on each destination row of the Trade view's freight and passengers table (Core, and the Far Trader traffic tables when they are on), and on the Ship view card. The dialog:

1. **Destination** (preset from the row) and distance in parsecs.
2. **Find passengers** (optional): one Broker, Carouse or Streetwise check (Average 8+), the character picked from the crew, then the four 2D rolls on the Passenger Traffic table (Core p.239), with the Effect, the chief steward's DM (the crew's highest Steward), DM−4 for High, DM+1 for Low, and the world DMs of both ends, using the existing `trafficDMs` and `trafficDice`. With Far Trader traffic on, the day's rolled traffic for that destination is used instead, and the step is skipped. Each roll goes in the roll log.
3. **How many** of each class to take, at most the number found (or any number if step 2 was skipped). The dialog shows the space and steward lines of §7.3 as the numbers change.
4. **Fare** per class from the passage table (`PASSAGE`, Core p.239) for the distance, or the Far Trader fare when that economy is on. Each fare can be changed (a discount, a haggle).
5. **Names**: generated, or numbered.
6. **Book** adds the rows (low passengers `state: 'frozen'`), writes **one ledger line** per booking ("Fares to Jenghe: 1 High, 2 Middle, 1 Low", the total), and one `pax` log entry for the booking (§4, with `{ logged: true }` so the ledger line isn't logged twice).

### 7.5 During the trip

- **Jump sickness:** the jump dialog's Passengers box defaults to the number aboard who aren't frozen. The user can still change it (P7). (Built.)
- **Misjump:** passengers stay aboard. Their destination is unchanged, so arriving elsewhere shows them as "not at destination".
- **Life support** (Core p.154): one figure for the whole ship, built in the stateroom card: each stateroom's cost, Cr1,000 for every person awake aboard (crew and passengers alike), Cr100 per frozen passenger, with **Set life support** to copy it to the finances (P8, SD2). Nothing is added on top of it. (Built.)
- **Damage:** a Crew critical hit's occupants are picked from crew **and** passengers when the dialog rolls a random occupant. A frozen passenger can't be the random occupant (P9).

### 7.6 Arrival and disembarking

When the ship arrives at a hex (the `arrive` hook, or the ship's location set by hand), the passenger card lists everyone whose `dest` is this hex under **Arrived**, with **Disembark all**. Nothing leaves on its own (P10).

**Disembark** removes the rows and logs one `pax` entry: "Set down 4 passengers at Jenghe: 1 High, 2 Middle, 1 Low." A passenger set down somewhere other than their destination gets "(not their destination)" and the dialog offers a **Refund** ledger line, the fare or any amount typed in.

**Low passengers** are revived first. **Revive** on a row, or **Revive all** for the group, rolls Medic (Core p.158): Routine (6+), 1D × 10 minutes, INT, with the passenger's END DM, DM+1 if the ship is TL12+, DM−2 for a non-human, and DM−1 for an emergency low berth (a tick box). The Medic is picked from the crew (the Medic role by default). On a failure the passenger dies: the row is removed and the log says "died on revival". Each roll goes in the roll log as usual.

**The low lottery** (Core p.158) is a tick box on the booking dialog for low passengers. When it is on, the captain's Cr10 a passenger goes in the ledger at booking. At revival, the dialog shows how many survived and asks whether the winner survived. If not, it adds the prize (Cr10 × low passengers, interpretation P11) to the ledger as "Low lottery: no surviving winner".

### 7.7 What a rebuild must keep

The manifest is plain data on the ship record, so it syncs and backs up with the ship. `firestore.rules` needs no change.

## 8. Effects on other features

- **Ship view:** a **Today's log** link under the ship's name, showing the number of entries today. The Passengers card (§7.2); cargo used includes passenger baggage and Basic passengers in the hold (§7.3).
- **Trade view:** a **Book passengers** button on each destination row (§7.4); free cargo space follows passenger baggage.
- **Jump dialog:** the passenger count defaults from the list (§7.5).
- **Ask Claude:** the day summary prompt lists who is aboard at the end of the day (names, classes, destinations).
- **Roll log:** unchanged. Rolls are not copied into the captain's log (L4).
- **Backup and restore:** the `log` collection and `meta/log` are included.
- **Ask Claude elsewhere:** the WBH wizard and the trade hooks don't read the log. A later change could add "what happened here before" to those prompts (open question 3).

## 9. Code

| Module | Holds |
|---|---|
| `js/log.js` | The `log` record helpers: `dayId(stamp)`, `getDay(id)`, `chronicle(…)`, `addNote(…)`, `editEntry`, `deleteEntry`, `summaryBasis(day)`, `summaryPrompt(day, style)`, `exportMarkdown(from, to)`, `importMarkdown(text)` |
| `js/log-ui.js` | The Log view (`render`, `bind`), the quick-log dialog, the paste dialog |
| `js/manifest.js` | The passenger list rules. Built: `CLASSES`, `list`, `addPassenger`, `setClass`, `removePassenger`, room placement (`place`, `unplace`, `roomOf`), `people`, `spaceUsed`, `passengerCount`. To add: `stewardNeed(ship)`, baggage, `bookPassengers(…)`, `disembark(…)`, `revive(…)`, the lottery |
| `js/shipdesign.js` | Built: the Staterooms, berths and passengers card and `lifeSupport(ship)` (the ship's one life support figure) |
| `js/manifest-ui.js` | The booking, disembark and revival dialogs, and the rows' extra buttons on the stateroom card |
| `js/app.js` | The sixth route and the global Log button |
| Existing modules | One `chronicle` call per hook in §4; `ship.js` (the card, cargo used, life support helper, jump dialog default), `trade.js` (Book passengers), `damage-ui.js` (random occupant) |

## 10. Tests to add

`test/log.html`:

- `dayId` pads the day: `{ year: 1105, day: 7 }` → `1105-007`; day 365 then +1 hour at 23:00 lands on `1106-001`.
- `chronicle` creates the day's document on first use and appends after; entries sort by hour, then `at`.
- With `meta/log.auto` off, `chronicle` adds nothing and `addNote` still works.
- A jump that starts on day 42 and lasts 168 hours puts `jump` on 1105-042 and `arrive` on 1105-049.
- Buying cargo writes one `cargo` entry and no `money` entry for the same ledger line.
- Editing an entry sets `edited`; changing entries after a summary marks it out of date; Redo clears that.
- Deleting the last entry of a day with no summary or title removes the document.
- `exportMarkdown` then `importMarkdown` on an empty log gives the same days, entries, hours, sources, kinds and texts; importing twice adds nothing the second time.
- Paste: `"[14:00] Shots fired\n\nWe ran."` gives two `claude` entries at 14:00 and at the campaign hour.
- `summaryPrompt` contains every entry's text, the end-of-day hull, fuel and funds and the passengers aboard, and no HTML.

`test/manifest.html`:

- A ship with 10 staterooms, crew of 4 (one character in two roles counts once), 2 High, 3 Middle and 3 Basic `shared` uses 4 + 2 + 3 + 2 = 11 staterooms and warns; 3 Basic in `cargo` instead uses 9 staterooms and 6 t of cargo.
- Baggage: 2 High + 3 Middle = 2.3 t of cargo used.
- Steward needed: 11 High and 5 Middle need 2 + 1 = 3 levels; a crew with Steward 2 and Steward 1 has 3.
- Booking 1 High and 2 Middle at 2 parsecs writes one ledger line of Cr34,000 (14,000 + 2 × 10,000), one `pax` log entry and no `money` entry.
- Life support: 5 passengers awake and 6 frozen give Cr5,600 of the ship's figure. (Built, in `test/ship-design.html` with crew and rooms.)
- The jump dialog default counts passengers not frozen. (Built.)
- Revival: with the roller forced to 5, an END DM 0 passenger on a TL12 ship succeeds (5 + 1 = 6); a non-human on a TL11 ship fails; a failed revival removes the row and logs the death.
- Lottery: 6 low passengers put Cr60 in the ledger at booking; no surviving winner adds Cr60 back.
- Disembarking at a hex other than `dest` marks the log entry "(not their destination)" and offers the refund.
- An old ship with no `manifest` loads with nobody aboard and the same cargo used as before.

## Interpretations

- **L1. "The current date" is the campaign date.** Entries are stamped with the campaign date and hour from `meta/travel`, because the log follows the story, not the evenings it was played on. The real date and time are still kept on every entry as `at`, so the user can see when it was written.
- **L2. Reading the log doesn't move the clock.** Paging to another day only changes what is shown. Writing on another day's page is allowed (to fill in a day after the fact) and asks for the hour.
- **L3. Entries go on the day they happen.** A long action (a jump, a repair over days) is logged where it starts and, if it has an end event, where it ends. The days between aren't filled with "in jump space" lines.
- **L4. Outcomes, not rolls.** The roll log already keeps the last 60 rolls. The captain's log keeps what changed. A roll that decided something gets a short mention in the entry text.
- **L5. The log is a history, not a mirror.** Entries aren't removed when the thing they describe is later changed or undone; the change is its own entry. Only the user deletes entries.
- **L6. One action, one entry.** A ledger line that belongs to a logged action isn't logged again as `money`.
- **L7. All three sources are equal.** A user note, an app entry and a Claude entry are the same record with a different `source`. All are editable; editing an `app` or `claude` entry marks it `edited`.
- **L8. Summaries are kept when out of date.** A summary isn't deleted when the day changes: it is marked out of date and can be redone.
- **L9. Claude doesn't write over the user.** Whichever way Claude adds to the log (paste, import, direct write), it only adds entries and the summary. It doesn't change or delete the user's entries.
- **L10. One log per campaign, not per ship.** Entries carry `shipId`, so a second ship's events go in the same day. The day page shows all of them, with the ship's name on entries of a ship other than the current one.
- **L11. A cap for runaway days.** Over 400 entries a day, `money` entries are merged. No real day should reach it; it guards against a loop.
- **L12. Big clock jumps are logged, small ones aren't.** Only a hand change of more than a day adds a `clock` entry.

Passenger list:

- **P1. One row per passenger.** A booking of six is six rows sharing a `group`, so each can have a name, a note and their own revival roll. The card groups them back together.
- **P2. The list is who is aboard now.** A passenger who disembarks or dies leaves the list; the log keeps the history.
- **P3. Fares are paid at booking.** Core p.238-239 gives the fares but not when they are paid. The app takes them at booking, which is the common Traveller reading, and offers a refund when a passenger is set down short of their destination.
- **P4. Crew take a stateroom each.** Core p.238 doesn't say how many crew share; the app counts one stateroom per crew member aboard. A crew member in two roles counts once. A crew member can be marked as sharing by giving the ship more crew than staterooms and ignoring the warning (P6).
- **P5. Steward levels add up.** "One level of Steward per 10 passengers" (Core p.238) is read as the sum of the crew's Steward levels, so two stewards with Steward 1 serve 20 High passengers. The chief steward's DM on the traffic roll is still the single highest level (Core p.239).
- **P6. Limits warn, they don't block.** Overcrowding, too little steward skill or too little cargo space for baggage are shown as warnings. The referee decides what it costs.
- **P7. Frozen passengers don't get jump sickness.** The jump dialog's passenger count leaves out low passengers, who are in suspended animation.
- **P8. One life support figure.** Core p.154 charges Cr1,000 per stateroom, Cr1,000 per person not in a low berth, and Cr100 per occupied low berth. The app works out the whole figure from the ship's staterooms and everyone aboard, crew and passengers (interpretation SD2, with High Guard's High and Luxury stateroom costs), and the user copies it to the finances with one button. There is no separate passenger helper, so nobody is counted twice. (Changed 2026-12-29 when the stateroom list and the passenger list were merged; before, the user's figure was taken to hold the per-stateroom part and a helper added passengers on top.)
- **P9. Frozen passengers can't be the random occupant** of a Crew critical hit, which hurts people moving about the ship. A hit on the low berths is the referee's call.
- **P10. Nobody leaves on their own.** Arriving at a passenger's destination lists them as arrived but doesn't remove them, because the crew may not land at once.
- **P12. Guests.** Core's classes leave out people aboard with no fare and no crew job (a patron, a rescued spacer, a prisoner). They are a sixth class, `guest`: a stateroom of their own, life support like anyone else, no fare and no steward need. (Added 2026-12-29.)
- **P11. The lottery prize** is the captain's Cr10 per low passenger (Core p.158 says the captain contributes it and collects the prize if the winner died). Passengers' own stakes aren't tracked.

## Open questions

1. **Summaries over more than a day.** Should the app also summarise a week, a jump-to-jump trip or a whole session? The prompt would be the same with more days; the record would need a `log` document per range. Left out for now; Claude in a chat can do it from an export.
2. **A passenger manifest.** Settled: the passenger list in §7.
3. **History in other prompts.** Should the wizard's and the trade view's Ask Claude prompts include earlier log entries for the same hex ("the crew was here on 1105-012")?
4. **Automatic export to `campaign/log/`.** The app runs in a browser and can't write to this folder. The user exports by hand. A small tool in `tools/` could pull the log from Firestore into `campaign/log/` for Claude Code.
