// Ship design details for the Ship view: bridge, sensors, staterooms and who sleeps in them (passengers are
// rows of the passenger list, manifest.js), low berths,
// fitted components (library, medical bay, drones, sensor options…), craft carried, hardpoints, airlocks,
// and a tonnage and power tally. Rules: Core p.177-188 and High Guard p.9-26, 43-63 (printed pages).
// All fields are optional; ships made before this module keep working (see app/docs/02 "Ship design").
import * as store from './store.js';
import { esc, sgn, cr, toast } from './ui.js';
import * as M from './manifest.js';
import * as MU from './manifest-ui.js';
import { on } from './campaign.js';

const PAGE = { core: p => `Core p.${p}`, hg: p => `HG p.${p}` };

// ---------- tables ----------
// Bridges (HG p.19; Core p.181)
const BRIDGE_STEPS = [[50, 3], [99, 6], [200, 10], [1000, 20], [2000, 40], [100000, 60]];
export const BRIDGES = {
  standard: 'Standard bridge',
  small: 'Smaller bridge (DM−1 on Pilot and Astrogation)',
  cockpit: 'Cockpit (ships of 50 tons or less)',
  dual: 'Dual cockpit (ships of 50 tons or less)',
};
export function bridgeTons(s) {
  const t = +s.tons || 0, b = s.bridge || {};
  if (b.kind === 'cockpit') return 1.5;
  if (b.kind === 'dual') return 2.5;
  let i = BRIDGE_STEPS.findIndex(([max]) => t <= max);
  let tons = i < 0 ? 60 + 20 * Math.ceil((t - 100000) / 100000) : BRIDGE_STEPS[i][1];
  if (b.kind === 'small' && i > 0) tons = BRIDGE_STEPS[i - 1][1];
  if (b.command) tons += 40;
  if (b.detachable) tons = Math.round(tons * 1.2 * 10) / 10;
  return tons;
}

// Sensors (HG p.21; Core p.182). DM applies to Electronics (comms) and (sensors) checks.
export const SENSORS = {
  basic: { name: 'Basic', tl: 8, suite: 'Lidar, Radar', dm: -4, power: 0, tons: 0, cost: 0 },
  civilian: { name: 'Civilian Grade', tl: 9, suite: 'Lidar, Radar', dm: -2, power: 1, tons: 1, cost: 3 },
  military: { name: 'Military Grade', tl: 10, suite: 'Jammers, Lidar, Radar', dm: 0, power: 2, tons: 2, cost: 4.1 },
  improved: { name: 'Improved', tl: 12, suite: 'Densitometer, Jammers, Lidar, Radar', dm: 1, power: 4, tons: 3, cost: 4.3 },
  advanced: { name: 'Advanced', tl: 15, suite: 'Densitometer, Jammers, Lidar, Neural Activity Sensor, Radar', dm: 2, power: 6, tons: 5, cost: 5.3 },
};
export function sensorGrade(s) {
  if (s.sensors?.grade && SENSORS[s.sensors.grade]) return s.sensors.grade;
  const t = String(s.sensors?.type || '').toLowerCase();
  if (/adv/.test(t)) return 'advanced'; if (/impr/.test(t)) return 'improved'; if (/mil/.test(t)) return 'military';
  if (/civ/.test(t)) return 'civilian'; if (/basic/.test(t)) return 'basic';
  return '';
}

// Staterooms (HG p.24, 51; Core p.183, 186). ls = life support a month for the room itself.
export const ROOMS = {
  standard: { name: 'Standard', tons: 4, cost: 0.5, ls: 1000 },
  high: { name: 'High', tons: 6, cost: 0.8, ls: 3000, note: 'DM+1 seeking high passengers' },
  luxury: { name: 'Luxury', tons: 10, cost: 1.5, ls: 5000, note: 'DM+2 seeking high passengers' },
};

