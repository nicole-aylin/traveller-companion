// Generate an Xboat network (03 "Generating a network"): connect the key worlds by the shortest
// connections (Core p.247) in jumps of up to 4 parsecs (HG p.158). Interpretations X6-X8.
import * as store from './store.js';
import { parseUWP } from './rules.js';
import { isImperial } from './ports.js';
import { hexDist } from './routes.js';
import * as XB from './xboat.js';

const HOP = 1000;   // path cost: hops first, then parsecs (X8)
export const GEN_DEFAULTS = { wBases: true, capitals: true, shortcuts: true, scSave: 3 };

// Why a system is a key world, or '' (X7)
export function keyReason(s, o = GEN_DEFAULTS) {
  const u = parseUWP(s.uwp); if (!u) return '';
  const b = s.bases || '', rem = ' ' + (s.remarks || '') + ' ';
  if (u.port === 'A') return 'Class A starport';
  if (/[NK]/.test(b)) return 'naval base';
  if (o.wBases && /W/.test(b)) return 'way station';
  if (o.capitals && /\sC[psx]\s/.test(rem)) return 'capital';
  return '';
}

export function generateNetwork(systems = store.all('systems'), opts = {}) {
  const o = { ...GEN_DEFAULTS, ...opts };
  const imperial = systems.filter(s => parseUWP(s.uwp) && isImperial(s)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const keys = imperial.filter(s => keyReason(s, o)).map(s => s.id);
  const keySet = new Set(keys);
  // stops: Imperial systems, Red zones only when they are key worlds (X7)
  const stops = imperial.filter(s => s.zone !== 'R' || keySet.has(s.id)).map(s => s.id);
  const adj = new Map(stops.map(h => [h, []]));
  for (let i = 0; i < stops.length; i++) for (let j = i + 1; j < stops.length; j++) {
    const d = hexDist(stops[i], stops[j]);
    if (d <= XB.XBOAT_JUMP) { adj.get(stops[i]).push([stops[j], d]); adj.get(stops[j]).push([stops[i], d]); }
  }
  const dijkstra = src => {
    const dist = new Map([[src, 0]]), prev = new Map(), done = new Set();
    for (;;) {
      let u = null, du = Infinity;
      for (const [k, v] of dist) if (!done.has(k) && (v < du || (v === du && k < u))) { u = k; du = v; }
      if (u == null) break; done.add(u);
      for (const [w, pc] of adj.get(u)) { const nv = du + HOP + pc; if (!dist.has(w) || nv < dist.get(w)) { dist.set(w, nv); prev.set(w, u); } }
    }
    return { dist, prev };
  };
  const sp = new Map(keys.map(k => [k, dijkstra(k)]));
  const pathOf = (a, b) => { const { prev } = sp.get(a); const p = [b]; while (p[0] !== a) p.unshift(prev.get(p[0])); return p; };
  // minimum spanning tree over the key worlds, then each tree link expanded to its path (X6)
  const pairs = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const c = sp.get(keys[i]).dist.get(keys[j]); if (c != null) pairs.push([c, keys[i], keys[j]]); }
  pairs.sort((x, y) => x[0] - y[0] || (x[1] + x[2] < y[1] + y[2] ? -1 : 1));
  const parent = new Map(keys.map(k => [k, k]));
  const find = k => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  const edges = new Set(), net = new Map();
  const addPath = p => { for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1] < p[i] ? [p[i - 1], p[i]] : [p[i], p[i - 1]]; if (edges.has(x + '|' + y)) continue; edges.add(x + '|' + y); for (const [m, n] of [[x, y], [y, x]]) { if (!net.has(m)) net.set(m, new Set()); net.get(m).add(n); } } };
  for (const [, a, b] of pairs) { const ra = find(a), rb = find(b); if (ra === rb) continue; parent.set(ra, rb); addPath(pathOf(a, b)); }
  // shortcuts (X6): a single jump of up to 4 pc between two hexes already on the network, when the
  // network makes that trip at least scSave jumps longer. The biggest saving first, one at a time.
  const netHops = a => { const d = new Map([[a, 0]]), q = [a]; while (q.length) { const u = q.shift(); for (const w of net.get(u) || []) if (!d.has(w)) { d.set(w, d.get(u) + 1); q.push(w); } } return d; };
  let shortcuts = 0;
  if (o.shortcuts) for (let guard = 0; guard < 200; guard++) {
    const nodes = [...net.keys()].sort(); let best = null;
    for (const a of nodes) {
      const nh = netHops(a);
      for (const [b] of adj.get(a)) {
        if (b <= a || !net.has(b) || net.get(a).has(b)) continue;
        const save = (nh.get(b) ?? Infinity) - 1;
        if (save !== Infinity && save >= o.scSave && (!best || save > best.save)) best = { a, b, save };
      }
    }
    if (!best) break;
    addPath([best.a, best.b]); shortcuts++;
  }
  // networks: groups of key worlds joined by the generated links
  const groups = new Map();
  for (const k of keys) { const r = find(k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(k); }
  const networks = [...groups.values()].filter(g => g.length > 1).sort((x, y) => y.length - x.length);
  const isolated = [...groups.values()].filter(g => g.length === 1).map(g => g[0]);
  const routes = [...edges].sort().map(e => { const [a, b] = e.split('|'); return XB.makeRoute({ a, b, type: 'xboat', source: 'generated' }); });
  const stopsUsed = [...net.keys()].filter(h => !keySet.has(h));
  return { routes, keys, networks, isolated, stops: stopsUsed, shortcuts, nonImperial: systems.length - imperial.length, opts: o };
}

// Keep a proposal: generated routes from an earlier run go; imported and hand-made links stay and win
export async function applyGenerated(list) {
  for (const r of store.all('routes')) if (r.source === 'generated' && !list.some(n => n.id === r.id)) await store.del('routes', r.id);
  const keep = list.filter(r => { const old = store.get('routes', r.id); return !old || old.source === 'generated'; });
  await store.putMany('routes', keep.map(r => ({ ...r })));
  return keep.length;
}
