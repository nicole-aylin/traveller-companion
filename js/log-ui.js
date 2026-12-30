// The Log view (#log), the quick-log dialog and the paste dialog (app/docs/20-captains-log.md §2, §5, §6).
// Rules and storage are in log.js.
import * as store from './store.js';
import * as LG from './log.js';
import * as M from './manifest.js';
import * as D from './damage.js';
import { $, esc, cr, modal, toast, confirmBox, askClaude, claudeHTML, getSample, saveFile, renderInto } from './ui.js';
import { now } from './campaign.js';
import { currentShipId, cargoUsed } from './ship.js';
import * as MU from './missions-ui.js';
import * as CU from './calendar-ui.js';
import * as SB from './sheet-ui.js';

let page = null;        // day id shown; null = the campaign day
let filter = 'all';
let tab = 'log';         // 'log', 'calendar' or 'missions' (25 §3, 26 §1)
let canAsk = null;      // Ask Claude available (checked once)
let busy = false;
const ui = { drawer: null };   // Option B: the day, title and settings drawers (spec 27)
const DRAFT = 'trav-log-draft';
const ICON = { note: '✎', jump: '⤳', arrive: '⤓', move: '→', damage: '✷', repair: '⚒', maint: '⚙', pax: '☺', freight: '▦', cargo: '▦', money: '¢', fuel: '◍', crew: '☺', condition: '✚', combat: '⚔', encounter: '!', clock: '◷', stores: '▤', mission: '◔', oracle: '⁇', calendar: '▦', initiative: '⚔' };
const FILTERS = [['all', 'All'], ['notes', 'Notes'], ['events', 'Events'], ['claude', 'Claude']];
const keep = e => filter === 'all' || (filter === 'notes' && e.source === 'user') || (filter === 'events' && e.source === 'app') || (filter === 'claude' && e.source === 'claude');

const todayId = () => LG.dayId(now());
const shownId = () => page || todayId();
const draft = () => { try { return sessionStorage.getItem(DRAFT) || ''; } catch { return ''; } };
const setDraft = v => { try { sessionStorage.setItem(DRAFT, v); } catch {} };
const sysName = hex => store.get('systems', hex)?.name || hex || '';
const ship = () => store.get('ships', currentShipId()) || null;
const captainOf = s => { const c = (s?.crew || []).find(x => x.role === 'Captain' && x.charId); return c ? store.get('chars', c.charId)?.name || '' : ''; };
export const openTab = t => { tab = t; };
export const todayCount = () => LG.getDay(todayId())?.entries.length || 0;

