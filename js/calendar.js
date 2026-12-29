// The campaign calendar (app/docs/26-play-aids.md §1): event notes on Imperial dates, in the `events` collection.
// The Imperial year is 365 days: day 001 is Holiday, then 52 weeks of 7 days. The calendar shows it in 13 blocks of
// four weeks (days 002-029, 030-057 … 338-365), the same 28-day "month" the trade rules use (interpretation CA1).
import * as store from './store.js';
import { now } from './campaign.js';
import { stampCmp, hoursBetween } from './travel.js';
import { chronicle } from './log.js';
import { threads } from './missions.js';

export const KINDS = { note: 'Note', appointment: 'Appointment', deadline: 'Deadline', reminder: 'Reminder', holiday: 'Holiday or festival' };
export const MONTHS = 13;
// The four-week block a day falls in (0 for Holiday, day 001)
export const blockOf = day => (day <= 1 ? 0 : Math.floor((day - 2) / 28) + 1);
export const blockDays = m => (m === 0 ? [1] : Array.from({ length: 28 }, (_, i) => 2 + (m - 1) * 28 + i));
export const weekOf = day => (day <= 1 ? 0 : Math.floor((day - 2) / 7) + 1);   // 1-52
export const weekday = day => (day <= 1 ? 0 : ((day - 2) % 7) + 1);           // 1-7
export const dayKey = (y, d) => `${y}-${String(d).padStart(3, '0')}`;

const norm = e => ({ id: e.id, year: +e.year, day: +e.day, hour: e.hour == null || e.hour === '' ? null : +e.hour, title: e.title || '', note: e.note || '', kind: KINDS[e.kind] ? e.kind : 'note', done: !!e.done, repeat: e.repeat === 'yearly' ? 'yearly' : '', created: e.created || 0 });
export const events = () => store.all('events').map(norm).sort((a, b) => a.year - b.year || a.day - b.day || (a.hour ?? -1) - (b.hour ?? -1) || a.created - b.created);
// Events on one day, yearly ones included
export const on = (y, d) => events().filter(e => e.day === d && (e.year === y || (e.repeat === 'yearly' && e.year <= y)));
export const stampOf = (e, year = e.year) => ({ year, day: e.day, hour: e.hour ?? 0 });

export function add(e) {
  const x = norm({ ...e, id: store.uid(), created: Date.now() });
  store.put('events', x, 0);
  chronicle('calendar', `Calendar: ${KINDS[x.kind].toLowerCase()} set for ${dayKey(x.year, x.day)}${x.hour != null ? ` ${String(x.hour).padStart(2, '0')}:00` : ''}: ${x.title || 'untitled'}.`, { ref: x.id });
  return x;
}
export function update(id, patch) {
  const e = store.get('events', id); if (!e) return null;
  const x = norm({ ...store.thaw(e), ...patch, id }); store.put('events', x, 0); return x;
}
export const remove = id => store.del('events', id);

// The next time an event falls on or after a stamp (yearly events move to this year or the next)
function nextStamp(e, t) {
  if (e.repeat !== 'yearly') return stampOf(e);
  let s = stampOf(e, Math.max(e.year, t.year));
  if (stampCmp(s, { ...t, hour: 0 }) < 0 && e.year <= t.year) s = stampOf(e, Math.max(e.year, t.year + 1));
  return s;
}
// Upcoming events within `days`, and open ones already past (not done)
export function upcoming(days = 28, t = now()) {
  const out = [];
  for (const e of events()) {
    if (e.done) continue;
    const s = nextStamp(e, t); const h = hoursBetween({ ...t, hour: 0 }, s);
    if (h >= 0 && h < days * 24) out.push({ e, s, inDays: Math.floor(h / 24) });
  }
  return out.sort((a, b) => stampCmp(a.s, b.s));
}
export const overdue = (t = now()) => events().filter(e => !e.done && e.repeat !== 'yearly' && ['deadline', 'reminder', 'appointment'].includes(e.kind) && stampCmp(stampOf(e), { ...t, hour: 0 }) < 0);

// Thread deadlines (Missions tab) shown on the calendar, read only
export const deadlines = () => threads().filter(t => t.deadline && t.status === 'open').map(t => ({ id: t.id, title: t.title, year: +t.deadline.year, day: +t.deadline.day, hour: t.deadline.hour ?? 0 }));
