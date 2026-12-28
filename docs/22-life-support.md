# 22. Life support stores (house rule HR-8)

**Built 2026-12-29.** House rule HR-8 in the app: life support counted in **Life Support Units (LSU)**, one person for one week, bought at starports and used by the week on the campaign clock. The rule itself is in [campaign/HOUSE_RULES.md](../../campaign/HOUSE_RULES.md) (HR-8); this doc says how the app applies it. HR-9 (foraging) and HR-10 (food score) are in [23](23-food-and-foraging.md).

Code: `js/lifesupport.js` (rules, the weekly tally, buying, Cargo hits), `js/lifesupport-ui.js` (the card, its dialogs, the clock hook). Tests: `test/lifesupport.html`.

## 1. The option

`lsStores` in the Companion options list (top bar, Campaign settings): **on** by default, labelled "Life support stores counted by the week (house rule HR-8)". Off, the app is Core: no card, and the monthly life support charges Cr1,000 a person again (SD2).

## 2. The record, `ship.ls`

| Field | Meaning |
|---|---|
| `food` | Provisions (food and water), in person-weeks: 1 LSU bought adds 1 here, and so does 1 person-week of provisions |
| `plant` | Plant stores (air consumables, filters, spares), in person-weeks: 1 LSU bought adds 1 here |
| `at` | Campaign stamp the stores were last tallied to |
| `weekStart` | When the current week of use began |
| `acc` | LSU used so far this week (fractional) |
| `ration` | Half rations on |
| `adj` | Extra LSU a week set by hand: animals, exotic needs, large creatures; negative for fast drug (HR-8 point 4) |
| `airUntil` | When the air goes bad, once the plant stores are gone |
| `visit` | `{ hex, limit, bought }`: a Class D port's supply for this visit |

The **stores** shown are the smaller of `food` and `plant`, rounded down. The two are kept apart because E and X ports sell provisions only (HR-8 point 1), and HR-9 and HR-10 will add to one half or the other.

## 3. The card

A **Life support stores** card on the Ship sheet, after Status:

- **Stores not set** (a ship from before this build): **Full** (26 LSU a stateroom), **Second-hand: roll** (1D × 4 a stateroom, capped), or a number. A ship made with **New ship** starts full.
- A bar: stores / capacity, with the hold's share and its tons.
- **Uses N LSU a week**, with its parts; weeks left; this week so far and when it settles.
- Warnings: under 4 weeks left; crowding (over 2 a stateroom); overloaded (over 4 a stateroom); no provisions; the air plant on its loop; the air gone bad.
- **Buy stores…**, **Half rations**, **Extra LSU a week**, and **Engineer (life support) check** while the air plant runs on its loop and provisions are left.
- **Correct the stores by hand**: the two halves as numbers.
- Over 5,000 tons: a note that capital ships use High Guard Supply Units (HG p.53) instead (point 9).

## 4. Weekly use (HR-8 points 4-5)

| Who | LSU a week |
|---|---|
| Each character aboard (crew station or room) | 1 |
| High passenger | 2 |
| Middle, Basic, Working, Guest | 1 |
| Low (frozen) | 0 |
| Everyone beyond 2 a stateroom | +1 each (so 2) |
| Biosphere | −2 a ton (LS2) |
| Extra by hand | `adj` |
| Half rations | the total ÷ 2 |

## 5. The tally

Whenever the campaign clock changes (a jump, travel, repairs, combat, the settings dialog), every ship with stores is tallied at the rate of the people aboard at that moment. Use accrues through the week; at each week's end the week's use is **rounded up** and taken from both halves (HR-8 point 1). When one runs out:

- **Provisions:** a log entry; Companion starvation and thirst (p.75-77) apply.
- **Plant stores:** 1D days are rolled once; the air plant runs on its loop until then. Each Engineer (life support) check passed (while provisions are left) adds a week; a failure ends it. After that, the air is bad (Core p.82).
- **Half rations:** each week settled on half rations writes a starvation reminder.

Run-outs, rationing and purchases write `stores` entries in the captain's log.

## 6. Buying (HR-8 point 6)

**Buy stores…** uses the port of the system the ship is at:

| Port | Price | Supply |
|---|---|---|
| A, B | Cr250 an LSU | any |
| C | Cr300 | any |
| D | Cr400 | 2D × 5 this visit (LS6) |
| E, X, populated world | provisions only, Cr125 a person-week (the provisions half of an LSU) | any (LS7) |
| E, X, Population 0 | nothing | — |

The number defaults to filling the plant; more goes in the hold. A tick box makes the referee's 2D shortage roll (2: ×1.5, 12: ×0.75), rounded to Cr5. One ledger line and one `stores` log entry per purchase.

## 7. Elsewhere in the app

- **Monthly life support** (Staterooms card): with the option on, the people's Cr1,000 and the biosphere's saving are left out; staterooms, low berths, brig and barracks stay (point 2). Press **Set life support** to update the finances figure (LS9).
- **Cargo space:** stores in the hold count in `cargoUsed`.
- **Cargo critical hits:** each Severity reached destroys 1D × 5 LSU from the hold (point 3, LS10).

## Interpretations

- **LS1.** Stores beyond 26 a stateroom are in the hold at 25 LSU a ton. Each half takes half an LSU's space, so provisions alone pack at 50 person-weeks a ton (see LS8).
- **LS2.** A biosphere ton "removes the life support cost of two people" (HG p.59): with HR-8 it takes 2 LSU a week off the use, not Cr2,000 a month.
- **LS3.** The tally uses the people aboard when the clock moves. Moving the clock backwards uses nothing and moves the tally point back.
- **LS4.** Basic, Working and Guest passengers use 1 LSU, like Middle. Crowding counts everyone awake, characters included, against 2 a stateroom.
- **LS5.** The air plant check is Engineer (life support) with EDU, by the character at the Engineer station (DM−3 with nobody there). It is offered only while provisions are left, as HR-8 point 8 has it.
- **LS6.** A Class D port's 2D × 5 is rolled the first time the dialog opens at that system and kept until the ship is at another system.
- **LS7.** E and X provisions have no supply limit until HR-10 adds them, and need Population 1+.
- **LS8.** HR-9 point 6 packs foraged provisions at 25 person-weeks a ton; LS1 gives 50. Settled when foraging was built: 50, so the stores stay one figure ([23](23-food-and-foraging.md) F3).
- **LS9.** A ship from before this build has no stores until one of the setup buttons is pressed, and its finances keep the old monthly figure until **Set life support** is pressed.
- **LS10.** A Cargo hit takes stores only from the hold, never from the plant's own 26 a stateroom.
- **LS11.** The option is on by default because HR-8 is adopted; turning it off restores Core.
