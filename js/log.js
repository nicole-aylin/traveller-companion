// The captain's log (app/docs/20-captains-log.md §1-§6): one `log` document per campaign day, holding
// entries written by the user, by the app (`chronicle`) and by Claude. Rules and data only: the screen is
// in log-ui.js. Interpretations L1-L12 are listed in docs/20.
import * as store from './store.js';
import { now } from './campaign.js';
import { addHours } from './travel.js';

export const KINDS = {
  note: 'Note', jump: 'Jump', arrive: 'Arrival', move: 'Move', damage: 'Damage', repair: 'Repair', maint: 'Maintenance',
  pax: 'Passengers', freight: 'Freight', cargo: 'Cargo', money: 'Money', fuel: 'Fuel', crew: 'Crew', condition: 'Condition',
  combat: 'Combat', encounter: 'Encounter', clock: 'Clock', stores: 'Stores', mission: 'Mission', oracle: 'Oracle', calendar: 'Calendar', initiative: 'Initiative',
};
export const SOURCES = { user: 'you', app: 'auto', claude: 'Claude' };
const SOURCE_OF = { you: 'user', auto: 'app', claude: 'claude' };
export const CAP = 400;   // L11

// ---------- days ----------
export const dayId = st => `${st.year}-${String(st.day).padStart(3, '0')}`;
export const parseDayId = id => { const m = /^(-?\d+)-(\d{1,3})$/.exec(String(id || '').trim()); return m ? { year: +m[1], day: +m[2] } : null; };
export const hourStr = h => `${String(h || 0).padStart(2, '0')}:00`;
export const getDay = id => store.get('log', id) || null;
export const days = () => store.all('log').map(d => d.id).sort(cmpDay);
export function cmpDay(a, b) { const x = parseDayId(a), y = parseDayId(b); return x.year - y.year || x.day - y.day; }
export const prevDay = id => days().filter(d => cmpDay(d, id) < 0).pop() || null;
export const nextDay = id => days().find(d => cmpDay(d, id) > 0) || null;
export const sorted = d => [...(d?.entries || [])].sort((a, b) => (a.hour - b.hour) || (a.at - b.at));

function blankDay(id) { const p = parseDayId(id); return { id, year: p.year, day: p.day, entries: [], summary: null, title: '' }; }
function dayDoc(id) { return store.get('log', id) || blankDay(id); }
// A day with nothing in it is deleted, so the collection holds only days that happened (§1)
function save(d, delay = 400) {
  if (!d.entries.length && !d.summary && !(d.title || '').trim()) { if (store.get('log', d.id)) store.del('log', d.id); return; }
  store.put('log', d, delay);
}

// ---------- settings (meta/log) ----------
export const settings = () => ({ auto: true, style: 'captain', ...(store.get('meta', 'log') || {}) });
export function setSetting(k, v) { store.put('meta', { ...settings(), id: 'log', [k]: v }, 0); }

// ---------- entries ----------
const newId = () => 'lg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Add an entry at a campaign stamp (default now). Returns the entry.
export function addEntry(e, stamp = now()) {
  const d = dayDoc(dayId(stamp));
  const x = { id: e.id || newId(), hour: e.hour ?? (stamp.hour || 0), at: e.at || Date.now(), source: e.source || 'user', kind: e.kind || 'note',
    text: String(e.text ?? ''), shipId: e.shipId ?? null, hex: e.hex ?? null, ref: e.ref ?? null, data: e.data ?? null, edited: !!e.edited };
  // L11: a runaway day merges new money entries into one line
  if (x.source === 'app' && x.kind === 'money' && d.entries.length >= CAP) {
    let m = d.entries.find(y => y.data?.merged != null);
    if (!m) { m = { ...x, id: newId(), text: '', data: { merged: 0 } }; d.entries.push(m); }
    m.data.merged++; m.text = `And ${m.data.merged} more ledger entr${m.data.merged === 1 ? 'y' : 'ies'}.`;
    save(d); return m;
  }
  d.entries.push(x); save(d);
  return x;
}

// The user's own note (§2.2). On a day other than today, pass { day, hour }.
export function addNote(text, { day = null, hour = null, source = 'user' } = {}) {
  const t = String(text || '').trim(); if (!t) return null;
  const n = now();
  const st = day ? { ...parseDayId(day), hour: hour ?? 12 } : { ...n, hour: hour ?? n.hour };
  return addEntry({ text: t, source, kind: 'note' }, st);
}

