// The Calendar tab of the Log view (app/docs/26-play-aids.md §1). Records and dates are in calendar.js.
import * as store from './store.js';
import * as CA from './calendar.js';
import { $, esc, modal, toast, confirmBox } from './ui.js';
import { now } from './campaign.js';

let year = null, block = null, sel = null;   // shown year and four-week block; selected day
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const ICON = { note: '✎', appointment: '◷', deadline: '⚑', reminder: '!', holiday: '★' };

function cellHTML(y, d, t) {
  const evs = CA.on(y, d); const log = store.get('log', CA.dayKey(y, d)); const dl = CA.deadlines().filter(x => x.year === y && x.day === d);
  const today = t.year === y && t.day === d; const picked = sel && sel.year === y && sel.day === d;
  const lab = `Day ${String(d).padStart(3, '0')}${today ? ', today' : ''}${evs.length ? `, ${evs.length} event${evs.length === 1 ? '' : 's'}` : ''}${log?.entries?.length ? ', logged' : ''}${dl.length ? ', thread deadline' : ''}`;
  return `<button class="cal-day${today ? ' today' : ''}${picked ? ' on' : ''}${d === 1 ? ' holiday' : ''}" data-cal="pick" data-y="${y}" data-d="${d}" aria-label="${esc(lab)}" aria-pressed="${picked}">
    <span class="cal-n">${String(d).padStart(3, '0')}</span>
    <span class="cal-marks">${evs.slice(0, 3).map(e => `<span class="cal-ev k-${e.kind}${e.done ? ' done' : ''}" title="${esc(e.title)}">${ICON[e.kind]} ${esc(e.title.slice(0, 18))}</span>`).join('')}${evs.length > 3 ? `<span class="small muted">+${evs.length - 3}</span>` : ''}${dl.map(x => `<span class="cal-ev k-deadline" title="Thread deadline">⚑ ${esc(x.title.slice(0, 18))}</span>`).join('')}</span>
    ${log?.entries?.length ? '<span class="cal-log" title="Captain\'s log entries">●</span>' : ''}</button>`;
}

function dayPanel(t) {
  if (!sel) return '<p class="small muted">Pick a day to see or add its notes.</p>';
  const { year: y, day: d } = sel; const evs = CA.on(y, d); const dl = CA.deadlines().filter(x => x.year === y && x.day === d);
  const log = store.get('log', CA.dayKey(y, d));
  return `<h3>${esc(CA.dayKey(y, d))}${d === 1 ? ' · Holiday' : ` · week ${CA.weekOf(d)}, day ${CA.weekday(d)}`}${t.year === y && t.day === d ? ' <span class="tag ok">Today</span>' : ''}</h3>
    <ul class="cal-list">${evs.map(e => `<li data-ev="${esc(e.id)}"><label class="check inline"><input type="checkbox" data-cal="done" ${e.done ? 'checked' : ''} aria-label="Done"></label>
      <span class="${e.done ? 'muted' : ''}">${ICON[e.kind]} <b>${esc(e.title || 'Untitled')}</b> <span class="small muted">${esc(CA.KINDS[e.kind])}${e.hour != null ? `, ${String(e.hour).padStart(2, '0')}:00` : ''}${e.repeat ? ', every year' : ''}</span>${e.note ? `<br><span class="small">${esc(e.note)}</span>` : ''}</span>
      <button class="icon" data-cal="edit" aria-label="Edit ${esc(e.title)}">✎</button><button class="icon" data-cal="del" aria-label="Delete ${esc(e.title)}">×</button></li>`).join('')}
      ${dl.map(x => `<li>⚑ <b>${esc(x.title)}</b> <span class="small muted">thread deadline (Missions tab)</span></li>`).join('')}
      ${!evs.length && !dl.length ? '<li class="muted small">No notes on this day.</li>' : ''}</ul>
    <div class="row wrap"><button class="primary" data-cal="add">Add a note…</button>${log?.entries?.length ? `<button class="ghost" data-cal="openlog">Open the log for this day (${log.entries.length})</button>` : ''}</div>`;
}

