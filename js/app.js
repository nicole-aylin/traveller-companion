import * as store from './store.js';
import * as crew from './crew.js';
import * as ship from './ship.js';
import * as map from './map.js';
import * as wizard from './wizard.js';
import * as trade from './trade.js';
import { $, $$, esc, modal, rolls, clearRolls, confirmBox, quickRoll, diceHTML, openRoll, saveFile } from './ui.js';
import { opts, setOpt, syncOptions, now, setClock, advance } from './campaign.js';
import { OPTIONS } from './companion.js';
import * as P from './ports.js';
import * as TO from './tradeopts.js';
import { stampStr } from './travel.js';
import * as NU from './names-ui.js';
import { seedDefaults } from './names.js';
import * as GEAR from './gear.js';
import * as logui from './log-ui.js';
import * as oracle from './oracle-ui.js';
import * as OR from './oracle.js';
import { chronicle } from './log.js';
import { hoursBetween } from './travel.js';

const VIEWS = {
  crew: { label: 'Crew', icon: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/>', mod: crew },
  ship: { label: 'Ship', icon: '<path d="M3 13h18l-3 6H6l-3-6Zm4-1V7l5-3 5 3v5"/>', mod: ship },
  map: { label: 'Map', icon: '<path d="M12 2 20 7v10l-8 5-8-5V7l8-5Z"/>', mod: map },
  create: { label: 'Create', icon: '', mod: wizard, under: 'map' },   // the WBH wizard: a tab of the Map view, not in the nav
  trade: { label: 'Trade', icon: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', mod: trade },
  oracle: { label: 'Oracle', icon: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V15M12 18h.01"/>', mod: oracle },
  log: { label: 'Log', icon: '<path d="M5 4h11l3 3v13H5zM8 9h8M8 13h8M8 17h5"/>', mod: logui },
};
// Views shown as tabs inside another view: the parent's nav item stays lit, and the tab bar sits above both
const SUBTABS = { map: [['map', 'Sector map'], ['create', 'Create system']] };
const parentOf = v => VIEWS[v]?.under || v;
let current = 'crew';
const roots = {};

function nav() {
  const on = parentOf(current);
  return Object.entries(VIEWS).filter(([, v]) => !v.under).map(([k, v]) => `<a href="#${k}" data-view="${k}" class="${k === on ? 'on' : ''}" ${k === on ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${v.icon}</svg><span>${v.label}</span></a>`).join('');
}
function drawNav() {
  $$('.nav').forEach(n => (n.innerHTML = nav()));
  const bar = $('#subtabs'); if (!bar) return;
  const tabs = SUBTABS[parentOf(current)];
  bar.hidden = !tabs || current === 'map';   // the map draws its own Sector map | Create system switch over the map (spec 27)
  bar.innerHTML = tabs ? `<div class="chips tabs" role="tablist" aria-label="${esc(VIEWS[parentOf(current)].label)} view">${tabs.map(([k, n]) => `<button role="tab" class="chip ${k === current ? 'on' : ''}" data-view="${k}" aria-selected="${k === current}">${esc(n)}</button>`).join('')}</div>` : '';
}

function render(view = current) {
  const root = roots[view]; if (!root) return;
  try { VIEWS[view].mod.render(root); } catch (e) { console.error(e); root.innerHTML = `<div class="card warn"><h3>Something went wrong</h3><p>${esc(e.message)}</p></div>`; }
}
function show(view, params = {}) {
  if (!VIEWS[view]) view = 'crew';
  if (view === 'create' && params.hex) wizard.openFor(params.hex);
  if (view === 'trade' && params.hex) trade.setHere(params.hex);
  if (view === 'map' && params.hex) map.selectHex(params.hex);
  current = view;
  for (const [k, el] of Object.entries(roots)) el.hidden = k !== view;
  drawNav();
  render(view);
  if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  document.title = `${VIEWS[view].label} · Traveller Companion`;
}
const go = (view, params) => { show(view, params); window.scrollTo({ top: 0 }); };

// Re-render when data changes, but not while someone is typing in this view
let lastInput = 0, pending = false, raf = 0;
const typing = () => { const a = document.activeElement; return a && roots[current]?.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(a.type))) && Date.now() - lastInput < 2000; };
function schedule() {
  if (typing()) { pending = true; return; }
  cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { pending = false; syncOptions(); render(); syncStatus(); });
}
document.addEventListener('input', () => { lastInput = Date.now(); }, true);
document.addEventListener('focusout', () => { if (pending) setTimeout(schedule, 0); });

