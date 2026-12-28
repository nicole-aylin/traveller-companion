// World map generator: a 20-triangle icosahedral hex map (WBH p.134-137) with continents, plate tectonics,
// latitude climate (WBH p.115-117), twilight-zone climate for locked worlds (WBH p.120-122), biomes,
// rivers, cities and the starport. Everything is repeatable from the seed. Also a spinning globe.
import { rng, makeNoise3, hash, norm, dot, latLonOf, fromLatLon } from './rng.js';
import { parseUWP } from './rules.js';

const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- biomes and colours ----------
export const BIOMES = {
  deep: { name: 'Deep ocean', col: [28, 62, 122] },
  sea: { name: 'Shallow sea', col: [52, 106, 168] },
  seaice: { name: 'Sea ice', col: [210, 226, 238] },
  exotic: { name: 'Exotic sea', col: [120, 96, 54] },
  ice: { name: 'Ice sheet', col: [238, 244, 250] },
  tundra: { name: 'Tundra', col: [150, 160, 138] },
  colddesert: { name: 'Cold desert', col: [176, 170, 150] },
  taiga: { name: 'Boreal forest', col: [62, 104, 78] },
  forest: { name: 'Temperate forest', col: [64, 128, 62] },
  grass: { name: 'Grassland', col: [134, 168, 86] },
  steppe: { name: 'Steppe and scrub', col: [178, 170, 108] },
  desert: { name: 'Desert', col: [214, 186, 128] },
  savanna: { name: 'Savanna', col: [176, 170, 82] },
  jungle: { name: 'Rainforest', col: [36, 112, 52] },
  wetland: { name: 'Wetland', col: [82, 128, 106] },
  barren: { name: 'Barren rock', col: [142, 132, 122] },
  dust: { name: 'Dust plain', col: [182, 160, 132] },
  frost: { name: 'Frozen rock', col: [196, 200, 206] },
  mountain: { name: 'Mountains', col: [118, 104, 92] },
  peak: { name: 'Snow-capped peaks', col: [228, 228, 232] },
  lava: { name: 'Lava and magma', col: [196, 72, 32] },
};
const LIQUID_COL = { CH4: [116, 84, 46], C2H6: [104, 78, 44], NH3: [72, 120, 128], SO2: [150, 140, 70], H2SO4: [168, 150, 60], N2: [120, 130, 150], HCl: [120, 140, 90], HF: [110, 130, 120] };

// ---------- inputs ----------
// Build generator parameters from a body in a system model (WBH detail when present) and the hex record.
// Missing facts are estimated from the UWP; `estimated` lists them.
export function worldParams({ rec, sys, body, lum, au, starDiam }) {
  const o = body ? (body.m || body.w) : null;
  const p = o?.phys || {};
  const isMain = !!body?.isMain;
  const u = isMain ? parseUWP(rec?.uwp) : null;
  const est = [];
  const size = o ? (o.size === 0.5 ? 0.5 : +o.size || 0) : (u?.size ?? 6);
  const diamKm = p.diameter || Math.max(400, size * 1600);
  const atm = p.atm ?? u?.atm ?? 0;
  const hyd = p.hyd ?? u?.hyd ?? 0;
  const hydPct = p.hydPct ?? clamp(hyd * 10 + (hyd > 0 && hyd < 10 ? 0 : 0), 0, 100);
  const pressure = p.pressure ?? (est.push('pressure'), ({ 0: 0, 1: 0.05, 2: 0.2, 3: 0.2, 4: 0.55, 5: 0.55, 6: 1, 7: 1, 8: 2, 9: 2, 13: 5, 14: 0.2 })[atm] ?? 1);
  const greenhouse = p.greenhouse ?? 0.5 * Math.sqrt(pressure);
  const albedo = p.albedo ?? 0.3;
  let temp = p.temp;
  if (temp == null) {
    est.push('temperature');
    if (lum != null && au) temp = 279 * (lum * (1 - albedo) * (1 + greenhouse)) ** 0.25 / Math.sqrt(au);
    else temp = 288;
  }
  const liquid = p.liquid ?? (hyd > 0 ? 'H2O' : null);
  const r = rng(`params:${rec?.id}:${body?.key}`);
  let tilt = p.tilt; if (tilt == null) { est.push('axial tilt'); tilt = r.roll(2) <= 7 ? r.int(0, 15) : r.int(10, 35); }
  const locked = p.locked === 'star';
  let plates = p.plates; if (plates == null && liquid === 'H2O' && hyd > 0 && size >= 4) { est.push('tectonic plates'); plates = r.int(4, 10); }
  const life = p.biomass != null ? p.biomass : (atm >= 2 && atm <= 9 && hyd >= 1 && temp > 250 && temp < 330 ? (est.push('native life'), 5) : 0);
  const soc = isMain ? (sys?.social || {}) : (o?.social || {});
  // PCR from the WBH social step when present, otherwise 1D (minimum 1 at Population 9+; WBH p.150)
  const estPCR = () => { const v = isMain ? sys?.social?.pcr : o?.social?.pcr; if (v != null) return v; if (!pop) return 0; est.push('population concentration'); return Math.max(pop >= 9 ? 1 : 0, Math.min(9, r.d6())); };
  const pop = isMain ? (u?.pop ?? soc.pop ?? 0) : (o?.social ? (soc.pop ?? 0) : 0);
  const port = isMain ? (u?.port ?? soc.port ?? 'X') : (o?.social?.port ?? null);
  return {
    seed: `world:${rec?.id}:${body?.key || 'main'}:${rec?.uwp || ''}`,
    name: body?.name || rec?.name || 'World',
    size, diamKm, atm, hyd, hydPct, pressure, greenhouse, albedo, temp: Math.round(temp), liquid, tilt, locked,
    year: body?.w?.period ?? 1, scaleHeight: p.scaleHeight ?? (pressure > 0 ? 8.5 / Math.max(0.1, p.gravity || size / 8 || 1) : 0),
    gravity: p.gravity ?? (size / 8 || 0.1), stress: p.stress ?? (plates ? 5 : 0), plates: plates || 0, dist: p.surfaceDist ?? null,
    life, magma: !!(p.magma || p.molten) || temp > 1100, pop, pcr: estPCR(),
    gov: isMain ? (u?.gov ?? soc.gov ?? 0) : (soc.gov ?? 0), law: isMain ? (u?.law ?? soc.law ?? 0) : (soc.law ?? 0),
    pValue: isMain ? (sys?.social?.p ?? 5) : (o?.social?.p ?? 3), port, tl: isMain ? (u?.tl ?? 0) : (o?.social?.tl ?? 0),
    starDiam: starDiam ?? 1, au: au ?? 1, estimated: est,
  };
}

