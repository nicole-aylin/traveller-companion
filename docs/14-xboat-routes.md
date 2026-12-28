# 14. Xboat routes and the communication network (specification)

**Status: specification, not yet built.** Nothing in this document is in `app/js/` yet. When it is built:

- move its sections into [03-sector-map-trade.md](03-sector-map-trade.md) (map, import and panel) and [12-starports.md](12-starports.md) (the `xboat` flag);
- add the `routes` record to [01-architecture.md](01-architecture.md#records);
- move its interpretations into 03's Interpretations, marked "interpretation";
- delete it here.

This adds the Imperial express boat (Xboat) network to the sector map: routes as records, imported from TravellerMap or drawn by hand, shown on the map, used by the starport rules, and used by a tool that says how old the news is.

It closes open question 1 of [12-starports.md](12-starports.md#open-questions), where the Xboat flag had to be ticked by hand.

## Conventions

- **Page references** are printed pages: "HG p.158" is High Guard, "Core p.260" the Core Rulebook, "WBH p.186" the World Builder's Handbook.
- **Interpretation** marks a choice no book makes. Each is listed under [Interpretations](#interpretations), and its roll-log or tooltip text must say "interpretation".
- **House** marks a value invented for this spec.

## Background from the books

- Xboats are 100-ton, jump-4 couriers with no manoeuvre drive. Tenders recover, refuel and relaunch them in each system on the route (HG p.158, p.204).
- The Scout Service runs "designated routes" that reach "nearly every important system" (HG p.158). Way stations are base code **W** (Core p.260).
- The longest delay apart from the jump itself is the in-system transfer between the 100-diameter limit and the hub (HG p.66).
- Mail that isn't urgent enough for the Xboats goes by ordinary ship as freight (Core p.241).
- An Xboat way station adds +1 to a world's Importance (WBH p.186).

## 1. Route records (`routes`)

A new collection, one record per link:

```
{ id, a: '1910', b: '2109',            // hex numbers in the current sector
  aOff: [0, 0], bOff: [0, 0],          // sector offsets for links that leave the sector (TravellerMap convention)
  type: 'xboat' | 'trade' | 'other',
  allegiance: '',                      // optional, from the import
  source: 'import' | 'manual', note }
```

- A link is undirected. The pair (a, b) is stored with the lower hex first, and a duplicate import replaces the old record.
- **Length** = hex distance ([03](03-sector-map-trade.md#the-sector-grid)) for links inside the sector. For links with an offset, add the offset × (32 columns, 40 rows) before measuring.
- An Xboat link longer than 4 parsecs is allowed, but the panel flags it "longer than an Xboat can jump" (HG p.158).

## 2. Import

The Sector import dialog ([03](03-sector-map-trade.md#sector-import)) gets a second tab, **Routes**. The user pastes text, sees a preview count, then imports. Three formats are tried in order:

1. **TravellerMap sector metadata XML** (the `Routes` element of the file TravellerMap serves for a sector's metadata). Each `<Route Start="HHHH" End="HHHH" …/>` becomes a link. `StartOffsetX`, `StartOffsetY`, `EndOffsetX` and `EndOffsetY` fill `aOff` and `bOff`. `Type="Trade"` or similar becomes `trade`; **a route with no Type becomes `xboat`** (interpretation: TravellerMap draws untyped routes as the standard communication routes; check this against a real sector file before building). `Allegiance` is kept.
2. **MSEC `route` lines:** `route [x y] HHHH [x y] HHHH [type]`. An optional pair of signed integers before a hex is that end's sector offset.
3. **Plain pairs:** any line with two 4-digit hexes, optionally followed by a word for the type (`xboat`, `trade`, `other`; default `xboat`).

Lines that match nothing are listed in the preview as skipped. "Replace" deletes every imported route before adding the new ones; manual routes are always kept.

The app doesn't fetch anything from TravellerMap itself; the user pastes the text, as for sector data.

## 3. On the map

- **Drawing:** each link is a line between the two hex centres, drawn under the world discs and above the hex fill. Xboat links use one fixed colour and a solid line; trade links a dashed line; other links a dotted one. A legend toggle shows or hides each type.
- **Links leaving the sector** are drawn from the inside hex towards the edge, ending in a small arrow with the far hex and its sector offset in the tooltip.
- **Jump shading** ([03](03-sector-map-trade.md#the-sector-grid)) is unchanged; routes draw above it.
- **System panel:** a new line, "Xboat route: links to 2109 (2 pc), 1707 (3 pc)", with the base list showing **W** as "Xboat way station".

### Hand editing

- **Add a link:** with a hex selected, the panel offers "Add route to…", then the next hex clicked is the other end, then a type picker.
- **Delete:** each listed link has a remove button.
- Hand-made links are `source: 'manual'`.

## 4. The `xboat` flag

[12-starports.md](12-starports.md) §1.1 uses an Xboat-route tick box (`xboat`) on the system edit form. It becomes a three-way choice:

| Value | Meaning |
|---|---|
| `auto` (default) | On a route if any `xboat` link ends at this hex |
| `yes` | Always on a route |
| `no` | Never on a route |

Saved systems with `xboat: true` load as `yes`, and `false` or missing as `auto`.

## 5. News and message delay

A **"How old is the news?"** tool on the system panel. The user picks a source hex (default: the current hex) and a destination hex (default: the ship's location). The tool shows the delay and the path.

1. **On the network:** build a graph whose nodes are hexes with an `xboat` link, and whose edges are those links. Find the path with the fewest hops (breadth-first; ties go to the shorter total parsecs).
2. **Hop time:** each hop takes **8 days** (house: about 7 days in jump plus about a day for the in-system transfer and the tender's turnaround, HG p.66). Shown as a range, 7 to 9 days per hop.
3. **Off the network:** if the source or destination isn't on a route, the message first travels by ordinary ship to the nearest route hex, at **one jump-1 leg per 10 days** (house: a week in jump plus waiting for a ship), counting the hex distance to the nearest route hex. The same applies at the far end.
4. **No connection** (different network components, or no routes at all): show "No Xboat connection: news travels only by ship" and give the ordinary-ship estimate (10 days per parsec of hex distance).
5. **Output:** "News from Regina (1910) is about 40 days old: 5 Xboat hops, 2109 → … → 0304." The path is highlighted on the map until the panel closes.

Nothing is rolled; it's a reference figure for the referee. With the campaign calendar ([10](05-travel.md#02-shared-the-campaign-hour)) the tool also shows the date the news left the source.

## 6. Effects on other features

- **Starports** ([12](12-starports.md)): port size uses the derived flag (§4) instead of the hand tick.
- **Trade economics** ([11](11-trade-economics.md)): routes of type `trade` can be shown alongside the computed Far Trader routes for comparison. They don't change the computed route classes.
- **World generation** (WBH p.186): Importance already counts the **W** base; this spec doesn't add a base where a route exists or remove one where it doesn't.
- **Sketch systems and seeded maps:** unaffected; routes are not part of any seed.

## Stored data

| Field | Where | Type |
|---|---|---|
| `routes[]` | new collection | see §1 |
| `xboat` | system | `'auto'`, `'yes'`, `'no'` (was a boolean) |
| `meta/routesView` | meta | `{ xboat: true, trade: true, other: true }` legend toggles |

## Tests to add

1. Import of a sample TravellerMap metadata block with three routes, one with offsets, gives three links with the right `aOff`/`bOff` and types.
2. MSEC `route 1910 2109` and `route -1 0 3205 0101` lines parse, the second with `aOff = [-1, 0]`.
3. A duplicate link (b, a) replaces (a, b) rather than adding a second record.
4. `xboat: auto` is true exactly for hexes at the end of an `xboat` link; `yes` and `no` override it; an old boolean `true` loads as `yes`.
5. News delay on a straight chain of 5 links is 40 days; with the destination 2 parsecs off the chain it is 40 + 20 days.
6. A 5-parsec Xboat link is flagged as too long.

## Interpretations

All of these are accepted for now as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28).

1. An untyped TravellerMap route is an Xboat route (§2). To check against a real metadata file.
2. Hop time 8 days, shown as 7-9 (house, §5).
3. Ordinary-ship message speed of 10 days per parsec (house, §5).
4. Fewest hops, not fewest parsecs, chooses the path, because each hop costs about the same time whatever its length (§5).

## Open questions

1. **Message costs.** Mongoose 2e gives no price for sending an Xboat message. Add one only if the campaign needs it.
2. **Imperial-only network.** Routes are imported as given. Non-Imperial communication networks (if a sector file includes them) are stored as `other`.
