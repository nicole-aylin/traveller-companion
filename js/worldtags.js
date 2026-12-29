// World tags (campaign/WORLD_TAGS.md, ruling R-10): two tags per mainworld, one from Table A (Society and Power)
// and one from Table B (World and Wonders), each rolled on d66.
// A tag may never contradict what world generation has already decided. Each tag has hard rules (a clash:
// the tag is rerolled) and soft ones (its usual fit: shown, never enforced). The hard rules come from the
// numbers in each tag's Fits line: government, population, law, starport, tech level, atmosphere and
// hydrographics. Government lists are always hard. "Often", "any" and "strongest with" clauses and the
// trade-code clauses are soft. With WBH detail, native life and tidal lock are checked too.
// House rule HR-20 (humans only) changes how two tags are read: see NOTES.
import { WORLD_TAGS } from './worldtags-data.js';
import { parseUWP, tradeCodes, ehex } from './rules.js';
import { d66 } from './dice.js';

const G = (...g) => f => g.includes(f.gov) ? null : `needs Government ${g.map(ehex).join(', ')} (this world is ${ehex(f.gov)})`;
const POP = (lo, hi = 15) => f => f.pop >= lo && f.pop <= hi ? null : `needs Population ${hi >= 15 ? ehex(lo) + '+' : lo === 0 ? ehex(hi) + ' or less' : ehex(lo) + '–' + ehex(hi)} (this world is ${ehex(f.pop)})`;
const LAW = (lo, hi = 20) => f => f.law >= lo && f.law <= hi ? null : `needs Law ${hi >= 20 ? lo + '+' : lo + '–' + hi} (this world is ${ehex(f.law)})`;
const PORT = (...p) => f => p.includes(f.port) ? null : `needs Starport ${p.join(', ')} (this world is ${f.port})`;
const TL = (lo, hi = 33) => f => f.tl >= lo && f.tl <= hi ? null : `needs TL ${hi >= 33 ? lo + '+' : lo + '–' + hi} (this world is TL${f.tl})`;
const ATM = (txt, test) => f => test(f.atm) ? null : `needs Atmosphere ${txt} (this world is ${ehex(f.atm)})`;
const HYD = (txt, test) => f => test(f.hyd) ? null : `needs Hydrographics ${txt} (this world is ${ehex(f.hyd)})`;
const CODE = (...c) => f => c.some(x => f.codes.includes(x)) ? null : `usually ${c.join(' or ')}`;
const SOFT = (txt, test) => f => test(f) ? null : txt;
// WBH detail: only checked when the world has it
const LIFE = f => f.biomass == null || f.biomass > 0 ? null : 'the WBH gave this world no native life (biomass 0)';
const LOCKED = f => f.locked == null || f.locked === 'star' ? null : 'the WBH did not lock this world to its star';
const people = f => f.pop >= 1 ? null : 'nobody lives here (Population 0)';

