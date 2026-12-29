# 11. Trade economics (built: index)

**Status: built 2026-12-29.** The specification that was here has been moved into the other documents, as it asked. This page only says where each part went.

It adds ***GURPS Traveller: Far Trader*** (index code `gfar`) and ***Stars Without Number: Suns of Gold*** (`swnsog`) on top of the Core trade rules. Neither uses the Mongoose engine: the app takes their structure and numbers, and every roll stays Mongoose.

| Part | Now in |
|---|---|
| §1-§11 (economy, routes, traffic, Friction and trouble, trade table, speculative lots, business, currency, tags, loans, port operations) | [03 Trade economics](03-sector-map-trade.md#trade-economics-far-trader-and-suns-of-gold) |
| §12.1-§12.5 options, presets, data, seeding, time and modules | [01 Trade economics rule options](01-architecture.md#trade-economics-rule-options) |
| §12.7 testing invariants | [08](08-testing.md#trade-economics-invariants) (`test/econ.html`) |
| Interpretations (now E1-E42) | [03 Interpretations: Trade economics](03-sector-map-trade.md#trade-economics) |

## Changed when built

- **E11:** Far Trader's freight rate table is used as ratios to its tramp row, so a booking under a week pays exactly the Core rate. The spec had normalised to the Cr450 cell, which made every Core rate too high.
- **E13:** locating speculative lots uses DM −⌊WTN⌋, not −2 × WTN, which on 2D would almost never succeed. Effect −6 or worse is a swindle.
- **E22:** the exchange-rate scaling is the TL's base per-capita income ÷ the world's own, so a rich world's money is worth more, as the spec intended.
- **E9:** the Main-route free-trader share is set at 2% (house).
- **E30-E33** are new: Imperial worlds keep Imperial credits under local currency; a bad name for cancelled schedules; a week a jump for bank transfers; special handling on weekly freight.

- **Traffic fixes (added 2026-12-29):** frontier finds are kept and can be taken or booked, frontier links of BTN 6.5 or less show no scheduled traffic, booked-ahead freight loads on its date, the passenger booking is the same on Ship and Trade with a cap on what's on offer, an alert when a world is too small to sell anything, and legality tags on goods (E37-E42).
- **Route steps (added 2026-12-29):** jump-3 hops, merge suggestions and automatic promotion from FT p.18-19 (E10 changed; E34-E36 new), checked against District 268.

## Not built yet

- Jump-3 along Xboat routes, and the traffic tie-break between equal paths.
- Test invariant 2 beyond District 268 and the six hand-checked worlds.
