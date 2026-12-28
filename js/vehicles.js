// Vehicles (Mongoose 2e Core p.136-148 with the Vehicle Handbook's general rules, VH p.3-4):
// presets, speed bands and trips, attacks on and from vehicles, critical hits and sustained damage,
// collisions, repair, maintenance, detection and used-vehicle quirks.
// Rules only: no DOM. Every die goes through `rx`, so tests can force results (setRoller).
// Documented in app/docs/15-vehicles.md.
import * as store from './store.js';
import { rollExpr } from './dice.js';
import { parseUWP } from './rules.js';
import { now } from './campaign.js';
import { addHours, stampCmp, stampStr } from './travel.js';

// "1Dn" picks 1..n; everything else is a dice expression
const real = expr => { const m = /^1D(\d+)$/.exec(expr); return m ? 1 + Math.floor(Math.random() * +m[1]) : rollExpr(expr)?.total ?? 0; };
let rx = real;
export const setRoller = f => { rx = f || real; };
export const roll = expr => rx(expr);
export function check(mod, target) {
  const nat = rx('2D'); const total = nat + mod; const effect = total - target;
  const outcome = effect <= -6 ? 'Exceptional failure' : effect <= -2 ? 'Failure' : effect === -1 ? 'Marginal failure' : effect === 0 ? 'Marginal success' : effect <= 5 ? 'Success' : 'Exceptional success';
  return { nat, total, effect, success: effect >= 0, outcome, target, mod };
}
const uid = () => Math.random().toString(36).slice(2, 9);
const r1 = n => Math.round(n * 10) / 10;

// ---------- speed bands (Core p.136) ----------
// [name, low km/h, high km/h]; Hypersonic has no top
export const SPEED_BANDS = [['Stopped', 0, 0], ['Idle', 1, 20], ['Very Slow', 20, 50], ['Slow', 50, 100], ['Medium', 100, 200], ['High', 200, 300],
  ['Fast', 300, 500], ['Very Fast', 500, 800], ['Subsonic', 800, 1200], ['Supersonic', 1200, 6000], ['Hypersonic', 6000, null]];
export const bandName = n => SPEED_BANDS[Math.max(0, Math.min(10, Math.round(+n || 0)))][0];
// Trip speed: the middle of the band (interpretation V1); Hypersonic uses its floor
export const bandKmh = n => { const [, lo, hi] = SPEED_BANDS[Math.max(0, Math.min(10, Math.round(+n || 0)))]; return hi == null ? lo : (lo + hi) / 2; };

// ---------- skills and equipment grades (VH p.47, 51-54) ----------
export const VEHICLE_SKILLS = ['Drive (wheel)', 'Drive (track)', 'Drive (walker)', 'Drive (hovercraft)', 'Drive (mole)', 'Flyer (grav)', 'Flyer (wing)', 'Flyer (rotor)', 'Flyer (airship)', 'Flyer (ornithopter)',
  'Seafarer (personal)', 'Seafarer (ocean ships)', 'Seafarer (sail)', 'Seafarer (submarine)'];
// 'Drive (wheel)' → { name: 'Drive', spec: 'Wheel' }, as the roll dialog names them
export function skillParts(skill) {
  const m = /^([A-Za-z ]+?)\s*\(([^)]+)\)$/.exec(skill || '');
  if (!m) return { name: skill || '', spec: '' };
  return { name: m[1], spec: m[2].replace(/\b\w/g, c => c.toUpperCase()) };
}
export const isGround = v => /^Drive/.test(v.skill || '');
export const isGrav = v => v.skill === 'Flyer (grav)';
export const isAircraft = v => /^Flyer/.test(v.skill || '') && !isGrav(v);
export const AUTOPILOT = { basic: 0, improved: 1, enhanced: 2, advanced: 3 };          // skill level (VH p.47)
export const COMMS = { basic: 50, improved: 500, advanced: 1000 };                      // km (VH p.51); ×10 per "increased range"
export const NAV = { basic: 1, improved: 2, advanced: 4 };                              // Navigation DM (VH p.52)
export const SENSORS = { basic: { dm: 0, km: 1 }, improved: { dm: 1, km: 5 }, advanced: { dm: 2, km: 25 } }; // VH p.54
export const TRAITS = { open: 'Open vehicle', afv: 'AFV', atv: 'ATV', offroad: 'Off-roader', tracked: 'Tracked', aquatic: 'Aquatic drive' };
export const MOUNTS = { turret: 'Turret', front: 'Front', rear: 'Rear', left: 'Left', right: 'Right' };
export const FACINGS = ['front', 'rear', 'sides', 'roof', 'floor'];