export function render(root) {
  if (canAsk === null) { canAsk = false; getSample().then(x => { canAsk = !!x; if (canAsk) root.dispatchEvent(new CustomEvent('lg-redraw')); }); }
  const id = shownId(); const d = LG.getDay(id); const isToday = id === todayId(); const set = LG.settings();
  const s = ship(); const t = now();
  const prev = LG.prevDay(id), next = LG.nextDay(id);
  const entries = LG.sorted(d).filter(keep);
  const out = d && LG.outOfDate(d);
  const TABS = [['log', "Captain's log"], ['calendar', 'Calendar'], ...(MU.enabled() ? [['missions', 'Missions']] : [])];
  const cur = TABS.some(([k]) => k === tab) ? tab : 'log';   // a hidden Missions tab shows the log, and comes back when the option does
  const tabs = `<div class="b-segwrap">${SB.seg(TABS.map(([k, n]) => [k, n, `data-lgtab="${k}"`]), cur)}</div>`;
  if (tab === 'calendar') { renderInto(root, tabs + CU.html()); return; }
  if (tab === 'missions' && MU.enabled()) { renderInto(root, tabs + MU.html()); return; }
  const dayLabel = `${id}${isToday ? ' · Today' : ''}`;
  const shipLine = `${s ? `${esc(s.name)}${captainOf(s) ? ', captain ' + esc(captainOf(s)) : ''}${s.location?.hex ? ', at ' + esc(sysName(s.location.hex)) : ''}` : 'No ship yet'} · campaign time ${esc(LG.hourStr(t.hour))}${isToday ? '' : ` on ${esc(todayId())}`}`;
  const chips = `<div class="b-chips" role="radiogroup" aria-label="Filter">${FILTERS.map(([k, n]) => `<button class="b-chip ${filter === k ? 'on' : ''}" data-lgf="${k}" role="radio" aria-checked="${filter === k}">${n}</button>`).join('')}</div>`;
  const dayRow = `<div class="b-sw"><button class="b-sq" data-lg="prev" ${prev ? '' : 'disabled'} aria-label="Earlier day">‹<span class="b-dk">&nbsp;Earlier</span></button>
    <button class="b-who" data-drawer="day" aria-haspopup="dialog"><span>${esc(dayLabel)}</span><i aria-hidden="true">▾</i></button>
    <button class="b-sq" data-lg="next" ${next ? '' : 'disabled'} aria-label="Later day"><span class="b-dk">Later&nbsp;</span>›</button>
    <span class="b-dk" style="margin-left:6px">${chips}</span><button class="b-pen b-dk" data-drawer="settings" aria-label="Log settings and files" style="margin-left:auto;font-size:20px">⋯</button></div>`;
  const titleRow = `<div class="b-head" style="align-items:center"><div><h1 class="b-title b-logtitle ${d?.title ? '' : 'none'}">${esc(d?.title || 'Add a title for the day')}</h1><div class="b-sub b-ph">${shipLine}</div></div>
    ${SB.pen('title', 'Edit title')}<span class="b-sub b-dk" style="flex:0 1 auto">${shipLine}</span><button class="b-pen b-ph" data-drawer="settings" aria-label="Log settings and files" style="font-size:20px">⋯</button></div>`;
  const summary = d?.summary || (canAsk && d?.entries.length) ? SB.blk(`Summary${d?.summary ? ` · ${d.summary.source === 'claude' ? 'by Claude' : 'by you'}` : ''}${out ? ' · <b style="color:var(--amber)">out of date</b>' : ''}`, `
    <div id="lg-sum" class="claude-out">${d?.summary ? claudeHTML(d.summary.text) : '<p class="small muted">No summary yet.</p>'}</div>
    <div class="b-orrow">${canAsk && d?.entries.length ? `<button class="${d?.summary ? '' : 'primary'}" data-lg="summarise" ${busy ? 'disabled' : ''}>${d?.summary ? 'Redo' : 'Summarise the day'}</button>
      <select id="lg-style" aria-label="Summary style" class="b-inline-sel">${Object.entries(LG.STYLES).map(([k, v]) => `<option value="${k}" ${set.style === k ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>` : ''}
      ${d?.summary ? '<button class="ghost" data-lg="editsum">Edit</button><button class="ghost" data-lg="delsum">Remove</button>' : ''}</div>`) : '';
  const list = `<section class="b-blk b-loglist">${entries.map(e => entryHTML(e, s)).join('') || `<p class="b-sub" style="margin:0">${d?.entries.length ? 'Nothing under this filter.' : 'Nothing logged on this day yet.'}</p>`}</section>`;
  const write = `<section class="b-blk"><label for="lg-text" class="sr-only">Captain's log, ${esc(id)}</label>
    <textarea id="lg-text" rows="3" placeholder="Write in the captain's log…">${esc(draft())}</textarea>
    <div class="b-orrow">${isToday ? '' : '<label class="inline b-sub">Hour <input id="lg-hour" type="number" min="0" max="23" class="short" value="12"></label>'}
      <button class="primary" data-lg="add">Add</button><button data-lg="paste">Add Claude's notes…</button><span class="b-sub b-dk">⋯ holds auto-recording, Export as Markdown, Import, Clear the log</span></div></section>`;
  const overlay = ui.drawer === 'day' ? SB.drawer('Go to a day', `
      <div class="row wrap"><label class="inline">Year <input id="lg-y" type="number" class="short" value="${esc(LG.parseDayId(id).year)}"></label>
      <label class="inline">Day <input id="lg-d" type="number" min="1" max="365" class="short" value="${esc(LG.parseDayId(id).day)}"></label>
      <button class="primary" data-lg="go">Go</button><button data-lg="today" ${isToday ? 'disabled' : ''}>Today</button></div>
      <h3 class="b-lbl" style="margin-top:14px">Days in the log</h3>
      <div class="b-rows">${LG.days().slice().reverse().slice(0, 60).map(k => { const dd = LG.getDay(k); return `<button class="b-lr" data-lgday="${esc(k)}"><span>${esc(k)}${k === todayId() ? ' · Today' : ''}${dd?.title ? ` <span class="b-sub">${esc(dd.title)}</span>` : ''}</span><span class="b-sub">${dd?.entries.length || 0} ›</span></button>`; }).join('') || '<p class="b-sub">Nothing logged yet.</p>'}</div>`)
    : ui.drawer === 'title' ? SB.drawer(`Title for ${esc(id)}`, `<label>Title for the day<input id="lg-title" value="${esc(d?.title || '')}" placeholder="Optional"></label>`)
    : ui.drawer === 'settings' ? SB.drawer('Log settings and files', `
      <label class="check"><input type="checkbox" id="lg-auto" ${set.auto ? 'checked' : ''}> Record events automatically (jumps, moves, damage, repairs, passengers, cargo, money, fuel, crew, combat)</label>
      <div class="b-grid" style="--n:1;margin-top:10px"><button data-lg="export">Export as Markdown</button><button data-lg="import">Import Markdown…</button><button class="danger ghost" data-lg="clearall" ${LG.days().length ? '' : 'disabled'}>Clear the log…</button></div>
      <p class="small muted">${LG.days().length} day${LG.days().length === 1 ? '' : 's'} logged. The export is for reading, for Claude (put it in campaign/log/), and imports back without loss.</p>`) : '';
  const missions = MU.enabled() ? `<div class="b-dk">${MU.html()}</div>` : '';
  renderInto(root, `${tabs}
  <div class="${missions ? 'b-logcols' : ''}"><div class="b-sheet">
    ${dayRow}${titleRow}<div class="b-ph">${chips}</div>${summary}${list}${write}
  </div>${missions}</div>${overlay}`);
}

function entryHTML(e, s) {
  const other = e.shipId && s && e.shipId !== s.id ? store.get('ships', e.shipId)?.name : '';
  const src = e.source === 'claude' ? 'Claude' : e.source === 'app' ? 'auto' : (LG.KINDS[e.kind] || e.kind || 'note').toLowerCase();
  return `<div class="b-logrow src-${e.source}"><span class="log-h">${esc(LG.hourStr(e.hour))}</span><span class="log-i" title="${esc(LG.KINDS[e.kind] || e.kind)}" aria-label="${esc(LG.KINDS[e.kind] || e.kind)}">${ICON[e.kind] || '•'}</span>
    <span class="log-t">${other ? `<b>${esc(other)}:</b> ` : ''}${esc(e.text)} <span class="b-sub">${esc(src)}${e.edited ? ', edited' : ''}</span></span>
    <button class="b-pen" data-lge="${esc(e.id)}" aria-label="Edit entry">${SB.PEN}</button></div>`;
}

// What summaryPrompt can't look up itself (§5.1)
function summaryCtx(d) {
  const s = ship(); if (!s) return {};
  const moves = LG.sorted(d).filter(e => ['jump', 'move', 'arrive'].includes(e.kind) && (!e.shipId || e.shipId === s.id));
  const start = moves[0]?.data?.from ? sysName(moves[0].data.from) : s.location?.hex ? sysName(s.location.hex) : '';
  return { ship: `${s.name}${s.cls ? ` (${s.cls})` : ''}`, captain: captainOf(s), start, end: s.location?.hex ? sysName(s.location.hex) : '',
    state: { hull: `${s.hull?.cur ?? '?'}/${s.hull?.max ?? '?'}`, fuel: `${s.fuel?.cur ?? '?'}/${s.fuel?.max ?? '?'} t`, funds: cr(+s.finance?.funds || 0),
      crits: D.hits(s).map(h => `${h.loc} ${h.sev}`).join(', '), cargo: `${cargoUsed(s)}/${+s.cargo?.cap || 0} t` },
    aboard: M.list(s).map(p => ({ name: p.name || 'unnamed', cls: M.CLASSES[p.cls]?.name || p.cls, dest: p.dest ? sysName(p.dest) : '' })) };
}

export function bind(root, rerender, go) {
  root.addEventListener('lg-redraw', rerender);
  root.addEventListener('input', e => { if (e.target.id === 'lg-text') setDraft(e.target.value); });
  root.addEventListener('change', e => {
    if (tab === 'calendar') { if (CU.change(e) === 'rerender') rerender(); return; }
    if (MU.change(e)) return;
    const id = shownId();
    if (e.target.id === 'lg-title') { LG.setTitle(id, e.target.value); rerender(); }
    if (e.target.id === 'lg-auto') LG.setSetting('auto', e.target.checked);
    if (e.target.id === 'lg-style') LG.setSetting('style', e.target.value);
  });
  root.addEventListener('click', async e => {
    const tb = e.target.closest('[data-lgtab]')?.dataset.lgtab; if (tb) { tab = tb; ui.drawer = null; rerender(); return; }
    if (tab === 'log' && SB.drawerClick(e, ui, rerender)) return;
    const dk = e.target.closest('[data-lgday]')?.dataset.lgday; if (dk) { page = dk === todayId() ? null : dk; ui.drawer = null; rerender(); return; }
    if (e.target.closest('[data-ms]')) { await MU.click(e, rerender); return; }
    if (tab === 'calendar') { await CU.click(e, rerender, id => { tab = 'log'; page = id === todayId() ? null : id; rerender(); }); return; }
    const f = e.target.closest('[data-lgf]')?.dataset.lgf; if (f) { filter = f; rerender(); return; }
    const eid = e.target.closest('[data-lge]')?.dataset.lge; if (eid) { editDialog(eid, rerender); return; }
    const a = e.target.closest('[data-lg]')?.dataset.lg; if (!a) return;
    const id = shownId(); const d = LG.getDay(id);
    if (a === 'prev') page = LG.prevDay(id) || id;
    if (a === 'next') page = LG.nextDay(id) || id;
    if (a === 'today') { page = null; ui.drawer = null; }
    if (a === 'go') { const y = +$('#lg-y', root).value, dd = Math.min(365, Math.max(1, +$('#lg-d', root).value || 1)); page = LG.dayId({ year: y, day: dd }); if (page === todayId()) page = null; ui.drawer = null; }
    if (a === 'add') {
      const txt = $('#lg-text', root).value; if (!txt.trim()) { toast('Write something first'); return; }
      LG.addNote(txt, page && page !== todayId() ? { day: page, hour: +$('#lg-hour', root)?.value || 12 } : {});
      setDraft('');
    }
    if (a === 'paste') { pasteDialog(page && page !== todayId() ? page : null, rerender); return; }
    if (a === 'summarise' && d) {
      busy = true; const out = $('#lg-sum', root); const style = $('#lg-style', root)?.value || LG.settings().style;
      try { const txt = await askClaude(LG.summaryPrompt(d, style, summaryCtx(d)), x => { out.innerHTML = claudeHTML(x); }); LG.setSummary(id, txt, 'claude'); }
      catch (err) { toast(err?.message || 'Ask Claude failed'); }
      busy = false;
    }
    if (a === 'editsum' && d?.summary) { summaryDialog(id, rerender); return; }
    if (a === 'delsum' && d?.summary) { if (await confirmBox('Remove this summary?', 'Remove')) LG.setSummary(id, null); }
    if (a === 'export') {
      const md = LG.exportMarkdown({ ship: ship() ? `${ship().name}${ship().cls ? ` (${ship().cls})` : ''}` : '' });
      saveFile(`captains-log-${todayId()}.md`, new Blob([md], { type: 'text/markdown' })); return;
    }
    if (a === 'clearall') {
      const n = LG.days().length, ne = store.all('log').reduce((t, x) => t + (x.entries?.length || 0), 0); if (!n) return;
      if (!(await confirmBox(`Delete the whole captain's log: ${ne} entr${ne === 1 ? 'y' : 'ies'} over ${n} day${n === 1 ? '' : 's'}, with their titles and summaries? This cannot be undone, so export it as Markdown first if you want to keep it. Missions and the log settings are kept.`, 'Clear the log'))) return;
      LG.clearAll(); page = null; ui.drawer = null; toast("Captain's log cleared"); rerender(); return;
    }
    if (a === 'import') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.md,.markdown,.txt,text/markdown,text/plain';
      inp.onchange = async () => { const fl = inp.files[0]; if (!fl) return; const r = LG.importMarkdown(await fl.text()); toast(`Imported ${r.added} entr${r.added === 1 ? 'y' : 'ies'} over ${r.days} day${r.days === 1 ? '' : 's'}${r.skipped ? `; ${r.skipped} already there` : ''}`); rerender(); };
      inp.click(); return;
    }
    rerender();
  });
}

function editDialog(id, rerender) {
  const f = LG.findEntry(id); if (!f) return;
  const m = modal(`Log entry, ${f.d.id}`, `<p class="small muted">${esc(LG.KINDS[f.e.kind] || f.e.kind)} · ${f.e.source === 'user' ? 'your note' : f.e.source === 'claude' ? "Claude's entry" : 'recorded by the app'}${f.e.edited ? ', edited' : ''} · written ${esc(new Date(f.e.at).toLocaleString())}</p>
    <textarea id="le-text" rows="5">${esc(f.e.text)}</textarea>
    <div class="row wrap"><label class="inline">Hour <input id="le-hour" type="number" min="0" max="23" class="short" value="${f.e.hour}"></label>
      <span class="grow"></span><button class="ghost" id="le-del">Delete</button><button class="primary" id="le-ok">Save</button></div>`);
  $('#le-ok', m.el).onclick = () => { LG.editEntry(id, { text: $('#le-text', m.el).value, hour: +$('#le-hour', m.el).value }); m.close(); rerender(); };
  $('#le-del', m.el).onclick = async () => { if (await confirmBox('Delete this entry? This cannot be undone.')) { LG.deleteEntry(id); m.close(); rerender(); } };
}
function summaryDialog(id, rerender) {
  const d = LG.getDay(id);
  const m = modal(`Summary, ${id}`, `<textarea id="ls-text" rows="8">${esc(d.summary.text)}</textarea><div class="row end"><button class="primary" id="ls-ok">Save</button></div>`);
  $('#ls-ok', m.el).onclick = () => { LG.setSummary(id, $('#ls-text', m.el).value, 'user'); m.close(); rerender(); };
}
export function pasteDialog(day, rerender) {
  const m = modal("Add Claude's notes", `<p class="small muted">Paste text from the referee (Claude in a chat or in this folder). Each paragraph becomes one entry marked Claude, on ${esc(day || 'today')}. A paragraph starting with a time (14:00 or [14:00]) takes that hour; others go at ${day ? '12:00' : 'the campaign hour'}.</p>
    <textarea id="lp-text" rows="8"></textarea><div class="row end"><button class="primary" id="lp-ok">Add</button></div>`, { wide: true });
  $('#lp-ok', m.el).onclick = () => { const r = LG.addPaste($('#lp-text', m.el).value, { day }); toast(`${r.length} entr${r.length === 1 ? 'y' : 'ies'} added`); m.close(); rerender && rerender(); };
}

// The global Log button (§2.3): a note on today's page without leaving the current view
export function quickLog(go) {
  const t = now();
  const m = modal(`Captain's log, ${LG.dayId(t)} ${LG.hourStr(t.hour)}`, `<textarea id="ql-text" rows="4" placeholder="A note for today's log">${esc(draft())}</textarea>
    <div class="row wrap"><button class="ghost" id="ql-open">Open log</button><span class="grow"></span><button class="primary" id="ql-add">Add</button></div>`);
  const ta = $('#ql-text', m.el); ta.focus();
  ta.addEventListener('input', () => setDraft(ta.value));
  $('#ql-add', m.el).onclick = () => { if (!ta.value.trim()) { toast('Write something first'); return; } LG.addNote(ta.value); setDraft(''); m.close(); toast('Added to the log'); };
  $('#ql-open', m.el).onclick = () => { m.close(); page = null; go('log'); };
}