// ---------- the icosahedral net ----------
// Triangle side s; 5 north triangles, 10 in the equatorial band, 5 south. Width 5.5s, height 3h.
export function buildNet(s) {
  const h = s * Math.sqrt(3) / 2;
  const lat0 = Math.atan(0.5);
  const U = k => fromLatLon(lat0, (k % 5) * 72 * DEG), L = k => fromLatLon(-lat0, ((k % 5) * 72 + 36) * DEG);
  const N = [0, 0, 1], S = [0, 0, -1];
  const faces = [];
  for (let k = 0; k < 5; k++) {
    faces.push({ id: faces.length, row: 'n', p: [[k * s + s / 2, 0], [k * s, h], [(k + 1) * s, h]], v: [N, U(k), U(k + 1)] });
    faces.push({ id: faces.length, row: 'md', p: [[k * s, h], [(k + 1) * s, h], [k * s + s / 2, 2 * h]], v: [U(k), U(k + 1), L(k)] });
    faces.push({ id: faces.length, row: 'mu', p: [[k * s + s / 2, 2 * h], [(k + 1) * s, h], [(k + 1) * s + s / 2, 2 * h]], v: [L(k), U(k + 1), L(k + 1)] });
    faces.push({ id: faces.length, row: 's', p: [[k * s + s / 2, 2 * h], [(k + 1) * s + s / 2, 2 * h], [(k + 1) * s, 3 * h]], v: [L(k), L(k + 1), S] });
  }
  for (const f of faces) {
    const [a, b, c] = f.p;
    f.det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    f.centre = norm([0, 1, 2].reduce((acc, i) => acc.map((x, j) => x + f.v[i][j]), [0, 0, 0]));
  }
  return { s, h, w: 5.5 * s, ht: 3 * h, faces };
}
function bary(f, x, y) {
  const [a, b, c] = f.p;
  const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / f.det;
  const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / f.det;
  return [u, v, 1 - u - v];
}
const sphereOf = (f, [u, v, w]) => norm([0, 1, 2].map(j => u * f.v[0][j] + v * f.v[1][j] + w * f.v[2][j]));
// which face holds a net pixel (null if outside the net)
function faceAt(net, x, y) {
  const { s, h } = net; const eps = -1e-6;
  const cand = y < h ? [Math.floor(x / s) * 4] : y < 2 * h ? [Math.floor(x / s) * 4 + 1, Math.floor((x - s / 2) / s) * 4 + 2] : [Math.floor((x - s / 2) / s) * 4 + 3];
  for (const i of cand) { const f = net.faces[i]; if (!f) continue; const b = bary(f, x, y); if (b[0] >= eps && b[1] >= eps && b[2] >= eps) return [f, b]; }
  return null;
}
// project a sphere point to the net (face with the nearest centre)
function netOf(net, v) {
  let best = null, bd = -2;
  for (const f of net.faces) { const d = dot(f.centre, v); if (d > bd) { bd = d; best = f; } }
  // solve barycentric in 3D by projecting onto the face plane
  const [A, B, C] = best.v;
  const n = norm(cross(sub(B, A), sub(C, A)));
  const t = dot(A, n) / dot(v, n);
  const P = v.map(x => x * t);
  const v0 = sub(B, A), v1 = sub(C, A), v2 = sub(P, A);
  const d00 = dot(v0, v0), d01 = dot(v0, v1), d11 = dot(v1, v1), d20 = dot(v2, v0), d21 = dot(v2, v1);
  const den = d00 * d11 - d01 * d01;
  const bb = (d11 * d20 - d01 * d21) / den, cc = (d00 * d21 - d01 * d20) / den, aa = 1 - bb - cc;
  const [a, b, c] = best.p;
  return { face: best, x: aa * a[0] + bb * b[0] + cc * c[0], y: aa * a[1] + bb * b[1] + cc * c[1] };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Fibonacci points: an even spread of n points over the sphere
function fibSphere(n) {
  const pts = []; const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const z = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - z * z), t = ga * i; pts.push([r * Math.cos(t), r * Math.sin(t), z]); }
  return pts;
}

