// World Builder's Handbook: physical detail for every world and moon (p.69-147, 224-226).
// stepDims: diameters, densities, masses, moon orbits and rings (run with the sizes step).
// stepCandidates: mainworld candidates. stepPhysical: atmosphere, hydrographics, rotation, tidal lock,
// temperatures, seismology, life, resources, habitability and belts for every body.
import { d6, d3, d10, nd, sum } from './dice.js';
import { ehex } from './rules.js';
import {
  recalcSlot, r2, fmt, sgn, clamp, lin, eccentricity, systemEccDM, effDev, hzOf, lumAt, massAt, starsOrbited,
  rawTempRoll, ATM_TEMP_DM, tempCat, mainworldBody, moonName, isDead, orbitToAU, hzBand,
} from './wbh.js';

const EARTH_KM = 12742, AU_KM = 149597870.9;
const isMoonLike = x => x && x.code !== undefined;
const sizeNum = b => (b.gg ? 15 : b.size === 0.5 ? 0.5 : b.size || 0); // numeric Size; S = 0.5
const smallBody = b => !b.gg && (b.size || 0) < 1;
const fmtT = t => (t == null ? '?' : `${Math.round(t)} K (${Math.round(t - 273)}°C)`);

// ---------- body list ----------
// every body the system holds: planets, belts and moons, with the context needed by the rules
export function bodies(sys) {
  const out = [];
  for (const w of sys.worlds || []) {
    out.push({ w, m: null, mi: null, obj: w, name: w.name, isMoon: false });
    w.moons.forEach((m, i) => out.push({ w, m, mi: i, obj: m, name: moonName(w, i), isMoon: true }));
  }
  return out;
}
const isMain = (sys, b) => sys.main && sys.main.world === b.w.id && (sys.main.moon ?? null) === (b.mi ?? null);

// ---------- Size detail (p.69-71) ----------
const SIZE_RANGE = s => (s === 0.5 ? [400, 799] : s <= 0 ? [0, 0] : [s * 1600 - 800, s * 1600 + 799]);
const COMPOSITION = r => (r <= -4 ? 0 : r <= 2 ? 1 : r <= 6 ? 2 : r <= 11 ? 3 : r <= 14 ? 4 : 5);
const COMP_NAMES = ['Exotic Ice', 'Mostly Ice', 'Mostly Rock', 'Rock and Metal', 'Mostly Metal', 'Compressed Metal'];
const DENSITY = [[0.03, 0.18, 0.50, 0.82, 1.15, 1.50], [0.06, 0.21, 0.53, 0.85, 1.18, 1.55], [0.09, 0.24, 0.56, 0.88, 1.21, 1.60], [0.12, 0.27, 0.59, 0.91, 1.24, 1.65], [0.15, 0.30, 0.62, 0.94, 1.27, 1.70], [0.18, 0.33, 0.65, 0.97, 1.30, 1.75], [0.21, 0.36, 0.68, 1.00, 1.33, 1.80], [0.24, 0.39, 0.71, 1.03, 1.36, 1.85], [0.27, 0.41, 0.74, 1.06, 1.39, 1.90], [0.30, 0.44, 0.77, 1.09, 1.42, 1.95], [0.33, 0.47, 0.80, 1.12, 1.45, 2.00]];

export function bodyDims(sys, b, log) {
  const o = b.obj; const p = o.phys = o.phys || {};
  if (b.w.type === 'Planetoid Belt' && !b.isMoon) return;
  if (o.gg || o.code === 'GS') {
    const de = o.gg ? o.diamE : d3() + d3(); const me = o.gg ? o.massE : 5 * (d6() + 1);
    if (!o.gg) { o.diamE = de; o.massE = me; }
    p.diameter = de * EARTH_KM; p.mass = me; p.density = +(me / de ** 3).toFixed(3); p.gravity = +(me / de ** 2).toFixed(2);
    p.composition = 'Gas giant'; p.escV = Math.round(Math.sqrt(me / de) * 11186); p.sizeFor = o.code;
    log?.push(`  Gas giant: ${de} Terran diameters, ${me} Terran masses → gravity ${p.gravity} G (p.55)`);
    return;
  }
  const size = o.size; const [lo, hi] = SIZE_RANGE(size);
  p.sizeFor = o.code;
  if (!hi) { Object.assign(p, { diameter: 0, density: 0, gravity: 0, mass: 0, escV: 0, composition: '—' }); return; }
  p.diameter = Math.round(lo + Math.random() * (hi - lo));
  const hz = hzOf(sys, b.w.group); const dev = effDev(b.w.orbit, hz);
  let dm = 0; const why = [];
  if (size <= 4) { dm -= 1; why.push('Size 0-4 −1'); } else if (size >= 6 && size <= 9) { dm += 1; why.push('Size 6-9 +1'); } else if (size >= 10) { dm += 3; why.push('Size A+ +3'); }
  if (dev <= 0) { dm += 1; why.push('at or inside HZCO +1'); } else { const k = 1 + Math.floor(dev); dm -= k; why.push(`beyond HZCO −${k}`); }
  if (sys.age > 10) { dm -= 1; why.push('age over 10 Gyr −1'); }
  const cr = r2().t; const comp = COMPOSITION(cr + dm);
  const dr = r2().t; p.density = DENSITY[dr - 2][comp]; p.composition = COMP_NAMES[comp];
  const rel = p.diameter / EARTH_KM;
  p.gravity = +(p.density * rel).toFixed(2);
  p.mass = +(p.density * rel ** 3).toPrecision(3);
  p.escV = Math.round(Math.sqrt(p.mass / rel) * 11186);
  log?.push(`  Diameter ${p.diameter} km (Size ${o.code} spans ${lo}-${hi} km, p.70). Composition 2D=${cr}${dm ? ' DM' + sgn(dm) + ' (' + why.join(', ') + ')' : ''} → ${p.composition}; density 2D=${dr} → ${p.density} (p.71). Gravity = density × D/12,742 = ${p.gravity} G; mass = density × (D/12,742)³ = ${p.mass} ⊕; escape velocity ${p.escV} m/s`);
}

// ---------- Moon orbits and rings (p.75-78) ----------
function moonOrbits(sys, w, log) {
  if (!w.moons.length && !w.rings) return;
  const pm = w.gg ? w.massE : w.phys?.mass; const pd = w.gg ? w.diamE * EARTH_KM : w.phys?.diameter;
  if (!pm || !pd) return;
  const Ms = massAt(sys, w.group, w.orbit);
  const hillAU = w.au * (1 - (w.ecc || 0)) * Math.cbrt(pm * 0.000003 / (3 * Ms));
  const hillPD = hillAU * AU_KM / pd; const limit = hillPD / 2;
  w.hillPD = +hillPD.toFixed(1);
  const lines = [`  Hill sphere = AU × (1−e) × ∛(M⊕ × 0.000003 / 3M☉) = ${fmt(hillAU, 4)} AU = ${fmt(hillPD, 1)} planetary diameters; moons orbit within half of it (${fmt(limit, 1)} PD), p.75-76`];
  if (limit < 1.5 && w.moons.length) {
    const main = sys.main?.world === w.id ? sys.main.moon : null;
    if (main != null) lines.push(`  Too little room for moons (limit under 1.5 PD); the chosen mainworld moon is kept anyway`);
    else {
      const n = w.moons.length; w.moons = [];
      if (limit >= 0.5) { w.rings = (w.rings || 0) + 1; lines.push(`  Limit under 1.5 PD: the first moon becomes a ring and the other ${n - 1} are lost (p.76)`); }
      else lines.push(`  Limit under 0.5 PD: no moons or rings can survive (p.76)`);
    }
  }
  const MOR = Math.min(Math.floor(limit) - 2, 200 + w.moons.length);
  w.mor = MOR;
  for (const m of w.moons) {
    if (MOR < 1) { m.orbit = { pd: +Math.max(1.5, limit * 0.8).toFixed(1), zone: 'close' }; }
    else {
      const zr = d6() + (MOR < 60 ? 1 : 0);
      let pdv, zone, edm;
      if (zr <= 3) { zone = 'inner'; pdv = (r2().t - 2) * MOR / 60 + 2; edm = -1; }
      else if (zr <= 5) { zone = 'middle'; pdv = (r2().t - 2) * MOR / 30 + MOR / 6 + 3; edm = 1; }
      else { zone = 'outer'; pdv = (r2().t - 2) * MOR / 20 + MOR / 2 + 4; edm = 4; }
      const beyond = pdv > MOR; if (beyond) edm = 6;
      m.orbit = { pd: +pdv.toFixed(1), zone: beyond ? 'beyond' : zone };
      m.orbit.ecc = eccentricity(edm, null);
      m.orbit.retro = r2().t + (beyond ? 2 : 0) >= 10;
    }
    if (m.orbit.ecc == null) { m.orbit.ecc = eccentricity(-1, null); m.orbit.retro = false; }
    m.orbit.km = Math.round(m.orbit.pd * pd);
    m.orbit.period = +(0.176927 * Math.sqrt((m.orbit.pd * pd / 1600) ** 3 / pm)).toFixed(2); // hours
  }
  w.moons.sort((a, b) => a.orbit.pd - b.orbit.pd);
  w.moons.forEach((m, i) => lines.push(`  ${moonName(w, i)} (Size ${m.code}): ${m.orbit.zone} zone, ${m.orbit.pd} PD = ${m.orbit.km.toLocaleString()} km, e ${fmt(m.orbit.ecc, 3)}${m.orbit.retro ? ', retrograde' : ''}, period ${fmt(m.orbit.period / 24, 2)} days`));
  if (w.rings) {
    w.ringList = [];
    for (let i = 0; i < w.rings; i++) {
      const c = 0.4 + r2().t / 8; const span = sum(nd(3)) / 100 + 0.07;
      w.ringList.push({ centre: +(w.protoRing || c).toFixed(2), span: +(w.protoRing ? w.protoRing : span).toFixed(2) });
    }
    lines.push(`  Rings: ${w.ringList.map(r => `centred ${r.centre} PD, ${r.span} PD wide`).join('; ')} (centre 0.4 + 2D/8 PD, span 3D/100 + 0.07, p.78)`);
  }
  log?.push(`§ ${w.name}: moons`, ...lines);
}

export function stepDims(sys) {
  const log = ['Diameter, composition, density, gravity and mass for each world and moon (p.69-71), then moon orbits and rings (p.75-78). Moon periods use P(h) = 0.176927 × √((PD × D / 1600)³ / M⊕).'];
  for (const b of bodies(sys)) { if (b.obj.code === 'R') continue; const l = []; bodyDims(sys, b, l); if (l.length && !b.obj.gg) log.push(`§ ${b.name}`, ...l); }
  for (const w of sys.worlds || []) moonOrbits(sys, w, log);
  return log;
}

