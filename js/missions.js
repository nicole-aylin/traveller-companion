// Missions and threads (house rules HR-17, HR-18, HR-19; app/docs/25-missions.md): Mythic's Threads and
// Characters lists, the Chaos Factor, each mission's progress clock and finishing roll, and mission pay.
// Rules and records only: the screen is in missions-ui.js. The hidden twist is never stored here (MS7).
import * as store from './store.js';
import { now } from './campaign.js';
import { chronicle } from './log.js';
import { stampCmp, stampStr } from './travel.js';
import { cr } from './ui.js';

export const SIZES = [4, 6, 8, 10, 12];
export const SIZE_NAMES = { 4: 'Simple (a delivery with a catch)', 6: 'Standard (most patron jobs)', 8: 'Involved (several locations or opponents)', 10: 'Major (a dangerous operation, a long investigation)', 12: 'An arc over several adventures' };
export const KIND_NAMES = { mission: 'Mission', personal: 'Personal goal', loose: 'Loose end' };
export const STATUS_NAMES = { open: 'Open', achieved: 'Achieved', failed: 'Failed' };
export const CHAOS_START = 5, CHAOS_MIN = 1, CHAOS_MAX = 9;
export const CLOCK_MIN = 4, CLOCK_MAX = 12, STEP = 2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const log = (text, data) => chronicle('mission', text, { data });

// ---------- records ----------
export const threads = () => store.all('threads').map(store.thaw).sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || (a.created || 0) - (b.created || 0));
export const getThread = id => store.thaw(store.get('threads', id)) || null;
const save = t => { store.put('threads', t, 0); return t; };

export function blankThread(over = {}) {
  const jobSize = SIZES.includes(+over.jobSize) ? +over.jobSize : 6;
  const kind = over.kind || 'mission';
  return { id: store.uid(), title: 'New thread', kind, patronName: '', patron: null, jobSize,
    clock: kind === 'mission' ? { size: jobSize, filled: 0 } : null, resizes: [], status: 'open', deadline: null,
    pay: { agreed: 0, paid: 0 }, opened: now(), closed: null, notes: '', created: Date.now(), ...over };
}
export function addThread(fields = {}) {
  const t = blankThread(fields);
  save(t);
  log(`New ${KIND_NAMES[t.kind].toLowerCase()}: ${t.title}${t.patronName ? ` for ${t.patronName}` : ''}${t.clock ? `, clock ${t.clock.size}` : ''}${t.pay.agreed ? `, pay ${cr(t.pay.agreed)}` : ''}${t.deadline ? `, deadline ${stampStr(t.deadline)}` : ''}.`, { thread: t.id });
  return t;
}
// Edit the thread's details (not its clock, status or pay received). Logs a title or job size change.
export function editThread(id, fields) {
  const t = getThread(id); if (!t) return null;
  const before = { title: t.title, jobSize: t.jobSize };
  for (const k of ['title', 'kind', 'patronName', 'patron', 'deadline', 'notes']) if (k in fields) t[k] = fields[k];
  if ('jobSize' in fields && SIZES.includes(+fields.jobSize)) t.jobSize = +fields.jobSize;
  if ('agreed' in fields) t.pay = { ...t.pay, agreed: Math.max(0, Math.round(+fields.agreed || 0)) };
  save(t);
  if (before.title !== t.title || before.jobSize !== t.jobSize) log(`Thread edited: ${before.title}${before.title !== t.title ? ` is now ${t.title}` : ''}${before.jobSize !== t.jobSize ? `, job size ${before.jobSize} → ${t.jobSize}` : ''}.`, { thread: t.id });
  return t;
}
export function removeThread(id) { const t = getThread(id); if (!t) return; store.del('threads', id); log(`Thread removed: ${t.title}.`, { thread: id }); }

