// Environmental hazards (Companion p.55-86) and UWP interpretation (Companion p.112-116, 126).
// Display rules: nothing here is stored and nothing draws random numbers except the tool helpers.

// ---------- 10.1 Gravity ----------
export const GRAVITY_TYPES = ['Microgravity', 'Minimal', 'Very low', 'Low', 'Standard', 'High', 'Extreme'];
export function gravityType({ g, size }) {
  if (g != null && isFinite(g)) {
    if (g < 0.01) return 'Microgravity'; // interpretation 15
    if (g < 0.2) return 'Minimal';
    if (g < 0.4) return 'Very low';
    if (g < 0.7) return 'Low';
    if (g <= 1.4) return 'Standard';
    if (g <= 1.8) return 'High';
    return 'Extreme';
  }
  const s = +size || 0;
  if (s <= 0) return 'Microgravity';
  if (s <= 2) return 'Minimal';
  if (s <= 4) return 'Very low';
  if (s <= 6) return 'Low';
  if (s <= 8) return 'Standard';
  return 'High';
}
// Rough G from a Size code when no WBH figure exists (Core: Size × 1,600 km, Terran density)
export const sizeG = size => (size > 0 ? size / 8 : 0);
// Physical task DM for someone used to homeG (default 1), with their best Athletics (dexterity) or Vacc Suit level and Profession (hostile environment)
export function gravityDM(g, homeG = 1, adapt = 0, hostile = 0) {
  if (g < 0.01) return { dm: adapt > 0 ? 0 : -2, note: 'Microgravity: DM−2 on physical actions without Athletics (dexterity) or Vacc Suit' };
  const diff = g - homeG;
  if (diff < 0) { const raw = -Math.floor(-diff / 0.25); return { dm: Math.min(0, raw + Math.max(0, adapt)), note: `Below home gravity: DM ${raw} (−1 per full 0.25 G), improved by Athletics (dexterity) or Vacc Suit, not above 0` }; }
  if (g <= 1.8) return { dm: -Math.floor(diff / 0.25), note: 'Above home gravity: DM −1 per full 0.25 G' };
  const base = g > 2.5 ? -8 : -4;
  return { dm: Math.min(0, base + Math.max(0, hostile)), note: `${g > 2.5 ? 'Above 2.5 G: DM−8' : 'Above 1.8 G: DM−4'}, reduced by Profession (hostile environment) (interpretation 15)` };
}
// Falling damage per 2 m (p.58), by gravity in G
export function fallDamage(g) {
  if (g < 0.01) return { per: 'none', expr: null, perMetre: false };
  if (g < 0.2) return { per: '1D−3 per 2 m', expr: '1D-3', perMetre: false };
  if (g < 0.4) return { per: '1D−2 per 2 m', expr: '1D-2', perMetre: false };
  if (g < 0.7) return { per: '1D−1 per 2 m', expr: '1D-1', perMetre: false };
  if (g <= 1.4) return { per: '1D per 2 m', expr: '1D', perMetre: false };
  if (g <= 1.6) return { per: '1D+2 per 2 m', expr: '1D+2', perMetre: false };
  if (g <= 2) return { per: '1D+4 per 2 m', expr: '1D+4', perMetre: false };
  const n = Math.max(1, Math.floor((g - 1) / 2)); // 3-4 G: 1D, 5-6 G: 2D, 7-8 G: 3D …
  return { per: `${n}D per metre`, expr: `${n}D`, perMetre: true };
}
export const FALL_SURFACES = { normal: [1, 0], yielding: [0.8, 0], very: [0.6, 0], rough: [1, 1], sharp: [1, 2], spikes: [1, 4] };
export const FALL_OBJECTS = { light: 1, medium: 2, heavy: 3, veryHeavy: 4 };