// ---------- presets (Core p.137, 144-148), transcribed from the page images ----------
const w = (name, mount, damage, range, traits, mag = null, magCost = null) => ({ name, mount, damage, range, traits, mag, magMax: mag, magCost });
const eq = (x = {}) => ({ autopilot: null, comms: null, nav: null, sensors: null, computer: '', lifeSupport: '', other: '', ...x });
export const VEHICLE_PRESETS = {
  groundcar: { name: 'Ground car', page: 'Core p.137', tl: 8, skill: 'Drive (wheel)', agility: 0, speed: 4, cruise: 3, range: 400, cruiseRange: 600, crew: 1, passengers: 3, cargo: 0.5, hull: 12, shipping: 3, cost: 6500,
    armour: [2, 2, 2], traits: [], equipment: eq({ nav: NAV.basic, other: 'Entertainment system' }) },
  airraft: { name: 'Air/raft', page: 'Core p.144', tl: 8, skill: 'Flyer (grav)', agility: 1, speed: 5, cruise: 4, range: 1000, cruiseRange: 1500, crew: 1, passengers: 5, cargo: 0.25, hull: 16, shipping: 4, cost: 250000,
    armour: [10, 10, 10], traits: ['open'], equipment: eq({ autopilot: AUTOPILOT.improved, comms: COMMS.improved, computer: 'Computer/1', nav: NAV.basic, sensors: SENSORS.basic }) },
  airraftCargo: { name: 'Air/raft (cargo)', page: 'Core p.144', tl: 8, skill: 'Flyer (grav)', agility: 1, speed: 5, cruise: 4, range: 1000, cruiseRange: 1500, crew: 1, passengers: 0, cargo: 1.5, hull: 16, shipping: 4, cost: 250000,
    armour: [10, 10, 10], traits: ['open'], equipment: eq({ autopilot: AUTOPILOT.improved, comms: COMMS.improved, computer: 'Computer/1', nav: NAV.basic, sensors: SENSORS.basic }) },
  atv: { name: 'ATV', page: 'Core p.144', tl: 12, skill: 'Drive (wheel)', agility: -2, speed: 5, cruise: 4, range: 600, cruiseRange: 900, crew: 1, passengers: 7, cargo: 2.5, hull: 60, shipping: 10, cost: 155000,
    armour: [6, 6, 6], traits: ['atv', 'aquatic'], equipment: eq({ comms: COMMS.improved, nav: NAV.improved, sensors: SENSORS.improved, computer: 'Computer/1', lifeSupport: 'Short term', other: 'Small turret (empty)' }) },
  atvTracked: { name: 'ATV (tracked)', page: 'Core p.144', tl: 12, skill: 'Drive (track)', agility: -2, speed: 4, cruise: 3, range: 600, cruiseRange: 900, crew: 1, passengers: 7, cargo: 2.5, hull: 60, shipping: 10, cost: 175000,
    armour: [6, 6, 6], traits: ['atv', 'aquatic', 'tracked'], equipment: eq({ comms: COMMS.improved, nav: NAV.improved, sensors: SENSORS.improved, computer: 'Computer/1', lifeSupport: 'Short term', other: 'Small turret (empty)' }) },
  brutus: { name: 'Brutus heavy cargo truck', page: 'Core p.145', tl: 10, skill: 'Drive (wheel)', agility: -2, speed: 4, cruise: 3, range: 500, cruiseRange: 750, crew: 1, passengers: 2, cargo: 12.5, hull: 180, shipping: 40, cost: 241000,
    armour: [8, 8, 8], traits: [], equipment: eq({ comms: COMMS.improved, nav: NAV.improved, other: 'Camouflage (basic), crane (medium)' }) },
  lifter: { name: 'Cargo lifter', page: 'Core p.145', tl: 8, skill: 'Drive (walker)', agility: 0, speed: 3, cruise: 2, range: 150, cruiseRange: 225, crew: 1, passengers: 0, cargo: 0.25, hull: 12, shipping: 3, cost: 70000,
    armour: [2, 2, 2], traits: [], equipment: eq({ comms: COMMS.improved, other: 'Manipulator arms. Sealed version +Cr70,000: short-term life support and vacuum protection, no cargo' }) },
  gbike: { name: 'G/bike', page: 'Core p.146', tl: 12, skill: 'Flyer (grav)', agility: 3, speed: 7, cruise: 6, range: 3000, cruiseRange: 4500, crew: 1, passengers: 0, cargo: 0, hull: 2, shipping: 0.5, cost: 46000,
    armour: [4, 4, 4], traits: [], equipment: eq({ comms: COMMS.improved, nav: NAV.improved, sensors: SENSORS.improved }) },
  gracer: { name: 'G/racer', page: 'Core p.146', tl: 9, skill: 'Flyer (grav)', agility: 2, speed: 8, cruise: 7, range: 2000, cruiseRange: 3000, crew: 1, passengers: 1, cargo: 0, hull: 4, shipping: 3, cost: 300000,
    armour: [3, 3, 3], traits: [], equipment: eq({ comms: COMMS.improved, computer: 'Computer/1', sensors: SENSORS.basic, other: 'Endurance version: no navigator, range 2,500 (3,750). Vacuum protection +Cr30,000' }) },
  gecko: { name: 'Gecko all-terrain assault vehicle', page: 'Core p.147', tl: 7, skill: 'Drive (wheel)', agility: 0, speed: 5, cruise: 4, range: 300, cruiseRange: 450, crew: 2, passengers: 3, cargo: 0, hull: 18, shipping: 4.5, cost: 42450,
    armour: [12, 12, 12], traits: [], equipment: eq({ comms: COMMS.basic * 10, other: 'Camouflage (improved); semi-enclosed' }),
    weapons: [w('Twin light autocannon', 'front', '6D+6', 1, 'Auto 3', 500, 2000)] },
  gunskiff: { name: 'Gunskiff', page: 'Core p.147', tl: 10, skill: 'Flyer (grav)', agility: -1, speed: 3, cruise: 2, range: 1000, cruiseRange: 1500, crew: 2, passengers: 4, cargo: 0, hull: 30, shipping: 10, cost: 313750,
    armour: [3, 3, 3], traits: ['open'], equipment: eq({ autopilot: AUTOPILOT.basic, comms: COMMS.improved, other: 'Carries 1 ton of cargo instead of passengers' }),
    weapons: [w('Laser cannon', 'front', '1DD', 2.5, 'AP 10')] },
  landyacht: { name: 'Personal land yacht', page: 'Core p.148', tl: 3, skill: 'Drive (wheel)', agility: -1, speed: 2, cruise: 1, range: null, cruiseRange: null, crew: 1, passengers: 1, cargo: 0, hull: 2, shipping: 1, cost: 600,
    armour: [1, 1, 1], traits: [], equipment: eq({ other: 'Wind powered: no fuel' }) },
  gcarrier: { name: 'G/carrier', page: 'Core p.148', tl: 15, skill: 'Flyer (grav)', agility: -1, speed: 6, cruise: 5, range: 5000, cruiseRange: 7500, crew: 2, passengers: 8, cargo: 0.75, hull: 90, shipping: 15, cost: 11580000,
    armour: [120, 100, 80], traits: ['afv'], equipment: eq({ comms: COMMS.advanced, computer: 'Computer/5', nav: NAV.advanced, sensors: SENSORS.advanced, other: 'Autopilot (grade not given)' }),
    weapons: [w('Fusion gun', 'turret', '3DD', 5, 'AP 20, Blast 20, Radiation')] },
};

