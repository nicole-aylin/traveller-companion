// Character creation rules engine (app/docs/21-character-creation.md), Core Rulebook 2022 p.8-57.
// Pure rules over a draft state `g`; the screens are chargen-ui.js, the tables careers.js.
// Every roll goes through rx() (setRoller in tests) and onto g.log.
import { rollExpr } from './dice.js';
import { SKILLS, skillDef, charDM } from './rules.js';
import * as K from './careers.js';
import * as S from './spica-tables.js';
import { CORE_TABLES, CORE_SUB } from './spica-core-tables.js';
import { ASSIGN_TABLES, ASSIGN_SUB } from './spica-assign-tables.js';
import { ALT_BENEFITS, SPICA_INJURY } from './spica-benefits.js';
export { ALT_BENEFITS, SPICA_INJURY };
// every SPICA mishap/event table by key: the house careers' and the CB1 career-wide ones
export const ASUB = ASSIGN_SUB;
export const TABLES = { ...S.TABLES, ...CORE_TABLES, ...ASSIGN_TABLES };
// SPICA tables linked to Core assignments (docs/21 "Linked tables"): [table key, condition ('' = always)].
// A condition is the player's call, ticked on the term screen (g.linkOn). Only tables built so far are listed.
const PATROL = [['spacePatrol', 'serving in a patrol squadron']];
const PRISON = [['prisonerX', '']];
export const ALINKS = {
  agent: { law: [['portAuth', 'customs or port police']], intel: [['secretPolice', 'serving an authoritarian state'], ['insurgent', 'a double agent for a resistance']] },
  army: { infantry: [['militant', 'serving in a faith\u2019s army']] },
  citizen: { corp: [['corpCitizen', ''], ['assistant', 'personal staff to a patron']], worker: [['worker', ''], ['cosmonaut', 'on a station or in orbit']], colonist: [['colonist', '']] },
  drifter: { scavenger: [['cosmonaut', '']] },
  entertainer: { artist: [['media', '']], journalist: [['journalist', '']], performer: [['athlete', 'a sportsperson'], ['media', '']] },
  noble: { admin: [['politician', '']], diplomat: [['politician', '']] },
  rogue: { thief: [['chancer', 'a con artist']], enforcer: [['enforcer', '']], pirate: [['privateer', '']] },
  scholar: { field: [['fieldRes', '']], scientist: [['scientist', '']], physician: [['physician', '']] },
  merchant: { mm: [['merchMarine', '']], free: [['freeTrader', '']], broker: [['broker', ''], ['chancer', 'a shady dealer']] },
  prisoner: { inmate: PRISON, thug: PRISON, fixer: PRISON },
  marine: { star: [['spacePatrol', 'serving in a patrol force']] },
  navy: { line: PATROL, eng: PATROL, flight: [...PATROL, ['cosmonaut', '']] },
  scout: { explorer: [['adventurer', '']], surveyor: [['fieldRes', '']] },
};
export const linkId = (cid, aid, key) => `${cid}:${aid}:${key}`;
export const assignLinks = (cid, aid) => (ALINKS[cid]?.[aid] || []).filter(([k]) => TABLES[k]);
export const activeLinks = (g, cid, aid) => assignLinks(cid, aid).filter(([k, c]) => !c || g.linkOn?.[linkId(cid, aid, k)]).map(([k]) => k);
// CB1 p.4-11 career-wide tables for Core careers (Psion's is not used: psionics are hidden, R-8 Q3)
export const WIDE = { agent: 'agentX', drifter: 'drifterX', entertainer: 'entertainerX', merchant: 'merchantX', noble: 'nobleX', rogue: 'rogueX', scholar: 'scholarX' };

let rx = expr => rollExpr(expr)?.total ?? 0;
export const setRoller = f => { rx = f || (expr => rollExpr(expr)?.total ?? 0); };
export const getRoller = () => rx;
// What the next roll is for, so the Enter roll mode can ask for it by name
let rollCtx = '';
export const rollContext = () => rollCtx;
export const setRollContext = why => { rollCtx = why || ''; };
// The range a typed result may take: [min, max], with D66 as digit pairs; null for anything else
export function exprRange(expr) {
  if (expr === 'D66') return [11, 66];
  const m = String(expr).match(/^(\d*)D(\d*)$/); if (!m) return null;
  const n = +(m[1] || 1), s = +(m[2] || 6); return [n, n * s];
}
export const roll = (expr, why) => { if (why) rollCtx = why; return rx(expr); };

// ---------- the draft ----------
export function newDraft(opts = {}) {
  return {
    v: 1, step: 'identity', opts: { order: 'inOrder', firstTermRoll: false, spicaPhysical: true, spicaFamily: true, spicaLifeEvents: true, spicaEvents: true, ...opts },
    ch: { name: '', species: 'Human', ancestry: '', gender: '', concept: '', npc: false, chars: { STR: 7, DEX: 7, END: 7, INT: 7, EDU: 7, SOC: 7 }, skills: [], homeworld: null },
    rolled: null, bg: [], age: 18, terms: [], careers: {}, cur: null, term: null,
    drafted: false, dm: { adv: 0, qual: 0, surv: 0, autoAdv: false }, forced: null, edu: null,
    conns: [], hooks: [], gear: [], injuries: [], log: [], crisis: false, cashRolls: 0, mustered: false,
    shares: 0, cash: 0, debt: 0, benefitsTaken: [], packageSkills: [], why: '', done: false,
  };
}
export const say = (g, label, total) => { g.log.push({ label, total, term: g.terms.length }); return total; };

// ---------- characteristics (Core p.9) ----------
export const dmOf = (g, k) => charDM(+g.ch.chars[k] || 0);
export function rollChars(g, order = g.opts.order) {
  // HR-21: optionally roll 2D seven times and drop the lowest roll (the first lowest, if tied)
  const all = Array.from({ length: g.opts.seven ? 7 : 6 }, () => rx('2D'));
  const di = g.opts.seven ? all.indexOf(Math.min(...all)) : -1;
  const r = all.filter((_, i) => i !== di);
  g.rolled = r; g.rolledAll = g.opts.seven ? { all, dropped: di } : null;
  if (order === 'inOrder') K.CHAR_KEYS.forEach((k, i) => { g.ch.chars[k] = r[i]; });
  say(g, `Characteristics 2D ×${all.length}: ${all.map((n, i) => i === di ? `(${n} dropped)` : n).join(', ')}${order === 'inOrder' ? ' (in order)' : ' (to assign)'}`, r.reduce((a, b) => a + b, 0));
  return r;
}
export function addChar(g, k, d, why = '') {
  const before = +g.ch.chars[k] || 0; let after = before + d;
  if (after > 15) { if (k === 'SOC') g.shares += after - 15; after = 15; }   // Core p.47: excess SOC becomes Ship Shares
  g.ch.chars[k] = Math.max(0, after);
  if (why) say(g, `${k} ${d >= 0 ? '+' : ''}${d} (${why}): ${before} → ${g.ch.chars[k]}`, g.ch.chars[k]);
  if (g.ch.chars[k] === 0 && K.PHYS.includes(k)) g.zeroed = true;
  return g.ch.chars[k];
}
export const socTitle = soc => K.SOC_TITLES[Math.min(15, soc)] || '';

