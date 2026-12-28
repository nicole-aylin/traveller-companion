// Ship damage, repair and maintenance (Mongoose 2e Core with High Guard): critical hits and sustained
// damage (Core p.168-170, HG p.27), jury-rigging (Core p.172), proper and hull repairs (Core p.159),
// starport repairs (Core p.257-258) and maintenance with the Poor Maintenance table (Core p.154).
// Rules only: no DOM. Every die goes through `rx`, so tests can force results (setRoller).
// Documented in app/docs/02-crew-ship-dice.md, "Damage, repair and maintenance".
import * as store from './store.js';
import { rollExpr } from './dice.js';
import { parseUWP } from './rules.js';
import { now } from './campaign.js';
import { addHours, stampCmp, hoursBetween, stampStr } from './travel.js';
import * as LS from './lifesupport.js';

// "1Dn" picks 1..n (a random weapon); everything else is a dice expression
const real = expr => { const m = /^1D(\d+)$/.exec(expr); return m ? 1 + Math.floor(Math.random() * +m[1]) : rollExpr(expr)?.total ?? 0; };
let rx = real;
export const setRoller = f => { rx = f || real; };
export const roll = expr => rx(expr);
// A task check through the same roller: 2D + DM against a target (Core p.59-62)
export function check(mod, target) {
  const nat = rx('2D'); const total = nat + mod; const effect = total - target;
  const outcome = effect <= -6 ? 'Exceptional failure' : effect <= -2 ? 'Failure' : effect === -1 ? 'Marginal failure' : effect === 0 ? 'Marginal success' : effect <= 5 ? 'Success' : 'Exceptional success';
  return { nat, total, effect, success: effect >= 0, outcome, target, mod };
}
const uid = () => Math.random().toString(36).slice(2, 9);