// ---------- 10.2 Atmosphere and pressure ----------
export const PRESSURE_CLASS = ['Vacuum', 'Trace', 'Very thin', 'Thin', 'Standard', 'Dense', 'Extremely dense', 'Superdense'];
export const PRESSURE_TEXT = {
  Vacuum: 'Hard vacuum knocks a person out in seconds and kills in a few minutes; partial vacuum kills about half as fast',
  Trace: 'Not breathable, but an unprotected person can function for a few minutes with an air supply',
  'Very thin': 'Supports breathing for a while only: nausea and dizziness build until the person cannot function',
  Thin: 'Tolerable once acclimatised; newcomers risk altitude sickness and tire quickly',
  Standard: 'Comfortable for most humans',
  Dense: 'Uncomfortable but breathable; humid dense air feels like drowning',
  'Extremely dense': 'Survivable only briefly, with careful compression, decompression and an air supply',
  Superdense: 'Totally unbreathable; the pressure itself does harm',
};
export function pressureClass(atm, bar) {
  if ([10, 11, 12, 15].includes(atm) && bar != null && isFinite(bar)) { // interpretation 16
    if (bar < 0.001) return 'Vacuum'; if (bar < 0.1) return 'Trace'; if (bar < 0.43) return 'Very thin'; if (bar < 0.71) return 'Thin';
    if (bar < 1.5) return 'Standard'; if (bar < 2.5) return 'Dense'; if (bar < 10) return 'Extremely dense'; return 'Superdense';
  }
  if (atm == null) return null;
  if (atm === 0) return 'Vacuum'; if (atm === 1) return 'Trace'; if (atm <= 3) return 'Very thin'; if (atm <= 5) return 'Thin';
  if (atm <= 7) return 'Standard'; if (atm <= 9) return 'Dense'; if (atm <= 13) return 'Extremely dense'; return 'Superdense';
}
// Vacuum exposure (p.64-65): hard vacuum follows the text, cumulative 1D, 2D, 3D… per round (interpretation 23, ruling R-1)
export const VACUUM_PROTECTION = { none: 0, major: 2, minor: 4 };
export function vacuumDamageExpr(kind, round, protection = 'none') {
  const p = VACUUM_PROTECTION[protection] || 0;
  if (kind === 'hard') return `${round}D${p ? '-' + p * round : ''}`;
  if (kind === 'partial') return `1D${p ? '-' + p : ''}`;
  return null;
}

// ---------- 10.5 Temperature (p.77-78) ----------
export const HYPOTHERMIA = [
  { lo: 0, hi: 10, every: '1 hour', diff: 6 }, { lo: -10, hi: -1, every: '30 minutes', diff: 8 }, { lo: -20, hi: -11, every: '15 minutes', diff: 10 },
  { lo: -30, hi: -21, every: '5 minutes', diff: 12 }, { lo: -Infinity, hi: -31, every: '2 minutes', diff: 14 },
];
export const HEATSTROKE = [
  { lo: 40, hi: 50, every: '4 hours', diff: 6 }, { lo: 51, hi: 60, every: '2 hours', diff: 8 }, { lo: 61, hi: 70, every: '1 hour', diff: 10 },
  { lo: 71, hi: 80, every: '20 minutes', diff: 12 }, { lo: 81, hi: Infinity, every: '1 minute', diff: null },
];
export const DIFF_NAMES = { 2: 'Simple', 4: 'Easy', 6: 'Routine', 8: 'Average', 10: 'Difficult', 12: 'Very Difficult', 14: 'Formidable', 16: 'Impossible' };
// Band for a temperature in K; milder = bands of protection (1 basic, 2 excellent). Between 10 and 40 °C: no danger (interpretation 18)
export function tempBand(K, milder = 0) {
  if (K == null || !isFinite(K)) return null;
  const C = Math.round(K - 273);
  if (C <= 10) {
    let i = HYPOTHERMIA.findIndex(b => C >= b.lo && C <= b.hi); if (i < 0) i = HYPOTHERMIA.length - 1;
    i -= milder; if (i < 0) return { kind: 'none', C, text: 'No danger' };
    const b = HYPOTHERMIA[i]; return { kind: 'cold', C, idx: i, ...b, text: `Hypothermia: END check ${DIFF_NAMES[b.diff]} ${b.diff}+ every ${b.every}` };
  }
  if (C >= 40) {
    let i = HEATSTROKE.findIndex(b => C >= b.lo && C <= b.hi); if (i < 0) i = HEATSTROKE.length - 1;
    i -= milder; if (i < 0) return { kind: 'none', C, text: 'No danger' };
    const b = HEATSTROKE[i]; return { kind: 'hot', C, idx: i, ...b, text: b.diff ? `Heatstroke: END check ${DIFF_NAMES[b.diff]} ${b.diff}+ every ${b.every}` : 'Heat cannot be tolerated' };
  }
  return { kind: 'none', C, text: 'No danger' };
}
export const TEMP_DAMAGE = [
  ['Lighter flame', '1', 'per round'], ['Wood fire', '1D', 'per round'], ['Blowtorch', '2D', 'per round'], ['Steam, or a burning building', '1D', 'per round'],
  ['Jet of live steam, or a furnace', '3D', ''], ['Molten metal or rock', '6D', ''], ['Liquid CO₂', '1D', 'per round'], ['Liquid nitrogen', '2D', 'per round'], ['Liquid hydrogen', '3D', 'per round'],
];