// ---------- skills (Core p.18) ----------
const specsOf = name => skillDef(name)?.specs || null;
export function levelOf(ch, name, spec = '') {
  const es = (ch.skills || []).filter(s => s.name === name);
  if (!es.length) return -1;
  if (spec) { const e = es.find(s => (s.spec || '') === spec); return e ? +e.level : es.some(s => !s.spec) ? 0 : -1; }
  return Math.max(...es.map(s => +s.level || 0));
}
export const totalLevels = ch => (ch.skills || []).reduce((t, s) => t + Math.max(0, +s.level || 0), 0);
export const levelCap = ch => 3 * ((+ch.chars.INT || 0) + (+ch.chars.EDU || 0));
// Gain a skill: level null means +1 (or 1 if untrained); a level means "at least this" (Core p.18). Cap 4.
export function gainSkill(g, name, spec = '', level = null, why = '') {
  const ch = g.ch; const needsSpec = !!specsOf(name);
  if (needsSpec && !spec && level !== 0) spec = '';
  const cur = levelOf(ch, name, spec);
  let to = level == null ? (cur < 0 ? 1 : cur + 1) : Math.max(cur, level);
  to = Math.min(K.MAX_SKILL, to);
  if (to === cur) { if (why) say(g, `${label(name, spec)} ${level ?? '+1'} (${why}): no change, already ${cur}`, cur); return cur; }
  const key = needsSpec && to > 0 ? spec : '';
  if (needsSpec && to > 0 && !spec) throw new Error(`${name} needs a speciality`);
  const e = ch.skills.find(s => s.name === name && (s.spec || '') === key);
  if (e) e.level = to; else ch.skills.push({ name, spec: key, level: to });
  if (needsSpec && to > 0 && !ch.skills.some(s => s.name === name && !s.spec)) ch.skills.push({ name, spec: '', level: 0 });
  ch.skills.sort((a, b) => a.name.localeCompare(b.name) || (a.spec || '').localeCompare(b.spec || ''));
  if (why) say(g, `${label(name, key)} ${cur < 0 ? '–' : cur} → ${to} (${why})`, to);
  return to;
}
export const label = (name, spec) => name + (spec ? ` (${spec})` : '');

// Parse a table cell into concrete options: [{ kind:'skill', name, spec, level } | { kind:'char', k, d } | { kind:'special', code } | { kind:'conn', conn, note }]
const SPEC_ALIASES = { 'remote ops': 'Remote Ops', comms: 'Comms', computers: 'Computers', sensors: 'Sensors', 'small craft': 'Small Craft', spacecraft: 'Spacecraft', 'life support': 'Life Support' };
const normSpec = (name, s) => { const sp = specsOf(name) || []; const hit = sp.find(x => x.toLowerCase() === s.toLowerCase()) || SPEC_ALIASES[s.toLowerCase()]; return hit || s.replace(/\b\w/g, c => c.toUpperCase()); };
function splitOr(s) {   // split on " or " outside parentheses
  const out = []; let depth = 0, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (c === '(') depth++; if (c === ')') depth--;
    if (!depth && s.startsWith(' or ', i)) { out.push(cur); cur = ''; i += 3; continue; }
    cur += c;
  }
  out.push(cur); return out.map(x => x.trim()).filter(Boolean);
}
export function options(cell, { level0 = false } = {}) {
  if (!cell) return [];
  if (cell === 'SOC10' || cell === 'SOC12') return [{ kind: 'special', code: cell, label: `SOC ${cell.slice(3)} or SOC +1, whichever is higher` }];
  const out = [];
  for (const alt of splitOr(cell)) {
    let m = alt.match(/^(STR|DEX|END|INT|EDU|SOC) \+(\d)$/);
    if (m) { out.push({ kind: 'char', k: m[1], d: +m[2], label: alt }); continue; }
    m = alt.match(/^contact(?::(.+))?$/);
    if (m) { out.push({ kind: 'conn', conn: 'contact', note: m[1] || '', label: m[1] ? `A ${m[1]} Contact` : 'A Contact' }); continue; }
    m = alt.match(/^(.+?)(?: \(([^)]+)\))?(?: (\d))?$/);
    const name = canonical(m[1]); let lv = m[3] != null ? +m[3] : null; if (level0) lv = 0;
    const sp = specsOf(name);
    if (!sp || lv === 0) { out.push({ kind: 'skill', name, spec: '', level: lv, label: label(name, '') + (lv != null ? ' ' + lv : '') }); continue; }
    const list = m[2] && m[2] !== 'any' ? m[2].split(/ or |, /).map(x => normSpec(name, x.trim())) : sp;
    for (const s of list) out.push({ kind: 'skill', name, spec: s, level: lv, label: label(name, s) + (lv != null ? ' ' + lv : '') });
  }
  return out;
}
const canonical = n => { const hit = SKILLS.find(s => s.name.toLowerCase() === n.toLowerCase()); return hit ? hit.name : n; };
export function applyOption(g, o, why) {
  if (o.kind === 'char') return addChar(g, o.k, o.d, why);
  if (o.kind === 'skill') return gainSkill(g, o.name, o.spec, o.level, why);
  if (o.kind === 'conn') return addConn(g, o.conn, { note: o.note, source: why });
  if (o.kind === 'special') { const want = +o.code.slice(3); const s = +g.ch.chars.SOC; return addChar(g, 'SOC', Math.max(want, s + 1) - s, why); }
}

// ---------- background skills (Core p.9) ----------
export const bgCount = g => Math.max(0, 3 + dmOf(g, 'EDU'));
// Skills from family events count against the allowance (SPICA CB3 p.17)
export const bgFree = g => Math.max(0, bgCount(g) - (g.famSkills?.length || 0));
export function setBackground(g, names) {
  for (const n of g.bg) { if (g.famSkills?.some(f => f.name === n)) continue; const e = g.ch.skills.find(s => s.name === n && !s.spec && s.level === 0); if (e) g.ch.skills.splice(g.ch.skills.indexOf(e), 1); }
  g.bg = names.filter(n => !g.famSkills?.some(f => f.name === n)).slice(0, bgFree(g));
  for (const n of g.bg) gainSkill(g, n, '', 0);
}

