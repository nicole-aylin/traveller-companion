# 7. World maps and the globe

Code: `js/worldmap.js` (the generator, drawing and globe) and `js/wmview.js` (the dialog).

**Opening a map:**

- from the map panel's **Mainworld map** button;
- from **World map** in the system travel dialog, for any terrestrial world or moon.

Belts, stations and gas giants have no world map.

**The dialog shows:**

- a flat icosahedral hex map, with hover or tap details for each hex;
- a biome legend with percentages;
- world facts and a list of cities;
- options:
  - **Hexes:** WBH method 1 or method 2.
  - **Hex grid:** on or off.
  - **Colour whole hexes:** fill each hex with its main biome instead of the detailed terrain.
- a **Globe** tab;
- **PNG** and **SVG** downloads.

Generated maps are cached in memory per seed and method (12 at most).

## Inputs

`worldParams()` builds the generator's parameters (P). It takes WBH physical detail where the body has it, and the hex's UWP (for the mainworld) or estimates otherwise. Every estimated item is listed under the map ("Estimated from the UWP: …").

| Parameter | From WBH detail | Estimate when missing |
|---|---|---|
| size | body size (S = 0.5) | UWP Size, or 6 |
| diamKm | `phys.diameter` | max(400, Size × 1,600) |
| atm, hyd | `phys.atm`, `phys.hyd` | UWP digits, or 0 |
| hydPct | `phys.hydPct` | Hydrographics × 10 (0-100) |
| pressure (bar) | `phys.pressure` | By Atmosphere: 0→0, 1→0.05, 2-3→0.2, 4-5→0.55, 6-7→1, 8-9→2, 13→5, 14→0.2, other→1 |
| greenhouse | `phys.greenhouse` | 0.5 × √pressure (WBH p.111) |
| albedo | `phys.albedo` | 0.3 |
| temp (mean, K) | `phys.temp` | 279 × (L × (1 − albedo) × (1 + greenhouse))^¼ / √AU, with L the luminosity at the body's orbit (`lumAt`); 288 if L is unknown |
| liquid | `phys.liquid` | H₂O if Hydrographics > 0 |
| tilt (°) | `phys.tilt` | Seeded: 2D ≤ 7 → 0-15°, otherwise 10-35° |
| locked | `phys.locked === 'star'` | No |
| plates | `phys.plates` | 4-10 (seeded), if the world has liquid water, Hydrographics > 0 and Size ≥ 4 |
| stress | `phys.stress` | 5 if it has plates, else 0 |
| dist | `phys.surfaceDist` (2D−2, WBH p.100) | 5 |
| life (biomass) | `phys.biomass` | 5 if Atmosphere 2-9, Hydrographics ≥ 1 and 250-330 K; else 0 |
| magma | `phys.magma` or `phys.molten`, or mean > 1,100 K | |
| gravity | `phys.gravity` | Size / 8 (minimum 0.1) |
| scaleHeight (km) | `phys.scaleHeight` | 8.5 / gravity |
| year (years) | the orbit period | 1 |
| pop, gov, law, tl, port | UWP (mainworld) or the secondary world's social data | 0 / none |
| pValue | `sys.social.p` | 5 for a mainworld, 3 for a secondary world |
| pcr | `social.pcr` | Seeded 1D, at least 1 at Population 9+ (WBH p.150); 0 if Population 0 |
| starDiam, au | the group's primary star and the body's AU | 1, 1 |

**Seed** = `world:<hex>:<body key>:<uwp>`. A seeded stream `params:<hex>:<body key>` gives the tilt, plates and PCR estimates.

## The net and the hex grid (WBH p.134-137)

**The icosahedron.** The world is projected onto an icosahedron of 20 triangles, unfolded into the usual strip: 5 northern triangles, 10 equatorial and 5 southern.

- With triangle side s and height h = s√3/2, the net is 5.5s wide and 3h tall.
- Upper vertices U(k) are at latitude atan(½) ≈ 26.57°, longitude 72k°. Lower vertices L(k) are at −26.57°, longitude 72k + 36°. The poles are (0,0,±1).
- Face k of each row, as net triangle → sphere triangle:
  - north: (ks+s/2, 0), (ks, h), ((k+1)s, h) → N, U(k), U(k+1)
  - equator, point down: (ks, h), ((k+1)s, h), (ks+s/2, 2h) → U(k), U(k+1), L(k)
  - equator, point up: (ks+s/2, 2h), ((k+1)s, h), ((k+1)s+s/2, 2h) → L(k), U(k+1), L(k+1)
  - south: (ks+s/2, 2h), ((k+1)s+s/2, 2h), ((k+1)s, 3h) → L(k), L(k+1), S
- A point inside a net triangle maps to the sphere by its barycentric coordinates: the weighted sum of the three vertices, normalised.

**Hex centres:**

- Each face holds a triangular lattice of N + 1 points per edge (barycentric i/N, j/N, (N−i−j)/N).
- **Method 1:** N = 7.
- **Method 2:** N = the world's Size, from 2 to 16 (1,000 km hexes).
- Points on shared edges are merged on the sphere (rounded to 4 decimals), giving 10N² + 2 hexes: 492 for method 1, matching the WBH's "about 490".
- **Hex width:** method 1 = diameter × π / 35 (five triangles of 7 hexes round the equator; about Size × 143 km); method 2 = diameter × π / (5N).
- **Neighbours:** cells closer than 1.45 × the spacing, where spacing = 63.435° / N (the arc of an icosahedron edge ÷ N).