// ---------- 10.6 Terrain (p.79-84) ----------
export const BIOME_TERRAIN = { // interpretation 19; keys are worldmap.js biome keys
  grass: { t: 'Open country', foot: '100%', veh: '100%' }, savanna: { t: 'Open country', foot: '100%', veh: '100%' },
  steppe: { t: 'Shrubland', foot: '50%', veh: '50% (5-10% hacking through)' },
  forest: { t: 'Light forest', foot: '50%', veh: 'agile vehicles only' }, taiga: { t: 'Taiga', foot: '50%', veh: 'agile vehicles only' },
  jungle: { t: 'Dense forest / jungle', foot: '25%', veh: 'none' },
  tundra: { t: 'Tundra', foot: '50%', veh: '50%', hazard: 'Faster than 50%: Routine 6+ Drive every 1D hours, DM −Speed Band' },
  colddesert: { t: 'Dry arctic', foot: '100%', veh: '100%', hazard: 'Wind only' },
  desert: { t: 'Sandy desert', foot: '100%', veh: '75% low ground pressure, 10% others', hazard: 'Very soft sand: Difficult 10+ Drive every 2D hours or stuck' },
  ice: { t: 'Sheet ice', foot: 'grip aids 100%, else 10%', veh: 'grip aids 100%, else 10%', hazard: 'No grip aids above 10%: Difficult 10+ Drive (Survival on foot); with them above 50%: Average 8+' },
  seaice: { t: 'Sheet ice', foot: 'grip aids 100%, else 10%', veh: 'grip aids 100%, else 10%', hazard: 'No grip aids above 10%: Difficult 10+ Drive (Survival on foot); with them above 50%: Average 8+' },
  mountain: { t: 'Mountainous', foot: 'climbing', veh: '25%' }, peak: { t: 'Mountainous', foot: 'climbing', veh: '25%' },
  barren: { t: 'Vacuum rocky / bedrock', foot: '25% rocky, 75% bedrock', veh: '25% rocky, 75% bedrock', hazard: 'Risk of suit damage' },
  frost: { t: 'Vacuum rocky / bedrock', foot: '25% rocky, 75% bedrock', veh: '25% rocky, 75% bedrock', hazard: 'Risk of suit damage' },
  dust: { t: 'Regolith', foot: '50%', veh: '50%', hazard: 'Hidden dust pools and crevasses' },
  lava: { t: 'Lava', foot: 'impassable', veh: 'impassable' },
  wetland: { t: 'Wetland', foot: '75% on tracks or by boat, 25% wild', veh: '75% on tracks, 25% wild' },
  sea: { t: 'Aquatic', foot: 'swimmers only', veh: 'boats only', hazard: 'Pressure: +1 atm per 10 m' },
  deep: { t: 'Aquatic', foot: 'swimmers only', veh: 'boats only', hazard: 'Pressure: +1 atm per 10 m' },
  exotic: { t: 'Aquatic (exotic liquid)', foot: 'swimmers only', veh: 'boats only', hazard: 'Pressure, and the liquid itself' },
};
export const VEHICLE_MISHAPS = [
  { max: 4, text: 'Near miss' }, { max: 6, text: 'Stuck, cosmetic damage; 2D person-hours to free' },
  { max: 8, text: 'Minor component failure; Average 8+ Mechanic each hour to fix' }, { max: 10, text: 'Dead end; 1D hours to go round' },
  { max: 12, text: 'Collision: 1D to all aboard, stuck, and a component failure' }, { max: Infinity, text: 'Crash: 2D to all aboard, immobilised' },
];
export const AIRBORNE_HAZARDS = [
  { max: 6, text: 'Evasive manoeuvre' }, { max: 11, text: 'Minor collision; Routine 6+ to keep control' },
  { max: 14, text: '1D damage to the vehicle; Average 8+ to keep control' }, { max: Infinity, text: 'Heavy damage, emergency landing; Difficult 10+ to keep control' },
];
export const bandRow = (table, t) => table.find(r => t <= r.max);