// ---------- tables ----------
// Critical Hit Location (Core p.169), indexed by the 2D total
export const CRIT_LOCATION = [null, null, 'Sensors', 'Power Plant', 'Fuel', 'Weapon', 'Armour', 'Hull', 'M-Drive', 'Cargo', 'J-Drive', 'Crew', 'Bridge'];
export const LOCATIONS = CRIT_LOCATION.slice(2);
// Critical Hit Effects (Core p.170), Severity 1-6, paraphrased
export const CRIT_EFFECTS = {
  Sensors: ['Sensor checks DM−2', 'Sensors out beyond Medium range', 'Sensors out beyond Short range', 'Sensors out beyond Close range', 'Sensors out beyond Adjacent range', 'Sensors disabled'],
  'Power Plant': ['Power −10%', 'Power −10%', 'Power −50%', 'Power 0', 'Power 0; Hull Severity +1', 'Power 0; Hull Severity +1D'],
  Fuel: ['Leak: 1D tons of fuel an hour', 'Leak: 1D tons of fuel a round', 'Lose 1D × 10% of the fuel', 'Fuel tank destroyed', 'Fuel tank destroyed; Hull Severity +1', 'Fuel tank destroyed; Hull Severity +1D'],
  Weapon: ['A random weapon DM−1', 'A random weapon disabled', 'A random weapon destroyed', 'A random weapon explodes; Hull Severity +1', 'D3 random weapons explode; Hull Severity +1', '1D random weapons explode; Hull Severity +1'],
  Armour: ['Armour −1', 'Armour −D3', 'Armour −1D', 'Armour −1D', 'Armour −2D; Hull Severity +1', 'Armour −2D; Hull Severity +1'],
  Hull: ['1D damage', '2D damage', '3D damage', '4D damage', '5D damage', '6D damage'],
  'M-Drive': ['Control checks DM−1', 'Control checks DM−1, Thrust −1', 'Control checks DM−1, Thrust −1', 'Control checks DM−1, Thrust −1', 'Thrust 0', 'Thrust 0; Hull Severity +1'],
  Cargo: ['10% of the cargo destroyed', '1D × 10% of the cargo destroyed', '2D × 10% of the cargo destroyed', 'All cargo destroyed', 'All cargo destroyed; Hull Severity +1', 'All cargo destroyed; Hull Severity +1'],
  'J-Drive': ['Jump checks DM−2', 'Jump drive disabled', 'Jump drive destroyed', 'Jump drive destroyed; Hull Severity +1', 'Jump drive destroyed; Hull Severity +1', 'Jump drive destroyed; Hull Severity +1'],
  Crew: ['A random occupant takes 1D damage', 'Life support fails within 1D hours', '1D occupants take 2D damage', 'Life support fails within 1D rounds', 'All occupants take 3D damage', 'Life support fails'],
  Bridge: ['A random bridge station disabled', 'Computer reboots: no software this round and next', 'Computer damaged: Bandwidth −50%', 'A random bridge station destroyed; its occupant takes 1D × 1D damage', 'Computer destroyed', 'A random bridge station destroyed; its occupant takes 1D × 1D damage; Hull Severity +1'],
};
// Hull Severity increase caused by each location's effect (Core p.170): a number, or a dice expression
const HULL_BUMP = { 'Power Plant': [0, 0, 0, 0, 1, '1D'], Fuel: [0, 0, 0, 0, 1, '1D'], Weapon: [0, 0, 0, 1, 1, 1], Armour: [0, 0, 0, 0, 1, 1], 'M-Drive': [0, 0, 0, 0, 0, 1], Cargo: [0, 0, 0, 0, 1, 1], 'J-Drive': [0, 0, 0, 1, 1, 1], Bridge: [0, 0, 0, 0, 0, 1] };
// High Guard p.27: ships over 5,000 tons, Cargo and Weapons and Crew
export const HG_CARGO_WEAPONS = ['2D% disabled', 'D3 × 10% disabled', '1D × 10% destroyed', 'All remaining destroyed', 'All remaining destroyed; Hull Severity +1', 'All remaining destroyed; Hull Severity +1'];
export const HG_CREW = ['1% of the crew killed or disabled', '5% of the crew killed or disabled; life support fails in 1D hours', '10% of the crew killed or disabled; DM−1 to all checks unless the crew is restored above 90%', '15% of the crew killed or disabled; life support fails in 1D rounds', '20% of the crew killed or disabled; DM−2 to all checks unless the crew is restored above 70%', '25% of the crew killed or disabled; life support fails; DM−4 to all checks unless the crew is restored above 25%'];
// Critical Hit Repair (Core p.159): spare parts in tons by Effect − Severity 1..6+ (interpretation D5)
export const CRIT_REPAIR_PARTS = [1, 1, 0.8, 0.6, 0.4, 0.2, 0];
// Poor Maintenance (Core p.154)
export const POOR_MAINT = [
  { lo: 2, hi: 4, key: 'fuel', text: 'Fuel leak: lose 1D × 10% of the fuel capacity' },
  { lo: 5, hi: 7, key: 'drive', text: 'Drive damaged (1D: 1-3 M-drive, Thrust −1 and Pilot checks DM−1; 4-6 J-drive disabled until repaired)' },
  { lo: 8, hi: 9, key: 'weapon', text: 'Weapon faulty: a random turret (or weapon) DM−1 to attack' },
  { lo: 10, hi: 12, key: 'power', text: 'Power plant: Power −25%, 1D damage ignoring armour, all crew 2D × 10 rads a week' },
];
export const poorMaintRow = n => POOR_MAINT.find(r => n >= r.lo && n <= r.hi) || (n < 2 ? POOR_MAINT[0] : POOR_MAINT[3]);
export const MOUNTS = ['turret', 'barbette', 'small bay', 'medium bay', 'large bay', 'spinal'];
export const MOUNT_NAMES = { turret: 'Turret', barbette: 'Barbette', 'small bay': 'Small bay', 'medium bay': 'Medium bay', 'large bay': 'Large bay', spinal: 'Spinal mount' };
export const SPARES_CR_PER_TON = 100000;
export const PORT_MECHANIC = 2; // house rule R-3.9
export const labourFor = (partsCr, rush = false) => Math.max(1000, Math.round(partsCr * 0.25)) * (rush ? 2 : 1);
// Berthing (Core p.258): 1D × this per week, by class
export const BERTHING_BASE = { A: 1000, B: 500, C: 100, D: 10, E: 0, X: 0 };

// ---------- helpers ----------
export const severityFor = effect => Math.max(0, (+effect || 0) - 5);
export const hits = s => (Array.isArray(s.critHits) ? s.critHits : []);
export const hitAt = (s, loc) => hits(s).find(h => h.loc === loc);
const big = s => (+s.tons || 0) > 5000;
// A jury-rig is in force while its `until` is in the future
export const juryOn = (h, t = now()) => !!(h?.jury?.until && stampCmp(t, h.jury.until) < 0);
export const active = (h, t = now()) => !!h && !juryOn(h, t);
export const wrecked = s => s.hull?.max > 0 && (+s.hull.cur || 0) <= 0;

