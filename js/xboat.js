// Xboat, trade and other routes (spec 14): route records, import parsing, the derived Xboat flag,
// the news-delay tool and the map layer. Pure functions take a routes list; the defaults read the store.
import * as store from './store.js';

export const TYPES = ['xboat', 'trade', 'other'];
export const TYPE_NAME = { xboat: 'Xboat', trade: 'Trade', other: 'Other' };
export const XBOAT_JUMP = 4;      // HG p.158
export const HOP_DAYS = 8, HOP_LO = 7, HOP_HI = 9;   // house (R-6 / interpretation 2)
export const SHIP_DAYS = 10;      // days per parsec by ordinary ship (house, interpretation 3)

const COLS = 32, ROWS = 40;
const off0 = o => (Array.isArray(o) && o.length === 2 ? [+o[0] || 0, +o[1] || 0] : [0, 0]);
// absolute column and row, counting sector offsets (TravellerMap convention)
export const absPos = (hex, off) => { const [ox, oy] = off0(off); return [+String(hex).slice(0, 2) + ox * COLS, +String(hex).slice(2, 4) + oy * ROWS]; };
const cube = ([c, r]) => { const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; };
export const posDist = (p, q) => { const [x1, y1, z1] = cube(p), [x2, y2, z2] = cube(q); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); };
export const routeLen = r => posDist(absPos(r.a, r.aOff), absPos(r.b, r.bOff));
// node key: the bare hex inside the sector, hex@x,y outside it
export const nodeKey = (hex, off) => { const [ox, oy] = off0(off); return ox || oy ? `${hex}@${ox},${oy}` : hex; };
const keyPos = k => { const [hex, o] = k.split('@'); return absPos(hex, o ? o.split(',').map(Number) : [0, 0]); };
export const inSector = r => { const a = off0(r.aOff), b = off0(r.bOff); return !a[0] && !a[1] && !b[0] && !b[1]; };

// A link is undirected: the end with the lower absolute (column, row) comes first, so (b, a) and (a, b)
// give the same id and a duplicate replaces the old record.
export function makeRoute({ a, b, aOff, bOff, type = 'xboat', allegiance = '', source = 'import', note = '' }) {
  let A = { hex: String(a), off: off0(aOff) }, B = { hex: String(b), off: off0(bOff) };
  const pa = absPos(A.hex, A.off), pb = absPos(B.hex, B.off);
  if (pb[0] < pa[0] || (pb[0] === pa[0] && pb[1] < pa[1])) [A, B] = [B, A];
  if (!TYPES.includes(type)) type = 'other';
  const id = `rt-${type}-${nodeKey(A.hex, A.off)}-${nodeKey(B.hex, B.off)}`.replace(/[@,]/g, m => (m === '@' ? '_' : '.'));
  const r = { id, a: A.hex, b: B.hex, aOff: A.off, bOff: B.off, type, source };
  if (allegiance) r.allegiance = allegiance;
  if (note) r.note = note;
  return r;
}
const samePlace = r => r.a === r.b && r.aOff[0] === r.bOff[0] && r.aOff[1] === r.bOff[1];

