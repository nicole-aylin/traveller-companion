// Random names for star systems and bodies, NPCs and ships (docs/01-architecture.md "Names").
// The lists live in the campaign database (collection `names`, documents `system`, `npc`, `ship`).
// names-data.js holds the defaults, built from campaign/NAMES_*.md, which seed the database.
import * as store from './store.js';
import { NAME_DEFAULTS } from './names-data.js';
import { parseUWP } from './rules.js';

export const KINDS = ['system', 'npc', 'ship'];
export const KIND_LABEL = { system: 'Star system', npc: 'NPC', ship: 'Ship' };

// ---------- Lists ----------
const valid = (kind, d) => !!d && (kind === 'system' ? Array.isArray(d.categories)
  : kind === 'npc' ? Array.isArray(d.cultures) : d.lists && typeof d.lists === 'object' && d.tables && typeof d.tables === 'object');
// The lists in use: the database copy, or the defaults until it arrives (or if it is damaged)
export const lists = kind => { const d = store.get('names', kind); return valid(kind, d) ? d : NAME_DEFAULTS[kind]; };
export const fromDatabase = kind => valid(kind, store.get('names', kind));

// Put the default lists in the database the first time it's opened (once per kind per session)
const seeded = new Set();
export function seedDefaults() {
  const st = store.status;
  if (st.mode === 'loading' || !st.loaded.has('names')) return;
  for (const k of KINDS) {
    if (seeded.has(k) || store.get('names', k)) continue;
    seeded.add(k);
    store.seed('names', store.thaw(NAME_DEFAULTS[k])).then(done => { if (!done) seeded.delete(k); });
  }
}
export const resetDefaults = kind => store.put('names', store.thaw(NAME_DEFAULTS[kind]), 0);

// ---------- Preferences and retired names (meta/names) ----------
export const DEFAULTS = {
  system: { categories: null, builder: 0.25, fit: true },
  npc: { gender: 'any', mix: 'mixed', cultures: null, double: 0.1, nickname: 0 },
  ship: { type: 'any', tables: 0.3 },
};
const meta = () => store.get('meta', 'names') || { id: 'names', retired: [], prefs: {} };
export const prefs = kind => ({ ...DEFAULTS[kind], ...(meta().prefs?.[kind] || {}) });
export function setPref(kind, key, val) {
  const m = store.thaw(meta()); m.id = 'names'; m.prefs = m.prefs || {};
  m.prefs[kind] = { ...(m.prefs[kind] || {}), [key]: val };
  store.put('meta', m, 0);
}
export const retired = () => meta().retired || [];
function setRetired(list) { const m = store.thaw(meta()); m.id = 'names'; m.retired = list; store.put('meta', m, 0); }
export const retire = name => { if (!retired().some(x => x.toLowerCase() === name.toLowerCase())) setRetired([...retired(), name]); };
export const unretire = name => setRetired(retired().filter(x => x !== name));
export const clearRetired = () => setRetired([]);

// ---------- Names in use ----------
export function usedSet(kind) {
  const s = new Set(); const add = n => { if (n) s.add(String(n).trim().toLowerCase()); };
  const bodies = sys => (sys?.worlds || []).forEach(w => { add(w.name); (w.moons || []).forEach(m => add(m.name)); });
  if (kind === 'system') {
    for (const x of store.all('systems')) { add(x.name); bodies(x.wbh); }
    for (const d of store.all('drafts')) { add(d.name); bodies(d.sys); }
  } else if (kind === 'npc') {
    for (const c of store.all('chars')) { add(c.name); (Array.isArray(c.contacts) ? c.contacts : []).forEach(x => add(x?.name)); }
  } else if (kind === 'ship') for (const x of store.all('ships')) add(x.name);
  retired().forEach(add);
  return s;
}

// ---------- Random helpers (tests may swap the source) ----------
let R = Math.random;
export const setRandom = f => { R = f || Math.random; };
const pick = a => a[Math.floor(R() * a.length)];
function wpick(pairs) {
  const tot = pairs.reduce((n, [, w]) => n + Math.max(0, w), 0);
  if (tot <= 0) return null;
  let x = R() * tot;
  for (const [v, w] of pairs) { x -= Math.max(0, w); if (x < 0) return v; }
  return pairs.at(-1)[0];
}
const roman = n => { let s = ''; for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; };
const TRIES = 50;

