// Trade economics (spec 11): pure functions, no DOM. Far Trader (FT) numbers, Suns of Gold (SoG) structure,
// Mongoose dice. Tables are in econ-rules.js.
import { parseUWP, tradeCodes, GOODS, PASSAGE } from './rules.js';
import { withSeed } from './rng.js';
import { nd, sum, d6, d66 } from './dice.js';
import { hoursBetween } from './travel.js';
import { mainworldBody } from './wbh.js';
import * as R from './econ-rules.js';
export { FT_TL_MOD, FT_PORT_MOD } from './econ-rules.js';

const PORT_COL = { A: 0, B: 1, C: 2, D: 3, E: 4, X: 5 };
export const GURPS_CLASS = { A: 'V', B: 'IV', C: 'III', D: 'II', E: 'I', X: '0' };
const band = (table, x) => table.find(r => x <= r[0]);
const half = x => Math.floor(x * 2 + 1e-9) / 2;

// ---------- §1 World economics ----------
export const tlMod = tl => band(R.FT_TL_MOD, +tl || 0)[1];
export const uwtn = u => (!u || !u.pop ? 0 : tlMod(u.tl) + u.pop / 2);
export function portMod(uw, port) {
  const row = uw >= 7 ? 0 : uw >= 6 ? 1 : uw >= 5 ? 2 : uw >= 4 ? 3 : uw >= 3 ? 4 : uw >= 2 ? 5 : uw >= 1 ? 6 : 7;
  return R.FT_PORT_MOD[row][PORT_COL[port] ?? 5];
}
export function wtn(u) {
  if (!u || !u.pop) return { uwtn: 0, tl: 0, pop: 0, port: 0, wtn: 0 };
  const t = tlMod(u.tl), p = u.pop / 2, uw = t + p, pm = portMod(uw, u.port);
  return { uwtn: uw, tl: t, pop: p, port: pm, wtn: uw + pm };
}
export const tariff = pm => R.FT_TARIFF.find(([m]) => pm >= m)[1];
export function codesOf(s) {
  const u = parseUWP(s?.uwp); if (!s || !u) return [];
  return [...(s.codes?.length ? s.codes : tradeCodes(u))];
}
// FT's Extreme (Ex), read from the UWP (house, interpretation E3)
export function isEx(s) {
  const u = parseUWP(s?.uwp); if (!u) return false;
  if ([0, 1, 10, 11, 12].includes(u.atm) || u.size === 0 || codesOf(s).includes('Fl')) return true;
  const T = s.wbh?.main ? mainworldBody(s.wbh)?.phys?.temp : null;
  return T != null && (T < 220 || T > 330);
}
export function popCount(s) {
  const u = parseUWP(s?.uwp); if (!u || !u.pop) return 0;
  const m = +String(s.pbg || '').charAt(0); return (m >= 1 ? m : 1) * 10 ** u.pop;
}
export const basePci = tl => { const t = Math.max(0, +tl || 0); return t <= 13 ? R.FT_PCI[t] : Math.round(R.FT_PCI[13] * 1.6 ** (t - 13)); };
export function pci(s) {
  const u = parseUWP(s?.uwp); if (!u) return 0;
  const codes = codesOf(s); if (isEx(s)) codes.push('Ex');
  let m = 1; for (const [k, v] of Object.entries(R.FT_PCI_CLASS)) if (codes.includes(k)) m *= v; // stacking, interpretation E4
  return basePci(u.tl) * m;
}
export const gwp = s => pci(s) * popCount(s);
// Capitals from Cp / Cs in bases or remarks (TravellerMap convention, interpretation E8)
export const isCapital = (s, kind) => { const t = [s?.bases || '', s?.remarks || '', ...(s?.codes || [])].join(' '); return kind === 'sector' ? /\bCs\b/.test(t) : /\bCp\b/.test(t); };