// ---------- the world model: fields on the sphere ----------
export function makeWorld(P) {
  const R = rng(P.seed);
  const nz = makeNoise3(hash(P.seed + ':elev')), nw = makeNoise3(hash(P.seed + ':warp')), nm = makeNoise3(hash(P.seed + ':moist'));
  const water = P.liquid === 'H2O' || P.liquid === 'H2O ice';
  // continent scale from surface distribution (WBH p.100): concentrated → few large bodies
  const dist = P.dist == null ? 5 : P.dist;
  const freq = 2.5 - 0.14 * dist;
  // plates (WBH p.125, 137): types and pairwise interactions (2D: 2-5 converging, 6-8 transversing, 9-12 diverging)
  const plates = [];
  const nP = P.plates > 1 ? Math.min(14, P.plates) : 0;
  for (let i = 0; i < nP; i++) plates.push({ c: R.sphere(), cont: R.next() > P.hydPct / 100 * 0.9 + 0.05 ? 1 : 0, lift: R.range(-0.08, 0.08) });
  const inter = {};
  for (let i = 0; i < nP; i++) for (let j = i + 1; j < nP; j++) { const r2 = R.roll(2); inter[i + ',' + j] = r2 <= 5 ? 'conv' : r2 <= 8 ? 'trans' : 'div'; }
  // craters for airless, plate-less bodies
  const craters = [];
  if (!nP && P.pressure < 0.1) for (let i = 0; i < 40; i++) craters.push({ c: R.sphere(), r: R.range(0.03, 0.22) ** 1.3, d: R.range(0.15, 0.45) });
  const stressAmp = clamp(Math.log10(1 + (P.stress || 0)) / 2, 0.2, 1.2);

  function elevRaw(v) {
    const wv = norm([v[0] + 0.35 * nw.fbm(v[0] * 1.3 + 5, v[1] * 1.3, v[2] * 1.3, 3), v[1] + 0.35 * nw.fbm(v[0] * 1.3, v[1] * 1.3 + 9, v[2] * 1.3, 3), v[2] + 0.35 * nw.fbm(v[0] * 1.3, v[1] * 1.3, v[2] * 1.3 + 13, 3)]);
    let e = 0.6 * nz.fbm(wv[0] * freq, wv[1] * freq, wv[2] * freq, 6);
    if (nP) {
      let i1 = 0, i2 = 0, d1 = 9, d2 = 9;
      for (let i = 0; i < nP; i++) { const d = Math.acos(clamp(dot(wv, plates[i].c), -1, 1)); if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; } }
      const a = plates[i1], b = plates[i2];
      e += (a.cont ? 0.28 : -0.22) + a.lift;
      const gap = d2 - d1; const bnd = Math.exp(-((gap / 0.07) ** 2));
      const kind = inter[Math.min(i1, i2) + ',' + Math.max(i1, i2)];
      if (kind === 'conv') e += bnd * stressAmp * (a.cont ? 0.55 : b.cont ? -0.25 : 0.32);
      else if (kind === 'div') e -= bnd * stressAmp * 0.28;
      else e += bnd * stressAmp * 0.1 * nz.noise(wv[0] * 9, wv[1] * 9, wv[2] * 9);
    }
    for (const c of craters) { const d = Math.acos(clamp(dot(v, c.c), -1, 1)) / c.r; if (d < 1.25) e += d < 1 ? -c.d * (1 - d * d) * 0.6 : c.d * 0.25 * (1.25 - d) * 4 * 0.3; }
    return e;
  }
  // sea level: the hydrographic percentage of sample points lie below it
  const samples = fibSphere(5000);
  const es = samples.map(elevRaw).sort((a, b) => a - b);
  const q = x => es[clamp(Math.floor(x * (es.length - 1)), 0, es.length - 1)];
  const liquidPct = P.liquid ? P.hydPct : 0;
  const sea = liquidPct <= 0 ? es[0] - 1 : liquidPct >= 100 ? es[es.length - 1] + 1 : q(liquidPct / 100);
  const eMax = es[es.length - 1], eMin = es[0];
  // mountain and peak lines as percentiles of land height: more of the land is mountainous on
  // tectonically active worlds (plates, seismic stress, WBH p.126) than on quiet ones
  const landE = es.filter(e => e >= sea);
  const lq = x => landE.length ? landE[clamp(Math.floor(x * (landE.length - 1)), 0, landE.length - 1)] : eMax;
  const mtnFrac = nP ? clamp(0.08 + 0.03 * Math.log10(1 + (P.stress || 0)), 0.08, 0.16) : 0.06;
  const hMax = clamp(9 / Math.sqrt(Math.max(0.15, P.gravity || 1)), 4, 24); // km: taller relief on low-gravity worlds
  const dMax = 6;
  const kmOf = e => (e - sea) / Math.max(1e-6, eMax - sea) * hMax;
  const mtnKm = kmOf(lq(1 - mtnFrac)), peakKm = kmOf(lq(1 - mtnFrac / 3));
  const af = 1 + (P.pressure || 0); // atmospheric factor (WBH p.114)
  const tl = P.tilt > 90 ? 180 - P.tilt : (P.tilt || 0);
  let tf = Math.sin(tl * DEG); if (P.year < 0.1) tf /= 2; if (P.year > 2) tf = Math.min(1, tf + Math.min(0.25, 0.01 * P.year));
  const T0 = P.temp;
  const twilight = 1 * (P.starDiam || 1) / Math.max(0.001, P.au || 1); // degrees the sun shines past the terminator (WBH p.122)

  // zone luminosity adjustment by latitude (WBH p.116-117); for locked worlds the rotation factor by
  // angle from the terminator (WBH p.122), with the bright side at the top of the map
  function lumMod(latDeg) {
    if (P.locked) {
      const a = latDeg;
      let rf;
      if (a >= 0) rf = Math.min(1, a / 15);
      else {
        const d = -a;
        if (d <= twilight) rf = 0;
        else if (d <= twilight + 6) rf = -0.3 * (d - twilight) / 6;
        else if (d <= twilight + 12) rf = -0.3 - 0.3 * (d - twilight - 6) / 6;
        else if (d <= twilight + 18) rf = -0.6 - 0.4 * (d - twilight - 12) / 6;
        else rf = -1;
      }
      return { mean: rf / af, hi: rf / af, lo: rf / af };
    }
    const L = Math.abs(latDeg);
    let adj, tropical;
    if (tl < 45) { tropical = L <= tl; adj = tropical ? Math.sin((45 - tl) * DEG) : Math.sin((45 - L) * DEG); }
    else { tropical = L <= 90 - tl; adj = tropical ? Math.sin((tl - 45) * DEG) : Math.sin((45 - L) * DEG); }
    const s = tropical ? 0 : tf;
    return { mean: adj / af, hi: (adj + s) / af, lo: (adj - s) / af };
  }
  const tAt = m => Math.max(3, T0 * Math.max(0, 1 + m) ** 0.25);
  // altitude (WBH p.123): pressure falls with scale height; greenhouse scales with √pressure
  function altFactor(km) {
    if (!(P.pressure > 0) || !(P.scaleHeight > 0) || km <= 0) return 1;
    const ratio = Math.exp(-km / P.scaleHeight);
    const g = P.greenhouse || 0;
    return ((1 + g * Math.sqrt(ratio)) / (1 + g)) ** 0.25;
  }

  function field(v) {
    const e = elevRaw(v);
    const lat = Math.asin(clamp(v[2], -1, 1)) / DEG;
    const ocean = e < sea;
    const km = ocean ? -(sea - e) / Math.max(1e-6, sea - eMin) * dMax : (e - sea) / Math.max(1e-6, eMax - sea) * hMax;
    const lm = lumMod(lat); const af2 = altFactor(Math.max(0, km));
    const T = tAt(lm.mean) * af2, Thi = tAt(lm.hi) * af2, Tlo = tAt(lm.lo) * af2;
    // moisture: circulation bands, ocean share, distance inland (approximated by height above sea), noise
    let circ;
    if (P.locked) circ = lat >= 0 ? 0.45 + 0.5 * Math.sin(lat * DEG) : 0.25;
    else circ = 0.56 + 0.34 * Math.cos(6 * lat * DEG) - 0.12 * Math.abs(lat) / 90;
    const inland = ocean ? 0 : smooth(0, 0.45 * (eMax - sea), e - sea);
    let moist = (0.35 + 0.65 * Math.min(1, liquidPct / 60)) * circ * (1 - 0.4 * inland) + 0.18 * nm.fbm(v[0] * 3, v[1] * 3, v[2] * 3, 3);
    if (!P.liquid || liquidPct <= 0) moist *= 0.15;
    if (P.pressure < 0.5) moist *= Math.max(0, P.pressure / 0.5);
    moist = clamp(moist, 0, 1);
    return { e, km, lat, ocean, T, Thi, Tlo, moist, biome: biomeOf(ocean, km, T, Thi, moist) };
  }
  function biomeOf(ocean, km, T, Thi, moist) {
    if (P.magma || T > 1000) return 'lava';
    if (ocean) {
      if (!water) return 'exotic';
      if (P.liquid === 'H2O ice' || Thi < 271) return 'seaice';
      return km < -2 ? 'deep' : 'sea';
    }
    const peakLine = km > peakKm;
    if (water && Thi <= 273 && P.hyd > 0) return peakLine ? 'peak' : 'ice';
    if (peakLine) return Thi < 273 ? 'peak' : 'mountain';
    if (km > mtnKm && !(P.life > 0)) return 'mountain';
    if (!(P.life > 0)) {
      if (T < 200 && water) return 'frost';
      return moist > 0.15 || P.pressure > 0.1 ? 'dust' : 'barren';
    }
    const c = T - 273;
    const sparse = P.life <= 3;
    let b;
    if (c < -8) b = moist > 0.25 ? 'tundra' : 'colddesert';
    else if (c < 4) b = moist > 0.4 ? 'taiga' : moist > 0.2 ? 'tundra' : 'colddesert';
    else if (c < 20) b = moist > 0.5 ? 'forest' : moist > 0.3 ? 'grass' : moist > 0.17 ? 'steppe' : 'desert';
    else if (c < 50) b = moist > 0.56 ? 'jungle' : moist > 0.32 ? 'savanna' : moist > 0.18 ? 'steppe' : 'desert';
    else b = moist > 0.5 ? 'steppe' : 'desert';
    if (sparse && ['forest', 'jungle', 'taiga'].includes(b)) b = b === 'taiga' ? 'tundra' : b === 'jungle' ? 'savanna' : 'grass';
    if (km < hMax * 0.03 && moist > 0.82 && c > 0 && c < 40) b = 'wetland';
    if (km > mtnKm && !['ice', 'peak'].includes(b)) b = 'mountain';
    return b;
  }
  return { P, field, sea, hMax, mtnKm, peakKm, water, elevRaw, nP };
}