// Draw until a name is free; then the fallbacks; then a Roman numeral on the last name made.
function drawFree(taken, tries) {
  let last = null;
  for (const [fn, n] of tries) for (let i = 0; i < n; i++) {
    const r = fn(); if (!r || !r.text) continue;
    last = r; if (!taken.has(r.text.toLowerCase())) return r;
  }
  const base = last || { text: 'Unnamed', source: 'fallback' };
  for (let k = 2; ; k++) { const t = `${base.text} ${roman(k)}`; if (!taken.has(t.toLowerCase())) return { ...base, text: t, source: base.source + ' +numeral' }; }
}

// ---------- Star systems ----------
// Category weights: length of each ticked category, times the fit multipliers (house)
export function systemWeights(ctx, p = prefs('system'), d = lists('system')) {
  const cats = d.categories.filter(c => c.names?.length && (!p.categories || p.categories.includes(c.key)));
  const plain = cats.map(c => [c, c.names.length]);
  const u = p.fit && ctx?.uwp ? parseUWP(ctx.uwp) : null;
  if (!u || u.pop == null) return plain;
  const mult = Object.fromEntries(cats.map(c => [c.key, 1]));
  const times = (k, f) => { if (k in mult) mult[k] *= f; };
  if (u.pop === 0) for (const k in mult) mult[k] *= k === 'catalogue' ? 4 : 0.5;
  else if (u.pop <= 5) { times('explorer', 2); times('descriptive', 2); }
  else if (u.pop >= 9) { times('classical', 2); times('colonial', 2); times('catalogue', 0); }
  if (u.gov === 13) times('virtue', 4);
  if (ctx.zone === 'A' || ctx.zone === 'R') times('descriptive', 2);
  const fit = cats.map(c => [c, c.names.length * mult[c.key]]);
  return fit.some(([, w]) => w > 0) ? fit : plain;
}
export function buildSystemName(d = lists('system'), modChance = 0.3) {
  if (!d.roots?.length || !d.suffixes?.length) return null;
  const root = pick(d.roots); let suf = pick(d.suffixes).replace(/^-/, '');
  if (root && suf && root.at(-1).toLowerCase() === suf[0].toLowerCase() && /[aeiou]/i.test(suf[0])) suf = suf.slice(1);
  let text = root + suf;
  if (d.modifiers?.length && R() < modChance) text = pick(d.modifiers).replace('___', text);
  return { text, kind: 'system', source: 'builder' };
}
export function systemName(ctx = null, taken = usedSet('system')) {
  const p = prefs('system'), d = lists('system'), w = systemWeights(ctx, p, d);
  const fromList = () => { const c = wpick(w); return c ? { text: pick(c.names), kind: 'system', source: 'list:' + c.key } : null; };
  const either = () => (R() < p.builder || !w.length ? buildSystemName(d) : fromList());
  return drawFree(taken, [[either, TRIES], [() => buildSystemName(d), TRIES], [fromList, TRIES]]);
}

// ---------- NPCs ----------
export function npcName(over = {}, taken = usedSet('npc')) {
  const p = { ...prefs('npc'), ...over }, d = lists('npc');
  let cults = d.cultures.filter(c => !p.cultures || p.cultures.includes(c.key));
  if (!cults.length) cults = d.cultures;
  const one = (forceDouble = false) => {
    let g = p.gender === 'any' ? wpick([['male', 45], ['female', 45], ['neutral', 10]]) : p.gender;
    if (g === 'neutral' && !d.neutral?.length) g = 'male';
    let fc = null, first;
    if (g === 'neutral') first = pick(d.neutral);
    else { const ok = cults.filter(c => c[g]?.length); fc = pick(ok.length ? ok : cults); first = pick(fc[g] || fc.male); }
    const sc = p.mix === 'matched' && fc ? fc : pick(cults);
    let sur = pick(sc.surnames), used = [fc ? fc.key : 'neutral', sc.key];
    if ((forceDouble || R() < p.double) && !/[- ]/.test(sur)) {
      const others = cults.filter(c => c !== sc && c.surnames?.length);
      const c2 = pick(others.length ? others : cults); const s2 = pick(c2.surnames);
      if (s2 && s2 !== sur) { sur = `${sur}-${s2}`; used.push(c2.key); }
    }
    const nick = p.nickname > 0 && d.nicknames?.length && R() < p.nickname ? pick(d.nicknames) : null;
    const text = nick ? `${first} "${nick}" ${sur}` : `${first} ${sur}`;
    return { text, plain: `${first} ${sur}`, kind: 'npc', source: 'npc:' + used.join('+') + (nick ? ' +nickname' : '') };
  };
  // a name with a nickname is also used if its plain form is
  const t = { has: k => taken.has(k) || false };
  const free = fn => () => { const r = fn(); return r && taken.has(r.plain.toLowerCase()) ? { ...r, text: r.plain } : r; };
  return drawFree(t, [[free(() => one()), TRIES], [free(() => one(true)), TRIES * 2]]);
}

