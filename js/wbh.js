// World Builder's Handbook (May 2024) system generation: stars, orbits, world counts, placement and sizes.
// Each step mutates the system object and returns a log of rolls and maths.
// Page references are printed page numbers in the WBH unless noted.
// Per-world physical detail is in wbh-world.js; social detail is in wbh-social.js.
import { d6, d3, d10, nd, sum } from './dice.js';
import { ehex } from './rules.js';

export const r2 = () => { const d = nd(2); return { d, t: sum(d) }; };
export const fmt = (x, p = 2) => (x == null || isNaN(x) ? '?' : (+x).toFixed(p).replace(/\.?0+$/, '') || '0');
export const sgn = n => (n >= 0 ? '+' + n : '' + n);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const d100 = () => ((d10() - 1) * 10 + d10()) / 100; // 0.01-1.00
export const lin = () => ((d6() - 1) * 5 + d6() - 1) / 30; // linear 0-1 from two dice (p.80)
const D2 = () => d10() + d10();

// ---------- Star tables (p.15-20, 39) ----------
const TYPES = 'OBAFGKM';
const CLASSES = ['Ia', 'Ib', 'II', 'III', 'IV', 'V', 'VI'];
const GIANTS = ['Ia', 'Ib', 'II', 'III'];
// Star Type Determination (p.15): [type, hot, special, unusual, giants, peculiar] for 2..12
const STAR_TABLE = {
  2: ['Special', 'A', 'VI', 'Peculiar', 'III', 'Black Hole'],
  3: ['M', 'A', 'VI', 'VI', 'III', 'Pulsar'],
  4: ['M', 'A', 'VI', 'IV', 'III', 'Neutron Star'],
  5: ['M', 'A', 'VI', 'BD', 'III', 'Nebula'],
  6: ['M', 'A', 'IV', 'BD', 'III', 'Nebula'],
  7: ['K', 'A', 'IV', 'BD', 'III', 'Protostar'],
  8: ['K', 'A', 'IV', 'D', 'III', 'Protostar'],
  9: ['G', 'A', 'III', 'D', 'II', 'Protostar'],
  10: ['G', 'B', 'III', 'D', 'II', 'Star Cluster'],
  11: ['F', 'B', 'Giants', 'III', 'Ib', 'Anomaly'],
  12: ['Hot', 'O', 'Giants', 'Giants', 'Ia', 'Anomaly'],
};
const col = { type: 0, hot: 1, special: 2, unusual: 3, giants: 4, peculiar: 5 };
const look = (roll, c) => STAR_TABLE[clamp(roll, 2, 12)][col[c]];
const SUB_NUM = { 2: 0, 3: 1, 4: 3, 5: 5, 6: 7, 7: 9, 8: 8, 9: 6, 10: 4, 11: 2, 12: 0 };
const SUB_M = { 2: 8, 3: 6, 4: 5, 5: 4, 6: 0, 7: 2, 8: 1, 9: 3, 10: 5, 11: 7, 12: 9 };
const ROWPOS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 69];
const MASS = [
  [200, 150, 130, 110, null, 90, 2], [80, 60, 40, 30, null, 60, 1.5], [60, 40, 30, 20, 20, 18, 0.5], [30, 25, 20, 10, 10, 5, 0.4],
  [20, 15, 14, 8, 4, 2.2, null], [15, 13, 11, 6, 2.3, 1.8, null], [13, 12, 10, 4, 2, 1.5, null], [12, 10, 8, 3, 1.5, 1.3, null],
  [12, 10, 8, 2.5, 1.7, 1.1, 0.8], [13, 11, 10, 2.4, 1.2, 0.9, 0.7], [14, 12, 10, 1.1, 1.5, 0.8, 0.6], [18, 13, 12, 1.5, null, 0.7, 0.5],
  [20, 15, 14, 1.8, null, 0.5, 0.4], [25, 20, 16, 2.4, null, 0.16, 0.12], [30, 25, 18, 8, null, 0.08, 0.075]];
const TEMP = [50000, 40000, 30000, 15000, 10000, 8000, 7500, 6500, 6000, 5600, 5200, 4400, 3700, 3000, 2400];
const DIAM = [
  [25, 24, 22, 21, null, 20, 0.18], [22, 20, 18, 15, null, 12, 0.18], [20, 14, 12, 10, 8, 7, 0.2], [60, 25, 14, 6, 5, 3.5, 0.5],
  [120, 50, 30, 5, 4, 2.2, null], [180, 75, 45, 5, 3, 2, null], [210, 85, 50, 5, 3, 1.7, null], [280, 115, 66, 5, 2, 1.5, null],
  [330, 135, 77, 10, 3, 1.1, 0.8], [360, 150, 90, 15, 4, 0.95, 0.7], [420, 180, 110, 20, 6, 0.9, 0.6], [600, 260, 160, 40, null, 0.8, 0.5],
  [900, 380, 230, 60, null, 0.7, 0.4], [1200, 600, 350, 100, null, 0.2, 0.1], [1800, 800, 500, 200, null, 0.1, 0.08]];
const MAO = [
  [.63, .60, .55, .53, null, .5, .01], [.55, .50, .45, .38, null, .3, .01], [.50, .35, .30, .25, .20, .18, .01], [1.67, .63, .35, .15, .13, .09, .01],
  [3.34, 1.40, .75, .13, .10, .06, null], [4.17, 2.17, 1.17, .13, .07, .05, null], [4.42, 2.50, 1.33, .13, .07, .04, null], [5.00, 3.25, 1.87, .13, .06, .03, null],
  [5.21, 3.59, 2.24, .25, .07, .03, .02], [5.34, 3.84, 2.67, .38, .10, .02, .02], [5.59, 4.17, 3.17, .50, .15, .02, .02], [6.17, 4.84, 4.00, 1.00, null, .02, .01],
  [6.80, 5.42, 4.59, 1.68, null, .02, .01], [7.20, 6.17, 5.30, 3.00, null, .01, .01], [7.80, 6.59, 5.92, 4.34, null, .01, .01]];

function interp(table, type, sub, cls) {
  const ci = CLASSES.indexOf(cls);
  const pos = TYPES.indexOf(type) * 10 + (+sub || 0);
  const colv = i => (Array.isArray(table[i]) ? table[i][ci] : table[i]);
  let lo = -1, hi = -1;
  for (let i = 0; i < ROWPOS.length; i++) if (colv(i) != null) { if (ROWPOS[i] <= pos) lo = i; if (ROWPOS[i] >= pos && hi < 0) hi = i; }
  if (lo < 0) lo = hi; if (hi < 0) hi = lo;
  if (lo < 0) return null;
  if (lo === hi || ROWPOS[hi] === ROWPOS[lo]) return colv(lo);
  const f = (pos - ROWPOS[lo]) / (ROWPOS[hi] - ROWPOS[lo]);
  return colv(lo) + (colv(hi) - colv(lo)) * f;
}
// piecewise-linear lookup on [[x,y],...] sorted by x
export function pwl(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); }
  return pts[pts.length - 1][1];
}

// Orbit# table (p.26)
const ORBIT_AU = [0, 0.4, 0.7, 1.0, 1.6, 2.8, 5.2, 10, 20, 40, 77, 154, 308, 615, 1230, 2500, 4900, 9800, 19500, 39500, 78700];
export function orbitToAU(o) {
  if (o == null || isNaN(o)) return null;
  o = clamp(o, 0, 20);
  const w = Math.floor(o), f = o - w;
  if (w >= 20) return ORBIT_AU[20];
  return ORBIT_AU[w] + (ORBIT_AU[w + 1] - ORBIT_AU[w]) * f;
}
export function auToOrbit(au) {
  if (au <= 0) return 0;
  for (let w = 0; w < 20; w++) if (au < ORBIT_AU[w + 1]) return w + (au - ORBIT_AU[w]) / (ORBIT_AU[w + 1] - ORBIT_AU[w]);
  return 20;
}
const SUN_KM = 1392700, EARTH_SUN_DIAM = 12742 / SUN_KM;

export const DEAD = ['White Dwarf', 'Neutron Star', 'Pulsar', 'Black Hole'];
export const isDead = s => DEAD.includes(s.special);
const PECULIAR = ['Black Hole', 'Pulsar', 'Neutron Star', 'Nebula', 'Protostar', 'Star Cluster', 'Anomaly'];
const BD_LETTER = i => (i < 10 ? 'L' : i < 20 ? 'T' : 'Y');
export const starName = s => {
  if (s.special === 'Brown Dwarf') return s.bdIdx != null ? `BD (${BD_LETTER(s.bdIdx)}${Math.floor(s.bdIdx % 10)})` : 'BD';
  if (s.special === 'White Dwarf') return 'D';
  if (s.special === 'Neutron Star') return 'NS';
  if (s.special === 'Pulsar') return 'PSR';
  if (s.special === 'Black Hole') return 'BH';
  if (s.special) return s.special;
  return `${s.type}${s.sub} ${s.cls}${s.protostar ? ' (protostar)' : ''}`;
};
export const starLong = s => ({ 'Brown Dwarf': 'brown dwarf', 'White Dwarf': 'white dwarf', 'Neutron Star': 'neutron star', Pulsar: 'pulsar', 'Black Hole': 'black hole' }[s.special] || '');

// ---------- Eccentricity (p.27) ----------
export function eccentricity(dm, log, label) {
  const { t } = r2(); const r = t + dm;
  let e;
  if (r <= 5) e = -0.001 + d6() / 1000;
  else if (r <= 7) e = d6() / 200;
  else if (r <= 9) e = 0.03 + d6() / 100;
  else if (r === 10) e = 0.05 + d6() / 20;
  else if (r === 11) e = 0.05 + sum(nd(2)) / 20;
  else e = 0.30 + sum(nd(2)) / 20;
  e = clamp(+e.toFixed(3), 0, 0.999);
  log && log.push(`${label} eccentricity: 2D=${t}${dm ? ' DM' + sgn(dm) : ''} → ${r} → ${fmt(e, 3)}`);
  return e;
}
// DMs that apply to every planetary eccentricity roll in this system (p.224-225)
export const systemEccDM = sys => (sys.flags?.protostar ? 2 : sys.flags?.primordial ? 1 : 0);