// High Guard p.27: does a ship this size ignore critical hits from this mount?
export function hgIgnores(tons, mount) {
  const m = String(mount || '').toLowerCase(); tons = +tons || 0;
  if (!m || m === 'spinal') return false;
  if (tons > 100000) return m !== 'large bay';
  if (tons > 10000) return !['medium bay', 'large bay'].includes(m);
  if (tons > 2000) return ['turret', 'barbette'].includes(m);
  return false;
}
// Locations the ship doesn't have are rerolled (Core p.169; Armour 0 is interpretation D1)
export function hasLocation(s, loc) {
  if (loc === 'Weapon') return (s.weapons || []).length > 0;
  if (loc === 'J-Drive') return (+s.jump || 0) > 0;
  if (loc === 'Cargo') return (+s.cargo?.cap || 0) > 0;
  if (loc === 'Armour') return (+s.armour || 0) > 0;
  return true;
}
export function rollLocation(s) {
  for (let i = 0; i < 200; i++) { const loc = CRIT_LOCATION[rx('2D')]; if (loc && hasLocation(s, loc)) return loc; }
  return 'Hull';
}
// Stacking (Core p.169): the higher of the new Severity and the old + 1, at most 6; a location at 6 takes 6D instead
export function stackSeverity(old, sev) {
  if (!old) return { sev: Math.min(6, Math.max(1, sev)), extra: false };
  if (old >= 6) return { sev: 6, extra: true };
  return { sev: Math.min(6, Math.max(sev, old + 1)), extra: false };
}
export const thresholds = s => { const max = +s.hull?.max || 0; if (!max) return 0; return Math.floor(((max - Math.max(0, +s.hull.cur || 0)) * 10) / max + 1e-9); };