// Fitted components. unit 'each': n of them at `tons` each; unit 'ton': n is the tonnage; field: stored in an
// older ship field instead of the list (so the damage and travel rules keep reading it).
export const FITTINGS = [
  // bridge and sensors
  { key: 'sensorStation', g: 'Bridge and sensors', name: 'Sensor station', tons: 1, cost: 0.5, page: PAGE.hg(52), effect: 'One more sensor task each combat round (lock, jam, detect…)' },
  { key: 'countermeasures', g: 'Bridge and sensors', name: 'Countermeasures suite', tl: 13, tons: 2, cost: 4, power: 1, page: PAGE.hg(54), effect: 'DM+4 to jamming and electronic warfare' },
  { key: 'milCountermeasures', g: 'Bridge and sensors', name: 'Military countermeasures suite', tl: 15, tons: 15, cost: 28, power: 2, page: PAGE.hg(55), effect: 'DM+6 to jamming and electronic warfare, plus the sensor DM' },
  { key: 'lifeScanner', g: 'Bridge and sensors', name: 'Life scanner', tl: 12, tons: 1, cost: 2, power: 1, page: PAGE.hg(56), effect: 'Surveys life on a world from orbit in about 24 hours' },
  { key: 'lifeScannerSuite', g: 'Bridge and sensors', name: 'Life scanner analysis suite', tl: 14, tons: 1, cost: 4, power: 1, page: PAGE.hg(56), effect: 'Analyses life scanner results' },
  { key: 'shallowPen', g: 'Bridge and sensors', name: 'Shallow penetration suite', tl: 10, tons: 10, cost: 5, power: 1, page: PAGE.hg(56), effect: 'Sees beneath a world’s surface' },
  { key: 'signalImproved', g: 'Bridge and sensors', name: 'Improved signal processing', tl: 11, tons: 1, cost: 4, power: 1, page: PAGE.hg(56), effect: 'Better detection with the sensor suite' },
  { key: 'signalEnhanced', g: 'Bridge and sensors', name: 'Enhanced signal processing', tl: 13, tons: 2, cost: 8, power: 2, page: PAGE.hg(56), effect: 'Better detection with the sensor suite' },
  { key: 'deepPen', g: 'Bridge and sensors', name: 'Deep penetration scanners', unit: 'ton', tl: 13, cost: 1, page: PAGE.hg(55), effect: 'At Adjacent range, scans 20 tons of a ship an hour per ton of scanner' },
  { key: 'extensionNet', g: 'Bridge and sensors', name: 'Extension net', unit: 'ton', tl: 10, cost: 1, page: PAGE.hg(55), effect: 'Limited and Full detail one range band further (1% of ship tonnage)' },
  // accommodation and crew
  { key: 'emergencyLow', g: 'Accommodation', name: 'Emergency low berth', tons: 1, cost: 1, power: 1, page: PAGE.hg(24), effect: 'Holds up to four people in a dire emergency' },
  { key: 'commonArea', g: 'Accommodation', name: 'Common area', unit: 'ton', cost: 0.1, page: PAGE.hg(24), effect: 'Mess, lounge and recreation; about a quarter of the stateroom tonnage is usual' },
  { key: 'accelBench', g: 'Accommodation', name: 'Acceleration bench (4 seats)', tons: 1, cost: 0.01, page: PAGE.hg(50), effect: 'Seats four for short trips' },
  { key: 'cabin', g: 'Accommodation', name: 'Cabin space', unit: 'ton', cost: 0.05, lsTon: 250, page: PAGE.hg(51), effect: 'One passenger per 1.5 tons for trips of a few hours' },
  { key: 'barracks', g: 'Accommodation', name: 'Barracks', unit: 'ton', cost: 0.05, lsTon: 500, page: PAGE.hg(50), effect: 'One person per ton' },
  { key: 'brig', g: 'Accommodation', name: 'Brig', tons: 4, cost: 0.25, ls: 1000, page: PAGE.hg(51), effect: 'Holds six prisoners' },
  { key: 'biosphere', g: 'Accommodation', name: 'Biosphere', unit: 'ton', cost: 0.2, powerTon: 1, page: PAGE.hg(59), effect: 'Each ton removes the life support cost of two people' },
  // working spaces
  { key: 'library', g: 'Working spaces', name: 'Library', tl: 8, tons: 4, cost: 4, page: `${PAGE.core(186)}; ${PAGE.hg(62)}`, effect: 'DM+1 to EDU checks when training in jump or other long idle spells' },
  { key: 'medbay', g: 'Working spaces', name: 'Medical bay', tons: 4, cost: 2, power: 1, page: `${PAGE.core(186)}; ${PAGE.hg(62)}`, effect: 'DM+1 to Medic checks made in it; each bay treats three patients with a medic or autodoc present' },
  { key: 'workshop', g: 'Working spaces', name: 'Workshop', tons: 6, cost: 0.9, field: 'workshops', page: `${PAGE.core(187)}; ${PAGE.hg(63)}`, effect: 'Two Travellers use Mechanic aboard with DM+2 (repairs use it)' },
  { key: 'lab', g: 'Working spaces', name: 'Laboratory', tons: 4, cost: 1, page: `${PAGE.core(186)}; ${PAGE.hg(61)}`, effect: 'One scientist can research aboard' },
  { key: 'studio', g: 'Working spaces', name: 'Studio', tons: 4, cost: 0.4, page: PAGE.hg(63), effect: 'One Traveller can practise a Profession aboard' },
  { key: 'briefing', g: 'Working spaces', name: 'Briefing room', tons: 4, cost: 0.5, page: PAGE.hg(59), effect: 'DM+1 to Tactics (military) checks in an operation planned here' },
  { key: 'training', g: 'Working spaces', name: 'Training facilities', unit: 'ton', cost: 0.2, page: PAGE.hg(63), effect: 'Combat training; 2 tons per trainee' },
  { key: 'multiEnv', g: 'Working spaces', name: 'Multi-environment equipment', unit: 'ton', cost: 0.5, powerTon: 1, page: `${PAGE.core(186)}; ${PAGE.hg(51)}`, effect: 'One ton of equipment per 20 tons of adjustable space' },
  // security
  { key: 'armoury', g: 'Security', name: 'Armoury', tons: 1, cost: 0.25, page: PAGE.hg(58), effect: 'Locked weapons store: snub pistols for the crew, rifles for marines' },
  { key: 'concealed', g: 'Security', name: 'Concealed compartment', unit: 'ton', cost: 0.02, page: `${PAGE.core(185)}; ${PAGE.hg(61)}`, effect: 'DM−2 to Electronics (sensors) and DM−4 to Investigate to find it; up to 5% of the ship' },
  { key: 'vault', g: 'Security', name: 'Vault', unit: 'ton', cost: 0.5, page: PAGE.hg(63), effect: 'Armoured chamber of 4-40 tons that survives the ship' },
  { key: 'airlock', g: 'Security', name: 'Extra airlock', tons: 2, cost: 0.2, page: PAGE.hg(58), effect: 'One more airlock' },
  { key: 'gravScreen', g: 'Security', name: 'Grav screen', unit: 'ton', tl: 12, cost: 1, powerTon: 2, page: PAGE.hg(61), effect: 'Blocks densitometer scans (1 ton per 200 tons of hull)' },
  // fuel, cargo and handling
  { key: 'fuelProc', g: 'Fuel and cargo', name: 'Fuel processor', unit: 'ton', cost: 0.05, powerTon: 1, field: 'fuelProc', page: `${PAGE.core(185)}; ${PAGE.hg(49)}`, effect: 'Refines 20 tons of fuel a day per ton (refuelling uses it)' },
  { key: 'fuelScoop', g: 'Fuel and cargo', name: 'Fuel scoops (unstreamlined ship)', tons: 0, cost: 1, page: PAGE.core(185), effect: 'Lets an unstreamlined ship skim fuel; streamlined hulls have them built in' },
  { key: 'cargoCrane', g: 'Fuel and cargo', name: 'Cargo crane', unit: 'ton', cost: 1, page: PAGE.hg(52), effect: 'Lifts containers of up to 65 tons (2.5 tons + 0.5 per 150 tons of hold)' },
  { key: 'cargoScoop', g: 'Fuel and cargo', name: 'Cargo scoop', tons: 2, cost: 0.5, page: PAGE.hg(52), effect: 'Picks up a ton of floating material a round (Pilot check)' },
  { key: 'cargoNet', g: 'Fuel and cargo', name: 'Cargo net', tons: 5, cost: 1, page: PAGE.hg(52), effect: 'Gathers loose objects; no jump while deployed' },
  { key: 'loadingBelt', g: 'Fuel and cargo', name: 'Loading belt', tons: 1, cost: 0.003, power: 1, page: PAGE.hg(53), effect: 'Work of 10 crew unloading (25 at TL12, Cr10,000)' },
  // drones
  { key: 'probeDrones', g: 'Drones', name: 'Probe drones (set of 5)', tl: 9, tons: 1, cost: 0.5, page: `${PAGE.core(185)}; ${PAGE.hg(54)}`, effect: 'Survey surfaces, wrecks and debris; relay comms (Electronics (remote ops))' },
  { key: 'advProbeDrones', g: 'Drones', name: 'Advanced probe drones (set of 5)', tl: 12, tons: 1, cost: 0.8, page: PAGE.hg(54), effect: 'Better sensors than probe drones' },
  { key: 'miningDrones', g: 'Drones', name: 'Mining drones (set of 5)', tl: 12, tons: 10, cost: 1, page: `${PAGE.core(185)}; ${PAGE.hg(54)}`, effect: 'Each set processes 5D tons of asteroid a day' },
  { key: 'repairDrones', g: 'Drones', name: 'Repair drones', unit: 'ton', cost: 0.2, field: 'repairDrones', page: `${PAGE.core(185)}; ${PAGE.hg(54)}`, effect: 'Extra Repair System action with Electronics (remote ops); 1% of the ship (repairs use it)' },
  // external
  { key: 'dockingClamp', g: 'External', name: 'Docking clamp (basic)', tl: 7, tons: 2, cost: 0.05, page: PAGE.hg(57), effect: 'Carries a craft on the hull; DM−2 Pilot to dock' },
  { key: 'grapplingArm', g: 'External', name: 'Grappling arm', tons: 2, cost: 1, page: PAGE.hg(58), effect: 'Grabs and holds objects' },
  { key: 'heavyGrapplingArm', g: 'External', name: 'Heavy grappling arm', tons: 6, cost: 3, page: PAGE.hg(58), effect: 'Grabs and holds larger objects' },
  { key: 'breachingTube', g: 'External', name: 'Breaching tube', tons: 3, cost: 3, page: PAGE.hg(57), effect: 'Forces a way into another ship' },
  { key: 'holoHull', g: 'External', name: 'Holographic hull', tl: 10, tons: 0, unit: 'hull', page: `${PAGE.core(186)}; ${PAGE.hg(58)}`, effect: 'Change the hull’s colours and markings at will (Cr100,000 a hull ton; 1 Power per 2 hull tons)' },
  { key: 'towCable', g: 'External', name: 'Tow cable', unit: 'ton', cost: 0.005, page: PAGE.hg(58), effect: 'Hauls a derelict or unpowered ship (1% of ship tonnage)' },
  // anything else
  { key: 'custom', g: 'Other', name: 'Other (type it in)', page: '', effect: '' },
];
export const FIT = Object.fromEntries(FITTINGS.map(f => [f.key, f]));