**Tidally locked worlds** are turned sideways (WBH p.137): the sphere's "north pole" is the substellar point, so the bright side is at the top and the terminator runs along the equator.

## Terrain

All fields are functions of a unit vector v on the sphere.

1. **Domain warp:** each coordinate of v is shifted by 0.35 × fBm(v × 1.3 + offset, 3 octaves) of the warp noise, with offsets (5,0,0), (0,9,0) and (0,0,13). The result w is normalised.
2. **Continents:**
   - e = 0.6 × fBm(w × freq, 6 octaves) of the elevation noise.
   - freq = 2.5 − 0.14 × surface distribution.
   - Concentrated worlds (high distribution) get fewer, larger land or water bodies, as WBH p.100 describes.
3. **Plates** (when there are at least 2; at most 14):
   - Each plate has a random centre on the sphere, a lift between −0.08 and +0.08, and is continental if a random number is above hydPct/100 × 0.9 + 0.05.
   - Each pair of plates rolls 2D for its interaction (WBH p.137): 2-5 converging, 6-8 transversing, 9-12 diverging.
   - For each point, find the nearest plate a and the second nearest b by great-circle distance. The point gets the plate's base height: +0.28 if continental, −0.22 if oceanic, plus the lift.
   - **Boundary strength** = exp(−((d₂ − d₁) / 0.07)²).
   - **Stress amplitude** = clamp(log₁₀(1 + stress) / 2, 0.2, 1.2). Seismic stress drives mountain-building (WBH p.126).
   - **Boundary effects**, as boundary × stress amplitude ×:
     - converging: +0.55 if a is continental (mountain ranges); −0.25 if only b is continental (a trench before the continent); +0.32 if both are oceanic (island arcs);
     - diverging: −0.28 (rifts and mid-ocean trenches);
     - transversing: 0.1 × noise(w × 9) (broken fault country).
4. **Craters:** airless worlds with no plates (pressure < 0.1) get 40 craters.
   - Each has a random centre, radius r = random(0.03-0.22)^1.3 radians and depth d = 0.15-0.45.
   - With x = (angle from the centre) / r: inside (x < 1), −0.6 × d × (1 − x²); on the rim (1 ≤ x < 1.25), +0.3 × d × (1.25 − x).
5. **Sea level:**
   - Sample 5,000 Fibonacci points. On point i of n: z = 1 − (2i+1)/n, angle = i × π(3 − √5).
   - Sort their heights. Sea level is the height at the hydPct percentile (only if there is a liquid).
   - 0% puts it below everything; 100% above everything.
6. **Heights in km:**
   - land = (e − sea) / (max − sea) × hMax, with hMax = clamp(9 / √max(0.15, gravity), 4, 24) km (taller relief on low-gravity worlds);
   - sea floor = −(sea − e) / (sea − min) × 6 km.
7. **Mountains and peaks:**
   - The mountain line is the land-height percentile 1 − f; the peak line is 1 − f/3.
   - f = clamp(0.08 + 0.03 × log₁₀(1 + stress), 0.08, 0.16) with plates, or 0.06 without.

## Climate

### Temperature by latitude (WBH p.112-117)

- **Atmospheric factor:** af = 1 + pressure.
- **Seasonal factor:** tf = sin(tilt), using 180 − tilt for tilts over 90.
  - It is halved for a year under 0.1 years.
  - For a year over 2 years, it is increased by min(0.25, 0.01 × year), capped at 1.

**Zone luminosity adjustment**, at latitude L (absolute, degrees):

- **Tilt < 45°.** Tropical zone (L ≤ tilt): adj = sin(45° − tilt). Elsewhere: adj = sin(45° − L).
- **Tilt ≥ 45°.** Equatorial zone (L ≤ 90° − tilt): adj = sin(tilt − 45°). Arctic zone: adj = sin(45° − L).
- **Swing:** s = 0 in the tropical zone, tf elsewhere.
- **Luminosity modifiers:** mean = adj / af; high = (adj + s) / af; low = (adj − s) / af.

**Temperatures.** Each of the mean, high and low is:

```
T = max(3, T_mean_world × max(0, 1 + modifier)^¼) × altitude factor
```

This is the WBH latitude formula T = 279 × (L(1 + mod)(1 − a)(1 + g)/AU²)^¼ rewritten around the world's mean temperature. The 3 K floor is the cosmic background.

**Altitude** (WBH p.123): on land at height h km with scale height H:

```
pressure ratio  = exp(−h / H)
altitude factor = ((1 + g × √ratio) / (1 + g))^¼
```

So the greenhouse effect weakens with height, following √pressure.

### Tidally locked worlds (WBH p.120-122, simplified method)

Here "latitude" is the angle from the terminator: positive on the bright side, negative on the dark side.

- **Bright side:** rotation factor = min(1, angle / 15°), rising +0.2 per 3°.
- **Dark side:**
  - Twilight width = 1° × star diameter (Sol = 1) / AU. The sun's disc still shows that far past the terminator: factor 0.
  - Then three 6° bands, interpolated linearly: civil to −0.3, nautical to −0.6, astronomical to −1.0.
  - Beyond that: −1.
- **Modifier** = factor / af, the same for mean, high and low (no seasons).

### Moisture