// ---------- applying damage ----------
// Hull damage, never below 0. Extra damage from critical hits ignores armour (Core p.169).
function damageHull(s, n, log, why) {
  n = Math.max(0, Math.round(n)); if (!n) return;
  s.hull = s.hull || { max: 0, cur: 0 };
  const before = +s.hull.cur || 0; s.hull.cur = Math.max(0, before - n);
  log.push(`${why}: ${n} damage, Hull ${before} → ${s.hull.cur}`);
  if (s.hull.cur <= 0 && before > 0) log.push('Hull 0: the ship is wrecked, inoperable and beyond economic repair (Core p.168)');
}
// One critical hit at a location. Returns the record.
export function hitLocation(s, loc, sev, source, log, { effects = true, at = now() } = {}) {
  s.critHits = hits(s);
  let h = hitAt(s, loc);
  const st = stackSeverity(h?.sev || 0, sev);
  if (st.extra) { log.push(`${loc} is already at Severity 6: 6D extra damage instead (Core p.169)`); damageHull(s, rx('6D'), log, `${loc} hit at Severity 6`); return h; }
  const old = h?.sev || 0;
  if (!h) { h = { id: uid(), loc, sev: st.sev, at, source, jury: null, destroyed: [], note: '', tries: 0 }; s.critHits.push(h); }
  else { h.sev = st.sev; h.at = at; h.source = source; h.jury = null; h.tries = 0; }
  log.push(`Critical hit: ${loc} Severity ${st.sev}${old ? ` (was ${old}; stacking, Core p.169)` : ''} (${source}): ${effectText(s, h)}`);
  if (effects && st.sev !== old) applyEffect(s, h, log);
  return h;
}
// Raise the Hull location's Severity by n (or a dice expression): applies the Hull effect for the new Severity
function bumpHull(s, n, log) {
  const by = typeof n === 'string' ? rx(n) : n; if (!by) return;
  s.critHits = hits(s);
  let h = hitAt(s, 'Hull');
  if (h && h.sev >= 6) { log.push('Hull is already at Severity 6: 6D extra damage'); damageHull(s, rx('6D'), log, 'Hull Severity 6'); return; }
  const sev = Math.min(6, (h?.sev || 0) + by);
  if (!h) { h = { id: uid(), loc: 'Hull', sev, at: now(), source: 'combat', jury: null, destroyed: [], note: '', tries: 0 }; s.critHits.push(h); } else { h.sev = sev; h.tries = 0; }
  log.push(`Hull Severity +${by} → ${sev}`);
  damageHull(s, rx(`${sev}D`), log, `Hull Severity ${sev}`);
}
// Weapons hit: pick at random among those not destroyed
function pickWeapons(s, h, n, state, log) {
  h.weapons = h.weapons || [];
  for (let k = 0; k < n; k++) {
    const ok = (s.weapons || []).map((w, i) => i).filter(i => !h.weapons.some(x => x.i === i && x.state === 'destroyed'));
    if (!ok.length) { log.push('No weapon left to hit'); return; }
    const i = ok[Math.min(ok.length - 1, Math.max(0, rx(`1D${ok.length}`) - 1))];
    const w = s.weapons[i]; let e = h.weapons.find(x => x.i === i);
    const rank = { dm: 1, disabled: 2, destroyed: 3 };
    if (!e) { e = { i, name: w.name, state }; h.weapons.push(e); } else if (rank[state] > rank[e.state]) e.state = state;
    if (e.state === 'destroyed' && !h.destroyed.includes(`weapon ${i + 1}`)) h.destroyed.push(`weapon ${i + 1}`);
    log.push(`Weapon ${i + 1} (${w.name}${w.mount ? ', ' + w.mount : ''}): ${e.state === 'dm' ? 'DM−1 to attack' : e.state}`);
  }
}
// Cargo losses from the largest lots first (interpretation D3)
export function removeCargo(s, pct, log) {
  const lots = s.cargo?.lots || []; const total = lots.reduce((t, l) => t + (+l.tons || 0), 0);
  let lose = Math.min(total, Math.round(total * Math.min(100, pct) / 100 * 10) / 10);
  const lost = [];
  for (const l of [...lots].sort((a, b) => (+b.tons || 0) - (+a.tons || 0))) {
    if (lose <= 0) break; const t = Math.min(+l.tons || 0, lose); l.tons = Math.round(((+l.tons || 0) - t) * 10) / 10; lose -= t; if (t) lost.push(`${t} t ${l.good}`);
  }
  if (s.cargo) s.cargo.lots = lots.filter(l => (+l.tons || 0) > 0);
  const desc = `Cargo destroyed (${Math.min(100, pct)}%): ${lost.join(', ') || 'the hold was empty'}`;
  log.push(desc);
  if (lost.length) (s.ledger = s.ledger || []).push({ at: Date.now(), t: now(), desc, amount: 0 });
  return lost;
}
// The one-off effects of reaching a Severity (Core p.170)
function applyEffect(s, h, log) {
  const sev = h.sev, L = h.loc;
  if (L === 'Hull') damageHull(s, rx(`${sev}D`), log, `Hull Severity ${sev}`);
  if (L === 'Fuel') {
    if (sev === 3) { const pct = rx('1D') * 10; const lose = Math.round((+s.fuel?.cur || 0) * pct / 100); s.fuel.cur = Math.max(0, (+s.fuel.cur || 0) - lose); log.push(`Fuel: lost ${pct}%, ${lose} tons`); }
    if (sev >= 4) { if (!h.destroyed.includes('fuel tank')) h.destroyed.push('fuel tank'); if (s.fuel) { log.push(`Fuel tank destroyed: ${s.fuel.cur || 0} tons of fuel lost (interpretation D16)`); s.fuel.cur = 0; } }
  }
  if (L === 'Weapon') {
    if (big(s)) log.push(`Over 5,000 tons (HG p.27): ${HG_CARGO_WEAPONS[sev - 1]} among the weapons; the referee applies it`);
    else if (sev === 1) pickWeapons(s, h, 1, 'dm', log);
    else if (sev === 2) pickWeapons(s, h, 1, 'disabled', log);
    else pickWeapons(s, h, sev <= 4 ? 1 : sev === 5 ? rx('D3') : rx('1D'), 'destroyed', log);
  }
  if (L === 'Armour') {
    const by = sev === 1 ? 1 : sev === 2 ? rx('D3') : sev <= 4 ? rx('1D') : rx('2D');
    const room = Math.max(0, (+s.armour || 0) - (+h.armourLoss || 0));
    h.armourLoss = (+h.armourLoss || 0) + Math.min(by, room); log.push(`Armour −${by}${by > room ? ` (only ${room} left)` : ''}`);
  }
  if (L === 'Cargo') {
    if (big(s)) log.push(`Over 5,000 tons (HG p.27): ${HG_CARGO_WEAPONS[sev - 1]} of the cargo, craft, passengers or other major systems; the referee applies it`);
    else { removeCargo(s, sev === 1 ? 10 : sev === 2 ? rx('1D') * 10 : sev === 3 ? rx('2D') * 10 : 100, log); if (LS.has(s)) LS.cargoHit(s, log); }
  }
  if (L === 'J-Drive' && sev >= 3 && !h.destroyed.includes('jump drive')) h.destroyed.push('jump drive');
  if (L === 'Bridge') {
    if (sev === 4 || sev === 6) { if (!h.destroyed.includes('bridge station')) h.destroyed.push('bridge station'); log.push(`Bridge station destroyed; its occupant takes ${rx('1D') * rx('1D')} damage`); }
    if (sev === 5 && !h.destroyed.includes('computer')) h.destroyed.push('computer');
  }
  if (L === 'Crew') {
    if (big(s)) log.push(`Over 5,000 tons (HG p.27): ${HG_CREW[sev - 1]}`);
    else log.push(['A random occupant takes ' + rx('1D') + ' damage', 'Life support fails in ' + rx('1D') + ' hours', rx('1D') + ' occupants take 2D damage each', 'Life support fails in ' + rx('1D') + ' rounds', 'All occupants take 3D damage each', 'Life support fails'][sev - 1] + ' (the referee applies it)');
  }
  const bump = HULL_BUMP[L]?.[sev - 1]; if (bump) bumpHull(s, bump, log);
}
// Sustained damage (Core p.169): a Severity 1 hit for each new 10% of starting Hull lost
export function checkSustained(s, log) {
  s.sustained = +s.sustained || 0;
  let guard = 0;
  while (thresholds(s) > s.sustained && !wrecked(s) && guard++ < 20) {
    s.sustained++;
    const loc = rollLocation(s);
    log.push(`Sustained damage: ${s.sustained * 10}% of starting Hull lost`);
    hitLocation(s, loc, 1, 'sustained', log);
  }
}
// The Damage dialog's Apply (Core p.168-169; HG p.27)
export function applyDamage(s, { damage = 0, effect = null, crit = null, mount = '', loc = null } = {}) {
  const log = [];
  if (+damage > 0) damageHull(s, +damage, log, 'Damage after armour');
  const eff = effect === '' || effect == null ? null : +effect;
  const want = crit == null ? eff != null && eff >= 6 : !!crit;
  if (want) {
    if (eff == null || eff < 6) log.push('No critical hit: it needs an Effect of 6 or more (Core p.168)');
    else if (+damage <= 0) log.push('No critical hit: the damage did not get past the armour (Core p.168)');
    else if (hgIgnores(s.tons, mount)) log.push(`No critical hit: a ${(+s.tons).toLocaleString()}-ton ship ignores critical hits from a ${MOUNT_NAMES[mount] || mount} (HG p.27)`);
    else hitLocation(s, loc && hasLocation(s, loc) ? loc : rollLocation(s), severityFor(eff), 'combat', log);
  }
  checkSustained(s, log);
  return log;
}