// ---------- connections ----------
export function addConn(g, kind, { note = '', source = '', n = 1 } = {}) {
  const count = typeof n === 'string' ? Math.max(1, rx(n === 'D3' ? '1D3' : n)) : n;
  for (let i = 0; i < count; i++) g.conns.push({ id: Math.random().toString(36).slice(2, 9), kind, name: '', note, source, term: g.terms.length });
  if (count > 1 || typeof n === 'string') say(g, `${count} ${kind}${count > 1 ? 's' : ''}${source ? ` (${source})` : ''}`, count);
  return count;
}
export function betray(g, to = 'rival') {
  const f = [...g.conns].reverse().find(c => c.kind === 'contact' || c.kind === 'ally');
  if (f) { f.note = `${f.note ? f.note + '; ' : ''}betrayed you (was ${f.kind === 'ally' ? 'an Ally' : 'a Contact'})`; f.kind = to; return f; }
  addConn(g, to, { note: 'betrayed you', source: 'betrayal' }); return null;
}

// ---------- checks (Core p.12: characteristic checks add the DM; skill checks add only the skill level) ----------
export function check(g, what, target, dm = 0, why = '') {
  rollCtx = `${why || 'a check'}: ${what} ${target}+`; const nat = rx('2D'); let mod;
  if (K.CHAR_KEYS.includes(what)) mod = dmOf(g, what);
  else if (what === '2D' || what === '1D') mod = 0;
  else { const m = what.match(/^(.+?)(?: \((.+)\))?$/); const l = levelOf(g.ch, canonical(m[1]), m[2] ? normSpec(canonical(m[1]), m[2]) : ''); mod = l < 0 ? -3 : l; }
  const total = nat + mod + dm; const ok = nat !== 2 && total >= target;
  say(g, `${why ? why + ': ' : ''}${what} ${target}+ (2D ${nat} ${mod + dm >= 0 ? '+' : ''}${mod + dm})`, total);
  return { nat, mod: mod + dm, total, ok, effect: total - target, two: nat === 2 };
}
export function rollDie(g, die, why) { rollCtx = why || ''; const n = rx(die); say(g, `${why}: ${die} = ${n}`, n); return n; }

// ---------- careers and terms (Core p.18-20) ----------
export const career = id => K.CAREERS[id];
export const rec = (g, cid) => (g.careers[cid] = g.careers[cid] || { terms: 0, rank: 0, officer: false, assign: null, benefit: 0, lostAll: false, benDMs: [], left: false, ejected: false, firstTerm: g.terms.length + 1 });
export const prevCareers = g => Object.keys(g.careers).filter(c => g.careers[c].terms > 0 || g.careers[c].entered).length;
export const careerTerms = g => g.terms.filter(t => t.kind === 'career').length;
export const totalTerms = g => g.terms.length;

