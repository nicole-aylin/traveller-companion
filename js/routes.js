// Trade routes (spec 11 §2.4): built from every system's BTN, cached in memory and in meta/routes.
// Rebuilt when any system's UWP, PBG, allegiance, bases, remarks or route edits change, or routeJump / routeRange do.
import * as store from './store.js';
import { tradeOpts } from './tradeopts.js';
import { buildRoutes, routeHash, routeNetwork } from './econ.js';
import { hash as strHash } from './rng.js';

const cube = h => { const c = +String(h).slice(0, 2), r = +String(h).slice(2, 4); const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; };
export const hexDist = (a, b) => { const [x1, y1, z1] = cube(a), [x2, y2, z2] = cube(b); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); };
export const routeOpts = (o = tradeOpts()) => ({ jump: +o.routeJump || 2, range: +o.routeRange || 6, dist: hexDist, jump3: o.routeJump3 !== false });

let memo = { hash: null, info: null };
export function routeInfo() {
  const o = routeOpts(); const systems = store.all('systems');
  const hash = strHash(routeHash(systems, o));
  if (memo.hash === hash) return memo.info;
  const cached = store.get('meta', 'routes');
  let routes;
  if (cached?.hash === hash) routes = cached.routes;
  else {
    routes = buildRoutes(systems, o);
    store.put('meta', { id: 'routes', hash, routes, at: Date.now() }, 1500);
  }
  const net = routeNetwork(routes, systems);
  memo = { hash, info: { routes, classes: net.classes, segs: net.segs, suggest: net.suggest } };
  return memo.info;
}
export const routesFor = hex => routeInfo().routes.filter(r => r.a === hex || r.b === hex);
export const trafficClassOf = hex => (tradeOpts().routes ? routeInfo().classes.get(hex) || 'none' : null);
