// The Calendar tab of the Log view (app/docs/26-play-aids.md §1). Records and dates are in calendar.js.
import * as store from './store.js';
import * as CA from './calendar.js';
import { esc, toast, confirmBox } from './ui.js';
import { now } from './campaign.js';
import * as SB from './sheet-ui.js';

let year = null, block = null, sel = null;   // shown year and four-week block; selected day
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
// Option B (spec 27): the weeks menu and the note drawer. They use data-cal attributes, because the Log page has drawers of its own.
const ui = { drawer: null };
const own = h => h.replace(/data-drawer-close(="")?/g, 'data-cal="close"');
const ICON = { note: '✎', appointment: '◷', deadline: '⚑', reminder: '!', holiday: '★' };

const pad = d => String(d).padStart(3, '0');
const SUB = e => `${CA.KINDS[e.kind]}${e.hour != null ? ` · ${String(e.hour).padStart(2, '0')}:00` : ''}${e.repeat ? ' · every year' : ''}`;

function cellHTML(y, d, t) {
  const evs = CA.on(y, d); const log = store.get('log', CA.dayKey(y, d)); const dl = CA.deadlines().filter(x => x.year === y && x.day === d);
  const today = t.year === y && t.day === d; const picked = sel && sel.year === y && sel.day === d;
  const lab = `Day ${pad(d)}${today ? ', today' : ''}${evs.length ? `, ${evs.length} note${evs.length === 1 ? '' : 's'}` : ''}${log?.entries?.length ? ', logged' : ''}${dl.length ? ', thread deadline' : ''}`;
  const all = [...evs.map(e => ({ kind: e.kind, title: e.title, done: e.done })), ...dl.map(x => ({ kind: 'deadline', title: x.title }))];
  return `<button class="b-cday${today ? ' today' : ''}${picked ? ' on' : ''}" data-cal="pick" data-y="${y}" data-d="${d}" aria-label="${esc(lab)}" aria-pressed="${!!picked}">
    <span class="b-cdh"><b>${pad(d)}<span class="b-dk">${today ? ' · today' : ''}</span></b>${log?.entries?.length ? '<i aria-hidden="true">●</i>' : ''}</span>
    <span class="b-cmarks b-ph">${all.slice(0, 4).map(e => `<span class="k-${e.kind}"></span>`).join('')}</span>
    <span class="b-cevs b-dk">${all.slice(0, 3).map(e => `<span class="k-${e.kind}${e.done ? ' done' : ''}">${ICON[e.kind]} ${esc(e.title)}</span>`).join('')}${all.length > 3 ? `<span class="b-sub">+${all.length - 3} more</span>` : ''}</span></button>`;
}