// Qualification DM and target for a career (Core p.18, each career's page; university bonus p.16)
export function qualInfo(g, cid, aid = null) {
  const c = career(cid); const q = c.qual;
  if (g.barred?.includes(cid)) return { impossible: true, why: 'you can never return to this career' };
  if (q.auto) return { auto: true };
  if (q.autoAt && +g.ch.chars.SOC >= q.autoAt) return { auto: true, why: `automatic at SOC ${q.autoAt}+` };
  if (g.crisis) return { impossible: true, why: 'an ageing crisis means every qualification fails (Core p.49)' };
  const stat = q.c.reduce((a, b) => (dmOf(g, b) > dmOf(g, a) ? b : a));
  const prev = Object.keys(g.careers).filter(x => x !== cid && g.careers[x].entered).length;
  let dm = dmOf(g, stat) - prev; const parts = [`${stat} DM ${dmOf(g, stat)}`];
  if (prev) parts.push(`−${prev} for previous careers`);
  if (c.ageDM && g.age >= c.ageDM[0]) { dm += c.ageDM[1]; parts.push(`${c.ageDM[1]} aged ${c.ageDM[0]}+`); }
  if (g.dm.qual) { dm += g.dm.qual; parts.push(`${g.dm.qual > 0 ? '+' : ''}${g.dm.qual} from events`); }
  const ub = g.edu?.graduated && g.edu.kind === 'uni' && K.UNI_QUAL_BONUS.some(x => x === cid || x === `${cid}:${aid}`) ? (g.edu.honours ? 2 : 1) : 0;
  if (ub && !g.edu.usedQual) { dm += ub; parts.push(`+${ub} university`); }
  const acad = g.edu?.kind === 'academy' && g.edu.branch === cid && !prev && (g.edu.graduated || g.edu.autoEntry);
  return { stat, target: q.t, dm, parts, auto: !!acad, why: acad ? 'military academy' : '' };
}
export function chance(target, dm) { let p = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b !== 2 && a + b + dm >= target) p++; return Math.round(p / 36 * 100); }
export function qualify(g, cid, aid) {
  const q = qualInfo(g, cid, aid); const name = career(cid).name;
  if (q.impossible) { say(g, `Qualify for ${name}: fails (${q.why})`, 0); return { ok: false }; }
  if (q.auto) { say(g, `Qualify for ${name}: automatic${q.why ? ' (' + q.why + ')' : ''}`, 0); return { ok: true, auto: true }; }
  const r = check(g, q.stat, q.target, q.dm - dmOf(g, q.stat), `Qualify for ${name}`);
  g.dm.qual = 0; if (g.edu) g.edu.usedQual = true;
  return r;
}
export function draft(g) {
  const n = rollDie(g, '1D', 'The Draft'); g.drafted = true; const [cid, aid] = K.DRAFT[n];
  return { cid, aid, n };
}
// Begin a career term (after qualifying, or forced)
export function beginTerm(g, cid, aid, { how = 'qualified' } = {}) {
  const r = rec(g, cid); const first = r.terms === 0 && !r.inTerm;
  r.entered = true; r.assign = aid; r.left = false;
  if (cid === 'prisoner' && first) { r.parole = Math.min(12, rollDie(g, '1D', 'Parole Threshold 1D') + 2); }
  const c = career(cid);
  const firstCareer = !g.terms.some(t => t.kind === 'career');
  g.term = { n: g.terms.length + 1, kind: 'career', career: cid, assign: aid, how, firstInCareer: first, firstCareer,
    phase: first ? 'basic' : 'skills', skillRolls: first && !g.opts.firstTermRoll ? 0 : 1, rolled: [], fx: [], eject: false, stay: false, keepBenefit: false };
  g.cur = cid; g.forced = null;
  if (g.ana) g.term.ana = true;
  // Commission before the first term: university or academy graduates (Core p.16-17)
  // A licensed physician is commissioned on entering a career with officers (SPICA CB3 p.18)
  if (first && g.licensed && c.commission && !rec(g, cid).officer) { const r = rec(g, cid); r.officer = true; r.rank = 1; g.term.commissioned = true; g.term.licComm = rankBonus(g, cid, aid, 1, true) || true; }
  if (first && c.military && g.edu?.graduated && !g.edu.usedComm && careerTerms(g) === 0 && (g.edu.kind === 'uni' || g.edu.branch === cid)) g.term.preComm = true;
  say(g, `Term ${g.term.n}: ${c.name} (${c.assign[aid]?.name || aid}), ${how}`, g.term.n);
  return g.term;
}
// Basic training: the first career gets every Service skill at 0; later careers one (Core p.18). Citizens and Drifters use the assignment table.
export function basicList(g) {
  const t = g.term, c = career(t.career); const tab = c.basicFromAssign ? c.assign[t.assign].skills : c.service;
  return [...new Set(tab)];
}
export function basicTraining(g, picks) {   // picks: concrete options (one per row, or one for a later career)
  for (const o of picks) applyOption(g, { ...o, level: o.kind === 'skill' ? 0 : o.level }, 'basic training');
  g.term.phase = 'skills';
}
// Skill tables open to this term
export function tables(g) {
  const t = g.term, c = career(t.career), r = rec(g, t.career);
  const out = [{ key: 'pd', name: 'Personal Development', rows: c.pd }, { key: 'service', name: 'Service Skills', rows: c.service }];
  for (const [id, a] of Object.entries(c.assign)) if (id === t.assign) out.push({ key: 'assign', name: a.name, rows: a.skills });
  if (c.adv && +g.ch.chars.EDU >= c.adv.min) out.push({ key: 'adv', name: `Advanced Education (EDU ${c.adv.min}+)`, rows: c.adv.t });
  if (c.officerTable && r.officer) out.push({ key: 'officer', name: 'Officer', rows: c.officerTable });
  if (g.licensed && isPhysician(g)) out.push({ key: 'lic', name: 'Licensed Physician', rows: LICENSED.table });
  return out;
}
export function skillRoll(g, key) {
  const tab = tables(g).find(x => x.key === key); const n = rollDie(g, '1D', `${tab.name} table`);
  const cell = tab.rows[n - 1]; g.term.skillRolls--; g.term.rolled.push({ table: tab.name, n, cell });
  return { n, cell, opts: options(cell) };
}
export function survival(g) {
  const t = g.term, a = career(t.career).assign[t.assign];
  const dm = g.dm.surv + (rec(g, t.career).survDM || 0); g.dm.surv = 0;
  let r = check(g, a.surv[0], a.surv[1], dm, 'Survival');
  if (t.ana) { const r2 = check(g, a.surv[0], a.surv[1], dm, 'Survival (second roll, anagathics)'); r = { ...r, ok: r.ok && r2.ok, second: r2 }; }   // Core p.49
  t.survived = r.ok; t.phase = r.ok ? 'event' : 'mishap';
  if (!r.ok) { if (career(t.career).prison) t.stay = true; else t.eject = true; }   // prisoners are never ejected (Core p.52)
  return r;
}
// Which table a mishap or event comes from (HR-12, docs/21): a house career always uses its SPICA table; a house
// assignment rolls 1D, 1-3 Core, 4-6 its own; a Core career with a CB1 career-wide table rolls 1-3 Core, 4-6 that
// table, or 4 that table and 5-6 the assignment's when both exist. `from`: 'core', a SPICA key, or unset to choose.
const d66 = () => rx('1D') * 10 + rx('1D');
export function spicaLink(g, cid, aid = g.term?.assign) {
  const c = career(cid); if (c.spica) return { key: c.spica, only: true };
  if (g.opts.spicaEvents === false) return null;
  const a = c.assign?.[aid]; const w = WIDE[cid];
  if (a?.spica) return { key: a.spica, only: false };   // a house assignment: its own table
  const al = activeLinks(g, cid, aid);
  if (al.length) return w ? { key: al, only: false, wide: w } : { key: al, only: false };
  return w ? { key: w, only: false } : null;
}
function pickTable(g, cid, from, what) {
  if (from) return from === 'core' ? null : from;
  const l = spicaLink(g, cid); if (!l) return null; if (l.only) return l.key;
  const name = k => [].concat(k).map(x => TABLES[x].name).join(' or ');
  const one = k => !Array.isArray(k) ? k : k.length === 1 ? k[0] : k[(rollDie(g, '1D', `${name(k)} (odd: ${TABLES[k[0]].name}, even: ${TABLES[k[1]].name})`) + 1) % 2];
  if (l.wide) { const n = rollDie(g, '1D', `Which ${what} table (1-3 Core, 4 ${TABLES[l.wide].name}, 5-6 ${name(l.key)})`); return n <= 3 ? null : n === 4 ? l.wide : one(l.key); }
  const n = rollDie(g, '1D', `Which ${what} table (1-3 Core, 4-6 ${name(l.key)})`); return n >= 4 ? one(l.key) : null;
}
export function rollMishap(g, cid = g.term.career, from) {
  if (from === 'core' && !career(cid).mishaps) from = undefined;   // a house career has no Core table
  const key = pickTable(g, cid, from, 'Mishap');
  if (key) { const T = TABLES[key]; const n = rollDie(g, T.mishapDie || '2D', `${T.name} Mishap`); return { n, e: T.mishaps[n], from: key, label: `${T.name} Mishap ${n} (${T.src})` }; }
  const n = rollDie(g, '1D', `${career(cid).name} Mishap`); return { n, e: career(cid).mishaps[n - 1], from: 'core', label: `Mishap ${n}` };
}
export function rollEvent(g, cid = g.term.career, from) {
  if (from === 'core' && !career(cid).events) from = undefined;   // a house career has no Core table
  const key = pickTable(g, cid, from, 'Event');
  if (key) { const T = TABLES[key]; const n = T.eventDie ? rollDie(g, T.eventDie, `${T.name} Event`) : d66(); if (!T.eventDie) say(g, `${T.name} Event: D66 = ${n}`, n); return { n, e: T.events[n], from: key, label: `${T.name} Event ${n} (${T.src})` }; }
  const n = rollDie(g, '2D', `${career(cid).name} Event`); return { n, e: career(cid).events[n], from: 'core', label: `Event ${n}` };
}
// Life Events: SPICA's two D66 tables (HR-12 point 6), or Core p.46 with the option off
export function rollLife(g) {
  if (g.opts.spicaLifeEvents === false) { const n = rollDie(g, '2D', 'Life Event'); return { n, e: K.LIFE[n], label: `Life Event ${n}` }; }
  const t = rollDie(g, '1D', 'Life Events table (1-3 table 1, 4-6 table 2)') <= 3 ? 1 : 2; const n = d66();
  say(g, `Life Events table ${t}: D66 = ${n}`, n);
  return { n, e: (t === 1 ? S.LIFE1 : S.LIFE2)[n], table: t, label: `Life Event ${n} (SPICA CB1 p.${t === 1 ? 12 : 13}, table ${t})` };
}
export function rollUnusual(g, which = null) {
  if (which === 'spica') which = g.opts.spicaLifeEvents === false ? null : rollDie(g, '1D', 'Unusual Events table (1-3 table 1, 4-6 table 2)') <= 3 ? 1 : 2;
  if (which === 1) { const n = rollDie(g, '2D', 'Unusual Event (table 1)'); return { n, e: S.UNUSUAL1[n], label: `Unusual Event ${n} (SPICA CB1 p.12)` }; }
  if (which === 2) { const n = rollDie(g, '1D', 'Unusual Event (table 2)'); return { n, e: S.UNUSUAL2[n], label: `Unusual Event ${n} (SPICA CB1 p.13)` }; }
  const n = rollDie(g, '1D', 'Unusual Event'); return { n, e: K.UNUSUAL[n], label: `Unusual Event ${n}` };
}
export function rollSub(g, key) { const s = K.SUBTABLES[key] || S.SUB[key] || CORE_SUB[key] || ASSIGN_SUB[key]; const n = rollDie(g, s.die, key); let e = s.rows[n]; if (typeof e === 'number') e = s.rows[e]; return { n, e }; }
// Radiation (Core p.81): SPICA results in tens of rads; negative for treatment
export function addRads(g, die, why, mult = 10) { const neg = die.startsWith('-'); const n = rollDie(g, die.replace('-', ''), why) * mult; g.rads = Math.max(0, (g.rads || 0) + (neg ? -n : n)); say(g, `Radiation ${neg ? '−' : '+'}${n} rads: ${g.rads} in all`, g.rads); return n; }

