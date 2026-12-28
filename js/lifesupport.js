// Life support stores (house rule HR-8; app/docs/22-life-support.md): Life Support Units (LSU), one
// person for one week. Pure rules and the weekly tally; the card and dialogs are in lifesupport-ui.js.
// This module imports nothing from the ship modules, so damage.js can use it without an import cycle.
//
// The record, `ship.ls`:
//   { food, plant,      // the two halves of the stores, in person-weeks: provisions (food and water) and plant stores;
//                       // 1 LSU = 1 of each, and each person uses 1 of each a week
//     at,               // campaign stamp the stores were last tallied to
//     weekStart,        // stamp the current week of use began
//     acc,              // LSU used so far this week (fractional; settled, rounded up, at the week's end)
//     ration,           // half rations on
//     adj,              // extra LSU a week set by hand (animals, exotic needs; negative for fast drug)
//     airUntil,         // stamp the air goes bad, once the plant stores are gone (null otherwise)
//     visit }           // { hex, limit, bought }: a Class D port's supply this visit
import { now } from './campaign.js';
import { hoursBetween, addHours, stampCmp, stampStr } from './travel.js';
import { parseUWP } from './rules.js';
import { chronicle } from './log.js';
import { rollExpr } from './dice.js';
import { on } from './campaign.js';
import * as F from './food.js';
import * as FG from './forage.js';
import * as store from './store.js';

// Dice, replaceable in tests
let rx = expr => rollExpr(expr)?.total ?? 0;
export const setRoller = f => { rx = f || (expr => rollExpr(expr)?.total ?? 0); };
export const roll = expr => rx(expr);

export const PER_ROOM = 26;          // HR-8 point 3: six months for one person per stateroom
export const PER_TON = 25;           // LSU in a ton of cargo space
export const WEEK = 168;             // hours
// HR-8 point 4: LSU a person a week by class. Characters (crew) are 1.
export const USE = { high: 2, middle: 1, basic: 1, working: 1, guest: 1, low: 0 };
// HR-8 point 6: price per LSU by port class; E and X sell provisions only (Cr125 a person-week)
export const PRICE = { A: 250, B: 250, C: 300, D: 400 };
export const PROVISIONS = 125;

export const has = s => !!(s && s.ls);
export const rooms = s => (Array.isArray(s.rooms) ? s.rooms.length : +s.staterooms || 0);
export const capacity = s => PER_ROOM * rooms(s);
export const stores = s => (has(s) ? Math.floor(Math.min(+s.ls.food || 0, +s.ls.plant || 0)) : 0);
// Stores beyond the plant's capacity sit in the hold: half an LSU each half, 25 LSU a ton (LS1)
export function holdLSU(s) {
  if (!has(s)) return 0; const cap = capacity(s);
  return (Math.max(0, (+s.ls.food || 0) - cap) + Math.max(0, (+s.ls.plant || 0) - cap)) / 2;
}
export const holdTons = s => Math.round(holdLSU(s) / PER_TON * 100) / 100;

// Set the stores. kind: 'full' (a new ship, point 7), 'used' (second-hand: 1D × 4 per stateroom, capped), or a number
export function setup(s, kind = 'full', t = now()) {
  const cap = capacity(s);
  let n = kind === 'full' ? cap : kind === 'used' ? Math.min(cap, Array.from({ length: rooms(s) }, () => rx('1D') * 4).reduce((a, b) => a + b, 0)) : Math.max(0, Math.round(+kind || 0));
  s.ls = { food: n, plant: n, at: t, weekStart: t, acc: 0, ration: false, adj: 0, airUntil: null, visit: null };
  return n;
}

// Weekly use. people = { chars, pax: [{ cls }] } (awake only), biosphere tons. Returns the rate and its parts.
// air: the share of plant stores used (1; 0.5 or 0 landed and open on a breathable world, HR-9 point 5)
export function weeklyUse(s, { chars = 0, pax = [], biosphere = 0, air = 1 } = {}) {
  const parts = []; let use = 0;
  if (chars) { use += chars; parts.push(`${chars} crew and characters × 1`); }
  const by = {}; for (const p of pax) by[p.cls] = (by[p.cls] || 0) + 1;
  for (const [k, n] of Object.entries(by)) { const u = USE[k] ?? 1; if (!u) continue; use += u * n; parts.push(`${n} ${k} × ${u}`); }
  const people = chars + pax.length, R = rooms(s);
  const extra = Math.max(0, people - 2 * R);
  if (extra) { use += extra; parts.push(`${extra} beyond 2 a stateroom +1 each (crowding)`); }
  const bio = Math.min(use, 2 * (+biosphere || 0)); if (bio) { use -= bio; parts.push(`biosphere −${bio} (LS2)`); }
  const adj = +s.ls?.adj || 0; if (adj) { use += adj; parts.push(`set by hand ${adj > 0 ? '+' : ''}${adj}`); }
  use = Math.max(0, use);
  if (s.ls?.ration) { use = use / 2; parts.push('half rations ÷ 2'); }
  const plant = use * air; if (air < 1) parts.push(air ? 'plant stores ÷ 2 (open to the air, HR-9)' : 'no plant stores (open to the air, HR-9)');
  return { use, plant, food: use, parts, people, crowded: extra > 0, overloaded: R > 0 ? people > 4 * R : people > 0 };
}