export const BLANK = () => ({ name: 'New vehicle', model: '', tl: 8, skill: 'Drive (wheel)', agility: 0, speed: 4, cruise: 3, range: 400, cruiseRange: 600, rangeLeft: 600,
  crew: 1, passengers: 0, cargo: 0, hull: { max: 10, cur: 10 }, armour: { front: 2, rear: 2, sides: 2 }, shipping: 2, cost: 0, traits: [],
  equipment: eq(), weapons: [], critHits: [], sustained: 0, location: {}, driver: '', quirks: [], notes: '' });

export function fromPreset(key) {
  const p = VEHICLE_PRESETS[key]; if (!p) return BLANK();
  const [front, rear, sides] = p.armour;
  return { ...BLANK(), name: p.name, model: p.name, preset: key, tl: p.tl, skill: p.skill, agility: p.agility, speed: p.speed, cruise: p.cruise, range: p.range, cruiseRange: p.cruiseRange,
    rangeLeft: p.cruiseRange, crew: p.crew, passengers: p.passengers, cargo: p.cargo, hull: { max: p.hull, cur: p.hull }, armour: { front, rear, sides }, shipping: p.shipping, cost: p.cost,
    traits: [...p.traits], equipment: JSON.parse(JSON.stringify(p.equipment)), weapons: JSON.parse(JSON.stringify(p.weapons || [])), notes: p.page };
}
// Defaults the record leaves out (§1)
export const cruiseOf = v => (v.cruise === '' || v.cruise == null ? Math.max(0, (+v.speed || 0) - 1) : +v.cruise);
export const cruiseRangeOf = v => (v.range == null || v.range === '' ? null : v.cruiseRange === '' || v.cruiseRange == null ? Math.round(+v.range * 1.5) : +v.cruiseRange);
export const rangeLeftOf = v => (cruiseRangeOf(v) == null ? null : v.rangeLeft === '' || v.rangeLeft == null ? cruiseRangeOf(v) : +v.rangeLeft);
export const hasTrait = (v, t) => (v.traits || []).includes(t);
// Shipping tons aboard a ship: over 30 tons may ship at half, minimum 30 (VH p.3)
export const shipTons = v => { const t = +v.shipping || 0; return v.halfShip && t > 30 ? Math.max(30, t / 2) : t; };
// Vehicles carried by a ship, and the tons they take from its cargo space (interpretation V6)
export const carried = shipId => store.all('vehicles').filter(v => v.location?.shipId === shipId);
export const cargoTons = shipId => r1(carried(shipId).filter(v => !v.inBay).reduce((t, v) => t + shipTons(v), 0));
// Maintenance: 0.5% of the cost a month, ammunition not included (VH p.3)
export const maintMonthly = v => Math.round((+v.cost || 0) * 0.005);
export const carriedMaint = shipId => carried(shipId).reduce((t, v) => t + maintMonthly(v), 0);

// ---------- critical hits (Core p.140-141) ----------
export const VEHICLE_CRIT_LOCATION = [null, null, 'Fuel', 'Fuel', 'Power Plant', 'Weapon', 'Armour', 'Hull', 'Cargo', 'Occupants', 'Drive System', 'Systems', 'Systems'];
export const LOCATIONS = ['Fuel', 'Power Plant', 'Weapon', 'Armour', 'Hull', 'Cargo', 'Occupants', 'Drive System', 'Systems'];
export const VEHICLE_CRIT_EFFECTS = {
  Fuel: ['Fuel leak: dry in 2D hours', 'Fuel leak: dry in 1D hours', 'Fuel leak: dry in 1D minutes', 'Fuel leak: dry in 1D rounds', 'Fuel explodes; Hull Severity +1', 'Fuel explodes; Hull Severity +1D'],
  'Power Plant': ['Speed −1 band', 'Speed −D3 bands', 'Speed −1D bands', 'Speed 0', 'Speed 0; Hull Severity +1', 'Speed 0; Hull Severity +1D'],
  Weapon: ['A random weapon DM−2', 'A random weapon disabled', 'A random weapon destroyed', 'A random weapon explodes; Hull Severity +1', 'A random weapon explodes; Hull Severity +1', 'A random weapon explodes; Hull Severity +1'],
  Armour: ['Armour −1 on the facing', 'Armour −1D on the facing', 'Armour −1D on the facing', 'Armour −2D on the facing', 'Armour −2D on the facing; Hull Severity +1', 'Armour −2D on the facing; Hull Severity +1'],
  Hull: ['1D damage', '2D damage', '3D damage; watercraft take on water', '4D damage; watercraft sink in 1D hours', '5D damage; watercraft sink in 1D minutes', '6D damage; watercraft sink in D3 rounds'],
  Cargo: ['10% of the cargo destroyed', '1D × 10% of the cargo destroyed', '2D × 10% of the cargo destroyed', 'All cargo destroyed', 'All cargo destroyed; Hull Severity +1', 'All cargo destroyed; Hull Severity +1'],
  Occupants: ['One occupant takes 1D damage', 'One occupant takes 2D damage', 'D3 occupants take 2D damage each', '1D occupants take 2D damage each', '1D occupants take 3D damage each', 'All occupants take 4D damage each'],
  'Drive System': ['Control DM−1', 'Control DM−2, speed −1 band', 'Control DM−3, speed −D3 bands', 'Control DM−4, speed −1D bands', 'Speed 0', 'Speed 0; Hull Severity +1'],
  Systems: ['Comms, sensors and computer DM−2', 'One system lost (comms, sensors or computer)', 'One system lost', 'One system lost', 'Hull Severity +1', 'Hull Severity +1'],
};
const HULL_BUMP = { Fuel: [0, 0, 0, 0, 1, '1D'], 'Power Plant': [0, 0, 0, 0, 1, '1D'], Weapon: [0, 0, 0, 1, 1, 1], Armour: [0, 0, 0, 0, 1, 1], Cargo: [0, 0, 0, 0, 1, 1], 'Drive System': [0, 0, 0, 0, 0, 1], Systems: [0, 0, 0, 0, 1, 1] };
export const DRIVE_DM = [0, -1, -2, -3, -4, 0, 0];

