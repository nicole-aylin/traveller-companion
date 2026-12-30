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

## Still to rebuild

These pages have the shared look (blocks, segmented tabs, 40 px buttons) but not their B layouts yet: Shopping, Log, Calendar, Missions, Create, Initiative, Creatures, Space combat, Vehicles, Crew & morale, the task check dialog, Dice and Settings. The top bar and the bottom nav are done.

## Testing

`?local` on localhost (`python app/tools/serve.py`, then `http://127.0.0.1:8766/app/index.html?local`) runs on browser storage without signing in. It is ignored on any other host.
