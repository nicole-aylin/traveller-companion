# 23. Food score and foraging (house rules HR-10 and HR-9)

**Built 2026-12-29.** Two house rules that go with the life support stores ([22](22-life-support.md), HR-8):

- **HR-10, the food availability score:** each world's food band from its UWP, starport and zone sets the food half of life support prices, limits supply, sets variety, and adds a DM to Common Consumables.
- **HR-9, foraging:** food from native life with Survival, water from oceans or ice, and air from a breathable atmosphere.

The rules are in [campaign/HOUSE_RULES.md](../../campaign/HOUSE_RULES.md); this doc says how the app applies them.

Code: `js/food.js` (HR-10), `js/forage.js` (HR-9 rules), `js/forage-ui.js` (the Forage dialog); changes in `js/lifesupport.js`, `js/lifesupport-ui.js`, `js/map.js` and `js/trade.js`. Tests: `test/food.html`.

## 1. Options

Two Companion options, both **on** by default: `foodScore` ("Food availability score…, HR-10") and `forage` ("Foraging for food, water and air, HR-9"). Off, the app behaves as before: HR-8's flat prices, and no Forage button or open-air tick.

## 2. The food score (HR-10 points 1-3)

`F.score(sys)` sums the HR-10 table for Size, Atmosphere, Hydrographics, Population, Government and Tech Level, plus the starport and the zone (Amber −1, Red −4), with the rule's gap-fills: Population A+ −6, Government G+ 0, Tech Level capped at +11, Size R and S as 0. The band gives the price factor, variety (one step lower at Law 9+), supply and trade DMs.

Shown:

- **System panel:** a **Food** row in the UWP table: band, score, price factor, supply, variety and the Common Consumables DMs; the terms on hover.
- **Life support card:** "Food here" for the system the ship is at, and the variety of the provisions aboard (from the world they were last bought on), with the Steward DM for high passengers (point 5).

## 3. Buying stores (point 4)

**Buy stores…** now has two tabs at a Class D port or better:

- **Stores (LSU):** the price from HR-10's table for the band and port class (FS1). Supply: Limited worlds sell 1D × 5 at a D port and 1D × 5 person-weeks of provisions at E and X; Short worlds sell 2D × 5 at A, B and C, 1D × 5 at D, and no provisions at E or X. Otherwise D keeps HR-8's 2D × 5. Each limit is rolled once a visit.
- **Plant stores only:** half HR-8's port price (Cr125 at A or B, Cr150 at C, Cr200 at D), any amount, whatever the band.

On a Short world the dialog adds that the government may forbid taking food off-world (the referee's call). HR-8's shortage roll still applies after the band.

## 4. Trade (point 7)

`buyMod` and `sellMod` in `trade.js` add the band's DM for **Common Consumables** (D66 15) only, beside Friction. The suggested DM+1 for selling Luxury Consumables on a Minimal-variety world is left to the referee.

## 5. Open to the air (HR-9 point 5)

A tick on the Life support card, **Landed and open to the air here**, records the system. While the ship is still there, the mainworld's atmosphere sets the plant stores used: none at 5, 6 or 8, half at 4, 7 or 9. The tick lapses when the ship is somewhere else (F4). The weekly tally now settles provisions and plant stores separately.

## 6. The Forage dialog (HR-9)

**Forage…** on the Life support card, for the system the ship is at:

- **Native life:** Biomass and Compatibility from the WBH mainworld (the system wizard), or set by hand (saved on the system as `life`). Without Biomass 1+ and Compatibility 1+ there is nothing to gather.
- **Land:** with Population 1+, a warning that gathering may be poaching under the world's Law Level, one category worse on a Scarce or Starvation world (HR-10 point 6).
- **Gather food:** a forager from the crew, the kind of food (one found before, or a new kind with a name), another DM (assist, terrain, weather), and **Forage for a day**: Survival (INT) against the Biomass difficulty. Success gives (1D + Effect) × 2 person-days of raw food. Effect −6 or worse says to roll an animal encounter. The clock moves a day unless the tick is cleared, so stores are used meanwhile (point 8).
- **Butcher it:** a hunted animal's mass in kg gives 40% in person-days of raw food.
- **Kinds of food** (saved on the system as `foods`): each new kind rolls its compatibility (the world's + 2D − 7) and whether it is harmful (a 6 on 1D), both hidden until **Test** (Science (biology) or Medic with EDU, 8+, 1D hours, with the lab or a medikit).
- **Nutrition:** raw × compatibility × 10%, rounded down, is the real food. Whether a batch is harmful (the kind is harmful, or the Survival roll was a natural 2) is hidden: the crew finds out only when they eat it (F2). A kind the test showed harmful is left behind.
- **Water:** Hydrographics 2+: **Collect water** (no check with a fuel processor, otherwise Engineer (life support) 6+) makes water free while the ship is at this system. Less: **Dig for a day**, Survival or Engineer (life support) 8+, for (1D + Effect) person-weeks.
- **Put in the stores:** 7 person-days of food with a person-week of water (free here, or dug) make a person-week of provisions, added to the stores' provisions half.

Foraged food waits on the ship (`ls.forage`: `food` in person-days, `water` in person-weeks, `freeHex`, and `batches` with their hidden harm) until it is stored or discarded. Stored, the batches move to `ls.foraged`, which is eaten before bought provisions. When the weekly tally eats a harmful batch, it writes a `stores` log entry, the card shows a warning with **Dealt with** (`ls.sick`), and the kind's table on the system shows it as harmful (`knownHarm`).

## Interpretations

- **FS1.** LSU prices are HR-10 point 4's table as printed, not the formula: the formula gives Cr265 for Above Average at C where the table says Cr260.
- **FS2.** A secondary spaceport (F, G, H, Y) would use the mainworld's starport, but systems in the app hold only the mainworld's UWP, so it never arises yet.
- **F1.** The forager's species is not tracked: Compatibility is the world's (Terran) figure, and the dialog says the referee rerolls it for others.
- **F2.** Harmful food is hidden until it is eaten (the player's decision, 2026-12-29): each batch keeps its harm, foraged provisions are eaten before bought ones, and the harm shows the week the batch is first eaten. Who ate it and how bad it is are the referee's (Companion p.67–74).
- **F3.** Foraged provisions in the hold pack like stores: half an LSU's space a person-week, 50 a ton (LS1). HR-9 point 6's 25 a ton is not used, so the stores stay one figure (LS8 settled).
- **F4.** "Landed and open" is a tick the player sets, for the mainworld; it lapses when the ship's location changes. The app has no landed state of its own.
- **F5.** Spoilage in the field (1D days, Survival 6+ to dry or smoke) is left to the referee: the app stores food when it reaches the ship.
- **F6.** Selling foraged food to locals (HR-10 point 6) and HR-10 point 8 (food prices without HR-8) are not built.