// Licensed Physicians (SPICA CB3 p.18 and p.36-37): a Scholar (Physician) may sit the exam once a term
export const LICENSED = { table: ['Admin', 'Advocate', 'Science', 'Leadership', 'Medic', 'Persuade'],
  ranks: ['Intern', '', 'Resident', '', 'Attending', '', 'Chief'], bonus: ['', 'Admin 1', '', 'Diplomat 1', '', 'Leadership 1', ''] };
export const isPhysician = g => g.term?.career === 'scholar' && g.term?.assign === 'physician';
export const canLicense = g => g.opts.spicaEvents !== false && isPhysician(g) && !g.licensed && !g.term.licTried;
// The exam takes the place of the term's advancement roll, as a commission does (Core p.19): advancement DMs apply,
// a pass ends the term's advancement, a fail still allows the advancement roll
export function licenseExam(g) {
  g.term.licTried = true; let res;
  if (g.dm.autoAdv) { g.dm.autoAdv = false; res = { ok: true, auto: true }; say(g, 'Medical licence: automatic', 0); }
  else res = check(g, 'Medic', 10, dmOf(g, 'EDU') + g.dm.adv, 'Medical licence exam (Medic, EDU, Difficult)');
  g.dm.adv = 0;
  if (res.ok) license(g); return res;
}
export function license(g) {
  if (g.licensed) return false; g.licensed = { lrank: 0 }; if (g.term) g.term.licensed = true;
  addChar(g, 'SOC', 1, 'Licensed Physician'); say(g, 'Licensed Physician: the title Doctor, licensed rank 0 (Intern)', 0); return true;
}
export function unlicense(g) { if (!g.licensed) return false; g.licensed = null; say(g, 'Medical licence revoked', 0); return true; }
export const licTitle = g => g.licensed ? (LICENSED.ranks[g.licensed.lrank] || `licensed rank ${g.licensed.lrank}`) : '';
// The Connections rule (Core p.19): up to two links, each with a different Traveller; both gain one skill of their
// choice, not Jack-of-All-Trades and not above level 3. Returns the other Traveller's record with its skill and a note.
export function applyLink(g, link, other) {
  const [name, spec = ''] = (link.skill || '').split('|');
  if (name && levelOf(g.ch, name, spec) < 3) gainSkill(g, name, spec, null, `connection with ${other?.name || 'another Traveller'}`);
  if (!other) return null;
  const o = JSON.parse(JSON.stringify(other)); const [on, os = ''] = (link.oskill || '').split('|');
  if (on && levelOf(o, on, os) < 3) gainSkill({ ch: o, log: [], opts: {}, terms: [] }, on, os, null, `connection with ${g.ch.name || 'a new Traveller'}`);
  o.notes = [o.notes, `Connection (Core p.19) with ${g.ch.name || 'a new Traveller'}${link.event ? ': ' + link.event : ''}`].filter(Boolean).join('\n');
  return o;
}
// Anagathics (Core p.49): start at the beginning of a career term on SOC 10+; a natural 2 means Prisoner this term
export const canStartAna = g => { const t = g.term; return !!t && t.kind === 'career' && !g.ana && !t.anaTried && !career(t.career).prison && ['basic', 'skills'].includes(t.phase) && !t.rolled.length; };
export const canStopAna = g => { const t = g.term; return !!t && !!g.ana && !t.anaStopped && ['basic', 'skills'].includes(t.phase) && !t.rolled.length; };
export function startAna(g) {
  const t = g.term; t.anaTried = true; const res = check(g, 'SOC', 10, 0, 'Obtaining anagathics');
  if (res.two) { rec(g, t.career).left = true; say(g, 'Caught obtaining anagathics: Prisoner this term', 2); beginTerm(g, 'prisoner', 'inmate', { how: 'caught obtaining anagathics' }); return { ...res, prison: true }; }
  if (res.ok) { g.ana = { from: t.n, terms: 0, free: 0 }; g.anaUsed = true; t.ana = true; }
  return res;
}
export function freeAna(g, why = 'anagathics supplied') {   // Assistant event 65: an employer supplies them for 1D terms
  const n = rollDie(g, '1D', 'Free anagathics, terms');
  if (g.ana) g.ana.free += n; else { g.ana = { from: g.term?.n || 0, terms: 0, free: n }; if (g.term) g.term.ana = true; }
  g.anaUsed = true; say(g, `${why}: free anagathics for ${n} term${n === 1 ? '' : 's'}`, n); return n;
}
export function stopAna(g) { g.ana = null; if (g.term) { g.term.anaStopped = true; g.term.ana = false; } say(g, 'Anagathics stopped: an ageing roll now (Core p.49)', 0); return ageing(g); }
// Commission (Core p.19): military, once unless SOC 9+, DM−1 per term after the first
export function canCommission(g) {
  const t = g.term, c = career(t.career), r = rec(g, t.career);
  if (!c.commission || r.officer) return false;
  return r.terms === 0 || +g.ch.chars.SOC >= 9;
}
export function commission(g, { pre = false } = {}) {
  const t = g.term, c = career(t.career), r = rec(g, t.career);
  let dm = -r.terms; let auto = false;
  if (pre) { dm = g.edu.kind === 'academy' ? 2 : g.edu.honours ? 2 : 0; auto = g.edu.kind === 'academy' && g.edu.honours; g.edu.usedComm = true; }
  if (g.dm.autoAdv) { auto = true; g.dm.autoAdv = false; }
  if (!pre) dm += g.dm.adv;
  const res = auto ? { ok: true, auto: true } : check(g, c.commission[0], c.commission[1], dm, `Commission${pre ? ' (before the first term)' : ''}`);
  if (!pre) g.dm.adv = 0;
  if (auto) say(g, 'Commission: automatic', 0);
  if (res.ok) { r.officer = true; r.rank = 1; t.commissioned = true; const b = rankBonus(g, t.career, t.assign, 1, true); return { ...res, bonus: b }; }
  return res;
}
export const rankBonus = (g, cid, aid, rank, officer) => K.rankTable(cid, aid, officer)[rank]?.[1] || '';
// Advancement (Core p.18-19): success +1 rank, its bonus and an extra skill roll; natural 12 must stay; total ≤ terms in career must leave
export function advance(g, { auto = false } = {}) {
  const t = g.term, c = career(t.career), r = rec(g, t.career), a = c.assign[t.assign];
  let res;
  if (auto || g.dm.autoAdv) { res = { ok: true, auto: true, nat: 0, total: 99 }; g.dm.autoAdv = false; say(g, 'Advancement: automatic', 0); }
  else res = check(g, a.adv[0], a.adv[1], g.dm.adv, 'Advancement');
  g.dm.adv = 0;
  if (c.prison) {   // Core p.52: released when the roll beats the Parole Threshold
    if (!res.auto && res.total > r.parole) { t.released = true; t.eject = true; }
  } else if (!res.auto) {
    if (res.nat === 12) t.mustStay = true;
    else if (res.total <= r.terms + 1) t.eject = true, t.outgrown = true;
  }
  let lic = '';   // a licensed physician also rises on the licensed track (SPICA CB3 p.36)
  if (res.ok && g.licensed && isPhysician(g) && g.licensed.lrank < 6) { g.licensed.lrank++; lic = LICENSED.bonus[g.licensed.lrank]; }
  if (res.ok && r.rank < 6) { r.rank++; t.skillRolls++; t.advanced = true; return { ...res, rank: r.rank, bonus: rankBonus(g, t.career, t.assign, r.rank, r.officer), lic }; }
  if (lic) return { ...res, lic };
  return res;
}
// Close the term: count it, age, set what happens next
export function closeTerm(g) {
  const t = g.term, r = rec(g, t.career);
  r.terms++; g.age += 4;
  if (!t.survived && !t.keepBenefit) r.lostTerm = (r.lostTerm || 0) + 1; else r.benefit++;
  t.rank = r.rank; t.officer = r.officer; t.ageAtEnd = g.age;
  if (t.ana && g.ana) {   // a term on anagathics: count it, and pay 1D × Cr25,000 unless supplied free
    g.ana.terms++;
    if (g.ana.free > 0) { g.ana.free--; say(g, `Anagathics supplied free (${g.ana.free} more term${g.ana.free === 1 ? '' : 's'})`, 0); }
    else { const cost = rollDie(g, '1D', 'Anagathics cost') * 25000; g.anaCost = (g.anaCost || 0) + cost; say(g, `Anagathics cost Cr${cost.toLocaleString()} this term, Cr${g.anaCost.toLocaleString()} in all`, cost); }
  }
  g.terms.push(t); g.term = null;
  if (t.eject && !t.stay && !t.mustStay) { r.left = true; r.ejected = !t.released && !t.outgrown; }
  for (const f of endHooks) f(g, t);
  return t;
}
// Other modules can act at the end of every term (looks-family.js ages height and mass)
const endHooks = [];
export const onTermEnd = f => { if (!endHooks.includes(f)) endHooks.push(f); };
export const needsAgeing = g => totalTerms(g) >= 4;
export const needsAgeingNow = g => totalTerms(g) + 1 >= 4;   // during a term: ageing from the end of the fourth term (Core p.48)
export function ageing(g) {
  const ana = g.ana && g.term?.ana ? g.ana.terms + 1 : 0;   // anagathics: + terms since starting them (Core p.49)
  const n = rollDie(g, '2D', 'Ageing'); const total = n - totalTerms(g) + ana;
  const row = K.ageingRow(total); say(g, `Ageing 2D ${n} − ${totalTerms(g)} terms${ana ? ` + ${ana} anagathics` : ''} = ${total}: ${row.t}`, total);
  return { n, total, row };
}
export function applyLosses(g, picks, why) {   // picks: [{ k, d }] with d negative
  for (const p of picks) addChar(g, p.k, p.d, why);
  const zero = K.CHAR_KEYS.some(k => +g.ch.chars[k] <= 0);
  if (zero && why.startsWith('ageing')) {   // ageing crisis (Core p.49)
    const cost = rx('1D') * 10000; g.crisis = true; g.debt += cost;
    for (const k of K.CHAR_KEYS) if (+g.ch.chars[k] <= 0) g.ch.chars[k] = 1;
    say(g, `Ageing crisis: medical care Cr${cost.toLocaleString()}, characteristics at 0 back to 1; every later qualification fails`, cost);
    return { crisis: true, cost };
  }
  return { crisis: false };
}
// Injury (Core p.49): returns the row; the player picks which characteristics
export function rollInjury(g, mode = 'roll') {
  if (g.opts.spicaInjury) return spicaInjury(g, mode);
  if (mode === 'severe') { say(g, 'Injury: severely injured (as a 2)', 2); return { n: 2, row: K.INJURY[2] }; }
  if (mode === 'twiceLow' || mode === 'twiceHigh') { const a = rx('1D'), b = rx('1D'); const n = mode === 'twiceLow' ? Math.min(a, b) : Math.max(a, b); say(g, `Injury twice (${a}, ${b}), take the ${mode === 'twiceLow' ? 'lower' : 'higher'}: ${n}`, n); return { n, row: K.INJURY[n] }; }
  const n = rollDie(g, '1D', 'Injury'); return { n, row: K.INJURY[n] };
}
// SPICA Injury table (CB2 p.5), 2D: "severely injured" is its row 3; radiation and trauma apply at once
function spicaInjury(g, mode) {
  let n;
  if (mode === 'severe') { n = 3; say(g, 'Injury (SPICA): severely injured, row 3', 3); }
  else if (mode === 'twiceLow' || mode === 'twiceHigh') { rollCtx = 'Injury (twice)'; const a = rx('2D'), b = rx('2D'); n = mode === 'twiceLow' ? Math.min(a, b) : Math.max(a, b); say(g, `Injury (SPICA) twice (${a}, ${b}), take the ${mode === 'twiceLow' ? 'lower' : 'higher'}: ${n}`, n); }
  else n = rollDie(g, '2D', 'Injury (SPICA)');
  n = Math.max(2, Math.min(12, n)); const row = SPICA_INJURY[n];
  if (row.rads) addRads(g, row.rads, 'Injury: radiation');
  if (row.hook) g.hooks.push({ text: row.hook, source: 'injury' });
  return { n, row };
}
export function injure(g, picks) {   // [{ k, d }]
  const cid = g.term?.career || g.cur; const r = cid ? rec(g, cid) : null;
  const pts = picks.reduce((t, p) => t + Math.abs(p.d), 0);
  for (const p of picks) addChar(g, p.k, p.d, 'injury');
  if (pts) g.injuries.push({ career: cid, rank: r?.rank || 0, points: pts, picks });
  g.injured = g.injured || pts > 0;
}

