// Freight and passenger traffic shared by the Trade view and the passenger booking dialog (Ship and Trade),
// so both show the same fares and the same passengers on offer (app/docs/03, "Trade economics" §3, interpretations E37-E42).
import * as store from './store.js';
import { PASSAGE, parseUWP, trafficDMs, freightDice, trafficDice } from './rules.js';
import { distribution, nd, sum, d6 } from './dice.js';
import * as E from './econ.js';
import * as C from './companion.js';
import { tradeOpts } from './tradeopts.js';
import { routeInfo, routeOpts, hexDist } from './routes.js';
import { now, opts } from './campaign.js';
import { stampCmp, stampStr } from './travel.js';

export const PAX = ['high', 'middle', 'basic', 'low'];
export const PAX_NAME = { high: 'High', middle: 'Middle', basic: 'Basic', low: 'Low' };
// FT p.37: routes with BTN above 6.5 are handled normally even at a frontier world
export const FRONTIER_BTN = 6.5;

const dayNo = () => Math.floor(E.daysOf(now()));
const weekNo = () => E.weekIndex(now());
const clampPc = pc => Math.min(6, Math.max(1, pc));
export const coreFares = pc => Object.fromEntries(PAX.map(k => [k, PASSAGE[k][clampPc(pc) - 1]]));
const market = hex => store.get('markets', hex);
const putMarket = m => store.put('markets', m, 0);
const blankMarket = hex => ({ id: hex, at: Date.now(), t: now(), extra: [], tons: {}, prices: {} });

// ---------- Starport effects and the Core traffic estimate (Core p.239-241, Companion p.129-130) ----------
export const portEff = s => { const o = opts(); return o.portDetail && o.portTrade && s?.port ? C.portTradeEffects(s.port) : null; };
const D2 = [...distribution(2)];
const expDice = (dm, fn) => D2.reduce((s, [t, p]) => s + fn(t + dm) * 3.5 * p, 0);
export function freightEstimate(a, b, pc) {
  const dm = trafficDMs(a, b, pc, 'freight');
  const e = portEff(a); const fd = dm + (e?.freightDM || 0);
  const nm = e && a.port?.event === 'newMarket' && a.port.newMarket?.hexes?.includes(b.id) ? a.port.newMarket : null;
  const tons = (expDice(fd - 4, freightDice) * 35 + expDice(fd, freightDice) * 17.5 + expDice(fd + 2, freightDice) * 3.5) * (e ? e.freightMult * e.freightLotMult : 1) * (nm ? 3 : 1);
  const pd = trafficDMs(a, b, pc, 'pax') + (e?.paxDM || 0), pm = e?.paxMult || 1;
  const pax = { high: expDice(pd - 4, trafficDice) * pm, middle: expDice(pd, trafficDice) * pm, basic: expDice(pd, trafficDice) * pm, low: expDice(pd + 1, trafficDice) * pm };
  const p = clampPc(pc);
  return { tons, rate: PASSAGE.freight[p - 1] * (nm ? 1 + nm.bonus / 100 : 1), newMarket: !!nm, pax, fares: coreFares(p) };
}

// ---------- Far Trader partners and weekly series (FT p.17-25) ----------
export function ftDests(here, range = 6) {
  const o = tradeOpts(); const ro = routeOpts(o);
  const list = E.partners(here.id, store.all('systems'), { ...ro, range: Math.max(range, ro.jump) }).filter(p => p.pc <= range);
  const routes = o.routes ? routeInfo().routes : [];
  return list.map(p => { const r = routes.find(x => (x.a === here.id && x.b === p.s.id) || (x.b === here.id && x.a === p.s.id)); return { ...p, cls: r?.cls || null }; });
}
export function avgFor(p) {
  return { rate: E.coreFreight(p.pc), freight: E.freeShare(p.cls) * E.bandMid(E.volBand('tonsWeek', p.btn + E.longHaul(p.pc))), pax: E.coreFare('high', p.pc), paxVol: E.bandMid(E.volBand('paxWeek', p.pbtn)) };
}
export function seriesFor(here, p, m = market(here.id)) {
  return E.seriesAt(m?.series?.[p.s.id], avgFor(p), weekNo(), `${here.id}:${p.s.id}`);
}