// ---------- the full map ----------
// method 1 (WBH p.134): 7 hexes per triangle edge; method 2: Size hexes per edge (1,000 km hexes)
export function generate(P, opts = {}) {
  const t0 = performance.now();
  const world = makeWorld(P);
  const N = opts.method === 2 ? clamp(Math.round(P.size) || 1, 2, 16) : 7;
  const net = buildNet(100);
  const hexes = [];
  for (const f of net.faces) {
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
      const b = [i / N, j / N, (N - i - j) / N];
      const v = sphereOf(f, b);
      const [a, bb, c] = f.p;
      hexes.push({ face: f.id, x: b[0] * a[0] + b[1] * bb[0] + b[2] * c[0], y: b[0] * a[1] + b[1] * bb[1] + b[2] * c[1], v, key: v.map(x => Math.round(x * 1e4)).join(',') });
    }
  }
  // unique cells on the sphere (edge points appear on two or more faces)
  const cells = new Map();
  for (const hx of hexes) { if (!cells.has(hx.key)) cells.set(hx.key, { v: hx.v, key: hx.key, draws: [] }); cells.get(hx.key).draws.push(hx); }
  const list = [...cells.values()];
  const spacing = 63.435 * DEG / N; // arc of an icosahedron edge ÷ hexes
  // classify each cell from its centre and six nearby points
  for (const c of list) {
    const fc = world.field(c.v);
    const counts = {}; counts[fc.biome] = 2;
    for (let k = 0; k < 6; k++) {
      const a = k * 60 * DEG; const t = tangentBasis(c.v);
      const p = norm(c.v.map((x, j) => x + 0.33 * spacing * (Math.cos(a) * t[0][j] + Math.sin(a) * t[1][j])));
      const ff = world.field(p); counts[ff.biome] = (counts[ff.biome] || 0) + 1;
    }
    c.biome = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    Object.assign(c, { km: fc.km, T: fc.T, Thi: fc.Thi, Tlo: fc.Tlo, moist: fc.moist, ocean: ['deep', 'sea', 'seaice', 'exotic'].includes(c.biome), lat: fc.lat });
  }
  // neighbours
  const cos = Math.cos(spacing * 1.45);
  for (const c of list) c.nb = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (dot(list[i].v, list[j].v) > cos) { list[i].nb.push(list[j]); list[j].nb.push(list[i]); }
  for (const c of list) c.coast = !c.ocean && c.nb.some(n => n.ocean);
  const rivers = makeRivers(world, net);
  for (const c of list) c.river = rivers.near.some(v => dot(v, c.v) > Math.cos(spacing * 0.6));
  const { list: cities, urb } = placeCities(P, list, spacing);
  const stats = {};
  for (const c of list) stats[c.biome] = (stats[c.biome] || 0) + 1;
  const hexKm = opts.method === 2 ? P.diamKm * Math.PI / (5 * N) : P.diamKm * Math.PI / 35;
  return { P, world, net, N, hexes, cells: list, rivers, cities, urb, stats, hexKm, ms: Math.round(performance.now() - t0) };
}
function tangentBasis(v) {
  const up = Math.abs(v[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e = norm(cross(up, v)); const n = cross(v, e);
  return [e, n];
}

// ---------- rivers ----------
// Downhill flow over an even spread of points; rain (moisture) collects downstream; the largest flows are drawn.
function makeRivers(world, net) {
  const P = world.P;
  const out = { lines: [], near: [] };
  if (!P.liquid || P.hydPct <= 0 || P.hydPct >= 99 || P.pressure < 0.05) return out;
  const pts = fibSphere(7000).map(v => ({ v, f: world.field(v) }));
  const land = pts.filter(p => !p.f.ocean && p.f.biome !== 'ice' && p.f.biome !== 'peak' && p.f.Thi > (world.water ? 273 : 0));
  // neighbours via a lat/lon bucket grid
  const B = 36, key = v => { const [la, lo] = latLonOf(v); return [clamp(Math.floor((la / Math.PI + 0.5) * B), 0, B - 1), Math.floor(((lo / Math.PI + 1) / 2) * B * 2) % (B * 2)]; };
  const grid = new Map();
  pts.forEach((p, i) => { const [a, b] = key(p.v); const k = a + ':' + b; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); p.i = i; });
  const thr = Math.cos(4.2 * DEG);
  for (const p of land) {
    const [a, b] = key(p.v); let best = null, be = p.f.e;
    for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
      const k = (a + da) + ':' + (((b + db) % (B * 2) + B * 2) % (B * 2));
      for (const j of grid.get(k) || []) { const q = pts[j]; if (q === p || dot(q.v, p.v) < thr) continue; if (q.f.e < be) { be = q.f.e; best = q; } }
    }
    p.down = best; p.acc = p.f.moist;
  }
  land.sort((x, y) => y.f.e - x.f.e);
  for (const p of land) if (p.down && p.down.acc != null) p.down.acc += p.acc;
  const accs = land.map(p => p.acc).sort((x, y) => x - y);
  const cut = Math.max(accs[Math.floor(accs.length * 0.93)] || 99, 3.5);
  for (const p of land) {
    if (p.acc < cut || !p.down) continue;
    const a = netOf(net, p.v), b = netOf(net, p.down.v);
    out.lines.push({ a: p.v, b: p.down.v, w: Math.log(p.acc / cut + 1), na: a, nb: b });
    out.near.push(p.v);
  }
  return out;
}