// ---------- §2 import ----------
const typeWord = w => { w = String(w || '').toLowerCase(); return w === 'trade' ? 'trade' : w === 'other' ? 'other' : w === 'xboat' || w === 'x-boat' ? 'xboat' : null; };
// TravellerMap Type attribute. No Type: Xboat (interpretation 1, checked against the Spinward Marches
// metadata, whose 127 routes are all untyped) unless a non-Imperial Allegiance marks another network
// (open question 2: stored as other).
function tmType(type, alleg) {
  if (type) return /trade/i.test(type) ? 'trade' : /x-?boat|comm/i.test(type) ? 'xboat' : 'other';
  return alleg && !/^Im/.test(alleg) ? 'other' : 'xboat';
}
export function parseRoutes(text) {
  const routes = [], skipped = [];
  let rest = String(text || '').replace(/\r/g, '');
  // 1. TravellerMap metadata XML
  rest = rest.replace(/<Route\b([^>]*?)\/?>/g, (all, attrs) => {
    const at = {}; attrs.replace(/(\w+)\s*=\s*"([^"]*)"/g, (_, k, v) => { at[k] = v; });
    if (/^\d{4}$/.test(at.Start || '') && /^\d{4}$/.test(at.End || '')) {
      routes.push(makeRoute({ a: at.Start, b: at.End, aOff: [at.StartOffsetX, at.StartOffsetY], bOff: [at.EndOffsetX, at.EndOffsetY], type: tmType(at.Type, at.Allegiance), allegiance: at.Allegiance || '' }));
    } else skipped.push(all.trim());
    return '';
  });
  for (const raw of rest.split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('#') || l.startsWith('<') || l.startsWith('</')) continue;
    // 2. MSEC: route [x y] HHHH [x y] HHHH [type]
    let m = l.match(/^route\s+(?:(-?\d{1,2})\s+(-?\d{1,2})\s+)?(\d{4})\s+(?:(-?\d{1,2})\s+(-?\d{1,2})\s+)?(\d{4})(?:\s+(\S+))?/i);
    if (m) { routes.push(makeRoute({ a: m[3], b: m[6], aOff: m[1] != null ? [m[1], m[2]] : null, bOff: m[4] != null ? [m[4], m[5]] : null, type: typeWord(m[7]) || 'xboat' })); continue; }
    // 3. plain pairs, optionally followed by a type word
    m = l.match(/\b(\d{4})\b\D+?\b(\d{4})\b(?:\s+([A-Za-z-]+))?/);
    if (m) { routes.push(makeRoute({ a: m[1], b: m[2], type: typeWord(m[3]) || 'xboat' })); continue; }
    skipped.push(l);
  }
  const byId = new Map();
  for (const r of routes) if (!samePlace(r)) byId.set(r.id, r); else skipped.push(`${r.a} to itself`);
  return { routes: [...byId.values()], skipped };
}
// Import: "replace" removes every imported route first; hand-made and generated routes are kept.
export async function importRoutes(list, { replace = false } = {}) {
  if (replace) for (const r of store.all('routes')) if (r.source === 'import' && !list.some(n => n.id === r.id)) await store.del('routes', r.id);
  return store.putMany('routes', list.map(r => ({ ...r, source: 'import' })));
}
export const addManual = (a, b, type) => { const r = makeRoute({ a, b, type, source: 'manual' }); store.put('routes', r, 0); return r; };

// ---------- §4 the xboat flag ----------
// stored value: 'auto' (default), 'yes' or 'no'; an old boolean true loads as 'yes'
export const xboatSetting = s => (s?.xboat === true || s?.xboat === 'yes' ? 'yes' : s?.xboat === 'no' ? 'no' : 'auto');
let memo = null;
store.onChange(c => { if (c === 'routes' || c === '*') memo = null; });
const allRoutes = () => store.all('routes');
function endpoints(routes) {
  const set = new Set();
  for (const r of routes) if (r.type === 'xboat') { if (!off0(r.aOff).some(Boolean)) set.add(r.a); if (!off0(r.bOff).some(Boolean)) set.add(r.b); }
  return set;
}
export function xboatHexes(routes) {
  if (routes) return endpoints(routes);
  return memo || (memo = endpoints(allRoutes()));
}
export function onXboat(s, routes) {
  const v = xboatSetting(s);
  return v === 'yes' ? true : v === 'no' ? false : xboatHexes(routes).has(s.id || s.hex);
}
// links ending at an in-sector hex: [{ r, other, otherOff, len }]
export function linksAt(hex, routes = allRoutes()) {
  const out = [];
  for (const r of routes) {
    const ah = r.a === hex && !off0(r.aOff).some(Boolean), bh = r.b === hex && !off0(r.bOff).some(Boolean);
    if (ah) out.push({ r, other: r.b, otherOff: off0(r.bOff), len: routeLen(r) });
    else if (bh) out.push({ r, other: r.a, otherOff: off0(r.aOff), len: routeLen(r) });
  }
  return out.sort((x, y) => TYPES.indexOf(x.r.type) - TYPES.indexOf(y.r.type) || x.len - y.len || (x.other < y.other ? -1 : 1));
}

