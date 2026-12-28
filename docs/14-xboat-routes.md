# 14. Xboat routes (built: index)

**Status: built 2026-12-29.** The specification that was here has been moved into the other documents, as it asked. This page only says where each part went.

It adds the Imperial express boat (Xboat) network to the sector map: routes as records, generated from the sector's systems (added when built; the spec had no generator), imported from TravellerMap or drawn by hand, shown on the map, used by the starport rules, and used by a tool that says how old the news is. Code: `js/xboat.js`, `js/xboat-gen.js` and `js/xboat-ui.js`.

| Part | Now in |
|---|---|
| Background, §1 route records, §2 import, §3 map and panel, §5 news delay, §6 effects | [03 Xboat and other routes](03-sector-map-trade.md#xboat-and-other-routes) |
| §4 the `xboat` flag | [03 The Xboat flag](03-sector-map-trade.md#the-xboat-flag), used by [03 1.1 Port size](03-sector-map-trade.md#11-port-size) |
| The `routes` record, `meta/routesView`, the `xboat` field | [01 Route](01-architecture.md#route-routes), [01 Storage](01-architecture.md#storage-and-sync), [01 Starports rule fields](01-architecture.md#starports-rule-fields) |
| Generating a network (not in the spec) | [03 Generating a network](03-sector-map-trade.md#generating-a-network) |
| Interpretations (now X1-X8) | [03 Interpretations: Xboat routes](03-sector-map-trade.md#xboat-routes) |
| Tests | [08 Test pages](08-testing.md#test-pages) (`test/xboat.html`, `test/xboat-ui.html`) |

## Open questions

- **Message costs.** Mongoose 2e gives no price for sending an Xboat message. Add one only if the campaign needs it.
- **Non-Imperial networks** were settled when built: untyped routes with a non-Imperial allegiance are stored as `other` (X5).