- **Circulation:**
  - Normal worlds: 0.56 + 0.34 × cos(6 × latitude) − 0.12 × |lat|/90. This gives a wet equator, dry 30° belts, wetter 60° belts and dry poles.
  - Locked worlds: 0.45 + 0.5 × sin(angle) on the bright side, 0.25 on the dark side.
- **Inland drying:** smoothstep(0 → 0.45 × (max − sea)) of the height above sea level. It is 0 at sea.
- **Moisture:**
  ```
  moisture = (0.35 + 0.65 × min(1, liquid% / 60)) × circulation × (1 − 0.4 × inland)
             + 0.18 × fBm(v × 3, 3 octaves)
  ```
  - × 0.15 if there is no surface liquid;
  - × pressure/0.5 if the pressure is under 0.5 bar;
  - clamped to 0-1.

## Biomes

Tests are in order; the first match wins. Here T is the mean, Thi the summer high, moisture m, c = T − 273 (°C), and "water" means the liquid is water or water ice.

1. **Magma** surface, or T > 1,000 K: **Lava**.
2. **Below sea level:**
   - a non-water liquid: **Exotic sea**, coloured by the liquid;
   - water ice, or Thi < 271 K: **Sea ice**;
   - deeper than 2 km: **Deep ocean**;
   - otherwise: **Shallow sea**.
3. **Water world with Hydrographics > 0 and Thi ≤ 273 K:** **Ice sheet**, or **Snow-capped peaks** above the peak line. This is permanent ice, following WBH p.134.
4. **Above the peak line:** **Snow-capped peaks** if Thi < 273 K, otherwise **Mountains**.
5. **No native life:**
   - above the mountain line: **Mountains**;
   - T < 200 K on a water world: **Frozen rock**;
   - m > 0.15 or pressure > 0.1: **Dust plain**;
   - otherwise: **Barren rock**.
6. **Native life**, by temperature and moisture:

   | Mean | m above → biome |
   |---|---|
   | below −8 °C | 0.25 Tundra, else Cold desert |
   | −8 to 4 °C | 0.4 Boreal forest; 0.2 Tundra; else Cold desert |
   | 4 to 20 °C | 0.5 Temperate forest; 0.3 Grassland; 0.17 Steppe and scrub; else Desert |
   | 20 to 50 °C | 0.56 Rainforest; 0.32 Savanna; 0.18 Steppe and scrub; else Desert |
   | 50 °C and above | 0.5 Steppe and scrub; else Desert |

   Then, in order:
   - **Sparse life** (biomass ≤ 3): forests thin out. Boreal forest → Tundra, Rainforest → Savanna, Temperate forest → Grassland.
   - Below 3% of hMax, with m > 0.82 and 0-40 °C: **Wetland**.
   - Above the mountain line (unless ice or peak): **Mountains**.

**A hex's biome** is a majority vote. The centre counts twice; six points at 0.33 × spacing round it count once each. The hex keeps the centre's height, temperatures, moisture and latitude.

- A hex is ocean if its biome is a sea type.
- It is coastal if it is land with an ocean neighbour.

**Colours (RGB):**

| Biome | RGB | Biome | RGB |
|---|---|---|---|
| Deep ocean | 28,62,122 | Grassland | 134,168,86 |
| Shallow sea | 52,106,168 | Steppe and scrub | 178,170,108 |
| Sea ice | 210,226,238 | Desert | 214,186,128 |
| Exotic sea | 120,96,54 | Savanna | 176,170,82 |
| Ice sheet | 238,244,250 | Rainforest | 36,112,52 |
| Tundra | 150,160,138 | Wetland | 82,128,106 |
| Cold desert | 176,170,150 | Barren rock | 142,132,122 |
| Boreal forest | 62,104,78 | Dust plain | 182,160,132 |
| Temperate forest | 64,128,62 | Frozen rock | 196,200,206 |
| Mountains | 118,104,92 | Snow-capped peaks | 228,228,232 |
| Lava | 196,72,32 | | |

Exotic seas by liquid: CH₄ 116,84,46; C₂H₆ 104,78,44; NH₃ 72,120,128; SO₂ 150,140,70; H₂SO₄ 168,150,60; N₂ 120,130,150; HCl 120,140,90; HF 110,130,120.

## Rivers

There are no rivers if the world has no liquid, liquid covers ≤ 0% or ≥ 99%, or pressure < 0.05.

1. Take 7,000 Fibonacci points. Keep the land points that aren't ice or peaks and whose summer high is above 273 K (water worlds).
2. **Downhill neighbour:** the lowest point within 4.2° that is lower than this one. A latitude-longitude bucket grid (36 × 72) is used to find nearby points.
3. **Flow:** each point starts with its moisture. Points are processed from highest to lowest, each adding its flow to its downhill neighbour.
4. **Rivers:** every point with flow at or above max(the 93rd percentile of land flow, 3.5) is a river segment to its downhill neighbour. Width = 0.6 + 0.9 × ln(flow / threshold + 1).
5. A hex is a **river hex** if a river point lies within 0.6 × spacing of its centre.

## Cities and the starport (WBH p.150-153)

**Population** = P value × 10^Population.

**Urbanisation %** = 2D + DMs on the Urbanisation Percentage table (WBH p.151):

- PCR 0-2: −3 + PCR; PCR 7+: −6 + PCR;
- Size 0: +2;
- Population 8: +1; Population 9: +2 (minimum 18% + 1D); Population A+: +4 (minimum 50% + 1D);
- Government 0: −2;
- TL ≤ 3: −1. The book says minimal sustainable TL 0-3; the world's TL is used here (interpretation).

