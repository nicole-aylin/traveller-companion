// In-system travel: body positions, distances, transit times, jump shadows, jump points and refuelling.
// Also builds a repeatable "sketch" system for hexes that only have a UWP/PBG/stars line.
// Rules: Core p.157-158 (100 diameters, jump time, fuel), p.163 (travel formulae), p.156 and 246 (fuel);
// WBH p.18 (stellar jump limits); Companion p.155-156 (fuel skimming). Printed page numbers.
import * as W from './wbh.js';
import * as WW from './wbh-world.js';
import { parseUWP, ehex } from './rules.js';
import { hash, withSeed, mulberry32 } from './rng.js';

export const AU_KM = 149597870.7;
export const SUN_DIAM_KM = 1392700;
export const G = 10; // Core p.163: 1G is about 10 m/s² (the Transit Times table uses 10)
export const DAYS_PER_YEAR = 365;

// ---------- settings ----------
export const SHADOW_METHODS = {
  diameter: 'Star diameter (Core p.157: 100 diameters)',
  mass: 'Star mass: 0.93 AU per solar mass (WBH p.18 method 2)',
  massdiam: 'Star mass plus star diameter (WBH p.18 method 3)',
};
export const defaultSettings = () => ({ id: 'travel', shadow: 'diameter', year: 1105, day: 1, hour: 0 });

// ---------- the campaign clock (Companion spec §0.2): stamps are { year, day (1-365), hour (0-23) } ----------
export const HOURS_PER_YEAR = 24 * DAYS_PER_YEAR;
export const nowStamp = set => ({ year: +(set?.year ?? 1105), day: +(set?.day ?? 1), hour: +(set?.hour ?? 0) || 0 });
const absHours = s => (s.year * DAYS_PER_YEAR + (s.day - 1)) * 24 + (s.hour || 0);
const fromAbs = h => { h = Math.floor(h); const year = Math.floor(h / HOURS_PER_YEAR); const r = h - year * HOURS_PER_YEAR; return { year, day: Math.floor(r / 24) + 1, hour: r % 24 }; };
export const addHours = (s, h) => fromAbs(absHours(nowStamp(s)) + h);
export const hoursBetween = (a, b) => absHours(nowStamp(b)) - absHours(nowStamp(a));
export const stampCmp = (a, b) => hoursBetween(b, a);
export const stampStr = s => (s ? `${s.year}-${String(s.day).padStart(3, '0')} ${String(s.hour || 0).padStart(2, '0')}:00` : '–');