function syncStatus() {
  const el = $('#sync'); if (!el) return;
  const s = store.status;
  el.className = 'sync ' + s.mode + (s.error ? ' err' : '');
  el.textContent = s.mode === 'db' ? (s.error ? 'Sync problem' : 'Synced') : s.mode === 'local' ? 'This device only' : 'Loading…';
  el.title = s.error || (s.mode === 'db' ? (s.backend === 'firebase' ? 'Saved to the shared campaign database' : 'Saved to your account and synced across devices') : '');
  const c = $('#clock-btn span'); if (c) c.textContent = stampStr(now());
}

// Campaign settings: Companion option switches and the clock (spec 10 §0.3, §0.2)
function settingsDialog() {
  const m = modal('Campaign settings', '<div id="st"></div>', { wide: true });
  // A hand change of the clock over a day goes in the captain's log (L12)
  const clockLog = (before, why) => { const after = now(); const h = hoursBetween(before, after); if (Math.abs(h) > 24) chronicle('clock', `Clock ${h > 0 ? 'advanced' : 'set back'} ${fmtH(Math.abs(h))} by hand (${stampStr(before)} → ${stampStr(after)})${why ? ': ' + why : ''}.`, { data: { from: before, to: after } }); };
  const fmtH = h => (h >= 48 ? `${+(h / 24).toFixed(1)} days` : `${h} hours`);
  const draw = () => {
    const o = opts(); const t = now();
    $('#st', m.el).innerHTML = `
      <h3>Campaign clock</h3>
      <div class="row wrap"><label class="inline">Year <input id="st-y" type="number" class="short" value="${t.year}"></label>
        <label class="inline">Day <input id="st-d" type="number" min="1" max="365" class="short" value="${t.day}"></label>
        <label class="inline">Hour <input id="st-h" type="number" min="0" max="23" class="short" value="${t.hour || 0}"></label>
        <button class="ghost" data-adv="1">+1 h</button><button class="ghost" data-adv="6">+6 h</button><button class="ghost" data-adv="24">+1 day</button><button class="ghost" data-adv="168">+1 week</button></div>
      <p class="small muted">Now ${esc(stampStr(t))}. Conditions, jump sickness and positions follow this clock.</p>
      <h3>Companion rules</h3>
      <p class="small muted">Optional rules from the Traveller Companion. Each can be switched on or off at any time; off means the app behaves as before.</p>
      <div class="row wrap"><button class="ghost" data-allopts="1">Turn all on (house rule HR-6)</button><button class="ghost" data-allopts="defaults">Back to defaults</button></div>
      <div class="opts">${OPTIONS.map(x => `<label class="check"><input type="checkbox" data-opt="${x.key}" ${o[x.key] ? 'checked' : ''}> ${esc(x.label)} <span class="muted small">(§${x.sec}, ${esc(x.page)})</span></label>`).join('')}</div>
      ${o.portTrade && !o.portDetail ? '<p class="small neg">Starport trade effects need Starport detail on.</p>' : ''}
      <h3>Starports</h3>
      <p class="small muted">From GURPS Traveller: Starports and Far Trader, used for structure and numbers only: every roll stays Mongoose.</p>
      <div class="opts">${P.PORT_OPTIONS.map(x => `<label class="check"><input type="checkbox" data-topt="${x.key}" ${P.tradeOpts()[x.key] ? 'checked' : ''}> ${esc(x.label)}</label>`).join('')}</div>
      <div class="row wrap"><button class="ghost" data-alltopts="1">Turn all on (house rule HR-7)</button><button class="ghost" data-alltopts="defaults">Back to defaults</button></div>
      ${P.tradeOpts().detention && !o.law ? '<p class="small neg">The arrest tool needs the Companion law option on.</p>' : ''}
      <h3>Trade rules</h3>
      <p class="small muted">From GURPS Far Trader and Stars Without Number: Suns of Gold, used for structure and numbers only: every roll stays Mongoose (house rules HR-2, HR-3).</p>
      <label class="inline">Preset <select data-tpreset="1">${Object.entries(TO.ECON_PRESETS).map(([k, p]) => `<option value="${k}" ${TO.presetOf() === k ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}${TO.presetOf() === 'custom' ? '<option value="custom" selected>Custom</option>' : ''}</select></label>
      <div class="opts">${TO.ECON_OPTIONS.map(x => { const v = P.tradeOpts()[x.key];
        if (Array.isArray(x.type)) return `<label class="inline">${esc(x.label)} <select data-topt="${x.key}">${x.type.map(([k, n]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
        if (x.type === 'number') return `<label class="inline">${esc(x.label)} <input class="short" type="number" min="${x.min}" max="${x.max}" data-topt="${x.key}" value="${esc(v)}"></label>`;
        return `<label class="check"><input type="checkbox" data-topt="${x.key}" ${v ? 'checked' : ''}> ${esc(x.label)}</label>`; }).join('')}</div>
      ${P.tradeOpts().stocks && !P.tradeOpts().finance ? '<p class="small neg">The stock market needs loans and business organisation on.</p>' : ''}
      <h3>Book data</h3>
      <p class="small muted">${(() => { const c = GEAR.catalogue(); return GEAR.hasCatalogue() ? `${c.weapons.length} weapons, ${c.armour.length} armour types and ${(c.items || []).length} other items in the campaign database${c.importedAt ? `, imported ${esc(c.importedAt.slice(0, 10))}` : ''}.` : 'No catalogue yet: the weapon and armour dropdowns on the Crew page are empty until you import one.'; })()}
        The catalogue is kept only in the campaign database, not in the app's code. The Trade view's Shopping tab searches it. Importing adds new items and updates ones with the same name; items added in play are kept.</p>
      <p class="small muted">${OR.hasTables() ? `Oracle tables (Mythic Fate Chart, Event Focus and Meaning; Solo NPC Reactions and Colourful Locals) in the campaign database${OR.tables().importedAt ? `, imported ${esc(OR.tables().importedAt.slice(0, 10))}` : ''}.` : 'No oracle tables yet: the Oracle view has only the scene check until you import them.'}</p>
      <div class="row wrap"><button class="ghost" data-gear="import">Import data file…</button><span class="small muted">From <code>campaign/data</code>: <code>gear-catalogue.json</code> or <code>oracle-tables.json</code></span></div>
      <p class="small" id="st-gear" aria-live="polite"></p>
      <h3>Saved data</h3>
      <p class="small muted">${esc(store.status.mode === 'db' ? (store.status.backend === 'firebase' ? 'Saved to the shared campaign database.' : 'Saved to the Claude artifact database.') : 'Saved in this browser only.')}${store.account.email ? ' Signed in as ' + esc(store.account.email) + '.' : ''}</p>
      <div class="row wrap"><button class="ghost" data-backup="save">Download backup</button><button class="ghost" data-backup="load">Restore from backup…</button>${store.account.signOut ? '<button class="ghost" data-backup="signout">Sign out</button>' : ''}</div>
      <p class="small muted">A backup holds every character, ship, system, market and setting. Restoring adds its records and overwrites ones with the same ID; it deletes nothing.</p>
      <p class="small" id="st-bk" aria-live="polite"></p>`;
  };
  m.el.addEventListener('click', e => {
    if (!e.target.closest('[data-gear="import"]')) return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return; const out = $('#st-gear', m.el);
      try {
        const data = JSON.parse(await f.text());
        if (OR.isTablesFile(data)) { const n = OR.importTables(data); out.textContent = `Oracle tables imported: ${n.odds} odds, ${n.action} actions, ${n.subject} subjects, ${n.locals} locals.`; }
        else { const n = GEAR.importCatalogue(data); out.textContent = `Gear catalogue imported: ${n.added} added, ${n.updated} updated${n.kept ? `, ${n.kept} added in play kept as they were` : ''}.`; }
        setTimeout(() => { const msg = out.textContent; draw(); $('#st-gear', m.el).textContent = msg; }, 300);
      } catch (err) { out.textContent = 'Could not import: ' + (err?.message || err); }
    };
    inp.click();
  });
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-backup]')?.dataset.backup; if (!b) return;
    const out = $('#st-bk', m.el);
    if (b === 'signout') { store.account.signOut(); return; }
    if (b === 'save') {
      const blob = new Blob([JSON.stringify(store.exportAll(), null, 1)], { type: 'application/json' });
      saveFile(`traveller-backup-${new Date().toISOString().slice(0, 10)}.json`, blob);
      return;
    }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        out.textContent = 'Restoring…';
        const r = await store.importAll(data, (d, t) => { out.textContent = `Restoring… ${d} of ${t}`; });
        out.textContent = r.failed ? `Restored ${r.total - r.failed} of ${r.total} records; ${r.failed} could not be saved.` : `Restored ${r.total} records.`;
        syncOptions(); syncStatus();
      } catch (err) { out.textContent = 'Could not restore: ' + (err?.message || err); }
    };
    inp.click();
  });
  m.el.addEventListener('change', e => {
    const k = e.target.dataset.opt; if (k) { setOpt(k, e.target.checked); setTimeout(draw, 0); return; }
    const tk = e.target.dataset.topt; if (tk) { P.setTradeOpt(tk, e.target.type === 'checkbox' ? e.target.checked : e.target.value); setTimeout(draw, 0); return; }
    if (e.target.dataset.tpreset && TO.ECON_PRESETS[e.target.value]) { TO.setTradeOpts(TO.ECON_PRESETS[e.target.value].set); setTimeout(draw, 0); return; }
    if (['st-y', 'st-d', 'st-h'].includes(e.target.id)) { const before = now(); setTimeout(() => clockLog(before), 0); setClock({ year: +$('#st-y', m.el).value || 0, day: Math.min(365, Math.max(1, +$('#st-d', m.el).value || 1)), hour: Math.min(23, Math.max(0, +$('#st-h', m.el).value || 0)) }); setTimeout(() => { draw(); syncStatus(); }, 0); }
  });
  m.el.addEventListener('click', e => { const ta = e.target.closest('[data-alltopts]')?.dataset.alltopts; if (ta) { for (const x of P.PORT_OPTIONS) P.setTradeOpt(x.key, ta === 'defaults' ? x.def : true); setTimeout(draw, 0); return; } const all = e.target.closest('[data-allopts]')?.dataset.allopts; if (all) { for (const x of OPTIONS) setOpt(x.key, all === 'defaults' ? x.def : true); setTimeout(draw, 0); return; } const h = e.target.closest('[data-adv]')?.dataset.adv; if (h) { const before = now(); advance(+h, 'set by hand'); clockLog(before); setTimeout(() => { draw(); syncStatus(); }, 0); } });
  draw();
}