// Run the stores forward from ls.at to t at the given weekly rate. Each full week is settled (rounded up)
// at its end. Returns the log lines. Clock moved backwards: the tally point moves, nothing is used.
// use: LSU a week, or { food, plant } when the two halves differ (open air, HR-9 point 5)
export function tally(s, use, t = now(), { log = true } = {}) {
  const uf = typeof use === 'object' ? +use.food || 0 : +use || 0, up = typeof use === 'object' ? +(use.plant ?? use.food) || 0 : uf;
  if (!has(s)) return [];
  const L = s.ls, out = [];
  if (!L.at) { L.at = t; L.weekStart = t; return out; }
  let h = hoursBetween(L.at, t);
  if (h <= 0) { if (h < 0) { L.at = t; if (stampCmp(L.weekStart, t) > 0) L.weekStart = t; } return out; }
  let at = L.at;
  while (h > 0) {
    const end = addHours(L.weekStart, WEEK); const toEnd = hoursBetween(at, end);
    const step = Math.min(h, toEnd);
    L.acc = (+L.acc || 0) + uf * step / WEEK; L.accP = (+(L.accP ?? 0) || 0) + up * step / WEEK;
    at = addHours(at, step); h -= step;
    if (step >= toEnd) { out.push(...settle(s, end, log)); L.weekStart = end; }
  }
  L.at = t;
  return out;
}
function settle(s, end, log) {
  const L = s.ls, out = [];
  const n = Math.ceil((+L.acc || 0) - 1e-9), np = Math.ceil((+L.accP || 0) - 1e-9); L.acc = 0; L.accP = 0;
  const f0 = +L.food || 0, p0 = +L.plant || 0;
  L.food = Math.max(0, f0 - n); L.plant = Math.max(0, p0 - np);
  if (n || np) out.push(`Week to ${stampStr(end)}: ${n === np ? `${n} LSU used` : `${n} of provisions and ${np} of plant stores used`}${L.ration ? ' (half rations)' : ''}; ${stores(s)} LSU left`);
  if (L.ration && n) out.push('A week on half rations: it counts as starvation (Companion p.75; HR-8 point 8)');
  // Foraged food is eaten first; a harmful batch shows itself only now (HR-9 point 4, F2)
  for (const b of FG.eat(s, Math.min(n, f0))) {
    const line = `The foraged ${b.name} eaten this week was harmful: a toxin or disease for those who ate it (Companion p.67–74; the referee picks how bad)`;
    out.push(line); L.sick = { name: b.name, at: end };
    const sys = b.hex && store.get('systems', b.hex); const k = sys?.foods?.find(x => x.id === b.kindId);
    if (k && k.harmful && !k.knownHarm) { k.knownHarm = true; store.put('systems', sys, 0); }
  }
  if (f0 > 0 && L.food === 0) out.push('Provisions ran out: food and water are gone (Companion p.75–77)');
  if (p0 > 0 && L.plant === 0 && !L.airUntil) { const d = rx('1D'); L.airUntil = addHours(end, d * 24); out.push(`Plant stores ran out: the air plant runs on its loop for ${d} day${d > 1 ? 's' : ''}, until ${stampStr(L.airUntil)} (HR-8 point 8)`); }
  if (log) for (const x of out.slice(n || np ? 1 : 0)) chronicle('stores', `${s.name || 'Ship'}: ${x}.`, { shipId: s.id, stamp: end });
  return out;
}
export const weekEnd = s => addHours(s.ls.weekStart || now(), WEEK);
export const weeksLeft = (s, use) => (use > 0 ? Math.floor(stores(s) / use) : Infinity);

// Air (HR-8 point 8): 'ok', 'loop' (running on its loop until airUntil) or 'bad'
export function airState(s, t = now()) {
  if (!has(s) || (+s.ls.plant || 0) > 0 || !s.ls.airUntil) return 'ok';
  return stampCmp(t, s.ls.airUntil) >= 0 ? 'bad' : 'loop';
}
// The weekly Engineer (life support) Average 8+ check while provisions are left (point 8): success adds a week
export function airCheck(s, success, t = now()) {
  if (airState(s, t) === 'ok') return '';
  if (success) { s.ls.airUntil = addHours(s.ls.airUntil, WEEK); return `The air plant holds for another week, until ${stampStr(s.ls.airUntil)}`; }
  s.ls.airUntil = t; return 'The air plant fails: the air goes bad (suffocation, Core p.82)';
}

