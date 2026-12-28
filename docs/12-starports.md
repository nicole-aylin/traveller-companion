# 12. Starports (built: index)

**Status: built 2026-12-29.** The specification that was here has been moved into the other documents, as it asked. This page only says where each part went.

It adds five pieces of ***GURPS Traveller: Starports*** (index code `gports`), with the World Trade Number of *Far Trader*: port size and trade volume, highport and downport traffic, ship certification, arrest and detention, and relations with the Imperium. They are GURPS books: the app takes their structure and numbers, and every roll stays Mongoose. Code: `js/ports.js` and `js/econ.js`.

| Part | Now in |
|---|---|
| Options (`meta/trade`) and stored fields | [01 Starports rule options](01-architecture.md#starports-rule-options) |
| §1 Port size and trade volume | [03 Starports rules: system panel](03-sector-map-trade.md#starports-rules-system-panel) |
| §2 Port traffic and ships served | [03](03-sector-map-trade.md#2-port-traffic-highport-downport-and-ships-served) |
| §3 Ship certification | [02 Starports rules: ship and crew](02-crew-ship-dice.md#starports-rules-ship-and-crew) |
| §4 Arrest and detention | [02](02-crew-ship-dice.md#4-arrest-and-detention) |
| §5 Relations with the Imperium | [03](03-sector-map-trade.md#5-relations-with-the-imperium) |
| Interpretations (now S1-S15) | [03 Interpretations: Starports rules](03-sector-map-trade.md#starports-rules) |
| Tests | [08 Test pages](08-testing.md#test-pages) (`test/ports.html`) |

## Not built yet

- Main, Feeder and Minor route minimums now come from the computed routes when the `routes` option is on (built with spec 11, 2026-12-29).
- The derived Xboat flag replaced the tick box when routes were built (2026-12-29, [03 The Xboat flag](03-sector-map-trade.md#the-xboat-flag)).
- **Critical hits** in the Spot inspection now read the structured critical hits (built with spec 13, 2026-12-29: [02 Damage, repair and maintenance](02-crew-ship-dice.md#effects-on-other-features), D19).

## Open questions

1. **Xboat routes.** Settled: routes are imported or drawn as records, and the `xboat` flag is derived from them (built 2026-12-29: [03 The Xboat flag](03-sector-map-trade.md#the-xboat-flag)).
2. **Left out on purpose:** SPA organisation and departments (p.17-39), employee ranks and pay (p.48-49), character templates and GURPS skills (p.49-56), starport construction and costs (p.63-88), the starport campaign and adventure seeds (p.88-94), and the equipment and ship designs in the appendices (p.95-109). They are setting material or GURPS-only design rules. The exchange rate table (p.62) repeats Far Trader's, which the trade economics (§8 in [03](03-sector-map-trade.md#trade-economics-far-trader-and-suns-of-gold)) already covers.