function rollLogDialog() {
  const m = modal('Dice', `
    <div class="row wrap quick">${['1D', '2D', '3D', 'D3', 'D66', '1D+1', '2D+2', '1DD'].map(x => `<button data-q="${x}">${x}</button>`).join('')}</div>
    <form id="q-form" class="row"><input id="q-expr" placeholder="e.g. 4D+2" aria-label="Dice expression"><button class="primary">Roll</button><button type="button" id="q-task" class="ghost">Task check…</button></form>
    <div id="q-out" aria-live="polite"></div>
    <h3>Oracle and names</h3><div class="row wrap"><button class="ghost" id="q-oracle">Oracle (Fate Chart)…</button><button class="ghost" data-names="npc">NPC name</button><button class="ghost" data-names="ship">Ship name</button><button class="ghost" data-names="system">System name</button></div>
    <div class="row between"><h3>Recent rolls</h3><button class="ghost small danger" id="q-clear">Clear</button></div><ol class="rolllog" id="q-log"></ol>
    <p class="small muted">The last 60 rolls, kept in this browser only.</p>`);
  const draw = () => { $('#q-clear', m.el).disabled = !rolls().length; $('#q-log', m.el).innerHTML = rolls().map(r => `<li><b>${esc(r.total)}</b> ${esc(r.label)}${r.effect != null ? ` <span class="muted">vs ${r.target}+, Effect ${r.effect >= 0 ? '+' : ''}${r.effect}</span>` : ''} <span class="muted small">${new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></li>`).join('') || '<li class="muted">No rolls yet.</li>'; };
  const doRoll = expr => {
    let r;
    if (expr.toUpperCase() === 'D66') { const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6); r = { dice: [a, b], total: a * 10 + b }; import('./ui.js').then(u => u.logRoll({ label: 'D66', total: r.total, dice: r.dice })); }
    else r = quickRoll(expr);
    $('#q-out', m.el).innerHTML = r ? `<div class="result"><div class="dice">${diceHTML(r.dice)}</div><div><div class="big-num">${r.total}</div><div>${esc(expr.toUpperCase())}</div></div></div>` : `<p>Can't read "${esc(expr)}". Try 2D, 3D+1, D3 or 1DD.</p>`;
    setTimeout(draw, 0);
  };
  m.el.addEventListener('click', e => { const q = e.target.closest('[data-q]')?.dataset.q; if (q) doRoll(q); if (e.target.id === 'q-clear') { confirmBox(`Clear the ${rolls().length} recent roll${rolls().length === 1 ? '' : 's'} saved in this browser? This cannot be undone.`, 'Clear').then(ok => { if (ok) { clearRolls(); draw(); } }); return; } if (e.target.id === 'q-task') { m.close(); openRoll({ title: 'Task check' }); } if (e.target.id === 'q-oracle') { m.close(); go('oracle'); } const nk = e.target.closest('[data-names]')?.dataset.names; if (nk) { m.close(); NU.openPicker({ kind: nk, switchKind: true }); } });
  $('#q-form', m.el).addEventListener('submit', e => { e.preventDefault(); const v = $('#q-expr', m.el).value.trim(); if (v) doRoll(v); });
  draw();
}