// ---------- transit (Core p.163) ----------
// Time (s) = 2 × √(distance (m) / acceleration (m/s²)); accelerate to midpoint, then decelerate to rest.
export function transitSeconds(km, g) {
  if (!(g > 0) || !(km >= 0)) return null;
  return 2 * Math.sqrt((km * 1000) / (g * G));
}
// Peak speed at turnover, km/s
export const peakSpeed = (km, g) => (g > 0 ? Math.sqrt(km * 1000 * g * G) / 1000 : null);
export function fmtTime(s) {
  if (s == null || !isFinite(s)) return '–';
  if (s < 90) return `${Math.round(s)} s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  if (s < 72 * 3600) return `${(s / 3600).toFixed(s < 36000 ? 1 : 0)} h`;
  const d = s / 86400;
  return d < 30 ? `${d.toFixed(1)} days` : d < 730 ? `${Math.round(d)} days` : `${(d / 365).toFixed(1)} years`;
}
export function fmtKm(km) {
  if (km == null || !isFinite(km)) return '–';
  if (km < 1e6) return `${(km < 1e4 ? Math.round(km) : Math.round(km / 100) * 100).toLocaleString()} km`;
  if (km < 1e9) return `${(km / 1e6).toFixed(km < 1e7 ? 2 : km < 1e8 ? 1 : 0)} Mkm`;
  const au = km / AU_KM;
  return `${au < 100 ? au.toFixed(1) : Math.round(au).toLocaleString()} AU`;
}

// ---------- jump shadows ----------
// Star: km from the star's centre inside which jumps are unsafe
export function starShadowKm(star, method = 'diameter') {
  const dKm = (star.diam || 0) * SUN_DIAM_KM;
  if (method === 'mass') return 0.93 * (star.mass || 0) * AU_KM;
  if (method === 'massdiam') return 0.93 * (star.mass || 0) * AU_KM + dKm;
  return 100 * dKm;
}
// World or moon: 100 diameters (Core p.157)
export const bodyShadowKm = diamKm => 100 * (diamKm || 0);

// Jump fuel: 10% of hull tonnage per parsec (Core p.157, 181)
export const jumpFuel = (tons, parsecs) => Math.ceil((tons || 0) * 0.1 * Math.max(1, parsecs || 1));
// Jump duration: 148 + 6D hours (Core p.157); expected 169 h
export const JUMP_HOURS = { min: 154, avg: 169, max: 184 };

// ---------- the system model ----------
// A WBH system if the hex has one, otherwise a sketch built from its UWP, PBG and stars.
const sketchCache = new Map();
export function systemModel(rec) {
  if (!rec) return null;
  if (rec.wbh?.stars?.length && rec.wbh.worlds) return { sys: rec.wbh, sketch: false };
  const key = `${rec.id}|${rec.uwp}|${rec.pbg}|${rec.stars}`;
  if (!sketchCache.has(key)) sketchCache.set(key, sketchSystem(rec));
  return { sys: sketchCache.get(key), sketch: true };
}

// Parse a TravellerMap stellar string, e.g. "G2 V M5 V", "F7 IV D", "M2 V BD"
export function parseStars(str) {
  const out = [];
  const re = /\b([OBAFGKM])(\d)\s*(Ia|Ib|III|II|IV|VI|V)\b|\b(BD|D|NS|PSR|BH)\b/g;
  let m;
  while ((m = re.exec(String(str || '')))) {
    if (m[1]) out.push({ type: m[1], sub: +m[2], cls: m[3] });
    else out.push({ special: { BD: 'Brown Dwarf', D: 'White Dwarf', NS: 'Neutron Star', PSR: 'Pulsar', BH: 'Black Hole' }[m[4]] });
  }
  return out;
}

// Build a plausible full system around a known mainworld, repeatably (same hex data → same system).
// Uses the WBH steps with a seeded dice stream. Published facts kept: stars, gas giant and belt counts, mainworld UWP.
export function sketchSystem(rec) {
  const seed = `sketch:${rec.id}:${rec.uwp}:${rec.pbg}:${rec.stars}`;
  return withSeed(seed, () => {
    const u = parseUWP(rec.uwp) || { size: 6, atm: 6, hyd: 5, pop: 0, port: 'X' };
    const sys = { name: rec.name, rules: { dimStar: true, hill: false }, flags: {}, sketch: true };
    const listed = parseStars(rec.stars);
    if (!listed.length) W.stepPrimary(sys, { variance: false });
    else {
      const p = { desig: 'A', role: 'primary', orbit: 0, ecc: 0, ...listed[0] };
      sys.stars = [p];
      W.starPhysics(p, null, false, sys);
      W.stepAge(sys, []);
      if (p.special) W.starPhysics(p, null, false, sys); // remnants depend on age
      if (!(p.mass > 0)) { Object.assign(p, { type: 'G', sub: 2, cls: 'V', special: null }); W.starPhysics(p, null, false, sys); }
      for (const s0 of listed.slice(1)) {
        const s = { ...s0, parent: 0, ecc: W.eccentricity(2, null) };
        const r = 1 + Math.floor(Math.random() * 6);
        const roleRoll = sys.stars.some(x => x.role === 'companion') ? 2 + r : r;
        s.role = roleRoll <= 2 ? 'companion' : roleRoll <= 3 ? 'close' : roleRoll <= 5 ? 'near' : 'far';
        const d6 = () => 1 + Math.floor(Math.random() * 6), d10 = () => 1 + Math.floor(Math.random() * 10);
        if (s.role === 'companion') s.orbit = +Math.max(0.01, d6() / 10).toFixed(2);
        else { const base = s.role === 'close' ? Math.max(0.5, d6() - 1) : s.role === 'near' ? d6() + 5 : d6() + 11; s.orbit = +Math.max(0.5, base + (d10() - 5) / 10).toFixed(1); }
        s.au = +W.orbitToAU(s.orbit).toFixed(3);
        W.starPhysics(s, null, false, sys);
        if (!(s.mass > 0)) { s.special = 'Brown Dwarf'; delete s.type; W.starPhysics(s, null, false, sys); }
        sys.stars.push(s);
      }
      W.designate(sys);
    }
    const pbg = String(rec.pbg || '000');
    const gg = +pbg[2] || 0, pb = +pbg[1] || 0;
    const d6 = () => 1 + Math.floor(Math.random() * 6);
    let tp = d6() + d6() - 2; if (tp < 3) tp = 1 + Math.floor(Math.random() * 3) + 2;
    sys.counts = { gg, pb: u.size === 0 ? Math.max(1, pb) : pb, tp: u.size === 0 ? tp : Math.max(1, tp) };
    W.stepOrbits(sys);
    W.stepSizes(sys);
    WW.stepDims(sys);
    // mainworld: the body in the primary group nearest the HZCO that matches the UWP's Size (a belt for Size 0)
    const hz = W.hzOf(sys, sys.groupInfo?.[0]?.label);
    const wantBelt = u.size === 0;
    const pool = (sys.worlds || []).filter(w => (wantBelt ? w.type === 'Planetoid Belt' : w.type === 'Terrestrial') && w.group === sys.groupInfo?.[0]?.label);
    let mw = pool.sort((a, b) => Math.abs(W.effDev(a.orbit, hz)) - Math.abs(W.effDev(b.orbit, hz)))[0];
    if (!mw) mw = (sys.worlds || []).filter(w => !w.gg).sort((a, b) => Math.abs(W.effDev(a.orbit, hz)) - Math.abs(W.effDev(b.orbit, hz)))[0];
    if (mw) {
      // a UWP-only mainworld is assumed to lie in its habitable zone (as the Core and WBH mainworld rules expect):
      // HZCO + (2D−7) × 0.1 Orbit# (× 0.01 below Orbit# 1)
      const jit = (d6() + d6() - 7) * (hz >= 1 ? 0.1 : 0.01);
      const slot = sys.slots?.[mw.slot];
      mw.orbit = +Math.max(0.01, hz + jit).toFixed(2);
      W.recalcSlot(sys, mw); if (slot) { slot.orbit = mw.orbit; W.recalcSlot(sys, slot); }
      if (!wantBelt) { mw.type = 'Terrestrial'; mw.size = u.size; mw.code = ehex(u.size); WW.bodyDims(sys, { w: mw, m: null, mi: null, obj: mw, isMoon: false }, null); }
      sys.main = { world: mw.id, moon: null };
      mw.name = rec.name || mw.name;
      const p = mw.phys = mw.phys || {};
      Object.assign(p, { atm: u.atm, hyd: u.hyd, liquid: u.hyd > 0 ? 'H2O' : null, hydPct: Math.min(100, Math.max(0, u.hyd * 10)) });
    }
    sys.social = { port: u.port, pop: u.pop, gov: u.gov, law: u.law, tl: u.tl, uwp: rec.uwp };
    return sys;
  });
}

// ---------- positions ----------
export const tYears = set => (set?.year ?? 1105) + ((set?.day ?? 1) - 1 + (+set?.hour || 0) / 24) / DAYS_PER_YEAR;
const phase = (key) => mulberry32(hash(key))() * 2 * Math.PI;
// Angle of an orbiting body at time t (years); circular orbits (eccentricity is ignored for position)
export const angleAt = (key, periodYears, t) => phase(key) + (periodYears > 0 ? 2 * Math.PI * (t / periodYears) : 0);

// Centre (AU, primary at 0,0) of a star group label (A, Aab, B, Bab, Ab...)
export function groupCentre(sys, label, t, hexKey) {
  const st = sys.stars || [];
  const letter = String(label || 'A')[0];
  const idx = st.findIndex(s => s.desig && s.desig[0] === letter && s.role !== 'companion');
  if (idx <= 0) {
    // an 'individual' group named after a companion (optional rule 2): use that star
    const ci = st.findIndex(s => s.desig === label);
    if (ci > 0) return starPos(sys, ci, t, hexKey);
    return [0, 0];
  }
  return starPos(sys, idx, t, hexKey);
}
export function starPos(sys, i, t, hexKey) {
  const st = sys.stars; const s = st[i];
  if (!s || i === 0) return [0, 0];
  const par = s.role === 'companion' ? starPos(sys, s.parent || 0, t, hexKey) : [0, 0];
  const au = s.au ?? W.orbitToAU(s.orbit);
  const M = (st[0].mass || 1) + (s.mass || 0);
  const P = Math.sqrt(au ** 3 / Math.max(0.01, M));
  const a = angleAt(`${hexKey}:star:${i}`, P, t);
  return [par[0] + au * Math.cos(a), par[1] + au * Math.sin(a)];
}
// Position of a world (AU)
export function worldPos(sys, w, t, hexKey) {
  const c = groupCentre(sys, w.group, t, hexKey);
  const a = angleAt(`${hexKey}:${w.id}`, w.period, t);
  return [c[0] + w.au * Math.cos(a), c[1] + w.au * Math.sin(a)];
}
export function moonAngle(w, m, i, t, hexKey) {
  const ph = (m.orbit?.period || 24) / 24 / DAYS_PER_YEAR; // years
  return angleAt(`${hexKey}:${w.id}:m${i}`, ph, t) * (m.orbit?.retro ? -1 : 1);
}

// ---------- bodies list with travel facts ----------
// Each entry: { key, name, w, m, mi, kind, diamKm, au (from its star), moonKm, isMain }
export function travelBodies(sys) {
  const out = [];
  const main = sys.main || {};
  for (const w of sys.worlds || []) {
    const kind = w.gg ? 'gas giant' : w.type === 'Planetoid Belt' ? 'belt' : w.type === 'Station' ? 'station' : 'world';
    const diam = w.gg ? (w.phys?.diameter || (w.diamE || 0) * 12742) : (w.phys?.diameter || (w.size || 0) * 1600);
    out.push({ key: w.id, name: w.name, w, m: null, mi: null, kind, diamKm: kind === 'belt' ? 0 : diam, isMain: main.world === w.id && main.moon == null });
    (w.moons || []).forEach((m, i) => {
      if (m.code === 'R') return;
      const md = m.phys?.diameter || (m.code === 'GS' ? (m.diamE || 4) * 12742 : (m.size || 0.5) * 1600);
      out.push({ key: `${w.id}:m${i}`, name: W.moonName(w, i), w, m, mi: i, kind: m.code === 'GS' ? 'gas giant moon' : 'moon', diamKm: md, moonKm: m.orbit?.km || (m.orbit?.pd || 10) * diam, isMain: main.world === w.id && main.moon === i });
    });
  }
  return out;
}

// Absolute position (AU) of a travel body, and its distance from its host star group's centre
export function bodyPos(sys, b, t, hexKey) {
  const p = worldPos(sys, b.w, t, hexKey);
  if (!b.m) return p;
  const a = moonAngle(b.w, b.m, b.mi, t, hexKey);
  const r = (b.moonKm || 0) / AU_KM;
  return [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)];
}

// Distance (km) between two bodies: now, closest and farthest
export function distance(sys, a, b, t, hexKey) {
  if (a.key === b.key) return { now: 0, min: 0, max: 0 };
  // same planet: moons and their parent
  if (a.w === b.w) {
    const ra = a.m ? a.moonKm : 0, rb = b.m ? b.moonKm : 0;
    if (!a.m || !b.m) { const r = ra || rb; return { now: r, min: r, max: r }; }
    const da = moonAngle(a.w, a.m, a.mi, t, hexKey), db = moonAngle(b.w, b.m, b.mi, t, hexKey);
    const now = Math.sqrt(ra * ra + rb * rb - 2 * ra * rb * Math.cos(da - db));
    return { now, min: Math.abs(ra - rb), max: ra + rb };
  }
  const pa = bodyPos(sys, a, t, hexKey), pb = bodyPos(sys, b, t, hexKey);
  const now = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) * AU_KM;
  const mr = (a.m ? a.moonKm : 0) + (b.m ? b.moonKm : 0); // moon orbits widen the range
  let min, max;
  if (a.w.group === b.w.group) { min = Math.abs(a.w.au - b.w.au) * AU_KM; max = (a.w.au + b.w.au) * AU_KM; }
  else {
    const ca = groupCentre(sys, a.w.group, t, hexKey), cb = groupCentre(sys, b.w.group, t, hexKey);
    const D = Math.hypot(ca[0] - cb[0], ca[1] - cb[1]);
    min = Math.max(0, D - a.w.au - b.w.au) * AU_KM; max = (D + a.w.au + b.w.au) * AU_KM;
  }
  return { now, min: Math.max(0, min - mr), max: max + mr };
}

// How far a ship must travel from a body to reach safe jump space, and what sets that limit.
// The limit is the largest of: the body's own 100D; for a moon, its planet's 100D less the moon's orbit;
// for every star, the star's shadow less the body's distance from it. Travel is assumed to be straight outward.
export function jumpPoint(sys, b, t, hexKey, method = 'diameter') {
  const lim = [];
  lim.push({ by: b.name, km: bodyShadowKm(b.diamKm), what: '100 diameters of the body' });
  if (b.m) {
    const pd = travelBodies(sys).find(x => x.key === b.w.id)?.diamKm || 0;
    lim.push({ by: b.w.name, km: bodyShadowKm(pd) - b.moonKm, what: `100 diameters of ${b.w.name}` });
  }
  const pos = bodyPos(sys, b, t, hexKey);
  (sys.stars || []).forEach((s, i) => {
    const sp = starPos(sys, i, t, hexKey);
    const d = Math.hypot(pos[0] - sp[0], pos[1] - sp[1]) * AU_KM;
    const sh = starShadowKm(s, method);
    lim.push({ by: `star ${s.desig}`, km: sh - d, what: `${s.desig} jump shadow (${fmtKm(sh)})`, star: true, inside: d < sh });
  });
  const best = lim.reduce((a, x) => (x.km > a.km ? x : a), { km: 0 });
  return { km: Math.max(0, best.km), by: best, masked: !!best.star && best.km > bodyShadowKm(b.diamKm), all: lim };
}

// ---------- refuelling ----------
// Fuel sources in the system with how to use them (Core p.156, 246; Companion p.155-156; WBH spaceports)
export function fuelSources(sys, rec) {
  const out = [];
  const bodies = travelBodies(sys);
  const mainB = bodies.find(b => b.isMain);
  const port = (parseUWP(rec?.uwp)?.port) || sys.social?.port || 'X';
  const PORT_FUEL = { A: ['refined', 500], B: ['refined', 500], C: ['unrefined', 100], D: ['unrefined', 100] };
  if (mainB) {
    if (PORT_FUEL[port]) out.push({ kind: 'starport', body: mainB, fuel: PORT_FUEL[port][0], cost: PORT_FUEL[port][1], note: `Class ${port} starport (Core p.156, 257): Cr${PORT_FUEL[port][1]}/ton, about 1D hours to refuel` });
    else out.push({ kind: 'none', body: mainB, fuel: null, cost: null, note: `Class ${port} starport: no fuel for sale` });
  }
  for (const b of bodies) {
    const o = b.m || b.w;
    // secondary-world spaceports (WBH p.177): F and G sell fuel
    const so = o.social;
    if (so && !b.isMain && /fuel/.test(so.portDesc || '')) {
      const refined = /\brefined/.test(so.portDesc) && !/unrefined/.test(so.portDesc);
      out.push({ kind: 'spaceport', body: b, fuel: refined ? 'refined' : 'unrefined', cost: refined ? 500 : 100, note: `Class ${so.port} spaceport: ${so.portDesc}` });
    }
    if (b.kind === 'gas giant' || b.kind === 'gas giant moon') out.push({ kind: 'skim', body: b, fuel: 'unrefined', cost: 0, note: 'Skim the atmosphere: streamlined ship or fuel scoops needed (Core p.246). 1% of hull tonnage per pass, 2D minutes a pass in the Deep layer (Pilot DM−2), twice as long in the Shallows (DM−1), ten times in the Extreme Shallows (no DM) (Companion p.156)' });
    const p = o.phys || {};
    if (b.kind === 'world' || b.kind === 'moon') {
      if (p.liquid === 'H2O' && (p.hyd || 0) >= 1 && (p.temp == null || p.temp >= 273)) out.push({ kind: 'water', body: b, fuel: 'unrefined', cost: 0, note: `Liquid water (${p.hydPct ?? (p.hyd * 10)}% surface): a streamlined ship can land and draw water for unrefined fuel (Core p.156: hydrogen is obtained from water)` });
      else if (p.liquid === 'H2O ice' || /Ice/.test(p.composition || '') || (p.liquid === 'H2O' && p.temp < 273)) out.push({ kind: 'ice', body: b, fuel: 'unrefined', cost: 0, note: 'Water ice: fuel can be mined and melted with suitable equipment and a fuel processor (Referee\'s call)' });
    }
  }
  return out;
}

// Time for one skim (seconds) to take `tons` of fuel into a ship of `hull` tons, by layer
export function skimSeconds(tons, hull, layer = 'deep') {
  if (!(hull > 0) || !(tons > 0)) return 0;
  const passes = Math.ceil(tons / (0.01 * hull));
  const mult = layer === 'shallow' ? 2 : layer === 'extreme' ? 10 : 1;
  return passes * 7 * 60 * mult; // 2D minutes, 7 on average
}
// Fuel processor: 20 tons a day per ton of processor (Core p.185)
export const refineDays = (tons, procTons) => (procTons > 0 ? tons / (20 * procTons) : null);