// ---------- derived values ----------
// Fills in missing lists; moves passengers typed into rooms or low berths before the merge into the manifest
const ensure = s => {
  if (!Array.isArray(s.rooms)) s.rooms = Array.from({ length: Math.max(0, +s.staterooms || 0) }, () => ({ kind: 'standard', double: false, occ: [] }));
  if (!Array.isArray(s.fit)) s.fit = [];
  if (!Array.isArray(s.craft)) s.craft = [];
  M.list(s);
  for (const r of s.rooms) r.occ = (r.occ || []).map(o => (o && o.cls && !o.paxId && !o.charId ? { paxId: M.addPassenger(s, { name: o.name || '', cls: o.cls }).id } : o));
  if (Array.isArray(s.lowOcc)) { for (const x of s.lowOcc) if (x && (x.name || x.note)) M.addPassenger(s, { name: x.name || '', cls: 'low', note: x.note || '' }); delete s.lowOcc; }
  s.staterooms = s.rooms.length;
  return s;
};
export { ensure as ensureDesign };

// Everyone aboard (characters in crew stations or rooms, and the passenger list) and the space they use
export function aboard(s) {
  ensure(s);
  const p = M.people(s); const sp = M.spaceUsed(s);
  const free = s.rooms.reduce((t, r) => t + Math.max(0, M.beds(r) - M.occupants(s, r).length), 0);
  const unplaced = [...sp.unplacedCrew.map(id => store.get('chars', id)?.name || 'Unknown'), ...sp.unplacedPax.map(x => paxLabel(x))];
  return { people: p.total, chars: p.chars.length, pax: p.pax.length, byCls: M.countByClass(s), sleepers: sp.low, free, space: sp, unplaced };
}
const paxLabel = x => (x.name || `${M.CLASSES[x.cls]?.name || ''} passenger`.trim());