async function boot() {
  const main = $('#main');
  const sub = document.createElement('div'); sub.id = 'subtabs'; sub.hidden = true; main.append(sub);
  for (const k of Object.keys(VIEWS)) {
    const el = document.createElement('div'); el.className = 'view'; el.id = 'view-' + k; el.hidden = true;
    main.append(el); roots[k] = el;
    VIEWS[k].mod.bind(el, () => { if (current === k) render(k); }, go);
  }
  $('#dice-btn').addEventListener('click', rollLogDialog);
  $('#log-btn')?.addEventListener('click', () => logui.quickLog(go));
  $('#settings-btn')?.addEventListener('click', settingsDialog);
  $('#clock-btn')?.addEventListener('click', settingsDialog);
  store.onChange(schedule);
  store.onChange(c => { if (c === 'names' || c === '*') seedDefaults(); });
  NU.install();
  window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v !== current && VIEWS[v]) show(v); });
  document.addEventListener('click', e => { const a = e.target.closest('a[data-view], #subtabs [data-view]'); if (a) { e.preventDefault(); go(a.dataset.view); } });
  // anchors like href="#map" inside views
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]:not([data-view])'); if (a && !e.defaultPrevented && VIEWS[a.getAttribute('href').slice(1)]) { e.preventDefault(); go(a.getAttribute('href').slice(1)); } });
  const first = location.hash.slice(1);
  show(VIEWS[first] ? first : 'crew');
  syncStatus();
  // ?local on localhost runs on this browser's storage without signing in (layout work and testing)
  await store.init({ local: /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('local') });
  seedDefaults();
  syncOptions();
  syncStatus();
  render();
}
boot();