export const severityFor = effect => Math.max(0, (+effect || 0) - 5);
export const hits = v => (Array.isArray(v.critHits) ? v.critHits : []);
export const hitAt = (v, loc) => hits(v).find(h => h.loc === loc);
export const juryOn = (h, t = now()) => !!(h?.jury?.until && stampCmp(t, h.jury.until) < 0);
export const active = (h, t = now()) => !!h && !juryOn(h, t);
export const wrecked = v => (+v.hull?.max || 0) > 0 && (+v.hull.cur || 0) <= 0;
export const armourBase = (v, f) => {
  const a = v.armour || {};
  if (f === 'roof') return v.armourRoof !== '' && v.armourRoof != null ? +v.armourRoof : Math.floor((+a.sides || 0) / 2);
  if (f === 'floor') return v.armourFloor !== '' && v.armourFloor != null ? +v.armourFloor : Math.floor((+a.rear || 0) / 2);
  return +a[f] || 0;
};
export function hasLocation(v, loc) {
  if (loc === 'Weapon') return (v.weapons || []).length > 0;
  if (loc === 'Cargo') return (+v.cargo || 0) > 0;
  if (loc === 'Armour') return ['front', 'rear', 'sides'].some(f => armourBase(v, f) > 0);
  if (loc === 'Fuel') return v.range != null && v.range !== '';
  return true;
}
export function rollLocation(v) {
  for (let i = 0; i < 200; i++) { const loc = VEHICLE_CRIT_LOCATION[rx('2D')]; if (loc && hasLocation(v, loc)) return loc; }
  return 'Hull';
}
export function stackSeverity(old, sev) {
  if (!old) return { sev: Math.min(6, Math.max(1, sev)), extra: false };
  if (old >= 6) return { sev: 6, extra: true };
  return { sev: Math.min(6, Math.max(sev, old + 1)), extra: false };
}
export const thresholds = v => { const max = +v.hull?.max || 0; if (!max) return 0; return Math.floor(((max - Math.max(0, +v.hull.cur || 0)) * 10) / max + 1e-9); };