// Every app entry goes through this (§3). Off when meta/log.auto is false. `stamp` defaults to now (L3).
export function chronicle(kind, text, { shipId = null, hex = null, ref = null, data = null, stamp = null } = {}) {
  if (!settings().auto || !text) return null;
  return addEntry({ source: 'app', kind, text, shipId, hex, ref, data }, stamp || now());
}

export function findEntry(id) {
  for (const d of store.all('log')) { const e = d.entries.find(x => x.id === id); if (e) return { d, e }; }
  return null;
}
// Edit an entry's text or hour; an app or Claude entry whose words change is marked edited (L7)
export function editEntry(id, { text, hour } = {}) {
  const f = findEntry(id); if (!f) return null;
  if (text != null && text !== f.e.text) { f.e.text = String(text); if (f.e.source !== 'user') f.e.edited = true; }
  if (hour != null) f.e.hour = Math.min(23, Math.max(0, +hour || 0));
  save(f.d, 0); return f.e;
}
export function deleteEntry(id) {
  const f = findEntry(id); if (!f) return false;
  f.d.entries = f.d.entries.filter(x => x.id !== id); save(f.d, 0); return true;
}
// Clear the whole captain's log: every day page, its entries and summary. The log settings (meta/log) stay.
export function clearAll() { const ds = store.all('log'); for (const d of ds) store.del('log', d.id); return ds.length; }
export function setTitle(id, title) { const d = dayDoc(id); d.title = String(title || ''); save(d, 0); }

