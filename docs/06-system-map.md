# 6. The system map

Code: `js/sysmap.js` (`groupSVG`, `openSystem`). The system map is the left half of the system travel dialog. The right half is the travel panel from [05-travel.md](05-travel.md).

## Layout

- One square SVG chart per star group: 560 px for the primary group, 300 px for each secondary group that holds worlds.
- Each chart is titled "Primary A" / "Primary Aab" or "Group B" and so on.
- The background is near-black (#0b0b0c) in both themes.

**Radial scale.** Each chart centres on its star(s). A world at Orbit# *o* is drawn at radius:

```
maxO = max(2, outermost world Orbit# + 0.6, and for the primary chart each secondary star's Orbit# (capped at 20) + 0.3)
k    = (size/2 − 26 − 18) / √maxO
R(o) = 18 + √max(0, o) × k
```

Orbit# is already roughly logarithmic in AU. Taking its square root as well keeps the crowded inner orbits apart when one world is far out.

## What is drawn, in order

1. **Habitable zone:** a ring from HZCO − 1 to HZCO + 1 (HZCO ± 0.1 below Orbit# 1), translucent green (`--hz-band`), at least 2 px wide. Its tooltip gives the Orbit# range.
2. **Star jump shadows:** for each star of the group, a translucent red disc. Its radius is R(Orbit# of the shadow radius in AU), using the shadow method chosen in the dialog ([05-travel.md](05-travel.md#jump-shadows-core-p157-wbh-p18)). Its tooltip gives the shadow in km and Orbit#.
3. **Orbits:** a thin circle per world. A planetoid belt is drawn as a 5 px dotted ring instead.
4. **The group's stars** at the centre. A companion pair is drawn 7 px each side of the centre.
   - Radius = clamp(6 + 4 × log₁₀(diameter), 5, 12) px; black holes are 6 px with an orange outline.
   - Colour by type: O #9bb0ff, B #aabfff, A #cad7ff, F #f8f7ff, G #fff1c9, K #ffd2a1, M #ffb46b. Brown dwarf #a0522d, white dwarf #e8eef8, neutron star or pulsar #9cf, black hole #111.
5. **Other stars** (primary chart only): each Close, Near or Far star on a dashed orbit at R(min(its Orbit#, maxO − 0.3)), at its current angle, labelled with its designation.
6. **Bodies** at their positions on the campaign date ([05-travel.md](05-travel.md#where-things-are-on-a-date)):
   - **Gas giants:** 6.5 px. Small giants #c9a46a, others #d9b27c.
   - **Terrestrials and moons:** 4.2 px; stations 3 px. Colour:
     - #d0603a if magma, molten or over 700 K;
     - #3f8f5a if it has open water (Hydrographics 3+, liquid water, 273 K+) and life;
     - #3b78c9 with open water and no life;
     - #c9d6e3 if colder than 230 K;
     - #a8957f otherwise.
   - **Rings:** an ellipse 3 px beyond the body, 2.6 : 1.
   - **Moons:** 1.6 px dots on rings at body radius + 4 + 2.6 × index px, at each moon's current angle. They are clickable.
   - **Labels:** the world's name without its group prefix. The mainworld gets its full name, a ★, a red outline and red label text.
   - **Belts:** labelled at the top of their ring, with an invisible 8 px click target there.
   - **Selection:** the selected body gets a white outline.

## Interaction

- Clicking a body, moon or belt selects it. The travel panel then shows that body's facts, jump point, distances and fuel.
- Changing the date or shadow method redraws everything and saves the setting.
- **Download SVG** joins all the charts side by side into one standalone SVG. It has a dark background, inlined styles and the habitable-zone colour fixed to #2f7d4a66. The file is named `<name>_<hex>_system.svg`.
- **World map** (for a terrestrial world or moon) opens the world map dialog ([07-world-map.md](07-world-map.md)).

## The facts card

For the selected body:

- name, kind, and whether it is the mainworld;
- for a moon: its planet, orbit radius and period in days;
- for a world: Orbit#, AU and km from its star group, and its year in Terran years;
- diameter and 100-diameter distance;
- mean temperature, atmosphere, hydrographics and gravity, where known;
- the settled UWP, if any.