**Ranges by modified roll:**

| Roll | Urbanisation % |
|---|---|
| 0- | 0.5 |
| 1 | 1D |
| 2 | 6 + 1D |
| 3 | 12 + 1D |
| 4 | 18 + 1D |
| 5 | 22 + 2 × 1D + D2 |
| 6 | 34 + 2 × 1D + D2 |
| 7 | 46 + 2 × 1D + D2 |
| 8 | 58 + 2 × 1D + D2 |
| 9 | 70 + 2 × 1D + D2 |
| 10 | 84 + 1D |
| 11 | 90 + 1D |
| 12 | 96 + D3 |
| 13+ | 100 |

The DMs printed after the start of the next page (Law and TL) are not used (interpretation).

**Urban population** = total × urbanisation %.

**Major cities** (WBH p.152, cases 1-5):

| Case | Condition | Major cities | Their combined population |
|---|---|---|---|
| 1 | PCR 0 | 0 | 0 |
| 2 | Population ≤ 5, PCR 9 | 1 | the urban population |
| 3 | Population ≤ 5, PCR 1-8 | min(9 − PCR, Population) | the urban population |
| 4 | Population ≥ 6, PCR 9 | max(Population − 2D, 1) | the urban population |
| 5 | otherwise | max(1, ⌈2D − PCR + urban% × 20 / PCR⌉), using the urban fraction (0.39 for 39%) | ⌈PCR / (1D + 7) × urban population⌉ |

On a world with Population under 6, the count can't exceed its Population code.

**Placing cities:**

- At most the 10 largest are placed; WBH p.153 allows this.
- A world with a starport but no major city still gets one settlement, holding 5% of the population (capped at the urban population), so the starport has somewhere to be.
- **Hostile worlds:** Atmosphere 0, 1, 10, 11, 12, 15, 16+, or mean temperature above 330 K or below 240 K. Their cities are sealed habitats (domes).
- **Candidates:** land hexes (or every hex on a world with no land), excluding lava where possible.
- **Score on a normal world:**
  - comfort × 2, where comfort is 1 at 273-313 K, falling to 0 over 40 K below or 30 K above;
  - +0.7 if coastal, +0.6 if a river hex;
  - −height in km / 3;
  - −0.8 for ice, peaks, mountains or deserts;
  - + random(0-0.35).
- **Score on a hostile world:** 1 − |height| / 10, −0.3 on ice, + random(0-0.2).
- **Choosing:** take the best-scoring hexes that are at least 2.8 × spacing apart (1.9 × when there are more than 6 cities). If too few hexes qualify, fill with the next best regardless of spacing.
- **Sizes:** a rank-size (Zipf) split with exponent s = 0.6 + 0.1 × PCR. City k (from 0) gets major population × (1/(k+1)^s) / Σ over all major cities. The spread rule is an interpretation; the book's "chunk" method gives similar shapes.
- **Classes:** metropolis ≥ 10 million, city ≥ 1 million, town ≥ 100,000, otherwise settlement.
- **The largest city holds the starport**, if the world has a port other than X. It is drawn as a red square with the class letter.

## Drawing the flat map

**Terrain raster.** Drawn at triangle side s px:

- Every pixel inside the net maps to the sphere and gets its field: biome colour and height.
- **Hillshade on land:** brightness × clamp(1 − (∂h/∂x + ∂h/∂y) × 0.9 × s/100, 0.65, 1.3), with central differences in km per pixel. This lights slopes from the north-west.
- **Sea:** brightness × clamp(1 + depth(km)/14, 0.7, 1), so the deep ocean is darker.

The map uses s = 110 on screen and s = 220 for downloads.

**SVG overlay**, in the same coordinates:

- **Hexes:** flat-sided hexagons of circumradius (s/N)/√3 at each hex centre, clipped to its triangle. Outline only, or filled with the biome colour when "Colour whole hexes" is on. The hexes carry `data-cell` for hover and tap.
- **Rivers:** lines between river points, both projected to the net. Segments that jump across the net (more than 12 units between faces) are skipped.
- **Mountains:** a small Λ glyph on each mountain or peak hex.
- **Cities:** white discs (pale blue for sealed habitats). Radius by class: metropolis 0.42, city 0.32, town 0.24, settlement 0.17 × the hex radius. The starport is a red square of max(9, 0.8 × hex radius) px with its class letter.
- **Triangle edges.**

**Hover or tap a hex** to show its biome, latitude, height above or below sea level, mean/summer/winter temperature in K and °C, moisture %, river or coast, and city, population and starport.

**Downloads:**

- **SVG:** the terrain raster embedded as a PNG image, plus the vector overlay with inlined styles.
- **PNG:** that SVG drawn onto a canvas.
- Files are named `<world>_<hex>_map.svg` or `.png`.

## The globe

**Texture.** An equirectangular texture, 512 × 256, built once per map.

- Pixel (x, y) is latitude (0.5 − (y+0.5)/H) × π and longitude ((x+0.5)/W × 2 − 1) × π. So x = 0 is longitude −180°.
- Biome colours, with relief shading: × clamp(1 − (∂h/∂x + ∂h/∂y) × 1.2, 0.7, 1.25).
- Rivers are baked in as blue (60, 110, 175) pixels.

**Clouds.** A second 512 × 256 opacity texture:

- c = 0.5 + 0.5 × fBm(x × 2.5, y × 2.5, z × 6, 4 octaves) of the cloud noise. Stretching z gives banded weather.
- Opacity = clamp((c − (1 − cover)) × 3, 0, 0.85).
- **Cover** = clamp(0.12 + 0.05 × Hydrographics + (0.35 if Atmosphere ≥ 10), 0, 0.85). There are no clouds below 0.05 bar or at Atmosphere 0-1.

**Orthographic projection.** Each frame, for a canvas of size S (radius r = S/2 − 2), every pixel (x, y) in −1…1 with x² + y² ≤ 1:

```
z      = √(1 − x² − y²)
y₂     = y cos τ + z sin τ ;  z₂ = −y sin τ + z cos τ        (τ = view tilt: 0.3 rad, 0.9 for locked worlds)
lat    = asin(y₂) ;  lon = atan2(x, z₂) + λ₀                  (λ₀ = rotation)
u      = frac(lon / 2π + 0.5) ;  v = 0.5 − lat / π
colour = texture(u, v), blended with white (245, 247, 250) by the cloud opacity
light  = clamp(0.25 + 0.85 × (x, y, z)·L, 0.12, 1.1) × (0.85 + 0.15 z),  L = normalise(−0.5, 0.6, 0.62)
```

**City lights** are drawn on the visible side (depth > 0.05). Radius by class (metropolis 3, city 2, town 1.5, settlement 1) + 1 px. Pale yellow, or red for the starport city.

**Motion.** It spins at 0.35 rad/s while "Spin" is ticked, and dragging turns it (1 rad per 120 px). Animation stops when the dialog closes.

## Companion rules: environmental hazards

Traveller Companion environmental hazards (built 2026-12-28; code in `js/hazards.js`, `js/hazui.js`). The world map tooltip shows the terrain line and temperature bands from §10.5-10.6 when the `hazards` option is on.

### 10. Environmental hazards

Companion p.55-86. Option `hazards`, display only, plus a few tools.

There are three parts:

- **(a)** a **Hazards card** on the system panel for the mainworld, and in the WBH world list for every body. It is derived from data, and nothing is stored.
- **(b)** extra lines in the **world-map hex tooltip**;
- **(c)** **hazard tools**: preset dice dialogs on the Crew and Ship views.

#### 10.1 Gravity (p.55-60)

**Gravity type** (`GRAVITY_TYPES`). Use `phys.gravity` (G) when WBH data exists; otherwise use the Size code.

| Type | G | Size code |
|---|---|---|
| Microgravity | no significant gravity | 0 |
| Minimal | < 0.2 | 1-2 |
| Very low | 0.2-0.4 | 3-4 |
| Low | 0.4-0.7 | 5-6 |
| Standard | 0.7-1.4 | 7-8 |
| High | 1.4-1.8 | 9-10 |
| Extreme | > 1.8 | denser than usual for its size |