function damageHull(v, n, log, why) {
  n = Math.max(0, Math.round(n)); if (!n) return;
  v.hull = v.hull || { max: 0, cur: 0 };
  const before = +v.hull.cur || 0; v.hull.cur = Math.max(0, before - n);
  log.push(`${why}: ${n} damage, Hull ${before} → ${v.hull.cur}`);
  if (v.hull.cur <= 0 && before > 0) log.push('Hull 0: the vehicle is wrecked (Core p.140)');
}
export function hitLocation(v, loc, sev, source, log, { facing = 'front', at = now() } = {}) {
  v.critHits = hits(v);
  let h = hitAt(v, loc);
  const st = stackSeverity(h?.sev || 0, sev);
  if (st.extra) { log.push(`${loc} is already at Severity 6: 6D extra damage instead (Core p.140)`); damageHull(v, rx('6D'), log, `${loc} hit at Severity 6`); return h; }
  const old = h?.sev || 0;
  if (!h) { h = { id: uid(), loc, sev: st.sev, at, source, jury: null, destroyed: [], tries: 0 }; v.critHits.push(h); }
  else { h.sev = st.sev; h.at = at; h.source = source; h.jury = null; h.tries = 0; }
  log.push(`Critical hit: ${loc} Severity ${st.sev}${old ? ` (was ${old}; stacking, Core p.140)` : ''} (${source}): ${effectText(v, h)}`);
  if (st.sev !== old) applyEffect(v, h, log, facing);
  return h;
}
function bumpHull(v, n, log) {
  const by = typeof n === 'string' ? rx(n) : n; if (!by) return;
  v.critHits = hits(v);
  let h = hitAt(v, 'Hull');
  if (h && h.sev >= 6) { log.push('Hull is already at Severity 6: 6D extra damage'); damageHull(v, rx('6D'), log, 'Hull Severity 6'); return; }
  const sev = Math.min(6, (h?.sev || 0) + by);
  if (!h) { h = { id: uid(), loc: 'Hull', sev, at: now(), source: 'combat', jury: null, destroyed: [], tries: 0 }; v.critHits.push(h); } else { h.sev = sev; h.tries = 0; }
  log.push(`Hull Severity +${by} → ${sev}`);
  applyEffect(v, h, log);
}
function pickWeapon(v, h, state, log) {
  h.weapons = h.weapons || [];
  const ok = (v.weapons || []).map((x, i) => i).filter(i => !h.weapons.some(x => x.i === i && x.state === 'destroyed'));
  if (!ok.length) { log.push('No weapon left to hit'); return; }
  const i = ok[Math.min(ok.length - 1, Math.max(0, rx(`1D${ok.length}`) - 1))];
  const wpn = v.weapons[i]; let e = h.weapons.find(x => x.i === i);
  const rank = { dm: 1, disabled: 2, destroyed: 3 };
  if (!e) { e = { i, name: wpn.name, state }; h.weapons.push(e); } else if (rank[state] > rank[e.state]) e.state = state;
  if (e.state === 'destroyed' && !h.destroyed.includes(`weapon ${i + 1}`)) h.destroyed.push(`weapon ${i + 1}`);
  log.push(`Weapon ${i + 1} (${wpn.name}): ${e.state === 'dm' ? 'DM−2 to attack' : e.state}${state === 'destroyed' && h.sev >= 4 ? ', it explodes' : ''}`);
}
const SYSTEMS = ['comms', 'comms', 'sensors', 'sensors', 'computer', 'computer'];
function applyEffect(v, h, log, facing = 'front') {
  const sev = h.sev, L = h.loc;
  if (L === 'Hull') {
    damageHull(v, rx(`${sev}D`), log, `Hull Severity ${sev}`);
    if (hasTrait(v, 'aquatic') && sev >= 3) log.push(['', '', '', 'Afloat: takes on water', `Afloat: sinks in ${rx('1D')} hours`, `Afloat: sinks in ${rx('1D')} minutes`, `Afloat: sinks in ${rx('D3')} rounds`][sev]);
  }
  if (L === 'Fuel' && rangeLeftOf(v) != null) {
    if (sev <= 2) { const hrs = rx(sev === 1 ? '2D' : '1D'); h.leak = { until: addHours(now(), hrs) }; log.push(`Fuel leak: the tank is dry in ${hrs} hours, at ${stampStr(h.leak.until)}`); }
    else { const n = rx('1D'); log.push(sev === 3 ? `Fuel leak: dry in ${n} minutes` : sev === 4 ? `Fuel leak: dry in ${n} rounds` : 'The fuel explodes'); h.leak = { until: now() }; v.rangeLeft = 0; }
  }
  if (L === 'Power Plant') { h.bands = sev === 1 ? 1 : sev === 2 ? rx('D3') : sev === 3 ? rx('1D') : 10; log.push(sev >= 4 ? 'Speed 0' : `Speed −${h.bands} band${h.bands > 1 ? 's' : ''}`); }
  if (L === 'Drive System') { h.bands = sev === 1 ? 0 : sev === 2 ? 1 : sev === 3 ? rx('D3') : sev === 4 ? rx('1D') : 10; if (sev >= 2) log.push(sev >= 5 ? 'Speed 0' : `Speed −${h.bands} band${h.bands > 1 ? 's' : ''}, control DM${DRIVE_DM[sev]}`); }
  if (L === 'Weapon') pickWeapon(v, h, sev === 1 ? 'dm' : sev === 2 ? 'disabled' : 'destroyed', log);
  if (L === 'Armour') {
    const f = ['front', 'rear', 'sides'].includes(facing) ? facing : facing === 'roof' ? 'sides' : 'rear';
    const by = sev === 1 ? 1 : sev <= 3 ? rx('1D') : rx('2D');
    h.armourLoss = h.armourLoss || {};
    const room = Math.max(0, armourBase(v, f) - (+h.armourLoss[f] || 0));
    h.armourLoss[f] = (+h.armourLoss[f] || 0) + Math.min(by, room);
    log.push(`Armour (${f}) −${by}${by > room ? ` (only ${room} left)` : ''} (interpretation V7: the facing that was hit)`);
  }
  if (L === 'Cargo') { const pct = sev === 1 ? 10 : sev === 2 ? rx('1D') * 10 : sev === 3 ? rx('2D') * 10 : 100; h.cargoLost = Math.min(100, Math.max(+h.cargoLost || 0, pct)); log.push(`${Math.min(100, pct)}% of the cargo destroyed (${r1((+v.cargo || 0) * Math.min(100, pct) / 100)} of ${+v.cargo || 0} tons)`); }
  if (L === 'Occupants') {
    const who = sev <= 2 ? 1 : sev === 3 ? rx('D3') : sev <= 5 ? rx('1D') : 'all';
    const dice = sev === 1 ? '1D' : sev <= 4 ? '2D' : sev === 5 ? '3D' : '4D';
    const n = who === 'all' ? (+v.crew || 0) + (+v.passengers || 0) : who;
    const dmg = Array.from({ length: Math.max(1, Math.min(n || 1, 20)) }, () => rx(dice));
    log.push(`${who === 'all' ? 'All occupants' : who === 1 ? 'One occupant' : who + ' occupants'} take ${dice}: ${dmg.join(', ')} (apply to the character sheets)`);
  }
  if (L === 'Systems' && sev >= 2 && sev <= 4) {
    h.lost = h.lost || [];
    const s = SYSTEMS[Math.max(0, Math.min(5, rx('1D') - 1))];
    if (!h.lost.includes(s)) h.lost.push(s);
    log.push(`System lost: ${s}`);
  }
  const bump = HULL_BUMP[L]?.[sev - 1]; if (bump) bumpHull(v, bump, log);
}
export function effectText(v, h) { return VEHICLE_CRIT_EFFECTS[h.loc]?.[h.sev - 1] || ''; }
// Sustained damage (Core p.141): a Severity 1 hit at a random location for each new 10% of starting Hull lost
export function checkSustained(v, log, facing) {
  v.sustained = +v.sustained || 0;
  let guard = 0;
  while (thresholds(v) > v.sustained && !wrecked(v) && guard++ < 20) {
    v.sustained++;
    log.push(`Sustained damage: ${v.sustained * 10}% of starting Hull lost`);
    hitLocation(v, rollLocation(v), 1, 'sustained', log, { facing });
  }
}