// ---------- the clock (HR-18 points 2-4, 7) ----------
export const isFull = c => !!c && c.filled >= c.size;
export function addClock(id) {
  const t = getThread(id); if (!t || t.clock) return t;
  t.clock = { size: t.jobSize, filled: 0 }; save(t);
  log(`${t.title}: clock of ${t.clock.size} started.`, { thread: id, clock: t.clock });
  return t;
}
// +1, +2 or −1 (any whole number); stays in 0..size. why: optional text for the log.
export function bump(id, d, why = '') {
  const t = getThread(id); if (!t?.clock) return null;
  const from = t.clock.filled; t.clock.filled = clamp(from + Math.round(d), 0, t.clock.size);
  if (t.clock.filled === from) return t;
  save(t);
  const full = isFull(t.clock);
  log(`${t.title}: ${d > 0 ? `+${t.clock.filled - from}` : `−${from - t.clock.filled}`} segment${Math.abs(t.clock.filled - from) === 1 ? '' : 's'}${why ? ` (${why})` : ''}. Clock ${t.clock.filled}/${t.clock.size}${full ? ', full: the finishing roll is due' : ''}.`, { thread: id, clock: { ...t.clock } });
  return t;
}
// Can the clock grow or shrink by one step?
export const canResize = (c, dir) => !!c && (dir > 0 ? c.size + STEP <= CLOCK_MAX : c.size - STEP >= CLOCK_MIN);
// One step (2 segments) bigger (dir +1) or smaller (−1), with a reason. Filled segments stay; an over-full clock is cut to full (MS4).
export function resize(id, dir, why) {
  const t = getThread(id); if (!t?.clock) return { ok: false, error: 'No clock' };
  const reason = String(why || '').trim(); if (!reason) return { ok: false, error: 'Give the reason for the resize' };
  if (!canResize(t.clock, dir)) return { ok: false, error: dir > 0 ? 'A clock can’t grow past 12: split off a new thread with a clock of its own' : 'A clock can’t be smaller than 4' };
  const from = t.clock.size, to = from + (dir > 0 ? STEP : -STEP);
  t.clock.size = to; t.clock.filled = Math.min(t.clock.filled, to);
  t.resizes = [...(t.resizes || []), { at: now(), from, to, why: reason }];
  save(t);
  const repay = to > t.jobSize && dir > 0;
  log(`${t.title}: clock resized ${from} → ${to} (${reason}). Clock ${t.clock.filled}/${to}${isFull(t.clock) ? ', full: the finishing roll is due' : ''}${repay ? '; the job is bigger than described, so the crew may reopen the pay' : ''}.`, { thread: id, from, to, why: reason });
  return { ok: true, thread: t, repay };
}

// ---------- the finishing roll (HR-18 point 8) ----------
// null: not yet; { bb: −1 Bane | 0 | +1 Boon, due }
export function finishBand(c) {
  if (!c || !(c.size > 0)) return null;
  const f = c.filled;
  if (f >= c.size) return { bb: 1, due: true, label: 'Due, with a Boon' };
  if (f * 4 >= c.size * 3) return { bb: 0, due: false, label: 'Allowed, no modifier' };
  if (f * 2 >= c.size) return { bb: -1, due: false, label: 'Allowed, with a Bane' };
  return null;
}
// What the Effect does, given the clock: { result: 'achieved' | 'cost' | 'setback' | 'failed', lose }
export function finishOutcome(c, effect) {
  if (effect >= 1) return { result: 'achieved', lose: 0, text: 'The job is done.' };
  if (effect === 0) return { result: 'cost', lose: 0, text: 'The job is done, at a cost: a loose end, an injury, a burnt contact, less pay, or the twist landing badly.' };
  if (isFull(c)) return { result: 'setback', lose: 1, text: 'Failed with a full clock: lose 1 segment and keep going; the next obstacle overcome brings the roll back, with its Boon.' };
  if (effect <= -6) return { result: 'failed', lose: 0, text: 'An Exceptional Failure before the clock is full: the job collapses and the mission fails.' };
  const lose = effect <= -4 ? 2 : 1;
  return { result: 'setback', lose, text: `A setback: lose ${lose} segment${lose === 1 ? '' : 's'}; the crew can carry on or try again later.` };
}
// Apply a finishing roll to the thread. r: the task roll ({ total, effect, outcome }); who: the roller's name.
export function applyFinish(id, r, who = '') {
  const t = getThread(id); if (!t?.clock) return null;
  const band = finishBand(t.clock);
  const o = finishOutcome(t.clock, r.effect);
  const from = t.clock.filled;
  if (o.lose) t.clock.filled = Math.max(0, from - o.lose);
  if (o.result === 'achieved' || o.result === 'cost') { t.status = 'achieved'; t.closed = now(); }
  if (o.result === 'failed') { t.status = 'failed'; t.closed = now(); }
  save(t);
  log(`${t.title}: finishing roll${who ? ` by ${who}` : ''} at ${from}/${t.clock.size}${band ? (band.bb > 0 ? ' with a Boon' : band.bb < 0 ? ' with a Bane' : '') : ''}: ${r.total}, ${r.outcome}, Effect ${r.effect >= 0 ? '+' : ''}${r.effect}. ${o.text}${o.lose ? ` Clock ${t.clock.filled}/${t.clock.size}.` : ''}`, { thread: id, effect: r.effect, result: o.result });
  return { thread: t, ...o };
}