// ---------- what an active hit does (Core p.170) ----------
export const RANGE_ORDER = ['Adjacent', 'Close', 'Short', 'Medium', 'Long', 'Very Long', 'Distant'];
export function effects(s, t = now()) {
  const on = loc => { const h = hitAt(s, loc); return active(h, t) ? h.sev : 0; };
  const e = { sensorsDM: 0, sensorsMax: null, sensorsOff: false, power: +s.power || 0, thrust: +s.thrust || 0, controlDM: 0, jumpDM: 0, jumpBlocked: '', armour: +s.armour || 0, fuelCap: +s.fuel?.max || 0, weapon: {}, notes: [] };
  const se = on('Sensors'); if (se === 1) e.sensorsDM = -2; if (se >= 2 && se <= 5) e.sensorsMax = RANGE_ORDER[5 - se]; if (se === 6) e.sensorsOff = true;
  const pp = hitAt(s, 'Power Plant'); const ps = on('Power Plant');
  if (ps) { const cut = pp.source === 'maintenance' && ps === 3 ? 25 : ps <= 2 ? 10 : ps === 3 ? 50 : 100; e.power = Math.round(e.power * (100 - cut) / 100); }
  const m = on('M-Drive'); if (m >= 1 && m <= 4) e.controlDM = -1; if (m >= 2 && m <= 4) e.thrust = Math.max(0, e.thrust - 1); if (m >= 5) e.thrust = 0;
  const j = hitAt(s, 'J-Drive');
  if (j?.destroyed?.includes('jump drive')) e.jumpBlocked = 'the jump drive is destroyed';
  else if (active(j, t) && j.sev >= 2) e.jumpBlocked = 'the jump drive is disabled';
  else if (active(j, t) && j.sev === 1) e.jumpDM = -2;
  const ar = hitAt(s, 'Armour'); if (active(ar, t)) e.armour = Math.max(0, e.armour - (+ar.armourLoss || 0));
  const f = hitAt(s, 'Fuel'); if (f?.destroyed?.includes('fuel tank')) e.fuelCap = 0;
  if (active(f, t) && f.sev <= 2) e.notes.push(f.sev === 1 ? 'Fuel leak: 1D tons an hour' : 'Fuel leak: 1D tons a round');
  const w = hitAt(s, 'Weapon');
  for (const x of w?.weapons || []) { if (x.state === 'destroyed') e.weapon[x.i] = 'destroyed'; else if (active(w, t)) e.weapon[x.i] = x.state; }
  return e;
}
// Is a weapon (by index) still the one the hit named? Weapons removed later shift the list.
export function weaponState(s, i, t = now()) { const w = hitAt(s, 'Weapon'); const x = (w?.weapons || []).find(x => x.i === i); if (!x || s.weapons?.[i]?.name !== x.name) return ''; return effects(s, t).weapon[i] || ''; }
// DMs for the ship rolls, as [label, dm] pairs
export function rollExtra(s, kind, t = now()) {
  const e = effects(s, t); const out = [];
  if (kind === 'sensors' && e.sensorsDM) out.push(['Sensors critical hit (Core p.170)', e.sensorsDM]);
  if ((kind === 'pilot' || kind === 'scoop') && e.controlDM) out.push(['M-drive critical hit (Core p.170)', e.controlDM]);
  if (kind === 'jump' && e.jumpDM) out.push(['J-drive critical hit (Core p.170)', e.jumpDM]);
  return out;
}
export function refusal(s, kind, t = now()) {
  const e = effects(s, t);
  if (kind === 'sensors' && e.sensorsOff) return 'The sensors are disabled (critical hit, Severity 6)';
  if (kind === 'jump' && e.jumpBlocked) return `No jump: ${e.jumpBlocked} (critical hit)`;
  return '';
}
export function effectText(s, h) {
  if (big(s) && (h.loc === 'Cargo' || h.loc === 'Weapon')) return `${HG_CARGO_WEAPONS[h.sev - 1]} (HG p.27)`;
  if (big(s) && h.loc === 'Crew') return `${HG_CREW[h.sev - 1]} (HG p.27)`;
  if (h.loc === 'Power Plant' && h.source === 'maintenance' && h.sev === 3) return 'Power −25%; crew take 2D × 10 rads a week (Poor Maintenance)';
  return CRIT_EFFECTS[h.loc]?.[h.sev - 1] || '';
}
// Spot inspection (Starports p.29): any unrepaired critical hit, jury-rigged or not (interpretation D19)
export const unrepaired = s => hits(s).length > 0;