// Life support a month (Core p.154; HG p.24, 50-51, 59): rooms, plus everyone awake aboard, plus frozen
// passengers. This is the one life support figure: the passenger list adds nothing on top (SD2, P8).
export function lifeSupport(s) {
  const a = aboard(s); const parts = [];
  const rooms = s.rooms.reduce((t, r) => t + (ROOMS[r.kind] || ROOMS.standard).ls, 0);
  if (rooms) parts.push(`${s.rooms.length} stateroom${s.rooms.length === 1 ? '' : 's'} ${cr(rooms)}`);
  const hr8 = on('lsStores');   // HR-8: the per-person share is bought as stores instead (point 2)
  const ppl = hr8 ? 0 : a.people * 1000; if (ppl) parts.push(`${a.people} ${a.people === 1 ? 'person' : 'people'} aboard × Cr1,000`);
  const low = a.sleepers * 100; if (low) parts.push(`${a.sleepers} occupied low berth${a.sleepers === 1 ? '' : 's'} × Cr100`);
  let other = 0;
  for (const f of s.fit) { const d = FIT[f.key]; if (!d) continue; if (d.ls) other += d.ls * (+f.n || 0); if (d.lsTon) other += d.lsTon * (+f.n || 0); }
  if (other) parts.push(`brig, barracks and cabins ${cr(other)}`);
  const bio = hr8 ? 0 : Math.min(a.people, 2 * fitCount(s, 'biosphere')) * 1000; if (bio) parts.push(`biosphere −${cr(bio)}`);
  return { total: rooms + ppl + low + other - bio, parts, hr8 };
}

export const fitCount = (s, key) => {
  const d = FIT[key];
  if (d?.field) return d.field === 'repairDrones' ? (s.repairDrones ? Math.max(1, Math.ceil((+s.tons || 0) / 100)) : 0) : (+s[d.field] || 0);
  return (s.fit || []).filter(f => f.key === key).reduce((t, f) => t + (+f.n || 0), 0);
};
export const has = (s, key) => fitCount(s, key) > 0;

const fitTons = (s, f) => {
  const d = FIT[f.key] || FIT.custom; const n = +f.n || 0;
  if (f.key === 'custom') return (+f.tons || 0) * n;
  if (d.unit === 'ton') return n;
  if (d.unit === 'hull') return 0;
  return (d.tons || 0) * n;
};
const fitPower = (s, f) => {
  const d = FIT[f.key] || FIT.custom; const n = +f.n || 0;
  if (f.key === 'custom') return (+f.power || 0) * n;
  if (d.unit === 'hull') return n ? Math.ceil((+s.tons || 0) / 2) : 0;
  return (d.power || 0) * (d.unit === 'ton' ? (n ? 1 : 0) : n) + (d.powerTon || 0) * (d.unit === 'ton' ? n : 0);
};
const fitCost = (s, f) => {
  const d = FIT[f.key] || FIT.custom; const n = +f.n || 0;
  if (f.key === 'custom') return (+f.cost || 0) * n;
  if (d.unit === 'hull') return n ? 0.1 * (+s.tons || 0) : 0;
  return (d.cost || 0) * n;
};
// The older fields (workshops, fuelProc, repairDrones) shown as rows
const fieldRows = s => FITTINGS.filter(d => d.field).map(d => ({ key: d.key, n: fitCount(s, d.key), field: true })).filter(r => r.n > 0);

// Hardpoints (HG p.26; Core p.184)
export function hardpoints(s) {
  const t = +s.tons || 0;
  const max = t >= 100 ? Math.floor(t / 100) : t >= 70 ? 3 : t >= 35 ? 2 : t > 0 ? 1 : 0;
  let used = 0, spinal = 0;
  for (const w of s.weapons || []) { const m = String(w.mount || '').toLowerCase(); if (m === 'spinal') spinal++; else used += m === 'large bay' ? 5 : 1; }
  return { max, used, spinal, firm: t < 100 };
}
// Airlocks: one per full 100 tons free (HG p.25); small craft get none
export const airlocks = s => Math.floor((+s.tons || 0) / 100) + fitCount(s, 'airlock');

const craftSpace = c => (c.bay === 'hangar' ? Math.ceil((+c.tons || 0) * 2) : c.bay === 'clamp' ? 0 : Math.ceil((+c.tons || 0) * 1.1));
const craftCost = c => (c.bay === 'hangar' ? 0.2 : c.bay === 'clamp' ? 0 : 0.25) * craftSpace(c);