// ---------- Step 1: primary star (p.15-23, 219-230) ----------
function typeRollAt(log, label, dm, forCls, nat2) {
  const { t } = r2(); let r = t + dm;
  if (r <= 2 || (nat2 && t === 2)) { log.push(`${label}: Type column 2D=${t}${dm ? ' DM' + sgn(dm) : ''} → Special`); return 'Special'; }
  let res = look(r, 'type'); let note = '';
  if (forCls === 'IV' && res === 'M') { r += 5; res = look(r, 'type'); note = ' (Class IV: add 5 to an M result, p.16)'; }
  log.push(`${label}: Type column 2D=${t}${dm ? ' DM' + sgn(dm) : ''} → ${res}${note}`);
  if (res === 'Hot') { const h = r2().t; res = look(h, 'hot'); log.push(`  Hot column 2D=${h} → ${res}`); }
  return res;
}
// Realistic primary mix (spec 09, realism): shares of star systems within about 10 pc, per 1,000
export const REAL_PRIMARY = [['M', 'V', 700], ['K', 'V', 120], ['G', 'V', 70], ['F', 'V', 30], ['A', 'V', 8], ['B', 'V', 1], ['White Dwarf', null, 50], [null, 'VI', 10], [null, 'IV', 6], [null, 'III', 5]];
export const REAL_BD_WEIGHT = 250;
function realPrimaryType(log, bd) {
  const rows = bd ? [...REAL_PRIMARY, ['Brown Dwarf', null, REAL_BD_WEIGHT]] : REAL_PRIMARY;
  const total = rows.reduce((a, r) => a + r[2], 0);
  const n = 1 + Math.floor(Math.random() * total);
  let acc = 0; const row = rows.find(r => (acc += r[2]) >= n);
  const [ty, cls] = row;
  if (ty === 'White Dwarf' || ty === 'Brown Dwarf') { log.push(`Primary: realistic mix d${total}=${n} → ${ty} (realism)`); return { type: null, cls: null, special: ty }; }
  if (ty) { log.push(`Primary: realistic mix d${total}=${n} → ${ty} ${cls} (realism)`); return { type: ty, cls, special: null }; }
  log.push(`Primary: realistic mix d${total}=${n} → Class ${cls} (realism); roll the type with DM+1 (p.16)`);
  let type = typeRollAt(log, '  Primary', 1, cls); if (type === 'Special') type = 'M';
  if (cls === 'IV' && type === 'O') type = 'B';
  if (cls === 'VI') { if (type === 'F') type = 'G'; if (type === 'A') type = 'B'; }
  return { type, cls, special: null };
}
function rollStarType(log, opts = {}, label = 'Primary', dm0 = 0) {
  if (opts.starMix === 'real' && label === 'Primary') return realPrimaryType(log, opts.bdPrimaries);
  let cls = 'V', type = null, special = null;
  const typeRoll = (dm, forCls, nat2) => typeRollAt(log, label, dm, forCls, nat2);
  const res = typeRoll(dm0, null, opts.cluster);
  if (res === 'Special') {
    const c = opts.unusual || opts.cluster ? 'unusual' : 'special';
    const s = r2().t; let sres = look(s, c);
    log.push(`  ${c === 'unusual' ? 'Unusual' : 'Special'} column 2D=${s} → ${sres}`);
    if (sres === 'Giants') { const g = r2().t; sres = look(g, 'giants'); log.push(`  Giants column 2D=${g} → Class ${sres}`); }
    if (CLASSES.includes(sres)) {
      cls = sres; log.push(`  Class ${cls}: roll the type again with DM+1 (p.16)`);
      type = typeRoll(1, cls); if (type === 'Special') type = 'M';
    } else if (sres === 'Peculiar') {
      const p = r2().t; special = look(p, 'peculiar'); log.push(`  Peculiar column 2D=${p} → ${special}`);
    } else special = sres === 'BD' ? 'Brown Dwarf' : sres === 'D' ? 'White Dwarf' : sres;
  } else type = res;
  if (type && cls === 'IV' && type === 'O') { type = 'B'; log.push('  Class IV O-type becomes B (p.16)'); }
  if (type && cls === 'VI') { if (type === 'F') type = 'G'; if (type === 'A') type = 'B'; }
  return { type, cls: special ? null : cls, special };
}

function rollSubtype(star, primary, log) {
  const { t } = r2();
  let sub = primary && star.type === 'M' ? SUB_M[t] : SUB_NUM[t];
  if (star.type === 'K' && star.cls === 'IV' && sub > 4) sub -= 5;
  log.push(`  Subtype 2D=${t} (${primary && star.type === 'M' ? 'M-type' : 'Numeric'} column, p.17) → ${sub}`);
  return sub;
}

// Mass of a special object (p.226-228)
function specialMass(s, log) {
  if (s.mass != null) return;
  if (s.special === 'Brown Dwarf') { const a = d6(), b = sum(nd(4)); s.mass = +(a / 100 + (b - 1) / 1000).toFixed(3); log?.push(`  Brown dwarf mass = 1D/100 + (4D−1)/1000 = ${a}/100 + ${b - 1}/1000 = ${s.mass} (p.226)`); }
  else if (s.special === 'White Dwarf') { const a = r2().t, b = d10(); s.mass = +Math.min(1.44, (a - 1) / 10 + b / 100).toFixed(2); log?.push(`  White dwarf mass = (2D−1)/10 + d10/100 = ${s.mass} (max 1.44, p.227)`); }
  else if (s.special === 'Neutron Star' || s.special === 'Pulsar') { const a = d6(); let m = 1 + a / 10; let x = ''; if (a === 6) { const b = d6(); m += (b - 1) / 10; x = ` + (${b}−1)/10`; } s.mass = +m.toFixed(2); log?.push(`  Neutron star mass = 1 + 1D/10 = 1 + ${a}/10${x} = ${s.mass} (p.228)`); }
  else if (s.special === 'Black Hole') {
    let a = d6(), add = a - 1; const rolls = [a]; while (a === 6) { a = d6(); add += a; rolls.push(a); }
    const c = d10(); s.mass = +(2.1 + add + c / 10).toFixed(2);
    log?.push(`  Black hole mass = 2.1 + (1D−1, adding 1D on each 6: ${rolls.join(',')}) + d10/10 = ${s.mass} (p.228)`);
  }
}
// Temperature of a white dwarf of mass 0.6 by age in Gyr (p.227)
const WD_AGE = [[0, 100000], [0.1, 25000], [0.5, 10000], [1, 8000], [1.5, 7000], [2.5, 5500], [5, 5000], [10, 4000], [13, 3800]];
// Brown dwarf types at about 1 Gyr (p.226): subtype index (L0=0, T0=10, Y0=20) by mass, and temperature by index
const BD_MASS = [[0.013, 25], [0.025, 20], [0.040, 15], [0.050, 10], [0.060, 5], [0.080, 0]];
const BD_TEMP = [[0, 2400], [5, 1850], [10, 1300], [15, 900], [20, 550], [25, 300], [29, 100]];
const lumOf = s => (s.diam ? +(s.diam ** 2 * (s.temp / 5772) ** 4).toPrecision(4) : 0);

function specialPhysics(s, log, sys) {
  specialMass(s, log);
  const age = sys?.age ?? 1;
  if (s.special === 'Brown Dwarf') {
    let dm = s.mass >= 0.05 && s.mass <= 0.07 ? -2 : 0; const r = r2().t;
    const de = Math.max(2, r + 6 + dm);
    s.diam = +(de * EARTH_SUN_DIAM).toFixed(4);
    const idx0 = pwl(BD_MASS, s.mass);
    const rate = s.mass > 0.05 ? 1 : 2;
    s.bdIdx = +clamp(idx0 + (age - 1) * rate, 0, 29).toFixed(1);
    s.temp = Math.round(pwl(BD_TEMP, s.bdIdx)); s.mao = 0.005;
    s.lum = lumOf(s);
    log?.push(`  Diameter 2D+6${dm ? ' DM−2' : ''} [${r}] = ${de} Terran diameters = ${s.diam}☉. Type at 1 Gyr from mass: ${BD_LETTER(Math.floor(idx0))}${Math.floor(idx0 % 10)}; ageing ${rate} subtype${rate > 1 ? 's' : ''} per Gyr over ${fmt(age)} Gyr → ${starName(s)}, ${s.temp} K (p.226). Luminosity ${s.lum}. MAO 0.005 (p.227)`);
  } else if (s.special === 'Black Hole') {
    s.diam = +(5.9 * s.mass / SUN_KM).toPrecision(3); s.temp = 0; s.lum = 0; s.mao = 0.001;
    log?.push(`  Event horizon diameter = 5.9 km × mass = ${fmt(5.9 * s.mass, 1)} km. A black hole has no luminosity unless the Referee adds an accretion disk (p.228). MAO 0.001 (p.229)`);
  } else {
    const oa = s.objAge ?? 0;
    if (s.special === 'White Dwarf') s.diam = +((1 / s.mass) * 0.01).toFixed(4);
    else { const km = 19 + d6(); s.diam = +(km / SUN_KM).toPrecision(3); s.km = km; }
    s.temp = Math.round(pwl(WD_AGE, oa) * s.mass / 0.6); s.mao = 0.001; s.lum = lumOf(s);
    log?.push(`  ${s.special === 'White Dwarf' ? `Diameter = (1/mass) × 0.01 = ${s.diam}☉` : `Diameter 19+1D = ${s.km} km`}; temperature from the White Dwarf Ageing table at ${fmt(oa, 3)} Gyr × mass/0.6 = ${s.temp} K; luminosity = D² × (T/5772)⁴ = ${s.lum} (p.227-228). MAO 0.001 (p.229)`);
  }
  return s;
}