// ---------- jury-rigging (Core p.172) ----------
// Only malfunctions can be jury-rigged: not Hull, Armour or Cargo hits, fuel already lost or anything destroyed (D14)
export function canJury(h) {
  if (!h) return false;
  if (['Hull', 'Armour', 'Cargo'].includes(h.loc)) return false;
  if (h.loc === 'Fuel') return h.sev <= 2;
  if (h.loc === 'J-Drive') return h.sev <= 2;
  if (h.loc === 'Bridge') return h.sev !== 5;
  if (h.loc === 'Weapon') return (h.weapons || []).some(x => x.state !== 'destroyed') || !(h.weapons || []).length;
  return true;
}
// DM for an attempt: −Severity, +1 for each earlier attempt on the same hit
export const juryDM = h => -(h.sev || 0) + (+h.tries || 0);
export function juryResult(s, h, r, log = []) {
  h.tries = (+h.tries || 0) + 1;
  if (r.success) { const hrs = rx('1D'); h.jury = { until: addHours(now(), hrs) }; h.tries = 0; log.push(`${h.loc} jury-rigged for ${hrs} hours, until ${stampStr(h.jury.until)}`); }
  else log.push(`${h.loc}: jury-rig failed (next attempt DM+${h.tries} for persistence)`);
  return log;
}
// Repair drones (Core p.160): Engineer level counts as 1 or Electronics (remote ops), whichever is lower
export const droneLevel = remoteOps => Math.min(1, remoteOps);