// ---------- Ships ----------
export const SHIP_TYPES = [
  ['any', 'Any'], ['merchant', 'Merchant'], ['corporate', 'Corporate'], ['scout', 'Scout'],
  ['naval', 'Naval'], ['yacht', 'Yacht'], ['pirate', 'Pirate'], ['religious', 'Religious'],
];
const PIRATE = [['pirateFearsome', 50], ['pirateMocking', 30], ['transponder', 20]];
const ANY = [['merchant', 30], ['scout', 15], ['corporate', 15], ['naval', 10], ['yacht', 10], ['religious', 10], ['pirate', 10]];
const PREFIX = { merchant: 'IMS', corporate: 'IMS', religious: 'IMS', scout: 'ISS', naval: 'INS', yacht: 'PS', pirate: '', pirateFearsome: '', pirateMocking: '', transponder: '', any: 'IMS' };
export const LIST_LABEL = { merchant: 'Free traders and merchants', corporate: 'Liners and corporate', scout: 'Scouts and survey', naval: 'Naval and military', yacht: 'Yachts and private', pirateFearsome: 'Pirates: fearsome', pirateMocking: 'Pirates: mocking', transponder: 'Pirates: bland transponder names', religious: 'Religious, ideological and odd' };
export const TABLE_LABEL = { adjective: 'Adjectives', noun: 'Nouns', possessive: 'Possessives', ofThe: '"of the ___" endings' };
const PATTERNS = [['an', 50], ['pn', 30], ['no', 15], ['ano', 5]];
const d66 = () => { const t = 1 + Math.floor(R() * 6), u = 1 + Math.floor(R() * 6); return { roll: t * 10 + u, i: (t - 1) * 6 + (u - 1) }; };

export function shipTableName(d = lists('ship')) {
  const T = d.tables || {};
  const need = { an: ['adjective', 'noun'], pn: ['possessive', 'noun'], no: ['noun', 'ofThe'], ano: ['adjective', 'noun', 'ofThe'] };
  const pat = wpick(PATTERNS.filter(([k]) => need[k].every(t => T[t]?.length === 36)));
  if (!pat) return null;
  const rolls = need[pat].map(t => { const r = d66(); return { t, r: r.roll, v: T[t][r.i] }; });
  if (rolls.some(x => !x.v)) return null;
  return { text: rolls.map(x => x.v).join(' '), kind: 'ship', source: 'ship:table ' + rolls.map(x => x.r).join('+') };
}
// The list a type draws from (pirate and any pick one of several)
function shipListKey(type) {
  const t = type === 'any' ? wpick(ANY) : type;
  return t === 'pirate' ? wpick(PIRATE) : t;
}
export function shipName(over = {}, taken = usedSet('ship')) {
  const p = { ...prefs('ship'), ...over }, d = lists('ship');
  const type = SHIP_TYPES.some(([k]) => k === p.type) ? p.type : 'any';
  const typePrefix = PREFIX[type] ?? 'IMS';
  const fromList = () => { const k = shipListKey(type); const a = d.lists?.[k]; return a?.length ? { text: pick(a), kind: 'ship', source: 'list:' + k, prefix: PREFIX[k] ?? typePrefix } : null; };
  const fromTables = () => { const r = shipTableName(d); return r && { ...r, prefix: typePrefix }; };
  const either = () => (R() < p.tables ? fromTables() : fromList() || fromTables());
  return drawFree(taken, [[either, TRIES], [fromTables, TRIES], [fromList, TRIES]]);
}

// ---------- Suggestions: n different names, none in use or already shown ----------
export function suggest(kind, n = 6, { ctx = null, over = {}, exclude = [] } = {}) {
  const base = usedSet(kind);
  const taken = { has: k => base.has(k) || seen.has(k) };
  const seen = new Set(exclude.map(x => x.toLowerCase()));
  const out = [];
  for (let i = 0; i < n; i++) {
    const r = kind === 'system' ? systemName(ctx, taken) : kind === 'npc' ? npcName(over, taken) : shipName(over, taken);
    seen.add(r.text.toLowerCase()); out.push(r);
  }
  return out;
}
