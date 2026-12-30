# 27. Layout B: play sheets, edit on tap

**Status: in progress (2026-12-30), on branch `layout-b`.** Crew, Ship, Map, Trade and Oracle are rebuilt. The other pages use the shared B styles but keep their old layouts until each one is rebuilt.

The design boards are in the canvas artifact "Option B · every page" and "Option B · the remaining screens". The "Where every field goes" tables there list where each field moved to.

## The idea

Each page shows values, not inputs. Tapping a tile, a pencil, a row or a link opens a **drawer** that holds the inputs that used to sit on the page.
- On desktop the drawer slides in from the right, 420 px wide (640 px for wide content), below the top bar. The sheet stays visible behind it.
- On a phone the drawer fills the screen.
- Done or Escape closes it.

A **switcher row** at the top of Crew and Ship swaps the person or the ship:
- On a phone: the name with ▾ opens the Switch menu, then `+ New`, then `Tools ▾`.
- On desktop: a row of name chips with `+ New`, the view segments, then `Tools ▾`.

Menus are bottom sheets on a phone and drop-downs under the top bar on desktop.

## Shared code

`js/sheet-ui.js` builds the parts. Every new class starts with `b-`, so it can't clash with the old CSS.

| Helper | Gives |
|---|---|
| `blk(label, body, {right})` | A white block with an 11 px uppercase label and an optional right-hand control |
| `pen(key, label, word)` | The edit pencil (phone) or red word (desktop) that opens drawer `key` |
| `tile(label, value, {attrs, extra})` | A label over a value, with an optional `bar(pct, colour)` meter |
| `row`, `link`, `seg` | List rows, link boxes and the segmented control |
| `switcher(name, …)`, `backRow(…)` | The phone switcher row, and the back row used on sub-views |
| `drawer(title, body, {wide})`, `menu(title, rows, hint)` | The drawer and the menu |
| `drawerClick(e, state, rerender)` | Opens `[data-drawer]` and closes `[data-drawer-close]`, using `state.drawer` |
| `onHold(root, sel, fn)` | Press and hold (500 ms) |

Each view keeps `ui = { drawer }`, and `render` adds the open drawer or menu to the end of the view.

**The drawers reuse the old cards unchanged.** Every input keeps its id and `data-k` path, so the existing `input`, `change` and `click` handlers needed no changes.

Phone and desktop read views are both rendered, and CSS shows one of them (`.b-ph` and `.b-dk`, breakpoint 861 px). The read views hold no ids; the inputs live only in the drawer. The map is the exception: it picks one layout at render time and re-renders when the breakpoint changes, because its world panel holds inputs.

## Crew

- **Phone:** sub-line and UPP; seven characteristic tiles (tap to roll, press and hold for damage); a Skills block (skills above 0 as chips, `+n at 0`, Untrained…); Weapons with Attack or Reload; Armour, Credits and Conditions tiles; rows for Equipment, contacts and the records.
- **Desktop:** the name and UPP as the heading; three columns:
  1. Characteristics, Conditions, Armour, Finances;
  2. Skills, Weapons, Equipment;
  3. contacts, then rows for Training, Wanted, Food and water, Notes.
- **Drawers:** identity, chars, conditions, skills, weapons, armour, finances, gear, contacts, records (phone), xp, wanted, food, notes.
- **Tools menu:** edit identity, characteristics and Luck, the crew views, wizard, skills package, random victim, hazards, delete.

## Ship

- **Phone:** sub-line; Hull, Fuel, Stores and Funds tiles; the action grid (with Wind in the block header); weapons with Fire (range in the header); the cargo block; link boxes (Stations, Stores and locker, Damage, Money, Build, Papers, Vehicles, Morale, Notes).
- **Desktop:** a five-tile strip, then three columns:
  1. actions, crew stations;
  2. weapons, damage, cargo;
  3. money with Pay one month, stores and locker, links.
- A jump in progress and certificate warnings show as a banner.
- **Drawers:** details, status, stores, damage, weapons, crew, build, cargo, money, papers, notes.
- **Tools menu:** those drawers, the four ship views, Nights ashore, Delete ship.

