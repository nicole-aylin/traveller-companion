# 24. The ship's locker (house rule HR-11, General and Utility)

**Built 2026-12-29.** The ship's small stores, kept as points rather than listed item by item. The player adopted HR-11 for the **General** and **Utility** sections only. Repairs and maintenance stay with Core's spare parts by the ton (Core p.159, R-3) and monthly maintenance, so the Repair section and the shops' Repair points aren't used.

The rule is in [campaign/HOUSE_RULES.md](../../campaign/HOUSE_RULES.md); this doc says how the app applies it. Code: `js/locker.js` (rules), `js/locker-ui.js` (the card and dialogs). Tests: `test/locker.html`. Companion option `locker`, on by default.

## The card

**Ship's locker**, on the Ship sheet after Life support stores:

- **Setting up:** **New ship** gives point 2's figures from the purchase price (MCr) in Damage and repair: General ⌊MCr ÷ 3⌋ (at least 10), Utility ⌊MCr⌋. **Older ship: roll** gives, for each full MCr10, 1D−3 General and 1D Utility.
- **Bars** for General and Utility (and the hope chest), against the cap: 125% of a new ship's points, plus any extra lockers for that section (point 8).
- **Space:** 1 ton per 100 points, rounded up, from the common area if the ship's design has one, otherwise from cargo. Extra lockers always take cargo (point 3).
- **Correct the points by hand**, under a fold.

## Using the locker

**Use the locker…** is for any General task: issuing medical supplies, ammunition, or gear for a job.

1. Choose the difficulty. The cost is rolled first by that difficulty (Simple 1D−3 up to Formidable 4D; below 0 is 0) and shown before the check.
2. Choose whether to **roll the check** (who, skill, characteristic, other DM, wilderness DM−2, free space DM−4) or just issue the stores.
3. The points are spent whatever the result: General first, then Utility. They are doubled on Effect −4 or worse (point 5). If the locker can't cover the cost, the dialog says so before the check.
4. Options:
   - **Improvised parts:** no points, one difficulty step harder, and the fix lasts 1D days.
   - **Hope chest:** only with Jack-of-All-Trades 1+, one step harder, paid from the chest.
5. Each use is written to the captain's log as a `stores` entry.

## Restocking

**Restock…** works at the system the ship is at (point 6):

- **Class A–C:** restock without a roll.
- **Class D:** a Difficult (10+) Broker or Streetwise check (INT or SOC, 1D days, the clock moves unless you untick it) first. Classes E and X need Formidable (14+). A failure finds nothing and costs nothing.
- **Price:** Cr400 a point plus Cr100 a stateroom each restock, from ship funds, in the ledger and the log. Each section is filled only to its cap.

## Extra lockers

**Extra lockers…** fits a standard locker (1 ton, 100 points, Cr100,000), a compact locker (0.5 ton, 50, Cr50,000) or a hope chest (0.1 ton, 50 points of any section, Cr100,000). It pays the fitting cost if ticked. Removing one cuts the points back to the new cap.

## Interpretations

- **LK1.** Utility tasks use the same costs as General. The article gives costs by difficulty for General and Repair; Utility is the second pot General draws on (point 5), so a Utility task simply pays from either.
- **LK2.** An extra locker is assigned to General or Utility when fitted, and raises that section's cap by its points. The hope chest has its own pot and cap.
- **LK3.** The cost is rolled before the check and shown to the player. Point 4 lets the referee keep it hidden; in solo play the player is the referee.
- **LK4.** The hope chest's weekly breakdown (2 or less on 2D, +1 for each further chest fix to the same item) is noted in the log when the chest is used, but isn't tracked week to week.
- **LK5.** The locker isn't affected by ship damage. A Cargo critical hits the life support stores (LS7), not the locker.
- **LK6.** Points lost to theft, spoilage or a boarding action are corrected by hand.
