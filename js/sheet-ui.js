// Option B layout parts: play sheets that show values, with every input in a drawer (spec 27).
// A view keeps one open drawer or menu at a time in its own state and draws it with drawer() or menu() at the
// end of its HTML, so the drawer's inputs live inside the view's container and its handlers keep working.
import { esc } from './ui.js';

export const PEN = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>';

// A labelled block. right: HTML for the header's right side (usually pen()).
export const blk = (label, body, { right = '', cls = '', attrs = '' } = {}) =>
  `<section class="b-blk ${cls}" ${attrs}>${label || right ? `<div class="b-bh"><h3 class="b-lbl">${label}</h3>${right}</div>` : ''}${body}</section>`;

// The pencil (or a word) that opens a drawer
export const pen = (key, label = 'Edit', word = false) =>
  `<button class="b-pen${word ? ' word' : ''}" data-drawer="${esc(key)}" aria-label="${esc(label)}">${word ? esc(label) : PEN}</button>`;

// A tile: a label over a value. attrs make it a button (data-drawer, data-roll…)
export const tile = (label, value, { attrs = '', extra = '', cls = '' } = {}) =>
  `<button class="b-tile ${cls}" ${attrs}><span class="b-lbl">${label}</span><b>${value}</b>${extra}</button>`;

export const bar = (pct, colour) => `<span class="b-meter"><span style="width:${Math.max(0, Math.min(100, pct))}%;background:${colour}"></span></span>`;

// A list row that opens something
export const row = (left, right, attrs = '') => `<button class="b-lr" ${attrs}><span>${left}</span><span class="b-sub">${right} ›</span></button>`;
export const link = (left, right, attrs = '') => `<button class="b-lk" ${attrs}><span>${left}</span><i>${right ? right + ' ' : ''}›</i></button>`;

// Segmented control. items: [[value, label, attrs]]
export const seg = (items, on, cls = '') =>
  `<div class="b-seg ${cls}" role="tablist">${items.map(([v, n, a = '']) => `<button role="tab" class="${v === on ? 'on' : ''}" aria-selected="${v === on}" ${a}>${n}</button>`).join('')}</div>`;

// The switcher row: name ▾, + New, Tools ▾
// tools: true for the Tools menu, false for none, or HTML for a button of the page's own; newAttrs '' leaves + New out
export const switcher = (name, { newAttrs = '', newLabel = 'New', tools = true } = {}) =>
  `<div class="b-sw"><button class="b-who" data-drawer="menu:switch" aria-haspopup="dialog"><span>${esc(name)}</span><i aria-hidden="true">▾</i></button>
  ${newAttrs ? `<button class="b-sq" ${newAttrs} aria-label="${esc(newLabel)}">+ New</button>` : ''}${tools === true ? '<button class="b-sq" data-drawer="menu:tools" aria-haspopup="dialog">Tools ▾</button>' : tools || ''}</div>`;

// A back row for a view opened from Tools (phone)
export const backRow = (backAttrs, backLabel, title, tools = true) =>
  `<div class="b-sw b-back"><button class="b-sq" ${backAttrs}>‹ ${esc(backLabel)}</button><h1 class="b-title">${esc(title)}</h1>${tools ? '<button class="b-sq" data-drawer="menu:tools" aria-haspopup="dialog">Tools ▾</button>' : ''}</div>`;

// A side drawer (desktop) or full-screen sheet (phone) holding a card's inputs
export const drawer = (title, body, { wide = false } = {}) =>
  `<div class="b-dim" data-drawer-close></div><aside class="b-drawer${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
  <header><h2>${esc(title)}</h2><button class="b-done" data-drawer-close>Done</button></header><div class="b-drawer-body">${body}</div></aside>`;

// A menu sheet: rows of [label, sub, attrs, {on, danger, group}]
export const menu = (title, rows, hint = '') =>
  `<div class="b-dim" data-drawer-close></div><aside class="b-menu" role="dialog" aria-modal="true" aria-label="${esc(title)}">
  <header><h2>${esc(title)}</h2><button class="b-done" data-drawer-close>Close</button></header>${hint ? `<p class="b-sub b-hint">${hint}</p>` : ''}
  <div class="b-menu-rows">${rows.map(r => typeof r === 'string' ? `<div class="b-menu-group">${esc(r)}</div>`
    : `<button class="b-menu-row${r[3]?.danger ? ' b-danger' : ''}" ${r[2] || ''}><span><b>${r[0]}</b>${r[1] ? `<span class="b-sub">${r[1]}</span>` : ''}</span>${r[3]?.on ? '<i aria-label="current">✓</i>' : ''}</button>`).join('')}</div></aside>`;

// Shared click handling for drawers and menus. state: { drawer }. Returns true when it handled the click.
export function drawerClick(e, state, rerender) {
  const open = e.target.closest('[data-drawer]');
  // A drawer opened from inside another drawer goes back to it when closed (state.back)
  if (open) { const from = open.closest('.b-drawer') && state.drawer && !String(state.drawer).startsWith('menu:') ? state.drawer : null; state.back = from && from !== open.dataset.drawer ? from : null; state.drawer = open.dataset.drawer; rerender(); focusDrawer(); return true; }
  if (e.target.closest('[data-drawer-close]')) { state.drawer = state.back || null; state.back = null; rerender(); if (state.drawer) focusDrawer(); return true; }
  return false;
}
export function focusDrawer() { setTimeout(() => document.querySelector('.b-drawer .b-done, .b-menu .b-done')?.focus({ preventScroll: true }), 0); }

// Escape closes the open drawer or menu, whichever view drew it
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const b = document.querySelector('.view:not([hidden]) .b-drawer .b-done, .view:not([hidden]) .b-menu .b-done');
  if (b && !document.querySelector('.modal-wrap')) { e.preventDefault(); b.click(); }
});

// Press and hold (500 ms) on matching elements calls fn(el); a hold cancels the click that follows
export function onHold(root, selector, fn) {
  let t = null, held = false;
  root.addEventListener('pointerdown', e => { const el = e.target.closest(selector); if (!el) return; held = false; t = setTimeout(() => { held = true; fn(el); }, 500); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => root.addEventListener(k, () => clearTimeout(t)));
  root.addEventListener('click', e => { if (held && e.target.closest(selector)) { e.stopImmediatePropagation(); e.preventDefault(); held = false; } }, true);
  root.addEventListener('contextmenu', e => { if (e.target.closest(selector)) e.preventDefault(); });
}
