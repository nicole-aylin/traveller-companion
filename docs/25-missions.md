# 25. Missions and threads (HR-17, HR-18, HR-19) and upkeep (HR-13)

**Built 2026-12-29.** Two solo-play house rules in the app:

- **The mission tracker:** Mythic's Threads and Characters lists and the Chaos Factor (HR-17), each mission's progress clock and its finishing roll (HR-18), and the pay agreed and received (HR-19).
- **Upkeep (HR-13):** personal incidentals of Cr10 × SOC² per Traveller with the month's costs, and a **Nights ashore** action that charges hotel and meals by lifestyle.

The rules themselves are in [campaign/HOUSE_RULES.md](../../campaign/HOUSE_RULES.md); this doc says how the app applies them. Code: `js/missions.js` (records and rules), `js/missions-ui.js` (the Missions tab and its dialogs), `js/upkeep.js` (HR-13 sums and the Nights ashore dialog). Tests: `test/missions.html`.

## 1. The options

Two Companion options (top bar, Campaign settings), both **on** by default, which is how this campaign plays:

| Key | Label | Off |
|---|---|---|
| `missions` | Mission tracker: threads, progress clocks, Chaos Factor (house rules HR-17 to HR-19) | The Log view has no Missions tab. Saved threads are kept and come back when it is turned on again |
| `upkeep` | Upkeep: personal incidentals each month and nights ashore (house rule HR-13) | Pay one month charges what it did before; no Nights ashore button |

## 2. The records

### 2.1 Threads (`threads`, one document per thread)

```
{ id, title, kind: 'mission' | 'personal' | 'loose',
  patronName, patron: { charId, contactId } | null,     // optional link to a structured contact (02 §7.1)
  jobSize: 4 | 6 | 8 | 10 | 12,                          // HR-19 point 1; sets the pay base, never changes
  clock: { size: 4-12 (even), filled: 0..size } | null,   // HR-18 point 2; null for a thread with no clock
  resizes: [ { at: stamp, from, to, why } ],              // HR-18 point 7
  status: 'open' | 'achieved' | 'failed',
  deadline: stamp | null,                                 // { year, day, hour }
  pay: { agreed, paid },                                  // Credits for the crew as a whole (HR-19 point 2)
  opened: stamp, closed: stamp | null, notes }
```

A **mission** thread gets a clock at its job size when it is made; a personal goal or loose end has none unless one is added. `notes` is the player's text. **The hidden twist is never stored here**: it lives only in the referee's private roll log (`campaign/REFEREE_ROLLS.md`, HR-16), so nothing in the app can give it away.

### 2.2 The adventure (`meta/adventure`)

```
{ id: 'adventure', name, chaos: 1-9, started: stamp,
  characters: [ { id, name, kind: 'npc' | 'group', note, patron: { charId, contactId } | null } ] }
```

Missing, it reads as `{ chaos: 5, characters: [] }`.

## 3. The Missions tab

The Log view gets two tabs, **Captain's log** and **Missions**. The Missions tab shows, top to bottom:

1. **The adventure:** its name, the **Chaos Factor** with **−1** and **+1** (clamped to 1–9; Mythic p.24–25), and **New adventure…**, which sets it back to 5, empties the Characters list (after a confirm) and records the start date. Threads are kept: a thread can run across adventures.
2. **Threads:** open threads first, then the closed ones under a fold. Each card shows the title, kind, patron, job size, deadline (marked **overdue** once the campaign clock passes it), pay, and the clock.
3. **Characters:** NPCs and groups in this adventure, with a name, a note, and an optional link to a contact. Add, edit and remove.

Mythic's Fate Chart, random events and scene checks are on the **Oracle** view ([26 §3](26-play-aids.md#3-oracle)), which shares this Chaos Factor. The referee's hidden rolls (a twist, a check the player must not see) still go through `campaign/tools/roll.py` (HR-16).

### 3.1 A new thread

**New thread…** asks for the title, kind, patron (free text, or one of the crew's structured contacts), job size (4, 6, 8, 10, 12, with HR-19's descriptions), deadline (optional) and agreed pay. The dialog shows HR-19's offer for the size, **Cr500 × size**, with three ticks: ×2 illegal or lethal, ×2 wealthy or powerful patron, ×½ dire need. **Use this** copies it into the agreed pay; the haggling check and 760 Patrons' figure are the referee's, so the field stays editable. **Edit** reopens the same dialog for a thread.

### 3.2 The clock

The clock is drawn as a ring of segments with the count (`5 / 8`). Controls:

- **+1** (an obstacle overcome), **+2** (overcome with an Exceptional Success), **−1** (a setback). The count stays between 0 and the size.
- **Resize…**: one step up or down (2 segments) with a reason, which is required. **Filled segments stay filled.** A clock smaller than its filled count is cut down to full, and the finishing roll is due. The size stays between 4 and 12: at 12, **Bigger** is disabled with the note that a job outgrowing it splits off a new thread (HR-18 point 7). When a clock grows past the thread's job size the card notes that the crew may reopen the pay (one new HR-19 haggling check). Two steps for something drastic are two resizes.
- **Add a clock** on a thread without one (size from the job size).

Every change is written to the captain's log (§5).

### 3.3 The finishing roll (HR-18 point 8)

The card says what the clock allows (`finishBand`):

| Filled | Finishing roll |
|---|---|
| under half | Not yet |
| half to under three-quarters | Allowed, with a **Bane** |
| three-quarters to under full | Allowed, no modifier |
| full | **Due**, with a **Boon** |

"Half" and "three-quarters" are exact: filled × 2 ≥ size, filled × 4 ≥ size × 3 (MS2).