// hard: a contradiction. soft: outside the usual fit.
const RULES = {
  A11: { hard: [G(1, 6, 3), POP(0, 6)], soft: [CODE('Ag', 'Ni')] },
  A12: { hard: [G(7), POP(7)] },
  A13: { hard: [G(8, 9), LAW(7)], soft: [CODE('Hi')] },
  A14: { hard: [G(6)] },
  A15: { hard: [G(10, 12), LAW(6)] },
  A16: { hard: [G(7, 0)] },
  A21: { hard: [G(1), POP(0, 5)], soft: [CODE('In', 'Ni', 'Po')] },
  A22: { hard: [G(11, 15, 10), LAW(7)] },
  A23: { hard: [G(3, 7, 0)] },
  A24: { hard: [G(3, 1, 15), LAW(6)], soft: [CODE('Po', 'In')] },
  A25: { hard: [G(3, 12, 15), POP(6)], soft: [CODE('Ri')] },
  A26: {},
  A31: { hard: [PORT('A', 'B')] },
  A32: { hard: [G(5, 3, 11)] },
  A33: { hard: [PORT('A', 'B'), LAW(0, 3), G(0, 1, 2)] },
  A34: { hard: [G(3, 5, 13, 14), LAW(6), POP(6)] },
  A35: { hard: [PORT('D', 'E', 'X'), LAW(8)], soft: [CODE('Lo', 'Ni')] },
  A36: { hard: [G(15, 13, 10), LAW(9)] },
  A41: { hard: [PORT('A', 'B')] },
  A42: { hard: [LAW(0, 4), PORT('B', 'C')] },
  A43: { hard: [G(6)] },
  A44: { hard: [PORT('C', 'D', 'E'), LAW(0, 2)] },
  A45: {},
  A46: { hard: [G(15, 10, 11, 13), LAW(8)] },
  A51: { hard: [G(13, 14), LAW(6)] },
  A52: { hard: [POP(6)], soft: [SOFT('strongest with Government 3, 5 or C', f => [3, 5, 12].includes(f.gov))] },
  A53: { hard: [POP(8)], soft: [CODE('In', 'Hi')] },
  A54: { hard: [LAW(7), PORT('B', 'C')] },
  A55: {},
  A56: { hard: [POP(7), G(1, 2, 3, 4)], soft: [CODE('In')] },
  A61: { hard: [PORT('A', 'B')], soft: [SOFT('usually a local TL well below the starport', f => f.tl <= 9)] },
  A62: { hard: [G(15, 9, 10), LAW(9), TL(9)] },
  A63: { hard: [G(5, 9, 4)], soft: [CODE('Ht')] },
  A64: { hard: [PORT('A', 'B', 'C')], soft: [CODE('In', 'Ag', 'Ri')] },
  A65: { hard: [G(2, 4, 5), POP(0, 6)] },
  A66: {},
  B11: { soft: [SOFT('as the only settlement, usually Population 0–3', f => f.pop <= 3)] },
  B12: { soft: [CODE('Ba', 'Va', 'Lo')] },
  B13: { soft: [SOFT('usually a hostile atmosphere (A+) or an extreme size', f => f.atm >= 10 || f.size <= 2 || f.size >= 10)] },
  B14: {},
  B15: { soft: [SOFT('usually TL 12+ (lower for a relic intelligence)', f => f.tl >= 12)] },
  B16: { soft: [SOFT('usually a tainted atmosphere (4, 7 or 9)', f => [4, 7, 9].includes(f.atm)), CODE('Po')] },
  B21: { hard: [ATM('5–9', a => a >= 5 && a <= 9), HYD('3+', h => h >= 3), LIFE] },
  B22: { hard: [TL(11)], soft: [CODE('Ht')] },
  B23: {},
  B24: { hard: [ATM('4–9', a => a >= 4 && a <= 9), HYD('2+', h => h >= 2), LIFE], soft: [CODE('Ag', 'Ga')] },
  B25: { hard: [ATM('2+ (weather needs air)', a => a >= 2)], soft: [SOFT('usually a dense or exotic atmosphere (8, 9, A–C, D)', f => [8, 9, 10, 11, 12, 13].includes(f.atm))] },
  B26: { soft: [SOFT('usually a thin or tainted atmosphere (2, 3, 4 or 7) and low Hydrographics', f => [2, 3, 4, 7].includes(f.atm))] },
  B31: { hard: [ATM('4–9', a => a >= 4 && a <= 9)], soft: [PORT('D', 'E', 'X')] }, // read as a lost human colony (HR-20, NOTES)
  B32: { hard: [TL(8), ATM('8, 9, A or D, or a water world', a => [8, 9, 10, 13].includes(a)), ] },
  B33: {},
  B34: { hard: [f => f.size >= 1 ? null : 'needs a solid world (Size 1+)'], soft: [SOFT('usually a large world', f => f.size >= 8)] },
  B35: { soft: [CODE('As', 'Ba', 'Ni', 'Po')] },
  B36: { hard: [POP(8), TL(10)], soft: [CODE('In', 'Hi')] },
  B41: {},
  B42: {},
  B43: { hard: [TL(0, 7)] },
  B44: { soft: [SOFT('usually TL 12+ (or a natural source)', f => f.tl >= 12), CODE('Ri', 'Ht')] },
  B45: { hard: [POP(3, 6), G(0, 2, 3)], soft: [CODE('Lt', 'Po')] },
  B46: { hard: [HYD('9 or A', h => h >= 9)] },
  B51: { soft: [CODE('Ri', 'Ga')] },
  B52: {},
  B53: { hard: [G(6, 15), PORT('E', 'X')], soft: [SOFT('usually a high Law level', f => f.law >= 7)] },
  B54: { hard: [TL(11)], soft: [CODE('In', 'Ri')] },
  B55: {},
  B56: { hard: [PORT('A', 'B'), TL(10)], soft: [CODE('In')] },
  B61: { hard: [LOCKED] },
  B62: { hard: [POP(0, 2)] },
  B63: { hard: [f => f.atm <= 4 || f.atm === 7 || f.atm >= 9 || f.codes.includes('Ic') || (f.temp != null && (f.temp < 250 || f.temp > 330)) ? null : `needs a surface people avoid (Atmosphere 0–4, 7, 9+ or extreme temperature; this world is Atmosphere ${ehex(f.atm)})`], soft: [CODE('Ic', 'Va')] },
  B64: {},
  B65: { hard: [POP(1, 4), LAW(0, 3), PORT('D', 'E')] },
  B66: {},
};
// Floating Cities: Atmosphere 8, 9, A or D, or a water world (Hyd A)
RULES.B32.hard[1] = f => [8, 9, 10, 13].includes(f.atm) || f.hyd >= 10 ? null : `needs Atmosphere 8, 9, A or D, or a water world (this world is Atmosphere ${ehex(f.atm)}, Hydrographics ${ehex(f.hyd)})`;
// How this campaign reads a tag (shown with it and given to Ask Claude)
export const NOTES = {
  B31: 'House rule HR-20 (humans only): the natives are a lost colony of humans, cut off for thousands of years and usually at a much lower tech level. How they came here, and what they remember of it, is fixed by the referee or the oracle the first time it matters.',
  A45: 'House rule HR-20: psionics are very rare, so the divide is about rumoured psions and the law, not a population of them.',
};
// Every Table A tag describes a society, so it needs people
for (const k of Object.keys(RULES)) if (k[0] === 'A') RULES[k].hard = [people, ...(RULES[k].hard || [])];