// Is a world in the habitable zone? WBH: effective deviation within ±1; other models: inside hzBand (spec 09)
export function inZone(sys, w, hz = hzOf(sys, w.group)) {
  const m = (sys.rules || {}).hzModel;
  if (m && m !== 'wbh') { const [lo, hi] = hzBand(sys, w.group); return w.orbit >= lo && w.orbit <= hi; }
  return Math.abs(effDev(w.orbit, hz)) <= 1;
}

// ---------- Step 6: mainworld candidates (p.59, 79-80) ----------
export function stepCandidates(sys) {
  const log = [];
  const cands = [];
  for (const b of bodies(sys)) {
    const o = b.obj; const size = o.size;
    if (o.gg || o.code === 'GS' || (!b.isMoon && b.w.gg)) continue;
    const hz = hzOf(sys, b.w.group);
    if (!inZone(sys, b.w, hz)) continue;
    if (!b.isMoon && b.w.type === 'Planetoid Belt') continue;
    const raw = rawTempRoll(b.w.orbit, hz);
    let atm = 0, hyd = 0;
    if (size >= 2) atm = clamp(r2().t - 7 + Math.floor(size), 0, 15);
    const cat = tempCat(raw + ATM_TEMP_DM(atm));
    if (size >= 2) hyd = clamp(r2().t - 7 + atm + hydDM(atm, cat, 0, sys), 0, 10);
    cands.push({ world: b.w.id, moon: b.mi, name: b.name, size, sizeCode: o.code, atm, hyd, raw, temp: cat });
  }
  sys.candidates = cands;
  const hzm = (sys.rules || {}).hzModel;
  if (hzm && hzm !== 'wbh') log.push(`Habitable zone (${hzm}, Kopparapu et al. 2014, shifted for the star's temperature; realism): ${(sys.groupInfo || []).map(g => { const [lo, hi] = hzBand(sys, g.label); return `${g.label} Orbit# ${fmt(lo, 2)}–${fmt(hi, 2)}`; }).join(', ')}`);
  log.push((hzm && hzm !== 'wbh' ? 'Bodies inside that band are candidates.' : 'The habitable zone is HZCO ±1 Orbit# (one tenth as wide below Orbit# 1, p.41).') + ' Candidates get Atmosphere 2D−7+Size and Hydrographics 2D−7+Atmosphere with the WBH DMs (p.79, 100), and a temperature category from the distance to the HZCO (p.47).');
  if (!cands.length) log.push('No worlds lie in the habitable zone: pick any world as the mainworld (p.59 lets the Referee choose freely).');
  cands.forEach(c => log.push(`  ${c.name}: SAH ${c.sizeCode}${ehex(c.atm)}${ehex(c.hyd)}, ${c.temp} (raw ${c.raw})`));
  const score = c => (c.atm >= 4 && c.atm <= 9 ? 5 : 0) + (c.temp === 'Temperate' ? 4 : c.temp === 'Cold' || c.temp === 'Hot' ? 1 : 0) + (c.hyd >= 2 && c.hyd <= 8 ? 2 : 0) + (c.size >= 5 && c.size <= 9 ? 1 : 0);
  const best = [...cands].sort((a, b) => score(b) - score(a))[0];
  if (best) { sys.main = { world: best.world, moon: best.moon }; log.push(`Suggested mainworld: ${best.name} (most habitable). You can choose another.`); }
  else {
    // no habitable-zone candidate: the largest terrestrial planet, then the largest moon, then a belt, then a station (p.59)
    const ws = sys.worlds || [];
    const terr = ws.filter(x => x.type === 'Terrestrial').sort((a, b) => b.size - a.size)[0];
    const moons = ws.flatMap(w => w.moons.map((m, i) => ({ w, m, i }))).filter(x => x.m.code !== 'GS' && x.m.code !== 'R').sort((a, b) => b.m.size - a.m.size);
    const beltW = ws.find(x => x.type === 'Planetoid Belt');
    if (terr) sys.main = { world: terr.id, moon: null };
    else if (moons.length) sys.main = { world: moons[0].w.id, moon: moons[0].i };
    else if (beltW) sys.main = { world: beltW.id, moon: null };
    else {
      const gi = sys.groupInfo?.[0] || {}; const st = { group: gi.label || 'A', orbit: +Math.max(gi.hzco || 1, (gi.mao || 0) + 0.01).toFixed(2) };
      recalcSlot(sys, st);
      const w = { id: 'w-station', slot: -1, group: st.group, orbit: st.orbit, au: st.au, ecc: 0, period: st.period, type: 'Station', name: `${sys.name || 'System'} Station`, size: 0, code: '0', moons: [], rings: 0, note: 'no world to settle: an orbital station (interpretation)' };
      sys.worlds = [...ws, w]; sys.main = { world: w.id, moon: null };
      log.push('This system has no world or moon to settle, so the mainworld is an orbital station at the HZCO (Size 0, no atmosphere or water — interpretation).');
    }
    const mb = mainworldBody(sys); if (mb && !sys.worlds.some(w => w.id === 'w-station')) log.push(`No candidates, so the mainworld defaults to ${mb.name}. Choose another body if you prefer.`);
  }
  return log;
}

// ---------- Atmosphere tables (p.79-99) ----------
export const ATM_NAMES = ['None', 'Trace', 'Very Thin, Tainted', 'Very Thin', 'Thin, Tainted', 'Thin', 'Standard', 'Standard, Tainted', 'Dense', 'Dense, Tainted', 'Exotic', 'Corrosive', 'Insidious', 'Very Dense', 'Low', 'Unusual', 'Gas, Helium', 'Gas, Hydrogen'];
const ATM_P = { 0: [0, 0.0009], 1: [0.001, 0.089], 2: [0.1, 0.32], 3: [0.1, 0.32], 4: [0.43, 0.27], 5: [0.43, 0.27], 6: [0.7, 0.79], 7: [0.7, 0.79], 8: [1.5, 0.99], 9: [1.5, 0.99], 13: [2.5, 7.5], 14: [0.1, 0.32] };
const logRange = (a, b) => a * (b / a) ** lin();
const HOT_NEAR = ['0', '1', 'A:2', 'A:3', 'A:4', 'A:5', 'A:6', 'A:7', 'A:8', 'A:9', 'A:10*', 'B', 'C', 'B', 'C', 'F', 'G', 'H'];
const HOT_FAR = ['0', '0', '1', '1', 'A:3*†', 'A:5*†', 'A:6*†', 'A:8*†', 'A:10*†', 'B', 'B', 'B', 'C', 'B', 'C', 'F', 'G', 'H'];
const COLD_NEAR = ['0', '1', '1', 'A:3*', 'A:4', 'A:5', 'A:6', 'A:7', 'A:8', 'A:9', 'A:10*', 'B', 'C', 'D', 'B', 'F', 'G', 'H'];
const COLD_FAR = [...COLD_NEAR.slice(0, 13), 'G', 'H', 'F', 'H', 'H'];
const IRRITANT_OF = { 3: 2, 5: 4, 6: 7, 8: 9, 10: 11 };
const IRRITANT = [2, 4, 7, 9, 11];
const SUBTYPE_NAME = { 1: 'very thin (cold)', 2: 'very thin, irritant', 3: 'very thin', 4: 'thin, irritant', 5: 'thin', 6: 'standard', 7: 'standard, irritant', 8: 'dense', 9: 'dense, irritant', 10: 'very dense', 11: 'very dense, irritant', 12: 'extremely dense', 13: 'extremely dense, very hot', 14: 'extremely dense, very hot, irritant' };
const subPressure = (st, atm) => {
  if (st <= 1) return ATM_P[3];
  if (st <= 9) return ATM_P[st];
  if (st <= 11) return ATM_P[13];
  return null; // extremely dense
};
// Non-habitable-zone atmosphere (p.94-96)
function nonHZAtm(size, dev, log) {
  const roll = r2().t; const r = clamp(roll - 7 + Math.floor(size), 0, 17);
  const far = dev < 0 ? dev <= -2.01 : dev > 3;
  const tbl = dev < 0 ? (far ? HOT_FAR : HOT_NEAR) : (far ? COLD_FAR : COLD_NEAR);
  const name = dev < 0 ? (far ? 'Hot (far)' : 'Hot (near)') : (far ? 'Cold (far)' : 'Cold (near)');
  let e = tbl[r]; let atm, sub = null, note = '';
  if (e.startsWith('A:')) {
    atm = 10; sub = parseInt(e.slice(2));
    if (e.includes('*')) { const x = d6(); if (x >= 4 && IRRITANT_OF[sub]) { sub = IRRITANT_OF[sub]; note += ` irritant on 1D=${x}`; } }
    if (e.includes('†') && dev <= -3) {
      const x = d6() + (sub >= 8 ? 1 : 0);
      if (x === 1) { atm = 1; sub = null; note += `; HZCO −3 or closer, 1D=${x} → stripped to Trace`; }
      else if (x >= 3 && x <= 5) { atm = 11; sub = null; note += `; HZCO −3 or closer, 1D=${x} → Corrosive`; }
      else if (x >= 6) { atm = 12; sub = null; note += `; HZCO −3 or closer, 1D=${x} → Insidious`; }
    }
  } else atm = parseInt(e, 18);
  log.push(`  Outside the habitable zone (${fmt(dev, 2)} Orbit#s from the HZCO): ${name} table 2D−7+Size = ${roll}−7+${Math.floor(size)} = ${r} → ${ehex(atm)}${sub ? ` (exotic subtype ${ehex(sub)})` : ''}${note} (p.94-96)`);
  return { atm, sub };
}

// gas mixes by temperature band (p.92-93): [exotic, corrosive, insidious]
const GAS = {
  b1: { lo: -2, rows: [['Silicates', 'Silicates', 'Metal vapours'], ['Na', 'Na', 'Silicates'], ['Kr', 'Kr', 'Na'], ['Ar', 'Ar', 'H2SO4'], ['SO2', 'SO2', 'HCl'], ['CO*', 'HCN', 'Cl2'], ['CO2', 'CH3NO', 'F2'], ['N2', 'CO2', 'CH2O2'], ['CO2', 'N2', 'H2O'], ['N2', 'CO2', 'N2'], ['H2O', 'SO2', 'CO2'], ['SO2', 'H2O', 'SO2'], ['N2', 'N2', 'HCN'], ['CH4', 'NH3', 'NH3'], ['H2O', 'NH3', 'HF'], ['CH4', 'CH4', 'CH4']] },
  b2: { lo: 1, rows: [['Kr', 'Ar', 'HCl'], ['Ar', 'SO2', 'Cl2'], ['SO2', 'HCN', 'F2'], ['C2H6', 'C2H6', 'CH2O2'], ['CO2', 'CO2', 'H2O'], ['N2', 'N2', 'N2'], ['CO2', 'CO2', 'CO2'], ['N2', 'SO2', 'SO2'], ['H2O', 'H2O', 'HCN'], ['SO2', 'N2', 'NH3'], ['CH4', 'NH3', 'CH4'], ['Ne', 'NH3', 'HF'], ['CH4', 'CH4', 'CH4']] },
  hot: { lo: 1, rows: [['Kr', 'Ar', 'HCl'], ['Ar', 'SO2', 'Cl2'], ['SO2', 'HCN', 'F2'], ['C2H6', 'C2H6', 'SO2'], ['CO2', 'CO2', 'CO*'], ['N2', 'N2', 'N2'], ['CO2', 'CO2', 'CO2'], ['N2', 'SO2', 'C2H6'], ['CO*', 'CO*', 'HCN'], ['SO2', 'N2', 'NH3'], ['CH4', 'NH3', 'CH4'], ['Ne', 'NH3', 'HF'], ['CH4', 'CH4', 'He']] },
  temp: { lo: 1, rows: [['Kr', 'Kr', 'Ar'], ['Ar', 'Cl2', 'Cl2'], ['SO2', 'Ar', 'F2'], ['N2', 'SO2', 'SO2'], ['CO*', 'CO*', 'CO*'], ['N2', 'N2', 'N2'], ['CO2', 'CO2', 'CO2'], ['C2H6', 'C2H6', 'C2H6'], ['N2', 'NH3', 'NH3'], ['Ne', 'NH3', 'NH3'], ['CH4', 'CH4', 'CH4'], ['CH4', 'He', 'He'], ['He', 'H2', 'H2']] },
  cold: { lo: 1, rows: [['Kr', 'Kr', 'Ar'], ['Ar', 'Cl2', 'Cl2'], ['C2H6', 'Ar', 'F2'], ['N2', 'N2', 'C2H6'], ['CO*', 'CO*', 'CO*'], ['N2', 'N2', 'N2'], ['CO2', 'CO2', 'CO2'], ['N2', 'N2', 'N2'], ['C2H6', 'C2H6', 'C2H6'], ['CH4', 'NH3', 'NH3'], ['Ne', 'CH4', 'CH4'], ['CH4', 'He', 'He'], ['He', 'H2', 'H2']] },
  f1: { lo: 1, rows: [['Kr', 'Kr', 'Kr'], ['Ar', 'Ar', 'Ar'], ['Ar', 'Ar', 'F2'], ['N2', 'N2', 'N2'], ['N2', 'N2', 'N2'], ['CO*', 'CO*', 'CO*'], ['N2', 'N2', 'N2'], ['CH4', 'CH4', 'CH4'], ['CH4', 'CH4', 'CH4'], ['CH4', 'Ne', 'Ne'], ['Ne', 'CH4', 'He'], ['CH4', 'He', 'H2'], ['He', 'H2', 'H2']] },
  f2: { lo: 1, rows: [['Kr', 'Kr', 'Kr'], ['Ar', 'Ar', 'Ar'], ['Ar', 'Ar', 'F2'], ['CH4', 'CH4', 'CH4'], ['CO*', 'CO*', 'CO*'], ['N2', 'N2', 'N2'], ['N2', 'N2', 'N2'], ['Ne', 'Ne', 'Ne'], ['He', 'He', 'He'], ['He', 'He', 'He'], ['H2', 'H2', 'H2'], ['H2', 'H2', 'H2'], ['H2', 'H2', 'H2']] },
};
function gasMix(p, size, colIdx, hasWater) {
  const T = p.temp;
  const band = T >= 453 ? 'b1' : T >= 353 ? 'b2' : T >= 303 ? 'hot' : T >= 273 ? 'temp' : T >= 223 ? 'cold' : T >= 123 ? 'f1' : 'f2';
  let dm = 0;
  if (band === 'b1') { if (T > 2000) dm -= 5; else if (T >= 700) dm -= 2; }
  if (band === 'f2') { if (T < 70) dm += 5; else if (T <= 100) dm += 3; }
  if (size >= 1 && size <= 7) dm -= band === 'f1' ? 2 : band === 'f2' ? 3 : 1;
  if (size >= 10) dm += 1;
  const t = GAS[band]; const hi = t.lo + t.rows.length - 1;
  const gases = []; let left = 100; let guard = 0;
  while (left > 5 && guard++ < 6) {
    const r = clamp(r2().t + dm, t.lo, hi);
    let g = t.rows[r - t.lo][colIdx];
    if (g === 'CO*') g = hasWater ? (band.startsWith('f') ? 'N2' : 'CO2') : 'CO';
    const frac = ((d6() + 4) * 10 + (d10() - 1 - 5)) / 100;
    const pct = guard === 1 ? frac * 100 : left * frac;
    const ex = gases.find(x => x.g === g);
    if (ex) ex.pct += pct; else gases.push({ g, pct });
    left -= pct;
  }
  gases.forEach(x => (x.pct = Math.round(x.pct)));
  gases.sort((a, b) => b.pct - a.pct);
  return { band, gases, traces: Math.max(0, 100 - gases.reduce((s, x) => s + x.pct, 0)) };
}

// Taints (p.82-86)
const TAINT_NAME = { L: 'low oxygen', R: 'radioactivity', B: 'biologic', G: 'gas mix', P: 'particulates', S: 'sulphur compounds', H: 'high oxygen', T: 'temperature' };
const TAINT_ROW = r => (r <= 2 ? 'L' : r === 3 ? 'R' : r === 4 ? 'B' : r === 5 ? 'G' : r === 6 ? 'P' : r === 7 ? 'G' : r === 8 ? 'S' : r === 9 ? 'B' : r === 10 ? 'P+' : r === 11 ? 'R' : 'H');
const SEVERITY = ['trivial', 'surmountable', 'minor', 'major', 'serious', 'hazardous', 'long-term lethal', 'inevitably lethal', 'rapidly lethal'];
const PERSIST = { 2: 'occasional and brief', 3: 'occasional and lingering', 4: 'irregular', 5: 'fluctuating', 6: 'varying', 7: 'varying', 8: 'varying', 9: 'constant' };
function rollTaints(p, atm, first, lines, insidious = false) {
  const list = first ? [first] : [];
  let again = true; let guard = 0;
  while (again && list.length < 3 && guard++ < 6) {
    again = false;
    if (first && list.length === 1 && guard === 1) { again = false; break; }
    const dm = atm === 4 ? -2 : atm === 9 ? 2 : 0; const r = r2().t + dm; let t = TAINT_ROW(r);
    if (t === 'P+') { t = 'P'; again = true; }
    if ((t === 'L' || t === 'H') && (list.length > 0 || atm < 4 || atm > 9)) t = 'G';
    list.push(t);
  }
  return list.map(t => taintDetail(p, t, atm, lines, insidious));
}
function taintDetail(p, t, atm, lines, insidious) {
  const o2 = t === 'L' || t === 'H';
  const sr = r2().t + (o2 ? 4 : 0) + (insidious ? 6 : 0); const sev = clamp(sr - 3, 1, 9);
  const pr = r2().t + (o2 ? (sev >= 8 ? 6 : 4) : 0) + (atm === 12 ? 6 : 0); const per = clamp(pr, 2, 9);
  if (t === 'L' && p.pressure) { p.ppo = +(0.1 - d6() / 100).toFixed(3); p.o2 = +(p.ppo / p.pressure).toFixed(3); }
  if (t === 'H' && p.pressure) { p.ppo = +(0.5 + d6() / 10).toFixed(3); p.o2 = +Math.min(1, p.ppo / p.pressure).toFixed(3); }
  const x = { t, sev, per, name: TAINT_NAME[t], code: `${t}.${sev}.${per}` };
  lines.push(`  Taint ${t} (${x.name}): severity 2D${o2 ? '+4' : ''}${insidious ? '+6' : ''} = ${sr} → ${sev} ${SEVERITY[sev - 1]}; persistence 2D = ${pr} → ${per} ${PERSIST[per]} (p.85-86)`);
  return x;
}

// Hydrographics DMs (p.100) for a temperature category
function hydDM(atm, cat, dev, sys, unusual) {
  const R = sys.rules || {};
  let dm = 0;
  if (atm <= 1 || atm >= 10) {
    if (R.outerHyd && atm <= 1 && dev > 3) dm += 0;
    else if (R.outerHyd && atm <= 1 && dev > 2) dm -= 2;
    else dm -= 4;
  }
  if (atm !== 13 && unusual !== 'Panthalassic') { if (cat === 'Hot') dm -= 2; if (cat === 'Boiling') dm -= 6; }
  return dm;
}
// Liquids (p.102): [name, boiling K, melting K, abundance]
const LIQUIDS = [['F2', 85, 53, 2], ['O2', 90, 54, 50], ['CH4', 113, 91, 70], ['C2H6', 184, 90, 70], ['Cl2', 239, 171, 1], ['NH3', 240, 195, 30], ['SO2', 263, 201, 20], ['HF', 293, 190, 2], ['HCN', 299, 260, 30], ['HCl', 321, 247, 1], ['H2O', 373, 273, 100], ['CH2O2', 374, 281, 15], ['CH3NO', 483, 275, 15], ['H2CO3', 607, 193, 20], ['H2SO4', 718, 388, 20]];
function chooseLiquid(T, exotic) {
  if (T > 1000) return 'magma';
  if (!exotic && T >= 273 && T <= 373) return 'H2O';
  const ok = LIQUIDS.filter(([, b, m]) => T >= m && T <= b);
  if (!ok.length) return T < 273 ? 'H2O ice' : 'none';
  if (!exotic && ok.some(l => l[0] === 'H2O')) return 'H2O';
  let x = Math.random() * ok.reduce((s, l) => s + l[3], 0);
  for (const l of ok) { x -= l[3]; if (x <= 0) return l[0]; }
  return ok[0][0];
}

// ---------- Step 7: physical detail for every body ----------
export function stepPhysical(sys, input = {}) {
  const log = [];
  const mb = mainworldBody(sys);
  if (!mb) return ['Choose a mainworld first.'];
  const R = sys.rules || {};
  const all = bodies(sys).filter(b => b.obj.code !== 'R');
  // dims for any body whose size changed since the sizes step
  for (const b of all) if (b.w.type !== 'Planetoid Belt' || b.isMoon) if (!b.obj.phys || b.obj.phys.sizeFor !== b.obj.code) bodyDims(sys, b, null);
  for (const w of sys.worlds) if (w.moons.some(m => !m.orbit)) moonOrbits(sys, w, null);
  // moons before their planets so planet-to-moon locks are known
  const order = [...all.filter(b => b.isMoon), ...all.filter(b => !b.isMoon)];
  const lifeLater = [];
  log.push('Every world and moon gets the full physical treatment. The mainworld\'s rolls come first; open any other body below to see its rolls.');
  const sections = new Map();
  for (const b of order) {
    const lines = [];
    if (!b.isMoon && b.w.type === 'Planetoid Belt') belt(sys, b.w, lines);
    else physBody(sys, b, isMain(sys, b) ? input : {}, lines, lifeLater);
    sections.set(b, lines);
  }
  // system-wide life roll for bodies outside the habitable zone (p.128)
  const others = lifeLater.filter(b => (b.obj.phys?.atm ?? 0) >= 0 && !b.obj.gg);
  if (others.length) {
    const r = r2().t;
    if (r === 12) { const pick = others[Math.floor(Math.random() * others.length)]; const l = sections.get(pick); l.push(`  System-wide life roll 2D=12: life arose here despite the conditions (p.128, interpretation: the natural 12 picks one body at random)`); life(sys, pick.obj.phys, pick, l, true); resHab(sys, pick, l); }
    log.push(`Life on worlds outside the habitable zone: one system-wide 2D roll = ${r} (${r === 12 ? 'life on one of them' : 'none'}, p.128).`);
  }
  const mainSec = [...sections.entries()].find(([b]) => isMain(sys, b));
  log.push(`§ ${mainSec[0].name} (mainworld)`, ...mainSec[1]);
  for (const [b, l] of sections) if (b !== mainSec[0]) log.push(`§ ${b.name}`, ...l);
  syncMain(sys);
  return log;
}

// Copy the mainworld's detail to sys.mw, keeping the field names the map uses
export function syncMain(sys) {
  const mb = mainworldBody(sys); if (!mb) return;
  const o = mb.m || mb.w; const p = o.phys || {};
  sys.mw = { ...p, name: mb.name, size: o.size >= 1 ? Math.round(o.size) : 0, sizeCode: mb.code, year: (mb.w.period ?? null) };
  // a gas giant chosen as mainworld: people live in orbital habitats, so the UWP shows Size 0, no atmosphere or water
  if (o.gg || o.code === 'GS') Object.assign(sys.mw, { size: 0, atm: 0, hyd: 0, habitat: true });
  sys.mw.size = Math.min(sys.mw.size, 15);
}
// Write an edited mainworld field back to its body
export function setMainField(sys, k, v) {
  const mb = mainworldBody(sys); if (!mb) return;
  const o = mb.m || mb.w; o.phys = o.phys || {}; o.phys[k] = v;
  syncMain(sys);
}

function physBody(sys, b, input, L, lifeLater) {
  const o = b.obj; const p = o.phys = o.phys || {}; const w = b.w;
  const fl = sys.flags || {}; const R = sys.rules || {};
  const hz = hzOf(sys, w.group); const dev = effDev(w.orbit, hz);
  const size = sizeNum(o); const gg = !!(o.gg || o.code === 'GS');
  const lum = lumAt(sys, w.group, w.orbit); const Ms = massAt(sys, w.group, w.orbit);
  p.year = w.period; p.hzDev = +dev.toFixed(2);
  const main = Object.keys(input).length > 0 || isMain(sys, b);
  if (gg) {
    p.atm = o.gg || o.code === 'GS' ? 16 + (size > 0 ? 1 : 0) : 0;
    p.atm = 17; p.pressure = null; p.hyd = 0;
    rotation(sys, b, p, L);
    const alb = 0.05 + r2().t * 0.05; p.albedo = +clamp(alb, 0.02, 0.98).toFixed(2); p.greenhouse = 0;
    temps(sys, b, p, lum, L);
    L.push(`  Gas giant: albedo 0.05 + 2D×0.05 = ${p.albedo}; cloud-top mean temperature ${fmtT(p.temp)} (p.110-111)`);
    p.mspr = null; delete p.fiType;
    return;
  }
  // magma oceans in very young systems (p.224-225)
  const myr = (sys.age || 0) * 1000;
  if ((fl.protostar || fl.primordial) && size >= 1) {
    const cool = (Math.floor(size) - 2) ** 2 + 2;
    p.magma = myr < cool;
    if (p.magma) L.push(`  Still molten: the surface stays magma until (Size−2)² + 2 = ${cool} Myr; this system is ${fmt(myr, 2)} Myr old (p.225)`);
  }
  // ---- Atmosphere code ----
  let atm, sub = null;
  const cand = main ? (sys.candidates || []).find(c => c.world === sys.main.world && (c.moon ?? null) === (sys.main.moon ?? null)) : null;
  if (input.atm != null) { atm = input.atm; L.push(`  Atmosphere ${ehex(atm)} kept from the existing UWP`); }
  else if (size < 2) { atm = 0; L.push(`  Size ${o.code}: too small to hold an atmosphere (Atmosphere 0)`); }
  else if (cand) { atm = cand.atm; L.push(`  Atmosphere ${ehex(atm)} from the candidate roll (2D−7+Size, p.79)`); }
  else if (Math.abs(dev) <= 1 && !fl.protostar && !fl.primordial) { const r = r2().t; atm = clamp(r - 7 + Math.floor(size), 0, 15); L.push(`  Atmosphere 2D−7+Size = ${r}−7+${Math.floor(size)} → ${ehex(atm)} (p.79)`); }
  else if (fl.protostar || fl.primordial) {
    const dm = fl.protostar ? 4 : 2; const r = r2().t; const raw = clamp(r - 7 + Math.floor(size) + dm, 0, 17);
    atm = raw <= 1 ? raw : fl.protostar ? (raw <= 5 ? 10 : raw <= 12 ? 12 : raw <= 15 ? 15 : 17) : (raw <= 7 ? 10 : raw <= 12 ? 12 : raw <= 15 ? 15 : 17);
    L.push(`  ${fl.protostar ? 'Protostar' : 'Primordial'} atmosphere: 2D−7+Size DM+${dm} = ${raw} → ${ehex(atm)} (p.224-225)`);
  } else { const a = nonHZAtm(size, dev, L); atm = a.atm; sub = a.sub; }
  // ---- Runaway greenhouse (p.97-98) ----
  const raw = rawTempRoll(w.orbit, hz);
  let cat = tempCat(raw + ATM_TEMP_DM(atm));
  p.runaway = false;
  if (R.runaway !== false && input.atm == null && atm >= 2 && atm <= 15 && Math.abs(dev) <= 1 && (cat === 'Hot' || cat === 'Boiling')) {
    const rr = r2().t; const tot = rr + Math.ceil(sys.age || 0) + (cat === 'Boiling' ? 4 : 0);
    if (tot >= 12) {
      p.runaway = true;
      if ((atm >= 2 && atm <= 9) || atm === 13 || atm === 14) {
        const x = d6() + (size <= 5 ? -2 : 0) + ([2, 4, 7, 9].includes(atm) ? 1 : 0);
        const na = x <= 1 ? 10 : x <= 4 ? 11 : 12;
        L.push(`  Runaway greenhouse: 2D=${rr} + age ${Math.ceil(sys.age)}${cat === 'Boiling' ? ' + 4 (boiling)' : ''} = ${tot} (12+). 1D${size <= 5 ? '−2' : ''}${[2, 4, 7, 9].includes(atm) ? '+1' : ''} = ${x} → Atmosphere ${ehex(na)} (p.97-98)`);
        atm = na; sub = null;
      } else L.push(`  Runaway greenhouse: 2D=${rr} + age = ${tot} (12+): the world becomes boiling (p.98)`);
      cat = 'Boiling';
    } else L.push(`  Runaway greenhouse check (hot world in the habitable zone): 2D=${rr} + age ${Math.ceil(sys.age)}${cat === 'Boiling' ? ' + 4' : ''} = ${tot}, no runaway (12+ needed, p.97)`);
  }
  p.atm = atm; p.atmName = ATM_NAMES[atm];
  p.taints = []; p.gases = null; p.subtype = null; p.hazard = null; p.unusual = null; p.safeAlt = null;
  // ---- Pressure, oxygen and subtypes ----
  if (ATM_P[atm]) {
    const [a, s] = ATM_P[atm]; p.pressure = +(a + s * lin()).toFixed(3);
    L.push(`  Pressure = ${a} + ${s} × (linear roll) = ${p.pressure} bar (p.80)`);
  }
  let firstTaint = null;
  if ((atm >= 2 && atm <= 9) || atm === 13 || atm === 14) {
    const r1 = d6(), r2_ = r2().t; let dm = sys.age > 4 ? 1 : 0;
    if (R.youngO2) dm += sys.age < 2 ? -4 : sys.age < 3 ? -2 : sys.age < 3.5 ? -1 : 0;
    let o2 = (r1 + dm) / 20 + (r2_ - 7) / 100; if (o2 <= 0) o2 = d6() * 0.01;
    p.o2 = +o2.toFixed(3); p.ppo = +(p.o2 * p.pressure).toFixed(3);
    L.push(`  Oxygen = (1D${dm ? sgn(dm) : ''})/20 + (2D−7)/100 = (${r1}${dm ? sgn(dm) : ''})/20 + (${r2_}−7)/100 = ${fmt(p.o2 * 100, 1)}%; partial pressure ${p.ppo} bar (p.81)`);
    if ([5, 6, 8].includes(atm) && (p.ppo < 0.1 || p.ppo > 0.5) && input.atm == null) {
      firstTaint = p.ppo < 0.1 ? 'L' : 'H'; const na = { 5: 4, 6: 7, 8: 9 }[atm];
      L.push(`  Oxygen partial pressure outside 0.1-0.5 bar: Atmosphere ${ehex(atm)} becomes ${ehex(na)} with a ${firstTaint === 'L' ? 'low' : 'high'} oxygen taint (p.81)`);
      atm = p.atm = na; p.atmName = ATM_NAMES[na];
    }
  } else { p.o2 = null; p.ppo = null; }
  // exotic / corrosive / insidious (p.87-91)
  if (atm >= 10 && atm <= 12) {
    if (sub == null) {
      let dm = 0;
      if (size >= 2 && size <= 4) dm -= atm === 10 ? 2 : 3;
      if (atm !== 10 && size >= 8) dm += 2;
      if (dev < -1) dm += atm === 10 ? -2 : 4;
      if (dev > 2) dm += atm === 10 ? 2 : -2;
      if (atm === 12) dm += 2;
      if (p.runaway) dm += 4;
      const r = r2().t + dm;
      sub = atm === 10 ? (r <= 2 ? 2 : r <= 9 ? r : r === 10 ? 10 : r === 11 ? 11 : r === 12 ? 12 : r === 13 ? 10 : 11)
        : (r <= 1 ? 1 : r <= 9 ? r : r === 10 ? 10 : r === 11 ? 11 : r === 12 ? 12 : r === 13 ? 13 : 14);
      L.push(`  ${ATM_NAMES[atm]} subtype 2D${dm ? sgn(dm) : ''} = ${r} → ${ehex(sub)} ${SUBTYPE_NAME[sub]} (p.88-89)`);
    }
    p.subtype = sub;
    const pr = subPressure(sub, atm);
    if (pr) p.pressure = +(pr[0] + pr[1] * lin()).toFixed(3);
    else p.pressure = +(atm === 12 ? logRange(10, 10000) : logRange(10, 1000)).toFixed(1);
    L.push(`  Pressure ${p.pressure} bar ${pr ? '(range of the equivalent density)' : `(extremely dense: 10+ bar, rolled on a log scale up to ${atm === 12 ? '10,000' : '1,000'} bar — interpretation)`}`);
    if (sub === 1 || sub >= 13) L.push(`  ${sub === 1 ? 'Only possible at 50 K or colder' : 'Surface at 500 K or more'} (p.89)`);
  }
  if (atm === 16 || atm === 17) { p.pressure = +(atm === 16 ? logRange(100, 1000) : logRange(1000, 10000)).toFixed(0); L.push(`  ${atm === 16 ? 'Gas, helium: 100+' : 'Gas, hydrogen: 1,000+'} bar; rolled ${p.pressure} bar on a log scale (interpretation, p.96)`); }
  if (atm === 15) unusualF(sys, p, o, L);
  // ---- Hydrographics (p.99-103) ----
  if (input.hyd != null) { p.hyd = input.hyd; L.push(`  Hydrographics ${ehex(p.hyd)} kept from the existing UWP`); }
  else if (cand && !p.runaway) { p.hyd = cand.hyd; L.push(`  Hydrographics ${ehex(p.hyd)} from the candidate roll`); }
  else if (size < 2 && !(R.outerHyd && dev > 3 && size > 0)) { p.hyd = 0; }
  else {
    const dm = hydDM(atm, cat, dev, sys, p.unusual); const r = r2().t;
    p.hyd = clamp(r - 7 + atm + dm, 0, 10);
    L.push(`  Hydrographics 2D−7+Atmosphere = ${r}−7+${atm}${dm ? sgn(dm) : ''} (${cat.toLowerCase()}) → ${ehex(p.hyd)} (p.100)`);
  }
  if (p.unusual === 'Panthalassic') p.hyd = 10;
  if (p.unusual === 'Steam' && p.hyd < 5) p.hyd = 5;
  if (p.magma) p.hyd = 0;
  const pctR = d10() - 1;
  p.hydPct = p.hyd === 0 ? Math.max(0, -4 + pctR) : p.hyd === 10 ? (size > 9 ? 100 : Math.min(100, 96 + pctR)) : p.hyd * 10 - 4 + pctR;
  p.surfaceDist = p.hyd ? r2().t - 2 : null;
  // ---- Rotation, tilt, tidal lock ----
  rotation(sys, b, p, L);
  // ---- Albedo, greenhouse, temperature ----
  albedoGH(sys, p, dev, L);
  temps(sys, b, p, lum, L);
  if (p.runaway && p.temp < 354) { const k = (354 / p.temp) ** 4; p.greenhouse = +((1 + p.greenhouse) * k - 1).toFixed(2); temps(sys, b, p, lum, null); L.push(`  Runaway greenhouse: greenhouse raised to ${p.greenhouse} so the world is boiling (mean ${fmtT(p.temp)}) — interpretation`); }
  if (p.subtype >= 13 && p.temp < 500) { const k = (500 / p.temp) ** 4; p.greenhouse = +((1 + p.greenhouse) * k - 1).toFixed(2); temps(sys, b, p, lum, null); L.push(`  Subtype ${ehex(p.subtype)} needs 500 K: greenhouse raised to ${p.greenhouse} (interpretation)`); }
  if (p.magma && p.temp < 1500) { const k = 1500 / p.temp; ['temp', 'high', 'low'].forEach(x => (p[x] = Math.round(p[x] * k))); L.push(`  Magma surface: temperatures raised to at least 1,500 K (p.225; interpretation)`); }
  // ---- Seismology (p.125-127) ----
  seismic(sys, b, p, L);
  // ---- Liquid, gas mix and taints ----
  const exoticAtm = atm >= 10 && atm <= 12 || atm >= 15;
  if (p.hyd > 0) { p.liquid = chooseLiquid(p.temp, exoticAtm); if (p.liquid === 'none') { L.push(`  Nothing can stay liquid at ${fmtT(p.temp)}: the hydrographic code describes dry basins or deposits`); } }
  else p.liquid = null;
  p.hydProfile = `${ehex(p.hyd)}${p.surfaceDist != null ? '-' + ehex(p.surfaceDist) : ''}:${p.hydPct}%${p.liquid ? ':' + p.liquid : ''}`;
  if (p.hyd || p.hydPct) L.push(`  Surface liquid ${p.hydPct}%${p.surfaceDist != null ? `, distribution 2D−2 = ${p.surfaceDist}` : ''}${p.liquid ? `, ${p.liquid === 'H2O' ? 'water' : p.liquid === 'H2O ice' ? 'water ice' : p.liquid}${p.liquid !== 'H2O' && p.liquid !== 'H2O ice' && p.liquid !== 'none' ? ' (chosen by temperature and abundance from the liquids table, p.102)' : ''}` : ''}. Profile ${p.hydProfile}`);
  if (exoticAtm || atm === 13 || atm === 14 || (atm >= 2 && atm <= 9 && atm !== 6 && atm !== 5 && atm !== 8 && false)) {
    if (atm >= 10 && atm <= 12 || atm === 15) {
      const g = gasMix(p, size, atm === 10 || atm === 15 ? 0 : atm === 11 ? 1 : 2, p.liquid === 'H2O' || p.liquid === 'H2O ice');
      p.gases = g.gases; p.traces = g.traces;
      L.push(`  Gas mix (${g.band} table, p.92-93): ${g.gases.map(x => `${x.g} ${x.pct}%`).join(', ')}${g.traces ? `, traces ${g.traces}%` : ''}`);
    }
  }
  if (atm === 16) p.gases = [{ g: 'He', pct: 60 + d6() * 5 }, { g: 'H2', pct: 0 }].map((x, i, a) => (i ? { g: 'H2', pct: 100 - a[0].pct } : x));
  if (atm === 17) p.gases = [{ g: 'H2', pct: 70 + d6() * 4 }].map(x => [x, { g: 'He', pct: 100 - x.pct }]).flat();
  // taints for tainted codes, irritant exotic subtypes, D/E on 4+
  if ([2, 4, 7, 9].includes(atm)) p.taints = rollTaints(p, atm, firstTaint, L);
  else if (atm === 10 && IRRITANT.includes(p.subtype)) { L.push('  Irritant exotic atmosphere: roll its taint (p.88)'); p.taints = rollTaints(p, atm, null, L); }
  else if (atm === 13 || atm === 14) { const x = d6(); if (x >= 4) { L.push(`  Very dense or low atmosphere: 1D=${x}, tainted (4+, p.83-84)`); p.taints = rollTaints(p, atm, null, L); } }
  if (atm === 11 && p.subtype === 14) p.taints = rollTaints(p, atm, null, L);
  p.taints.forEach(t => { if (t.t === 'S' && p.temp < 273) { t.t = 'P'; t.name = TAINT_NAME.P; t.code = `P.${t.sev}.${t.per}`; L.push('  Sulphur taint becomes particulates below 273 K (p.85)'); } });
  if (atm === 12) {
    const hz2 = [];
    const roll = () => { const r = r2().t + (p.subtype >= 12 ? 2 : 0); return r <= 4 ? 'B' : r === 5 ? 'R' : r <= 7 ? 'G' : r === 8 ? 'T' : r === 9 ? 'G' : r === 10 ? 'T' : r === 11 ? 'R' : 'T'; };
    if (p.subtype >= 13) { hz2.push('T'); let x = roll(); hz2.push(x); } else hz2.push(roll());
    p.hazard = [...new Set(hz2)];
    p.taints = p.hazard.map(h => taintDetail(p, h, atm, L, true));
    L.push(`  Insidious hazard (p.90): ${p.hazard.map(h => TAINT_NAME[h]).join(' and ')}`);
  }
  // safe altitude or depth for D and E (p.83-84)
  if (atm === 13 && p.scaleHeight == null) p.scaleHeight = +(8.5 / Math.max(0.05, p.gravity || 1)).toFixed(1);
  if (p.gravity) p.scaleHeight = +(8.5 / p.gravity).toFixed(1);
  if (atm === 13 && p.pressure) {
    const n2 = p.pressure * (1 - (p.o2 || 0)), ox = p.pressure * (p.o2 || 0);
    const alt = Math.max(0, p.scaleHeight * Math.log(n2 / 2.0), p.scaleHeight * Math.log(ox / 0.5));
    p.safeAlt = +alt.toFixed(1);
    L.push(`  Very dense: breathable above ${p.safeAlt} km, where nitrogen falls below 2 bar and oxygen below 0.5 bar (altitude = scale height × ln(pressure / safe pressure), p.83)`);
  }
  if (atm === 14 && p.ppo != null) {
    const dep = p.ppo < 0.1 ? p.scaleHeight * Math.log(0.1 / p.ppo) : 0; p.safeAlt = -(+dep.toFixed(1));
    L.push(`  Low: breathable only ${fmt(dep, 1)} km or more below the mean surface, in deep basins (depth = scale height × ln(0.1 / ppo), p.84)`);
  }
  if (p.scaleHeight) L.push(`  Scale height = 8.5 km / gravity = ${p.scaleHeight} km (p.81)`);
  p.atmProfile = atmProfile(p);
  L.push(`  Atmosphere ${ehex(atm)} ${p.atmName}${p.pressure != null ? `, ${p.pressure} bar` : ''}. Profile ${p.atmProfile}`);
  // ---- Life (p.127-131) ----
  const inHZ = (R.hzModel && R.hzModel !== 'wbh') ? inZone(sys, w, hz) : Math.abs(dev) <= 1;
  if (main || inHZ) life(sys, p, b, L, false);
  else { Object.assign(p, { biomass: 0, biocomplexity: 0, biodiversity: 0, compatibility: 0, sophonts: 'None', lifeProfile: '0000' }); lifeLater.push(b); }
  resHab(sys, b, L);
  p.mspr = mspr(o, p);
  if (R.fiType) {
    p.fiType = fiWorldType(o, p, w);
    L.push(`  MSPR ${p.mspr} (FI p.91); First In world type ${p.fiType} (house rule mapping)`);
    if (p.fiType === 'Garden' && p.habitability <= 5) L.push('  World type and habitability disagree: check the rolls');
  } else delete p.fiType;
}

// Maximum sustainable population rating (GURPS First In p.91, adapted; spec 09)
const MSPR_OPEN_F = ['Ellipsoid', 'Layered', 'Panthalassic', 'Variable pressure', 'Variable composition'];
export function mspr(o, p) {
  if (!p || o.gg || o.code === 'GS') return null;
  const A = p.atm ?? 0;
  if (A >= 16 || (A <= 3) || (A >= 10 && A <= 12)) return 0;
  const openF = A === 15 && MSPR_OPEN_F.includes(p.unusual);
  if (A === 15 && !openF) return 0;
  const size = sizeNum(o); const H = p.hyd ?? 0; const T = p.temp;
  let v = 9;
  if (size < 2) v -= 2; else if (size <= 4) v -= 1;
  if (H === 0) v -= 2; else if (H <= 3 || H >= 10) v -= 1;
  if (!openF) {
    if ([4, 5, 14].includes(A)) v -= 1;
    if (A === 13) v -= 1;
    if ([4, 7, 9].includes(A)) v -= 1;
  }
  if (T != null) { if (T >= 353 || T < 123) v -= 2; else if (T >= 304 || T <= 222) v -= 1; }
  if (openF) v -= 2;
  return clamp(v, 0, 9);
}
// First In world type label (FI p.67-69), worked backwards from WBH codes (house rule mapping; spec 09)
export function fiWorldType(o, p, w) {
  if (o.gg || o.code === 'GS') return null;
  if ((w && w.type === 'Planetoid Belt' && o === w) || sizeNum(o) <= 0) return 'Planetoid';
  const A = p.atm ?? 0, H = p.hyd ?? 0, T = p.temp ?? 288;
  if (A <= 1) return p.liquid === 'H2O ice' || T < 200 ? 'Icy' : 'Rockball';
  if (((A === 11 || A === 12) && T >= 500) || p.runaway) return 'Greenhouse';
  if (A === 10 || A >= 15) {
    const g = p.gases || []; const top = g[0]?.g;
    if (top === 'H2' || top === 'He') return 'Hostile (SG)';
    if (g.some(x => (x.g === 'NH3' || x.g === 'CH4') && x.pct >= 10)) return 'Hostile (A)';
    if (top === 'N2') return 'Hostile (N)';
    return 'Hostile';
  }
  if (H <= 2) return 'Desert';
  if ((p.biomass || 0) >= 1 && A >= 4 && A <= 9) return 'Garden';
  if (H >= 9) return 'Ocean';
  return 'Barren';
}

function unusualF(sys, p, o, L) {
  const pick = () => { const a = d6() <= 3 ? 1 : 2, b = d6(); return a * 10 + b; };
  const T = { 11: 'Dense, extreme', 12: 'Dense, very extreme', 13: 'Dense, crushing', 14: 'Ellipsoid', 15: 'High radiation', 16: 'Layered', 21: 'Panthalassic', 22: 'Steam', 23: 'Variable pressure', 24: 'Variable composition', 25: 'Combination', 26: 'Other' };
  let r = pick(); let g = 0;
  while (g++ < 8 && ((r === 16 && (p.gravity || 0) <= 1.2))) r = pick();
  p.unusual = T[r].split(',')[0] === 'Dense' ? T[r] : T[r];
  if (r === 11) p.pressure = +logRange(10, 100).toFixed(1);
  else if (r === 12) p.pressure = +logRange(100, 1000).toFixed(0);
  else if (r === 13) p.pressure = +logRange(1000, 10000).toFixed(0);
  else {
    const e = clamp(r2().t, 2, 11); const pr = subPressure(e, 10); p.pressure = +(pr[0] + pr[1] * lin()).toFixed(3); p.subtype = e;
    if (r === 21) p.pressure = Math.max(1.0, p.pressure);
    if (r === 22) p.pressure = Math.max(2.5, p.pressure);
  }
  if (r === 21) p.unusual = 'Panthalassic';
  if (r === 22) p.unusual = 'Steam';
  L.push(`  Unusual atmosphere D26 = ${r} → ${T[r]}, ${p.pressure} bar (p.96-97)${r === 21 ? '; a world-ocean: Hydrographics A' : r === 22 ? '; needs Hydrographics 5+' : ''}${r >= 14 && r !== 21 && r !== 22 ? ' (pressure from a random exotic density — interpretation)' : ''}`);
}
function atmProfile(p) {
  const a = ehex(p.atm);
  const bar = p.pressure != null ? fmt(p.pressure, p.pressure < 10 ? 2 : 0) : '?';
  const gas = p.gases ? ':' + p.gases.map(x => `${x.g}-${String(x.pct).padStart(2, '0')}`).join('.') : p.o2 != null ? `:O2-${String(Math.round(p.o2 * 100)).padStart(2, '0')}` : '';
  const t = p.taints?.length ? '.' + p.taints.map(x => x.code).join('.') : '';
  if (p.atm >= 10 && p.atm <= 12) return `${a}-${ehex(p.subtype ?? 0)}${t}:${bar}${gas}`;
  return `${a}${t ? '-' + t.slice(1) : ''}:${bar}${gas}`;
}

// rotation, tilt and tidal lock (p.103-108)
function rotation(sys, b, p, L) {
  const o = b.obj; const w = b.w; const size = sizeNum(o); const gg = !!(o.gg || o.code === 'GS');
  const mult = gg || size < 1 ? 2 : 4;
  const base = () => (r2().t - 2) * mult + 2 + d6() + Math.floor((sys.age || 0) / 2);
  let h = base(); const first = h;
  while (h >= 40 && d6() >= 5) h += base();
  h += (Math.floor(Math.random() * 60) + Math.floor(Math.random() * 60) / 60) / 60;
  p.day = +h.toFixed(2);
  // tilt
  const tr = r2().t; let tilt;
  if (tr <= 4) tilt = (d6() - 1) / 50; else if (tr === 5) tilt = d6() / 5; else if (tr === 6) tilt = d6(); else if (tr === 7) tilt = 6 + d6(); else if (tr <= 9) tilt = 5 + d6() * 5;
  else { const e = d6(); tilt = e <= 2 ? 10 + d6() * 10 : e === 3 ? 30 + d6() * 10 : e === 4 ? 90 + d6() * d6() : e === 5 ? 180 - d6() * d6() : 120 + d6() * 10; }
  p.tilt = +Math.min(180, tilt).toFixed(1);
  L?.push(`  Rotation (2D−2)×${mult} + 2 + 1D + ${Math.floor((sys.age || 0) / 2)} (age) = ${first} h${h >= first + 1 ? ', extended' : ''} → ${p.day} h; axial tilt 2D=${tr} → ${p.tilt}° (p.104-105)`);
  tidal(sys, b, p, L);
  const yearH = (w.period || 1) * 8766;
  if (p.locked === 'star') { p.day = +yearH.toFixed(1); p.solarDay = null; }
  else {
    const sid = p.tilt > 90 ? -Math.abs(p.day) : p.day;
    const n = yearH / sid - 1;
    p.solarDay = Math.abs(n) < 1e-6 ? null : +(yearH / n).toFixed(2);
  }
  L?.push(`  Year ${fmt(w.period, 3)} years${b.isMoon ? ' (the parent planet\'s)' : ''}; sidereal day ${p.day} h${p.tilt > 90 ? ' (retrograde)' : ''}; solar day ${p.solarDay == null ? '∞ (the sun never moves)' : Math.abs(p.solarDay) + ' h'} (p.105)`);
}
function tidal(sys, b, p, L) {
  const o = b.obj; const w = b.w; const R = sys.rules || {};
  const gg = !!(o.gg || o.code === 'GS');
  const size = gg ? 15 : sizeNum(o);
  const ecc = b.isMoon ? o.orbit?.ecc || 0 : w.ecc || 0;
  let common = Math.ceil(size / 3); const cw = [`Size ${sgn(Math.ceil(size / 3))}${gg ? ' (gas giant treated as Size F — interpretation)' : ''}`];
  const add = (v, why) => { if (v) { common += v; cw.push(`${why} ${sgn(v)}`); } };
  if (ecc > 0.1) add(-Math.floor(ecc * 10), 'eccentricity');
  const t = p.tilt; if (t > 30) add(-2, 'tilt'); if (t >= 60 && t <= 120) add(-4, 'tilt 60-120°'); if (t >= 80 && t <= 100) add(-4, 'tilt 80-100°');
  if ((p.pressure || 0) > 2.5) add(-2, 'dense atmosphere');
  const age = sys.age || 0; add(age < 1 ? -2 : age > 10 ? 4 : age >= 5 ? 2 : 0, 'age');
  const cases = [];
  if (!b.isMoon) {
    let d = -4; const o_ = w.orbit;
    d += o_ < 1 ? 4 + Math.floor(10 * (1 - o_)) : o_ <= 2 ? 4 : o_ <= 3 ? 1 : -2 * Math.floor(o_);
    const M = massAt(sys, w.group, w.orbit); d += M < 0.5 ? -2 : M < 1 ? -1 : M > 5 ? 2 : M >= 2 ? 1 : 0;
    const n = starsOrbited(sys, w.group, w.orbit); if (n > 1) d -= n;
    d -= w.moons.filter(m => m.size >= 1 && m.size < 16).reduce((s, m) => s + m.size, 0);
    cases.push({ to: 'star', dm: d + common, period: (w.period || 1) * 8766 });
    if (!gg) {
      const locked = w.moons.filter(m => m.phys?.locked === 'planet' && m.orbit);
      locked.forEach((m, i) => {
        const pd = m.orbit.pd; let dd = -10 + Math.floor(m.size);
        dd += pd < 5 ? 5 + Math.ceil((5 - pd) * 5) : pd <= 10 ? 4 : pd <= 20 ? 2 : pd <= 40 ? 1 : pd > 60 ? -6 : 0;
        dd -= 2 * (w.moons.length - 1);
        cases.push({ to: 'moon', dm: dd + common, period: m.orbit.period, moon: i });
      });
    }
  } else if (o.orbit) {
    let d = 6; const pd = o.orbit.pd;
    if (pd > 20) d -= Math.floor(pd / 20);
    if (o.orbit.retro) d -= 2;
    const pm = w.gg ? w.massE : w.phys?.mass || 0;
    d += pm > 1000 ? 8 : pm > 100 ? 6 : pm > 10 ? 4 : pm >= 1 ? 2 : 0;
    cases.push({ to: 'planet', dm: d + common, period: o.orbit.period });
  }
  if (!cases.length) return;
  cases.sort((a, b2) => b2.dm - a.dm || (a.to === 'planet' ? -1 : 1));
  const c = cases[0];
  const lbl = { star: 'its star', planet: 'its planet', moon: 'its moon' }[c.to];
  if (c.dm <= -10) { L?.push(`  Tidal effects from ${lbl}: DM ${c.dm} (−10 or less, no roll; p.106)`); return; }
  let r; let roll = null;
  if (c.dm >= 10) r = 12; else { roll = r2().t; r = roll + c.dm; }
  let res;
  if (r <= 2) res = 'no effect';
  else if (r <= 6) { const k = { 3: 1.5, 4: 2, 5: 3, 6: 5 }[r]; p.day = +(p.day * k).toFixed(2); res = `day ×${k}`; }
  else if (r === 7) { p.day = d6() * 5 * 24; res = `prograde, slowed to ${p.day} h`; }
  else if (r === 8) { p.day = d6() * 20 * 24; res = `prograde, slowed to ${p.day} h`; }
  else if (r <= 10) { p.day = d6() * (r === 9 ? 10 : 50) * 24; if (p.tilt < 90) p.tilt = +(180 - p.tilt).toFixed(1); res = `retrograde, ${p.day} h (tilt now ${p.tilt}°)`; }
  else if (r === 11) { p.day = +(c.period * 2 / 3).toFixed(2); p.locked = c.to + ' 3:2'; res = '3:2 resonance lock'; }
  else { p.day = +c.period.toFixed(2); p.locked = c.to; res = '1:1 lock'; }
  if (b.isMoon && r < 12 && r >= 7 && p.day > c.period) { p.day = +c.period.toFixed(2); p.locked = c.to; res += ', but longer than its orbit: stays 1:1 locked'; }
  if (p.locked && p.tilt > 3) { p.tilt = +((r2().t - 2) / 10).toFixed(1); res += `; tilt reset to ${p.tilt}°`; }
  if (p.locked === c.to && ecc > 0.1) {
    const ne = eccentricity(-2, null);
    if (ne < ecc) { if (b.isMoon) o.orbit.ecc = ne; else w.ecc = ne; res += `; eccentricity lowered to ${fmt(ne, 3)}`; }
  }
  if (p.locked === 'moon') p.lockedTo = moonName(w, c.moon);
  L?.push(`  Tidal lock check against ${lbl} (strongest case): DM ${sgn(c.dm)} (${cw.join(', ')}; plus the ${c.to} factors) ${roll != null ? `2D=${roll} → ${r}` : '(+10 or more: automatic)'} → ${res} (p.106-108)`);
}

function albedoGH(sys, p, dev, L) {
  const A = p.atm; const rocky = (p.density || 1) > 0.5;
  let alb = rocky ? 0.04 + (r2().t - 2) * 0.02 : dev <= 2 ? 0.2 + (r2().t - 3) * 0.05 : 0.25 + (r2().t - 2) * 0.07;
  if (!rocky && dev > 2 && alb <= 0.4) alb -= (d6() - 1) * 0.05;
  if ((A >= 1 && A <= 3) || A === 14) alb += (r2().t - 3) * 0.01; else if (A >= 4 && A <= 9) alb += r2().t * 0.01; else if ((A >= 10 && A <= 12) || A >= 15) alb += (r2().t - 2) * 0.05; else if (A === 13) alb += r2().t * 0.03;
  if (p.hyd >= 2 && p.hyd <= 5) alb += (r2().t - 2) * 0.02; else if (p.hyd >= 6) alb += (r2().t - 4) * 0.03;
  p.albedo = +clamp(alb, 0.02, 0.98).toFixed(2);
  let gh = 0;
  if (p.pressure) {
    gh = 0.5 * Math.sqrt(p.pressure);
    if ((A >= 1 && A <= 9) || A === 13 || A === 14) gh += sum(nd(3)) * 0.01;
    else if (A === 10 || A === 15) gh *= Math.max(0.5, d6() - 1);
    else if (A >= 11) { const x = d6(); gh *= x <= 5 ? x : sum(nd(3)); }
  }
  p.greenhouse = +gh.toFixed(2);
  L?.push(`  Albedo ${p.albedo} (${rocky ? 'rocky' : 'icy'} surface, atmosphere and liquid modifiers, p.110); greenhouse factor 0.5 × √pressure${A >= 10 ? ' with the exotic multiplier' : ' + 3D×0.01'} = ${p.greenhouse} (p.111)`);
}
function temps(sys, b, p, L0, L) {
  const w = b.w; const au = w.au; const e = w.ecc || 0;
  const T = lum => 279 * (lum * (1 - p.albedo) * (1 + p.greenhouse)) ** 0.25;
  p.temp = Math.max(3, Math.round(T(L0) / Math.sqrt(au)));
  // seasonal and day/night swing (p.112-115)
  const tl = p.tilt > 90 ? 180 - p.tilt : p.tilt;
  let tf = Math.sin(tl * Math.PI / 180); const yr = w.period || 1;
  if (yr < 0.1) tf /= 2; if (yr > 2) tf = Math.min(1, tf + Math.min(0.25, 0.01 * yr));
  const rf = p.locked === 'star' || p.solarDay == null || Math.abs(p.solarDay) > 2500 ? 1 : Math.min(1, Math.sqrt(Math.abs(p.solarDay)) / 50);
  let gf = (10 - (p.hyd || 0)) / 20; if (p.hyd >= 2 && p.hyd <= 8 && p.surfaceDist != null) { if (p.surfaceDist >= 9) gf += 0.1; else if (p.surfaceDist <= 1) gf -= 0.1; }
  const v = clamp(tf + rf + gf, 0, 1); const af = 1 + (p.pressure || 0); const mod = v / af;
  p.high = Math.max(3, Math.round(T(L0 * (1 + mod)) / Math.sqrt(au * (1 - e))));
  p.low = Math.max(3, Math.round(T(L0 * (1 - mod)) / Math.sqrt(au * (1 + e))));
  L?.push(`  Mean temperature = 279 × (L × (1−albedo) × (1+greenhouse) / AU²)^¼ with L ${fmt(L0, 4)} at ${fmt(au, 3)} AU = ${fmtT(p.temp)} (p.111)`);
  L?.push(`  Variance: tilt ${fmt(tf, 2)} + rotation ${fmt(rf, 2)} + geography ${fmt(gf, 2)} = ${fmt(v, 2)}, ÷ atmosphere (1 + ${fmt(p.pressure || 0, 2)} bar) → luminosity ±${fmt(mod * 100, 1)}%. High ${fmtT(p.high)} at ${fmt(au * (1 - e), 3)} AU, low ${fmtT(p.low)} at ${fmt(au * (1 + e), 3)} AU (p.112-115)`);
}
function seismic(sys, b, p, L) {
  const o = b.obj; const w = b.w; const size = sizeNum(o);
  if (size < 1) { p.stress = 0; return; }
  let dm = 0; const why = [];
  if (b.isMoon) { dm += 1; why.push('moon +1'); }
  if (!b.isMoon) { const ms = Math.min(12, w.moons.filter(m => m.size >= 1 && m.size < 16).reduce((s, m) => s + Math.floor(m.size), 0)); if (ms) { dm += ms; why.push(`moons +${ms}`); } }
  if (p.density > 1) { dm += 2; why.push('density +2'); } else if (p.density < 0.5) { dm -= 1; why.push('density −1'); }
  const base = Math.floor(size - (sys.age || 0) + dm); const residual = base >= 1 ? base ** 2 : 0;
  // tides (p.107-108)
  const Ms = massAt(sys, w.group, w.orbit); const tides = [];
  tides.push(['star', Ms * size / (32 * w.au ** 3)]);
  if (b.isMoon && o.orbit) { const pm = w.gg ? w.massE : w.phys?.mass || 0; const mk = o.orbit.km / 1e6; tides.push(['planet', pm * size / (3.2 * mk ** 3)]); }
  if (!b.isMoon) for (const m of w.moons) if (m.orbit && m.phys?.mass) tides.push([moonName(w, w.moons.indexOf(m)), m.phys.mass * size / (3.2 * (m.orbit.km / 1e6) ** 3)]);
  const tsum = tides.reduce((s, [, v]) => s + v, 0); const tstress = Math.floor(tsum / 10);
  let heat = 0;
  if (b.isMoon && o.orbit && p.mass) { const pm = w.gg ? w.massE : w.phys?.mass || 0; const mk = o.orbit.km / 1e6; heat = pm ** 2 * size ** 5 * (o.orbit.ecc || 0) ** 2 / (3000 * mk ** 5 * (o.orbit.period / 24) * p.mass);
    if (heat > 1000) { const e0 = o.orbit.ecc; o.orbit.ecc = +(e0 * Math.sqrt(1000 / heat)).toFixed(5); L.push(`  Tidal heating would be ${Math.round(heat).toLocaleString()} with eccentricity ${fmt(e0, 3)}: an orbit flexed this hard circularises, so eccentricity falls to ${o.orbit.ecc} and heating to 1,000 (ten times Io; interpretation of p.126)`); heat = 1000; }
    if (heat < 1) heat = 0; }
  p.stress = Math.round(residual + tstress + heat);
  p.tides = +tsum.toFixed(2);
  if (p.stress > 0) {
    const old = p.temp; const add = Math.min(p.stress, 1500);
    ['temp', 'high', 'low'].forEach(x => (p[x] = Math.round((p[x] ** 4 + add ** 4) ** 0.25)));
    if (add >= 1500) p.molten = true;
    if (p.temp !== old) L.push(`  Internal heat raises the mean temperature to ${fmtT(p.temp)} (T = (T⁴ + stress⁴)^¼, p.126)${p.stress > 1500 ? `; stress ${p.stress.toLocaleString()} is counted as 1,500 K, a molten surface (interpretation: the book's examples stop far below this)` : ''}`);
  }
  p.plates = null;
  if (p.stress > 0 && p.hyd >= 1 && (p.liquid === 'H2O')) { const r = r2().t; const v = Math.floor(size) + p.hyd - r + (p.stress > 100 ? 2 : p.stress >= 10 ? 1 : 0); p.plates = v <= 1 ? 0 : v; }
  L.push(`  Seismic stress: residual (Size − age${dm ? ' ' + sgn(dm) : ''})² = ${residual}${why.length ? ' (' + why.join(', ') + ')' : ''}; tidal ${tstress} (tides ${fmt(tsum, 2)} m from ${tides.map(([n, v]) => `${n} ${fmt(v, 2)}`).join(', ')}); tidal heating ${fmt(heat, 1)} → total ${p.stress}${p.plates != null ? `; ${p.plates ? p.plates + ' major tectonic plates' : 'no plate tectonics'}` : ''} (p.125-127)`);
}

function life(sys, p, b, L, forced) {
  const A = p.atm;
  if ((sys.age || 0) <= 0.1 || p.magma || p.molten) { Object.assign(p, { biomass: 0, biocomplexity: 0, biodiversity: 0, compatibility: 0, sophonts: 'None', lifeProfile: '0000' }); L.push(`  No native life: ${p.magma || p.molten ? 'molten surface' : 'system younger than 0.1 Gyr'} (p.127, 225)`); return; }
  const tDM = (p.high > 353 ? -2 : p.high < 273 ? -4 : 0) + (p.temp > 353 ? -4 : p.temp < 273 ? -2 : p.temp >= 279 && p.temp <= 303 ? 2 : 0);
  const atmB = { 0: -6, 1: -4, 2: -3, 3: -3, 14: -3, 4: -2, 5: -2, 8: 2, 9: 2, 13: 2, 10: -3, 11: -5, 12: -7 }[A] ?? (A >= 15 ? -5 : 0);
  const hydB = p.hyd === 0 ? -4 : p.hyd <= 3 ? -2 : p.hyd >= 9 ? 2 : p.hyd >= 6 ? 1 : 0;
  const ageB = sys.age < 0.2 ? -6 : sys.age < 1 ? -2 : sys.age > 4 ? 1 : 0;
  const bdm = clamp(atmB + hydB + ageB + tDM, -12, 4);
  const br = r2().t; let biomass = Math.max(0, br + bdm);
  if (biomass >= 1 && ([0, 1, 10, 11, 12].includes(A) || A >= 15)) biomass += -atmB - 1;
  if (p.taints?.some(t => t.t === 'B') && biomass < 1) { biomass = 1; L.push('  Biologic taint: biomass at least 1 (p.128)'); }
  p.biomass = Math.max(0, biomass);
  L.push(`  Biomass 2D=${br} DM${sgn(bdm)} (atmosphere ${sgn(atmB)}, liquid ${sgn(hydB)}, age ${sgn(ageB)}, temperature ${sgn(tDM)}; limited to +4/−12) → ${p.biomass} (p.127-128)`);
  if (p.biomass > 0) {
    let cdm = 0; if (!(A >= 4 && A <= 9)) cdm -= 2; if (p.ppo != null && p.ppo < 0.1) cdm -= 2;
    const ag = sys.age; cdm += ag < 1 ? -10 : ag < 2 ? -8 : ag < 3 ? -4 : ag < 4 ? -2 : 0;
    const cr = r2().t; p.biocomplexity = Math.max(1, cr - 7 + Math.min(9, p.biomass) + cdm);
    L.push(`  Biocomplexity 2D−7 + biomass (max 9) DM${sgn(cdm)} [2D=${cr}] → ${p.biocomplexity} (p.129)`);
    const s1 = r2().t + Math.min(9, p.biocomplexity) - 7; const s2 = r2().t + Math.min(9, p.biocomplexity) - 7 + (ag > 5 ? 1 : 0);
    p.sophonts = s1 >= 13 ? 'Native sophonts' : s2 >= 13 ? 'Extinct native sophonts' : 'None';
    if (p.biocomplexity >= 8) L.push(`  Sophonts: 2D + biocomplexity − 7 = ${s1} (13+ current); extinct check ${s2} → ${p.sophonts} (p.129-130)`);
    const dr = r2().t; p.biodiversity = Math.max(1, Math.ceil(dr - 7 + (p.biomass + p.biocomplexity) / 2));
    const kdm = ({ 0: -8, 1: -8, 11: -8, 16: -8, 17: -8, 3: 1, 5: 1, 8: 1, 6: 2, 10: -6, 15: -6, 12: -10, 13: -1, 14: -1 }[A] ?? 0) + ([2, 4, 7, 9].includes(A) || p.taints?.length ? -2 : 0) + (ag > 8 ? -2 : 0);
    const kr = r2().t; p.compatibility = Math.max(0, Math.floor(kr - p.biocomplexity / 2 + kdm));
    L.push(`  Biodiversity 2D−7 + (biomass + biocomplexity)/2 [2D=${dr}] → ${p.biodiversity}; compatibility 2D − biocomplexity/2 DM${sgn(kdm)} [2D=${kr}] → ${p.compatibility} (p.130-131)`);
  } else Object.assign(p, { biocomplexity: 0, biodiversity: 0, compatibility: 0, sophonts: 'None' });
  p.lifeProfile = [p.biomass, p.biocomplexity, p.biodiversity, p.compatibility].map(ehex).join('');
}
function resHab(sys, b, L) {
  const o = b.obj; const p = o.phys; const size = sizeNum(o);
  let rdm = 0;
  if (p.density > 1.12) rdm += 2; else if (p.density < 0.5) rdm -= 2;
  if (p.biomass >= 3) rdm += 2;
  if (p.biodiversity >= 11) rdm += 2; else if (p.biodiversity >= 8) rdm += 1;
  if (p.biomass >= 1 && p.compatibility <= 3) rdm -= 1; if (p.compatibility >= 8) rdm += 2;
  const rr = r2().t; p.resources = clamp(rr - 7 + Math.floor(size) + rdm, 2, 12);
  // habitability (p.132-133)
  let h = 10; const hw = []; const A = p.atm;
  const add = (v, why) => { if (v) { h += v; hw.push(`${why} ${sgn(v)}`); } };
  add(size <= 4 ? -1 : size >= 9 ? 1 : 0, 'size');
  add({ 0: -8, 1: -8, 10: -8, 2: -4, 14: -4, 3: -3, 13: -3, 4: -2, 9: -2, 5: -1, 7: -1, 8: -1, 11: -10, 12: -12 }[A] ?? (A >= 15 ? -12 : 0), 'atmosphere');
  add(p.ppo != null && p.ppo < 0.1 ? -2 : 0, 'low oxygen');
  add(p.hyd === 0 ? -4 : p.hyd <= 3 ? -2 : p.hyd === 9 ? -1 : p.hyd >= 10 ? -2 : 0, 'hydrographics');
  add(p.locked === 'star' ? -2 : 0, 'locked to its star');
  add((p.high > 323 ? -2 : 0) + (p.high < 279 ? -2 : 0) + (p.temp > 323 ? -4 : p.temp >= 304 ? -2 : p.temp < 273 ? -2 : 0) + (p.low < 200 ? -2 : 0), 'temperature');
  const g = p.gravity;
  if (g != null) add(g < 0.2 ? -4 : g < 0.4 ? -2 : g < 0.7 ? -1 : g < 0.9 ? 1 : g <= 1.1 ? 0 : g <= 1.4 ? -1 : g <= 2 ? -3 : -6, 'gravity');
  p.habitability = Math.max(0, h);
  // minimum sustainable TL (p.133)
  let mt = { 0: 8, 1: 8, 10: 8, 2: 5, 3: 5, 13: 5, 14: 5, 4: 3, 7: 3, 9: 3, 11: 9, 12: 10, 15: 8, 16: 14, 17: 14 }[A] ?? 0;
  mt = Math.max(mt, p.habitability === 0 ? 8 : p.habitability <= 2 ? 5 : p.habitability <= 7 ? 3 : 0);
  p.minTL = mt;
  L.push(`  Resources 2D−7 + Size DM${sgn(rdm)} [2D=${rr}] → ${ehex(p.resources)} (p.131). Habitability 10 ${hw.join(', ') || ''} → ${p.habitability}; minimum sustainable TL ${mt} (p.132-133)`);
}

// ---------- Belts (p.72-75) ----------
const BELT_COMP = [
  [() => 60 + d6() * 5, () => d6() * 5, () => 0], [() => 50 + d6() * 5, () => 5 + d6() * 5, () => d3()], [() => 40 + d6() * 5, () => 15 + d6() * 5, () => d6()],
  [() => 25 + d6() * 5, () => 30 + d6() * 5, () => d6()], [() => 15 + d6() * 5, () => 35 + d6() * 5, () => 5 + d6()], [() => 5 + d6() * 5, () => 40 + d6() * 5, () => 5 + d6() * 2],
  [() => d6() * 5, () => 40 + d6() * 5, () => d6() * 5], [() => 5 + d6() * 2, () => 35 + d6() * 5, () => 10 + d6() * 5], [() => 5 + d6(), () => 30 + d6() * 5, () => 20 + d6() * 5],
  [() => d6(), () => 15 + d6() * 5, () => 40 + d6() * 5], [() => d6(), () => 5 + d6() * 5, () => 50 + d6() * 5], [() => d3(), () => 5 + d6() * 2, () => 60 + d6() * 5], [() => 0, () => d6(), () => 70 + d6() * 5]];
function belt(sys, w, L) {
  const p = w.phys = w.phys || {};
  const hz = hzOf(sys, w.group); const dev = effDev(w.orbit, hz);
  const sl = (sys.slots || []).filter(s => s.group === w.group).sort((a, b) => a.orbit - b.orbit);
  const i = sl.findIndex(s => Math.abs(s.orbit - w.orbit) < 1e-6);
  let spread = sys.spread; let sNote = '';
  if (!spread) { const r = r2().t; spread = r * 0.1; sNote = ` (no spread: 2D×0.1 = ${fmt(spread, 1)})`; }
  let dm = 0; const why = [];
  if (i >= 0 && ((sl[i - 1]?.type === 'Gas Giant') || (sl[i + 1]?.type === 'Gas Giant'))) { dm -= 1; why.push('next to a gas giant −1'); }
  if (i >= 0 && i === sl.length - 1) { dm += 3; why.push('outermost +3'); }
  const sr = r2().t; let span = spread * (sr + dm) / 10;
  if (sys.flags?.primordial) { span *= 2; why.push('primordial ×2'); }
  p.span = +Math.max(0.01, span).toFixed(3);
  const cdm = dev < 0 ? -4 : dev > 2 ? 4 : 0; const cr = clamp(r2().t + cdm, 0, 12);
  let [m, s, c] = BELT_COMP[cr].map(f => f());
  let ex = m + s + c - 100; if (ex > 0) { const k = Math.min(ex, m); m -= k; ex -= k; s -= Math.min(ex, s); }
  const oth = Math.max(0, 100 - m - s - c);
  Object.assign(p, { m, s, c, other: oth });
  const br = d6(); p.bulk = Math.max(1, br + 2 - Math.floor((sys.age || 0) / 2) + Math.floor(c / 10));
  const rr = r2().t; p.resources = clamp(rr - 7 + p.bulk + Math.floor(m / 10) - Math.floor(c / 10), 2, 12);
  const n1 = r2().t - 12 + p.bulk + (dev > 3 ? 2 : 0) + (p.span < 0.1 ? -4 : 0);
  const sdm = (dev > 3 ? 3 : dev >= 2 ? 1 : 0) + (p.span > 1 ? 1 : 0);
  let ns = r2().t - 10 + (sdm + 1) * (p.bulk + 1); if (p.span < 0.1 && ns > 0) ns = Math.ceil(ns / 2);
  p.size1 = Math.max(0, n1); p.sizeS = Math.max(0, ns);
  p.bodies = [];
  for (let k = 0; k < Math.min(p.size1, 12); k++) p.bodies.push({ size: 1, orbit: +(w.orbit + (r2().t - 7) * p.span / 8).toFixed(3), ecc: eccentricity(systemEccDM(sys), null) });
  p.profile = `${fmt(p.span, 3)}-${m}.${s}.${c}.${oth}-${p.bulk}-${ehex(p.resources)}-${p.size1}-${p.sizeS}`;
  p.atm = 0; p.hyd = 0; p.habitability = 0; p.minTL = 8; p.mspr = null;
  if ((sys.rules || {}).fiType) p.fiType = 'Planetoid'; else delete p.fiType;
  L.push(`  Span = spread ${fmt(spread, 2)}${sNote} × (2D=${sr}${dm ? sgn(dm) : ''})/10${why.length ? ' (' + why.join(', ') + ')' : ''} = ${p.span} Orbit#s (p.72-73)`);
  L.push(`  Composition 2D${cdm ? sgn(cdm) : ''} = ${cr} → ${m}% metallic (m), ${s}% silicate (s), ${c}% carbonaceous (c), ${oth}% other (p.74)`);
  L.push(`  Bulk 1D+2 [${br}] − age/2 + c/10 = ${p.bulk} (the printed formula reads "2D2"; the worked examples add 2 to the roll — interpretation). Resources 2D−7 + bulk + m/10 − c/10 [2D=${rr}] → ${ehex(p.resources)} (p.74)`);
  L.push(`  Significant bodies: ${p.size1} of Size 1${p.bodies.length ? ` (orbits ${p.bodies.map(x => x.orbit).join(', ')})` : ''}, ${p.sizeS} of Size S (p.75). Profile ${p.profile}`);
}