// Tonnage and power of what is listed here (HG p.17-26). Drives, power plant, armour and weapons are not listed.
export function tally(s) {
  ensure(s);
  const g = SENSORS[sensorGrade(s)];
  const rows = [
    ['Bridge', bridgeTons(s)],
    ['Sensors', g ? g.tons : 0],
    ['Staterooms', s.rooms.reduce((t, r) => t + (ROOMS[r.kind] || ROOMS.standard).tons, 0)],
    ['Low berths', (+s.lowBerths || 0) * 0.5],
    ['Fittings', [...s.fit, ...fieldRows(s)].reduce((t, f) => t + fitTons(s, f), 0)],
    ['Craft bays', s.craft.reduce((t, c) => t + craftSpace(c), 0)],
    ['Fuel', +s.fuel?.max || 0],
    ['Cargo', +s.cargo?.cap || 0],
  ];
  const listed = Math.round(rows.reduce((t, [, v]) => t + v, 0) * 10) / 10;
  const t = +s.tons || 0;
  const basic = Math.ceil(t * 0.2), mdrive = Math.ceil(t * 0.1 * (+s.thrust || 0)), jdrive = Math.ceil(t * 0.1 * (+s.jump || 0));
  const sys = (g ? g.power : 0) + Math.ceil((+s.lowBerths || 0) / 10) + [...s.fit, ...fieldRows(s)].reduce((a, f) => a + fitPower(s, f), 0);
  return { rows, listed, rest: Math.round((t - listed) * 10) / 10, power: { basic, mdrive, jdrive, sys, total: basic + mdrive + sys, have: +s.power || 0 } };
}

// DMs the bridge gives to ship rolls (HG p.19, 52; Core p.186). Smaller bridge: Pilot and Astrogation checks
// made from it (interpretation SD1: initiative, plot, manoeuvre and skimming; not the Engineer's jump check).
export function bridgeExtra(s, kind) {
  const b = s.bridge || {}; const out = [];
  if (b.kind === 'small' && ['init', 'plot', 'pilot', 'scoop'].includes(kind)) out.push(['Smaller bridge (HG p.19)', -1]);
  if (b.holo && kind === 'init') out.push(['Holographic controls (Core p.186)', 2]);
  return out;
}
// Passengers awake, the default count for the jump sickness checks (P7)
export const passengerCount = s => M.passengerCount(s);