// ---------- pre-career education (Core p.16-17) ----------
export function eduEntry(g, kind, branch) {
  const n = totalTerms(g) + 1; if (n > 3) return { ok: false, why: 'only in the first three terms' };
  if (kind === 'uni') {
    const dm = (n === 2 ? -1 : n === 3 ? -2 : 0) + (+g.ch.chars.SOC >= 9 ? 1 : 0);
    return check(g, 'EDU', 6, dm, 'University entry');
  }
  const a = K.ACADEMY[branch]; const dm = n === 2 ? -2 : n === 3 ? -4 : 0;
  return check(g, a.c, a.t, dm, `${career(branch).name} academy entry`);
}
export function eduBegin(g, kind, branch = null) {
  g.edu = { kind, branch, term: totalTerms(g) + 1, graduated: false, honours: false, failed: false };
  g.term = { n: totalTerms(g) + 1, kind, career: kind === 'uni' ? 'university' : `${branch}-academy`, phase: 'eduSkills', fx: [] };
  say(g, `Term ${g.term.n}: ${kind === 'uni' ? 'University' : career(branch).name + ' academy'}`, g.term.n);
  if (kind === 'uni') addChar(g, 'EDU', 1, 'university');
  return g.term;
}
export function eduGraduate(g) {
  const e = g.edu; if (e.failed) { say(g, 'Graduation: not possible this term', 0); return { ok: false }; }
  if (e.kind === 'uni') { const r = check(g, 'INT', 6, 0, 'Graduation'); e.graduated = r.ok; e.honours = r.ok && r.total >= 10; return r; }
  const dm = (+g.ch.chars.END >= 8 ? 1 : 0) + (+g.ch.chars.SOC >= 8 ? 1 : 0);
  const r = check(g, 'INT', 7, dm, 'Graduation'); e.graduated = r.ok; e.honours = r.ok && r.total >= 11; e.autoEntry = r.ok || r.nat > 2;
  return r;
}
export function eduFinish(g) {
  const e = g.edu, t = g.term; g.age += 4; t.graduated = e.graduated; t.honours = e.honours; t.ageAtEnd = g.age;
  if (e.graduated) {
    addChar(g, 'EDU', 1, 'graduation');
    if (e.kind === 'uni') for (const s of e.uniSkills || []) gainSkill(g, s.name, s.spec, null, 'graduation');
    if (e.kind === 'academy' && e.honours) addChar(g, 'SOC', 1, 'graduation with honours');
  }
  g.terms.push(t); g.term = null;
  for (const f of endHooks) f(g, t);
}

