# 4. The WBH system wizard

The Create view builds a full star system with the World Builder's Handbook (WBH, May 2024 printing). It runs as nine steps plus a review. Each step:

- changes the system object;
- returns a **log**: every roll, DM and formula with its page number;
- shows editable results.

Lines in the log that start with `§` open a collapsible section for one world. Interpretations are marked "interpretation" in the log and listed in [../DECISIONS.md](../DECISIONS.md).

**Drafts and saving:**

- A draft (`drafts/<hex>`) keeps the system, the logs, which steps are done, the rule options and any Ask Claude answers.
- Re-running a step marks later steps as stale.
- Editing a result (a star type, a world's size, the mainworld's UWP digits and so on) recomputes what depends on it.
- Saving writes the system record: name, UWP, bases, codes, PBG and stars come from `summarise()`, plus `wbh: sys` with the full object.

**Rule options** (`RULE_DEFAULTS`):

| Option | Default | Effect |
|---|---|---|
| `unusual` | off | Use the "Unusual" column for star types |
| `variance` | on | ±20% variance on star mass and diameter (p.19) |
| `keepUWP` | on | When detailing a hex that already has a UWP, keep its mainworld digits |
| `peculiar` | detail | Peculiar primary results (p.16): use them as rolled and detail them, or reroll |
| `dimStar` | on | Optional rule 2 (p.38): very dim close pairs keep their own planets |
| `hill` | off | The alternate Hill-sphere method for allowable orbits (p.40-41) |
| `runaway` | on | Runaway greenhouse check (p.97-98) |
| `youngO2` | off | Reduced oxygen on young worlds (p.81) |
| `outerHyd` | off | Outer-system hydrographics (p.101) |

Planned options for a Hybrid (WBH + First In) mode and a realism mode are specified in [09-hybrid-realism.md](09-hybrid-realism.md). They are not built yet.

## Shared maths

- **Orbit# to AU** (p.26). Linear interpolation in the table `ORBIT_AU` = [0, 0.4, 0.7, 1.0, 1.6, 2.8, 5.2, 10, 20, 40, 77, 154, 308, 615, 1230, 2500, 4900, 9800, 19500, 39500, 78700] for Orbit# 0-20. AU to Orbit# is the inverse.
- **Orbital period** (years) = √(AU³ / M), where M is the mass in solar masses of everything inside the orbit (`massAt`).
- **Luminosity** = D² × (T / 5772)⁴, with D the diameter (Sol = 1) and T the temperature in K.
- **HZCO** (habitable zone centre orbit) = the Orbit# of √L AU, where L is the luminosity the group's worlds see (`lumAt`; stars inside the orbit add for the primary group).
- **Habitable zone** = HZCO ± 1 Orbit#, or ± 0.1 below Orbit# 1.
- **Effective deviation from the HZCO** (`effDev`, p.94-95). Counts Orbit#s, with steps below Orbit# 1 counted in tenths:
  - both at or above Orbit# 1: orbit − HZCO;
  - both below 1: (orbit − HZCO) × 10;
  - HZCO below 1 and orbit above: (1 − HZCO) × 10 + (orbit − 1);
  - otherwise: −((HZCO − 1) + (1 − orbit) × 10).
- **Eccentricity** (p.27): a 2D + DM roll on the eccentricity table, then the table's fine roll. System-wide DMs come from `systemEccDM` (young systems, p.224-225).

## Step 1: primary star (p.14-22, 219-231)

1. Roll the star type on the Star Type Determination table (p.15).
   - Use the "Unusual" column if that option is on.
   - Peculiar results (black hole, pulsar, neutron star, nebula, protostar, star cluster, anomaly) are generated in detail or rerolled.
   - Then roll the class and subtype.
2. **Physical values** (`starPhysics`, p.19, 39). Interpolate mass, diameter, temperature and MAO (minimum allowable orbit) from the tables by type, subtype and class.
   - With variance on, multiply mass and diameter each by (1 + (2D−7) × 0.04).
   - Protostars instead take mass × (1 + (2D−2)/20) and diameter × (1 + (2D−2)/10) (p.224).
   - Then compute luminosity.
3. **Special objects** (`specialPhysics`, p.226-228).
   - White dwarfs cool with age.
   - Brown dwarfs get an L/T/Y subtype from their mass.
   - Neutron stars, pulsars and black holes get their masses.
   - A nebula or cluster adds flags that later steps read.
4. **Age** (`stepAge`, p.21-22).
   - Main-sequence lifespan = 10 / M^2.5 Gyr.
   - Large stars: lifespan × d100/100.
   - Subgiants and giants add their subgiant and giant phases.
   - Protostars: 10 Myr ÷ 2d10.
   - Dead stars: a progenitor and its final age, plus a remnant age.
   - Star clusters take the cluster's age.