With WBH data, microgravity is G < 0.01 (interpretation: the book's example is 0.0004 G).

**Physical task DMs.** These are shown on the card for a Traveller used to 1 G. A character's new `homeG` field (default 1) changes the figures.

- **Microgravity:** DM−2 on physical actions without Athletics (dexterity) or Vacc Suit.
- **Below home gravity:** DM −1 per full 0.25 G difference. The DM improves by +1 per level of the character's best of Athletics (dexterity) or Vacc Suit, but not above 0.
- **Above home gravity, up to 1.8 G:** DM −1 per full 0.25 G difference.
- **Above 1.8 G, up to 2.5 G:** DM−4. **Above 2.5 G:** DM−8. Both are reduced by Profession (hostile environment) levels (interpretation: the book's "very high gravity" is read as the Extreme band).
- **High-g mishap:** any check with Effect ≤ −6 does 1D damage, ignoring armour (2D above 2.5 G).
- **High-g fatigue:** intense activity costs 2 effective END per round, recovered at 1 per round of rest. This is listed as text.

**Combat notes on the card:**

- Low and zero G: an attack without the Zero-G trait, or any melee attack, needs Athletics (dexterity) Average 8+, or the attack misses and the Traveller spins. Profession (hostile environment) can stand in.
- High G: projectile ranges are halved per G above 1; lasers are unaffected.

**Falling damage per 2 m** (`fallDamage()`, p.58). This replaces the Core rule while `hazards` is on (shown on the card; the tool rolls it).

| Gravity | Damage |
|---|---|
| Micro | none |
| Minimal | 1D−3 per 2 m |
| Very low | 1D−2 per 2 m |
| Low | 1D−1 per 2 m |
| Standard | 1D per 2 m |
| High (to 1.6 G) | 1D+2 per 2 m |
| Very high (to 2 G) | 1D+4 per 2 m |
| 3-4 G | 1D per metre |
| 5-6 G | 2D per metre |
| 7-8 G | 3D per metre |
| each further 2 G | +1D per metre |

- **Landing surface:** a yielding surface counts the distance −20%, and a very yielding one −40%.
- **Hazardous surfaces** add damage: rough +1D, sharp +2D, spikes +4D. Armour counts against this extra.

**Falling objects tool** (`FALL_OBJECTS`, p.59-60):

- **Damage per metre fallen:** light 1D, medium 2D, heavy 3D, very heavy 4D.
- **Gravity:** −1 per die in low gravity, +1 per die to 2 G, +1 more per die per further 2 G.
- **Vehicle-sized objects** do ×10 damage (modifiers ×10 too). **Starship-sized objects** do ×100.
- **Dodging:** Athletics (dexterity) Average 8+, DM−4 for a vehicle-sized object, DM−12 for a starship-sized one.
- **Rolling with the hit:** Athletics (dexterity) success means −1 damage per die.
- **Unseen falls:** an Average 8+ check with no DMs (LCK may stand in, §6.3). A failure takes dice equal to the negative Effect.

**Collisions:** 1D per Speed Band. Occupants of a vehicle take −1D for a normal vehicle, −2D for crash protection, −1D more with a harness and −2D more with a survival cocoon.

**Grav pong** (artificial gravity cut, then restored): Athletics (dexterity) Average 8+ to land well. A failure takes 1D, or D3 on a Difficult 10+ Athletics (dexterity) or Vacc Suit check.

#### 10.2 Atmosphere and pressure (p.61-66)

**Pressure class** (`PRESSURE_CLASS`), from the Atmosphere code:

| Code | Class |
|---|---|
| 0 | Vacuum (hard or partial) |
| 1 | Trace |
| 2-3 | Very thin |
| 4-5 | Thin |
| 6-7 | Standard |
| 8-9 | Dense |
| 10-13 (A-D) | Extremely dense |
| 15 (F), unusual | Superdense |

For codes A-C and F with WBH data, the class comes from `phys.pressure` instead (interpretation; WBH bar bands): < 0.001 vacuum, < 0.1 trace, < 0.43 very thin, < 0.71 thin, < 1.5 standard, < 2.5 dense, < 10 extremely dense, ≥ 10 superdense.

**The card shows:**

- the class name and a one-line paraphrase of its effect on people (p.61-62);
- the gear needed, as now;
- for very thin and thin: "altitude sickness until acclimatised";
- for extremely dense and above: "unsurvivable without pressure equipment; decompression takes hours" (p.65).

**Breath-holding tool** (p.62):

- Rounds of breath = END at moderate activity, ×2 if keeping still.
- Heavy activity uses D3 rounds' worth per round.
- After that, an Athletics (endurance) check each round. It starts at Simple and gets one level harder every other round, up to Formidable.
- On a failure the Traveller breathes in. Unbreathable gas or water does 1D per round.

**Decompression tool** (Ship view, p.63):

- **Explosive** (round 0): Vacc Suit or Athletics (dexterity) Average 8+ to hold on. A failure means 2D damage from striking something and a second check; if that fails too, 3D damage and a last chance; if that fails, out of the breach. Round 1 is partial vacuum, and round 2 onwards hard vacuum.
- **Rapid:** round 0 is noticed. Stage 1 normal for D3 rounds, stage 2 minimal pressure for D3, stage 3 partial vacuum for D3, then hard vacuum. The tool rolls and shows the timeline. The referee sees it; players don't need to (a "Hide from players" toggle).

**Vacuum exposure** (`vacuumDamageExpr()`, p.64-65):

| Protection | Hard vacuum | Partial vacuum | Minimal pressure |
|---|---|---|---|
| None | cumulative: 1D round 1, 2D round 2, … | 1D per round | after END minutes, −1 END per minute |
| Major breach | as above, −2 per die | 1D−2 per round | after END × 2 minutes, 1 per 90 s |
| Minor breach | as above, −4 per die | 1D−4 per round | after END × 3 minutes, 1 per 120 s |
| Slight exposure (seal fault) | — | — | 1 point after END minutes, repeated |

The hard-vacuum row follows the text (cumulative 1D per round), not the book's table (2D per round). This was the user's decision. At END 0 the Traveller is unconscious, and damage alternates between STR and DEX.

**Underwater note** (p.66), shown on water worlds and in the world-map sea tooltip:

- pressure +1 atm per 10 m (normal gravity);
- a typical starship is safe to 10 atm (about 100 m) and risks structural failure at 30;
- a modified ship is safe to about 300 m;
- weapons: firearms and lasers have 1/10 range (1/5 for specialised underwater weapons); close combat DM−4; plasma weapons do half damage to the user.

#### 10.3 Diseases, toxins and agents (p.67-74)

There's no generator: an "Exposure" tool records an agent and rolls for it.

- **Agent fields:** name, kind (biological, chemical, energy), delivery (contact, ingested, inhaled, injected), detection difficulty, resist difficulty (END check), delay, interval, effect (damage dice and/or characteristic loss).
- **Resisting:** an END check at the agent's difficulty. A positive Effect means unaffected; Effect 0 means carrier or delayed onset (check again at onset); a negative Effect means affected.
- **Ongoing effects:** a condition with `until` = the next interval, and a "Check again" button. Once a check succeeds, the condition ends (unless "persistent" is ticked).
- **Recovery:** temporary characteristic loss comes back at 1 point per week of rest. A daily Medic check, Average 8+, shortens the week by its Effect in days.
- **Protection:** a protected Traveller (sealed suit) isn't exposed.
- **Book agents:** the user can type in the sample agents from p.71-74. They aren't copied into the app.
- **Taints:** a WBH taint (`phys` taint subtype) offers its agent as a preset with the WBH severity and persistence (interpretation: WBH taint codes map to the resist difficulty).

#### 10.4 Starvation and thirst (p.75-76)

**A survival tracker on the character:** "short of food since" and "short of water since" stamps (§0.2), and "hot or dusty" and "some water" tick boxes. Days without food and hours without water are worked out from the clock. When an END check falls due (every 3 hours past 36), the Crew view prompts for it.

**Food** (1 kg a day needed):

- **Days 1 to END:** no harm.
- **Next 2 × END days:** no natural healing, DM−2 physical (a condition).
- **After that:** each day −1 to the higher of STR and END (random if equal). When one reaches 0 the Traveller collapses. Then the highest physical characteristic loses 1 a day until all are 0, and the Traveller dies.
- **Recovery:** if the Traveller eats well before stage 3, each good day takes one day off the clock (2-3 days with a medical diet). Lost points come back at 1 per week of good diet, shortened by the Effect of a Difficult 10+ Medic check.

**Water** (3 litres a day; ×2-3 when hot):

- **36 hours** without harm.
- **Then** an END check every 3 hours, Average 8+, with a cumulative DM −1 after the first check. It's Routine 6+ with some water, or Difficult 10+ in hot or dusty conditions. Each failure costs 1 END.
- **At END 0:** collapse, then −D3 per hour to the higher of STR and DEX until death.

#### 10.5 Temperature (p.77-78)

**Hypothermia and heatstroke bands** (`HYPOTHERMIA`, `HEATSTROKE`). Temperatures in °C = K − 273.

| Hypothermia | Check every | END check |
|---|---|---|
| 10 to 0 °C | 1 hour | Routine 6+ |
| −1 to −10 °C | 30 minutes | Average 8+ |
| −11 to −20 °C | 15 minutes | Difficult 10+ |
| −21 to −30 °C | 5 minutes | Very Difficult 12+ |
| −31 °C and below | 2 minutes | Formidable 14+ |

| Heatstroke | Check every | END check |
|---|---|---|
| 40-50 °C | 4 hours | Routine 6+ |
| 51-60 °C | 2 hours | Average 8+ |
| 61-70 °C | 1 hour | Difficult 10+ |
| 71-80 °C | 20 minutes | Very Difficult 12+ |
| over 80 °C | 1 minute | can't be tolerated |

Between 10 and 40 °C there is no danger (interpretation: the book's tables start at 10 °C and 40 °C).

- **Protection:** basic cold-weather or desert clothing counts as one band milder; excellent gear (arctic clothing, a reflective suit) as two bands milder. A sealed, climate-controlled suit is immune while it works.
- **The card** shows the band for the world's mean, its high and its low (`phys.temp`, `high`, `low`), with and without basic protection. A Core-only world uses the Core temperature description and shows "estimated".
- **The world-map tooltip** shows the band for the hex's mean, summer and winter temperatures.
- **The exposure tool** rolls END checks at the band's interval. Each failure is −1 END as a condition (`stat: 'END'`). At END 0, the Traveller loses D3 from the higher of STR and DEX per interval (hypothermia) or 1 per interval (heatstroke) until death.
- **Recovery:** D3 END per hour somewhere tolerable. If END reached 0, it takes medical care, and 1 point per characteristic per day of rest.

**Burns and contact with heat and cold** (`TEMP_DAMAGE`, p.77):

| Source | Damage |
|---|---|
| Lighter flame | 1 per round |
| Wood fire | 1D per round |
| Blowtorch | 2D per round |
| Steam, or a burning building | 1D per round |
| A jet of live steam, or a furnace | 3D |
| Molten metal or rock | 6D |
| Liquid CO₂ | 1D per round |
| Liquid nitrogen | 2D per round |
| Liquid hydrogen | 3D per round |

- Immersion triples the dice.
- Body armour counts at half Protection against fire and cryogenics. Natural armour, sealed suits and purpose-made armour count in full.

#### 10.6 Terrain and movement (p.79-84)

**Walking pace on easy ground:** 6 km per hour, or about 35 km per day marching with a load.

**Biome to terrain** (`BIOME_TERRAIN`, interpretation; the world map's biomes are app-defined, see [07](07-world-map.md#biomes)):

| World-map biome | Companion terrain | Speed (foot; off-road vehicle) | Hazard check |
|---|---|---|---|
| Grassland, Savanna | Open country | 100%; 100% | — |
| Steppe and scrub | Shrubland | 50%; 50% (5-10% hacking through) | — |
| Temperate forest, Boreal forest | Light forest / taiga | 50%; agile vehicles only | — |
| Rainforest | Dense forest / jungle | 25%; none | — |
| Tundra | Tundra | 50%; 50% | Faster: Routine 6+ Drive every 1D hours, DM −Speed Band |
| Cold desert | Dry arctic | 100%; 100% | Wind only |
| Desert | Sandy desert | 100%; 75% low ground pressure, 10% others (soft sand) | Very soft sand: Difficult 10+ Drive every 2D hours or stuck |
| Ice sheet, Sea ice | Sheet ice | grip aids 100%, else 10% | Without grip aids, above 10%: Difficult 10+ Drive (Survival on foot); with them, above 50%: Average 8+ |
| Mountains, Snow-capped peaks | Mountainous | climbing; 25% | — |
| Barren rock, Frozen rock (Atm ≤1) | Vacuum rocky / bedrock | 25% rocky, 75% bedrock | Suit damage risk |
| Dust plain | Regolith | 50% | Hidden dust pools and crevasses |
| Lava | — | impassable | — |
| Shallow sea, Deep ocean, Exotic sea | Aquatic | boats and swimmers only | Pressure (§10.2) |

- A hex next to a river or coast also notes "wetland possible: 75% on tracks or by boat, 25% wild".
- A road-only vehicle (no off-road capability) is limited to 25% of road speed anywhere off-road, before the terrain factor.
- Terrain factors multiply.
- A vehicle adapted to the terrain halves the movement penalty and can avoid mishaps with an Average 8+ vehicle skill check.

**Vehicle mishaps** (`VEHICLE_MISHAPS`, p.80): 2D + Speed Band − driver skill.

| Total | Mishap |
|---|---|
| ≤4 | Near miss |
| 5-6 | Stuck, with cosmetic damage; 2D person-hours to free |
| 7-8 | Minor component failure; Average 8+ Mechanic each hour to fix |
| 9-10 | Dead end; 1D hours to go round |
| 11-12 | Collision: 1D to all aboard, stuck, and a component failure |
| ≥13 | Crash: 2D to all aboard, immobilised |

**Cluttered airspace** (p.80):

- Lightly cluttered: Routine 6+ Flyer every 4D minutes. Cluttered: Average 8+ every 2D minutes. Both at DM −Speed Band.
- A failure rolls `AIRBORNE_HAZARDS`: 2D + Speed Band − skill, DM−2 if lightly cluttered.
  - ≤6: evasive manoeuvre.
  - 7-11: minor collision; Routine 6+ to keep control.
  - 12-14: 1D damage to the vehicle; Average 8+ to keep control.
  - ≥15: heavy damage, emergency landing; Difficult 10+ to keep control.
- An Enhanced or Advanced autopilot gets through safely at one Speed Band below cruising speed.

#### 10.7 Wind (p.85)

**A wind selector** on the Ship view's Manoeuvre and Land rolls: none, High, Storm, Hurricane, Hurricane plus. It gives DM −2, −4, −6 or −8 on Pilot and Flyer checks.

That DM is shifted by the current world's pressure class: very thin +3, thin +2, dense −2, superdense −4. The total is never above 0 (interpretation). Winged flight in a hurricane: "all but impossible".

#### 10.8 Landing in difficult terrain (p.85-86)

Two new ship rolls, shown when the ship is at a world.

**Find a landing site** (`STARSHIP_LANDING`):

- Electronics (sensors) (INT), Difficult 10+, taking 2D × 10 minutes. DM−2 per attempt after the first.
- Passive sensors only: Recon or Pilot, Very Difficult 12+, and the landing counts as a wilderness landing.
- Then roll 2D + Effect:

  | Total | Nearest suitable site |
  |---|---|
  | ≤0 | None within 100 km × Size |
  | 1-3 | Within 2D × 10 × Size km |
  | 4-7 | Within 2D × Size km |
  | 8-11 | Within 2D km |
  | 12-14 | 2D × 100 m away |
  | ≥15 | A few metres away |

  Size is the world's Size code, with a minimum of 1 (interpretation).
- Active sensors give the ship away. The result says so.

**Wilderness landing** (`WILDERNESS_LANDING`):

- Pilot (DEX), Difficult 10+, or Formidable 14+ in especially hazardous ground. Wind DMs from §10.7 apply.
- Then roll 2D + Effect:

  | Total | Landing | People (strapped / loose) | Ship |
  |---|---|---|---|
  | ≤0 | Crash; stuck | 3D / 6D | 8D per 100 tons |
  | 1-3 | Very rough; badly tilted, DM−4 to take off | 2D / 4D | 2D per 100 tons |
  | 4-7 | Rough; tilted, DM−2 to take off | 1D / 2D | — |
  | 8-11 | Bumpy but intact | — | — |
  | 12-14 | Normal | — | — |
  | ≥15 | Perfect | — | — |

- Ship damage per 100 tons = dice × ⌈tons ÷ 100⌉, taken off `hull.cur`. The take-off DM is stored as a ship condition `{ dm, note }`, which the next Manoeuvre or take-off roll uses and then clears.
- The dialog asks how many aboard are strapped in, then rolls damage for each character crew member.

---


## Interpretations

- **Elevation:** the WBH asks the Referee to draw continents. Here they come from noise plus plate boundaries, with sea level set by the hydrographic percentage.
- **Biomes and moisture:** the band and threshold values are design choices; the WBH has no biome table.
- **Seasonal swing:** the WBH computes high and low temperatures from many factors. The map uses the simpler per-latitude swing of ± sin(tilt) outside the tropics, adjusted for year length.
- **Unused WBH climate details:** latitude-band rotation effects, ocean currents and the full twilight-zone method.
- **Urbanisation:** see the DMs note above. City placement, spacing and the Zipf split are design choices.
- **Rivers:** steepest descent with moisture accumulation; the WBH leaves rivers to the Referee.

### Companion rules

Numbered C1-C30 as in the original specification. All are accepted as rulings (`campaign/HOUSE_RULES.md`, R-6, 2026-12-28).

C15. **Microgravity threshold** 0.01 G; "very high gravity" = above 1.8 G (§10.1).
C16. **Pressure classes** for codes A-C and F from WBH bar values (§10.2).
C17. **Taints mapped to agents** (§10.3).
C18. **No temperature danger** between 10 and 40 °C (§10.5).
C19. **Biome to terrain** mapping (§10.6).
C20. **Wind DM** capped at 0 after the atmosphere shift (§10.7).
C21. **Landing-site Size** minimum 1 (§10.8).
C23. **Hard vacuum** follows the text (cumulative 1D, 2D, 3D… per round), not the table's 2D per round (§10.2). User's decision.
