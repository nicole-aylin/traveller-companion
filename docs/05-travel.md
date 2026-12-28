# 5. In-system travel: distances, transit times, jump shadows and refuelling

Code: `js/travel.js` (the maths) and `js/sysmap.js` (the dialog). The dialog opens from the map panel's **System map and travel** button.

## Inputs

- **The system model.**
  - If the hex has WBH detail (`rec.wbh` with stars and worlds), it is used as is.
  - Otherwise a **sketch system** is built from the hex's UWP, PBG and stars (see below), and the dialog says so.
- **Settings** (`meta/travel`):
  - the campaign date, as a year and day 1-365 (default 1105-001);
  - the star jump-shadow method (default `diameter`).

  The date controls are year, day, +1 day, +1 week and +30 days. Days roll over at 365.
- **The current ship:** thrust, jump rating, hull tons, fuel, streamlined and fuel processor. With no ship, times are shown at 1G.

## Units and constants

| Constant | Value |
|---|---|
| AU | 149,597,870.7 km |
| Sun's diameter | 1,392,700 km (star `diam` is in Sun diameters) |
| 1G | 10 m/s² (Core p.163 uses 10 for its Transit Times table) |
| Year | 365 days |

## Transit time (Core p.163)

A ship accelerates at a constant rate to the midpoint, turns over, and decelerates to rest:

```
time (s)   = 2 × √( distance (m) / (G × 10 m/s²) )
peak speed = √( distance (m) × G × 10 ) m/s
```

**Time format:**

- under 90 s: seconds;
- under 90 min: minutes;
- under 72 h: hours (1 decimal under 10 h);
- under 30 days: days with 1 decimal;
- under 2 years: whole days;
- otherwise: years.

**Distance format:**

- under 10,000 km: whole km;
- under 1,000,000 km: km to the nearest 100;
- under 10⁹ km: Mkm (2 decimals under 10 Mkm, 1 under 100 Mkm, else none);
- otherwise: AU (1 decimal under 100 AU, else whole).

The dialog also shows the Core p.163 common distances at 1-6G: surface to orbit 10,000 km; planet to satellite 400,000 km; close neighbour 45 Mkm; far neighbour 255 Mkm; close gas giant 600 Mkm; far gas giant 900 Mkm.

## Where things are on a date

Orbits are treated as circles for position (eccentricity is ignored). Each body has a fixed starting angle, its **phase**, seeded from its identity, so it is in the same place every time for a given date.

```
t (years)            = year + (day − 1) / 365
phase(key)           = mulberry32(FNV1a(key))() × 2π            (first value of the stream)
angle(key, P, t)     = phase(key) + 2π × t / P                  (P = orbital period in years; 0 → no motion)
```

**Stars:**