// ---------- §5 news delay ----------
// Path with the fewest Xboat hops (ties: fewer parsecs, interpretation 4). Off the network, the message
// goes by ordinary ship to the nearest route hex at 10 days a parsec (ties: the fastest total).
export function newsDelay(from, to, routes = allRoutes()) {
  const adj = new Map();
  const link = (k1, k2, pc) => { if (!adj.has(k1)) adj.set(k1, []); adj.get(k1).push([k2, pc]); };
  for (const r of routes) if (r.type === 'xboat') { const ka = nodeKey(r.a, r.aOff), kb = nodeKey(r.b, r.bOff), pc = routeLen(r); link(ka, kb, pc); link(kb, ka, pc); }
  const pf = keyPos(from), pt = keyPos(to);
  const direct = posDist(pf, pt);
  const shipOnly = { connected: false, days: direct * SHIP_DAYS, lo: direct * SHIP_DAYS, hi: direct * SHIP_DAYS, pc: direct, hops: 0, path: [] };
  if (from === to) return { connected: true, days: 0, lo: 0, hi: 0, hops: 0, path: [from], fromShip: 0, toShip: 0 };
  if (!adj.size) return shipOnly;
  const nearest = p => { let best = Infinity, list = []; for (const k of adj.keys()) { const d = posDist(p, keyPos(k)); if (d < best) { best = d; list = [k]; } else if (d === best) list.push(k); } return { d: best, list }; };
  const entry = adj.has(from) ? { d: 0, list: [from] } : nearest(pf);
  const exit = adj.has(to) ? { d: 0, list: [to] } : nearest(pt);
  let best = null;
  for (const e of entry.list) {
    // Dijkstra on (hops, parsecs)
    const dist = new Map([[e, [0, 0]]]), prev = new Map(), done = new Set();
    for (;;) {
      let u = null, du = null;
      for (const [k, v] of dist) if (!done.has(k) && (!du || v[0] < du[0] || (v[0] === du[0] && v[1] < du[1]))) { u = k; du = v; }
      if (u == null) break; done.add(u);
      for (const [w, pc] of adj.get(u) || []) { const nv = [du[0] + 1, du[1] + pc], ov = dist.get(w); if (!ov || nv[0] < ov[0] || (nv[0] === ov[0] && nv[1] < ov[1])) { dist.set(w, nv); prev.set(w, u); } }
    }
    for (const x of exit.list) {
      const v = dist.get(x); if (!v) continue;
      const days = v[0] * HOP_DAYS + (entry.d + exit.d) * SHIP_DAYS;
      if (!best || days < best.days || (days === best.days && v[1] < best.pc)) {
        const path = [x]; while (path[0] !== e) path.unshift(prev.get(path[0]));
        best = { days, hops: v[0], pc: v[1], path };
      }
    }
  }
  if (!best) return shipOnly;
  const ship = (entry.d + exit.d) * SHIP_DAYS;
  return { connected: true, days: best.days, lo: best.hops * HOP_LO + ship, hi: best.hops * HOP_HI + ship, hops: best.hops, pc: best.pc, path: best.path, fromShip: entry.d, toShip: exit.d };
}

// ---------- §3 map layer ----------
export const VIEW_DEFAULT = { xboat: true, trade: true, other: true };
export const routesView = () => ({ ...VIEW_DEFAULT, ...(store.get('meta', 'routesView') || {}) });
export function setRoutesView(type, on) { const v = { ...routesView(), [type]: !!on, id: 'routesView' }; store.put('meta', v, 0); }

// center(c, r) gives SVG coordinates for any absolute column and row; visible(c, r) says if a hex is on screen.
// path: node keys of a highlighted news path.
export function layer(center, visible, { path = null, routes = allRoutes(), R = 40, extra = '' } = {}) {
  const view = routesView();
  let out = '';
  for (const r of routes) {
    if (!view[r.type]) continue;
    const pa = absPos(r.a, r.aOff), pb = absPos(r.b, r.bOff);
    const ina = !off0(r.aOff).some(Boolean), inb = !off0(r.bOff).some(Boolean);
    if (!ina && !inb) continue;
    if (!(ina && visible(...pa)) && !(inb && visible(...pb))) continue;
    const [x1, y1] = center(...pa), [x2, y2] = center(...pb);
    const len = routeLen(r), long = r.type === 'xboat' && len > XBOAT_JUMP;
    if (ina && inb) { out += `<line class="xr ${r.type}${long ? ' long' : ''}${extra}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`; continue; }
    // leaving the sector: a short line from the inside hex towards the far one, ending in an arrow
    const [sx, sy, fx, fy, far, foff] = ina ? [x1, y1, x2, y2, r.b, off0(r.bOff)] : [x2, y2, x1, y1, r.a, off0(r.aOff)];
    const dx = fx - sx, dy = fy - sy, d = Math.hypot(dx, dy) || 1, L = Math.min(d, R * 1.5);
    out += `<line class="xr ${r.type} out" x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(sx + dx / d * L).toFixed(1)}" y2="${(sy + dy / d * L).toFixed(1)}" marker-end="url(#xr-arrow-${r.type})"><title>${TYPE_NAME[r.type]} route to ${far} in the sector at offset ${foff[0]}, ${foff[1]} (${len} pc)</title></line>`;
  }
  if (path && path.length > 1) {
    const pts = path.map(k => center(...keyPos(k)).map(v => v.toFixed(1)).join(',')).join(' ');
    out += `<polyline class="xr-path" points="${pts}"/>`;
  }
  if (!out) return '';
  if (!out.includes('marker-end')) return `<g class="xroutes${extra}">${out}</g>`;
  const defs = TYPES.map(t => `<marker id="xr-arrow-${t}" class="xr-arrow ${t}" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z"/></marker>`).join('');
  return `<g class="xroutes"><defs>${defs}</defs>${out}</g>`;
}