// ---------- proper repairs (Core p.159) ----------
export const partsFor = (effect, sev) => CRIT_REPAIR_PARTS[Math.max(1, Math.min(6, (+effect || 0) - (+sev || 0)))];
export const canRepair = h => !!h && !(h.destroyed || []).length;
// After a check: clears the whole location if it succeeded and the parts are there (D6, D7)
export function repairResult(s, h, r, { port = false } = {}) {
  if (!r.success) return { done: false, parts: 0, msg: `${h.loc}: repair failed; the time is spent and no parts are used` };
  const parts = partsFor(r.effect, h.sev);
  if (!port && parts > (+s.spares || 0) + 1e-9) return { done: false, parts, missing: Math.round((parts - (+s.spares || 0)) * 10) / 10, msg: `${h.loc}: the repair needs ${parts} tons of spare parts and only ${+s.spares || 0} are aboard; nothing is used` };
  if (!port) s.spares = Math.round(((+s.spares || 0) - parts) * 10) / 10;
  clearHit(s, h.id);
  return { done: true, parts, msg: `${h.loc} repaired (Effect ${r.effect} − Severity ${h.sev}: ${parts} tons of spare parts${port ? ' from the port' : ''})` };
}
export function clearHit(s, id) {
  const h = hits(s).find(x => x.id === id); if (!h) return;
  s.critHits = hits(s).filter(x => x.id !== id);
  if (h.loc === 'Power Plant') clearRads(s);
}
// Replacing a destroyed item; the last one replaced clears the location (interpretation D15)
export function replaceItem(s, id, item) {
  const h = hits(s).find(x => x.id === id); if (!h) return false;
  h.destroyed = (h.destroyed || []).filter(x => x !== item);
  if (h.weapons) h.weapons = h.weapons.filter(x => !(x.state === 'destroyed' && `weapon ${x.i + 1}` === item));
  if (!h.destroyed.length) clearHit(s, id);
  return true;
}

// ---------- hull repair (Core p.159) ----------
export function hullRepair(s, { points = 1, mod = 0, port = false } = {}) {
  const res = { restored: 0, failures: 0, hours: 0, tons: 0, rolls: [], stop: '' };
  const need = () => (+s.hull.max || 0) - (+s.hull.cur || 0);
  if (wrecked(s)) { res.stop = 'the ship is wrecked (Hull 0): it is beyond repair (Core p.168)'; return res; }
  while (res.restored < points) {
    if (need() <= 0) { res.stop = 'the hull is fully repaired'; break; }
    if (!port && (+s.spares || 0) < 1 - 1e-9) { res.stop = 'the spare parts have run out'; break; }
    const r = check(mod, 6); res.rolls.push(r); res.hours++;
    if (r.success) { res.restored++; s.hull.cur = (+s.hull.cur || 0) + 1; res.tons++; if (!port) s.spares = Math.round(((+s.spares || 0) - 1) * 10) / 10; }
    else res.failures++;
    if (res.rolls.length > 500) break;
  }
  if (!res.stop) res.stop = `${points} points done`;
  s.sustained = Math.min(+s.sustained || 0, thresholds(s));
  return res;
}

// ---------- starports (Core p.257-258) ----------
export function portOf(s) {
  const sys = s.location?.hex ? store.get('systems', s.location.hex) : null;
  return { sys, cls: parseUWP(sys?.uwp)?.port || '' };
}
// What a port class can do: 'all' critical hits and hull, 'hull' only, or nothing
export const portRepairs = cls => (['A', 'B', 'C'].includes(cls) ? 'all' : cls === 'D' ? 'hull' : '');
export function shipyardFits(cls, tons) {
  tons = +tons || 0;
  if (cls === 'A') return true;
  if (cls === 'B') return tons >= 100 && tons <= 5000;
  if (cls === 'C') return tons < 100;
  return false;
}
// Port repair bill (house rule R-3.9): parts, labour, berthing for the days taken
export function portBill({ tons = 0, hours = 0, rush = false, weekly = 0, labour = null }) {
  const parts = Math.round(tons * SPARES_CR_PER_TON);
  const h = rush ? Math.ceil(hours / 2) : hours;
  const days = Math.max(1, Math.ceil(h / 24));
  const lab = labour != null ? +labour : labourFor(parts, rush);
  const berth = Math.round(days * (+weekly || 0) / 7);
  return { parts, labour: lab, berth, days, hours: h, total: parts + lab + berth };
}

