// World Builder's Handbook: social characteristics (p.148-209, Core p.252-261).
// stepSocial: mainworld population, government, law, starport, tech level, bases, population concentration and culture.
// stepSecondary: populations, governments, classifications, law, tech and spaceports of the other worlds.
import { d6, d3, nd, sum } from './dice.js';
import { ehex, makeUWP, tradeCodes, tlDMs, minTL, BASE_TARGETS } from './rules.js';
import { r2, sgn, clamp, starName, mainworldBody, inHZ } from './wbh.js';
import { bodies, syncMain } from './wbh-world.js';

// WBH Resource rating → First In resource modifier (house rule, spec 09; FI p.76)
export const RES_MOD = r => (r == null ? 0 : r <= 3 ? -2 : r <= 5 ? -1 : r <= 8 ? 0 : r <= 10 ? 1 : 2);
// Mainworld population under the First In carrying-capacity rule (FI p.91)
function msprPop(popDM, res, ms) {
  const pr = r2().t; const rm = RES_MOD(res); const k = Math.max(0, 5 - (ms ?? 0));
  return { pr, rm, k, pop: clamp(pr - 2 + popDM + rm - k, 0, 12) };
}
// First In overpopulation tech floor (FI p.94) combined with the WBH minimum sustainable TL (p.133)
export function tlFloors(pop, ms, wbhMin) {
  const fi = pop > (ms ?? 0) ? 6 + Math.floor((pop - (ms ?? 0)) / 2) : 0;
  return { fi, wbh: wbhMin, floor: Math.max(fi, wbhMin) };
}
const bodyKey = b => `${b.w.id}|${b.mi ?? ''}`;

// Population concentration rating (p.152-153)
function pcr(sys, so, mw, L) {
  if (!so.pop) return 0;
  if (so.pop < 6) { const x = d6(); if (x > so.pop) { L.push(`Population concentration: Population under 6 and 1D=${x} is more than ${so.pop}: PCR 9, everyone lives in one place (p.152)`); return 9; } }
  let dm = 0; const why = [];
  const add = (v, w) => { if (v) { dm += v; why.push(`${w} ${sgn(v)}`); } };
  add(mw.size === 1 ? 2 : mw.size >= 2 && mw.size <= 3 ? 1 : 0, 'size');
  add(mw.locked === 'star' ? 2 : 0, 'twilight-zone world');
  const mt = mw.minTL ?? minTL(mw.atm);
  add(mt >= 8 ? 3 : mt >= 3 ? 1 : 0, 'minimum sustainable TL');
  add(so.pop === 8 ? -1 : so.pop >= 9 ? -2 : 0, 'population');
  add(so.gov === 7 ? -2 : 0, 'balkanised');
  add(so.tl <= 1 ? -2 : so.tl <= 3 ? -1 : so.tl <= 9 ? 1 : 0, 'tech level');
  const c = so.codes || [];
  add((c.includes('Ag') ? -2 : 0) + (c.includes('In') ? 1 : 0) + (c.includes('Na') ? -1 : 0) + (c.includes('Ri') ? 1 : 0), 'trade codes');
  const r = d6(); let v = clamp(r + dm, 0, 9); if (so.pop >= 9) v = Math.max(1, v);
  L.push(`Population concentration rating 1D=${r}${dm ? ' DM' + sgn(dm) + ' (' + why.join(', ') + ')' : ''} → ${v} (p.152-153)`);
  return v;
}