function dayBlock(t) {
  const { year: y, day: d } = sel; const evs = CA.on(y, d); const dl = CA.deadlines().filter(x => x.year === y && x.day === d);
  const log = store.get('log', CA.dayKey(y, d)); const today = t.year === y && t.day === d;
  const box = e => `<label class="b-cbox"><input type="checkbox" data-cal="done" ${e.done ? 'checked' : ''} aria-label="Done: ${esc(e.title)}"><span aria-hidden="true">✓</span></label>`;
  return `<section class="b-blk b-cdayblk">
    <div class="b-bh"><div><span class="b-lbl">${d === 1 ? 'Holiday' : `Week ${CA.weekOf(d)} · day ${CA.weekday(d)}`}${today ? ' · today' : ''}</span><h2 class="b-title">${esc(CA.dayKey(y, d))}</h2></div><button class="primary" data-cal="add">Add a note…</button></div>
    ${evs.map(e => `<div class="b-cev" data-ev="${esc(e.id)}">${box(e)}<span class="b-kbar k-${e.kind}"></span><span class="b-cevt"><b class="${e.done ? 'done' : ''}">${esc(e.title || 'Untitled')}</b><span class="b-sub">${esc(SUB(e))}${e.note ? ` · ${esc(e.note)}` : ''}</span></span><button class="b-pen" data-cal="edit" aria-label="Edit ${esc(e.title)}">${SB.PEN}</button></div>`).join('')}
    ${dl.map(x => `<div class="b-cev"><span class="b-cbox" aria-hidden="true"></span><span class="b-kbar k-deadline"></span><span class="b-cevt"><b>${esc(x.title)}</b><span class="b-sub">Thread deadline · on the Missions tab</span></span></div>`).join('')}
    ${!evs.length && !dl.length ? '<p class="b-sub" style="margin:0">No notes on this day.</p>' : ''}
    ${log?.entries?.length ? `<button class="b-lr b-clog" data-cal="openlog"><span>Captain's log · ${log.entries.length} entr${log.entries.length === 1 ? 'y' : 'ies'}</span><span class="b-pen word">Open ›</span></button>` : ''}
  </section>`;
}

function coming(t) {
  const up = CA.upcoming(28, t); const late = CA.overdue(t);
  const when = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  const ago = e => { const n = (t.year - e.year) * 365 + t.day - e.day; return n === 1 ? 'yesterday' : `${n} days ago`; };
  const r = (e, y, d, tag, sub) => `<button class="b-lr b-cup" data-cal="goto" data-y="${y}" data-d="${d}"><span class="b-kbar k-${e.kind}"></span><span class="b-cevt">${tag}<b>${esc(e.title)}</b> <span class="b-sub">${sub}</span></span><b class="b-cdate">${esc(CA.dayKey(y, d))} ›</b></button>`;
  const dls = CA.deadlines().map(x => ({ x, n: (x.year - t.year) * 365 + x.day - t.day })).filter(o => o.n >= 0 && o.n <= 28);
  const rows = [...late.map(e => [-1, r(e, e.year, e.day, '<span class="tag warn">Overdue</span> ', ago(e))]),
    ...up.map(({ e, s, inDays }) => [inDays, r(e, s.year, s.day, '', when(inDays))]),
    ...dls.map(({ x, n }) => [n, r({ kind: 'deadline', title: x.title }, x.year, x.day, '', `${when(n)} · thread deadline`)])].sort((a, b) => a[0] - b[0]);
  return `<section class="b-blk" style="gap:0"><div class="b-bh b-cuph"><h3 class="b-lbl">Coming up · next four weeks</h3><span class="b-sub b-dk">click to go to the day</span></div>
    ${rows.map(x => x[1]).join('') || '<p class="b-sub" style="margin:8px 0 0">Nothing in the next four weeks.</p>'}</section>`;
}

function weeksMenu(t) {
  const n = b => CA.blockDays(b).reduce((s, d) => s + CA.on(year, d).length, 0);
  return own(`<div class="b-dim" data-drawer-close></div><aside class="b-menu" role="dialog" aria-modal="true" aria-label="Go to weeks">
    <header><h2>Go to weeks</h2><button class="b-done" data-drawer-close>Close</button></header>
    <div class="b-drawer-body">
    <div class="b-cyear"><span class="b-lbl">Year</span><button class="b-sq" data-cal="yprev" aria-label="Previous year">‹</button><input id="cal-y" type="number" value="${esc(year)}" aria-label="Year"><button class="b-sq" data-cal="ynext" aria-label="Next year">›</button></div>
    <div class="b-cblocks">${Array.from({ length: CA.MONTHS }, (_, i) => { const b = i + 1, c = n(b); return `<button class="${b === block ? 'on' : ''}" data-cal="block" data-b="${b}"><b>Weeks ${i * 4 + 1}–${i * 4 + 4}</b><span>${pad(2 + i * 28)}–${pad(29 + i * 28)}${c ? ` · ${c} note${c === 1 ? '' : 's'}` : ''}</span></button>`; }).join('')}
      <button data-cal="today"><b>Today ›</b><span>${esc(CA.dayKey(t.year, t.day))}</span></button><button data-cal="goto" data-y="${year}" data-d="1"><b>001 Holiday</b><span>before week 1</span></button></div>
    <p class="b-sub" style="font-size:12px">Day 001 is Holiday; the year then runs in 52 weeks of seven days, four weeks to a page.</p></div></aside>`);
}

function noteDrawer() {
  const id = ui.drawer.slice(5); const isNew = id === 'new';
  const e = isNew ? { year: sel.year, day: sel.day, hour: null, title: '', note: '', kind: 'note', repeat: '' } : CA.events().find(x => x.id === id);
  if (!e) { ui.drawer = null; return ''; }
  return own(SB.drawer(isNew ? `New note, ${CA.dayKey(e.year, e.day)}` : `Edit note, ${CA.dayKey(e.year, e.day)}`, `
    <label>Title<input id="ce-t" value="${esc(e.title)}" placeholder="Meet the broker at Startown"></label>
    <fieldset class="b-ckinds"><legend class="b-lbl">Kind</legend>${Object.entries(CA.KINDS).map(([k, n]) => `<label class="b-chip k-${k}"><input type="radio" name="ce-k" value="${k}" ${e.kind === k ? 'checked' : ''}><i aria-hidden="true">${ICON[k]}</i> ${esc(k === 'holiday' ? 'Holiday' : n)}</label>`).join('')}</fieldset>
    <div class="b-grid" style="--n:3"><label>Year<input id="ce-y" type="number" value="${esc(e.year)}"></label>
      <label>Day<input id="ce-d" type="number" min="1" max="365" value="${esc(e.day)}"></label>
      <label>Hour<input id="ce-h" type="number" min="0" max="23" value="${e.hour ?? ''}" placeholder="any"></label></div>
    <label class="check"><input type="checkbox" id="ce-r" ${e.repeat ? 'checked' : ''}> Every year</label>
    <label>Notes<textarea id="ce-n" rows="4">${esc(e.note)}</textarea></label>
    <button class="primary" data-cal="save" data-id="${esc(isNew ? '' : id)}" style="width:100%;min-height:44px">Save</button>
    ${isNew ? '' : `<button class="ghost danger" data-cal="del" data-id="${esc(id)}" style="width:100%;margin-top:8px">Delete this note…</button>`}`));
}

export function html() {
  const t = now();
  if (year == null) { year = t.year; block = CA.blockOf(t.day) || 1; }
  if (!sel) sel = { year: t.year, day: t.day };
  const days = CA.blockDays(block);
  const weeks = [0, 1, 2, 3].map(w => days.slice(w * 7, w * 7 + 7));
  const first = (block - 1) * 4 + 1;
  const label = `Weeks ${first}–${first + 3} · ${year}`;
  const legend = `<div class="b-clegend b-sub">${['appointment', 'deadline', 'reminder', 'holiday', 'note'].map(k => `<span><i class="k-${k}"></i>${k}</span>`).join('')}<span>● logged</span><span><b class="b-ctoday">▢</b> today</span></div>`;
  const grid = `<div class="b-cgrid" role="grid" aria-label="${esc(label)}"><span></span>${[1, 2, 3, 4, 5, 6, 7].map(i => `<span class="b-lbl">${i}</span>`).join('')}
    ${weeks.map((w, i) => `<span class="b-lbl b-cwk"><span class="b-ph">Wk </span><span class="b-dk">Week </span>${first + i}</span>${w.map(d => cellHTML(year, d, t)).join('')}`).join('')}</div>`;
  const holiday = block === 1 ? (() => { const on = sel.year === year && sel.day === 1; const ev = CA.on(year, 1);
    return `<button class="b-choliday${on ? ' on' : ''}${t.year === year && t.day === 1 ? ' today' : ''}" data-cal="pick" data-y="${year}" data-d="1" aria-pressed="${on}"><b>001</b><span class="k-holiday-t">★</span><span>Holiday<span class="b-dk"> · the first day of the year, outside the weeks</span>${ev.length ? ` · ${ev.length} note${ev.length === 1 ? '' : 's'}` : ''}</span></button>`; })() : '';
  const overlay = ui.drawer === 'weeks' ? weeksMenu(t) : String(ui.drawer || '').startsWith('note:') ? noteDrawer() : '';
  return `<div class="b-cal">
    <div class="b-sw b-cnav"><button class="b-sq" data-cal="prev" aria-label="Earlier four weeks">‹<span class="b-dk">&nbsp;Earlier</span></button>
      <button class="b-who" data-cal="open" data-k="weeks" aria-haspopup="dialog"><span>${esc(label)}</span><i aria-hidden="true">▾</i></button>
      <button class="b-sq" data-cal="next" aria-label="Later four weeks"><span class="b-dk">Later&nbsp;</span>›</button><button class="b-sq" data-cal="today">Today</button></div>
    <div class="b-ccols"><div class="b-sheet">
      <div class="b-dk b-chead"><h1 class="b-title">Imperial year ${esc(year)}</h1><span class="b-sub">Days ${pad(days[0])}–${pad(days[days.length - 1])} · click a day for its notes</span></div>
      <div class="b-sub b-ph" style="font-size:12px">Days ${pad(days[0])}–${pad(days[days.length - 1])} · tap a day for its notes · ● logged · colours by kind</div>
      ${holiday}${grid}<div class="b-dk">${legend}</div>
    </div><div class="b-sheet">${dayBlock(t)}${coming(t)}</div></div>
  </div>${overlay}`;
}

function saveNote(id, root) {
  const q = s => root.querySelector(s); const old = id ? CA.events().find(x => x.id === id) : null;
  const v = { title: q('#ce-t').value.trim(), kind: q('input[name="ce-k"]:checked')?.value || 'note', year: +q('#ce-y').value || old?.year || year, day: Math.min(365, Math.max(1, +q('#ce-d').value || 1)),
    hour: q('#ce-h').value === '' ? null : Math.min(23, Math.max(0, +q('#ce-h').value)), note: q('#ce-n').value, repeat: q('#ce-r').checked ? 'yearly' : '' };
  if (!v.title) { toast('Give the note a title'); return false; }
  if (id) CA.update(id, v); else CA.add(v);
  sel = { year: v.year, day: v.day }; year = v.year; block = CA.blockOf(v.day) || 1;
  return true;
}

export function change(e) {
  if (e.target.id === 'cal-y') { year = +e.target.value || year; return 'rerender'; }
  if (e.target.dataset.cal === 'done') { const id = e.target.closest('[data-ev]')?.dataset.ev; if (id) CA.update(id, { done: e.target.checked }); return 'rerender'; }
  return false;
}

// openLog(dayId) shows that day on the Captain's log tab
export async function click(e, rerender, openLog) {
  const b = e.target.closest('[data-cal]'); if (!b || b.type === 'checkbox' || b.type === 'number' || b.tagName === 'LABEL') return false;
  const a = b.dataset.cal; const t = now();
  if (a === 'open') { ui.drawer = b.dataset.k; rerender(); SB.focusDrawer(); return true; }
  if (a === 'close') { ui.drawer = null; rerender(); return true; }
  if (a === 'yprev' || a === 'ynext') { year += a === 'yprev' ? -1 : 1; rerender(); return true; }
  if (a === 'block') { block = +b.dataset.b; ui.drawer = null; }
  if (a === 'pick' || a === 'goto') { sel = { year: +b.dataset.y, day: +b.dataset.d }; if (a === 'goto') { year = sel.year; block = CA.blockOf(sel.day) || 1; ui.drawer = null; } }
  if (a === 'prev') { if (block > 1) block--; else { year--; block = CA.MONTHS; } }
  if (a === 'next') { if (block < CA.MONTHS) block++; else { year++; block = 1; } }
  if (a === 'today') { year = t.year; block = CA.blockOf(t.day) || 1; sel = { year: t.year, day: t.day }; ui.drawer = null; }
  if (a === 'add') { ui.drawer = 'note:new'; rerender(); SB.focusDrawer(); return true; }
  const id = b.closest('[data-ev]')?.dataset.ev || b.dataset.id;
  if (a === 'edit' && id) { ui.drawer = `note:${id}`; rerender(); SB.focusDrawer(); return true; }
  if (a === 'save') { if (!saveNote(b.dataset.id || null, b.closest('.b-drawer'))) return true; ui.drawer = null; }
  if (a === 'del' && id) { if (!(await confirmBox('Delete this note? This cannot be undone.'))) return true; CA.remove(id); ui.drawer = null; }
  if (a === 'openlog' && sel) { openLog(CA.dayKey(sel.year, sel.day)); return true; }
  rerender(); return true;
}