// ---------- §2 Bilateral trade ----------
export const distMod = pc => band(R.FT_DIST_MOD, pc)[1];
export const longHaul = pc => band(R.FT_LONG_HAUL, pc)[1];
// Shortest jump path through occupied hexes, jumps of up to `jump` parsecs, out to `range` parsecs (interpretation E5)
export function paths(from, systems, { jump = 2, range = 6, dist }) {
  const best = new Map([[from, { d: 0, prev: null }]]); const open = [from];
  while (open.length) {
    open.sort((a, b) => best.get(a).d - best.get(b).d);
    const h = open.shift(); const dh = best.get(h).d;
    for (const o of systems) {
      if (o.id === h) continue; const j = dist(h, o.id); if (j > jump) continue;
      const n2 = dh + j; if (n2 > range) continue;
      const cur = best.get(o.id); if (!cur || n2 < cur.d) { best.set(o.id, { d: n2, prev: h }); if (!open.includes(o.id)) open.push(o.id); }
    }
  }
  return best;
}
// Fewest-jumps path (jumps of up to `jump`, then fewest parsecs), for FT p.18's jump-3 rule
export function pathsFewest(from, systems, { jump = 3, range = 6, dist }) {
  const best = new Map([[from, { d: 0, n: 0, prev: null }]]); const open = [from]; const cost = x => x.n * 1000 + x.d;
  while (open.length) {
    open.sort((a, b) => cost(best.get(a)) - cost(best.get(b)));
    const h = open.shift(); const bh = best.get(h);
    for (const o of systems) {
      if (o.id === h) continue; const j = dist(h, o.id); if (j > jump) continue;
      const nx = { d: bh.d + j, n: bh.n + 1, prev: h }; if (nx.d > range) continue;
      const cur = best.get(o.id); if (!cur || cost(nx) < cost(cur)) { best.set(o.id, nx); if (!open.includes(o.id)) open.push(o.id); }
    }
  }
  return best;
}
export function pathTo(tree, to) { const out = []; let h = to; while (h) { out.unshift(h); h = tree.get(h)?.prev; } return out; }
export const allegMatch = (a, b) => !(a?.allegiance || '').trim() || !(b?.allegiance || '').trim() || a.allegiance.trim() === b.allegiance.trim(); // interpretation E6
export function wtcm(a, b) {
  const ca = codesOf(a), cb = codesOf(b); if (isEx(a)) ca.push('Ex'); if (isEx(b)) cb.push('Ex');
  let m = 0; const steps = [];
  const pair = (x, y) => (ca.includes(x) && y.some(c => cb.includes(c))) || (cb.includes(x) && y.some(c => ca.includes(c)));
  if (pair('Ag', ['Ex', 'Na'])) { m += 0.5; steps.push('Ag with Ex or Na +0.5'); }
  if (pair('In', ['Ni'])) { m += 0.5; steps.push('In with Ni +0.5'); }
  if (!allegMatch(a, b)) { m -= 0.5; steps.push('different allegiances −0.5'); }
  return { m, steps };
}
export function btn(a, b, pc) {
  if (pc == null || !isFinite(pc)) return null;
  const wa = wtn(parseUWP(a.uwp)).wtn, wb = wtn(parseUWP(b.uwp)).wtn;
  const w = wtcm(a, b); const dm = distMod(pc);
  const raw = wa + wb + w.m - dm; const cap = Math.min(wa, wb) + 5;
  return { btn: Math.max(0, Math.min(raw, cap)), raw, cap, capped: raw > cap, wa, wb, wtcm: w, distMod: dm, pc };
}
export function pbtn(a, b, bt) {
  let p = bt; for (const s of [a, b]) { if (codesOf(s).includes('Ri')) p += 0.5; if (isCapital(s, 'sector')) p += 1; else if (isCapital(s, 'sub')) p += 0.5; }
  return p;
}
// Volume bands (FT p.16-17)
export function creditsBand(b) {
  b = half(b); if (b < 0) return [0, 0]; if (b < 0.5) return [0, 5];
  const n = Math.floor(b), h = b - n >= 0.5;
  return h ? [5 * 10 ** n, 10 ** (n + 1)] : [10 ** n, 5 * 10 ** n];
}
export const volBand = (kind, b) => creditsBand(b - R.FT_OFFSET[kind]);
export function dayBand(kind, b) {
  const t = kind === 'pax' ? R.FT_PAX_DAY : R.FT_TONS_DAY; b = half(b);
  if (b < t[0][0]) return [0, 0, 'day'];
  const r = [...t].reverse().find(x => b >= x[0]); return [r[1], r[2], r[3] || 'day'];
}
export const bandMid = ([lo, hi]) => (hi <= 0 ? 0 : lo > 0 ? Math.sqrt(lo * hi) : hi / Math.sqrt(10)); // interpretation E7
// FT's rolled value (p.16), seeded: bands from 1 → 1D−1 (rerolling 1s), then 2D−2; bands from 5 → 1D+4, then 2D−2
export function rollBand([lo, hi], seed) {
  if (hi <= 0) return 0;
  return withSeed(seed, () => {
    const from5 = lo > 0 && String(lo)[0] === '5'; const unit = lo > 0 ? (from5 ? lo / 5 : lo) : 1;
    let f; if (from5) f = d6() + 4; else { do { f = d6(); } while (f === 1); f -= 1; }
    const s2 = Math.min(9, sum(nd(2)) - 2);
    return Math.min(hi, Math.max(lo, Math.round((f + s2 / 10) * unit)));
  });
}
export const routeClassOf = b => R.FT_ROUTE.find(r => b >= r.btn) || null;
// Route building (FT p.18-19, interpretations E5, E10): every pair within `range` parsecs of jump path with BTN 8+
export function buildRoutes(systems, { jump = 2, range = 6, dist, jump3 = true }) {
  const list = systems.filter(s => /^\d{4}$/.test(s.id) && parseUWP(s.uwp));
  const byId = new Map(list.map(s => [s.id, s]));
  const routes = []; const edit = x => x.trade?.routes || {};
  for (const a of list) {
    const tree = paths(a.id, list, { jump, range, dist });
    const tree3 = jump < 3 && jump3 ? pathsFewest(a.id, list, { jump: 3, range, dist }) : null;
    for (const [h, { d }] of tree) {
      if (h <= a.id) continue; const b = byId.get(h);
      const bt = btn(a, b, d); if (!bt) continue;
      const removed = edit(a).remove?.includes(h) || edit(b).remove?.includes(a.id);
      const added = edit(a).add?.includes(h) || edit(b).add?.includes(a.id);
      const cls = routeClassOf(bt.btn) || (added ? R.FT_ROUTE[2] : null);
      if (!cls || removed) continue;
      let path = pathTo(tree, h), pc = d, bb = bt, j3 = false;
      // FT p.18: a jump-3 hop is allowed where a route of Feeder size or more saves a jump by it (interpretation E35)
      const t3 = tree3?.get(h);
      if (t3 && t3.n < path.length - 1) { const b3 = btn(a, b, t3.d); if (b3 && b3.btn >= R.FT_ROUTE[1].btn) { path = pathTo(tree3, h); pc = t3.d; bb = b3; j3 = true; } }
      const cls2 = routeClassOf(bb.btn) || cls;
      routes.push({ a: a.id, b: h, btn: bb.btn, pbtn: pbtn(a, b, bb.btn), cls: cls2.key, pc, path, added: !!added && !routeClassOf(bb.btn), ...(j3 ? { jump3: true } : {}) });
    }
  }
  // Promote (FT p.19): a world with no routes whose trade through one neighbour adds up to a Minor route gets one to that neighbour
  const onRoute = new Set(routes.flatMap(r => r.path));
  for (const w of list) {
    if (onRoute.has(w.id)) continue;
    const p = promoteFor(w, list, { jump, range, dist });
    if (!p || edit(w).remove?.includes(p.via) || edit(byId.get(p.via)).remove?.includes(w.id)) continue;
    const [x, y] = [w.id, p.via].sort();
    routes.push({ a: x, b: y, btn: p.btn, pbtn: 0, cls: 'minor', pc: dist(w.id, p.via), path: [x, y], promoted: true, from: w.id, sum: p.sum });
  }
  return routes;
}
// Trade volume behind a BTN, to add several up (Cr a year, the middle of FT's band, interpretation E7)
export const btnCredits = b => bandMid(creditsBand(b));
export function creditsBtn(cr) { let b = 0; while (b < 20 && btnCredits(b + 0.5) <= cr) b += 0.5; return b; }
// The neighbour that carries the most of world w's trade, and whether it adds up to a Minor route (interpretation E34)
export function promoteFor(w, list, { jump = 2, range = 6, dist }) {
  const tree = paths(w.id, list, { jump, range, dist }); const byId = new Map(list.map(s => [s.id, s]));
  const via = new Map();
  for (const [h, { d }] of tree) {
    if (h === w.id) continue; const bt = btn(w, byId.get(h), d); if (!bt || bt.btn <= 0) continue;
    const n = pathTo(tree, h)[1]; via.set(n, (via.get(n) || 0) + btnCredits(bt.btn));
  }
  const best = [...via].sort((x, y) => y[1] - x[1])[0]; if (!best) return null;
  return best[1] >= btnCredits(8) ? { via: best[0], sum: best[1], btn: creditsBtn(best[1]) } : null;
}
// Segments between neighbouring worlds on route paths, with FT's merge rule (p.18): three or more routes of one size
// between the same two worlds become one route of the next size up. Merges are suggested; the user accepts each.
const NEXT = { minor: 'feeder', feeder: 'main' };
export const segKey = (a, b) => [a, b].sort().join('-');
export function routeNetwork(routes, systems = []) {
  const merged = new Set(); for (const s of systems) for (const h of s.trade?.routes?.merge || []) merged.add(segKey(s.id, h));
  const segs = new Map();
  for (const r of routes) for (let i = 1; i < r.path.length; i++) {
    const [a, b] = [r.path[i - 1], r.path[i]].sort(); const k = a + '-' + b;
    const g = segs.get(k) || { a, b, key: k, count: { main: 0, feeder: 0, minor: 0 }, base: null, cls: null };
    g.count[r.cls]++; if ((RANK[g.base] || 0) < RANK[r.cls]) g.base = r.cls; segs.set(k, g);
  }
  const suggest = [];
  for (const g of segs.values()) {
    const up = ['minor', 'feeder'].filter(c => g.count[c] >= 3).map(c => NEXT[c]).sort((x, y) => RANK[y] - RANK[x])[0];
    g.merge = up && RANK[up] > RANK[g.base] ? up : null;
    g.merged = !!g.merge && merged.has(g.key);
    g.cls = g.merged ? g.merge : g.base;
    if (g.merge && !g.merged) suggest.push(g);
  }
  const classes = hexClasses(routes);
  for (const g of segs.values()) for (const h of [g.a, g.b]) if ((RANK[classes.get(h)] || 0) < RANK[g.cls]) classes.set(h, g.cls);
  return { segs, suggest, classes };
}
export const routeHash = (systems, o) => systems.filter(s => /^\d{4}$/.test(s.id)).map(s => [s.id, s.uwp, s.pbg, s.allegiance, s.bases, s.remarks, (s.codes || []).join(','), JSON.stringify(s.trade?.routes || '')].join('|')).join(';') + `#${o.jump}/${o.range}/${o.jump3 === false ? 0 : 1}`;
const RANK = { main: 3, feeder: 2, minor: 1 };
export function hexClasses(routes) {
  const m = new Map();
  for (const r of routes) for (const h of r.path) if ((RANK[m.get(h)] || 0) < RANK[r.cls]) m.set(h, r.cls);
  return m;
}
export function partners(hex, systems, o) {
  const list = systems.filter(s => /^\d{4}$/.test(s.id) && parseUWP(s.uwp)); const me = list.find(s => s.id === hex); if (!me) return [];
  const tree = paths(hex, list, o); const out = [];
  for (const [h, { d }] of tree) if (h !== hex) { const b = list.find(s => s.id === h); const bt = btn(me, b, d); if (bt) out.push({ s: b, ...bt, pbtn: pbtn(me, b, bt.btn), path: pathTo(tree, h) }); }
  return out.sort((x, y) => y.btn - x.btn || x.pc - y.pc);
}