// ---------- benefits (Core p.46-48) ----------
export function benefitRolls(g, cid) {
  const r = g.careers[cid]; if (!r || r.lostAll) return 0;
  return Math.max(0, r.benefit + K.RANK_BONUS(r.rank) - (r.taken || 0));
}
export function benefitDM(g, cid, kind) {
  const r = g.careers[cid]; let dm = r.rank >= 5 ? 1 : 0;
  if (g.licensed && cid === 'scholar' && r.assign === 'physician') dm++;   // SPICA CB3 p.18
  if (kind === 'cash' && levelOf(g.ch, 'Gambler') >= 1) dm++;
  return dm;
}
export function rollBenefit(g, cid, kind, extraDM = 0) {
  const c = career(cid), r = g.careers[cid];
  if (kind === 'cash' && g.cashRolls >= 3 && !(g.cashExtra > 0)) return { refused: 'Three Cash rolls in all careers already (Core p.46)' };
  const dm = benefitDM(g, cid, kind) + extraDM;
  if (g.opts.spicaAltBenefits && ALT_BENEFITS[cid]) return rollAltBenefit(g, cid, kind, dm);
  rollCtx = `${c.name} ${kind === 'cash' ? 'Cash' : 'Benefits'}`; const n = rx('1D'); const row = Math.min(7, Math.max(1, n + dm));
  r.taken = (r.taken || 0) + 1;
  if (kind === 'cash') { g.cashRolls++; const amt = c.cash[row - 1]; g.cash += amt; say(g, `${c.name} Cash: 1D ${n}${dm ? ` + ${dm}` : ''} = ${row}: Cr${amt.toLocaleString()}`, row); g.benefitsTaken.push({ career: cid, kind, row, text: `Cr${amt.toLocaleString()}` }); return { row, cash: amt }; }
  const cell = c.benefits[row - 1]; say(g, `${c.name} Benefits: 1D ${n}${dm ? ` + ${dm}` : ''} = ${row}: ${cell}`, row);
  g.benefitsTaken.push({ career: cid, kind, row, text: cell });
  return { row, cell, opts: benefitOptions(g, cell) };
}
// SPICA 2D tables (CB3 p.4-10): 2- nothing, 13+ Roll Twice (the roll comes back with one more; a Cash 13+ doesn't count
// towards the three Cash rolls, and the two it gives may go past them)
function rollAltBenefit(g, cid, kind, dm) {
  const c = career(cid), r = g.careers[cid], T = ALT_BENEFITS[cid];
  rollCtx = `${c.name} ${kind === 'cash' ? 'Cash' : 'Benefits'} (2D)`; const n = rx('2D'); const total = n + dm;
  const head = `${c.name} ${kind === 'cash' ? 'Cash' : 'Benefits'} (SPICA ${T.src}): 2D ${n}${dm ? ` ${dm > 0 ? '+' : '−'} ${Math.abs(dm)}` : ''} = ${total}`;
  r.taken = (r.taken || 0) + 1;
  if (total >= 13) { r.taken -= 2; if (kind === 'cash') g.cashExtra = (g.cashExtra || 0) + 2; say(g, `${head}: Roll Twice`, total); g.benefitsTaken.push({ career: cid, kind, row: total, text: 'Roll Twice' }); return { row: total, twice: true }; }
  if (kind === 'cash') {
    if (g.cashRolls >= 3) g.cashExtra--; g.cashRolls++;
    const amt = total <= 2 ? 0 : T.cash[total - 3]; g.cash += amt; say(g, `${head}: ${amt ? 'Cr' + amt.toLocaleString() : 'nothing'}`, total);
    g.benefitsTaken.push({ career: cid, kind, row: total, text: amt ? `Cr${amt.toLocaleString()}` : 'nothing' }); return { row: total, cash: amt };
  }
  const cell = total <= 2 ? 'None' : T.ben[total - 3]; say(g, `${head}: ${cell === 'None' ? 'nothing' : cell}`, total);
  g.benefitsTaken.push({ career: cid, kind, row: total, text: cell === 'None' ? 'nothing' : cell });
  return { row: total, cell, opts: cell === 'None' ? null : benefitOptions(g, cell) };
}
// A benefit cell as a list of choices, each a list of effects
export function benefitOptions(g, cell) {
  const one = s => {
    let m = s.match(/^(STR|DEX|END|INT|EDU|SOC) \+(\d)$/); if (m) return [{ kind: 'char', k: m[1], d: +m[2], label: s }];
    m = s.match(/^(Two|Five|1D|2D)? ?Ship Shares?$/i); if (m) return [{ kind: 'shares', n: m[1] === 'Two' ? 2 : m[1] === 'Five' ? 5 : m[1] || 1, label: s }];
    if (s === 'Holy Relic') return [{ kind: 'gear', name: 'Holy Relic (worth Cr1,000 × 1D, priceless to the faithful; SPICA CB1 p.15)', label: s }];
    if (s === 'Ally' || s === 'Contact') return [{ kind: 'conn', conn: s.toLowerCase(), label: `A${s === 'Ally' ? 'n' : ''} ${s}` }];
    if (s === 'TAS Membership' && g.gear.includes('TAS Membership')) return [{ kind: 'shares', n: 2, label: 'TAS Membership again: two Ship Shares' }];
    if (/^(Deception|Melee)/.test(s)) return options(s.replace(/, /g, ' or '));
    return [{ kind: 'gear', name: s, label: s + (g.gear.includes(s) ? ' (rolled again: see Core p.47-48)' : '') }];
  };
  if (/ and /.test(cell) && !/Persuade and Stealth/.test(cell)) return [cell.split(' and ').flatMap(one)];
  if (/Persuade and Stealth/.test(cell)) return [['Deception', 'Persuade', 'Stealth'].map(n => ({ kind: 'skill', name: n, spec: '', level: null, label: n }))];
  if (/Persuade or Stealth|Recon or Streetwise/.test(cell)) return one(cell).map(o => [o]);
  return cell.split(' or ').map(s => one(s.trim()));
}
export function applyBenefit(g, effects, why) {
  for (const e of effects) {
    if (e.kind === 'shares') { const n = typeof e.n === 'string' ? rx(e.n) : e.n; g.shares += n; say(g, `${n} Ship Share${n === 1 ? '' : 's'} (${why})`, n); }
    else if (e.kind === 'gear') g.gear.push(e.name);
    else applyOption(g, e, why);
  }
}
export function pension(g) {
  const last = g.terms.filter(t => t.kind === 'career').at(-1); if (!last) return 0;
  if (career(last.career).noPension || career(last.career).assign[last.assign]?.noPension) return 0;   // HR-12: Bounty Hunters and Companions get none
  return K.PENSION(careerTerms(g));
}
// Medical bills (Core p.49): the employer pays a share on 2D + rank
export function medicalBill(g, inj) {
  const grp = career(inj.career)?.medical || 'rough'; const n = rx('2D'); const t = n + inj.rank;
  const share = t >= 12 ? K.MEDICAL[grp][2] : t >= 8 ? K.MEDICAL[grp][1] : t >= 4 ? K.MEDICAL[grp][0] : 0;
  const cost = Math.round(inj.points * K.RESTORE_COST * (1 - share));
  say(g, `Medical bills: 2D ${n} + rank ${inj.rank} = ${t}: employer pays ${Math.round(share * 100)}%, you owe Cr${cost.toLocaleString()}`, t);
  return { share, cost };
}