// ---------- attacks on a vehicle (Core p.139) ----------
// DM+1 to hit a vehicle, +1 per full 10 shipping tons, at most +6
export const sizeDM = shipping => Math.min(6, 1 + Math.floor((+shipping || 0) / 10));
// Dice in a damage expression: '3D+2' → 3, '1DD' → 10 (destructive), '' → 0
export function damageDice(expr) {
  const m = /(\d*)\s*D(D?)/i.exec(String(expr || '')); if (!m) return 0;
  return (+m[1] || 1) * (m[2] ? 10 : 1);
}
// Armour against an attack: the facing, less armour critical hits; extra armour equal to TL against weapons of
// less than 4D or with Stun
export function armourVs(v, facing, { dice = 4, stun = false, t = now() } = {}) {
  const base = armourBase(v, facing);
  const ar = hitAt(v, 'Armour');
  const f = ['front', 'rear', 'sides'].includes(facing) ? facing : null;
  const loss = f && ar ? +(ar.armourLoss?.[f] || 0) : 0;
  const extra = dice < 4 || stun ? +v.tl || 0 : 0;
  return { base, loss, extra, total: Math.max(0, base - loss) + extra };
}
// Apply one attack. `damage` is the rolled damage (before armour) unless `afterArmour` is set.
export function applyAttack(v, { damage = 0, facing = 'front', dice = 4, stun = false, ap = 0, effect = null, crit = null, loc = null, afterArmour = false } = {}) {
  const log = [];
  let net = +damage || 0;
  if (!afterArmour) {
    const a = armourVs(v, facing, { dice, stun });
    const arm = Math.max(0, a.total - (+ap || 0));
    net = Math.max(0, net - arm);
    log.push(`Armour (${facing}) ${a.base}${a.loss ? ` − ${a.loss} lost` : ''}${a.extra ? ` + ${a.extra} (TL, weapon under 4D or Stun)` : ''}${ap ? ` − AP ${ap}` : ''} = ${arm}: ${damage} − ${arm} = ${net}`);
  }
  if (net > 0) damageHull(v, net, log, 'Damage');
  else log.push('No damage gets through');
  const eff = effect === '' || effect == null ? null : +effect;
  const want = crit == null ? eff != null && eff >= 6 : !!crit;
  if (want) {
    if (eff == null || eff < 6) log.push('No critical hit: it needs an Effect of 6 or more (Core p.140)');
    else if (net <= 0) log.push('No critical hit: the attack did no damage (Core p.140)');
    else if (!wrecked(v)) hitLocation(v, loc && hasLocation(v, loc) ? loc : rollLocation(v), severityFor(eff), 'combat', log, { facing });
  }
  checkSustained(v, log, facing);
  return { log, net };
}

// ---------- what active hits do ----------
export function effects(v, t = now()) {
  const on = loc => { const h = hitAt(v, loc); return active(h, t) ? h : null; };
  const e = { speed: +v.speed || 0, cruise: cruiseOf(v), controlDM: 0, systemsDM: 0, lost: [], weapon: {}, armour: {}, notes: [], fuelDry: false };
  let cut = 0;
  const pp = on('Power Plant'); if (pp) cut += pp.sev >= 4 ? 99 : +pp.bands || 0;
  const ds = on('Drive System'); if (ds) { e.controlDM += DRIVE_DM[ds.sev] || 0; cut += ds.sev >= 5 ? 99 : +ds.bands || 0; }
  e.speed = Math.max(0, e.speed - cut); e.cruise = Math.min(e.cruise, e.speed);
  const sy = on('Systems'); if (sy) { if (sy.sev === 1) e.systemsDM = -2; e.lost = [...(sy.lost || [])]; }
  const wh = hitAt(v, 'Weapon');
  for (const x of wh?.weapons || []) { if (x.state === 'destroyed') e.weapon[x.i] = 'destroyed'; else if (active(wh, t)) e.weapon[x.i] = x.state; }
  for (const f of FACINGS) e.armour[f] = armourVs(v, f, { t }).total;
  const fu = hitAt(v, 'Fuel');
  if (fu?.leak?.until) { if (stampCmp(t, fu.leak.until) >= 0) { e.fuelDry = true; e.notes.push('Fuel tank dry (leak)'); } else if (active(fu, t)) e.notes.push(`Fuel leak: dry at ${stampStr(fu.leak.until)}`); else e.notes.push('Fuel leak jury-rigged'); }
  if (rangeLeftOf(v) === 0) e.fuelDry = true;
  if (e.fuelDry) { e.speed = 0; e.cruise = 0; }
  return e;
}
export function weaponState(v, i, t = now()) { const h = hitAt(v, 'Weapon'); const x = (h?.weapons || []).find(x => x.i === i); if (!x || v.weapons?.[i]?.name !== x.name) return ''; return effects(v, t).weapon[i] || ''; }
// DMs for a control check: Agility and the Drive System critical hit (Core p.138, 141)
export function controlDMs(v, t = now()) {
  const out = [];
  if (+v.agility) out.push(['Agility', +v.agility]);
  const e = effects(v, t); if (e.controlDM) out.push(['Drive System critical hit', e.controlDM]);
  return out;
}