// ---------- buying (point 6) ----------
export function portOf(sys) { const u = parseUWP(sys?.uwp); return { cls: u?.port || '', pop: u?.pop ?? null }; }
// What a port sells. mode 'stores': LSU (A-D), or provisions at E and X; mode 'plant': plant stores alone at
// half price, Class D or better (HR-10 point 4). With the food score (HR-10) prices and supply follow the band.
// Returns { kind: 'lsu' | 'provisions' | 'plant' | 'none', price, limit (null = any), band, fs, why }.
export function offer(s, sys, { mode = 'stores', food = on('foodScore') } = {}) {
  const { cls, pop } = portOf(sys);
  const fs = food && sys ? F.score(sys) : null; const band = fs?.band || null;
  const none = why => ({ kind: 'none', cls, price: 0, limit: 0, why, band, fs });
  if (!sys) return none('the ship is not at a system');
  if (mode === 'plant') return F.PLANT_ONLY[cls] ? { kind: 'plant', cls, price: F.PLANT_ONLY[cls], limit: null, band, fs } : none('plant stores need a Class D starport or better');
  let kind;
  if (PRICE[cls]) kind = 'lsu';
  else if (cls === 'E' || cls === 'X') { if (!(pop > 0)) return none('no locals to buy from (Population 0)'); kind = 'provisions'; }
  else return none('no starport class recorded');
  const price = band ? F.price(band, cls) : kind === 'lsu' ? PRICE[cls] : PROVISIONS;
  const dice = band ? F.supply(band, cls, kind) : cls === 'D' ? '2D' : null;
  if (price == null || dice === 'none') return none(`a ${band.name} world: no ${kind === 'lsu' ? 'stores' : 'provisions'} for sale`);
  let limit = null;
  if (dice) { const v = visitOf(s, sys, kind, dice); limit = Math.max(0, v.limit - v.bought); }
  return { kind, cls, price, limit, band, fs, dice };
}
// A limited supply is rolled once a visit and kept until the ship is at another system (LS6)
function visitOf(s, sys, kind, dice) {
  let v = s.ls.visit; if (!v || v.hex !== sys.id) v = s.ls.visit = { hex: sys.id };
  if (!v[kind]) v[kind] = { limit: rx(dice) * 5, bought: 0, dice };
  return v[kind];
}
// The referee's optional 2D shortage roll: 2 is ×1.5, 12 is ×0.75
export function shortage() { const r = rx('2D'); return { roll: r, factor: r === 2 ? 1.5 : r === 12 ? 0.75 : 1 }; }
// Buy n LSU, person-weeks of provisions, or plant stores. Returns { n, cost, unit, kind } or null if refused.
export function buy(s, sys, n, { factor = 1, addLedger = null, mode = 'stores' } = {}) {
  const o = offer(s, sys, { mode }); n = Math.max(0, Math.round(+n || 0));
  if (o.kind === 'none' || !n) return null;
  if (o.limit != null) n = Math.min(n, o.limit); if (!n) return null;
  const unit = Math.round(o.price * factor / 5) * 5, cost = unit * n;
  if (o.kind !== 'plant') s.ls.food = (+s.ls.food || 0) + n;   // a person-week of provisions is one person's provisions half (point 1)
  if (o.kind !== 'provisions') s.ls.plant = (+s.ls.plant || 0) + n;
  if (o.limit != null && s.ls.visit?.[o.kind]) s.ls.visit[o.kind].bought += n;
  if ((+s.ls.plant || 0) > 0) s.ls.airUntil = null;
  if (o.fs && o.kind !== 'plant') { s.ls.variety = o.fs.variety; s.ls.varietyFrom = sys.name || sys.id; }   // HR-10 point 5
  const what = o.kind === 'lsu' ? `${n} LSU` : o.kind === 'plant' ? `${n} LSU of plant stores` : `${n} person-weeks of provisions`;
  const where = sys?.name || sys?.id || 'port';
  if (addLedger) addLedger(s, `Life support: ${what} at ${where} (${o.cls}${o.band && o.kind !== 'plant' ? ', ' + o.band.name : ''}, Cr${unit} each)`, -cost, { logged: true });
  chronicle('stores', `${s.name || 'Ship'}: bought ${what} at ${where} for Cr${cost.toLocaleString()}; ${stores(s)} LSU aboard.`, { shipId: s.id, hex: sys?.id || null, data: { n, cost, kind: o.kind } });
  return { n, cost, unit, kind: o.kind };
}

// A Cargo critical hit destroys 1D × 5 LSU in the hold for each Severity reached (point 3)
export function cargoHit(s, log) {
  const inHold = holdLSU(s); if (!inHold) return 0;
  const lose = Math.min(inHold, rx('1D') * 5), cap = capacity(s);
  // from each half's share of the hold, in half-LSU steps
  const fx = Math.max(0, s.ls.food - cap), px = Math.max(0, s.ls.plant - cap), tot = fx + px;
  const half = x => Math.round(x * 2) / 2;
  s.ls.food = Math.max(0, half(s.ls.food - 2 * lose * fx / tot)); s.ls.plant = Math.max(0, half(s.ls.plant - 2 * lose * px / tot));
  if (log) log.push(`Life support stores in the hold: ${lose} LSU destroyed (HR-8 point 3)`);
  return lose;
}