export function html() {
  const t = now();
  if (year == null) { year = t.year; block = CA.blockOf(t.day) || 1; }
  const days = CA.blockDays(block);
  const weeks = [0, 1, 2, 3].map(w => days.slice(w * 7, w * 7 + 7));
  const up = CA.upcoming(28, t); const late = CA.overdue(t);
  return `<section class="card">
    <h2>Calendar <span class="hint">Imperial year ${esc(year)}</span></h2>
    <div class="row wrap">
      <button class="ghost" data-cal="prev" aria-label="Previous four weeks">←</button>
      <label class="inline">Year <input id="cal-y" type="number" class="short" value="${esc(year)}"></label>
      <label class="inline">Weeks <select id="cal-b">${Array.from({ length: CA.MONTHS }, (_, i) => opt(i + 1, block, `${i * 4 + 1}–${i * 4 + 4} (days ${String(2 + i * 28).padStart(3, '0')}–${String(29 + i * 28).padStart(3, '0')})`)).join('')}</select></label>
      <button class="ghost" data-cal="next" aria-label="Next four weeks">→</button>
      <button class="ghost" data-cal="today">Today</button>
    </div>
    ${block === 1 ? `<div class="cal-grid one">${cellHTML(year, 1, t)}</div>` : ''}
    <div class="cal-grid" role="grid" aria-label="Four weeks">${weeks.map((w, i) => `<div class="cal-wk small muted">Week ${(block - 1) * 4 + i + 1}</div>${w.map(d => cellHTML(year, d, t)).join('')}`).join('')}</div>
    <p class="small muted">Day 001 is Holiday; the year then runs in 52 weeks of seven days, shown here four weeks at a time. ● marks a day with captain's log entries; ⚑ a deadline.</p>
  </section>
  <section class="card" id="cal-day">${dayPanel(t)}</section>
  <section class="card">
    <h3>Coming up <span class="hint">next four weeks</span></h3>
    <ul class="cal-list">${late.map(e => `<li><span class="tag warn">Overdue</span> ${ICON[e.kind]} <b>${esc(e.title)}</b> <button class="link" data-cal="goto" data-y="${e.year}" data-d="${e.day}">${esc(CA.dayKey(e.year, e.day))}</button></li>`).join('')}
      ${up.map(({ e, s, inDays }) => `<li>${ICON[e.kind]} <b>${esc(e.title)}</b> <button class="link" data-cal="goto" data-y="${s.year}" data-d="${s.day}">${esc(CA.dayKey(s.year, s.day))}</button> <span class="small muted">${inDays === 0 ? 'today' : inDays === 1 ? 'tomorrow' : `in ${inDays} days`}</span></li>`).join('')}
      ${!up.length && !late.length ? '<li class="muted small">Nothing in the next four weeks.</li>' : ''}</ul>
  </section>`;
}

function eventDialog(id, rerender) {
  const e = id ? CA.events().find(x => x.id === id) : { year: sel.year, day: sel.day, hour: null, title: '', note: '', kind: 'note', repeat: '' };
  const m = modal(id ? 'Edit note' : `New note, ${CA.dayKey(e.year, e.day)}`, `
    <label>Title <input id="ce-t" value="${esc(e.title)}" placeholder="Meet the broker at Startown"></label>
    <div class="row wrap"><label class="inline">Kind <select id="ce-k">${Object.entries(CA.KINDS).map(([k, n]) => opt(k, e.kind, n)).join('')}</select></label>
      <label class="inline">Year <input id="ce-y" type="number" class="short" value="${esc(e.year)}"></label>
      <label class="inline">Day <input id="ce-d" type="number" min="1" max="365" class="short" value="${esc(e.day)}"></label>
      <label class="inline">Hour <input id="ce-h" type="number" min="0" max="23" class="short" value="${e.hour ?? ''}" placeholder="any"></label>
      <label class="check"><input type="checkbox" id="ce-r" ${e.repeat ? 'checked' : ''}> Every year</label></div>
    <label>Notes <textarea id="ce-n" rows="4">${esc(e.note)}</textarea></label>
    <div class="row end"><button class="primary" id="ce-ok">Save</button></div>`);
  $('#ce-ok', m.el).onclick = () => {
    const v = { title: $('#ce-t', m.el).value.trim(), kind: $('#ce-k', m.el).value, year: +$('#ce-y', m.el).value || e.year, day: Math.min(365, Math.max(1, +$('#ce-d', m.el).value || 1)),
      hour: $('#ce-h', m.el).value === '' ? null : Math.min(23, Math.max(0, +$('#ce-h', m.el).value)), note: $('#ce-n', m.el).value, repeat: $('#ce-r', m.el).checked ? 'yearly' : '' };
    if (!v.title) { toast('Give the note a title'); return; }
    if (id) CA.update(id, v); else CA.add(v);
    sel = { year: v.year, day: v.day }; year = v.year; block = CA.blockOf(v.day) || 1;
    m.close(); rerender();
  };
}

export function change(e) {
  if (e.target.id === 'cal-y') { year = +e.target.value || year; return 'rerender'; }
  if (e.target.id === 'cal-b') { block = +e.target.value; return 'rerender'; }
  if (e.target.dataset.cal === 'done') { const id = e.target.closest('[data-ev]')?.dataset.ev; if (id) CA.update(id, { done: e.target.checked }); return 'rerender'; }
  return false;
}

// openLog(dayId) shows that day on the Captain's log tab
export async function click(e, rerender, openLog) {
  const b = e.target.closest('[data-cal]'); if (!b || b.type === 'checkbox') return false;
  const a = b.dataset.cal; const t = now();
  if (a === 'pick' || a === 'goto') { sel = { year: +b.dataset.y, day: +b.dataset.d }; if (a === 'goto') { year = sel.year; block = CA.blockOf(sel.day) || 1; } }
  if (a === 'prev') { if (block > 1) block--; else { year--; block = CA.MONTHS; } }
  if (a === 'next') { if (block < CA.MONTHS) block++; else { year++; block = 1; } }
  if (a === 'today') { year = t.year; block = CA.blockOf(t.day) || 1; sel = { year: t.year, day: t.day }; }
  if (a === 'add') { eventDialog(null, rerender); return true; }
  const id = b.closest('[data-ev]')?.dataset.ev;
  if (a === 'edit' && id) { eventDialog(id, rerender); return true; }
  if (a === 'del' && id) { if (await confirmBox('Delete this note? This cannot be undone.')) CA.remove(id); }
  if (a === 'openlog' && sel) { openLog(CA.dayKey(sel.year, sel.day)); return true; }
  rerender(); return true;
}