// Fill mass, temperature, diameter, luminosity, MAO
export function starPhysics(s, log, variance = true, sys = null) {
  if (s.special) return specialPhysics(s, log, sys);
  let m = interp(MASS, s.type, s.sub, s.cls), d = interp(DIAM, s.type, s.sub, s.cls);
  const T = interp(TEMP, s.type, s.sub, s.cls), mao = interp(MAO, s.type, s.sub, s.cls);
  if (m == null || d == null) { log && log.push(`  ${starName(s)} is outside the tables: enter values by hand`); return s; }
  let note = '';
  if (s.protostar) {
    const vm = r2().t - 2, vd = r2().t - 2;
    m *= 1 + vm / 20; d *= 1 + vd / 10;
    note = ` (protostar: mass +${vm * 5}%, diameter × (1 + (2D−2)/10) = ×${fmt(1 + vd / 10)}, p.224)`;
  } else if (variance) {
    const vm = r2().t - 7, vd = r2().t - 7;
    m *= 1 + vm * 0.04; d *= 1 + vd * 0.04;
    note = ` (20% variance rolls ${sgn(vm)}, ${sgn(vd)}, p.19)`;
  }
  s.mass = +m.toFixed(3); s.diam = +d.toFixed(3); s.temp = Math.round(T); s.mao = +mao.toFixed(2);
  s.lum = lumOf(s);
  log && log.push(`  ${starName(s)}: mass ${s.mass}, diameter ${s.diam}, ${s.temp}K${note}; luminosity = D² × (T/5772)⁴ = ${s.lum}; MAO ${s.mao} (p.39)`);
  return s;
}

export function stepPrimary(sys, opts = {}) {
  const log = [];
  sys.flags = {};
  const fl = sys.flags;
  let t = rollStarType(log, opts);
  let guard = 0;
  while (t.special && PECULIAR.includes(t.special) && guard++ < 12) {
    const sp = t.special;
    const mode = opts.peculiar || 'detail';
    if (mode === 'reroll') { log.push(`${sp} result rerolled (p.16: a peculiar primary may be ignored and rolled again)`); t = rollStarType(log, opts); continue; }
    if (mode === 'resolve' && !['Black Hole', 'Neutron Star', 'Pulsar'].includes(sp)) { const r = d6(); t = { special: r === 6 ? 'Black Hole' : 'Neutron Star' }; log.push(`${sp} resolved with 1D=${r} → ${t.special} (p.16)`); break; }
    if (['Black Hole', 'Neutron Star', 'Pulsar'].includes(sp)) break;
    if (sp === 'Protostar') {
      log.push('Protostar (p.17, 224): roll the type again with DM+1 and treat it as Class V; O becomes B. Every star in this system is a protostar.');
      t = rollStarType(log, {}, '  Protostar', 1); t.cls = 'V'; t.special = null;
      if (!t.type) t.type = 'M';
      if (t.type === 'O') t.type = 'B';
      t.protostar = true; fl.protostar = true; break;
    }
    if (sp === 'Nebula') {
      const n = d6(); const kind = n === 1 ? 'Planetary nebula' : n === 2 ? 'Dark nebula' : n <= 4 ? 'Ionised hydrogen nebula' : 'Supernova remnant';
      fl.nebula = kind; log.push(`Nebula type 1D=${n} → ${kind} (p.229). Jumps into or across the nebula take DM−1D to Astrogation and Engineer checks (p.231).`);
      if (n === 1) { t = { special: 'White Dwarf' }; fl.newRemnant = true; log.push('  A planetary nebula surrounds a newly formed white dwarf (age column 0.000, p.230).'); break; }
      if (n >= 5) { const b = d6(); t = { special: b === 6 ? 'Black Hole' : 'Pulsar' }; fl.newRemnant = true; log.push(`  Supernova remnant: central object 1D=${b} → ${t.special} (p.230)`); break; }
      log.push('  The system lies inside the nebula: roll its star normally (p.231).');
      t = rollStarType(log, opts, '  Star in nebula'); continue;
    }
    if (sp === 'Star Cluster') {
      const a = d6(), b = d6(); const myr = a * b * 50;
      fl.cluster = { age: myr / 1000 };
      log.push(`Star cluster (p.231): age 1D × 1D × 50 Myr = ${a}×${b}×50 = ${myr} Myr. ${myr < 200 ? 'Under 200 Myr: DM+1 on the star type roll, with a natural 2 read on the Unusual column.' : ''} Jumps within the cluster take DM−1D.`);
      t = rollStarType(log, { ...opts, cluster: myr < 200 }, '  Cluster star', myr < 200 ? 1 : 0);
      if (t.special === 'Star Cluster' || t.special === 'Anomaly') { log.push(`  ${t.special} inside a cluster is treated as a brown dwarf (p.231)`); t = { special: 'Brown Dwarf' }; }
      continue;
    }
    if (sp === 'Anomaly') { fl.anomaly = true; log.push('Anomaly (p.17): anything the Referee decides. Rolling an ordinary star to sit at its centre; add the anomaly in your notes.'); t = rollStarType(log, opts); continue; }
  }
  const s = { desig: 'A', role: 'primary', orbit: 0, ecc: 0, type: t.type, cls: t.cls, special: t.special, protostar: !!t.protostar };
  if (s.type) s.sub = rollSubtype(s, true, log);
  if (s.special) specialMass(s, log); else starPhysics(s, log, opts.variance !== false);
  sys.stars = [s];
  stepAge(sys, log);
  if (s.special) specialPhysics(s, log, sys);
  return log;
}

// Ages (p.21-22)
const msLife = m => 10 / m ** 2.5;
const subLife = m => msLife(m) / (4 + m);
const giantLife = m => msLife(m) / (10 * m ** 3);
export const finalAge = m => msLife(m) * (1 + 1 / (4 + m) + 1 / (10 * m ** 3));
const smallAge = log => { const a = d6(), b = d3(), c = d10(); const v = a * 2 + b - 2 + c / 10; log?.push(`  Small star age = 1D×2 + D3 − 2 + d10/10 = ${a}×2 + ${b} − 2 + ${c / 10} = ${fmt(v)} Gyr`); return v; };
// Progenitor of a dead star and the remnant's age (p.22)
function progenitor(s, log, maxTotal) {
  const k = d3() + 2; let pm = k * s.mass;
  const need = s.special === 'Black Hole' ? 20 : s.special === 'White Dwarf' ? 0 : 8;
  let note = `progenitor mass = (D3+2) × ${s.mass} = ${k}×${s.mass} = ${fmt(pm)}`;
  if (pm < need) { pm = need; note += `, raised to ${need} (a ${s.special.toLowerCase()} needs at least ${need})`; }
  if (s.special === 'White Dwarf' && pm > 8) { pm = 8; note += ', capped at 8 (heavier stars do not leave white dwarfs)'; }
  let fin = finalAge(pm);
  if (maxTotal != null && fin >= maxTotal) {
    let g = 0; while (fin >= maxTotal * 0.95 && g++ < 60) { pm *= 1.1; fin = finalAge(pm); }
    note += `; increased to ${fmt(pm)} so it could have died within the system's ${fmt(maxTotal)} Gyr`;
  }
  log?.push(`  ${note}; its final age = MS × (1 + 1/(4+M) + 1/(10M³)) = ${fmt(fin, 3)} Gyr`);
  s.progenitor = +pm.toFixed(2);
  return fin;
}
export function stepAge(sys, log = []) {
  const p = sys.stars[0];
  const fl = sys.flags || (sys.flags = {});
  let age, life = null;
  if (fl.cluster) { age = fl.cluster.age; log.push(`System age = cluster age ${fmt(age, 3)} Gyr (p.231)`); }
  else if (p.protostar) { const a = D2(); age = 0.01 / a; log.push(`Protostar age = 10 Myr ÷ 2d10 (${a}) = ${fmt(age * 1000, 2)} Myr (p.22)`); }
  else if (p.special === 'Brown Dwarf') { log.push('Brown dwarf age uses the small star formula (p.22):'); age = smallAge(log); }
  else if (isDead(p)) {
    let rem;
    if (fl.newRemnant) { rem = 0.00002; log.push('Newly formed remnant inside its nebula: age since formation ≈ 0 (p.230)'); }
    else if (p.special === 'Pulsar') { const a = D2(); rem = 0.1 / a; log.push(`Pulsar age = 100 Myr ÷ 2d10 (${a}) = ${fmt(rem * 1000, 1)} Myr since the supernova (p.22)`); }
    else { log.push(`${p.special} age since formation uses the small star formula (p.22):`); rem = smallAge(log); }
    const fin = progenitor(p, log);
    if (rem + fin > 13.8) { rem = Math.max(0.001, 13.8 - fin); log.push(`  Total capped below 13.8 Gyr: remnant age reduced to ${fmt(rem, 3)} Gyr`); }
    p.objAge = +rem.toFixed(4); age = rem + fin;
    log.push(`  System age = remnant age ${fmt(rem, 3)} + progenitor final age ${fmt(fin, 3)} = ${fmt(age, 3)} Gyr`);
  } else {
    life = msLife(p.mass);
    if (GIANTS.includes(p.cls)) {
      const v = d100(); age = life + subLife(p.mass) + giantLife(p.mass) * v;
      log.push(`Giant (Class ${p.cls}) age = MS ${fmt(life, 4)} + subgiant ${fmt(subLife(p.mass), 4)} + giant ${fmt(giantLife(p.mass), 5)} × ${v} = ${fmt(age, 4)} Gyr (p.22)`);
    } else if (p.cls === 'IV') {
      const v = d100(); age = life + subLife(p.mass) * v;
      log.push(`Subgiant age = MS ${fmt(life, 3)} + subgiant lifespan MS/(4+M) ${fmt(subLife(p.mass), 3)} × ${v} = ${fmt(age, 3)} Gyr (p.21-22)`);
    } else if (p.mass < 0.9) { log.push('Small star (mass under 0.9):'); age = smallAge(log); }
    else {
      const f = d100(); age = life * f;
      log.push(`Large star age = lifespan ${fmt(life, 3)} Gyr × d100/100 (${f}) = ${fmt(age, 3)} Gyr (p.21)`);
      if (p.mass < 4.7 && age < 0.01) { age = 0.01; log.push('  Minimum 0.01 Gyr for stars under 4.7 mass (p.21)'); }
    }
  }
  age = Math.min(13.8, age);
  sys.age = +age.toFixed(age < 0.1 ? 5 : 3);
  sys.lifespan = life != null ? +life.toFixed(3) : null;
  fl.primordial = !p.protostar && (age < 0.1 || ['Ia', 'Ib', 'II'].includes(p.cls) || (p.type === 'O' && p.cls !== 'VI'));
  if (life != null) log.push(`Main-sequence lifespan = 10 / mass^2.5 = ${fmt(life, 3)} Gyr.`);
  log.push(`System age ${fmtAge(sys.age)}.${fl.primordial ? ' This is a primordial system (p.225): planets are still cooling and debris is everywhere.' : ''}${p.protostar ? ' Protostar system (p.224-225).' : ''}`);
  return log;
}
export const fmtAge = a => (a == null ? '?' : a < 0.1 ? `${fmt(a * 1000, 2)} Myr` : `${fmt(a, 3)} Gyr`);