// ---------- cities and the starport ----------
// WBH p.150-153: total population = P value × 10^Population; urbanisation % from 2D + DMs on the
// Urbanisation Percentage table; number of major cities and their combined population by the five cases.
// Individual city sizes follow a Zipf (rank-size) split, steeper for higher PCR (interpretation;
// the book's "chunk" method gives similar shapes). At most the largest 10 are placed (WBH p.153 allows this).
const URBAN = [r => 0.5, r => r.d6(), r => 6 + r.d6(), r => 12 + r.d6(), r => 18 + r.d6(),
  r => 22 + r.d6() * 2 + r.int(1, 2), r => 34 + r.d6() * 2 + r.int(1, 2), r => 46 + r.d6() * 2 + r.int(1, 2),
  r => 58 + r.d6() * 2 + r.int(1, 2), r => 70 + r.d6() * 2 + r.int(1, 2), r => 84 + r.d6(), r => 90 + r.d6(), r => 96 + r.int(1, 3), r => 100];
export function urbanisation(P, R) {
  const pcr = P.pcr;
  let dm = 0;
  if (pcr <= 2) dm += -3 + pcr; else if (pcr >= 7) dm += -6 + pcr;
  if (P.size === 0) dm += 2;
  if (P.pop === 8) dm += 1; else if (P.pop === 9) dm += 2; else if (P.pop >= 10) dm += 4;
  if (P.gov === 0) dm -= 2;
  if (P.tl <= 3) dm -= 1; // minimal sustainable TL is approximated by the world's TL here
  const roll = R.roll(2) + dm;
  let pct = URBAN[clamp(roll, 0, 13)](R);
  if (P.pop === 9) pct = Math.max(pct, 18 + R.d6());
  if (P.pop >= 10) pct = Math.max(pct, 50 + R.d6());
  pct = clamp(pct, 0.5, 100);
  const total = Math.max(1, P.pValue || 1) * 10 ** P.pop;
  const urban = total * pct / 100;
  let n, majorPop;
  if (pcr === 0) { n = 0; majorPop = 0; }
  else if (P.pop <= 5 && pcr === 9) { n = 1; majorPop = urban; }
  else if (P.pop <= 5) { n = Math.min(9 - pcr, P.pop); majorPop = urban; }
  else if (pcr === 9) { n = Math.max(P.pop - R.roll(2), 1); majorPop = urban; }
  else {
    n = Math.max(1, Math.ceil(R.roll(2) - pcr + pct / 100 * 20 / pcr));
    majorPop = Math.min(urban, Math.ceil(pcr / (R.d6() + 7) * urban));
  }
  if (P.pop < 6) n = Math.min(n, P.pop);
  return { total, pct, urban, n, majorPop, pcr };
}
function placeCities(P, cells, spacing) {
  if (!(P.pop > 0)) return { list: [], urb: null };
  const R = rng(P.seed + ':cities');
  const urb = urbanisation(P, R);
  // a starport needs somewhere to stand even on a world with no major city
  const n = Math.min(10, Math.max(urb.n, P.port && P.port !== 'X' ? 1 : 0));
  if (!n) return { list: [], urb };
  const hostile = [0, 1, 10, 11, 12, 15].includes(P.atm) || P.atm >= 16 || P.temp > 330 || P.temp < 240;
  const land = cells.filter(c => !c.ocean);
  let pool = (land.length ? land : cells).filter(c => c.biome !== 'lava');
  if (!pool.length) pool = cells;
  const comfort = T => (T >= 273 && T <= 313 ? 1 : T < 273 ? Math.max(0, 1 - (273 - T) / 40) : Math.max(0, 1 - (T - 313) / 30));
  const score = c => {
    if (hostile) return 1 - Math.abs(c.km) / 10 + (c.biome === 'ice' ? -0.3 : 0) + R.next() * 0.2;
    return comfort(c.T) * 2 + (c.coast ? 0.7 : 0) + (c.river ? 0.6 : 0) - Math.max(0, c.km) / 3 - (['ice', 'peak', 'mountain', 'desert', 'colddesert'].includes(c.biome) ? 0.8 : 0) + R.next() * 0.35;
  };
  const ranked = pool.map(c => ({ c, s: score(c) })).sort((a, b) => b.s - a.s);
  const minSep = Math.cos(spacing * (n > 6 ? 1.9 : 2.8));
  const chosen = [];
  for (const r of ranked) { if (chosen.length >= n) break; if (chosen.some(x => dot(x.v, r.c.v) > minSep)) continue; chosen.push(r.c); }
  for (const r of ranked) { if (chosen.length >= n) break; if (!chosen.includes(r.c)) chosen.push(r.c); }
  const s = 0.6 + 0.1 * urb.pcr; // Zipf exponent
  const wts = Array.from({ length: Math.max(urb.n, 1) }, (_, k) => 1 / (k + 1) ** s);
  const Wt = wts.reduce((a, b) => a + b, 0) || 1;
  const majorPop = urb.n ? urb.majorPop : Math.min(urb.urban, urb.total * 0.05);
  const list = chosen.map((c, k) => {
    const popn = Math.max(1, Math.round(majorPop * wts[Math.min(k, wts.length - 1)] / Wt));
    const cls = popn >= 1e7 ? 'metropolis' : popn >= 1e6 ? 'city' : popn >= 1e5 ? 'town' : 'settlement';
    c.city = { pop: popn, cls, port: k === 0 && P.port && P.port !== 'X' ? P.port : null, domed: hostile, sea: c.ocean };
    return { cell: c, ...c.city };
  });
  return { list, urb };
}