// ---------- maintenance (Core p.154, p.183) ----------
export const maintFromCost = mcr => Math.round((+mcr || 0) * 1e6 / 12000);
const MONTH_H = 24 * 365 / 12;
export function yardState(s, t = now()) {
  if (!s.lastYard) return { state: 'none', months: null };
  const months = hoursBetween(s.lastYard, t) / MONTH_H;
  return { state: months > 12 ? 'red' : months > 11 ? 'amber' : 'ok', months };
}
// Pay one month (Core p.154): roll Poor Maintenance if already behind, then pay or skip
export function maintenanceMonth(s, { skip = false } = {}) {
  const log = []; const yard = yardState(s).state === 'red' ? 1 : 0;
  const periods = (+s.maintMonths || 0) + yard;
  let rollRes = null;
  if (periods >= 1) {
    const nat = rx('2D'); const tot = nat + periods;
    rollRes = { nat, total: tot, periods, hit: tot >= 8 };
    log.push(`Poor maintenance: 2D ${nat} + ${periods} (${+s.maintMonths || 0} months behind${yard ? ', yard visit overdue (interpretation D10)' : ''}) = ${tot}: ${tot >= 8 ? 'critical hit' : 'no effect'} (Core p.154)`);
    if (tot >= 8) rollRes.result = poorMaintenance(s, log);
  }
  if (skip) s.maintMonths = (+s.maintMonths || 0) + 1; else s.maintMonths = 0;
  log.push(skip ? `Maintenance skipped: ${s.maintMonths} months behind` : 'Maintenance paid: up to date (arrears are not charged, D11)');
  return { log, roll: rollRes };
}
export function poorMaintenance(s, log = []) {
  const n = rx('2D'); const row = poorMaintRow(n);
  log.push(`Poor Maintenance table 2D ${n}: ${row.text}`);
  if (row.key === 'fuel') {
    const pct = rx('1D') * 10; const lose = Math.round((+s.fuel?.max || 0) * pct / 100);
    if (s.fuel) s.fuel.cur = Math.max(0, (+s.fuel.cur || 0) - lose);
    log.push(`Fuel: ${pct}% of capacity lost, ${lose} tons`);
    hitLocation(s, 'Fuel', 3, 'maintenance', log, { effects: false });
  }
  if (row.key === 'drive') { const d = rx('1D'); hitLocation(s, d <= 3 ? 'M-Drive' : 'J-Drive', 2, 'maintenance', log); }
  if (row.key === 'weapon') { if ((s.weapons || []).length) hitLocation(s, 'Weapon', 1, 'maintenance', log); else log.push('No weapons fitted: no effect'); }
  if (row.key === 'power') {
    hitLocation(s, 'Power Plant', 3, 'maintenance', log);
    damageHull(s, rx('1D'), log, 'Power plant failure (ignores armour)');
    addRads(s, log);
    checkSustained(s, log);
  }
  return row;
}
// Radiation from a Poor Maintenance power plant hit: a note on each crew member, cleared with the repair
export const RADS_SOURCE = 'ship radiation';
function addRads(s, log) {
  for (const c of new Set((s.crew || []).map(x => x.charId).filter(Boolean))) {
    const ch = store.get('chars', c); if (!ch) continue;
    ch.conditions = (ch.conditions || []).filter(x => !(x.source === RADS_SOURCE && x.ship === s.id));
    ch.conditions.push({ id: uid(), name: `Radiation leak aboard ${s.name}: 2D × 10 rads a week`, source: RADS_SOURCE, ship: s.id, dm: 0, applies: 'all', stat: null, statLoss: 0, start: now(), until: null, note: 'Poor Maintenance power plant hit (Core p.154); cleared when the power plant is repaired' });
    store.put('chars', ch, 0);
  }
  log.push('Radiation: all crew take 2D × 10 rads a week until the power plant is repaired (noted on each crew member)');
}
function clearRads(s) {
  for (const ch of store.all('chars')) if ((ch.conditions || []).some(x => x.source === RADS_SOURCE && x.ship === s.id)) { ch.conditions = ch.conditions.filter(x => !(x.source === RADS_SOURCE && x.ship === s.id)); store.put('chars', ch, 0); }
}

// ---------- the Companion's jump drive states (Companion p.143) ----------
// "minor" and "major" repairs are done as a J-Drive hit of Severity 2 and 4 (interpretation D13)
export function companionDrive(s) {
  const st = s.jdrive?.state; if (st !== 'minor' && st !== 'major') return null;
  return { id: 'jdrive', loc: 'J-Drive', sev: st === 'minor' ? 2 : 4, source: 'companion', destroyed: [], jury: null, virtual: true };
}