## Map

- The map fills the page. Floating controls sit over it: the Sector map / Create system switch, the subsector picker, zoom, a SHIP button that jumps to the ship's hex, Legend, and Tools ▾ (import, fill, Xboat routes, names).
- **Desktop:** the world card sits on the right, 400 px wide: name, hex and an Edit link; UWP and codes; System map, Trade here and Ship here; the Overview, Starport, Trade and System tabs.
- **Phone:** a short floating card at the bottom with System, Details (the full card in a drawer), Trade here and Ship here.
- The Overview tab shows the UWP as a label and value list, the world tags as chips (any chip opens the World tags drawer to roll, reroll or choose), then rows for What the UWP means here, Hazards and animal encounter, and Notes. Each row opens its own drawer.
- The Edit drawer holds the name, the system form and Delete.
- A drawer opened from inside another one (for example Notes from the phone's Details drawer) returns to it when closed (`state.back` in `drawerClick`).
- The app's own sub-tab bar is hidden on the map, because the map draws its own switch.

## Trade

- **Phone:** the Trade | Shopping switch; a switcher row (the world ▾ opens the Trading at menu, then Options); the world line; Range, Negotiator, Free hold and Funds tiles (each opens a menu); a Buy | Freight, passengers | Sell switch that shows one section at a time. Goods are rows with base price, tons, buy price, profit, the best buyer, › for destinations, and Buy (red when the best sale makes a profit).
- **Desktop:** the switch and world line on one row with Options; Ship, Trading at, Compare within, Negotiator, Free hold and Ship funds tiles; the goods table on the left (Where and Buy on each row); freight and passengers, then selling cargo, on the right.
- **Options drawer:** the ship, world, range and negotiator selects, the local broker, the supplier's Broker, black market goods, the Suns of Gold referee switches, Friction, the remote factor, port costs and the price note. "Legal here" tags are dropped from the goods; only bans and restrictions show.

## Oracle

- The heading with the Chaos block (− value +) on the right.
- **Ask the Fate Chart:** the question, the odds as chips, Ask (d100) with the yes range, and logging (a Log ✓ chip on a phone, a checkbox on desktop); the answer shows as a block (YES or NO, the question, odds and Chaos, the roll).
- **Scenes and events:** the expected scene, Check the scene, Random event.
- **Who is it?:** Colourful Locals, NPC Reaction, and the reaction DMs as toggle chips.
- **Recent answers:** a list with Clear on desktop; on a phone a row that opens the list in a drawer. On desktop the page has two columns; the long rule notes show on desktop only.

## Shopping

The Shopping tab of Trade (`shop-ui.js`), from the B-Pages1-Phone board.

- **Head:** a switcher (the world ▾ opens the Shopping at menu; Filters opens the filters drawer) on a phone, the world name with Change world ▾ and Filters on desktop; then the world line (TL, Law, Starport, world DMs, CSC p.4–6).
- **Search** field, then chips: Up to TL*n* (the TL filter), the kind (All kinds ▾ opens a menu) and Legal here. A chapter filter, when set, shows as a chip that opens the drawer.
- **Results block:** "*n* found" with Buyer ▾ (a menu of the Travellers; the Buy dialog gives the item to that Traveller by default). Rows on a phone (name, "TL · group · cost", Find… and Buy), a table on desktop (adds Kg and Source). Show more and Not in the list… under it.
- **Legal here** hides items banned at the world's Law Level, using the same estimate as the "banned here" tag (Core p.256, from the item's name).
- **Filters drawer:** world, kind, chapter, the TL and Legal here checkboxes, the world's DMs and the CSC notes.

## Captain's log