// ---------- summary ----------
// A hash of the entries' ids, hours and texts; a summary whose basis differs is out of date (L8)
export function summaryBasis(d) {
  const s = sorted(d).map(e => `${e.id}|${e.hour}|${e.text}`).join('\n');
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
export const outOfDate = d => !!d?.summary && d.summary.basis !== summaryBasis(d);
export function setSummary(id, text, source = 'claude') {
  const d = dayDoc(id);
  d.summary = text ? { text: String(text), source, at: Date.now(), basis: summaryBasis(d) } : null;
  save(d, 0); return d.summary;
}

export const STYLES = {
  captain: { name: "Captain's log", ask: 'Write a captain\'s log entry for this day, in the first person, as the captain, in 1-3 short paragraphs.' },
  referee: { name: 'Referee notes', ask: 'Write referee notes for this day, in the third person, plain and factual, in 1-3 short paragraphs.' },
  bullets: { name: 'Bullet points', ask: 'Write a short bullet-point summary of this day, one line per event.' },
};
// The prompt for "Summarise the day" (§5.1). `ctx` carries what log.js can't look up itself:
// { ship, captain, start, end, state: { hull, fuel, funds, crits, cargo }, aboard: [{ name, cls, dest }] }
export function summaryPrompt(d, style = 'captain', ctx = {}) {
  const st = STYLES[style] || STYLES.captain;
  const lines = [`Campaign day ${d.id}${d.title ? ` ("${d.title}")` : ''}, Mongoose Traveller 2nd edition, Third Imperium.`];
  if (ctx.ship) lines.push(`Ship: ${ctx.ship}${ctx.captain ? `, captain ${ctx.captain}` : ''}.`);
  if (ctx.start || ctx.end) lines.push(`Where the ship was: ${ctx.start || 'unknown'} at the start of the day, ${ctx.end || 'unknown'} at the end.`);
  lines.push('', "The day's log entries, in order:");
  for (const e of sorted(d)) lines.push(`${hourStr(e.hour)} [${e.source}/${e.kind}] ${e.text.replace(/\s*\n\s*/g, ' ')}`);
  const s = ctx.state;
  if (s) lines.push('', `The ship at the end of the day: hull ${s.hull}, fuel ${s.fuel}, funds ${s.funds}, cargo ${s.cargo}${s.crits ? `, open critical hits: ${s.crits}` : ', no open critical hits'}.`);
  if (ctx.aboard) lines.push(ctx.aboard.length ? `Passengers aboard: ${ctx.aboard.map(p => `${p.name} (${p.cls}${p.dest ? ', bound for ' + p.dest : ''})`).join('; ')}.` : 'No passengers aboard.');
  lines.push('', `${st.ask} Keep every fact and number from the entries. Invent no events. Use Third Imperium terms. Plain text only, no headings.`);
  return lines.join('\n');
}

// ---------- export and import (§6) ----------
export function exportMarkdown({ from = null, to = null, ship = '' } = {}) {
  const ids = days().filter(id => (!from || cmpDay(id, from) >= 0) && (!to || cmpDay(id, to) <= 0));
  const out = [`# Captain's log${ship ? ': ' + ship : ''}`, ''];
  for (const id of ids) {
    const d = getDay(id);
    out.push(`## ${id}${d.title ? ' · ' + d.title : ''}`, '');
    if (d.summary) {
      const [first, ...rest] = d.summary.text.split('\n');
      out.push(`> **Summary** (${d.summary.source === 'claude' ? 'Claude' : 'you'}${outOfDate(d) ? ', out of date' : ''}): ${first}`, ...rest.map(l => '> ' + l), '');
    }
    for (const e of sorted(d)) {
      const [first, ...rest] = e.text.split('\n');
      out.push(`- ${hourStr(e.hour)} · ${SOURCES[e.source] || 'you'} · ${e.kind} · ${first} <!-- id:${e.id} -->`, ...rest.map(l => '  ' + l));
    }
    out.push('');
  }
  return out.join('\n');
}

// Reads the export format back. Entries already present (same id) are skipped. Returns { added, skipped, days }.
export function importMarkdown(text) {
  const have = new Set(store.all('log').flatMap(d => d.entries.map(e => e.id)));
  let d = null, last = null, inSummary = false; const touched = new Map(); let added = 0, skipped = 0;
  const flush = () => { for (const x of touched.values()) save(x, 0); };
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if ((m = /^##\s+(-?\d+-\d{1,3})(?:\s+·\s+(.*))?$/.exec(line))) {
      const p = parseDayId(m[1]); const id = dayId(p);
      d = touched.get(id) || dayDoc(id); touched.set(id, d);
      if (m[2] && !d.title) d.title = m[2];
      last = null; inSummary = false; continue;
    }
    if (!d) continue;
    if ((m = /^>\s*\*\*Summary\*\*\s*\(([^,)]*)[^)]*\):\s?(.*)$/.exec(line))) {
      inSummary = !d.summary;
      if (inSummary) d.summary = { text: m[2], source: /claude/i.test(m[1]) ? 'claude' : 'user', at: Date.now(), basis: null, pending: true };
      last = null; continue;
    }
    if (/^>/.test(line)) { if (inSummary) d.summary.text += '\n' + line.replace(/^>\s?/, ''); continue; }
    if ((m = /^-\s+(\d{1,2}):\d{2}\s+·\s+(\S+)\s+·\s+(\w+)\s+·\s?(.*)$/.exec(line))) {
      inSummary = false;
      let body = m[4]; let id = null;
      const idm = /\s*<!--\s*id:([\w-]+)\s*-->\s*$/.exec(body); if (idm) { id = idm[1]; body = body.slice(0, idm.index); }
      if (id && have.has(id)) { skipped++; last = null; continue; }
      const e = { id: id || newId(), hour: Math.min(23, +m[1]), at: Date.now() + added, source: SOURCE_OF[m[2].toLowerCase()] || 'user',
        kind: KINDS[m[3]] ? m[3] : 'note', text: body, shipId: null, hex: null, ref: null, data: null, edited: false };
      d.entries.push(e); have.add(e.id); last = e; added++; continue;
    }
    if (/^ {2}/.test(raw) && last) { last.text += '\n' + raw.slice(2); continue; }
    if (!line.trim()) { inSummary = false; continue; }
  }
  // An imported summary is up to date with the entries it came with
  for (const x of touched.values()) if (x.summary?.pending) { delete x.summary.pending; x.summary.basis = summaryBasis(x); }
  flush();
  return { added, skipped, days: touched.size };
}

// ---------- Claude's notes, pasted (§5.2) ----------
// Each paragraph is one entry; a paragraph starting "14:00" or "[14:00]" takes that hour.
export function parsePaste(text, defHour) {
  return String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    const m = /^\[?(\d{1,2}):(\d{2})\]?\s*[-–·:]?\s*/.exec(p);
    return m && +m[1] < 24 ? { hour: +m[1], text: p.slice(m[0].length) } : { hour: defHour, text: p };
  });
}
export function addPaste(text, { day = null, source = 'claude' } = {}) {
  const n = now(); const base = day ? { ...parseDayId(day), hour: 12 } : n;
  return parsePaste(text, base.hour).map(x => addEntry({ text: x.text, source, kind: 'note', hour: x.hour }, { ...base, hour: x.hour }));
}

// Day id a number of hours from a stamp (for entries at the end of a long action)
export const dayAfter = (stamp, h) => dayId(addHours(stamp, h));