// ---------- §3 Traffic ----------
export const freeShare = cls => (cls ? R.FT_ROUTE.find(r => r.key === cls).share : 1);
export function freightRateMult(weeks, pc, express = false) {
  const row = R.FT_FREIGHT_RATE.find(r => weeks >= r[0]) || R.FT_FREIGHT_RATE.at(-1);
  const col = express ? 3 : pc >= 2 ? 2 : 1; const tramp = R.FT_FREIGHT_RATE.at(-1)[pc >= 2 ? 2 : 1];
  return row[col] / tramp; // a tramp booking pays the Core rate (interpretation E11)
}
export const coreFreight = pc => PASSAGE.freight[Math.min(6, Math.max(1, pc)) - 1];
export const coreFare = (k, pc) => PASSAGE[k][Math.min(6, Math.max(1, pc)) - 1];
// FT p.23: jump-3 premium where there's no dedicated jump-3 route; voyage time read as the number of jumps
export const j3Premium = pc => Math.ceil(pc / 2) / Math.ceil(pc / 3);
// Calendar (interpretation E19: SoG month = 4 weeks)
export const daysOf = t => hoursBetween({ year: 0, day: 1, hour: 0 }, t) / 24;
export const weekIndex = t => Math.floor(daysOf(t) / 7);
export const monthIndex = t => Math.floor(daysOf(t) / 28);
// One weekly step (FT p.24, p.36): last + volatility × average × (4D − 14) + regress × (average − last)
export function seriesStep(last, avg, { vol, regress }, seed) {
  const r = withSeed(seed, () => sum(nd(4)) - 14);
  return Math.max(0, last + vol * avg * r + regress * (avg - last));
}
// Step a stored series {rate, freight, pax, paxVol, week} lazily up to `week` (interpretation E12).
// A new series starts at the averages 8 weeks back, so it opens already moving.
export function seriesAt(state, avg, week, key) {
  const st = state && state.week != null ? { ...state } : { rate: avg.rate, freight: avg.freight, pax: avg.pax, paxVol: avg.paxVol, week: week - 8 };
  while (st.week < week) {
    st.week++;
    for (const k of ['rate', 'freight', 'pax', 'paxVol']) st[k] = seriesStep(st[k], avg[k], R.SERIES[k], `series:${key}:${k}:${st.week}`);
  }
  return st;
}
// Lots for the week (FT p.25): 4D−4 tons each until the volume runs out; special handling on 12 on 2D (house)
export function weeklyLots(vol, seed) {
  return withSeed(seed, () => {
    const lots = []; let left = Math.round(vol); let guard = 0;
    while (left > 0 && guard++ < 5000) {
      const t = Math.min(left, Math.max(1, sum(nd(4)) - 4)); left -= t;
      const sp = sum(nd(2)) === 12 ? R.SPECIAL_HANDLING[1 + Math.floor(Math.random() * 4)][0] : '';
      lots.push({ tons: t, special: sp });
    }
    return lots;
  });
}