`log-ui.js`, from the B-Pages2-Phone and B-Log-Desktop boards. The tabs are a segmented control (Captain's log, Calendar, Missions).

- **Day row:** ‹ Earlier, the day (it opens the Go to a day drawer: year and day, Today, and a list of days in the log), Later ›. On desktop the filter chips and ⋯ sit on the same row.
- **Title row:** the day's title (or "Add a title for the day") with a pen that opens the title drawer; the ship line; ⋯ opens Log settings and files (auto-recording, Export as Markdown, Import, Clear the log).
- **Entries** in one block: hour, icon, text with its source (note, auto, Claude), and a pen that opens the old edit dialog. The summary block shows above them when there is one, or when Ask Claude is available.
- **Write box:** the textarea, Add and Add Claude's notes….
- **Desktop:** when the mission tracker is on, the Missions tab's content sits in a second column beside the log, as on the board. The Missions tab still exists for phones.

## Missions

`missions-ui.js`. Its drawers and menus use `data-ms` attributes (not `data-drawer`), because on desktop it shares the Log page with the log's own drawers.

- **Head:** Adventure label, the adventure name with a pen (the Adventure drawer: name, notes on the Chaos Factor, New adventure…) and the Chaos block (− 5 +).
- **Threads:** "Threads · *n* open" with New thread…; each thread a block with title, a sub line (kind, job size, patron, pay, deadline, or "no clock"), ⋯ (the thread menu: −1, Resize…, Pay received…, Achieved, Failed or Reopen, Edit…, Remove), the clock as a segment bar with "*n* of *m*" and the finishing band, then +1, +2, Finishing roll… and Pay…. A thread with no clock shows Add a clock, Achieved and Failed.
- **Characters** block with + Add; each row opens a menu (Edit…, Remove).
- **Closed threads** row (a drawer with them) and New adventure….

## Calendar

`calendar-ui.js`, from the B-Calendar-Phone and B-Calendar-Desktop boards. Like Missions, its menu and drawer use `data-cal` attributes, because they sit on the Log page.

- **Weeks row:** ‹ (Earlier), the page (Weeks 1–4 · 1105 ▾), › (Later) and Today. The page button opens the Go to weeks menu: the year (‹ input ›), the 13 four-week pages with how many notes each holds, Today, and 001 Holiday.
- **Grid:** Holiday (day 001) is a strip of its own above the first page. Four weeks of seven days, with week labels. Phones show a coloured mark per note kind; desktop shows the first three notes' titles. ● marks a day with captain's log entries, a red outline marks today and the selected day is filled. Thread deadlines from Missions show as deadlines. Desktop adds a legend.
- **Selected day:** the day's week and weekday, the date, Add a note…, then its notes (a done box, a bar in the kind's colour, title, kind and hour, a pen that opens the note drawer), thread deadlines, and a link to that day's captain's log. The selected day starts as today.
- **Coming up:** the next four weeks, overdue items first, thread deadlines included; each row goes to its day.
- **Note drawer** (Add a note… or a note's pen): title, kind as chips, year, day, hour, every year, notes, Save; editing adds Delete this note….
- **Desktop:** the grid on the left, the selected day and Coming up on the right.

## Create system

`wizard.js`, from the B-Create boards. The wizard's own drawers and menus use the shared `ui` pattern.

- **Head:** a switcher on the draft (▾ opens drafts, built systems, Start another, Close and Discard), and an Options button. Under it the preset and a Name link.
- **Step block:** the step's number and title, a Steps ▾ menu (later steps are disabled until reached), and a bar of progress. Then the step's intro, a warning if an earlier step changed, its results (results tables keep their inline inputs), its log and the Claude box.
- **Buttons:** ‹ Back, Re-roll and Next ›, then Roll all and the step links.
- **Drawers:** Start (hex and preferences), Name (the system and mainworld names), Options (wide: the preset, every step's options, Keep and the interpretations).
- **Desktop:** three columns. Left: the draft and the step rail. Middle: the step, with Back, Roll and Next in its head. Right: System so far (primary, other stars, habitable zone, counts, mainworld, UWP), other drafts, built systems and Start another.

## Initiative

`initiative-ui.js`, from the B-Initiative boards. It sits on the Crew page, so its drawers use `data-in` attributes.

- **Turn block:** red top, the round and whose turn it is, an ambush chip, Done next, Delay and End (or Start).
- **Order:** one row per combatant: side bar, name, the check (2D a + b + DM = total, Effect), its state (acting, reacted, delayed, out). Tapping a row opens its drawer: tiles, the skill used, DM and initiative, and Roll, +1 reaction, Undo reaction, Act now, Out / Back in, Edit and Delete (Delete asks first).
- **Setup drawer:** ambush, and the Tactics check that adds to one side's initiative.
- **Desktop:** the turn block with a table (dice as text, Roll, Act now, +1 reaction, Edit). On the right: Add, Roll for all with the ambush row, and the sides with Clear.

## Creatures

`creatures.js`, from the B-Creatures boards. It sits on the Crew page, so its drawers use `data-cr` attributes (and no menus, because Crew treats any click in a menu as its own).

- **Phone:** the switcher (the creature ▾ opens the list drawer with New, Add from bestiary and Duplicate; + New), then a line with the creature's diet, behaviour, Hits, speed, armour and attacks, and Sheet to edit it. With no encounter running, the creature sheet and Encounter this creature….
- **Desktop:** creature chips (more than eight: the creature ▾ button with + New and Add from bestiary), then two columns: the creature sheet (Hits, Speed, Diet, Behaviour, Skills, Attacks, Traits, Habitat, where it is placed, Edit, Encounter this creature…, Duplicate) and the encounter.
- **Edit drawer** (wide): every field of the old editor, and Delete this creature….
- **Encounter:** drawn on the page. The head (creature × count, Save as a new creature, End encounter), a Hits tile per animal (type to change it), then Distance (Core p.83), Reaction (Core p.90) and Fight blocks (three columns on desktop), each showing its last result, and What happened. Before it starts: how many, Hits if the referee sets them, Start encounter.
- **The map's encounter dialog** uses the same renderer and handlers (`encHTML`, `encClick`, `encChange`), so the page and the dialog behave the same.

## Space combat

`combat-ui.js`, from the B-Space-combat boards. It sits on the Ship page, so its drawers use `data-cb="drw"` and `data-cb="drwclose"`.

- **Head:** red top, the combat's name, round and elapsed time (the pen opens the name drawer: name, advance the campaign clock), the step's name, the steps (Manoeuvre, Attack, Actions; Setup while setting up), All combats, End combat… and Next step ›.
- **Ships:** phones show a row per ship (side bar, name, side, Init, Thrust, Armour, criticals and fixes, Hull); tapping one opens its drawer (side, status, initiative, crew skill, Tactics Effect and Surprised in setup, Roll initiative, Damage…, Remove). Desktop shows the ships table in the head (Ship, Side, Init, Hull, Thrust, Power, Armour, Status, Damage…, Edit). In setup, + Add opens the setup drawer (add a saved ship or an NPC ship, roll initiative for all, roll detection, everyone has a fix).
- **Range and detection:** a summary row (phone) or block (desktop); Change opens the ranges drawer with the range bands, detection buttons, dogfight and boarding.
- **The step:** the Manoeuvre, Attack or Actions block, as before.
- **Phone rows:** Salvoes in flight, Boarding · Timers and Combat log each open a drawer.
- **Desktop:** three columns: the step; ranges, salvoes and boarding and timers; the combat log with Export.
- **The combat list:** Start a combat with the current ship, and each combat with Open, Export log and delete.
- The step is drawn twice (phone and desktop copies), so a button reads its target or action picker from its own copy.

## Vehicles

`vehicles-ui.js`, from the B-Vehicles boards. It sits on the Ship page, so its drawers use `data-va="drw"` and `data-va="drwclose"`.

- **Head:** phones show the switcher (the vehicle ▾ opens the list drawer with New vehicle; + New); desktop shows a chip per vehicle and + New vehicle. Under it the name, a line with model, TL, skill, Agility, crew, passengers, cargo and where it is, and Edit vehicle.
- **Tiles:** Hull (with a bar), Speed (cruise), Range (what is left, cruise and full-speed range), Driver and, on desktop, Where. Each opens the drawer that changes it. Wrecked, the effects of its damage, and the aircraft check show under the tiles.
- **Rolls:** Trip, Refuel, Collision and Detect; Control check, Dogfight, Evasive action, Weave, Ram, Stunt and Mishap. Phones put them in one grid with Attack it. Desktop shows our band and the target's band; Bands opens the drawer with the bands, evasive Effect, dogfight DM, enemies and weave score.
- **Weapons:** one row each (mount, damage, range, traits, ammo, gunner, state) with Reload and Fire; Edit opens the weapons drawer (every field, Remove, Add weapon).
- **Damage and repair:** the critical hits table with Jury-rig, Repair, Replaced and the ✕ correction, then Attack this vehicle, Repair hull and Workshop day done. Edit opens the hull, armour and fuel drawer.
- **Maintenance, equipment, quirks and notes:** blocks on desktop, rows on phones. Drawers: Where, driver and payer; Maintenance (payer, Pay maintenance, Workshop day done); Equipment, sensors, quirks, notes.
- **Edit vehicle drawer** (wide): name, model, TL, skill, Agility, speed, cruise, ranges, crew, passengers, cargo, shipping, cost, spaces, home Size and Atmosphere for aircraft, the traits, and Delete this vehicle….
- **Desktop:** three columns: status and driving; weapons and damage; maintenance, equipment and quirks.

## Crew & morale

`crewpay-ui.js`, from the B-Morale boards. Its drawers use `data-cp="drw"` and `data-cp="drwclose"`.

- **Morale:** the MOR value, its DM, the last division of the spoils and its state, Check for (the reason), and MOR check (2D + DM, 8+), with the last result under it. Mutiny, discontent and months without a division show here. Set (or Set or reroll on phones) opens a drawer: set the value, roll or reroll 1D+6, the history and when to check. Before morale is set: Roll starting morale.
- **What changed it this month:** a chip per gain and loss.
- **Hired crew:** phones show a row per crewman (position, quality, pay, shares) and Hire…; desktop shows a table with Leaves… and Edit, Division of the spoils… and Hire a crewman…. The crewman's drawer holds pay, shares, the key and other skill checks, Stays after all and Leaves the crew….
- **Pay:** monthly pay against the ship's crew salaries, and Use as crew salaries.
- **Pay rates:** a block on desktop with the table picker; a drawer on phones.
- **Desktop:** three columns: morale and its changes; hired crew; pay rates.

## Task check, Dice and Settings

These three open from anywhere, so they are panels made by `modal(title, body, { cls, kicker })` in `ui.js`. With `cls` the header gets a kicker over the title and a worded Close button; modals without it are unchanged.

- **Task check** (`openRoll`, `cls: 'b-rollw'`): a right-hand panel on desktop (400 px, the page stays visible) and a bottom sheet on phones. The kicker names the character. Tiles for Skill and Speciality, then Characteristic, Difficulty and Other DM (each tile holds its picker), Boon / None / Bane as a segmented control, the conditions that apply, Spend Luck and SOC to use where those options are on, Total DM in large type with its breakdown under it, Roll 2D, the result (green or red edge), and Roll damage for weapon attacks.
- **Dice** (`cls: 'b-dicew'`): a floating panel under the Dice button on desktop and a sheet on phones. The eight quick rolls, an expression box with Roll and Task check…, the last result (dice and total), Oracle and names, and Recent rolls (the last 60 in this browser) with Clear.
- **Campaign settings** (`cls: 'b-setw'`): desktop shows two columns: the sections (Companion rules, Starports, Trade rules, Book data, Saved data, Campaign clock) with the clock and its +1 h, +6 h, +1 day and +1 week under them, and the chosen section (Companion rules first). Phones show the clock block (Set opens the Campaign clock section) and the sections as rows; a section opens on its own with ‹ Settings. On/off options are switches, two columns on desktop.

## Still to rebuild

Every page and dialog in the boards now has its B layout. The top bar and the bottom nav are done.

## Testing

`?local` on localhost (`python app/tools/serve.py`, then `http://127.0.0.1:8766/app/index.html?local`) runs on browser storage without signing in. It is ignored on any other host.