**Finishing roll…** asks who makes it (any character), then opens the app's task-check dialog with that character, the title "Finishing roll: <thread>", and Boon or Bane already chosen. The player sets the skill, characteristic and difficulty the referee names. The first roll made in the dialog is applied (`finishOutcome`), and the dialog's Roll button is then disabled:

| Result | Effect |
|---|---|
| Success (Effect 1+) | The thread is **achieved** |
| Marginal Success (Effect 0) | **Achieved**, with a note that it came at a cost |
| Any failure, clock full | −1 segment; the roll comes back with the next obstacle |
| Failure before full, Effect −1 to −3 | −1 segment |
| Failure before full, Effect −4 or −5 | −2 segments |
| Exceptional Failure before full (Effect −6 or worse) | The thread **fails** |

### 3.4 Status, pay and closing

- **Achieved**, **Failed** and **Reopen** set the status by hand: for a Close-a-thread event, a deadline passing, or the crew walking away (HR-18 point 9). The app never fails a thread on its own; an overdue deadline is only shown.
- **Pay received…** records an amount, by default half the agreed pay while nothing is paid (HR-19 point 6) and the rest after that. It adds to `pay.paid` and, when there is a current ship, puts the amount in that ship's ledger (`Mission pay: <title>`).

## 4. Upkeep (HR-13)

### 4.1 Who counts

The **Travellers** of a ship are the different characters in its crew roles (a character in two roles counts once). Passengers don't pay upkeep. SOC is the character's SOC score, never Effective SOC (HR-13 point 2).

### 4.2 Personal incidentals

With `upkeep` on, **Pay one month** on the Ship sheet also charges **Cr10 × SOC²** for each Traveller (SOC 7 Cr490, SOC 10 Cr1,000, SOC 12 Cr1,440). The button's total includes it, the Finances heading shows the month's incidentals, and it goes into the ledger as one line, `Personal incidentals (HR-13): <name> Cr490, …`, logged in the captain's log with the month's costs. A tick, **Skip personal incidentals this month**, leaves it out and logs that the crew lived below their station; what that costs (HR-13 point 3) is the referee's call.

### 4.3 Nights ashore

**Nights ashore…** (Finances) charges hotel and meals for nights off the ship (HR-13 point 1). It lists the Travellers, each with a tick and a lifestyle (**Cheap Cr25**, **Standard Cr100**, **Luxury Cr500**, per day; Luxury's rate can be raised, as HR-13 says Cr500+), and asks for the number of days. The total is charged to the ship's ledger as one line, `Nights ashore, 3 days: <name> Standard, …`, and logged at the current time. Then the **clock moves forward** by the days ashore (24 hours a day), like the other timed actions; the tick **Move the clock forward**, on by default, can be cleared when the days have already passed on the clock (charging after the fact).

## 5. The captain's log

A new log kind, `mission` (icon ◔). Entries:

- a thread opened, edited (title and size only), achieved, failed or reopened;
- each clock change, with the new count (`Clock 5/8`);
- each resize, with from, to and the reason;
- each finishing roll, with who rolled, the total, the Effect and the result;
- pay received;
- the Chaos Factor changed, a new adventure, a character added to or removed from the list.

Upkeep entries go in as `money` with the month's costs (`maint`) or as their own ledger line.

## 6. Tests (`test/missions.html`)

1. `finishBand`: size 4 at 0-1 none, 2 Bane, 3 none (¾), 4 Boon; size 6 at 2 none, 3 Bane, 4 Bane, 5 plain, 6 Boon; size 10 at 7 Bane, 8 plain.
2. `finishOutcome` for every Effect from −8 to +6 on a full and a half-full clock, against §3.3.
3. Segments stay in 0..size; resize keeps filled, cuts an over-full clock to full, refuses past 12 and below 4, requires a reason, and records each step.
4. The offer: Cr500 × size with each multiplier and all three.
5. Pay received: half by default, then the rest; the ship's ledger and funds.
6. Chaos Factor clamps at 1 and 9; New adventure gives 5 and an empty list.
7. Each action writes one `mission` entry.
8. Upkeep: SOC 7, 10, 12 cost Cr490, Cr1,000, Cr1,440; a character in two roles counts once; Effective SOC is ignored; Pay one month with the option on, off and skipped; Nights ashore for two Travellers at different lifestyles, moving the clock 2 days (and not, with the tick cleared).
9. The tab clicked through: a new thread, +1, +2, resize with a reason, a finishing roll with forced dice applied once, pay, the characters list, and the option off hiding the tab.

## Interpretations

- **MS1.** The lists live in a tab of the Log view, since HR-17 point 7 keeps them "in the captain's log"; every change is also a log entry.
- **MS2.** Half and three-quarters are exact fractions of the size, so a 6-clock allows the roll at 3 and drops the Bane at 5.
- **MS3.** The finishing roll's outcome is applied by the app from the Effect; the "at a cost" of a Marginal Success is a note for the referee to narrate.
- **MS4.** One resize step is 2 segments; a drastic change is two recorded steps. An over-full clock is cut to full, so a later −1 counts from full.
- **MS5.** The job size (pay base) never changes when the clock is resized; reopening the pay is a new haggling check by the referee, and the app only says it is possible.
- **MS6.** Pay goes into the current ship's funds, as the crew share one purse.
- **MS7.** The hidden twist is not stored, so the app holds nothing the player can't see.
- **UK1.** Upkeep is paid from the ship's funds like the other monthly costs, for the characters in crew roles; a Traveller who pays their own way can be left unticked in Nights ashore, and the referee adjusts the ledger.
- **UK2.** Nights ashore moves the clock but doesn't touch life support (HR-8) directly: the stores are counted by the clock as usual, whether or not the crew sleep ashore.