// ---------- Step 2: other stars (p.23-31) ----------
const ROLE_ORDER = ['close', 'near', 'far'];
export function stepCompanions(sys, opts = {}) {
  const log = [];
  const p = sys.stars[0];
  sys.stars = [p];
  let dm = 0;
  if (['Ia', 'Ib', 'II', 'III', 'IV'].includes(p.cls)) dm += 1;
  if (['V', 'VI'].includes(p.cls) && ((sys.rules || {}).fMultDM === 'real' ? 'OBA' : 'OBAF').includes(p.type)) dm += 1;
  if ((sys.rules || {}).fMultDM === 'real' && ['V', 'VI'].includes(p.cls) && p.type === 'F') log.push('F primary: no DM+1 on the companion and secondary rolls (realism, observed F-star multiplicity)');
  if (['V', 'VI'].includes(p.cls) && p.type === 'M') dm -= 1;
  if (['Brown Dwarf', 'White Dwarf'].includes(p.special)) dm -= 1;
  if (['Pulsar', 'Neutron Star', 'Black Hole'].includes(p.special)) dm -= 1;
  const giant = GIANTS.includes(p.cls);
  const present = role => { const { t } = r2(); const ok = t + dm >= 10; log.push(`${role} star presence: 2D=${t}${dm ? ' DM' + sgn(dm) : ''} → ${ok ? 'present' : 'none'} (10+)`); return ok; };
  const add = (role, parent) => {
    const s = { role, parent };
    const par = sys.stars[parent];
    nonPrimaryType(s, role === 'companion' ? 'companion' : 'secondary', par, sys, log);
    if (role === 'companion') s.orbit = giant && parent === 0 ? +(d6() * p.mao).toFixed(2) : +(Math.max(0.01, d6() / 10 + (r2().t - 7) / 100)).toFixed(2);
    else {
      const base = role === 'close' ? Math.max(0.5, d6() - 1) : role === 'near' ? d6() + 5 : d6() + 11;
      s.orbit = +Math.max(0.5, base + (d10() - 5) / 10).toFixed(1);
    }
    s.ecc = eccentricity(2, log, `  ${role}`);
    s.au = +orbitToAU(s.orbit).toFixed(3);
    log.push(`  ${role} star orbit# ${s.orbit} (${fmt(s.au, 3)} AU${role === 'companion' ? ' from its parent' : ''})`);
    sys.stars.push(s);
    return sys.stars.length - 1;
  };
  if (present('Companion (of primary)')) add('companion', 0);
  for (const role of ROLE_ORDER) {
    if (role === 'close' && giant) { log.push('Close: not possible for a giant primary'); continue; }
    if (present(role[0].toUpperCase() + role.slice(1))) {
      const i = add(role, 0);
      if (present(`  Companion of ${role} star`)) add('companion', i);
    }
  }
  designate(sys);
  if (sys.stars.length === 1) log.push('Single star system.');
  return log;
}

function nonPrimaryType(s, column, parent, sys, log) {
  const primary = sys.stars[0];
  const proto = sys.flags?.protostar;
  const dm = ['III', 'IV'].includes(primary.cls) ? -1 : 0;
  const { t } = r2(); const r = clamp(t + dm, 2, 12);
  const SEC = { 2: 'Other', 3: 'Other', 4: 'Random', 5: 'Random', 6: 'Random', 7: 'Lesser', 8: 'Lesser', 9: 'Sibling', 10: 'Sibling', 11: 'Twin', 12: 'Twin' };
  const COM = { 2: 'Other', 3: 'Other', 4: 'Random', 5: 'Random', 6: 'Lesser', 7: 'Lesser', 8: 'Sibling', 9: 'Sibling', 10: 'Twin', 11: 'Twin', 12: 'Twin' };
  let res = (column === 'companion' ? COM : SEC)[r];
  log.push(`  Non-primary star (${column} column) 2D=${t}${dm ? ' DM' + sgn(dm) : ''} → ${res}`);
  if (parent.special) res = parent.special === 'Brown Dwarf' ? 'Sibling' : 'Other';
  if (res === 'Other') {
    const o = r2().t; s.special = o >= 8 || proto ? 'Brown Dwarf' : 'White Dwarf';
    log.push(`  Other column 2D=${o} → ${s.special}${proto && o < 8 ? ' (no white dwarfs in a protostar system)' : ''}`);
  } else if (res === 'Random') {
    const st = rollStarType(log, {}, '  Random star');
    if (st.special === 'Brown Dwarf' || st.special === 'White Dwarf') { if (proto) st.special = 'Brown Dwarf'; s.special = st.special; }
    else if (st.special || !st.type || hotter(st, parent)) { res = 'Lesser'; log.push('  Hotter than its parent (or peculiar): treated as Lesser'); }
    else { s.type = st.type; s.cls = st.cls; s.sub = rollSubtype(s, false, log); }
  }
  if (res === 'Lesser' && !s.special) {
    s.cls = parent.cls === 'IV' ? 'V' : parent.cls; const ti = TYPES.indexOf(parent.type);
    s.type = TYPES[Math.min(6, ti + 1)]; s.sub = rollSubtype(s, false, log);
    if (parent.type === 'M' && s.sub > parent.sub) { s.special = 'Brown Dwarf'; delete s.type; delete s.sub; delete s.cls; log.push('  Lesser of an M star with a cooler subtype → Brown Dwarf'); }
  } else if (res === 'Sibling') {
    if (!parent.type) { s.special = parent.special; }
    else {
      const a = d6(); let ti = TYPES.indexOf(parent.type), sub = parent.sub + a;
      if (sub > 9) { sub -= 10; ti += 1; }
      if (ti > 6) s.special = 'Brown Dwarf'; else { s.type = TYPES[ti]; s.sub = sub; s.cls = parent.cls; }
      log.push(`  Sibling: subtype +1D (${a})`);
    }
  } else if (res === 'Twin') { Object.assign(s, { type: parent.type, sub: parent.sub, cls: parent.cls, special: parent.special }); }
  if (proto && !s.special) { s.protostar = true; s.cls = 'V'; if (s.type === 'O') s.type = 'B'; }
  if (s.special) delete s.cls;
  if (isDead(s)) {
    specialMass(s, log);
    const fin = progenitor(s, log, sys.age);
    let rem = Math.max(0.001, (sys.age || 1) - fin);
    if (s.special === 'Pulsar' && rem > 0.1) { s.special = 'Neutron Star'; log.push('  Older than 100 Myr: a quiet neutron star rather than a pulsar (p.228)'); }
    s.objAge = +rem.toFixed(4);
    log.push(`  It died ${fmt(rem, 3)} Gyr ago (system age − progenitor final age)`);
  }
  starPhysics(s, log, true, sys);
  if (!s.special && !s.protostar && sys.age > msLife(s.mass) * 1.25 && sys.age > 0.1) log.push(`  Note: this star's main-sequence lifespan (${fmt(msLife(s.mass), 2)} Gyr) is shorter than the system age; consider making it a white dwarf or giant (p.22).`);
}
const hotter = (a, b) => b.type && (TYPES.indexOf(a.type) < TYPES.indexOf(b.type) || (a.type === b.type && a.sub < b.sub));

// Designations (p.25): A/Aa,Ab, B.., companions lower case
export function designate(sys) {
  const letters = 'ABCDEFGH';
  let li = 0;
  const gl = [0, ...sys.stars.map((s, i) => (i && s.role !== 'companion' ? i : -1)).filter(i => i > 0)];
  gl.sort((a, b) => (sys.stars[a].orbit || 0) - (sys.stars[b].orbit || 0));
  for (const gi of gl) {
    const L = letters[li++];
    const comp = sys.stars.findIndex(s => s.role === 'companion' && s.parent === gi);
    sys.stars[gi].desig = comp >= 0 ? L + 'a' : L;
    if (comp >= 0) sys.stars[comp].desig = L + 'b';
  }
}

// ---------- Orbit groups (primary + companion, each secondary + companion) ----------
export function groups(sys) {
  const st = sys.stars;
  const out = [];
  const comp = i => st.findIndex(s => s.role === 'companion' && s.parent === i);
  const mk = i => {
    const s = st[i], c = comp(i); const cs = c >= 0 ? st[c] : null;
    const letter = s.desig[0];
    return { idx: i, role: s.role, label: cs ? letter + 'ab' : letter, orbit: s.orbit || 0, ecc: s.ecc || 0, au: orbitToAU(s.orbit || 0), mass: (s.mass || 0) + (cs ? cs.mass : 0), lum: (s.lum || 0) + (cs ? cs.lum : 0), mao: Math.max(s.mao || 0.001, cs ? cs.mao : 0), comp: cs, star: s };
  };
  out.push(mk(0));
  st.forEach((s, i) => { if (i && s.role !== 'companion') out.push(mk(i)); });
  return out;
}

const pairLo = g => {
  if (!g.comp) return { lo: g.star.mao || 0.01, why: `MAO ${fmt(g.star.mao || 0.01, 3)}` };
  let lo = 0.5 + (g.comp.ecc || 0); let why = `0.5 + companion eccentricity ${fmt(g.comp.ecc || 0, 2)}`;
  const big = (g.star.mass || 0) >= (g.comp.mass || 0) ? g.star : g.comp;
  if ((big.mao || 0) > 0.2) { lo += big.mao; why += ` + MAO ${fmt(big.mao)} (over 0.2)`; }
  return { lo, why };
};
const dimStar = s => s.special === 'Brown Dwarf' || (s.type === 'M' && s.sub > 5 && ['V', 'VI'].includes(s.cls));
const subtract = (ranges, a, b) => ranges.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > 0.01)));

