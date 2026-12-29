// The ship's locker (house rule HR-11, General and Utility only; app/docs/24-ships-locker.md): small stores
// kept as points, spent on tasks by difficulty and restocked at ports. The Repair section is not used:
// repairs stay with Core spare parts by the ton (R-3). Pure rules; the card and dialogs are locker-ui.js.
//
// The record, `ship.locker`: { general, utility, chest (hope chest points), extra: [{ kind, section }] }
import { rollExpr } from './dice.js';
import { parseUWP } from './rules.js';

let rx = expr => rollExpr(expr)?.total ?? 0;
export const setRoller = f => { rx = f || (expr => rollExpr(expr)?.total ?? 0); };
export const roll = expr => rx(expr);

export const SECTIONS = { general: 'General', utility: 'Utility' };
// Point 4: the parts cost of a General task by difficulty (2e target)
export const TASKS = [
  { key: 'simple', name: 'Simple', target: 2, cost: '1D-3' },
  { key: 'easy', name: 'Easy', target: 4, cost: '1D-2' },
  { key: 'routine', name: 'Routine', target: 6, cost: '1D-1' },
  { key: 'average', name: 'Average', target: 8, cost: '1D' },
  { key: 'difficult', name: 'Difficult', target: 10, cost: '2D' },
  { key: 'vdifficult', name: 'Very Difficult', target: 12, cost: '3D' },
  { key: 'formidable', name: 'Formidable', target: 14, cost: '4D' },
];
export const task = key => TASKS.find(t => t.key === key) || TASKS[3];
// One difficulty step harder (improvised parts, the hope chest), capped at Formidable
export const harder = key => TASKS[Math.min(TASKS.length - 1, TASKS.findIndex(t => t.key === key) + 1)].key;

// Point 9: extra lockers (from cargo). The hope chest's points count as any section.
export const EXTRA = {
  standard: { name: 'Standard locker', tons: 1, points: 100, cost: 100000 },
  compact: { name: 'Compact locker', tons: 0.5, points: 50, cost: 50000 },
  chest: { name: 'Hope chest', tons: 0.1, points: 50, cost: 100000 },
};
export const RESTOCK_POINT = 400, RESTOCK_ROOM = 100;   // point 6

export const has = s => !!(s && s.locker);
const mcr = s => Math.max(0, +s.cost || 0);
// Point 2: a new ship's points (also the base of the cap)
export const newPoints = s => ({ general: Math.max(10, Math.floor(mcr(s) / 3)), utility: Math.floor(mcr(s)) });
// Point 8: each section to 125% of its new-ship points, plus extra lockers assigned to it (LK2)
export function cap(s) {
  const n = newPoints(s); const c = { general: Math.floor(n.general * 1.25), utility: Math.floor(n.utility * 1.25), chest: 0 };
  for (const x of s.locker?.extra || []) { const d = EXTRA[x.kind]; if (!d) continue; if (x.kind === 'chest') c.chest += d.points; else c[x.section === 'utility' ? 'utility' : 'general'] += d.points; }
  return c;
}
// Set up the locker: 'new' (point 2's new-ship figures) or 'old' (1D−3 a block of MCr10 for General, 1D for Utility)
export function setup(s, kind = 'new') {
  let g, u;
  if (kind === 'old') { const blocks = Math.floor(mcr(s) / 10); g = 0; u = 0; for (let i = 0; i < blocks; i++) { g += Math.max(0, rx('1D') - 3); u += rx('1D'); } }
  else ({ general: g, utility: u } = newPoints(s));
  s.locker = { general: g, utility: u, chest: 0, extra: s.locker?.extra || [] };
  return s.locker;
}
// Point 3: 1 ton per 100 points (rounded up), from the common area if the ship has one; extra lockers from cargo
export function space(s, { commonArea = false } = {}) {
  if (!has(s)) return { base: 0, extra: 0, cargo: 0 };
  const L = s.locker; const base = Math.ceil(((+L.general || 0) + (+L.utility || 0)) / 100);
  const extra = (L.extra || []).reduce((t, x) => t + (EXTRA[x.kind]?.tons || 0), 0);
  return { base, extra, cargo: Math.round(((commonArea ? 0 : base) + extra) * 10) / 10, inCommon: commonArea };
}
export const total = s => (+s.locker?.general || 0) + (+s.locker?.utility || 0);

// The cost of a task: roll it before the check (the referee may tell the player). Below 0 is 0.
export const rollCost = key => Math.max(0, rx(task(key).cost));
// Can it be paid? General first, then Utility (point 5); the hope chest only when chosen
export function canPay(s, cost, { chest = false } = {}) { return chest ? (+s.locker.chest || 0) >= cost : total(s) >= cost; }
// Pay for a task. Points are spent whatever the result; Effect −4 or worse doubles them (point 5).
// Returns { spent, fromGeneral, fromUtility, fromChest, short } (short: points the locker couldn't cover after doubling).
export function pay(s, cost, effect = 0, { chest = false } = {}) {
  const L = s.locker; let need = effect <= -4 ? cost * 2 : cost; const out = { spent: 0, fromGeneral: 0, fromUtility: 0, fromChest: 0, short: 0, doubled: effect <= -4 };
  if (chest) { const t = Math.min(need, +L.chest || 0); L.chest -= t; out.fromChest = t; need -= t; }
  else {
    const g = Math.min(need, +L.general || 0); L.general -= g; out.fromGeneral = g; need -= g;
    const u = Math.min(need, +L.utility || 0); L.utility -= u; out.fromUtility = u; need -= u;
  }
  out.spent = out.fromGeneral + out.fromUtility + out.fromChest; out.short = need;
  return out;
}

// ---------- restocking (point 6) ----------
// What a port needs: 'free' (Class C or better, no roll), a Broker or Streetwise check (D: 10+, E and X: 14+), or nothing
export function restockAt(sys) {
  const port = parseUWP(sys?.uwp)?.port || '';
  if (['A', 'B', 'C'].includes(port)) return { port, check: null };
  if (port === 'D') return { port, check: 10 };
  if (port === 'E' || port === 'X') return { port, check: 14 };
  return { port, check: null, none: true };
}
// The price of a restock: Cr400 a point plus Cr100 a stateroom each time
export const restockCost = (points, rooms) => (points > 0 ? points * RESTOCK_POINT + rooms * RESTOCK_ROOM : 0);
// Fill sections up to the cap (want: { general, utility, chest } points to add, each limited by the cap)
export function restock(s, want) {
  const c = cap(s), L = s.locker, got = {};
  for (const k of ['general', 'utility', 'chest']) { const room = Math.max(0, c[k] - (+L[k] || 0)); got[k] = Math.max(0, Math.min(room, Math.round(+want[k] || 0))); L[k] = (+L[k] || 0) + got[k]; }
  got.total = got.general + got.utility + got.chest;
  return got;
}
