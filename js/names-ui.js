// The name picker: a die button beside a name field opens six suggestions (docs/01-architecture.md "Names").
import * as store from './store.js';
import * as N from './names.js';
import { $, esc, modal, toast, confirmBox, getPath, setPath } from './ui.js';

const DIE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/><circle cx="15" cy="9" r="1.3"/><circle cx="9" cy="15" r="1.3"/></svg>';

// The button. ctx: { uwp, zone } for systems; { nickname } for NPCs
export const nameBtn = (kind, target, ctx = null) =>
  `<button type="button" class="icon name-die" data-namepick="${esc(kind)}" data-target="${esc(target)}"${ctx ? ` data-ctx="${esc(JSON.stringify(ctx))}"` : ''} aria-label="Suggest a name" title="Suggest a name">${DIE}</button>`;

let installed = false;
export function install() {
  if (installed) return; installed = true;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-namepick]'); if (!b) return;
    e.preventDefault();
    let ctx = null; try { ctx = b.dataset.ctx ? JSON.parse(b.dataset.ctx) : null; } catch {}
    openPicker({ kind: b.dataset.namepick, input: document.getElementById(b.dataset.target), ctx });
  });
}

const pct = v => Math.round((+v || 0) * 100);

// input: the field to fill (or none: tap copies to the clipboard). switchKind: show the kind switch.
export function openPicker({ kind, input = null, ctx = null, switchKind = false }) {
  const m = modal(input ? 'Suggest a name' : 'Names', '<div id="np"></div>', { wide: false });
  const root = $('#np', m.el);
  let rows = [], panel = null, edit = null;
  const over = () => (kind === 'npc' && ctx?.nickname != null ? { nickname: ctx.nickname } : {});
  const reroll = () => { rows = N.suggest(kind, 6, { ctx, over: over(), exclude: rows.map(r => r.text) }); };
  const one = i => { const keep = rows.filter((_, j) => j !== i).map(r => r.text); rows[i] = N.suggest(kind, 1, { ctx, over: over(), exclude: [...keep, rows[i].text] })[0]; };

  const chips = (key, choices, val) => `<div class="chips np-chips" role="group">${choices.map(([k, l]) => `<button type="button" class="chip ${val === k ? 'on' : ''}" data-pref="${key}" data-val="${esc(k)}" aria-pressed="${val === k}">${esc(l)}</button>`).join('')}</div>`;

  function options() {
    const p = N.prefs(kind), d = N.lists(kind);
    const num = (key, v) => `<label class="inline">${esc({ builder: 'Built names', double: 'Double-barrelled surnames', nickname: 'Nicknames', tables: 'Names from the d66 tables' }[key])} <input type="number" class="short" min="0" max="100" step="5" data-pct="${key}" value="${pct(v)}"> %</label>`;
    const ticks = (key, items, sel) => `<div class="row wrap tight"><button type="button" class="ghost small" data-all="${key}">All</button><button type="button" class="ghost small" data-none="${key}">None</button></div>
      <div class="opts np-ticks">${items.map(c => `<label class="check"><input type="checkbox" data-tick="${key}" value="${esc(c.key)}" ${!sel || sel.includes(c.key) ? 'checked' : ''}> ${esc(c.label)}</label>`).join('')}</div>`;
    let h = '';
    if (kind === 'system') h = `<h4>Categories</h4>${ticks('categories', d.categories, p.categories)}
      <div class="row wrap">${num('builder', p.builder)}<label class="check"><input type="checkbox" data-fit="1" ${p.fit ? 'checked' : ''}> Fit to the system's UWP</label></div>`;
    if (kind === 'npc') h = `<div class="row wrap"><label class="inline">Surname <select data-sel="mix"><option value="mixed" ${p.mix === 'mixed' ? 'selected' : ''}>from any culture (mixed)</option><option value="matched" ${p.mix === 'matched' ? 'selected' : ''}>same culture as the first name</option></select></label></div>
      <div class="row wrap">${num('double', p.double)}${ctx?.nickname == null ? num('nickname', p.nickname) : ''}</div>
      <h4>Cultures</h4>${ticks('cultures', d.cultures, p.cultures)}`;
    if (kind === 'ship') h = `<div class="row wrap">${num('tables', p.tables)}</div>`;
    const ret = N.retired();
    h += `<h4>Never suggested (${ret.length})</h4>${ret.length ? `<div class="chips np-ret">${ret.map(x => `<button type="button" class="chip" data-unretire="${esc(x)}" title="Suggest it again">${esc(x)} ✕</button>`).join('')}</div><button type="button" class="ghost small" data-clearret="1">Clear the list</button>` : '<p class="small muted">None. Use ✕ on a suggestion to stop it coming up again.</p>'}`;
    return h;
  }

  // Every list of a kind, as [path, label] for the editor
  function listPaths() {
    const d = N.lists(kind);
    if (kind === 'system') return [...d.categories.map((c, i) => [`categories.${i}.names`, c.label]), ['roots', 'Builder: roots'], ['suffixes', 'Builder: suffixes'], ['modifiers', 'Builder: modifiers (___ is the name)']];
    if (kind === 'npc') return [...d.cultures.flatMap((c, i) => [['male', 'male first names'], ['female', 'female first names'], ['surnames', 'surnames']].map(([f, l]) => [`cultures.${i}.${f}`, `${c.label}: ${l}`])), ['neutral', 'Gender-neutral first names'], ['nicknames', 'Spacer nicknames']];
    return [...Object.keys(d.lists).map(k => [`lists.${k}`, N.LIST_LABEL[k] || k]), ...Object.keys(d.tables).map(k => [`tables.${k}`, `d66 table: ${N.TABLE_LABEL[k] || k} (36 lines, 11 to 66)`])];
  }
  function editor() {
    const paths = listPaths(); if (!edit || !paths.some(([p]) => p === edit)) edit = paths[0][0];
    const cur = getPath(N.lists(kind), edit) || [];
    return `<p class="small muted">${N.fromDatabase(kind) ? 'These lists are saved in the campaign database, so every device uses them.' : 'These are the default lists. They are copied to the campaign database when it connects.'} One name per line.</p>
      <label>List <select data-edit="1">${paths.map(([p, l]) => `<option value="${esc(p)}" ${p === edit ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <textarea id="np-text" rows="12" aria-label="Names, one per line">${esc(cur.join('\n'))}</textarea>
      <p class="small" id="np-msg" aria-live="polite">${cur.length} names.</p>
      <div class="row wrap"><button type="button" class="primary" data-savelist="1">Save list</button><button type="button" class="ghost danger" data-reset="1">Reset all ${esc(N.KIND_LABEL[kind].toLowerCase())} lists to the defaults</button></div>`;
  }

  function draw() {
    const p = N.prefs(kind);
    root.innerHTML = `
      ${switchKind ? chips('_kind', N.KINDS.map(k => [k, N.KIND_LABEL[k]]), kind) : ''}
      ${kind === 'ship' ? chips('type', N.SHIP_TYPES, p.type) : ''}
      ${kind === 'npc' ? chips('gender', [['any', 'Any'], ['male', 'Male'], ['female', 'Female'], ['neutral', 'Neutral']], p.gender) : ''}
      <ul class="np-list">${rows.map((r, i) => `<li><button type="button" class="np-use" data-use="${i}"><b>${r.prefix ? `<span class="muted">${esc(r.prefix)}</span> ` : ''}${esc(r.text)}</b><span class="small muted">${esc(r.source)}</span></button><button type="button" class="icon np-x" data-retire="${i}" aria-label="Never suggest ${esc(r.text)}" title="Never suggest">✕</button></li>`).join('')}</ul>
      <p class="small muted">${input ? 'Tap a name to use it.' : 'Tap a name to copy it.'}${kind === 'ship' ? ' The prefix is a suggestion and is not added to the name.' : ''}</p>
      <div class="row wrap"><button type="button" class="primary" data-reroll="1">Reroll</button><button type="button" class="ghost" data-panel="more" aria-expanded="${panel === 'more'}">Options</button><button type="button" class="ghost" data-panel="edit" aria-expanded="${panel === 'edit'}">Edit lists</button></div>
      ${panel === 'more' ? `<div class="np-panel">${options()}</div>` : panel === 'edit' ? `<div class="np-panel">${editor()}</div>` : ''}`;
  }
  const redraw = () => { reroll(); draw(); };

  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.use != null) {
      const r = rows[+b.dataset.use];
      if (input) {
        // the page may have redrawn while the picker was open (a database update): use the field on screen now
        if (!input.isConnected && input.id) input = document.getElementById(input.id) || input;
        input.value = r.text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        m.close();
      } else {
        try { await navigator.clipboard.writeText(r.text); toast(`Copied ${r.text}`); } catch { toast(r.text); }
      }
      return;
    }
    if (b.dataset.retire != null) { const i = +b.dataset.retire; N.retire(rows[i].text); one(i); draw(); return; }
    if (b.dataset.reroll) { redraw(); return; }
    if (b.dataset.panel) { panel = panel === b.dataset.panel ? null : b.dataset.panel; draw(); return; }
    if (b.dataset.pref === '_kind') { kind = b.dataset.val; edit = null; redraw(); return; }
    if (b.dataset.pref) { N.setPref(kind, b.dataset.pref, b.dataset.val); redraw(); return; }
    if (b.dataset.all || b.dataset.none) { const key = b.dataset.all || b.dataset.none; N.setPref(kind, key, b.dataset.all ? null : []); redraw(); return; }
    if (b.dataset.unretire) { N.unretire(b.dataset.unretire); draw(); return; }
    if (b.dataset.clearret) { N.clearRetired(); draw(); return; }
    if (b.dataset.savelist) {
      const vals = [...new Set($('#np-text', root).value.split('\n').map(x => x.trim()).filter(Boolean))];
      const msg = $('#np-msg', root);
      if (edit.startsWith('tables.') && vals.length !== 36) { msg.textContent = `A d66 table needs exactly 36 lines (it has ${vals.length}).`; msg.className = 'small neg'; return; }
      if (!vals.length) { msg.textContent = 'A list needs at least one name.'; msg.className = 'small neg'; return; }
      const doc = store.thaw(N.lists(kind)); doc.id = kind; setPath(doc, edit, vals);
      store.put('names', doc, 0); toast(`Saved ${vals.length} names`); redraw(); return;
    }
    if (b.dataset.reset) {
      if (await confirmBox(`Replace every ${N.KIND_LABEL[kind].toLowerCase()} list with the defaults from the campaign files? Changes made here are lost.`, 'Reset')) { N.resetDefaults(kind); redraw(); }
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.pct) { N.setPref(kind, t.dataset.pct, Math.min(100, Math.max(0, +t.value || 0)) / 100); redraw(); return; }
    if (t.dataset.fit) { N.setPref(kind, 'fit', t.checked); redraw(); return; }
    if (t.dataset.sel) { N.setPref(kind, t.dataset.sel, t.value); redraw(); return; }
    if (t.dataset.tick) {
      const key = t.dataset.tick;
      const sel = [...root.querySelectorAll(`[data-tick="${key}"]`)].filter(x => x.checked).map(x => x.value);
      N.setPref(kind, key, sel.length === root.querySelectorAll(`[data-tick="${key}"]`).length ? null : sel); redraw(); return;
    }
    if (t.dataset.edit) { edit = t.value; draw(); }
  });
  redraw();
  return m;
}