// ---------- status ----------
export function setStatus(id, status, why = '') {
  const t = getThread(id); if (!t || !STATUS_NAMES[status] || t.status === status) return t;
  t.status = status; t.closed = status === 'open' ? null : now(); save(t);
  log(`${t.title}: ${status === 'open' ? 'reopened' : status}${why ? ` (${why})` : ''}.`, { thread: id, status });
  return t;
}
export const overdue = (t, at = now()) => !!t?.deadline && t.status === 'open' && stampCmp(at, t.deadline) > 0;

// ---------- pay (HR-19) ----------
export const PAY_BASE = 500;
// mods: { illegal, wealthy, dire }
export function offer(size, mods = {}) {
  let v = PAY_BASE * (+size || 0);
  if (mods.illegal) v *= 2; if (mods.wealthy) v *= 2; if (mods.dire) v /= 2;
  return Math.round(v);
}
// The amount the Pay received dialog suggests: half the agreed pay while nothing is paid, then the rest
export function nextPayment(t) {
  const a = +t?.pay?.agreed || 0, p = +t?.pay?.paid || 0;
  if (!a) return 0;
  return p <= 0 ? Math.round(a / 2) : Math.max(0, a - p);
}
// Record pay received; ship (optional) and addLedger put it in that ship's funds (MS6)
export function receivePay(id, amount, { ship = null, addLedger = null } = {}) {
  const t = getThread(id); const amt = Math.round(+amount || 0); if (!t || !amt) return null;
  t.pay = { agreed: +t.pay?.agreed || 0, paid: (+t.pay?.paid || 0) + amt }; save(t);
  if (ship && addLedger) addLedger(ship, `Mission pay: ${t.title}`, amt, { logged: true });
  log(`${t.title}: pay received, ${cr(amt)} (${cr(t.pay.paid)} of ${cr(t.pay.agreed)} so far)${ship ? `, into ${ship.name}’s funds` : ''}.`, { thread: id, amount: amt, paid: t.pay.paid });
  return t;
}

// ---------- the adventure: Chaos Factor and Characters list (HR-17 points 5, 7) ----------
export const adventure = () => ({ id: 'adventure', name: '', chaos: CHAOS_START, started: null, characters: [], ...(store.thaw(store.get('meta', 'adventure')) || {}) });
const saveAdv = a => store.put('meta', { ...a, id: 'adventure' }, 0);
export function setChaos(v, why = '') {
  const a = adventure(); const from = a.chaos; a.chaos = clamp(Number.isFinite(+v) ? Math.round(+v) : CHAOS_START, CHAOS_MIN, CHAOS_MAX);
  if (a.chaos === from) return a;
  saveAdv(a); log(`Chaos Factor ${from} → ${a.chaos}${why ? ` (${why})` : ''}.`, { chaos: a.chaos });
  return a;
}
export const bumpChaos = (d, why) => setChaos(adventure().chaos + d, why);
export function newAdventure(name = '') {
  const a = { id: 'adventure', name: String(name || '').trim(), chaos: CHAOS_START, started: now(), characters: [] };
  saveAdv(a); log(`New adventure${a.name ? `: ${a.name}` : ''}. Chaos Factor 5, Characters list cleared.`, { chaos: 5 });
  return a;
}
export function setAdventureName(name) { const a = adventure(); a.name = String(name || ''); saveAdv(a); return a; }
export function addCharacter(c = {}) {
  const a = adventure(); const x = { id: store.uid(), name: 'Someone', kind: 'npc', note: '', patron: null, ...c };
  a.characters = [...(a.characters || []), x]; saveAdv(a);
  log(`Characters list: ${x.name} added${x.note ? ` (${x.note})` : ''}.`, { character: x.id });
  return x;
}
export function editCharacter(id, fields) {
  const a = adventure(); const x = (a.characters || []).find(c => c.id === id); if (!x) return null;
  for (const k of ['name', 'kind', 'note', 'patron']) if (k in fields) x[k] = fields[k];
  saveAdv(a); return x;
}
export function removeCharacter(id) {
  const a = adventure(); const x = (a.characters || []).find(c => c.id === id); if (!x) return;
  a.characters = a.characters.filter(c => c.id !== id); saveAdv(a);
  log(`Characters list: ${x.name} removed.`, { character: id });
}

// ---------- contacts, for the patron link ----------
// Every structured contact on every character: [{ charId, contactId, name, owner, kind }]
export function allContacts() {
  const out = [];
  for (const ch of store.all('chars')) for (const c of Array.isArray(ch.contacts) ? ch.contacts : []) if (c?.id && c.name) out.push({ charId: ch.id, contactId: c.id, name: c.name, owner: ch.name, kind: c.kind });
  return out;
}
export const contactOf = p => (p ? allContacts().find(x => x.charId === p.charId && x.contactId === p.contactId) || null : null);