// ---------- drawing the flat map ----------
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const shade = (c, k) => c.map(x => clamp(Math.round(x * k), 0, 255));
// Terrain raster for the net at side length s (px). Returns a canvas.
export function rasterFlat(map, s, opts = {}) {
  const net = buildNet(s);
  const W = Math.ceil(net.w), H = Math.ceil(net.ht);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(W, H); const d = img.data;
  const E = new Float32Array(W * H); const B = new Array(W * H);
  const step = opts.fast ? 2 : 1;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
    const hit = faceAt(net, x + 0.5, y + 0.5); if (!hit) continue;
    const v = sphereOf(hit[0], hit[1]); const f = map.world.field(v);
    for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) { const i = (y + dy) * W + x + dx; if (x + dx < W && y + dy < H) { E[i] = f.km; B[i] = f.biome; } }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!B[i]) continue;
    const base = BIOMES[B[i]].col; let col = base;
    if (B[i] === 'exotic') col = LIQUID_COL[map.P.liquid] || base;
    // hillshade from the elevation slope (light from the north-west); oceans darken with depth
    let k = 1;
    if (E[i] >= 0) { const ex = E[Math.min(i + 1, W * H - 1)] - E[Math.max(0, i - 1)], ey = E[Math.min(i + W, W * H - 1)] - E[Math.max(0, i - W)]; k = clamp(1 - (ex + ey) * 0.9 * (s / 100), 0.65, 1.3); }
    else k = clamp(1 + E[i] / 14, 0.7, 1);
    col = shade(col, k);
    const o = i * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