// ---------- movement and trips (Core p.136-138; VH p.4) ----------
export const offroadCapable = v => hasTrait(v, 'offroad') || hasTrait(v, 'atv') || hasTrait(v, 'tracked') || v.skill === 'Drive (track)';
// Terrain trait DM for difficult terrain: the best one (VH p.4)
export const terrainTraitDM = v => Math.max(0, hasTrait(v, 'tracked') ? 4 : 0, hasTrait(v, 'atv') ? 2 : 0, hasTrait(v, 'offroad') ? 1 : 0);
// Aircraft (Flyer other than grav) need Atmosphere 1+ and a world within 2 of their home Size and Atmosphere (Core p.137)
export function aircraftOK(v, uwp) {
  if (!isAircraft(v)) return { ok: true, dm: 0, why: '' };
  const w = uwp ? parseUWP(uwp) : null; if (!w) return { ok: true, dm: 0, why: 'World not known' };
  if (!(w.atm >= 1)) return { ok: false, dm: 0, why: 'No atmosphere: aircraft can\'t fly' };
  const home = v.homeSA || {}; if (home.size == null || home.atm == null || home.size === '' || home.atm === '') return { ok: true, dm: 0, why: 'Home Size and Atmosphere not set' };
  const ds = Math.abs(w.size - +home.size), da = Math.abs(w.atm - +home.atm);
  if (ds > 2 || da > 2) return { ok: false, dm: 0, why: `Built for Size ${home.size}, Atmosphere ${home.atm}: this world is too different` };
  return { ok: true, dm: ds || da ? -1 : 0, why: ds || da ? 'Not exactly the home Size and Atmosphere: DM−1' : '' };
}
// Towing (VH p.4): DM−2 and −1 band per 25% of the vehicle's Spaces towed (or part)
export const towBands = pct => (+pct > 0 ? Math.ceil(+pct / 25) : 0);
// Plan a trip: terrain 'road' | 'offroad' | 'rough'
export function trip(v, { km = 0, band = null, terrain = 'road', towPct = 0, t = now() } = {}) {
  const e = effects(v, t);
  const out = { dm: [], notes: [], impassable: '' };
  let max = e.speed;
  if (isGround(v) && terrain !== 'road') {
    if (terrain === 'rough' && !offroadCapable(v)) out.impassable = 'Rough terrain is impassable to ordinary ground vehicles (Core p.137)';
    if (terrain === 'rough' || !offroadCapable(v)) { out.dm.push(['Off-road', -2]); max -= 2; }
    if (terrain === 'rough' && terrainTraitDM(v)) out.dm.push(['Terrain trait (VH p.4)', terrainTraitDM(v)]);
  }
  if (towPct > 0) { out.dm.push(['Towing (VH p.4)', -2]); max -= towBands(towPct); }
  max = Math.max(0, max);
  out.max = max;
  out.band = Math.max(0, Math.min(max, band == null ? Math.min(e.cruise, max) : +band));
  out.cruising = out.band <= e.cruise;
  out.kmh = bandKmh(out.band);
  out.hours = out.kmh > 0 ? r1((+km || 0) / out.kmh) : null;
  const range = +v.range || 0, cr = cruiseRangeOf(v);
  out.fuelKm = cr == null ? 0 : Math.round((+km || 0) * (out.cruising || !range ? 1 : cr / range));
  out.fuelLeft = rangeLeftOf(v);
  out.enough = out.fuelLeft == null || out.fuelKm <= out.fuelLeft;
  if (e.fuelDry) out.impassable = out.impassable || 'No fuel';
  if (out.band === 0 && +km > 0) out.impassable = out.impassable || 'The vehicle can\'t move (speed 0)';
  out.dm.push(...controlDMs(v, t));
  return out;
}

// ---------- collisions (Core p.142) ----------
// Dice of damage: 1D per Speed Band Number, both added for head-on; secured occupants take a quarter (round down)
export const collisionDice = (band, other = 0, headOn = false) => Math.max(0, +band || 0) + (headOn ? Math.max(0, +other || 0) : 0);
export const securedDamage = dmg => Math.floor((+dmg || 0) / 4);
export function collide(v, { band = 0, other = 0, headOn = false, solid = true, facing = 'front' } = {}) {
  const dice = collisionDice(band, other, headOn); const log = [];
  const dmg = dice ? rx(`${dice}D`) : 0;
  log.push(`Collision at ${bandName(band)}${headOn ? ` head-on with ${bandName(other)}` : ''}: ${dice}D = ${dmg}`);
  let r = { net: 0 };
  // plain armour: the extra TL armour is only against weapons of under 4D (Core p.139)
  if (solid && dmg) { r = applyAttack(v, { damage: dmg, facing, dice: Infinity }); log.push(...r.log); }
  log.push(`Unsecured occupants take ${dmg}, ignoring personal armour${hasTrait(v, 'open') ? `, and are thrown ${10 * (+band || 0)} m` : ''}; secured occupants take ${securedDamage(dmg)}`);
  return { dice, dmg, secured: securedDamage(dmg), net: r.net, log };
}