// Culture profile DXUS-CPEM (p.182-187)
const CULT = ['Diversity', 'Xenophilia', 'Uniqueness', 'Symbology', 'Cohesion', 'Progressiveness', 'Expansionism', 'Militancy'];
export function culture(w, L) {
  const { pop, gov, law, tl, port, pcr: pc } = w;
  if (!pop) return null;
  const roll = (dm) => Math.max(1, r2().t + dm);
  const between = (v, a, b) => v >= a && v <= b;
  const D = roll((pop <= 5 ? -2 : pop >= 9 ? 2 : 0) + (gov <= 2 ? 1 : gov === 7 ? 4 : between(gov, 13, 15) ? -4 : 0) + (law <= 4 ? 1 : law >= 10 ? -1 : 0) + (pc <= 3 ? 1 : pc >= 7 ? -2 : 0));
  const X = roll((pop <= 5 ? -1 : pop >= 9 ? 2 : 0) + (gov === 13 || gov === 14 ? -2 : 0) + (law >= 10 ? -2 : 0) + ({ A: 2, B: 1, D: -1, E: -2, X: -4 }[port] || 0) + (D <= 3 ? -2 : D >= 12 ? 1 : 0));
  const U = roll(({ A: -2, B: -1, D: 1, E: 2, X: 4 }[port] || 0) + (D <= 3 ? 2 : 0) + (between(X, 9, 11) ? -1 : X >= 12 ? -2 : 0));
  const S = roll((gov === 13 || gov === 14 ? 2 : 0) + (tl <= 1 ? -3 : tl <= 3 ? -1 : between(tl, 9, 11) ? 2 : tl >= 12 ? 4 : 0) + (between(U, 9, 11) ? 1 : U >= 12 ? 3 : 0));
  const C = roll((gov === 3 || gov === 12 ? 2 : [5, 6, 9].includes(gov) ? 1 : 0) + (law <= 2 ? -2 : law >= 10 ? 2 : 0) + (pc <= 3 ? -2 : pc >= 7 ? 2 : 0) + (D <= 2 ? 4 : D <= 5 ? 2 : between(D, 9, 11) ? -2 : D >= 12 ? -4 : 0));
  const P = roll((between(pop, 6, 8) ? -1 : pop >= 9 ? -2 : 0) + (gov === 5 ? 1 : gov === 11 ? -2 : gov === 13 || gov === 14 ? -6 : 0) + (between(law, 9, 11) ? -1 : law >= 12 ? -4 : 0) + (D <= 3 ? -2 : D >= 12 ? 1 : 0) + (X <= 5 ? -1 : X >= 9 ? 2 : 0) + (C <= 5 ? 2 : C >= 9 ? -2 : 0));
  const E = roll((gov === 10 || gov >= 12 ? 2 : 0) + (D <= 3 ? 3 : D >= 12 ? -3 : 0) + (X <= 5 ? 1 : X >= 9 ? -2 : 0));
  const M = roll((gov >= 10 ? 3 : 0) + (between(law, 9, 11) ? 1 : law >= 12 ? 2 : 0) + (X <= 5 ? 1 : X >= 9 ? -2 : 0) + (E <= 5 ? -1 : between(E, 9, 11) ? 1 : E >= 12 ? 2 : 0));
  const v = [D, X, U, S, C, P, E, M];
  const code = v.slice(0, 4).map(ehex).join('') + '-' + v.slice(4).map(ehex).join('');
  L?.push(`Culture (2D + DMs each, p.183-187): ${CULT.map((n, i) => `${n} ${ehex(v[i])}`).join(', ')} → ${code}`);
  return code;
}

// Mainworld by population (FI p.92): roll an MSPR population for each candidate and each other body with MSPR 1+
function mainworldByPop(sys, popDM, log) {
  const cands = new Set((sys.candidates || []).map(c => `${c.world}|${c.moon ?? ''}`));
  const list = bodies(sys).filter(b => !b.obj.gg && b.obj.code !== 'GS' && b.obj.code !== 'R' && !(b.w.type === 'Planetoid Belt' && !b.isMoon) && b.obj.phys && (cands.has(bodyKey(b)) || (b.obj.phys.mspr ?? 0) >= 1));
  if (!list.length) { log.push('Mainworld by population: no candidate or habitable body to compare; the step 6 choice stands.'); return null; }
  const before = mainworldBody(sys)?.name;
  const rolls = list.map(b => { const p = b.obj.phys; const x = msprPop(popDM, p.resources, p.mspr); return { b, ...x, hz: inHZ(sys, b.w), hab: p.habitability || 0, tie: Math.random() }; });
  rolls.sort((a, c) => c.pop - a.pop || c.hz - a.hz || c.hab - a.hab || a.tie - c.tie);
  log.push(`Mainworld by population (FI p.92): ${rolls.map(r => `${r.b.name} 2D=${r.pr} res ${sgn(r.rm)} MSPR ${r.b.obj.phys.mspr ?? 0} (−${r.k}) → ${r.pop}`).join('; ')}`);
  const win = rolls[0].b;
  sys.main = { world: win.w.id, moon: win.mi };
  syncMain(sys);
  log.push(win.name === before ? `  ${win.name} stays the mainworld.` : `  The mainworld changes from ${before} to ${win.name}.`);
  sys.fiPops = {};
  rolls.slice(1).forEach(r => (sys.fiPops[bodyKey(r.b)] = r.pop));
  log.push('  The other bodies keep their rolled populations for step 9 (settled question 4).');
  return rolls[0].pop;
}