- The primary is at (0, 0).
- Star *i* (a Close, Near or Far star) orbits the primary at radius `au` (or AU of its Orbit#).
  - Period P = √(au³ / (M_primary + M_star)).
  - Key `<hex>:star:<i>`.
- A companion (role `companion`) orbits its parent star, using the same formula plus the parent's position.

**Group centre.** A world's group label begins with its star letter (A, B…). The centre is the position of the non-companion star with that letter. If the label names an individual companion (optional rule 2), it is that star's position.

**Worlds:** position = group centre + au × (cos a, sin a), with a = angle(`<hex>:<world id>`, world period, t).

**Moons:**

- The angle uses key `<hex>:<world id>:m<i>` and the moon's period converted from hours to years (hours / 24 / 365). A moon with no period uses 24 h.
- Retrograde moons run the opposite way (angle × −1).
- Position = planet position + (orbit km / AU) × (cos a, sin a).

## The list of bodies

There is one entry per world and per moon. Rings (`code 'R'`) are skipped.

| Kind | Diameter used for its shadow |
|---|---|
| gas giant | `phys.diameter`, or `diamE × 12,742` km |
| world, station | `phys.diameter`, or Size × 1,600 km |
| belt | 0 (a belt has no shadow of its own) |
| moon | `phys.diameter`, or Size × 1,600 km (Size S = 0.5) |
| gas giant moon (GS) | `phys.diameter`, or `diamE × 12,742` (default 4 × 12,742) |

A moon's distance from its planet is `orbit.km`, or else `orbit.pd ×` the planet's diameter. The mainworld is the body named by `sys.main`.

## Distance between two bodies

For bodies *a* and *b* at time *t*:

- **Same planet:**
  - moon to its own planet: the moon's orbit radius (fixed);
  - two moons of one planet: the law of cosines on their radii and angles. Closest |r₁ − r₂|, farthest r₁ + r₂.
- **Different planets:**
  - **Now** = the straight-line distance between their positions.
  - **Same star group:**
    - closest = |au₁ − au₂| × AU
    - farthest = (au₁ + au₂) × AU
  - **Different groups**, with D = the distance between the two group centres now:
    - closest = max(0, D − au₁ − au₂) × AU
    - farthest = (D + au₁ + au₂) × AU
  - **Moons:** each moon's orbit radius widens the range. Closest −r, farthest +r (closest never below 0).

The table lists every body from the chosen origin: now, travel time at the ship's thrust, and closest to farthest. "Travel from here" changes the origin.

## Jump shadows (Core p.157; WBH p.18)

A ship can only jump when it is more than 100 diameters from every body, and clear of each star's shadow.

- **World or moon shadow** = 100 × its diameter.
- **Star shadow:** the Referee picks one of three methods (WBH p.18):

  | Setting | Star shadow radius from the star's centre |
  |---|---|
  | `diameter` (Core default) | 100 × star diameter = 100 × diam × 1,392,700 km |
  | `mass` | 0.93 AU × star mass (Sol = 1). WBH gives 0.93 AU for one solar mass; scaling linearly with mass is an interpretation. |
  | `massdiam` | 0.93 AU × mass + star diameter |

### Distance to a safe jump point

Assume the ship flies straight outward. The distance needed is the largest of these limits, each at least 0:

1. the body's own shadow: 100 × its diameter;
2. for a moon: the planet's 100D − the moon's orbit radius (how far the moon sits inside the planet's shadow);
3. for each star: its shadow − the body's current distance from that star.

The limit that sets the answer is named (for example "A jump shadow (135 Mkm)"). The point is **masked** when a star's limit is bigger than the body's own 100D: the star's shadow then decides where ships jump (Core p.157 masking).

**Example.** A moon 93 Mkm from a star whose shadow is 135 Mkm must travel 42 Mkm outward, about 36 hours at 1G.

The dialog shows the time to the jump point at 1-6G, highlighting the ship's thrust.

### Jump facts shown

- **Jump fuel** = ⌈tons × 0.1 × parsecs⌉ (Core p.157).
- **Jump time:** 148 + 6D hours (Core p.157). The range is 154-184 h, about a week on average (169 h).
- **Optional (Companion p.140):** jumping inside 100 diameters gives Engineer (j-drive) DM−4; inside 10 diameters, DM−8.

## Refuelling

Every fuel source in the system is listed with:

- its distance and travel time from the origin;
- what it gives;
- the tonnage the ship needs: fuel max − fuel now, or one jump's worth if the tank is full.

| Source | When it appears | What it gives | Shown |
|---|---|---|---|
| Mainworld starport | Port A or B | Refined, Cr500/t | Cost for the tons needed; about 3.5 h (1D hours) to refuel (Core p.156) |
| | Port C or D | Unrefined, Cr100/t | Same |
| | Port E or X | Nothing | "no fuel for sale" |
| Secondary spaceport | A settled world whose spaceport description mentions fuel (classes F and G, WBH p.177) | Refined if the description says refined, otherwise unrefined | Cost |
| Gas giant (or GS moon) | Always | Unrefined, free | Needs a streamlined ship or fuel scoops (Core p.246). Passes = ⌈tons ÷ (1% of hull)⌉, about 7 min (2D minutes) each in the Deep layer: Pilot DM−2. The Shallows take twice as long (DM−1) and the Extreme Shallows ten times (no DM) (Companion p.156). |
| Liquid water | A world or moon with liquid H₂O, Hydrographics 1+, not frozen | Unrefined, free | A streamlined ship can land and draw water. The time is the Referee's call. |
| Water ice | Liquid H₂O ice, ice in the composition, or water below 273 K | Unrefined, free | Needs mining and melting. The time is the Referee's call. |

- **Fuel processor** (Core p.185): refines 20 tons per day per ton of processor. When the ship has one, every unrefined source also shows the refining time: hours = tons ÷ (20 × processor tons) × 24.
- **Unrefined fuel** gives DM−2 on the jump check (the Ship view applies it when "Unrefined fuel aboard" is ticked).

## Sketch systems

A hex with only a UWP line still gets a full system, built with the WBH steps and a seeded dice stream, so the same hex data always gives the same system. The published facts are kept: the stars, the gas giant and belt counts from the PBG, and the mainworld's UWP.

1. **Seed** = `sketch:<hex>:<uwp>:<pbg>:<stars>`. Every `Math.random` call inside the build uses this stream (`withSeed`).
2. **Stars.** Parse the stellar string with `/\b([OBAFGKM])(\d)\s*(Ia|Ib|III|II|IV|VI|V)\b|\b(BD|D|NS|PSR|BH)\b/g`.
   - BD → brown dwarf, D → white dwarf, NS → neutron star, PSR → pulsar, BH → black hole.
   - The first star is the primary. Its physics are computed without variance, then its age; remnants are recomputed after the age.
   - If its mass can't be found, it becomes G2 V.
   - With no stars listed, roll a primary with WBH step 1.
3. **Each further star** (interpretation; real data has no orbits):
   - eccentricity is rolled with DM+2;
   - role by 1D, +2 if a companion already exists: ≤2 companion, 3 close, 4-5 near, 6+ far;
   - orbit as in WBH step 2: a companion at max(0.01, 1D/10); Close max(0.5, 1D−1), Near 1D+5, Far 1D+11, each + (d10−5)/10, at least 0.5;
   - if the star has no mass in the tables, it becomes a brown dwarf;
   - then designate.
4. **Counts:**
   - gas giants = PBG digit 3, belts = PBG digit 2;
   - terrestrials = 2D−2, rerolled as D3+2 if under 3;
   - at least 1 belt if the mainworld is Size 0, otherwise at least 1 terrestrial.
5. Run WBH steps 4 and 5 (orbits, sizes, dimensions and moons).
6. **The mainworld:**
   - Pick the terrestrial planet (or belt, for Size 0) in the primary group nearest the HZCO. Failing that, any non-gas-giant body nearest the HZCO.
   - Move it to HZCO + (2D−7) × 0.1 (× 0.01 below Orbit# 1), recomputing AU and period (interpretation: UWP mainworlds are assumed habitable-zone worlds, as the mainworld rules expect).
   - Set its Size from the UWP and recompute its dimensions.
   - Copy in the UWP's Atmosphere and Hydrographics (liquid water if Hydrographics > 0; surface water = Hydrographics × 10%), its name and its social codes.
7. Results are cached in memory per hex data string.

Sketch worlds other than the mainworld have only orbits and sizes, not WBH physical detail. The world map estimates what it needs (see [07-world-map.md](07-world-map.md#inputs)).

## Companion rules: jumps and the campaign hour

Traveller Companion jump rules and the campaign hour (built 2026-12-28; code in `js/shipx.js`, `js/campaign.js`, `js/travel.js`, `js/sysmap.js`).

### 0.2 Shared: the campaign hour

This isn't tied to a Companion option; it is always present once built. The user's decision is to add it so that hour-long effects can expire on their own.

**Record.** `meta/travel` gains `hour` (0-23). A missing value counts as 0, so saved settings load unchanged.

**Controls.** The date controls ([05](05-travel.md#inputs)) gain an hour box and +1 hour and +6 hours buttons. Hours roll over into days at 24, and days into years at 365, as now. The date is shown as `1105-042 14:00`.

**Positions.** Body positions use the fractional day:

```
t (years) = year + (day − 1 + hour / 24) / 365
```

At hour 0 this is exactly today's formula, so every saved system shows the same positions as before. Fast moons visibly move between hours, which is correct.

**Helpers** (in `travel.js`): `nowStamp(set)` returns `{year, day, hour}`; `addHours(stamp, h)` and `hoursBetween(a, b)` do the arithmetic (8,760 hours a year). Every `start`, `until`, `nextAt` and plot time in this document is a stamp of this shape.

**What advances it:**

- the date controls;
- the jump sequence, by the jump's exact duration in hours (§1.1);
- transit: a new **Travel** button beside each transit time in the travel panel moves the clock forward by that time, and can also move the ship to the destination body;
- tool dialogs that take time (landing-site search 2D × 10 minutes, transponder work in days, extricating a stuck vehicle), each with an "Advance the clock" tick box, on by default.

The clock never moves backwards on its own. The user can set it back, which can make expired conditions look active again; that is allowed.

---


### 1. Jump variance, bad jumps and misjumps

Companion p.140-143. Ship view. Option `jumpVariance`.

#### 1.1 The jump sequence

With the option on, a **Jump** button replaces the separate Plot jump and Jump rolls in the ship rolls table. It opens one dialog:

1. **Inputs:**
   - destination hex and jump distance;
   - whether the plot is **decayed** (p.142). A plot made by the Astrogation check is stored on the ship as `plot: { dest, at, decayAt, ea }`, where `decayAt` = `at` + 3D hours (rolled when the plot is made and hidden from players). The plot is decayed when the clock has passed `decayAt`. A tick box, "Course or speed changed since plotting", marks it decayed by hand. A stored, undecayed plot for the same destination is reused, so step 2 isn't rolled again;
   - where the ship jumps from. This comes from the travel panel when it was opened from there, or else is picked: clear of all limits / inside 100 diameters / inside 10 diameters / at a Lagrange point.
2. **Astrogation check** (EDU), Easy 4+, DM −jump distance (as now). Keep its Effect, **Ea**.
3. **Engineer (j-drive) check** (EDU), Easy 4+. Existing DMs: −2 for unrefined fuel, −1 per month of overdue maintenance. New gravity-well DMs (p.141): −4 inside 100 diameters, −8 inside 10 diameters, a further −2 at a Lagrange point. Keep its Effect, **Ee**.
4. **Misjump test** (p.143): if **Ea + Ee ≤ 0**, the ship misjumps. If both checks failed, it is a **Serious Misjump**. Go to 1.5.
5. Otherwise roll **distance variance** and **time variance** (1.2, 1.3).
6. **Bad Jump test:** a Bad Jump happens if either variance result is marked "Bad", if the plot is decayed, or if one check failed but the misjump was averted. If both variance results are marked "Bad", it is a **Very Bad Jump** instead (1.4).
7. **Precipitation:** if the distance variance puts emergence inside 100 diameters, the ship drops out of jump at 100 diameters. Treat that as a Very Bad Jump caused by precipitation (p.141, 143).
8. **Results.** The dialog shows the emergence distance (in target diameters and km), the jump duration, the crew effects and any drive damage. Buttons:
   - **Apply:** burns jump fuel (as now); moves the ship's location to the destination, or to the misjump hex; advances the campaign clock by the duration in hours (§0.2); clears the stored plot; adds conditions to the crew; writes the drive state on the ship.
   - **Cancel:** leaves everything unchanged.

**Emergence in km** = diameters × the destination mainworld's diameter. If the hex has WBH detail, that is `phys.diameter`; otherwise Size × 1,600 km (Core). Starting at that distance, the travel panel can work out the transit time to the mainworld with the existing formula ([05-travel.md](05-travel.md#transit-time-core-p163)).

#### 1.2 Distance variance (`JUMP_DIST_VAR`, p.142)

Roll 2D + Ea.

| 2D + Ea | Emergence (target diameters) | Bad |
|---|---|---|
| ≤2 | 110 − 3D | yes |
| 3 | 110 − 2D | yes |
| 4 | 105 − 1D | yes |
| 5 | 100 + 2D × 10 | yes |
| 6 | 100 + 2D × 5 | |
| 7 | 100 + 4D | |
| 8 | 100 + 3D | |
| 9 | 100 + 2D | |
| 10 | 100 + 1D | |
| 11 | 100 + D3 | |
| ≥12 | exactly 100 | |

A result below 100 is precipitation (step 7 above).

#### 1.3 Time variance (`JUMP_TIME_VAR`, p.142)

Roll 2D + Ee. The base duration is **160 hours**.

| 2D + Ee | Variance (hours) | Bad |
|---|---|---|
| ≤2 | 16D | yes |
| 3 | 10D | yes |
| 4 | 8D | yes |
| 5 | 6D | yes |
| 6 | 5D | |
| 7 | 4D | |
| 8 | 3D | |
| 9 | 2D | |
| 10 | 1D | |
| 11 | D3 | |
| ≥12 | 0 | |

Then roll 1D: odd, the jump is longer (160 + variance); even, it is shorter (160 − variance). Duration never goes below 1 hour.

This replaces the Core "148 + 6D hours" text in the system map's jump facts when the option is on.

#### 1.4 Bad and Very Bad Jumps: crew effects (p.142-143)

Everyone aboard rolls an **END check** and an **INT check**. One is Routine (6+) and the other Difficult (10+), and each Traveller chooses which is which. The app defaults to putting the higher characteristic DM on the Difficult check, and the user can swap the two. On a Very Bad Jump, both checks take DM−2.

With the `jumpSickness` house rule on, both checks use the Traveller's jump sickness number instead of 6+ and 10+, so there is no choice to make (§1.7).

| Check failed | Effect | Condition added |
|---|---|---|
| END, Effect −1 to −5 | Physical sickness | DM = the Effect, `physical`, for 2D hours after entry and again for 2D hours after emergence: two conditions, timed from the jump's start and end |
| END, Effect ≤ −6 | Incapacitated | Out for 2D × 30 minutes, then DM−6 `all` for 4D hours (one condition covering both, rounded up to whole hours) |
| INT, Effect −1 to −5 | Irritable, paranoid | DM−2 `mental` for the whole jump plus 1D days. `until` = emergence date + 1D days |
| INT, Effect ≤ −6 | Serious mental effects | As above, flagged "serious": blackouts, hallucinations, may act dangerously. The referee plays it |

Crew with characters roll from their sheets. Passengers (stateroom and low-berth counts) are rolled as average people (characteristic 7, no DM), and only the number affected is reported.

#### 1.5 Very Bad Jump ship effects (`VERY_BAD_JUMP`, p.143)

Roll 2D + one DM. Use only the highest DM that applies (interpretation: numerically highest):

- −4 if both variance tables showed Bad;
- −2 if caused by precipitation;
- 0 for a misjump;
- +2 if the ship jumped inside 100 diameters;
- +4 if it jumped inside 10 diameters.

| 2D + DM | Ship effect |
|---|---|
| ≤2 | None |
| 3-5 | Drive needs recalibration: 2D days after emergence |
| 6-7 | Drive needs minor repairs |
| 8-9 | Drive needs major repairs |
| 10-12 | Jumpspace intrusions; drive destroyed on emergence |
| ≥13 | Severe intrusions; drive destroyed on emergence |

(The book's bands are 6-8 and 7-9, which overlap. They are read as 6-7 and 8-9: an interpretation, confirmed by the user.)

**Intrusions** destroy (2D − 2)% of the hull per day of the jump, or (2D + 10)% for severe intrusions. The app rolls each day of the duration and reduces `hull.cur` by that percentage of `hull.max`, rounded up. The ledger notes "major rebuild needed".

**Drive state.** A new ship field, `jdrive: { state: 'ok'|'recalibrate'|'minor'|'major'|'destroyed', days, note }`. While the state isn't `ok`, the Jump button warns and needs confirming.

#### 1.6 Misjumps (`MISJUMP`, p.143)

Every misjump has Bad Jump crew effects. A Serious Misjump has Very Bad Jump crew and ship effects instead. Then roll 2D + (Ea + Ee). The DM is the combined Effect, so it is 0 or less.

| 2D + DM | Outcome |
|---|---|
| ≤2 | Ship lost in jumpspace or destroyed |
| 3-4 | Misjump 1D × 1D parsecs in a random direction; drive wrecked on emergence; lasting psychological risk |
| 5-6 | Misjump 2D parsecs, random direction; drive severely damaged (state `major`) |
| 7-8 | Misjump 1D parsecs, random direction |
| 9-10 | Arrives at the destination, duration ±1D days; drive needs D3 days of recalibration |
| 11-12 | Arrives at the destination, 100 × 2D diameters out |

**Random direction** (interpretation): pick a hex at the rolled distance uniformly from the ring of hexes at that distance. If the ring runs off the sector, keep the hex coordinates anyway and show "outside the mapped sector". The ship's `location.hex` becomes that hex, which may be empty.

**Outcome ≤2** doesn't delete the ship. It shows the result and asks the user what to do.

#### 1.7 House rule: jump sickness on every jump (`jumpSickness`)

**Status: house rule, the user's decision.** It isn't in the Companion. The Companion only makes Travellers sick on a Bad Jump (§1.4). Under this rule a normal jump can make them sick too, and how easily each Traveller gets sick is part of the character.

**The jump sickness number (TN).** Each character has a personal target number for every jump sickness check. It is rolled once, at the start of the campaign:

```
TN = 2D − DM(END) + DM(PSI)
```

- The DMs are the characteristic DMs ([02](02-crew-ship-dice.md#task-checks-core-p59-62); with `charDM`, §6.1) of the **scores**, not the current values. Damage doesn't change them.
- High END makes a Traveller hardier. Psionic talent makes them more sensitive to jumpspace.
- **No PSI characteristic** (the sheet has none) counts as DM 0. A recorded PSI of 0 has a DM of −3, which would make an untested character tougher than someone with no PSI score (interpretation 29, confirmed by the user).
- The TN is **stored and fixed**. It isn't worked out again when END or PSI change later. The referee can reroll it or type a value.
- The TN can be anything from −4 to 18. It isn't capped. A TN of 2 or less means only negative DMs can make that Traveller fail.
- **Record:** `jumpTN: { tn, roll, endDM, psiDM, at }` on the character. `roll` is the 2D, `at` the campaign time it was rolled. The roll is written to the roll log.
- **Sheet:** a "Jump sickness" box shows `TN 8+` with a "Roll" button while it's empty, and "Reroll" and edit controls once it's set. A character who needs a check before their TN is rolled is asked to roll it first, in the same dialog.

**The checks.** Every jump sickness check is an END check or an INT check against the Traveller's TN. The usual characteristic DM applies to the check as well, so END counts twice: once in the TN and once on the END check. That is intended.

**On a normal jump** (no Bad Jump), everyone aboard rolls twice:

1. **On entering jumpspace:** an END check and an INT check.
2. **On leaving jumpspace:** an END check and an INT check.

A failed check on a normal jump uses the §1.4 rows, but each check covers only its own moment (`sickConditions()`):

| Moment | Check failed | Condition added |
|---|---|---|
| Entry | END, Effect −1 to −5 | DM = the Effect, `physical`, for 2D hours from entry |
| Entry | END, Effect ≤ −6 | Incapacitated 2D × 30 minutes, then DM−6 `all` for 4D hours, from entry |
| Entry | INT, Effect −1 to −5 | DM−2 `mental` until emergence |
| Entry | INT, Effect ≤ −6 | As above, flagged "serious" |
| Emergence | END, Effect −1 to −5 | DM = the Effect, `physical`, for 2D hours from emergence |
| Emergence | END, Effect ≤ −6 | Incapacitated 2D × 30 minutes, then DM−6 `all` for 4D hours, from emergence |
| Emergence | INT, Effect −1 to −5 | DM−2 `mental` for 1D days from emergence |
| Emergence | INT, Effect ≤ −6 | As above, flagged "serious" |

These durations are the user's decision. Together they add up to the same windows as one failed Bad Jump check, so on a normal jump a Traveller has to fail twice to get what a Bad Jump gives for one failure.

**On a Bad or Very Bad Jump** (or a misjump), the normal entry and emergence checks are still made. A misjump counts as a Bad Jump here (no DM−2), and a Serious Misjump as a Very Bad Jump, as §1.6 says (confirmed by the user). On top of them, the §1.4 Bad Jump pair is rolled once, against the TN instead of 6+ and 10+, with §1.4's effects. A Very Bad Jump keeps its DM−2 on that pair. So a Bad Jump is always at least as risky as a normal one.

**Overlapping conditions.** Jump sickness conditions from the same jump don't add up: on each roll the worst active `physical` one and the worst active `mental` one apply (interpretation). Each condition's `source` is `jump sickness` and holds the jump's id, so the task dialog can find them.

**Passengers** have no sheets. Each one rolls a fresh TN of 2D (average characteristics, no PSI) for that jump, and only the number affected is reported, as in §1.4.

**Where it's rolled:**

- **With `jumpVariance` on:** the jump sequence's **Apply** step (§1.1) rolls the entry checks, the emergence checks and any Bad Jump pair together. It times each condition from the jump's start or end stamp.
- **With `jumpVariance` off:** after a successful Jump roll, its result offers **Roll entry sickness**. The ship stores `inJump: { at, dest }` until the user presses **Emergence** on the Ship view. That button rolls the emergence checks, clears `inJump`, and offers to set the ship's location to `dest`. A failed Jump roll (misjump) also offers the Bad Jump pair.

**Display.** The Crew view shows each character's TN, and an "in jump" badge while `inJump` is set. The roll log line names the moment, the check, the TN, the total and the Effect.

---


## Interpretations

- Positions use circular orbits with seeded phases. The books give no positions.
- The star mass shadow method scales WBH's 0.93 AU per solar mass linearly.
- The distance to a jump point assumes travel straight outward from the body that sets the limit.
- Skimming time uses the average of 2D minutes per pass (7 min).
- Water and ice refuelling times are left to the Referee.
- In sketch systems: the roles and orbits of secondary stars, the habitable-zone placement of the mainworld, and every world except the mainworld are invented.

### Companion rules

Numbered C1-C30 as in the original specification. All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28).

C1. **Very Bad Jump bands** 6-8 and 7-9 overlap in the book; read as 6-7 and 8-9 (§1.5). Confirmed by the user.
C2. **Very Bad Jump DM:** "the highest applicable" is read as numerically highest (§1.5).
C3. **Misjump direction:** uniform on the hex ring at the rolled distance (§1.6).
C4. **Bad Jump check assignment:** defaults to the higher characteristic DM on the Difficult check (§1.4).
C29. **Jump sickness house rule:** a missing PSI characteristic counts as DM 0 in the TN (§1.7). Confirmed by the user.
C30. **Jump sickness on a normal jump:** each check covers only its own moment, with the durations in `sickConditions()`. A Bad Jump adds the §1.4 pair to the normal checks rather than replacing them. Jump sickness conditions don't stack; the worst of each kind applies. Passengers roll a fresh 2D TN (§1.7). The effect table and "adds, not replaces" are confirmed by the user.