// Allowable orbits (p.38-41): rules 1-11, the optional dim-star rule 2, or the alternate Hill sphere method
export function allowable(sys, log = null) {
  const R = sys.rules || {};
  const gs = groups(sys);
  const prim = gs[0];
  const secs = gs.slice(1);
  const roles = secs.map(g => g.role);
  for (const g of gs) { const pl = pairLo(g); g.minOrbit = pl.lo; g.loWhy = pl.why; }
  if (R.hill && secs.length) hillRanges(sys, gs, log);
  else {
    const zones = secs.map(g => {
      let w = 1; if (g.ecc > 0.2) w += 1; if (g.ecc > 0.5 && g.role !== 'far') w += 1;
      const extra = g.mao > 0.2 ? g.mao : 0;
      return [g.orbit - w - extra, g.orbit + w + extra];
    });
    let ranges = [[prim.minOrbit, 20]];
    for (const [a, b] of zones) ranges = subtract(ranges, a, b);
    prim.ranges = ranges;
    for (const g of secs) {
      let hi = g.orbit - 3; const why = [`Orbit# ${fmt(g.orbit)} − 3`];
      const adj = (g.role === 'close' && roles.includes('near')) || (g.role === 'near' && (roles.includes('close') || roles.includes('far'))) || (g.role === 'far' && roles.includes('near'));
      if (adj) { hi -= 1; why.push('adjacent zone star −1'); }
      const adjEcc = secs.some(o => o !== g && o.ecc > 0.2 && ((g.role === 'near') || (o.role === 'near')));
      if (g.ecc > 0.2 || adjEcc) { hi -= 1; why.push('eccentricity over 0.2 −1'); }
      if (g.ecc > 0.5) { hi -= 1; why.push('own eccentricity over 0.5 −1'); }
      g.ranges = hi > g.minOrbit ? [[g.minOrbit, hi]] : [];
      g.hiWhy = why.join(', ');
    }
  }
  // Optional rule 2: very dim stars of a close pair may each hold their own planets (p.38)
  const extra = [];
  if (R.dimStar !== false) for (const g of gs) if (g.comp) {
    for (const st of [g.star, g.comp]) {
      if (!dimStar(st)) continue;
      const hz = auToOrbit(Math.sqrt(st.lum || 0));
      const max = 0.25 * (1 - (g.comp.ecc || 0)) * g.comp.orbit;
      const lo = st.mao || 0.005;
      if (hz <= 0.13 && max > lo + 0.001) extra.push({ idx: sys.stars.indexOf(st), role: 'individual', label: st.desig, orbit: g.orbit, ecc: g.ecc, au: g.au, mass: st.mass, lum: st.lum, mao: lo, comp: null, star: st, minOrbit: lo, ranges: [[lo, max]], individual: g.label, hiWhy: `0.25 × (1 − e) × companion Orbit# = ${fmt(max, 3)}` });
    }
  }
  const all = [...gs, ...extra];
  for (const g of all) {
    g.span = g.ranges.reduce((s, [a, b]) => s + (b - a), 0);
    const hz = auToOrbit(Math.sqrt(hzLum(sys, g, g === prim ? 0 : -1)));
    g.hzco = hz < 1 && hz > 0 ? +hz.toFixed(3) : +hz.toFixed(2);
  }
  return all;
}
function hillRanges(sys, gs, log) {
  const prim = gs[0];
  const secs = gs.slice(1).sort((a, b) => a.au - b.au);
  const cadj = g => (g.comp ? orbitToAU(g.comp.orbit) * (1 + (g.comp.ecc || 0)) : 0);
  const hill = (au, e, m, M) => Math.max(0, au * (1 - e)) * Math.cbrt(m / (3 * M));
  const c0 = secs[0];
  prim.hill = hill(c0.au - cadj(c0) - cadj(prim), c0.ecc, prim.mass, c0.mass);
  for (const g of secs) g.hill = hill(g.au - cadj(g) - cadj(prim), g.ecc, g.mass, prim.mass);
  for (let i = 0; i < secs.length; i++) for (let j = i + 1; j < secs.length; j++) {
    const a = secs[i], b = secs[j];
    const sep = b.au * (1 - b.ecc) - a.au * (1 + a.ecc) - cadj(a) - cadj(b);
    a.hill = Math.min(a.hill, hill(sep, 0, a.mass, b.mass)); b.hill = Math.min(b.hill, hill(sep, 0, b.mass, a.mass));
  }
  for (const g of gs) {
    const stab = auToOrbit(g.hill / 3);
    g.ranges = stab > g.minOrbit ? [[g.minOrbit, Math.min(20, stab)]] : [];
    g.hiWhy = `Hill sphere ${fmt(g.hill, 3)} AU; stable to a third of it (${fmt(g.hill / 3, 3)} AU = Orbit# ${fmt(stab)}), p.40-41`;
  }
  // circum-multiple zones around the primary and the stars inside them (steps 5-6)
  for (let k = 0; k < secs.length; k++) {
    const s = secs[k], nxt = secs[k + 1];
    const start = auToOrbit(2 * s.hill + s.au * (1 + s.ecc));
    const end = nxt ? auToOrbit(nxt.au * (1 - nxt.ecc) - s.au * (1 + s.ecc) - nxt.hill) : 20;
    if (end - start > 0.05) prim.ranges.push([start, end]);
  }
  prim.ranges.sort((a, b) => a[0] - b[0]);
  log && log.push(`Alternate Hill sphere method (p.40-41): ${gs.map(g => `${g.label} Hill ${fmt(g.hill, 3)} AU`).join(', ')}`);
}
// luminosity seen by a world of a group (stars interior to orbit o add for the primary group)
function hzLum(sys, g, o) {
  let L = g.lum;
  if (g.idx === 0 && !g.individual && o > 0) for (const s of groups(sys).slice(1)) if (s.orbit < o) L += s.lum;
  return L;
}
function groupByLabel(sys, label) {
  const gs = allowable(sys);
  return gs.find(x => x.label === label) || gs[0];
}
export function lumAt(sys, gLabel, orbit) { return hzLum(sys, groupByLabel(sys, gLabel), orbit); }
export function massAt(sys, gLabel, orbit) {
  const gs = groups(sys); const g = groupByLabel(sys, gLabel);
  let M = g.mass;
  if (g.idx === 0 && !g.individual) for (const s of gs.slice(1)) if (s.orbit < orbit) M += s.mass;
  return M;
}
// number of stars a world in this group orbits
export function starsOrbited(sys, gLabel, orbit) {
  const g = groupByLabel(sys, gLabel);
  if (g.individual) return 1;
  let n = g.comp ? 2 : 1;
  if (g.idx === 0) for (const s of groups(sys).slice(1)) if (s.orbit < orbit) n += s.comp ? 2 : 1;
  return n;
}
const inRanges = (o, ranges) => ranges.some(([a, b]) => o >= a && o <= b);

// Effective deviation from the HZCO in Orbit#s, counting tenths below Orbit# 1 (p.94-95)
export function effDev(orbit, hz) {
  if (hz >= 1 && orbit >= 1) return orbit - hz;
  if (hz < 1 && orbit < 1) return (orbit - hz) * 10;
  if (hz < 1) return (1 - hz) * 10 + (orbit - 1);
  return -((hz - 1) + (1 - orbit) * 10);
}
export const hzOf = (sys, label) => (sys.groupInfo?.find(g => g.label === label) || sys.groupInfo?.[0] || {}).hzco ?? 1;