// ---------- the finished record ----------
export function toRecord(g) {
  const ch = g.ch; const careers = g.terms.filter(t => t.kind === 'career');
  const byCareer = []; for (const t of careers) { const last = byCareer.at(-1); if (last && last.c === t.career && last.a === t.assign) last.n++; else byCareer.push({ c: t.career, a: t.assign, n: 1 }); }
  const cdesc = byCareer.map(x => `${career(x.c).name} (${career(x.c).assign[x.a]?.name}) ${x.n} term${x.n > 1 ? 's' : ''}`).join('; ');
  const last = careers.at(-1); const lr = last ? g.careers[last.career] : null;
  const title = last ? K.rankTitle(last.career, last.assign, lr.rank, lr.officer) : '';
  const conns = g.conns.map(c => ({ id: c.id, name: c.name, kind: c.kind === 'rivalOrEnemy' ? 'rival' : c.kind, affinity: 0, enmity: 0, power: 0, influence: 0, specials: [], notes: [c.note, c.source].filter(Boolean).join(' · ') }));
  const history = g.terms.map(t => t.kind === 'career' ? `Term ${t.n} (to ${t.ageAtEnd}): ${career(t.career).name}, ${career(t.career).assign[t.assign]?.name}${t.survived === false ? ', mishap' : ''}${t.advanced ? ', promoted' : ''}${t.commissioned ? ', commissioned' : ''}` : `Term ${t.n} (to ${t.ageAtEnd}): ${t.kind === 'uni' ? 'University' : 'Military academy'}${t.graduated ? (t.honours ? ', graduated with honours' : ', graduated') : ', did not graduate'}`);
  return {
    name: ch.name || 'New Traveller', species: ch.species, ancestry: ch.ancestry, age: g.age,
    homeworld: ch.homeworld ? `${ch.homeworld.name}${ch.homeworld.uwp ? ' ' + ch.homeworld.uwp : ''}` : '',
    careers: cdesc, rank: (title ? `${title} (rank ${lr.rank}${lr.officer ? ', officer' : ''})` : lr ? `Rank ${lr.rank}` : '') + (g.licensed ? `; Licensed Physician, ${licTitle(g)}` : ''),
    chars: { ...ch.chars }, dmg: { STR: 0, DEX: 0, END: 0 }, skills: ch.skills.map(s => ({ ...s })),
    weapons: [], armour: [], gear: g.gear.join('\n'), credits: Math.max(0, g.cash - (g.anaCost || 0)), pension: pension(g), debt: g.debt + Math.max(0, (g.anaCost || 0) - g.cash),
    notes: [ch.concept && `Concept: ${ch.concept}`, g.why && `Why travelling: ${g.why}`, g.shares ? `Ship Shares: ${g.shares}` : '', g.rads ? `Radiation exposure: ${g.rads} rads (Core p.81)` : '', g.anaCost ? `Anagathics cost Cr${g.anaCost.toLocaleString()}, paid from Cash benefits, any shortfall as debt (Core p.49)` : '', g.ana ? `Still taking anagathics (${g.ana.terms} term${g.ana.terms === 1 ? '' : 's'}): stopping means an ageing roll at once (Core p.49, p.115)` : '', g.licensed ? `Licensed Physician: may use the title Doctor (SPICA CB3 p.18), licensed rank ${g.licensed.lrank} ${licTitle(g)}` : '', 'Career history:', ...history, g.hooks.length ? 'Hooks: ' + g.hooks.map(h => h.text).join('; ') : ''].filter(Boolean).join('\n'),
    contacts: conns, contactsText: g.conns.map(c => `${c.kind}: ${c.name || '(unnamed)'}${c.note ? ' – ' + c.note : ''}`).join('\n'),
    augments: '', shipShares: g.shares, hooks: g.hooks, terms: g.terms.map(t => ({ ...t })),
    homeworldRef: ch.homeworld?.hex || null, gender: ch.gender || '', concept: ch.concept || '',
    creation: { status: 'done', finishedAt: Date.now(), options: g.opts, log: g.log },
  };
}