// ---------- Step 8: mainworld social characteristics ----------
export function stepSocial(sys, opts = {}) {
  const log = [];
  const R = sys.rules || {};
  const so = sys.social = {};
  const popDM = +opts.popDM || 0;
  delete sys.fiPops;
  let fixedPop = null;
  if (R.mainworldBy === 'population' && sys.existing) log.push('Mainworld by population: not used, because the hex keeps its published UWP.');
  else if (R.mainworldBy === 'population') fixedPop = mainworldByPop(sys, popDM, log);
  const mw = sys.mw || {};
  if (fixedPop != null) so.pop = fixedPop;
  else if (R.popModel === 'mspr') {
    const x = msprPop(popDM, mw.resources, mw.mspr);
    so.pop = x.pop;
    log.push(`Population 2D−2${popDM ? ' DM' + sgn(popDM) : ''} [2D=${x.pr}] resources ${mw.resources ?? '?'} (${sgn(x.rm)}), MSPR ${mw.mspr ?? 0} (−${x.k}) → ${ehex(so.pop)} (FI p.91; resource modifier house rule)`);
  } else {
    const pr = r2().t; so.pop = clamp(pr - 2 + popDM, 0, 12);
    log.push(`Population 2D−2${popDM ? ' DM' + sgn(popDM) : ''} [2D=${pr}] → ${ehex(so.pop)} (p.148)`);
  }
  so.popModel = R.popModel === 'mspr' || fixedPop != null ? 'mspr' : 'wbh';
  so.p = so.pop ? (d3() - 1) * 3 + d3() : 0;
  log.push(`Population P value (D3:D3 table, p.149) → ${so.p}: about ${(so.p * 10 ** so.pop).toLocaleString()} people`);
  if (so.pop === 0) { so.gov = 0; so.law = 0; }
  else {
    const g = r2().t; so.gov = clamp(g - 7 + so.pop, 0, 15); log.push(`Government 2D−7 + Population [2D=${g}] → ${ehex(so.gov)} (Core p.252)`);
    const l = r2().t; so.law = clamp(l - 7 + so.gov, 0, 18); log.push(`Law Level 2D−7 + Government [2D=${l}] → ${ehex(so.law)} (Core p.255)`);
  }
  const sp = r2().t; const sdm = so.pop <= 2 ? -2 : so.pop <= 4 ? -1 : so.pop <= 7 ? 0 : so.pop <= 9 ? 1 : 2;
  const spr = sp + sdm; so.port = spr <= 2 ? 'X' : spr <= 4 ? 'E' : spr <= 6 ? 'D' : spr <= 8 ? 'C' : spr <= 10 ? 'B' : 'A';
  if (so.pop === 0 && 'ABCD'.includes(so.port)) so.port = 'E';
  log.push(`Starport 2D${sdm ? ' DM' + sgn(sdm) : ''} [2D=${sp}] → ${spr} → Class ${so.port} (p.194)`);
  const w = { port: so.port, size: mw.size, atm: mw.atm, hyd: mw.hyd, pop: so.pop, gov: so.gov, law: so.law };
  if (so.pop === 0) so.tl = 0;
  else {
    const dms = tlDMs(w); const t = d6(); const tdm = dms.reduce((s, [, v]) => s + v, 0);
    so.tl = Math.max(0, t + tdm);
    log.push(`Tech Level 1D [${t}] + DMs (${dms.map(([n, v]) => `${n} ${sgn(v)}`).join(', ') || 'none'}) → ${so.tl} (Core p.259)`);
    const m = mw.minTL ?? minTL(mw.atm);
    if (R.popModel === 'mspr' || R.tlFloor === 'raise' || so.popModel === 'mspr') {
      const f = tlFloors(so.pop, mw.mspr, m);
      so.tlFloor = { fi: f.fi, wbh: f.wbh, raisedFrom: null };
      if (so.tl < f.floor) {
        if (R.tlFloor === 'raise') { log.push(`  TL raised from ${so.tl} to ${f.floor}: the population needs it (FI p.94, WBH p.133)`); so.tlFloor.raisedFrom = so.tl; so.tl = f.floor; }
        else log.push(`  Warning: this population needs TL${f.floor} (First In floor ${f.fi}, WBH minimum ${f.wbh}; FI p.94, WBH p.133)`);
      }
    } else if (so.tl < m) log.push(`  Warning: this environment needs TL${m} to sustain the population (p.133)`);
  }
  w.tl = so.tl;
  so.bases = [];
  const targets = BASE_TARGETS[so.port] || {};
  for (const [b, tgt] of Object.entries(targets)) {
    let dm = 0;
    if (b === 'Highport') { if (so.tl >= 12) dm += 2; else if (so.tl >= 9) dm += 1; if (so.pop >= 9) dm += 1; else if (so.pop <= 6) dm -= 1; }
    if (b === 'Corsair') { if (so.law === 0) dm += 2; else if (so.law >= 2) dm -= 2; }
    const r = r2().t; const ok = r + dm >= tgt && so.pop > 0;
    log.push(`${b} base: 2D=${r}${dm ? ' DM' + sgn(dm) : ''} vs ${tgt}+ → ${ok ? 'yes' : 'no'}`);
    if (ok) so.bases.push(b);
  }
  so.uwp = makeUWP(w);
  so.codes = tradeCodes(w);
  so.pcr = pcr(sys, so, mw, log);
  so.culture = culture({ ...so }, log);
  const amber = mw.atm >= 10 || [0, 7, 10].includes(so.gov) || so.law === 0 || so.law >= 9;
  so.zone = amber && so.pop > 0 ? 'Amber?' : '';
  log.push(`UWP ${so.uwp}; trade codes ${so.codes.join(' ') || 'none'}${so.zone ? '; consider an Amber zone (Core p.260)' : ''}`);
  return log;
}
export function recalcMain(sys) {
  const so = sys.social, mw = sys.mw || {};
  const w = { port: so.port, size: mw.size, atm: mw.atm, hyd: mw.hyd, pop: so.pop, gov: so.gov, law: so.law, tl: so.tl };
  so.uwp = makeUWP(w); so.codes = tradeCodes(w);
}