// ---------- Step 3: number of worlds (p.36-38, 226-229) ----------
// Realistic gas giant odds (spec 09, realism): chance a star has at least one jovian (GM/GL) and one ice giant (GS)
export const GIANT_ODDS = { A: [0.25, 0.35], B: [0.25, 0.35], O: [0.25, 0.35], F: [0.20, 0.35], G: [0.15, 0.35], K: [0.10, 0.30], M: [0.04, 0.25], WD: [0.03, 0.10], BD: [0.01, 0.05] };
function realGiants(sys, log) {
  const p = sys.stars[0];
  const key = p.special === 'Brown Dwarf' ? 'BD' : p.special ? 'WD' : p.type;
  const [oj, oi] = GIANT_ODDS[key] || GIANT_ODDS.G;
  const d100 = () => 1 + Math.floor(Math.random() * 100);
  const nj = d100(); let jovian = 0;
  if (nj <= Math.round(oj * 100)) { const r = d6(); jovian = r <= 3 ? 1 : r <= 5 ? 2 : 3; log.push(`Jovian giants: d100=${nj} vs ${Math.round(oj * 100)} → present, 1D=${r} → ${jovian} (realism; quantity house rule)`); }
  else log.push(`Jovian giants: d100=${nj} vs ${Math.round(oj * 100)} → none (realism)`);
  const ni = d100(); let ice = 0;
  if (ni <= Math.round(oi * 100)) { const r = d6(); ice = r <= 4 ? 1 : 2; log.push(`Ice giants: d100=${ni} vs ${Math.round(oi * 100)} → present, 1D=${r} → ${ice} (realism; quantity house rule)`); }
  else log.push(`Ice giants: d100=${ni} vs ${Math.round(oi * 100)} → none (realism)`);
  const cut = [];
  if (sys.stars.length >= 4 && jovian) { jovian -= 1; cut.push('4+ stars −1 jovian'); }
  let dead = sys.stars.filter(isDead).length;
  while (dead-- > 0) { if (jovian) jovian -= 1; else if (ice) ice -= 1; else break; cut.push('dead star −1'); }
  if (cut.length) log.push(`  Count changes (the WBH DMs as counts; dead stars remove jovians first, interpretation): ${cut.join(', ')} → ${jovian} jovian, ${ice} ice`);
  return { gg: jovian + ice, ggClass: { jovian, ice } };
}
export function stepWorldCounts(sys) {
  const log = [];
  const p = sys.stars[0];
  const fl = sys.flags || {};
  const deadStars = sys.stars.filter(isDead);
  const post = deadStars.length;
  const nStars = sys.stars.length;
  const normal = sys.stars.some(s => !s.special);
  let gg = 0, pb = 0, tp = 0;
  // Dead primary: does a planetary system survive? (p.229)
  if (isDead(p)) {
    let dm = 0; const why = [];
    if (post > 1) { dm -= 2; why.push('several dead stars −2'); }
    if (sys.stars.some(s => s.special === 'Neutron Star' || s.special === 'Pulsar')) { dm -= 2; why.push('neutron star −2'); }
    if (sys.stars.some(s => s.special === 'Black Hole')) { dm -= 4; why.push('black hole −4'); }
    const { t } = r2(); const ok = t === 12 || t + dm >= 8;
    log.push(`Dead star planetary system: 2D=${t}${dm ? ' DM' + sgn(dm) + ' (' + why.join(', ') + ')' : ''} → ${ok ? 'exists' : 'none'} (8+, natural 12 always, p.229)`);
    sys.deadSystem = ok;
    if (!ok) { sys.counts = { gg: 0, pb: 0, tp: 0 }; log.push('No planets: the star\'s death destroyed or scattered them.'); return log; }
  } else sys.deadSystem = null;
  let ggClass = null;
  if ((sys.rules || {}).giants === 'real') { ({ gg, ggClass } = realGiants(sys, log)); }
  else {
    const ggPresent = r2().t;
    const ggOK = isDead(p) ? ggPresent <= 5 : p.special === 'Brown Dwarf' ? ggPresent <= 7 : ggPresent <= 9;
    const ggRule = isDead(p) ? '5− (dead star, p.229)' : p.special === 'Brown Dwarf' ? '7− (brown dwarf, p.227)' : '9−';
    if (ggOK) {
      let dm = 0; const why = [];
      if (nStars === 1 && p.cls === 'V') { dm += 1; why.push('single Class V +1'); }
      if (p.special === 'Brown Dwarf') { dm -= 2; why.push('BD primary −2'); }
      if (post) { dm -= post; why.push(`post-stellar −${post}`); }
      if (nStars >= 4) { dm -= 1; why.push('4+ stars −1'); }
      const q = r2().t + dm;
      gg = q <= 4 ? 1 : q <= 6 ? 2 : q <= 8 ? 3 : q <= 11 ? 4 : q === 12 ? 5 : 6;
      log.push(`Gas giants: 2D=${ggPresent} (present on ${ggRule}). Quantity 2D${dm ? ' DM' + sgn(dm) + ' (' + why.join(', ') + ')' : ''} → ${q} → ${gg}`);
    } else log.push(`Gas giants: 2D=${ggPresent} → none (present on ${ggRule})`);
  }
  const b1 = r2().t; const bDM = fl.primordial ? 4 : 0;
  const bNeed = isDead(p) ? 6 : 8;
  if (b1 + bDM >= bNeed) {
    let dm = 0; const why = [];
    if (gg) { dm += 1; why.push('gas giants +1'); }
    if (post) { dm += 1 + post; why.push('post-stellar'); }
    if (nStars >= 2) { dm += 1; why.push('2+ stars +1'); }
    const q = r2().t + dm;
    pb = q <= 6 ? 1 : q <= 11 ? 2 : 3;
    log.push(`Planetoid belts: 2D=${b1}${bDM ? ' DM+4 (primordial, p.225)' : ''} (present on ${bNeed}+${isDead(p) ? ', dead star p.229' : ''}). Quantity 2D${dm ? ' DM' + sgn(dm) + ' (' + why.join(', ') + ')' : ''} → ${q} → ${pb}`);
  } else log.push(`Planetoid belts: 2D=${b1}${bDM ? ' DM+4' : ''} → none (need ${bNeed}+)`);
  if (isDead(p)) {
    const t = d6(); tp = Math.max(0, t - 2 - post);
    log.push(`Terrestrial planets (dead star system, p.229): 1D−2 − ${post} post-stellar = ${t}−2−${post} → ${tp}`);
  } else {
    const t = r2().t; tp = t - 2 - post;
    if (tp < 3) { const x = d3() + 2; log.push(`Terrestrial planets: 2D−2${post ? ` − ${post} post-stellar` : ''} = ${tp} → less than 3, reroll as D3+2 = ${x}`); tp = x; }
    else { const x = d3() - 1; log.push(`Terrestrial planets: 2D−2${post ? ` − ${post} post-stellar` : ''} = ${tp}, plus D3−1 (${x}) = ${tp + x}`); tp += x; }
  }
  if (sys.existing && sys.existing.size > 0 && tp < 1) tp = 1;
  sys.counts = { gg, pb, tp };
  if (ggClass) sys.counts.ggClass = ggClass;
  log.push(`Total worlds = ${gg} + ${pb} + ${tp} = ${gg + pb + tp}`);
  if (!normal) log.push('No hydrogen-burning star: jumps here use the Empty Hex jump DMs (p.223, 227).');
  if (sys.stars.some(s => s.special === 'Pulsar' || s.special === 'Black Hole')) log.push('Pulsar or black hole present: Astrogation and Engineer (j-drive) checks to and from this system take DM−4 (p.229).');
  if (fl.protostar) log.push('Protostar system: jumps in follow the empty-hex procedure with DM−6 and DM−1D to Astrogation; Engineer (j-drive) takes DM−4 in and out (p.224).');
  else if (fl.primordial) log.push('Primordial system: jumps in take DM−2 to Astrogation and Engineer (j-drive) (p.225).');
  return log;
}