// ---------- Frontier worlds (FT p.37) ----------
// A world on no route has no scheduled traffic on its links of BTN 6.5 or less. Only with `routes` on.
export const isFrontier = hex => !!tradeOpts().routes && (routeInfo().classes.get(hex) || 'none') === 'none';
export const frontierPair = (hereHex, p) => p.btn <= FRONTIER_BTN && (isFrontier(hereHex) || isFrontier(p.s.id));
// Where a frontier world's freight and passengers go: the nearest world with routes (FT p.37).
// With no routed world anywhere, the nearest world instead (interpretation E38, house).
export function frontierDest(hex) {
  const others = store.all('systems').filter(s => s.id !== hex && /^\d{4}$/.test(s.id) && parseUWP(s.uwp)?.pop);
  const byDist = (a, b) => hexDist(a.id, hex) - hexDist(b.id, hex) || E.wtn(parseUWP(b.uwp)).wtn - E.wtn(parseUWP(a.uwp)).wtn || a.id.localeCompare(b.id);
  const routed = others.filter(s => !isFrontier(s.id)).sort(byDist)[0];
  if (routed) return { s: routed, pc: hexDist(routed.id, hex), routed: true };
  const near = others.sort(byDist)[0];
  return near ? { s: near, pc: hexDist(near.id, hex), routed: false } : null;
}
// Which frontier rolls can be made at `here`: outbound from a frontier world, and inbound towards each frontier
// world whose nearest routed world is `here` (FT p.37: "on the inbound trip…").
export function frontierLinks(here) {
  const out = [];
  if (isFrontier(here.id)) { const d = frontierDest(here.id); if (d) out.push({ dest: d.s, pc: d.pc, wtnOf: here, routed: d.routed, inbound: false }); }
  else for (const s of store.all('systems')) {
    if (s.id === here.id || !isFrontier(s.id) || !parseUWP(s.uwp)?.pop) continue;
    const d = frontierDest(s.id); if (d?.s.id === here.id) out.push({ dest: s, pc: d.pc, wtnOf: s, routed: true, inbound: true });
  }
  return out;
}
// Roll 1D under the frontier world's WTN until a roll fails. Freight: one lot per success (4D−4 tons, FT p.25).
// Passengers: 1D passengers per success. Advance notice adds up to +2.
export function rollFrontier(wtnOf, adv = 0) {
  const w = E.wtn(parseUWP(wtnOf.uwp)).wtn + adv;
  const run = () => { let n = 0, r; const rolls = []; do { r = d6(); rolls.push(r); if (r < w) n++; } while (r < w && n < 30); return { n, rolls }; };
  const f = run(), p = run();
  const lots = Array.from({ length: f.n }, () => ({ tons: Math.max(1, sum(nd(4)) - 4) }));
  const paxDice = Array.from({ length: p.n }, () => d6());
  return { target: w, fRolls: f.rolls, pRolls: p.rolls, lots, paxDice, pax: paxDice.reduce((t, x) => t + x, 0) };
}
// One frontier search per destination per campaign week (interpretation E39, house); the referee can roll again
export const frontierFind = (hereHex, destHex) => { const f = market(hereHex)?.frontier?.[destHex]; return f && f.week === weekNo() ? f : null; };
export function saveFrontier(hereHex, destHex, res) {
  const m = market(hereHex) || blankMarket(hereHex);
  m.frontier = { ...(m.frontier || {}), [destHex]: { ...res, week: weekNo(), taken: [] } };
  putMarket(m); return m.frontier[destHex];
}
export function takeFrontierLot(hereHex, destHex, i) {
  const m = market(hereHex); const f = m?.frontier?.[destHex]; if (!f) return;
  f.taken = [...new Set([...(f.taken || []), i])]; putMarket(m);
}