// ---------- Step 9: secondary worlds (p.155-197) ----------
const PORTS = r => (r <= 2 ? ['Y', 'no spaceport'] : r === 3 ? ['H', 'primitive landing site'] : r <= 5 ? ['G', 'basic: unrefined fuel'] : r === 6 ? ['F', 'good: unrefined fuel, minor repairs'] : r === 7 ? ['F', 'good: refined fuel, overhauls'] : ['F', 'good: refined fuel, overhauls, possibly a starship yard']);
export function stepSecondary(sys) {
  const log = [];
  const so = sys.social || {}; const mw = sys.mw || {};
  const mb = mainworldBody(sys);
  const list = bodies(sys).filter(b => !(mb && b.w === mb.w && (b.mi ?? null) === (sys.main.moon ?? null)) && !b.obj.gg && b.obj.code !== 'GS' && b.obj.code !== 'R');
  list.forEach(b => delete b.obj.social);
  if (!so.pop) { log.push('The mainworld is uninhabited, so no other world is settled (p.155).'); return log; }
  const r = d6(); const max = so.pop - r;
  log.push(`Secondary world population limit = mainworld Population ${ehex(so.pop)} − 1D (${r}) = ${max}${max <= 0 ? ': no other world is inhabited' : ''} (p.155)`);
  if (max <= 0) return log;
  const R = sys.rules || {};
  if (R.secondaryCap) {
    if (so.tl <= 6) { log.push(`First In cap (FI p.92): the mainworld is TL${so.tl}, so no other world is settled (TL 6 or lower; interpretation to apply this whenever the cap is on).`); return log; }
    log.push(`First In cap (FI p.92): each population must be under MSPR + 2 × (TL${so.tl} − 7) = MSPR + ${2 * (so.tl - 7)}`);
  }
  const mBases = (so.bases || []).filter(b => b !== 'Highport').length;
  const isPo = (so.codes || []).includes('Po');
  for (const b of list) {
    const o = b.obj; const p = o.phys || {};
    const L = [];
    const mt = p.minTL ?? 8;
    if (mt > so.tl) { continue; }
    const kept = sys.fiPops ? sys.fiPops[bodyKey(b)] : undefined;
    const pr = kept != null ? kept : d6();
    if (kept != null ? pr < 1 : pr >= 5) continue;
    const cap = R.secondaryCap ? (p.mspr ?? 0) + 2 * (so.tl - 7) : null;
    if (cap != null && cap - 1 < 1) continue;
    const s = o.social = { pop: Math.min(pr, max, cap != null ? cap - 1 : 99) };
    if (cap != null) s.cap = cap;
    L.push(kept != null
      ? `  Population ${pr} kept from the mainworld-by-population rolls (FI p.92)${s.pop < pr ? `, limited to ${s.pop}` : ''} → ${s.pop}`
      : `  Population 1D=${pr}${pr > s.pop ? `, limited to ${s.pop}` : ''} → ${s.pop} (the WBH example method, p.155; 5-6 means unsettled)`);
    if (cap != null) L.push(`  First In cap: under MSPR ${p.mspr ?? 0} + 2 × (TL${so.tl} − 7) = ${cap}`);
    s.p = (d3() - 1) * 3 + d3();
    // government (p.162-163)
    s.dependent = !(so.gov === 7 && d6() >= 4);
    if (s.dependent) {
      const dm = so.gov === 0 ? -2 : so.gov === 6 ? so.pop : 0; const g = d6() + dm;
      s.gov = g <= 1 ? 0 : g === 2 ? 1 : g === 3 ? 2 : g === 4 ? 3 : 6;
      L.push(`  Government (case 1, under the mainworld's authority) 1D${dm ? sgn(dm) : ''} = ${g} → ${ehex(s.gov)}`);
    } else {
      const g = r2().t; s.gov = clamp(g - 7 + s.pop, 0, 15);
      L.push(`  The mainworld is balkanised: this world is independent (1D 4+, interpretation). Government (case 2) 2D−7 + Population = ${ehex(s.gov)}`);
    }
    // classifications (p.164-167)
    const c = s.codes = [];
    const hzw = inHZ(sys, b.w);
    if (s.pop >= 5 && s.gov === 6) c.push('Cy');
    if (hzw && p.atm >= 4 && p.atm <= 9 && p.hyd >= 4 && p.hyd <= 8 && s.pop >= 2) c.push('Fa');
    if (s.gov <= 5 && so.tl >= 8) { const x = r2().t - ('AB'.includes(so.port) ? 2 : 0); if (x >= 10) c.push('Fp'); }
    if (so.tl >= 8 && !isPo && s.gov === 6) { const x = r2().t + (mBases ? 4 : 0) + 2; if (x >= 12) c.push('Mb'); }
    if ((so.codes || []).includes('In') && s.pop >= 2) { const x = r2().t; if (x >= (b.w.type === 'Planetoid Belt' && !b.isMoon ? 6 : 10)) c.push('Mi'); }
    if (so.tl >= 9 && so.law >= 8 && s.gov === 6) { const x = r2().t + 2; if (x >= 10) c.push('Pe'); }
    if (so.pop >= 6 && so.tl >= 8 && !isPo) { const x = r2().t + (so.tl >= 12 ? 2 : 0); if (x >= 10) c.push('Rb'); }
    if (c.includes('Fp')) s.dependent = false;
    // law (p.168)
    if (s.gov === 6) {
      const x = d6() + (c.includes('Pe') || c.includes('Mb') ? 1 : 0);
      s.law = clamp(x <= 2 ? r2().t - 7 + 6 : x <= 4 ? so.law : x === 5 ? so.law + 1 : so.law + d6(), 0, 18);
    } else if (s.dependent && s.gov >= 1 && s.gov <= 3) {
      const x = r2().t - so.gov;
      if (x <= 0) s.law = so.law; else { const y = d6(); s.law = y <= 3 ? y : clamp(r2().t - 7 + s.gov, 0, 18); }
    } else s.law = clamp(r2().t - 7 + s.gov - (c.includes('Fp') ? 1 : 0), 0, 18);
    // tech level (p.180)
    if (c.includes('Fp')) s.tl = Math.max(mt, Math.max(0, d6() + tlDMs({ port: 'D', size: o.size >= 1 ? Math.round(o.size) : 0, atm: p.atm, hyd: p.hyd, pop: s.pop, gov: s.gov, law: s.law }).reduce((a, [, v]) => a + v, 0)));
    else if (c.includes('Mb') || c.includes('Rb')) s.tl = so.tl;
    else if (c.includes('Mi')) s.tl = Math.max(so.tl, mt);
    else s.tl = Math.max(so.tl - 1, mt);
    // spaceport (p.196)
    const spr = d6() + (s.pop >= 6 ? 2 : s.pop === 1 ? -1 : 0);
    const [port, pdesc] = PORTS(spr); s.port = port; s.portDesc = pdesc;
    const sz = o.size >= 1 ? Math.round(o.size) : 0;
    s.uwp = `${port}${o.code === 'S' ? 'S' : ehex(sz)}${ehex(p.atm ?? 0)}${ehex(p.hyd ?? 0)}${ehex(s.pop)}${ehex(s.gov)}${ehex(s.law)}-${ehex(s.tl)}`;
    s.culture = s.dependent ? so.culture : culture({ ...s, pcr: 5 }, null);
    L.push(`  ${c.length ? 'Classifications ' + c.join(' ') + '; ' : ''}Law ${ehex(s.law)}; TL ${s.tl} (minimum sustainable ${mt}); spaceport 1D=${spr} → ${port} (${pdesc}); culture ${s.culture || '—'}${s.dependent ? ' (shares the mainworld\'s)' : ''}`);
    log.push(`§ ${b.name}: ${s.uwp}`, ...L);
  }
  const n = list.filter(b => b.obj.social).length;
  log.splice(1, 0, `${n} other world${n === 1 ? ' is' : 's are'} settled. Worlds whose minimum sustainable TL exceeds the mainworld's TL${so.tl} stay empty (p.180). The Referee decides which worlds answer to the mainworld; the wizard treats them all as dependent unless the mainworld is balkanised.`);
  return log;
}

// Summary fields used by the map, trade and import
export function summarise(sys) {
  const so = sys.social || {}, mw = sys.mw || {};
  const gg = (sys.worlds || []).filter(w => w.gg).length;
  const belts = (sys.worlds || []).filter(w => w.type === 'Planetoid Belt').length;
  const bases = (so.bases || []).map(b => ({ Naval: 'N', Scout: 'S', Military: 'M', Corsair: 'C', Highport: '' }[b])).join('');
  return {
    name: sys.name || mw.name || 'Unnamed',
    uwp: so.uwp || '',
    bases,
    highport: (so.bases || []).includes('Highport'),
    codes: so.codes || [],
    zone: sys.zone || '',
    pbg: `${so.p ?? 0}${Math.min(9, belts)}${Math.min(9, gg)}`,
    stars: (sys.stars || []).map(starName).join(' '),
    gg, belts,
  };
}