// ---------- HTML ----------
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(label)}</option>`;

export function systemsHTML(s, t, n) {
  ensure(s);
  const b = s.bridge || {}; const gk = sensorGrade(s); const g = SENSORS[gk];
  return `
    <div class="grid2"><label>Bridge<select id="s-bridge-kind" data-k="bridge.kind">${Object.entries(BRIDGES).map(([k, v]) => opt(k, b.kind || 'standard', v)).join('')}</select></label>
      <label>Sensors<select id="s-sensors-grade" data-sd-in="grade">${!gk ? opt('', '', s.sensors?.type ? `${s.sensors.type} (not a book grade)` : 'Choose') : ''}${Object.entries(SENSORS).map(([k, v]) => opt(k, gk, `${v.name} (DM${sgn(v.dm)}, TL${v.tl})`)).join('')}</select></label></div>
    <div class="row wrap">
      <label class="check"><input type="checkbox" id="s-bridge-holo" data-k="bridge.holo" ${b.holo ? 'checked' : ''}> Holographic controls (TL9, DM+2 initiative)</label>
      <label class="check"><input type="checkbox" id="s-bridge-cmd" data-k="bridge.command" ${b.command ? 'checked' : ''}> Command bridge (over 5,000 tons, DM+1 Tactics (naval))</label>
      <label class="check"><input type="checkbox" id="s-bridge-det" data-k="bridge.detachable" ${b.detachable ? 'checked' : ''}> Detachable</label></div>
    <p class="small muted">Bridge ${bridgeTons(s)} tons (HG p.19). ${g ? `Sensor suite: ${esc(g.suite)}; DM${sgn(g.dm)} on Electronics (comms) and (sensors) checks (HG p.21).` : ''}${fitCount(s, 'sensorStation') ? ` Extra sensor stations: ${fitCount(s, 'sensorStation')}.` : ''}</p>
    ${t('computer', 'Computer')}${t('software', 'Software')}
    <div class="grid2">${n('sensors.dm', 'Sensor DM')}<label>Backup computer<input id="s-computer2" data-k="computer2" value="${esc(s.computer2 || '')}" placeholder="None"></label></div>`;
}

export function accommodationHTML(s) {
  ensure(s);
  const chars = store.all('chars').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const a = aboard(s); const ls = lifeSupport(s); const sp = a.space;
  const man = M.list(s); const idx = id => man.findIndex(p => p.id === id);
  const awake = M.awake(s), frozen = M.frozen(s);
  const occSel = (i, j, o) => {
    const v = o?.charId ? 'c:' + o.charId : o?.paxId && M.byId(s, o.paxId) && !M.isFrozen(M.byId(s, o.paxId)) ? 'x:' + o.paxId : '';
    const pi = o?.paxId ? idx(o.paxId) : -1;
    return `<select id="sd-occ-${i}-${j}" data-sd-occ="${i}.${j}" aria-label="Room ${i + 1} occupant ${j + 1}">${opt('', v, 'Empty')}
      <optgroup label="Characters">${chars.map(c => opt('c:' + c.id, v, c.name || 'Unnamed')).join('')}</optgroup>
      ${awake.length ? `<optgroup label="Passengers aboard">${awake.map(p => opt('x:' + p.id, v, `${paxLabel(p)} (${M.CLASSES[p.cls]?.name || p.cls})`)).join('')}</optgroup>` : ''}
      <optgroup label="Add to the passenger list">${Object.entries(M.CLASSES).filter(([k]) => k !== 'low').map(([k, c]) => opt('n:' + k, v, `New ${c.name.toLowerCase()} passenger…`)).join('')}</optgroup></select>${pi >= 0 && v.startsWith('x:') ? `<input id="sd-occn-${i}-${j}" data-k="manifest.${pi}.name" value="${esc(man[pi].name || '')}" placeholder="Name" aria-label="Passenger name" class="short">` : ''}`;
  };
  const roomSel = p => { const r = M.roomOf(s, { paxId: p.id }); return `<select data-sd-room="${esc(p.id)}" aria-label="Room for ${esc(paxLabel(p))}">${opt(-1, r, p.berth === 'cargo' ? 'In the hold (2 t of cargo)' : 'No room yet')}${s.rooms.map((x, i) => opt(i, r, `Room ${i + 1}${M.beds(x) - M.occupants(s, x).length > 0 || i === r ? '' : ' (full)'}`)).join('')}</select>`; };
  const clsSel = (p, i) => `<select data-sd-cls="${esc(p.id)}" aria-label="Class">${Object.entries(M.CLASSES).map(([k, c]) => opt(k, p.cls, c.name)).join('')}</select>`;
  const cls = ['high', 'middle', 'basic', 'working', 'guest', 'low'].filter(k => a.byCls[k]).map(k => `${a.byCls[k]} ${M.CLASSES[k].name}`);
  const highDM = s.rooms.some(r => r.kind === 'luxury') ? 2 : s.rooms.some(r => r.kind === 'high') ? 1 : 0;
  const over = sp.rooms > sp.have || sp.low > sp.lowHave;
  return `<section class="card" id="sd-rooms">
    <h3>Staterooms, berths and passengers <span class="hint">Core p.154, 158, 183, 238; High Guard p.24, 51</span></h3>
    <p class="small">Aboard: ${a.chars} character${a.chars === 1 ? '' : 's'}${cls.length ? ', passengers ' + cls.join(', ') : ', no passengers'}${frozen.length ? ` (${frozen.length} frozen)` : ''}. Staterooms ${sp.rooms} / ${sp.have} used · ${a.free} bed${a.free === 1 ? '' : 's'} free · low berths ${sp.low} / ${sp.lowHave}${highDM ? ` · DM+${highDM} seeking high passengers (Core p.186)` : ''}</p>
    ${over ? `<p class="small warn-box">More people than ${sp.rooms > sp.have ? 'staterooms' : 'low berths'}: the referee decides what crowding costs (P6).</p>` : ''}
    ${MU.headerHTML(s)}${MU.arrivedHTML(s)}
    ${a.unplaced.length ? `<p class="small muted">Not placed in a room yet (each counted as the stateroom they need): ${a.unplaced.map(esc).join(', ')}.</p>` : ''}
    <table class="stack rooms"><thead><tr><th>Room</th><th>Type</th><th>Double</th><th>Occupants</th><th></th></tr></thead><tbody>
    ${s.rooms.map((r, i) => `<tr><td>${i + 1}</td>
      <td><select id="sd-kind-${i}" data-k="rooms.${i}.kind" aria-label="Room ${i + 1} type">${Object.entries(ROOMS).map(([k, v]) => opt(k, r.kind || 'standard', `${v.name} (${v.tons} t)`)).join('')}</select></td>
      <td><input type="checkbox" id="sd-dbl-${i}" data-k="rooms.${i}.double" ${r.double ? 'checked' : ''} aria-label="Room ${i + 1} double occupancy"></td>
      <td><div class="row tight wrap">${occSel(i, 0, r.occ?.[0])}${r.double ? occSel(i, 1, r.occ?.[1]) : ''}</div></td>
      <td><button class="icon" data-sd="delroom" data-i="${i}" aria-label="Remove stateroom ${i + 1}">✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">No staterooms.</td></tr>'}
    </tbody></table>
    <div class="row wrap"><button data-sd="addroom">Add stateroom</button><span class="small muted">Double occupancy costs nothing, but cramped quarters wear on a crew over time (HG p.24). Basic passengers share.</span></div>
    <h4>Passenger list</h4>
    ${awake.map(p => { const i = idx(p.id); return `<div class="item-row pax"><input id="sd-pn-${i}" data-k="manifest.${i}.name" value="${esc(p.name || '')}" placeholder="Name" aria-label="Passenger name">${clsSel(p, i)}${roomSel(p)}<input id="sd-pnote-${i}" data-k="manifest.${i}.note" value="${esc(p.note || '')}" placeholder="Note (business, story…)" aria-label="Note">${MU.rowExtras(s, p)}<button class="icon" data-sd="delpax" data-id="${esc(p.id)}" aria-label="Remove ${esc(paxLabel(p))} from the list">✕</button></div>`; }).join('') || '<p class="muted small">No passengers awake aboard.</p>'}
    <div class="row wrap"><select id="sd-newcls" aria-label="Class of the new passenger">${Object.entries(M.CLASSES).filter(([k]) => k !== 'low').map(([k, c]) => opt(k, 'middle', c.name)).join('')}</select><button data-sd="addpax">Add passenger</button><button class="primary" data-pl="book">Book passengers…</button><span class="small muted">Booking finds passengers, takes fares into the ledger and logs it (Core p.238-239).</span></div>
    <h4>Low berths</h4>
    <div class="row wrap"><label class="inline">Low berths <input id="s-lowBerths" class="short" data-k="lowBerths" type="number" min="0" value="${esc(s.lowBerths || 0)}"></label>
      <span class="small muted">Half a ton each, 1 Power per 10 (HG p.24). Frozen passengers are on the passenger list as Low.</span></div>
    ${frozen.map(p => { const i = idx(p.id); return `<div class="item-row lowocc"><input id="sd-low-${i}" data-k="manifest.${i}.name" value="${esc(p.name || '')}" placeholder="Sleeper's name" aria-label="Low passenger name"><input id="sd-lown-${i}" data-k="manifest.${i}.note" value="${esc(p.note || '')}" placeholder="Note" aria-label="Note">${MU.rowExtras(s, p)}<button class="icon" data-sd="delpax" data-id="${esc(p.id)}" aria-label="Remove sleeper">✕</button></div>`; }).join('')}
    <button data-sd="addlow" ${frozen.length >= (+s.lowBerths || 0) ? 'disabled' : ''}>Add a low passenger</button>
    <h4>Life support</h4>
    <p class="small">${cr(ls.total)} a month${ls.parts.length ? ': ' + ls.parts.map(esc).join(' + ') : ''} (Core p.154${ls.hr8 ? '; people’s share bought as stores, HR-8' : ''}). Now on the finances: ${cr(+s.finance?.life || 0)}. <button class="ghost" data-sd="setlife">Set life support to ${cr(ls.total)}</button></p>
  </section>`;
}

export function fittingsHTML(s) {
  ensure(s);
  const hp = hardpoints(s); const tl = tally(s);
  const groups = [...new Set(FITTINGS.map(f => f.g))];
  const fieldIn = d => d.field === 'repairDrones'
    ? `<label class="check"><input type="checkbox" data-k="repairDrones" ${s.repairDrones ? 'checked' : ''}> aboard</label>`
    : `<input type="number" class="short" min="0" data-k="${d.field}" value="${esc(s[d.field] || 0)}" aria-label="${esc(d.name)}">`;
  const row = (f, i) => {
    const d = FIT[f.key] || FIT.custom; const custom = f.key === 'custom' || !FIT[f.key];
    const nLabel = d.unit === 'ton' ? 'Tons' : d.unit === 'hull' ? 'Fitted' : 'Count';
    return `<tr><td>${custom ? `<input id="sd-fn-${i}" data-k="fit.${i}.name" value="${esc(f.name || '')}" placeholder="Component" aria-label="Component name">` : `<b>${esc(d.name)}</b>${d.tl ? ` <span class="small muted">TL${d.tl}</span>` : ''}`}</td>
      <td>${f.field ? fieldIn(d) : d.unit === 'hull' ? '<span class="small">yes</span>' : `<input id="sd-fc-${i}" type="number" class="short" min="0" step="${d.unit === 'ton' ? '0.5' : '1'}" data-k="fit.${i}.n" value="${esc(f.n ?? 1)}" aria-label="${nLabel}">`}</td>
      <td>${custom ? `<input id="sd-ft-${i}" type="number" class="short" min="0" step="0.5" data-k="fit.${i}.tons" value="${esc(f.tons ?? '')}" aria-label="Tons each">` : fitTons(s, f)}</td>
      <td class="small">${custom ? `<input id="sd-fe-${i}" data-k="fit.${i}.effect" value="${esc(f.effect || '')}" placeholder="What it does" aria-label="Effect">` : `${esc(d.effect)} <span class="muted">(${esc(d.page)})</span>`}</td>
      <td>${f.field ? '<span class="small muted" title="Kept with the damage and travel rules">linked</span>' : `<button class="icon" data-sd="delfit" data-i="${i}" aria-label="Remove ${esc(d.name)}">✕</button>`}</td></tr>`;
  };
  const p = tl.power;
  return `<section class="card" id="sd-fit">
    <h3>Components and craft <span class="hint">Core p.184-188; High Guard p.26, 43-63</span></h3>
    <div class="row wrap">
      <span class="tag ${hp.used > hp.max ? 'red' : ''}">${hp.firm ? 'Firmpoints' : 'Hardpoints'} ${hp.used} / ${hp.max} used${hp.spinal ? ` + ${hp.spinal} spinal mount${hp.spinal > 1 ? 's' : ''} (tonnage ÷ 100)` : ''}</span>
      <span class="tag">${+s.tons < 100 ? 'No airlock unless fitted' : `Airlocks ${airlocks(s)}`}</span>
      ${has(s, 'library') ? '<span class="tag ok">Library</span>' : ''}${has(s, 'medbay') ? `<span class="tag ok">Medical bay${fitCount(s, 'medbay') > 1 ? ' ×' + fitCount(s, 'medbay') : ''}</span>` : ''}${s.streamlined !== false || has(s, 'fuelScoop') ? '<span class="tag">Fuel scoops</span>' : ''}
    </div>
    <table class="stack fits"><thead><tr><th>Component</th><th>Count / tons</th><th>Tons</th><th>Effect</th><th></th></tr></thead><tbody>
      ${[...fieldRows(s).map(r => row(r, -1)), ...s.fit.map(row)].join('') || '<tr><td colspan="5" class="muted">Nothing fitted beyond the basics. Add a library, medical bay, drones or anything else from the list.</td></tr>'}
    </tbody></table>
    <div class="row wrap"><select id="sd-add" aria-label="Component to add">${groups.map(gr => `<optgroup label="${esc(gr)}">${FITTINGS.filter(f => f.g === gr && !(f.field && fitCount(s, f.key))).map(f => `<option value="${f.key}">${esc(f.name)}${f.unit === 'ton' ? ' (per ton)' : f.tons ? ` (${f.tons} t)` : ''}</option>`).join('')}</optgroup>`).join('')}</select><button data-sd="addfit">Add component</button></div>
    <h4>Craft and vehicles carried</h4>
    ${s.craft.map((c, i) => `<div class="item-row craft"><input id="sd-cn-${i}" data-k="craft.${i}.name" value="${esc(c.name || '')}" placeholder="Craft (e.g. ship's boat, air/raft)" aria-label="Craft name">
      <input id="sd-ct-${i}" type="number" min="0" step="0.5" data-k="craft.${i}.tons" value="${esc(c.tons ?? '')}" aria-label="Craft tons" title="Tons">
      <select id="sd-cb-${i}" data-k="craft.${i}.bay" aria-label="Carried in">${opt('docking', c.bay || 'docking', 'Docking space (+10%)')}${opt('hangar', c.bay, 'Full hangar (×2)')}${opt('clamp', c.bay, 'Docking clamp (outside)')}</select>
      <span class="small muted">${craftSpace(c)} t of ship, about MCr${Math.round(craftCost(c) * 100) / 100}</span>
      <button class="icon" data-sd="delcraft" data-i="${i}" aria-label="Remove craft">✕</button></div>`).join('') || '<p class="muted small">No craft carried.</p>'}
    <button data-sd="addcraft">Add craft</button>
    <h4>Tonnage and power</h4>
    <p class="small">${tl.rows.filter(([, v]) => v).map(([k, v]) => `${k} ${Math.round(v * 10) / 10}`).join(' · ')} = <b>${tl.listed}</b> of ${+s.tons || 0} tons.
      ${tl.rest >= 0 ? `The other ${tl.rest} tons are drives, power plant, armour, weapons and anything not listed.` : `<b class="neg">${-tl.rest} tons more than the hull.</b> Check the cargo capacity and the list.`}</p>
    <p class="small">Power: basic systems ${p.basic} + manoeuvre drive ${p.mdrive} + listed systems ${p.sys} = <b>${p.total}</b>${p.have ? ` of ${p.have}` : ''}; the jump drive needs ${p.jdrive} while jumping (HG p.17). Weapons are not counted.${p.have && p.total > p.have ? ' <b class="neg">More than the power plant makes: some systems must be off at a time (HG p.18).</b>' : ''}</p>
  </section>`;
}

// ---------- events ----------
export function change(el, s) {
  if (el.dataset.sdIn === 'grade') {
    const g = SENSORS[el.value]; if (!g) return false;
    s.sensors = { ...(s.sensors || {}), grade: el.value, type: g.name, dm: g.dm }; return true;
  }
  if (el.dataset.sdOcc) {
    ensure(s); const [i, j] = el.dataset.sdOcc.split('.').map(Number); const r = s.rooms[i]; if (!r) return false;
    r.occ = r.occ || []; const v = el.value;
    if (!v) { r.occ[j] = null; return true; }
    let who;
    if (v.startsWith('c:')) {
      who = { charId: v.slice(2) }; const k = M.roomOf(s, who);
      if (k >= 0 && k !== i) toast(`${store.get('chars', who.charId)?.name || 'They'} moved from room ${k + 1}`);
    } else if (v.startsWith('x:')) who = { paxId: v.slice(2) };
    else if (v.startsWith('n:')) who = { paxId: M.addPassenger(s, { cls: v.slice(2) }).id };
    else return false;
    M.place(s, who, i, j); return true;
  }
  if (el.dataset.sdRoom) {
    ensure(s); const i = +el.value;
    if (!M.place(s, { paxId: el.dataset.sdRoom }, i)) toast(`Room ${i + 1} is full: tick Double or free a bed first`);
    return true;
  }
  if (el.dataset.sdCls) { M.setClass(s, el.dataset.sdCls, el.value); return true; }
  return false;
}

// First room with a free bed (a Basic passenger may also share a double room)
const freeRoom = s => s.rooms.findIndex(r => M.beds(r) > M.occupants(s, r).length);

export function action(b, s) {
  ensure(s); const a = b.dataset.sd; const i = +b.dataset.i;
  if (a === 'addroom') s.rooms.push({ kind: 'standard', double: false, occ: [] });
  else if (a === 'delroom') s.rooms.splice(i, 1);
  else if (a === 'addpax') {
    const cls = b.closest('.row')?.querySelector('#sd-newcls')?.value || 'middle';
    const p = M.addPassenger(s, { cls }); const r = freeRoom(s); if (r >= 0) M.place(s, { paxId: p.id }, r);
  }
  else if (a === 'addlow') M.addPassenger(s, { cls: 'low' });
  else if (a === 'delpax') M.removePassenger(s, b.dataset.id);
  else if (a === 'addcraft') s.craft.push({ name: '', tons: 20, bay: 'docking' });
  else if (a === 'delcraft') s.craft.splice(i, 1);
  else if (a === 'delfit') s.fit.splice(i, 1);
  else if (a === 'addfit') {
    const key = b.closest('.row')?.querySelector('#sd-add')?.value; const d = FIT[key]; if (!d) return false;
    if (d.field === 'repairDrones') s.repairDrones = true;
    else if (d.field) s[d.field] = (+s[d.field] || 0) + (d.unit === 'ton' ? Math.max(1, Math.ceil((+s.tons || 0) / 100)) : 1);
    else s.fit.push(key === 'custom' ? { key, n: 1, name: '', tons: 1, effect: '' } : { key, n: d.unit === 'ton' ? (['extensionNet', 'towCable'].includes(key) ? Math.max(1, Math.ceil((+s.tons || 0) / 100)) : key === 'gravScreen' ? Math.max(1, Math.ceil((+s.tons || 0) / 200)) : key === 'commonArea' ? Math.max(1, s.rooms.length) : 1) : 1 });
  } else if (a === 'setlife') { s.finance = s.finance || {}; s.finance.life = lifeSupport(s).total; }
  else return false;
  s.staterooms = s.rooms.length;
  return true;
}