// ---------- Step 4: orbits and placement (p.38-52) ----------
export function stepOrbits(sys) {
  const log = [];
  const gs = allowable(sys, log);
  const prim = gs[0];
  const c = sys.counts; let total = c.gg + c.pb + c.tp;
  log.push(`HZCO for ${prim.label}: √L(${fmt(prim.lum, 3)}) = ${fmt(Math.sqrt(prim.lum), 3)} AU → Orbit# ${prim.hzco} (p.41)`);
  for (const g of gs) {
    log.push(`Allowable orbits for ${g.label}${g.individual ? ` (on its own, optional rule 2)` : g.role !== 'primary' ? ` (${g.role} star at ${g.orbit})` : ''}: ${g.ranges.length ? g.ranges.map(([a, b]) => fmt(a, 3) + '–' + fmt(b)).join(', ') : 'none'}`);
    log.push(`  inner limit ${g.loWhy || ''}${g.hiWhy ? '; outer limit ' + g.hiWhy : ''}`);
  }
  if (!total) { sys.slots = []; sys.groupInfo = gs.map(g => ({ label: g.label, role: g.role, hzco: g.hzco, mao: g.ranges[0]?.[0], ranges: g.ranges, alloc: 0 })); log.push('No worlds to place.'); return log; }
  // allocate worlds (p.44)
  const starOrbits = gs.map(g => (g.span > 0 ? Math.floor(g.span + (g.comp || g.individual ? 0 : 1)) : 0));
  const sysOrbits = starOrbits.reduce((a, b) => a + b, 0) || 1;
  let left = total;
  gs.forEach((g, i) => {
    if (i === gs.length - 1) g.alloc = left;
    else { const v = total * starOrbits[i] / sysOrbits; g.alloc = Math.min(left, i === 0 ? Math.ceil(v) : Math.floor(v)); }
    left -= g.alloc;
  });
  if (gs.length > 1) log.push(`World allocation by available orbits (p.44): ${gs.map(g => `${g.label} ${g.alloc}`).join(', ')}`);
  // baseline number (p.45)
  let dm = 0; const why = [];
  const p = sys.stars[0];
  if (prim.comp) { dm -= 2; why.push('companion −2'); }
  if (['Ia', 'Ib', 'II'].includes(p.cls)) { dm += 3; why.push('Class Ia/Ib/II +3'); }
  if (p.cls === 'III') { dm += 2; why.push('Class III +2'); }
  if (p.cls === 'IV') { dm += 1; why.push('Class IV +1'); }
  if (p.cls === 'VI') { dm -= 1; why.push('Class VI −1'); }
  if (isDead(p)) { dm -= 2; why.push('post-stellar −2'); }
  const tw = total;
  const twDM = tw < 6 ? -4 : tw <= 9 ? -3 : tw <= 12 ? -2 : tw <= 15 ? -1 : tw <= 17 ? 0 : tw <= 20 ? 1 : 2;
  if (twDM) { dm += twDM; why.push(`${tw} worlds ${sgn(twDM)}`); }
  const ns = gs.filter(g => !g.individual).length - 1; if (ns) { dm -= ns; why.push(`secondary stars −${ns}`); }
  const bnRoll = r2().t; const bn = bnRoll + dm;
  log.push(`Baseline number (p.45): 2D=${bnRoll}${dm ? ' DM' + sgn(dm) + ' (' + why.join(', ') + ')' : ''} = ${bn}`);
  const eRoll = r2().t; const empty = eRoll <= 9 ? 0 : eRoll - 9;
  log.push(`Empty orbits: 2D=${eRoll} → ${empty} (p.48)`);
  const aRoll = r2().t; const anom = aRoll <= 9 ? 0 : aRoll - 9;
  log.push(`Anomalous orbits: 2D=${aRoll} → ${anom} (p.50)`);
  const slots = [];
  gs.forEach((g, gi) => {
    let n = g.alloc + (gi === 0 ? empty : 0);
    if (!n || !g.ranges.length) { if (n) { log.push(`${g.label} has no allowable orbits: its ${n} worlds move to the primary`); prim.alloc += n; } return; }
    const mao = g.ranges[0][0];
    const hz = g.hzco;
    let baseOrbit, spread;
    if (gi === 0) {
      const v = r2().t;
      if (bn >= 1 && bn <= n) {
        baseOrbit = hz >= 1 ? hz + (v - 7) / 10 : hz + (v - 7) / 100;
        log.push(`Baseline Orbit# (3a, in HZ): HZCO ${hz} + (2D−7)/${hz >= 1 ? 10 : 100} [2D=${v}] = ${fmt(baseOrbit)}`);
      } else if (bn < 1) {
        baseOrbit = hz >= 1 ? hz - bn + (v - 2) / 10 : hz - bn / 10 + (v - 2) / 100;
        baseOrbit = Math.max(baseOrbit, mao + 0.01);
        log.push(`Baseline Orbit# (3b, cold system): ${fmt(baseOrbit)}`);
      } else {
        const x = hz - bn + n;
        baseOrbit = x >= 1 ? x + (v - 7) / 5 : hz - bn / 10 + n / 10 + (v - 7) / 50;
        if (baseOrbit <= mao) baseOrbit = Math.max(hz - 0.1, mao + n * 0.01);
        log.push(`Baseline Orbit# (3c, hot system): ${fmt(baseOrbit)}`);
      }
      if (!inRanges(baseOrbit, g.ranges)) {
        const nearest = g.ranges.map(([a, b]) => (baseOrbit < a ? a + 0.05 : b - 0.05)).sort((a, b) => Math.abs(a - baseOrbit) - Math.abs(b - baseOrbit))[0];
        log.push(`  Baseline in an unavailable orbit: moved to ${fmt(nearest)}`); baseOrbit = nearest;
      }
      spread = (baseOrbit - mao) / Math.max(1, bn);
      const maxSpread = g.span / (n + gs.length);
      if (mao + spread * (n + 1) > 20 || (bn < 1 && spread > maxSpread)) { spread = Math.min(spread, maxSpread); log.push(`  Spread capped at ${fmt(spread)} (p.48)`); }
      prim.baselineNumber = bn; prim.baselineOrbit = +baseOrbit.toFixed(2);
    } else {
      const hi = g.ranges[g.ranges.length - 1][1];
      spread = Math.max(Math.min(sys.spread || 0.1, (hi - mao) / (n + 1)), (hi - mao) / (n + 1));
    }
    spread = Math.max(0.005, spread);
    if (gi === 0) { sys.spread = +spread.toFixed(3); log.push(`Spread = (baseline − MAO) / baseline number = (${fmt(baseOrbit)} − ${fmt(mao, 3)}) / ${Math.max(1, bn)} = ${fmt(spread, 3)}`); }
    const gaps = []; for (let k = 1; k < g.ranges.length; k++) gaps.push([g.ranges[k - 1][1], g.ranges[k][0]]);
    const top = g.ranges[g.ranges.length - 1][1];
    let o = mao;
    for (let k = 0; k < n; k++) {
      let next = o + spread + (r2().t - 7) * spread / 10;
      if (gi === 0 && k + 1 === bn && bn >= 1 && bn <= n) next = baseOrbit;
      for (const [a, b] of gaps) if (next > a && next < b) next = b + (next - a);
      if (next > top) next = top - (n - k) * Math.min(0.1, spread / 2);
      o = Math.max(o + 0.005, next);
      slots.push({ group: g.label, orbit: +(o < 1 ? o.toFixed(3) : o.toFixed(2)), type: null });
    }
  });
  // anomalous orbits (p.50)
  const ANOM = r => (r <= 7 ? 'Random' : r === 8 ? 'Eccentric' : r === 9 ? 'Inclined' : r <= 11 ? 'Retrograde' : 'Trojan');
  for (let i = 0; i < anom && prim.ranges.length; i++) {
    const at = r2().t; const kind = ANOM(at);
    let o = clamp(r2().t - 2 + d10() / 10, prim.ranges[0][0], 20);
    if (kind === 'Trojan' && slots.length) o = slots[Math.floor(Math.random() * slots.length)].orbit;
    if (c.tp < 13) c.tp += 1; else c.pb += 1;
    total += 1;
    slots.push({ group: prim.label, orbit: +o.toFixed(2), type: null, anomaly: kind });
    log.push(`Anomalous orbit ${i + 1}: 2D=${at} → ${kind}, Orbit# ${fmt(o)} (adds a world)`);
  }
  slots.sort((a, b) => (a.group === b.group ? a.orbit - b.orbit : 0));
  const free = () => slots.map((s, i) => (s.type ? -1 : i)).filter(i => i >= 0);
  const place = (type, count) => {
    for (let k = 0; k < count; k++) {
      const f = free().filter(i => !(type === 'Empty' && slots[i].anomaly)); if (!f.length) return;
      slots[f[Math.floor(Math.random() * f.length)]].type = type;
    }
  };
  place('Empty', empty);
  const R = sys.rules || {};
  delete sys.snowLine;
  if (R.giantPlacement === 'snowline' || c.ggClass) placeGiants(sys, gs, slots, free, c, R.giantPlacement === 'snowline', log);
  else place('Gas Giant', c.gg);
  place('Planetoid Belt', c.pb);
  free().forEach(i => (slots[i].type = 'Terrestrial'));
  const sdm = systemEccDM(sys);
  slots.forEach(s => {
    if (s.type === 'Empty') return;
    let edm = sdm; if (s.orbit < 1 && sys.age > 1) edm -= 1;
    if (s.anomaly === 'Eccentric') edm += 5; else if (s.anomaly) edm += 2;
    s.ecc = s.type === 'Planetoid Belt' ? 0 : eccentricity(edm, null);
    recalcSlot(sys, s);
  });
  sys.slots = slots;
  sys.groupInfo = gs.map(g => ({ label: g.label, role: g.role, hzco: g.hzco, mao: g.ranges[0]?.[0], ranges: g.ranges, alloc: g.alloc, individual: g.individual || null }));
  log.push(`Placed ${slots.length} orbit slots: empty orbits first, then gas giants, planetoid belts and terrestrial planets (p.51). Periods use P = √(AU³ / M).${sdm ? ` Eccentricity rolls take DM+${sdm} (${sys.flags.protostar ? 'protostar' : 'primordial'} system).` : ''}`);
  return log;
}
// Gas giants by class, optionally at or beyond the snow line (spec 09, realism)
export const SNOW_LINE_K = 2.7, HOT_JUPITER = 0.01;
function placeGiants(sys, gs, slots, free, c, snow, log) {
  const cls = c.ggClass || { jovian: c.gg, ice: 0 };
  let jov = Math.min(cls.jovian, c.gg); let ice = Math.min(cls.ice, c.gg - jov); const rest = c.gg - jov - ice;
  const lumOfGroup = label => (gs.find(g => g.label === label) || gs[0]).lum || 0;
  if (snow) { sys.snowLine = {}; gs.forEach(g => (sys.snowLine[g.label] = +(SNOW_LINE_K * Math.sqrt(g.lum || 0)).toFixed(3))); }
  const auOf = sl => orbitToAU(sl.orbit);
  const pick = (kind, i) => {
    let f = free(); if (!f.length) return false;
    if (!snow) { const k = f[Math.floor(Math.random() * f.length)]; Object.assign(slots[k], { type: 'Gas Giant', ggClass: kind }); return true; }
    const nonAnom = f.filter(j => !slots[j].anomaly); if (nonAnom.length) f = nonAnom;
    if (kind === 'jovian' && Math.random() < HOT_JUPITER) {
      const k = f.reduce((a, j) => (auOf(slots[j]) < auOf(slots[a]) ? j : a), f[0]);
      Object.assign(slots[k], { type: 'Gas Giant', ggClass: kind, hotJupiter: true });
      log.push(`  Hot Jupiter: jovian ${i + 1} takes the innermost free slot, ${slots[k].group} Orbit# ${fmt(slots[k].orbit)} (1 in 100, realism)`); return true;
    }
    const cold = f.filter(j => auOf(slots[j]) >= SNOW_LINE_K * Math.sqrt(lumOfGroup(slots[j].group)));
    const k = cold.length ? cold[Math.floor(Math.random() * cold.length)] : f.reduce((a, j) => (auOf(slots[j]) > auOf(slots[a]) ? j : a), f[0]);
    Object.assign(slots[k], { type: 'Gas Giant', ggClass: kind });
    if (!cold.length) log.push(`  No free slot beyond the snow line: ${kind} giant ${i + 1} takes the outermost free slot`);
    return true;
  };
  for (let i = 0; i < jov; i++) pick('jovian', i);
  for (let i = 0; i < ice; i++) pick('ice', i);
  for (let i = 0; i < rest; i++) pick(null, i);
  slots.forEach(sl => { if (sl.ggClass === null) delete sl.ggClass; });
  if (snow) log.push(`Gas giants placed at or beyond the snow line, 2.7 × √L AU (${Object.entries(sys.snowLine).map(([k, v]) => `${k} ${fmt(v, 2)} AU`).join(', ')}); jovians first, then ice giants (realism)`);
}
export function recalcSlot(sys, s) {
  s.au = +orbitToAU(s.orbit).toFixed(4);
  s.period = +Math.sqrt(s.au ** 3 / Math.max(0.001, massAt(sys, s.group, s.orbit))).toFixed(4);
}