export const TAGS = WORLD_TAGS.map(t => ({ ...t, table: t.key[0], d66: +t.key.slice(1), hard: RULES[t.key]?.hard || [], soft: RULES[t.key]?.soft || [] }));
export const TAG = Object.fromEntries(TAGS.map(t => [t.key, t]));
export const TABLES = { A: 'Society and Power', B: 'World and Wonders' };

// The facts a tag is checked against. u: parsed UWP; mw: WBH mainworld detail (optional)
export function factsOf(u, { codes, zone, mw } = {}) {
  if (!u) return null;
  return { port: u.port, size: u.size, atm: u.atm, hyd: u.hyd, pop: u.pop, gov: u.gov, law: u.law, tl: u.tl, codes: codes || tradeCodes(u), zone: zone || '',
    biomass: mw?.biomass ?? null, sophonts: mw?.biomass != null ? (mw.sophonts || 'None') : null, locked: mw?.temp != null ? (mw.locked || 'none') : null, temp: mw?.temp ?? null };
}
export const systemFacts = s => factsOf(parseUWP(s?.uwp), { codes: s?.codes, zone: s?.zone, mw: s?.wbh?.mw });

export function check(key, f) {
  const t = TAG[key]; if (!t || !f) return { hard: [], soft: [] };
  return { hard: t.hard.map(r => r(f)).filter(Boolean), soft: t.soft.map(r => r(f)).filter(Boolean) };
}
export const fits = (key, f) => !check(key, f).hard.length;
export const allowed = (table, f) => TAGS.filter(t => t.table === table && fits(t.key, f));

// Roll one tag on a table: d66, rerolling any result that clashes. After 30 clashes, pick evenly from the tags that fit.
export function rollTag(table, f, L = [], not = []) {
  if (table === 'A' && f.pop < 1) { L.push('Table A (Society and Power): no tag, nobody lives here'); return null; }
  const ok = allowed(table, f).filter(t => !not.includes(t.key));
  if (!ok.length) { L.push(`Table ${table}: no tag fits this world`); return null; }
  const clashes = [];
  for (let i = 0; i < 30; i++) {
    const r = d66().value; const key = table + r;
    if (not.includes(key)) { clashes.push(`${r} ${TAG[key].name} (already taken)`); continue; }
    const c = check(key, f).hard;
    if (!c.length) { L.push(`Table ${table} (${TABLES[table]}) d66=${r}: ${TAG[key].name}${clashes.length ? ` (rerolled ${clashes.join('; ')})` : ''}`); return { key, roll: r, rerolls: clashes.length }; }
    clashes.push(`${r} ${TAG[key].name}: ${c[0]}`);
  }
  const t = ok[Math.floor(Math.random() * ok.length)];
  L.push(`Table ${table}: 30 rolls clashed, so ${t.name} was picked from the ${ok.length} tags that fit`);
  return { key: t.key, roll: t.d66, rerolls: clashes.length };
}
export function rollTags(f, L = []) {
  if (!f) return [];
  return ['A', 'B'].map(tb => rollTag(tb, f, L)).filter(Boolean);
}
// Keep the tags that still fit; reroll any that now clash (after an edit to the UWP). Returns the changes made.
// A clashing tag with no fitting replacement is dropped.
export function repair(tags, f, L = []) {
  const out = []; const changed = [];
  for (const tb of ['A', 'B']) {
    const cur = (tags || []).find(t => t.key[0] === tb);
    if (!cur) continue; // a table left empty stays empty (the referee removed it, or nobody lives here)
    if (fits(cur.key, f)) { out.push(cur); continue; }
    const n = rollTag(tb, f, L);
    changed.push({ table: tb, from: cur.key, to: n?.key || null });
    if (n) out.push(n);
  }
  return { tags: out, changed };
}
export const clashes = (tags, f) => (tags || []).map(t => ({ t, c: check(t.key, f).hard })).filter(x => x.c.length);

// One line per tag for the Ask Claude context and logs
export function describe(tags) {
  return (tags || []).map(x => { const t = TAG[x.key]; return t ? `${t.name} (Table ${t.table} ${t.d66}): ${t.desc}${NOTES[x.key] ? ' ' + NOTES[x.key] : ''}` : ''; }).filter(Boolean);
}
export function claudeContext(s) {
  const d = describe(s?.worldTags);
  return d.length ? `World tags (campaign/WORLD_TAGS.md): ${d.join(' | ')}` : '';
}
