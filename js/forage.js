// Foraging (house rule HR-9; app/docs/23-food-and-foraging.md): food from native life with Survival,
// water from oceans or ice, air from a breathable atmosphere. Pure rules; the dialog is forage-ui.js.
// Foraged food waits in `ship.ls.forage` until it is put in the stores (as provisions, HR-8 point 1).
import { parseUWP } from './rules.js';
import { rollExpr } from './dice.js';

let rx = expr => rollExpr(expr)?.total ?? 0;
export const setRoller = f => { rx = f || (expr => rollExpr(expr)?.total ?? 0); };
export const roll = expr => rx(expr);

// Native life of the world (WBH p.127-131): the referee's own figures (sys.life), else the WBH mainworld
export function lifeOf(sys) {
  if (sys?.life && sys.life.biomass != null) return { biomass: +sys.life.biomass || 0, compat: +sys.life.compat || 0, source: 'set' };
  const mw = sys?.wbh?.mw;
  if (mw && mw.biomass != null) return { biomass: +mw.biomass || 0, compat: +mw.compatibility || 0, source: 'wbh' };
  return { biomass: null, compat: null, source: null };
}
// Point 2: food needs Biomass 1+ and Compatibility 1+
export const canFood = l => (l.biomass ?? 0) >= 1 && (l.compat ?? 0) >= 1;
// Point 3: the Survival difficulty by Biomass
export const target = biomass => (biomass >= 10 ? 4 : biomass >= 7 ? 6 : biomass >= 4 ? 8 : 10);
export const DIFF_NAME = { 4: 'Easy', 6: 'Routine', 8: 'Average', 10: 'Difficult' };

// A day's foraging by one Traveller: Survival (INT) + dm against the Biomass difficulty
export function gather(l, dm = 0) {
  const tg = target(l.biomass), nat = rx('2D'), total = nat + dm, effect = total - tg;
  const ok = canFood(l) && total >= tg;
  const raw = ok ? Math.max(0, (rx('1D') + effect) * 2) : 0;
  return { nat, total, effect, target: tg, ok, raw, encounter: effect <= -6, harmful: nat === 2 };
}
// Hunting (point 3): usable meat is 40% of the animal's mass, in person-days of raw food
export const meat = kg => Math.floor((+kg || 0) * 0.4);

// Point 4: each kind of food has its own compatibility (the world's + 2D − 7), and may be harmful
export function newKind(l, name) {
  return { id: 'fk' + Math.random().toString(36).slice(2, 8), name: name || 'Unknown food', compat: Math.max(0, (l.compat || 0) + rx('2D') - 7), harmful: rx('1D') === 6, tested: false };
}
// Real food from raw: raw × compatibility × 10%, rounded down; 10+ is full value, 0 or less none
export const nutrition = (raw, compat) => (compat >= 10 ? Math.floor(raw) : compat <= 0 ? 0 : Math.floor(raw * compat / 10));

// Water (point 5): 'free' with Hydrographics 2+; 'work' with less (ice caps, belt ice); null without a UWP
export function waterOf(sys) {
  const u = parseUWP(sys?.uwp); if (!u) return null;
  return { kind: u.hyd >= 2 ? 'free' : 'work', vacuum: u.atm === 0, hyd: u.hyd };
}
// A day digging or melting ice: Survival or Engineer (life support) 8+, (1D + Effect) person-weeks
export function digWater(dm = 0) { const nat = rx('2D'), effect = nat + dm - 8; return { nat, effect, ok: effect >= 0, pw: effect >= 0 ? Math.max(0, rx('1D') + effect) : 0 }; }
// Purifying open water: no check with a fuel processor, otherwise Engineer (life support) 6+
export function purify(dm = 0, processor = false) { if (processor) return { ok: true, auto: true }; const nat = rx('2D'); return { nat, ok: nat + dm >= 6, effect: nat + dm - 6 }; }

// Air (point 5): the share of plant stores used while landed and open, by atmosphere code
export const airFactor = atm => ([5, 6, 8].includes(atm) ? 0 : [4, 7, 9].includes(atm) ? 0.5 : 1);

// Testing a food (point 4): Average 8+ Science (biology) or Medic (EDU), 1D hours, with a lab or medikit
export function testFood(dm = 0) { const nat = rx('2D'); return { nat, effect: nat + dm - 8, ok: nat + dm >= 8, hours: rx('1D') }; }

// ---------- the pending pool, ship.ls.forage = { food (person-days of real food), water (person-weeks), freeHex, batches } ----------
// Each batch keeps whether it is harmful, hidden from the crew until it is eaten (F2).
export const pool = s => { const p = (s.ls.forage = s.ls.forage || { food: 0, water: 0, freeHex: null }); p.batches = p.batches || []; return p; };
export function addBatch(s, { name, kindId = null, hex = null, food = 0, harmful = false }) {
  const p = pool(s); if (!(food > 0)) return;
  p.food = Math.round((p.food + food) * 10) / 10; p.batches.push({ name, kindId, hex, food, harmful: !!harmful });
}
// Put foraged food in the stores: 7 person-days of food and 7 of water make a person-week of provisions (point 1).
// Water is free where it was collected at this system; otherwise each person-week of food takes one of water.
// The batches go with it, oldest first, onto ship.ls.foraged, which is eaten before bought provisions.
export function store(s, hex) {
  const p = pool(s); const pwFood = p.food / 7; const free = p.freeHex && p.freeHex === hex;
  const pw = Math.floor((free ? pwFood : Math.min(pwFood, p.water)) * 10) / 10;
  if (pw <= 0) return 0;
  s.ls.food = Math.round(((+s.ls.food || 0) + pw) * 10) / 10;
  let days = pw * 7; const eaten = s.ls.foraged = s.ls.foraged || [];
  while (days > 1e-9 && p.batches.length) {
    const b = p.batches[0]; const t = Math.min(b.food, days);
    eaten.push({ name: b.name, kindId: b.kindId, hex: b.hex, pw: Math.round(t / 7 * 100) / 100, harmful: b.harmful });
    b.food = Math.round((b.food - t) * 10) / 10; days -= t; if (b.food <= 0) p.batches.shift();
  }
  p.food = Math.max(0, Math.round((p.food - pw * 7) * 10) / 10); if (!free) p.water = Math.round((p.water - pw) * 10) / 10;
  return pw;
}
// Eat n person-weeks of provisions: foraged batches first. Returns the harmful batches now eaten.
export function eat(s, n) {
  const q = s.ls?.foraged; if (!q?.length) return [];
  const bad = [];
  while (n > 1e-9 && q.length) {
    const b = q[0]; const t = Math.min(b.pw, n);
    if (b.harmful && !b.found) { b.found = true; bad.push(b); }
    b.pw = Math.round((b.pw - t) * 100) / 100; n -= t; if (b.pw <= 0) q.shift();
  }
  return bad;
}