// ---------- 10.7 Wind (p.85) ----------
export const WIND = { none: ['No wind', 0], high: ['High wind', -2], storm: ['Storm', -4], hurricane: ['Hurricane', -6], hurricanePlus: ['Hurricane plus', -8] };
const WIND_SHIFT = { 'Very thin': 3, Thin: 2, Dense: -2, Superdense: -4 };
export function windDM(level, pclass) {
  const base = WIND[level]?.[1] || 0;
  if (!base) return 0;
  return Math.min(0, base + (WIND_SHIFT[pclass] || 0)); // interpretation 20
}

// ---------- 10.8 Landing (p.85-86) ----------
export const STARSHIP_LANDING = [
  { max: 0, text: s => `No suitable site within ${100 * s} km` }, { max: 3, text: s => `Nearest site within 2D × ${10 * s} km` },
  { max: 7, text: s => `Nearest site within 2D × ${s} km` }, { max: 11, text: () => 'Nearest site within 2D km' },
  { max: 14, text: () => 'A site 2D × 100 m away' }, { max: Infinity, text: () => 'A site a few metres away' },
];
export const WILDERNESS_LANDING = [
  { max: 0, text: 'Crash; the ship is stuck', strapped: '3D', loose: '6D', ship: 8, dm: 0 },
  { max: 3, text: 'Very rough; badly tilted, DM−4 to take off', strapped: '2D', loose: '4D', ship: 2, dm: -4 },
  { max: 7, text: 'Rough; tilted, DM−2 to take off', strapped: '1D', loose: '2D', ship: 0, dm: -2 },
  { max: 11, text: 'Bumpy but intact' }, { max: 14, text: 'Normal landing' }, { max: Infinity, text: 'Perfect landing' },
];

