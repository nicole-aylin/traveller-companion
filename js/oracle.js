// The oracle (house rule HR-17; app/docs/26-play-aids.md §3): the Mythic GM Emulator's Fate Chart, random events
// and scene check, with Solo's NPC Reactions and Colourful Locals for the "who". Rules only; the UI is oracle-ui.js.
import * as store from './store.js';
import { now } from './campaign.js';
import { adventure, threads } from './missions.js';

export const d100 = () => 1 + Math.floor(Math.random() * 100);
export const d10 = () => 1 + Math.floor(Math.random() * 10);

// The tables themselves (Mythic p.49-50: odds, Fate Chart, Event Focus, Event Meaning; Solo p.38: NPC Reactions,
// Colourful Locals) are published books, so they live only in the campaign database (meta/oracleTables), never in
// this code: the referee imports them from campaign/data/oracle-tables.json (Campaign settings, "Import data file").
const validTables = d => !!(d && Array.isArray(d.odds) && Array.isArray(d.chart) && d.bands && Array.isArray(d.focus) && Array.isArray(d.action) && Array.isArray(d.subject));
const EMPTY = { odds: [], chart: [], bands: {}, focus: [], action: [], subject: [], reactions: [], reactionDMs: [], locals: {} };
export const tables = () => { const d = store.get('meta', 'oracleTables'); return validTables(d) ? d : EMPTY; };
export const hasTables = () => validTables(store.get('meta', 'oracleTables'));
export const isTablesFile = f => f?.kind === 'oracle-tables' && validTables(f);
export function importTables(file) {
  if (!isTablesFile(file)) throw new Error('This file is not the oracle tables (oracle-tables.json).');
  const { kind, odds, chart, bands, focus, action, subject, reactions = [], reactionDMs = [], locals = {}, v = 1 } = file;
  store.put('meta', { id: 'oracleTables', kind, v, odds, chart, bands, focus, action, subject, reactions, reactionDMs, locals, importedAt: new Date().toISOString() }, 0);
  return { odds: odds.length, action: action.length, subject: subject.length, locals: Object.keys(locals).length };
}

// Fate Chart: chart[odds][chaos − 1] is the chance; bands[chance] the exceptional-yes ceiling and exceptional-no floor (0 = none)
export function cell(odds, chaos) {
  const c = Math.min(9, Math.max(1, +chaos || 5)); const t = tables();
  const chance = t.chart[odds]?.[c - 1]; if (chance == null) return null;
  const [exYes, exNo] = t.bands[String(chance)] || [0, 0];
  return { chance, exYes, exNo };
}
// Roll on the Fate Chart. A double (11 … 99) whose digit is ≤ the Chaos Factor is also a random event (Mythic p.13).
export function fate(odds, chaos, roll = d100()) {
  const x = cell(odds, chaos); if (!x) return null;
  const { chance, exYes, exNo } = x;
  const yes = roll <= chance;
  const exceptional = yes ? roll <= exYes : exNo > 0 && roll >= exNo;
  const dbl = roll < 100 && roll % 11 === 0 && roll / 11 <= chaos;
  const answer = yes ? (exceptional ? 'Exceptional yes' : 'Yes') : (exceptional ? 'Exceptional no' : 'No');
  return { odds, oddsName: tables().odds[odds], chaos, roll, chance, exYes, exNo, yes, exceptional, answer, event: dbl };
}
// Event Focus: [max roll, name, hint]
export const focusOf = r => tables().focus.find(([max]) => r <= max);
// Mythic's "Magic" read for this setting (interpretation OR1): kept as rolled, with a Traveller reading beside it
export const SUBJECT_NOTE = { Magic: 'read as psionics or strange technology (HR-20: psionics very rare)', Portals: 'read as jump points, doors or airlocks' };

const pick = a => (a.length ? a[Math.floor(Math.random() * a.length)] : null);
// A random event: focus, then meaning. Who or what it is about comes from the Characters and Threads lists (Mythic p.14-16).
export function randomEvent(rolls = {}) {
  const f = rolls.focus ?? d100(), a = rolls.action ?? d100(), s = rolls.subject ?? d100();
  const fo = focusOf(f); if (!fo) return null;
  const [, focus, hint] = fo; const { action: A, subject: S } = tables();
  const ev = { focusRoll: f, focus, hint, actionRoll: a, action: A[a - 1], subjectRoll: s, subject: S[s - 1], note: SUBJECT_NOTE[S[s - 1]] || '' };
  const adv = adventure();
  if (/NPC/.test(focus) && focus !== 'Introduce a new NPC') {
    const c = pick(adv.characters || []); ev.who = c ? c.name : null;
    if (!c) ev.whoNote = 'The Characters list is empty: introduce a new NPC instead.';
  }
  if (/thread/i.test(focus)) {
    const t = pick(threads().filter(x => x.status === 'open')); ev.thread = t ? t.title : null;
    if (!t) ev.whoNote = 'No open threads: treat it as a remote event.';
  }
  if (/^PC /.test(focus)) { const pcs = store.all('chars').filter(c => !c.creation || c.creation.status !== 'draft'); const c = pick(pcs); ev.who = c ? c.name : null; }
  return ev;
}
export const eventText = ev => `${ev.focus}${ev.who ? ` (${ev.who})` : ''}${ev.thread ? ` (thread: ${ev.thread})` : ''}: ${ev.action} / ${ev.subject}`;

// Scene check (Mythic p.25-29): 1D10 ≤ Chaos Factor changes the expected scene; odd = altered, even = interrupt
export function sceneCheck(chaos, roll = d10()) {
  const c = Math.min(9, Math.max(1, +chaos || 5));
  if (roll > c) return { roll, chaos: c, kind: 'expected', text: 'The scene goes as expected.' };
  if (roll % 2) return { roll, chaos: c, kind: 'altered', text: 'Altered scene: play the next most likely version of what you expected.' };
  return { roll, chaos: c, kind: 'interrupt', text: 'Interrupt scene: a random event replaces the scene you expected.' };
}

// Solo p.38: NPC Reactions (2D + DMs: [key, label, dm]) and Colourful Locals (D66). In the tables file, 12 already
// reads "Starship crew": Solo's "Alien starship crew" under HR-20, humans only (interpretation OR2).
export const reactionDMs = () => tables().reactionDMs;
export const reactionOf = t => tables().reactions.find(([max]) => t <= max) || null;
export const localOf = d66 => tables().locals[String(d66)] || null;

// ---------- history (meta/oracle), last 40 answers, shared between devices ----------
export const HISTORY_CAP = 40;
export const history = () => store.get('meta', 'oracle')?.history || [];
export function remember(entry) {
  const d = store.thaw(store.get('meta', 'oracle')) || { id: 'oracle', history: [] };
  d.history = [{ ...entry, at: Date.now(), stamp: now() }, ...(d.history || [])].slice(0, HISTORY_CAP);
  store.put('meta', d, 0);
}
export function forget() { const d = store.thaw(store.get('meta', 'oracle')) || { id: 'oracle' }; d.history = []; store.put('meta', d, 0); }