// ---------- Step 5: sizes and moons (p.54-57, 224-226) ----------
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
export function stepSizes(sys) {
  const log = [];
  const p = sys.stars[0];
  const fl = sys.flags || {};
  const myr = (sys.age || 0) * 1000;
  const youngProto = fl.protostar && myr < 2;
  const maxSize = fl.protostar || fl.primordial ? Math.max(0, Math.floor(myr)) : 99;
  const perGroup = {};
  sys.worlds = [];
  const mkWorld = (s, si, extra) => {
    const k = perGroup[s.group] = (perGroup[s.group] || 0) + (extra ? 0 : 1);
    const base = `${s.group} ${ROMAN[k - 1] || String(k)}`;
    return { id: 'w' + si + (extra ? '-' + extra : ''), slot: si, group: s.group, orbit: s.orbit, au: s.au, ecc: s.ecc, period: s.period, type: s.type, name: extra ? `${base}-${extra}` : `${base}${s.type === 'Planetoid Belt' ? ' (belt)' : ''}`, moons: [], rings: 0 };
  };
  const terrSize = () => { const a = d6(); return a <= 2 ? d6() : a <= 4 ? sum(nd(2)) : sum(nd(2)) + 3; };
  const extraPlanet = (s, si, w, tag, size, eccDM, note) => {
    const x = { ...mkWorld(s, si, tag), type: size > 0 ? 'Terrestrial' : 'Planetoid Belt', note };
    const sp = sys.spread || 0.1;
    x.orbit = +Math.max(0.005, s.orbit + (r2().t - 7) * sp / 10).toFixed(3);
    x.ecc = eccentricity(eccDM, null); x.size = size; x.code = size > 0 ? ehex(size) : '0';
    const tmp = { group: s.group, orbit: x.orbit }; recalcSlot(sys, tmp); x.au = tmp.au; x.period = tmp.period;
    sys.worlds.push(x); return x;
  };
  sys.slots.forEach((s, si) => {
    if (s.type === 'Empty') return;
    let type = s.type;
    if (youngProto && type === 'Terrestrial') type = 'Planetoid Belt';
    const w = mkWorld({ ...s, type }, si);
    w.type = type;
    if (type === 'Terrestrial') {
      let size = terrSize();
      if (size > maxSize) {
        const diff = size - maxSize; w.note = `still forming: Size ${ehex(size)} when complete`;
        size = maxSize; sys.worlds.push(w);
        for (let k = 1; k <= Math.min(diff, 10); k++) { const cs = Math.max(0, maxSize - (fl.protostar ? d6() - 1 : d6())); extraPlanet(s, si, w, k, cs, systemEccDM(sys) + 2, 'protoplanetary chunk'); }
        if (diff > 10) log.push(`  ${w.name}: ${diff - 10} further chunks not listed`);
      } else sys.worlds.push(w);
      w.size = size; w.code = size > 0 ? ehex(size) : '0';
      if (size === 0) { w.type = 'Planetoid Belt'; w.note = (w.note ? w.note + '; ' : '') + 'only debris so far'; }
    } else if (type === 'Gas Giant') {
      let dm = 0; if (p.special === 'Brown Dwarf' || (p.type === 'M' && p.cls === 'V') || p.cls === 'VI') dm -= 1; if ((sys.spread || 1) < 0.1) dm -= 1;
      let r;
      if (s.ggClass === 'ice') r = 1;
      else if (s.ggClass === 'jovian') { const j = d6(); r = j <= 3 ? 3 : 5; }
      else r = d6() + dm;
      if (youngProto && r > 2 && r <= 4) r = 2;
      if (r <= 2) { w.gg = 'GS'; w.diamE = d3() + d3(); w.massE = 5 * (d6() + 1); }
      else if (r <= 4) { w.gg = 'GM'; w.diamE = d6() + 6; w.massE = 20 * (sum(nd(3)) - 1); }
      else { w.gg = 'GL'; w.diamE = sum(nd(2)) + 6; const t3 = sum(nd(3)); w.massE = t3 >= 15 ? 4000 - (sum(nd(2)) - 2) * 200 : d3() * 50 * (t3 + 4); }
      w.code = w.gg + ehex(w.diamE); w.size = w.diamE * 8;
      sys.worlds.push(w);
    } else { w.size = 0; w.code = '000'; if (youngProto && s.type === 'Terrestrial') w.note = 'vast belt of hundreds of Size S and Size 1 bodies'; sys.worlds.push(w); }
    // moons (p.55-57)
    if (w.type !== 'Planetoid Belt' && !youngProto) {
      let dice, mod;
      if (w.gg) { if (w.gg === 'GS') { dice = 3; mod = -7; } else { dice = 4; mod = -6; } }
      else if (w.size <= 0) { dice = 0; }
      else if (w.size <= 2) { dice = 1; mod = -5; } else if (w.size <= 9) { dice = 2; mod = -8; } else { dice = 2; mod = -6; }
      if (dice) {
        const near = s.orbit < 1 || (sys.groupInfo || []).some(g => (g.ranges || []).some(([a, b]) => Math.abs(s.orbit - b) < (sys.spread || 0.5) && b < 20 && g.label === s.group));
        const q = sum(nd(dice)) + mod - (near ? dice : 0);
        if (q === 0) w.rings = 1;
        for (let m = 0; m < q; m++) w.moons.push(moonSize(w, maxSize));
        w.rings += w.moons.filter(m => m.code === 'R').length;
        w.moons = w.moons.filter(m => m.code !== 'R');
      }
    }
    if (youngProto && w.gg) { w.rings = 1; w.protoRing = sum(nd(2)); }
    // protostar: a belt shares every planet's slot (p.225)
    if (fl.protostar && (s.type === 'Gas Giant' || s.type === 'Terrestrial') && w.type !== 'Planetoid Belt') {
      const b = { ...mkWorld(s, si, 'b'), type: 'Planetoid Belt', size: 0, code: '000', name: `${w.name} belt`, note: 'protoplanetary debris in the same orbit' };
      sys.worlds.push(b);
    }
    // primordial: an extra planet in the slot on 1D=6 (p.225)
    if (fl.primordial && (s.type === 'Gas Giant' || s.type === 'Terrestrial')) {
      const r = d6();
      if (r === 6) { const sz = Math.min(maxSize, d6()); extraPlanet(s, si, w, 'x', sz, systemEccDM(sys) + 3, 'extra primordial planet'); }
    }
  });
  const n = sys.worlds.length;
  log.push(`Sized ${n} worlds (terrestrial p.54, gas giants p.55) and rolled significant moons (p.55-57).`);
  if (fl.protostar) log.push(`Protostar system (p.225): ${youngProto ? 'under 2 Myr old, so only gas giants have formed, other orbits are vast belts, there are no moons and gas giants have rings out to 2D diameters; ' : ''}each planet shares its orbit with a belt; the largest possible world is Size ${maxSize} (the age in Myr).`);
  else if (fl.primordial) log.push(`Primordial system (p.225): the largest possible world is Size ${Math.min(maxSize, 99) >= 15 ? 'F' : ehex(maxSize)} (age in Myr); each planet slot may hold an extra planet on 1D=6.`);
  sys.worlds.forEach(w => log.push(`  ${w.name} @${fmt(w.orbit, 3)}: ${w.type}${w.gg ? ` ${w.gg} ${w.diamE}⊕ dia, ${w.massE}⊕ mass` : w.type === 'Terrestrial' ? ' Size ' + w.code : ''}${w.moons.length ? `, ${w.moons.length} moons (${w.moons.map(m => m.code).join(' ')})` : ''}${w.rings ? `, rings` : ''}${w.note ? ` (${w.note})` : ''}`));
  return log;
}
function moonSize(w, maxSize = 99) {
  const a = d6(); let size;
  if (a <= 3) size = 'S';
  else if (a <= 5) { const v = d3() - 1; size = v === 0 ? 'R' : v; }
  else if (!w.gg) { const v = w.size - 1 - d6(); size = v < 0 ? 'S' : v === 0 ? 'R' : v; }
  else { const b = d6(); if (b <= 3) size = d6(); else if (b <= 5) { const v = sum(nd(2)) - 2; size = v === 0 ? 'R' : v; } else { size = sum(nd(2)) + 4; if (size >= 16) size = 'GS'; } }
  if (!w.gg && typeof size === 'number' && size >= w.size) size = Math.max(1, w.size - 1);
  if (w.size === 1 && typeof size === 'number') size = 'S';
  if (typeof size === 'number' && size > maxSize) size = maxSize > 0 ? maxSize : 'S';
  const code = typeof size === 'number' ? ehex(size) : size;
  return { size: typeof size === 'number' ? size : size === 'S' ? 0.5 : size === 'GS' ? 16 : 0, code };
}

// ---------- Step 6: mainworld candidates (p.47, 59, 79-80) ----------
const HZDEV = [[1.1, 2], [1.0, 3], [0.5, 4], [0.2, 5], [0.1, 6], [0, 7], [-0.1, 8], [-0.2, 9], [-0.5, 10], [-1.0, 11], [-1.1, 12]];
export function rawTempRoll(orbit, hz) {
  let dev;
  if (hz >= 1 && orbit >= 1) dev = orbit - hz; else dev = orbit >= hz ? orbit / hz - 1 : 1 - hz / orbit;
  if (dev >= 1.1) return 2; if (dev <= -1.1) return 12;
  let best = 7, bd = 9;
  for (const [d, r] of HZDEV) if (Math.abs(dev - d) < bd) { bd = Math.abs(dev - d); best = r; }
  return best;
}
export const ATM_TEMP_DM = a => (a <= 1 ? 0 : a <= 3 ? -2 : [4, 5, 14].includes(a) ? -1 : a <= 7 ? 0 : a <= 9 ? 1 : [10, 13, 15].includes(a) ? 2 : 6);
export const tempCat = r => (r <= 2 ? 'Frozen' : r <= 4 ? 'Cold' : r <= 9 ? 'Temperate' : r <= 11 ? 'Hot' : 'Boiling');
export const inHZ = (sys, w) => {
  const R = sys.rules || {};
  if (R.hzModel && R.hzModel !== 'wbh') { const [lo, hi] = hzBand(sys, w.group); return w.orbit >= lo && w.orbit <= hi; }
  const hz = hzOf(sys, w.group); return Math.abs(w.orbit - hz) <= (hz >= 1 ? 1.0 : 0.1);
};

// Habitable zone edges (spec 09, realism): Kopparapu et al. 2014, 1 Earth mass. S_eff = S + aT + bT² + cT³ + dT⁴, T = Teff − 5780 K
export const HZ_EDGES = {
  optimistic: { inner: [1.776, 2.136e-4, 2.533e-8, -1.332e-11, -3.097e-15], outer: [0.320, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16] },
  conservative: { inner: [1.107, 1.332e-4, 1.580e-8, -8.308e-12, -1.931e-15], outer: [0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16] },
};
export const sEff = (c, teff) => { const T = clamp(teff, 2600, 7200) - 5780; return c[0] + c[1] * T + c[2] * T ** 2 + c[3] * T ** 3 + c[4] * T ** 4; };
// the stars of a group (label: 'A', 'Aab' or an individual star's designation)
function groupStars(sys, label) {
  const st = sys.stars || [];
  let list = st.filter(s => s.desig === label);
  if (!list.length) list = st.filter(s => s.desig && s.desig[0] === String(label || 'A')[0]);
  return list.length ? list : st.slice(0, 1);
}
export const groupLum = (sys, label) => groupStars(sys, label).reduce((a, s) => a + (s.lum || 0), 0);
// temperature of the brightest star of a group
export function groupTeff(sys, label) {
  const list = groupStars(sys, label);
  const b = list.reduce((a, s) => ((s.lum || 0) > (a.lum || 0) ? s : a), list[0]);
  return b?.temp || 5780;
}
// [lo, hi] in Orbit#s for a group's habitable zone under the chosen model
export function hzBand(sys, label, model) {
  const m = model || (sys.rules || {}).hzModel || 'wbh';
  const hz = hzOf(sys, label);
  if (m === 'wbh' || !HZ_EDGES[m]) { const w = hz >= 1 ? 1 : 0.1; return [Math.max(0, hz - w), hz + w]; }
  // the HZCO luminosity: the group's own stars (hzLum at Orbit# 0), unrounded so dim stars keep a band
  const au = Math.sqrt(groupLum(sys, label)); const teff = groupTeff(sys, label);
  const lo = auToOrbit(au / Math.sqrt(sEff(HZ_EDGES[m].inner, teff)));
  const hi = auToOrbit(au / Math.sqrt(sEff(HZ_EDGES[m].outer, teff)));
  return [+lo.toPrecision(4), +hi.toPrecision(4)];
}

export function mainworldBody(sys) {
  if (!sys.main) return null;
  const w = (sys.worlds || []).find(x => x.id === sys.main.world);
  if (!w) return null;
  const m = sys.main.moon != null ? w.moons[sys.main.moon] : null;
  return { w, m, size: m ? m.size : w.size, code: m ? m.code : w.code, name: m ? moonName(w, sys.main.moon) : w.name };
}
export const moonName = (w, i) => w.moons[i]?.name || `${w.name} ${String.fromCharCode(97 + i)}`;