// ---------- Passengers on offer (one source for Ship and Trade) ----------
// Returns the fares and how many passengers of each class are on offer to `destHex` from where the ship is:
//   groups: [{ keys: ['high'], n, left }], or null when there's no limit to apply; need: what to roll first.
export function paxOffer(ship, destHex) {
  const hereHex = ship?.location?.hex; const here = hereHex ? store.get('systems', hereHex) : null; const dest = destHex ? store.get('systems', destHex) : null;
  if (!here || !dest) return { pc: null, fares: null, groups: null, key: null, source: here ? 'No destination: no limit applies' : 'The ship has no location: no limit applies', need: '' };
  const pc = clampPc(hexDist(here.id, dest.id)); const m = market(here.id); const traffic = tradeOpts().traffic || 'core';
  let fares = coreFares(pc), groups = null, key = null, source = '', need = '';
  if (traffic === 'core') {
    key = `core:${dest.id}:${dayNo()}`; const found = m?.paxFind?.[key];
    source = 'Core passenger traffic (Core p.239), found today';
    if (found) groups = PAX.map(k => ({ keys: [k], n: found[k] || 0 }));
    else need = 'Roll to find passengers first (one search a day for each destination).';
  } else {
    const p = ftDests(here, 6).find(x => x.s.id === dest.id);
    const fl = frontierLinks(here).find(l => l.dest.id === dest.id);
    if (p && frontierPair(here.id, p) || (!p && fl)) {
      key = `fr:${dest.id}:${weekNo()}`;
      if (!fl) { groups = [{ keys: PAX, n: 0 }]; source = `Frontier traffic (FT p.37): passengers from here go to ${frontierLinks(here).map(l => l.dest.name).join(', ') || 'no world'}, not ${dest.name}`; }
      else { const f = frontierFind(here.id, dest.id); source = 'Frontier passengers found this week (FT p.37), any class';
        if (f) groups = [{ keys: PAX, n: f.pax || 0 }]; else need = 'Look for freight and passengers on the Trade view first (once a week).'; }
    } else if (!p) { groups = [{ keys: PAX, n: 0 }]; key = `none:${dest.id}`; source = `${dest.name} is not a Far Trader trade partner of ${here.name} (no traffic)`; }
    else if (traffic === 'ftBasic') {
      key = `day:${dest.id}:${dayNo()}`; const fd = m?.ftDay?.day === dayNo() ? m.ftDay.dest?.[dest.id] : null;
      source = "Today's Far Trader traffic (FT p.19)";
      if (fd) groups = [{ keys: ['high'], n: fd.pax[0] }, { keys: ['middle'], n: fd.pax[1] }, { keys: ['basic', 'low'], n: fd.pax[2] }];
      else need = "Roll today's traffic on the Trade view first.";
    } else {
      key = `wk:${dest.id}:${weekNo()}`; const st = seriesFor(here, p, m);
      const ratio = st.pax / E.coreFare('high', p.pc); fares = Object.fromEntries(PAX.map(k => [k, Math.round(E.coreFare(k, p.pc) * ratio)]));
      const ex = freightEstimate(here, dest, p.pc).pax; const tot = PAX.reduce((t, k) => t + ex[k], 0);
      groups = PAX.map(k => ({ keys: [k], n: Math.round(st.paxVol * (tot ? ex[k] / tot : 0.25)) })); // classes in the Core proportions (interpretation E40)
      source = `This week's Far Trader passengers (FT p.24), week ${weekNo()}`;
    }
  }
  if (groups) { const taken = m?.paxTaken?.[key] || {}; for (const g of groups) g.left = Math.max(0, g.n - g.keys.reduce((t, k) => t + (+taken[k] || 0), 0)); }
  return { pc, fares, groups, key, source, need, here, dest };
}
// Counts over what's left; [] when within the limits
export function paxOver(offer, counts) {
  if (!offer?.groups) return [];
  return offer.groups.filter(g => g.keys.reduce((t, k) => t + (+counts[k] || 0), 0) > g.left).map(g => `${g.keys.map(k => PAX_NAME[k]).join(' + ')}: ${g.left} left`);
}
export function recordPaxTaken(hereHex, key, counts) {
  if (!hereHex || !key) return;
  const m = market(hereHex) || blankMarket(hereHex); const t = { ...(m.paxTaken?.[key] || {}) };
  for (const k of PAX) t[k] = (+t[k] || 0) + (+counts[k] || 0);
  m.paxTaken = { ...(m.paxTaken || {}), [key]: t }; putMarket(m);
}
export function saveCoreFind(hereHex, key, found) {
  const m = market(hereHex) || blankMarket(hereHex);
  m.paxFind = { ...(m.paxFind || {}), [key]: found }; putMarket(m);
}

// ---------- Freight booked ahead (FT p.22, interpretation E41) ----------
// A contract booked N weeks ahead is held for the ship and loads on its departure date. Leaving the port before
// then breaks it.
export const isWaiting = (l, t = now()) => !!(l?.freight && l.departs && stampCmp(l.departs, t) > 0);
export const brokenByLeaving = ship => (ship?.cargo?.lots || []).filter(l => isWaiting(l) && l.from === ship.location?.hex);
export const dueText = due => `${due.length} booked freight contract${due.length > 1 ? 's' : ''} here ${due.length > 1 ? 'have' : 'has'} not loaded yet (${due.map(l => `${l.tons} t for ${store.get('systems', l.dest)?.name || l.dest}, loads ${stampStr(l.departs)}`).join('; ')}).`;
export function breakContracts(ship, chronicle) {
  const gone = brokenByLeaving(ship); if (!gone.length) return [];
  ship.cargo.lots = ship.cargo.lots.filter(l => !gone.includes(l));
  for (const l of gone) chronicle?.('freight', `Broke a booked freight contract: ${l.tons} t for ${store.get('systems', l.dest)?.name || l.dest} (left before it was due to load).`, { shipId: ship.id, hex: ship.location?.hex || null, data: { tons: l.tons, dest: l.dest, broken: true } });
  return gone;
}