// SVG overlay: triangle edges, hex grid, rivers, mountains, cities and starport, in net units of side s
export function overlaySVG(map, s, opts = {}) {
  const k = s / 100; const N = map.N; const net = buildNet(s);
  const R = (s / N) / Math.sqrt(3); // hex circumradius
  const hexPath = (x, y) => [0, 1, 2, 3, 4, 5].map(i => { const a = (90 + 60 * i) * DEG; return `${(x + R * Math.cos(a)).toFixed(1)},${(y + R * Math.sin(a)).toFixed(1)}`; }).join(' ');
  let defs = '', body = '';
  net.faces.forEach(f => { defs += `<clipPath id="cf${f.id}"><polygon points="${f.p.map(p => p.join(',')).join(' ')}"/></clipPath>`; });
  const cellOf = new Map(map.cells.flatMap(c => c.draws.map(d => [d, c])));
  if (opts.grid !== false) {
    const byFace = {};
    for (const hx of map.hexes) (byFace[hx.face] = byFace[hx.face] || []).push(hx);
    for (const [fi, list] of Object.entries(byFace)) {
      body += `<g clip-path="url(#cf${fi})">`;
      for (const hx of list) {
        const c = cellOf.get(hx); const x = hx.x * k, y = hx.y * k;
        const fill = opts.hexFill ? rgb(c.biome === 'exotic' ? (LIQUID_COL[map.P.liquid] || BIOMES.exotic.col) : BIOMES[c.biome].col) : 'none';
        body += `<polygon class="wm-hex" data-cell="${c.key}" points="${hexPath(x, y)}" fill="${fill}"/>`;
      }
      body += '</g>';
    }
  }
  // rivers
  for (const r of map.rivers.lines) {
    if (r.na.face.id !== r.nb.face.id && Math.hypot(r.na.x - r.nb.x, r.na.y - r.nb.y) > 12) continue;
    body += `<line class="wm-river" x1="${(r.na.x * k).toFixed(1)}" y1="${(r.na.y * k).toFixed(1)}" x2="${(r.nb.x * k).toFixed(1)}" y2="${(r.nb.y * k).toFixed(1)}" stroke-width="${(0.6 + r.w * 0.9) * Math.max(0.6, k)}"/>`;
  }
  // mountains and features (drawn once per cell, in its first face)
  for (const c of map.cells) {
    const hx = c.draws[0]; const x = hx.x * k, y = hx.y * k; const z = R * 0.5;
    if (c.biome === 'mountain' || c.biome === 'peak') body += `<path class="wm-mtn" d="M${(x - z).toFixed(1)} ${(y + z * 0.5).toFixed(1)} L${x.toFixed(1)} ${(y - z * 0.7).toFixed(1)} L${(x + z).toFixed(1)} ${(y + z * 0.5).toFixed(1)}"/>`;
  }
  for (const ct of map.cities) {
    const hx = ct.cell.draws[0]; const x = hx.x * k, y = hx.y * k;
    const r = { metropolis: R * 0.42, city: R * 0.32, town: R * 0.24, settlement: R * 0.17 }[ct.cls];
    body += ct.domed ? `<circle class="wm-city dome" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>` : `<circle class="wm-city" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
    if (ct.port) { const q = Math.max(9, R * 0.8); body += `<rect class="wm-port" x="${(x + r * 0.5).toFixed(1)}" y="${(y - r * 0.5 - q).toFixed(1)}" width="${q.toFixed(1)}" height="${q.toFixed(1)}"/><text class="wm-port-t" x="${(x + r * 0.5 + q / 2).toFixed(1)}" y="${(y - r * 0.5 - q * 0.22).toFixed(1)}" font-size="${(q * 0.8).toFixed(1)}">${ct.port}</text>`; }
  }
  for (const f of net.faces) body += `<polygon class="wm-tri" points="${f.p.map(p => p.join(',')).join(' ')}"/>`;
  return `<defs>${defs}</defs>${body}`;
}

// ---------- the globe ----------
// Equirectangular texture (computed once), then an orthographic projection re-drawn as it spins.
export function globeTexture(map, W = 512) {
  const H = W / 2; const tex = new Uint8ClampedArray(W * H * 3);
  const E = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W * 2 - 1) * Math.PI;
      const f = map.world.field(fromLatLon(lat, lon));
      let col = f.biome === 'exotic' ? (LIQUID_COL[map.P.liquid] || BIOMES.exotic.col) : BIOMES[f.biome].col;
      E[y * W + x] = f.km;
      const o = (y * W + x) * 3; tex[o] = col[0]; tex[o + 1] = col[1]; tex[o + 2] = col[2];
    }
  }
  // relief shading and river lines baked into the texture
  for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (E[i] < 0) continue;
    const ex = E[y * W + (x + 1) % W] - E[y * W + (x - 1 + W) % W], ey = E[i + W] - E[i - W];
    const k = clamp(1 - (ex + ey) * 1.2, 0.7, 1.25); const o = i * 3; tex[o] *= k; tex[o + 1] *= k; tex[o + 2] *= k;
  }
  for (const r of map.rivers.lines) {
    for (let t = 0; t <= 1; t += 0.25) {
      const v = norm(r.a.map((a, j) => a * (1 - t) + r.b[j] * t)); const [la, lo] = latLonOf(v);
      const x = Math.floor((lo / Math.PI + 1) / 2 * W) % W, y = clamp(Math.floor((0.5 - la / Math.PI) * H), 0, H - 1);
      const o = (y * W + x) * 3; tex[o] = 60; tex[o + 1] = 110; tex[o + 2] = 175;
    }
  }
  const lights = map.cities.map(c => ({ v: c.cell.v, r: { metropolis: 3, city: 2, town: 1.5, settlement: 1 }[c.cls], port: c.port }));
  // cloud opacity texture: fBm thresholded so that the cover fraction matches cloudCover()
  const clouds = cloudCover(map.P); const cloud = new Uint8Array(W * H);
  if (clouds > 0) {
    const cn = makeNoise3(hash(map.P.seed + ':cloud'));
    for (let y = 0; y < H; y++) { const lat = (0.5 - (y + 0.5) / H) * Math.PI; for (let x = 0; x < W; x++) {
      const v = fromLatLon(lat, ((x + 0.5) / W * 2 - 1) * Math.PI);
      const c = cn.fbm(v[0] * 2.5, v[1] * 2.5, v[2] * 6, 4) * 0.5 + 0.5;
      cloud[y * W + x] = Math.round(clamp((c - (1 - clouds)) * 3, 0, 0.85) * 255);
    } }
  }
  return { W, H, tex, lights, clouds, cloud };
}
// Cloud cover from atmosphere and hydrographics: none in vacuum or trace atmospheres
function cloudCover(P) { if (P.pressure < 0.05 || P.atm <= 1) return 0; return clamp(0.12 + 0.05 * P.hyd + (P.atm >= 10 ? 0.35 : 0), 0, 0.85); }
export function drawGlobe(ctx, G, size, lon0, tilt = 0.25) {
  const img = ctx.createImageData(size, size); const d = img.data; const r = size / 2 - 2;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const light = norm([-0.5, 0.6, 0.62]);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = (px - size / 2) / r, y = (size / 2 - py) / r; const rr = x * x + y * y; const o = (py * size + px) * 4;
    if (rr > 1) { d[o + 3] = 0; continue; }
    const z = Math.sqrt(1 - rr);
    // view vector to world: rotate about the x axis by tilt, then about z by lon0
    const y2 = y * ct + z * st, z2 = -y * st + z * ct;
    const lat = Math.asin(clamp(y2, -1, 1)); const lon = Math.atan2(x, z2) + lon0;
    const u = ((lon / (2 * Math.PI) + 0.5) % 1 + 1) % 1; const v = 0.5 - lat / Math.PI; // texture x = 0 is longitude −180°
    const tx = Math.floor(u * G.W) % G.W, ty = clamp(Math.floor(v * G.H), 0, G.H - 1);
    const ti = (ty * G.W + tx) * 3;
    let cr = G.tex[ti], cg = G.tex[ti + 1], cb = G.tex[ti + 2];
    if (G.clouds > 0) { const a = G.cloud[ty * G.W + tx] / 255; if (a) { cr = cr * (1 - a) + 245 * a; cg = cg * (1 - a) + 247 * a; cb = cb * (1 - a) + 250 * a; } }
    const lam = clamp(0.25 + 0.85 * (x * light[0] + y * light[1] + z * light[2]), 0.12, 1.1) * (0.85 + 0.15 * z);
    d[o] = cr * lam; d[o + 1] = cg * lam; d[o + 2] = cb * lam; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // city lights on the front face
  for (const L of G.lights) {
    const [la, lo] = latLonOf(L.v); const dl = lo - lon0;
    const X = Math.cos(la) * Math.sin(dl), Z0 = Math.cos(la) * Math.cos(dl), Y0 = Math.sin(la);
    const Y = Y0 * ct - Z0 * st, Z = Y0 * st + Z0 * ct;
    if (Z <= 0.05) continue;
    ctx.beginPath(); ctx.arc(size / 2 + X * r, size / 2 - Y * r, L.r + 1, 0, 2 * Math.PI);
    ctx.fillStyle = L.port ? '#ff5a4a' : '#ffe9a0'; ctx.fill();
  }
}