// ---------- repair (Core p.142) ----------
export const PARTS_PER_POINT = 500;
// One Average (8+) check; success restores the points: 1D hours + 1 per point, Cr500 a point. Failure: time, no money (V4)
export function hullRepair(v, r, points) {
  const want = Math.max(0, Math.min(+points || 0, (+v.hull?.max || 0) - (+v.hull?.cur || 0)));
  const hours = rx('1D') + want;
  if (wrecked(v)) return { done: false, hours: 0, cost: 0, msg: 'The vehicle is wrecked (Hull 0)' };
  if (!r.success) return { done: false, hours, cost: 0, msg: `Hull repair failed after ${hours} hours; no parts used` };
  v.hull.cur = (+v.hull.cur || 0) + want;
  v.sustained = Math.min(+v.sustained || 0, thresholds(v));
  return { done: true, hours, cost: want * PARTS_PER_POINT, points: want, msg: `Hull +${want} in ${hours} hours (Cr${(want * PARTS_PER_POINT).toLocaleString()} of parts)` };
}
export const canRepair = h => !!h && !(h.destroyed || []).length;
export function critRepair(v, h, r) {
  const hours = rx('1D');
  if (!r.success) return { done: false, hours, msg: `${h.loc}: repair failed after ${hours} hours` };
  clearHit(v, h.id);
  return { done: true, hours, msg: `${h.loc} repaired in ${hours} hours` };
}
export function clearHit(v, id) { v.critHits = hits(v).filter(x => x.id !== id); }
export function replaceItem(v, id, item) {
  const h = hits(v).find(x => x.id === id); if (!h) return false;
  h.destroyed = (h.destroyed || []).filter(x => x !== item);
  if (h.weapons) h.weapons = h.weapons.filter(x => !(x.state === 'destroyed' && `weapon ${x.i + 1}` === item));
  if (!h.destroyed.length && !(h.weapons || []).length) clearHit(v, id);
  return true;
}
// Jury-rigging in a fight: the ship rule (Core p.172) offered for vehicles (interpretation V5)
export const canJury = h => !!h && !['Hull', 'Armour', 'Cargo', 'Occupants'].includes(h.loc) && !(h.loc === 'Fuel' && h.sev >= 3) && !(h.destroyed || []).length;
export function juryResult(v, h, r) {
  h.tries = (+h.tries || 0) + 1;
  if (!r.success) return `${h.loc}: jury-rig failed`;
  const hrs = rx('1D'); h.jury = { until: addHours(now(), hrs) }; h.tries = 0;
  return `${h.loc} jury-rigged for ${hrs} hours, until ${stampStr(h.jury.until)}`;
}

// ---------- detection (VH p.3) ----------
export function detectDMs(v, { km = 0, targetSpaces = null, hidden = false } = {}) {
  const s = v.equipment?.sensors; const e = effects(v);
  if (!s || e.lost.includes('sensors')) return { range: 0, dms: [], none: true };
  const range = +s.km || 0; const dms = [];
  if (+s.dm) dms.push(['Sensors', +s.dm]);
  if (km <= range / 4) dms.push(['Within a quarter of range', 4]); else if (km <= range / 2) dms.push(['Within half range', 2]);
  if (targetSpaces) { const n = Math.floor(+targetSpaces / 25); if (n) dms.push(['Target size (Spaces ÷ 25)', n]); }
  if (hidden) dms.push(['Target hidden', -2]);
  if (e.systemsDM) dms.push(['Systems critical hit', e.systemsDM]);
  return { range, dms, inRange: km <= range, losOnly: hidden && (+v.tl || 0) <= 10 };
}

// ---------- buying used (VH p.3-4) ----------
export const USED_QUIRKS = [null, null,
  { key: 'badluck', text: 'Bad luck: the referee may impose a Bane on important skill checks' },
  { key: 'junk', text: 'What a piece of junk: looks cheap, ugly or ridiculous' },
  { key: 'compartment', text: 'Concealed compartment' },
  { key: 'gutless', text: 'Gutless: Speed −1 band' },
  { key: 'sloppy', text: 'Sloppy controls: DM−1 to control checks' },
  { key: 'economy', text: 'Poor fuel economy: Range −10%' },
  { key: 'sensors', text: 'Faulty sensors: each use, 1D 6+ gives DM−4' },
  { key: 'racer', text: 'Boy racer: Speed +1 band, and D3 more quirks' },
  { key: 'modify', text: 'Difficult to modify: customisation costs double' },
  { key: 'smell', text: 'What is that smell?' },
  { key: 'jalopy', text: 'Jalopy: Hull −1D × 10%' }];
function addQuirk(v, q, log, depth = 0) {
  v.quirks = v.quirks || [];
  v.quirks.push(q.text); log.push(`Quirk: ${q.text}`);
  if (q.key === 'gutless') { v.speed = Math.max(0, (+v.speed || 0) - 1); v.cruise = Math.max(0, cruiseOf(v) - 1); }
  if (q.key === 'racer') { v.speed = Math.min(10, (+v.speed || 0) + 1); v.cruise = Math.min(10, cruiseOf(v) + 1); if (depth < 3) { const n = rx('D3'); for (let k = 0; k < n; k++) addQuirk(v, USED_QUIRKS[rx('2D')], log, depth + 1); } }
  if (q.key === 'sloppy') v.agility = (+v.agility || 0) - 1;
  if (q.key === 'economy' && v.range != null && v.range !== '') { const cr = cruiseRangeOf(v); v.range = Math.round(+v.range * 0.9); v.cruiseRange = Math.round(cr * 0.9); v.rangeLeft = Math.min(rangeLeftOf(v), v.cruiseRange); }
  if (q.key === 'jalopy') { const pct = rx('1D') * 10; const max = Math.max(1, Math.round((+v.hull.max || 0) * (100 - pct) / 100)); log.push(`Hull −${pct}%: ${v.hull.max} → ${max}`); v.hull.max = max; v.hull.cur = Math.min(+v.hull.cur || 0, max); }
}
export function buyUsed(v) {
  const log = [];
  const pct = rx('1D') * 10; const was = +v.cost || 0;
  v.cost = Math.round(was * (100 - pct) / 100); log.push(`Used: price −${pct}%, Cr${was.toLocaleString()} → Cr${v.cost.toLocaleString()}`);
  const q = rx('2D');
  if (q >= 8) addQuirk(v, USED_QUIRKS[rx('2D')], log); else log.push(`Quirk roll ${q}: no quirk`);
  v.used = true;
  return log;
}