// ---------- 11. UWP interpretation ----------
// The three Hs (interpretation 22): first match wins
export function threeHs(u, { zone, temp } = {}) {
  if (!u) return null;
  const A = u.atm, H = u.hyd;
  const labels = [];
  if (A <= 3) labels.push('Rockball');
  if (A === 10 || A === 15) labels.push('Exotic');
  if ([4, 7, 9].includes(A)) labels.push('Tainted');
  if (H === 0 && A >= 2) labels.push('Desert');
  if (H === 10) labels.push('Water world');
  let cls;
  if (A === 11 || A === 12 || zone === 'R') cls = 'Hostile';
  else if ([5, 6, 8].includes(A) && H >= 3 && H <= 9) cls = 'Habitable';
  else if ([4, 7, 9].includes(A) && H >= 3 && H <= 9) cls = 'Borderline';
  else cls = 'Hazard';
  let downgraded = false;
  if (cls === 'Habitable' && temp != null) {
    const b = tempBand(temp);
    if (b && ((b.kind === 'cold' && b.diff >= 8) || b.kind === 'hot')) { cls = 'Borderline'; downgraded = true; }
  }
  return { cls, labels: cls === 'Hazard' || cls === 'Borderline' ? labels : [], downgraded };
}
export const UWP_FLAVOUR = {
  port: {
    A: 'Shipbuilding and a huge volume of traffic; almost anything a visitor needs',
    B: 'Skilled repairs and regular services; a good place to refit',
    C: 'Fuel and some maintenance; repairs may take a while',
    D: 'Fuel and supplies, little else',
    E: 'A safe place to land, and not much more',
    X: 'No port: whatever a ship needs, it brings',
  },
  cls: {
    Habitable: 'People can live here without special equipment',
    Borderline: 'Livable with some help: filters, respirators or protection from the climate',
    Hazard: 'Unprotected people are at risk; life depends on equipment or careful choice of place',
    Hostile: 'The environment kills the unprotected; every settlement is a sealed habitat',
  },
  labels: {
    Rockball: 'Little or no air: a ball of rock, with any settlement under domes or underground',
    Exotic: 'An unbreathable atmosphere that needs an air supply but not a pressure suit',
    Tainted: 'The air is breathable only through a filter',
    Desert: 'No standing water: every drop is precious',
    'Water world': 'Almost no land: islands, floating or seabed cities',
  },
};
export function uwpNotes(u, { codes = [], zone, temp } = {}) {
  if (!u) return [];
  const out = [];
  const h = threeHs(u, { zone, temp });
  if (UWP_FLAVOUR.port[u.port]) out.push(['Starport', UWP_FLAVOUR.port[u.port]]);
  out.push([h.cls, UWP_FLAVOUR.cls[h.cls] + (h.downgraded ? ' (temperatures make an otherwise green world harsh)' : '')]);
  for (const l of h.labels) out.push([l, UWP_FLAVOUR.labels[l]]);
  if (u.pop > 0) {
    if (h.cls === 'Habitable') out.push(['Settlement', 'Major cities with fringe areas between them, where society and technology vary; outback homesteads may differ from the capital']);
    else if (h.cls === 'Hostile' || h.labels.includes('Rockball')) out.push(['Settlement', codes.some(c => ['In', 'As', 'Na'].includes(c)) && u.pop >= 5 ? 'A resource world: many spread-out sites as well as a few large settlements (interpretation)' : 'A few large settlements, usually near the starport']);
    else out.push(['Settlement', h.labels.includes('Water world') ? 'People gather on islands or in seabed cities' : (u.atm >= 10 || u.atm <= 3) ? 'People gather where living is easiest: highland or canyon "islands"' : 'People gather where living or life support is easiest']);
    out.push(['Economy', u.pop >= 7 ? 'A significant economy on the interstellar scale' : 'A local economy']);
    if (u.tl >= 9 && u.pop <= 3) out.push(['Technology', 'High technology is probably imported or provided by an offworld benefactor']);
    else if (u.pop >= 6 && (u.gov === 0 || u.gov === 7)) out.push(['Technology', 'Technology may vary widely between regions']);
    else out.push(['Technology', 'Starport and capital at the listed TL; less outside the cities']);
    if (u.tl >= 10) out.push(['Transport', 'Grav and orbital craft carry much of the traffic']);
    else if (u.tl >= 5) out.push(['Transport', 'Rail, road and sea links between cities']);
    if (u.law >= 8) out.push(['Law', 'Travel outside the cities may be restricted']);
  }
  return out;
}