## Step 2: other stars (p.23-31)

- **Presence.** Each possible star (the primary's companion, and Close, Near and Far secondaries) is present on 2D ≥ 10, with the table's DMs.
- **Type.** Each is rolled on the Non-Primary table, then the "Other" column where told to. A sibling gets subtype +1D.
- **Orbit and eccentricity** (p.25-28):
  - A companion orbits at 1D/10 + (2D−7)/100 Orbit# (at least 0.01), or at 1D × MAO for a giant primary.
  - Close stars sit at max(0.5, 1D−1), Near at 1D+5 and Far at 1D+11, each + (d10−5)/10, at least 0.5.
  - Eccentricity is rolled with DM+2.
  - A giant primary can't have a Close star.
  - Each Close, Near and Far star may have its own companion (2D 10+).
- **Dead companions** whose progenitor couldn't have died yet get a heavier progenitor (see DECISIONS).
- **Designations** (p.25). Star groups are lettered A, B, C… in order of orbit. A star with a companion becomes Xa, and the companion Xb.
- **Orbit groups** (`groups`). One group per non-companion star, labelled `A`, or `Aab` when it has a companion. Each group holds the total mass and luminosity and the larger MAO.

## Step 3: number of worlds (p.36-38, 227-229)

- **Gas giants:** present on 2D ≤ 9 (with DMs). Quantity from the table.
- **Planetoid belts:** present on 2D ≥ 8. Quantity from the table.
- **Terrestrial planets:** 2D−2. A result under 3 becomes D3+2; otherwise add D3−1.
- **Special cases:**
  - Dead stars: a surviving system needs 8+ (a natural 12 always). Terrestrial planets are then 1D−2 minus post-stellar losses.
  - Brown dwarf primaries and young or primordial systems change the DMs (p.225-229).

## Step 4: orbits and placement (p.38-52)

1. **Allowable orbits** for each group (`allowable`, p.38-41).
   - The range runs from the MAO (or, for a close pair, 0.5 + the companion's eccentricity, plus the bigger MAO if that is over 0.2) out to the limits set by the other stars.
   - The bands near each secondary star are removed.
   - With the Hill option, each group's range comes from its Hill sphere instead.
2. **Allocation.** Worlds are shared among the groups in proportion to their available orbits (p.44).
3. **Baseline number** = 2D + DMs (p.45):
   - companion −2;
   - class Ia, Ib or II +3, III +2, IV +1, VI −1;
   - post-stellar −2;
   - total worlds: under 6 −4, 6-9 −3, 10-12 −2, 13-15 −1, 16-17 0, 18-20 +1, more +2;
   - −1 per secondary group.
4. **Empty orbits:** 2D, 10+ gives (roll − 9). **Anomalous orbits:** the same roll.
5. **Baseline Orbit#** for the primary group (p.46-47). v is a fresh 2D; n is the number of worlds in the group.
   - **In the habitable zone** (1 ≤ baseline number ≤ n): HZCO + (v−7)/10, or /100 if HZCO < 1.
   - **Cold system** (baseline number < 1): HZCO − bn + (v−2)/10, or HZCO − bn/10 + (v−2)/100 below Orbit# 1. At least MAO + 0.01.
   - **Hot system** (baseline number > n): x = HZCO − bn + n. If x ≥ 1, x + (v−7)/5; otherwise HZCO − bn/10 + n/10 + (v−7)/50. If that falls at or below the MAO, use max(HZCO − 0.1, MAO + 0.01n).
   - A baseline in an unavailable band moves to the nearest allowed edge (± 0.05).
6. **Spread** = (baseline − MAO) / max(1, baseline number).
   - It is capped at span / (n + number of groups) if the outermost orbit would pass Orbit# 20, or in a cold system.
   - Secondary groups use max(min(system spread, (top − MAO)/(n+1)), (top − MAO)/(n+1)).
   - The minimum is 0.005.
7. **Place the slots.** Start at the MAO. Each next orbit = previous + spread + (2D−7) × spread/10.
   - The baseline-numbered slot is set to the baseline orbit exactly.
   - Orbits that land in a gap skip past it.
   - Orbits past the top are pulled back inside.
   - Each orbit is at least 0.005 beyond the last.
8. **Anomalous orbits** (p.50), 2D: ≤7 random, 8 eccentric, 9 inclined, 10-11 retrograde, 12 trojan.
   - Each sits at 2D−2 + d10/10, clamped from the MAO to 20. A trojan copies a random slot's orbit.
   - Each adds a world: a terrestrial planet, or a belt once there are 13 terrestrials.
9. **Fill the slots** at random: empty orbits first (never anomalous ones), then gas giants, then belts; the rest are terrestrial (p.51).
10. **Eccentricity** for each non-empty slot.
    - DMs: the system DM; −1 for an orbit under 1 in a system older than 1 Gyr; +5 for eccentric anomalies, +2 for other anomalies.
    - Belts have eccentricity 0.
    - Then work out the period.

## Step 5: sizes, moons and rings (p.54-78)

**Terrestrial size** (p.54) and **gas giant size** (p.55).

- Gas giant classes are GS small, GM medium and GL large.
- Diameter and mass are in Terran units; gravity is computed from them.
- Young systems cap the largest size by age (p.225).

**Significant moons** (p.55-57). Roll the count per world, then each moon's size. Size R is a ring; a GS moon is a small gas giant.

**Dimensions** (`bodyDims`, p.69-71):

- Diameter is a random point in the Size's band (Size × 1,600 km ± its span).
- Composition and density come from 2D rolls.
- gravity = density × D / 12,742.
- mass = density × (D / 12,742)³ Earth masses.
- Escape velocity is computed from the mass and diameter.

**Moon orbits** (`moonOrbits`, p.75-78):

```
Hill sphere (AU) = AU × (1 − e) × ∛(M⊕ × 0.000003 / (3 × M☉))
Hill sphere (PD) = Hill AU × 149,597,870.9 / planet diameter (km)
limit = Hill PD / 2;  MOR (moon orbit range) = min(⌊limit⌋ − 2, 200 + number of moons)
```

- **Little room:**
  - With limit < 1.5 PD, the first moon becomes a ring and the rest are lost.
  - Under 0.5 PD, nothing survives.
  - A chosen mainworld moon is always kept.
- **Zone and distance.** Roll 1D (+1 if MOR < 60):

  | 1D | Zone | Distance (PD) | Eccentricity DM |
  |---|---|---|---|
  | 1-3 | Inner | (2D−2) × MOR/60 + 2 | −1 |
  | 4-5 | Middle | (2D−2) × MOR/30 + MOR/6 + 3 | +1 |
  | 6+ | Outer | (2D−2) × MOR/20 + MOR/2 + 4 | +4 |

  - A distance past the MOR is "beyond": eccentricity DM +6, and retrograde gets +2.
  - Retrograde on 2D ≥ 10.
  - With MOR < 1, the moon sits at max(1.5, 0.8 × limit) PD.
- **Orbit:** km = PD × planet diameter. Period (hours) = 0.176927 × √((PD × D / 1600)³ / M⊕).
- **Rings:** centre 0.4 + 2D/8 PD, width 3D/100 + 0.07 PD.

## Step 6: mainworld candidates (p.47, 59, 79-80)

- **Candidates:** every terrestrial world or moon (not gas giants, small gas giant moons or belts) whose effective deviation from its group's HZCO is within ±1.
- **Quick values for each:**
  - Atmosphere 2D−7+Size (0 below Size 2).
  - Temperature category from the raw temperature roll (`rawTempRoll`, set by the deviation) plus the atmosphere DM.
  - Hydrographics 2D−7+Atmosphere + DMs.
- **Suggestion:** the candidate with the highest score:
  - +5 for Atmosphere 4-9;
  - +4 for Temperate, +1 for Cold or Hot;
  - +2 for Hydrographics 2-8;
  - +1 for Size 5-9.

  The user may pick any body instead.
- **No candidates:** the mainworld is, in order, the largest terrestrial planet, the largest moon, a belt, or a Size 0 station at the HZCO (interpretation).

## Step 7: physical detail (p.79-147)

These rules run for every world and moon, moons before their planets.

- **Magma surfaces** (p.225): in very young systems a world stays molten until (Size−2)² + 2 Myr.
- **Atmosphere** (p.79-99):
  - Basic roll: 2D−7+Size, with the young-system DMs.
  - Outside the habitable zone, use the non-HZ table by deviation (p.94-96).
  - Bodies below Size 2 get Atmosphere 0.
  - **Runaway greenhouse** (p.97-98): a hot world in the habitable zone rolls 2D + age; 12+ becomes boiling.
  - **Pressure:** within the code's range (p.80).
  - **Oxygen fraction** = (1D + DM)/20 + (2D−7)/100. A partial pressure outside 0.1-0.5 bar changes the code and adds a taint (p.81).
  - **Subtypes, gas mixes and taints:** exotic, corrosive and insidious subtypes and gas mixes (p.87-93), and taints (p.82-86).
  - **Scale height** = 8.5 km / gravity.
  - **Safe altitude or depth** for codes D and E: scale height × ln(pressure / safe pressure) (p.83-84).
- **Hydrographics** (p.99-103):
  - 2D−7+Atmosphere + DMs by temperature category (`hydDM`).
  - Surface liquid % within the code's band.
  - The liquid is water if the temperature is 273-373 K and the atmosphere is not exotic; otherwise chosen by abundance (`chooseLiquid`). Below every melting point it is water ice.
  - Surface distribution 2D−2 (p.100).
- **Rotation and tilt** (p.103-105):
  - Day = (2D−2) × size factor + 2 + 1D + an age term, in hours.
  - Axial tilt from 2D on the tilt table.
  - The sidereal and solar day follow from the year.
- **Tidal lock** (p.106-108). Roll only the strongest case: planet to star, moon to planet, or planet to moon. Results include 1:1 locks, 3:2 locks and slowed rotation.
- **Albedo and greenhouse** (p.110-111): albedo from the surface, atmosphere and liquid. Greenhouse factor = 0.5 × √pressure, with adjustments for some atmosphere types.
- **Mean temperature** (p.111):
  ```
  T = 279 × ( L × (1 − albedo) × (1 + greenhouse) / AU² )^¼
  ```
  Then:
  - internal heat raises it: T = (T⁴ + stress⁴)^¼, with stress counted at no more than 1,500 (p.126);
  - interpretation floors: runaway worlds at least 354 K, corrosive and insidious D and E at least 500 K, magma at least 1,500 K, nothing below 3 K.
- **High and low temperatures** (p.112-115):
  - variance = tilt + rotation + geography factors, ÷ atmospheric factor (1 + pressure);
  - high and low are the temperatures at the orbit's near and far distances with luminosity ± variance.
- **Seismic stress** (p.125-127): residual (Size − age-based term)², plus tidal stress (from tides of star, planet and moons) and tidal heating. Tidal heating is capped at 1,000.
  - Tectonic plates come from the stress, Size and Hydrographics.
- **Life** (p.127-131):
  - Biomass 2D + DMs (atmosphere, liquid, age, temperature).
  - Biocomplexity 2D−7 + biomass.
  - Sophonts 2D + biocomplexity − 7 (13+ current).
  - Biodiversity 2D−7 + (biomass + biocomplexity)/2.
  - Compatibility 2D − biocomplexity/2.
  - Worlds outside the habitable zone share one system-wide 2D check (DECISIONS).
- **Resources:** 2D−7 + Size DMs. **Habitability:** 10 + DMs. **Minimum sustainable TL** (p.131-133).
- **Belts** (p.72-75):
  - span = spread × 2D/10 Orbit#s;
  - composition (metallic, silicate, carbonaceous);
  - bulk = 1D + 2 − age/2 + c/10 (interpretation);
  - resources 2D−7 + bulk + m/10 − c/10;
  - significant bodies.
- **Gas giants:** albedo 0.05 + 2D × 0.05; cloud-top temperature (p.110-111).

The mainworld's detail is copied to `sys.mw` (`syncMain`). A gas giant mainworld shows Size 0, Atmosphere 0 and Hydrographics 0 in its UWP.

## Step 8: mainworld society (p.148-209; Core p.252-261)

- **Population** 2D−2 (+ DM). **P value** from the D3:D3 table (p.149). Total = P × 10^Population.
- **Government** 2D−7 + Population. **Law** 2D−7 + Government.
- **Starport** 2D + DMs, then classes (p.194).
- **Tech level** 1D + the Core TL DMs. The log warns when the TL is below the minimum sustainable TL.
- **Bases** on 2D against the starport's targets.
- **Population concentration rating (PCR)** 1D + DMs (p.150-153). Population under 6 can become PCR 9.
- **Culture profile** DXUS-CPEM (p.182-187).
- **UWP and trade codes.**

## Step 9: other settled worlds (p.155-197)

- **Population limit** = mainworld Population − 1D, rolled once per system.
- **Each other body** rolls 1D: 5-6 means unsettled; otherwise Population = min(roll, limit). A body whose minimum sustainable TL is above the mainworld's TL stays empty.
- **Government.** By default, under the mainworld's authority (case 1).
  - If the mainworld is balkanised, a world is independent on 1D 4+ (interpretation), using case 2: 2D−7 + Population.
- **Classification:** colony, farm, freeport, military base, mine, penal colony or research base.
- **Law, TL** (at least the minimum sustainable TL), **spaceport** (Y, H, G or F, with a description) and **culture.**

## Review

The review step shows:

- the whole system as a table of bodies: orbit, AU, type, size, UWP or physical summary, and habitable-zone class;
- flags (nebula, cluster, protostar, primordial…);
- every log;
- Ask Claude prompts for descriptions.

**Save** writes the system to the map. From the saved hex, the map panel opens the system map, travel and world maps (documents 5-7).