// ---------- §4 Friction and trouble ----------
export function friction(s) {
  const u = parseUWP(s?.uwp); if (!u) return { score: 0, calc: 0, terms: [] };
  const terms = [['Base', R.FRICTION_BASE]]; let f = R.FRICTION_BASE;
  const pm = wtn(u).port; const t = R.FRICTION_TARIFF(pm); if (t) { f += t; terms.push([`Tariff (port modifier ${pm}, ${tariff(pm)})`, t]); }
  const l = R.FRICTION_LAW(u.law); if (l) { f += l; terms.push([`Law ${u.law}`, l]); }
  const [g, gw] = R.FRICTION_GOV(u.gov); if (g) { f += g; terms.push([`Government ${u.gov} (${gw})`, g]); }
  const z = R.FRICTION_ZONE[s.zone] || 0; if (z) { f += z; terms.push([s.zone === 'R' ? 'Red zone' : 'Amber zone', z]); }
  const codes = codesOf(s);
  if (s.port?.feature === 'nexus' || (codes.includes('Hi') && codes.includes('Ri'))) { f -= 1; terms.push([s.port?.feature === 'nexus' ? 'Trade nexus' : 'Hi and Ri', -1]); }
  const adj = +s.trade?.frictionAdj || 0; if (adj) { f += adj; terms.push(['Exposed holdings', adj]); }
  const calc = Math.max(1, Math.min(6, f));
  const over = s.trade?.friction; const has = over != null && over !== '';
  return { score: has ? Math.max(0, +over) : calc, calc, terms, override: has };
}
export const frictionDM = (score, o) => -Math.max(0, score - (o.frictionBaseline ?? 2)) * (o.frictionScale || 1); // interpretation E15
export function sogType(s) {
  const u = parseUWP(s?.uwp) || {}; const c = codesOf(s); const rem = [s?.remarks || '', ...(s?.codes || [])].join(' ');
  if (s?.trade?.troubleType) return s.trade.troubleType;
  if (/^(As|Va|Kk|Hv|Dr|J-|Wc|Kr)/.test((s?.allegiance || '').trim()) || /\b(Asla|Varg|Droy|Hive|Kkre|Darr|Geon|Ithk|Llel)|\(/.test(rem)) return 'alien';
  if (s?.zone === 'R' || (u.gov === 7 && u.law === 0)) return 'savage';
  if ([10, 11, 13, 14, 15].includes(u.gov) && u.law >= 9) return 'tyrannical';
  if (c.includes('Lt') || u.tl <= 5) return 'primitive';
  if ((c.includes('Ri') && u.law <= 3) || (c.includes('Ht') && u.pop <= 6)) return 'decadent';
  if (c.includes('In')) return 'industrial';
  if (c.includes('Ag') || c.includes('Ga')) return 'agricultural';
  return 'cosmopolitan';
}
// Trouble threshold (SoG p.19 through Mongoose codes, house, interpretation E16); worst condition first
export function troubleThreshold(s, { security = 0 } = {}) {
  const u = parseUWP(s?.uwp) || {}; const c = codesOf(s);
  let t, why;
  if (([0, 7].includes(u.gov) && u.pop >= 6) || s?.zone === 'R') { t = 5; why = s?.zone === 'R' ? 'Red zone' : `Government ${u.gov} with Population ${u.pop}`; }
  else if ([6, 10, 11, 12, 13, 14, 15].includes(u.gov) || s?.zone === 'A') { t = 4; why = s?.zone === 'A' ? 'Amber zone' : `Government ${u.gov}`; }
  else if (u.port === 'A' && u.law >= 1 && u.law <= 7 && [1, 2, 3, 4, 5, 8, 9].includes(u.gov)) { t = 1; why = 'Class A port, moderate law and settled government'; }
  else if (c.includes('Ag') || c.includes('Ga')) { t = 2; why = 'Ag or Ga'; }
  else { t = 3; why = 'default'; }
  const over = s?.trade?.trouble; if (over != null && over !== '') { t = +over; why = 'set by hand'; }
  return { t: Math.max(0, t - security), why: security ? `${why}, corp security −${security}` : why };
}
export const rollDice = expr => { const m = String(expr).match(/^(\d+)D(\d+)?([+-]\d+)?$/i); if (!m) return +expr || 0; let t = 0; for (let i = 0; i < +m[1]; i++) t += 1 + Math.floor(Math.random() * (+m[2] || 6)); return t + (+m[3] || 0); };

// ---------- §5 SoG market ----------
export function tradeTable(s) {
  if (s?.trade?.table?.length === 10) return s.trade.table;
  const codes = codesOf(s);
  return withSeed(`tradetable:${s?.id}:${s?.uwp}`, () => {
    const own = GOODS.filter(g => g.avail !== 'All' && !g.illegal && g.avail.some(c => codes.includes(c))).map(g => g.d);
    const pick = []; while (own.length && pick.length < 5) pick.push(own.splice(Math.floor(Math.random() * own.length), 1)[0]);
    for (const g of GOODS.filter(x => x.avail === 'All')) if (pick.length < 10 && !pick.includes(g.d)) pick.push(g.d);
    let guard = 0; while (pick.length < 10 && guard++ < 200) { const r = d66().value; if (r < 61 && GOODS.some(g => g.d === r) && !pick.includes(r)) pick.push(r); }
    return pick;
  });
}
export const supplyCap = (s, mult = 1) => Math.floor(popCount(s) / 5000) * mult; // tons a month of one good (SoG p.14)

// ---------- §6 Far Trader speculative lots ----------
export const originPrice = r => band(R.FT_ORIGIN_PRICE, r)[1];
export const riskOf = r => band(R.FT_RISK, r)[1];
export const lotSizeOf = r => band(R.FT_LOT_SIZE, r);
export const affinityOf = r => band(R.FT_CLASS_MOD, r)[1];
export function reaction(r, risk) { const row = band(R.FT_REACTION, r); return { name: row[1], pct: row[{ low: 2, moderate: 3, high: 4 }[risk]] }; }
export const FT_GOOD_KEYS = Object.keys(R.FT_GOODS).map(Number);

// ---------- §7 Business ----------
export function holdingCostMult(s, o = {}) {
  const pop = popCount(s); const u = parseUWP(s?.uwp) || {};
  const mods = [];
  if (pop < 1e6) mods.push(R.HOLDING_COST_MOD[0]); if (pop > 9e6) mods.push(R.HOLDING_COST_MOD[1]);
  if (![5, 6, 8].includes(u.atm)) mods.push(R.HOLDING_COST_MOD[2]);
  if (u.size === 0 || [10, 11, 12].includes(u.atm)) mods.push(R.HOLDING_COST_MOD[3]);
  const up = mods.filter(m => m[1] > 1); const worst = up.length ? up.reduce((a, b) => (b[1] > a[1] ? b : a)) : mods[0] || null; // worst applies (SoG p.26)
  const scale = (o.businessCost ?? 10) * (pci(s) / R.FT_PCI[9] || 1); // interpretation E20
  return { mult: scale * (worst ? worst[1] : 1), scale, worst };
}
export const hqCost = (lvl, s, o) => Math.round(R.HQ_LEVELS[lvl][0] * holdingCostMult(s, o).mult);
export const hqPoints = lvl => (lvl ? R.HQ_LEVELS[lvl][1] : 0);
export function holdingSpec(key, level) { const h = R.HOLDINGS.find(x => x.key === key); const v = h?.[level] || h?.single; return h && v ? { h, cost: v[0], points: v[1], minPop: v[2], tl: R.SOG_TL[v[3]] ?? 0 } : null; }
export const pointsUsed = biz => (biz?.holdings || []).reduce((t, x) => t + (holdingSpec(x.key, x.level)?.points || 0), 0);
// Upgrades free to level 5; corrupt worlds (Friction 4+) want a scheme from level 3; trade hubs allow 7 (SoG p.24)
export const hqLimit = (fr, cls) => (cls === 'main' && fr <= 2 ? 7 : fr >= 4 ? 2 : 5);

// ---------- §8 Currency ----------
export function exchange(s) {
  const u = parseUWP(s?.uwp) || {}; const tl = Math.min(12, Math.max(0, u.tl || 0));
  const row = R.FT_EXCHANGE[tl]; const p = pci(s) || basePci(tl);
  const k = basePci(tl) / p; // a rich world's money is worth more (interpretation E22)
  return { localPerImp: row[0] * k, impPerLocal: 1 / (row[0] * k), tl };
}
export const localPriceMult = tl => R.FT_EXCHANGE[Math.min(12, Math.max(0, +tl || 0))][1] / R.FT_EXCHANGE[10][1]; // interpretation E23
export function transferTerms(bt, amount, dm) {
  if (bt > 10) return { kind: R.FT_TRANSFER[0].name, fee: 0, note: 'no fee; arrives after the round trip; the bank advances up to the short-term loan limit meanwhile' };
  if (bt > 8) return { kind: R.FT_TRANSFER[1].name, fee: 0.01, note: '1% fee; arrives after the round trip' };
  if (amount < 10000) return { kind: 'Mail', fee: 0.03, note: 'no bank: 3% by mail' };
  if (amount <= 100000) return { kind: 'Courier', fee: 0.05, note: 'no bank: 5% by courier' };
  return { kind: 'Chain of correspondent banks', fee: 0.02 * Math.max(1, dm), weeksPerPc: 3, note: `2% × distance modifier ${dm}, 3 weeks per parsec` };
}

// ---------- §11 Port operations ----------
export const packingOf = good => (good ? R.GOOD_PACKING[good.d] || 'breakbulk' : 'container');
export function loadHours(tons, packing, { hazard = false, extra = false } = {}) {
  let rate = R.FT_LOAD_RATE[packing]?.tph || 30; if (extra) rate *= R.FT_PORT_FEES.extraCrewSpeed; if (hazard) rate /= R.FT_PORT_FEES.hazardSlow;
  return tons / rate;
}
export function handlingFee(tons, packing, { extra = false } = {}) {
  const f = (R.FT_LOAD_RATE[packing]?.fee ?? 20) * tons * (extra ? R.FT_PORT_FEES.extraCrewMult : 1);
  return f > 0 ? Math.max(R.FT_PORT_FEES.minHandling, f) : 0;
}
export const termsIndex = k => R.TERMS.findIndex(t => t[0] === k);
// Advertising (FT p.74): +1 a week from Cr30, +1 more a week per tenfold spend (interpretation E29 caps it)
export function advertDM(adverts, hex, arriveT, cap = R.ADVERT_CAP) {
  let best = 0;
  for (const x of (adverts || []).filter(a => a.hex === hex && !a.cancelled)) {
    const sp = +x.spend || 0; if (sp < 30) continue;
    const weeks = Math.max(0, Math.floor(hoursBetween(x.posted, arriveT) / 168));
    best = Math.max(best, weeks * (1 + Math.floor(Math.log10(sp / 30) + 1e-9)));
  }
  return Math.min(cap, best);
}
