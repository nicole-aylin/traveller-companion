// Creatures tab (Crew view) and the animal encounter dialog (Companion p.87-103; Core p.83-90; spec §12).
import * as store from './store.js';
import * as AN from './animals.js';
import { rollExpr, nd, sum, d6 } from './dice.js';
import { $, esc, sgn, modal, toast, logRoll, quickCheck, resultHTML, skillLevel, confirmBox } from './ui.js';
import { charDM } from './rules.js';
import * as SB from './sheet-ui.js';

let sel = null;
const list = () => store.all('creatures').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
const tv = (cr, k) => AN.traitVal(cr, k);
const num = v => parseInt(String(v || '').replace(/[^-\d]/g, ''), 10) || 0;

// Option B (spec 27): the creature sheet, its edit and list drawers, and the encounter on the page.
// They use data-cr attributes, because the Crew page has drawers of its own.
const ui = { drawer: null };
let pageEnc = null;   // the encounter running on this page: { st, options }
const own = h => h.replace(/data-drawer-close(="")?/g, 'data-cr="close"');
const cap = t => t ? t[0].toUpperCase() + t.slice(1) : '';
const traitStr = cr => (cr.traits || []).map(t => `${t.key}${t.value ? ` (${t.value})` : ''}`).join(', ');
function sheetLine(cr) {
  return [cap(cr.diet), cap(cr.behaviour), cr.hits != null ? `Hits ${cr.hits}` : 'Hits set by the referee', cr.speed && `Speed ${cr.speed}`,
    tv(cr, 'Armour') != null && `Armour ${tv(cr, 'Armour')}`, (cr.attacks || []).map(a => `${a.name} ${a.damage}`).join(', ')].filter(Boolean).map(esc).join(' · ');
}
function sheetKV(cr) {
  const kv = [['Hits', cr.hits ?? '–'], ['Speed', cr.speed || '–'], ['Diet', cap(cr.diet)], ['Behaviour', cap(cr.behaviour)],
    ['Skills', (cr.skills || []).map(s => `${s.name}${s.spec ? ` (${s.spec})` : ''} ${s.level}`).join(', ') || 'Athletics 0, Survival 0'],
    ['Attacks', (cr.attacks || []).map(a => `${a.name} (${a.damage})`).join(', ') || '–'], ['Traits', traitStr(cr) || 'none'],
    ['Habitat', (cr.habitat || []).map(h => AN.HABITAT_NAMES[h] || h).join(', ') || '–']];
  return `<dl class="b-kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(String(v))}</dd>`).join('')}</dl>
    <p class="b-sub" style="font-size:12px;margin:0">Placed on hexes: ${cr.homeworlds?.length ? esc(cr.homeworlds.join(' ')) : 'anywhere it fits'}${cr.notes ? ` · ${esc(cr.notes)}` : ''}${cr.source ? ` · ${esc(cr.source)}${cr.page ? ' ' + esc(cr.page) : ''}` : ''}</p>`;
}
function overlay(cr, cs) {
  if (ui.drawer === 'edit' && cr) return own(SB.drawer(`Edit ${cr.name}`, editor(cr), { wide: true }));
  if (ui.drawer === 'list') return own(SB.drawer('Creatures', `<div class="b-rows">${cs.map(c => `<button class="b-lr${c.id === sel ? ' on' : ''}" data-crpick="${esc(c.id)}"><span><b>${esc(c.name)}</b> <span class="b-sub">${esc([cap(c.diet), cap(c.behaviour), c.hits != null && `Hits ${c.hits}`].filter(Boolean).join(' · '))}</span></span><span class="b-sub">${c.id === sel ? '✓' : '›'}</span></button>`).join('') || '<p class="b-sub">None yet.</p>'}</div>
    <div class="b-grid" style="--n:2;margin-top:10px"><button data-cr="new">New creature</button><button data-cr="bestiary">Add from bestiary</button>${cr ? '<button data-cr="dup">Duplicate this one</button>' : ''}</div>`));
  ui.drawer = null; return '';
}
export function creaturesTab() {
  const cs = list(); if (!sel || !store.get('creatures', sel)) sel = cs[0]?.id || null;
  const cr = sel && store.get('creatures', sel);
  if (pageEnc && !pageEnc.options.some(o => store.get('creatures', o.c.id))) pageEnc = null;
  if (!cr) return `<div class="b-sheet">${SB.blk('Creatures', `<p style="margin:0">No creatures yet. Add the Core and Companion animals from the bestiary, or build your own (Core p.84–89).</p><div class="b-grid" style="--n:2"><button class="primary" data-cr="bestiary">Add from bestiary</button><button data-cr="new">New creature</button></div>`)}</div>${overlay(null, cs)}`;
  const enc = pageEnc ? encHTML(pageEnc.st, pageEnc.options, true) : '';
  const startBtn = `<button class="primary" data-cr="encounter">Encounter this creature…</button>`;
  const sheet = `<section class="b-blk"><div class="b-bh"><h2 class="b-title" style="font-size:24px;margin:0">${esc(cr.name)}</h2><button class="b-pen word" data-cr="open" data-k="edit">Edit</button></div>${sheetKV(cr)}
    <div class="b-orrow">${pageEnc ? '' : startBtn}<button data-cr="dup">Duplicate</button></div></section>`;
  const phone = `<div class="b-ph b-sheet">
    <div class="b-sw"><button class="b-who" data-cr="open" data-k="list" aria-haspopup="dialog"><span>${esc(cr.name)}</span><i aria-hidden="true">▾</i></button><button class="b-sq" data-cr="new" aria-label="New creature">+ New</button></div>
    <div class="b-sub">${sheetLine(cr)} · <button class="b-pen word" data-cr="open" data-k="edit">Sheet</button></div>
    ${pageEnc ? '' : `${SB.blk('Creature', sheetKV(cr))}${startBtn}`}</div>`;
  const chips = cs.length > 8 ? `<div class="b-dk b-sw b-crchips" style="max-width:560px"><button class="b-who" data-cr="open" data-k="list" aria-haspopup="dialog"><span>${esc(cr.name)}</span><i aria-hidden="true">▾</i></button><button class="b-sq" data-cr="new">+ New</button><button class="b-sq" data-cr="bestiary">Add from bestiary</button></div>` : `<div class="b-dk b-chips b-crchips">${cs.map(c => `<button class="b-chip ${c.id === sel ? 'on' : ''}" data-crpick="${esc(c.id)}" aria-pressed="${c.id === sel}">${esc(c.name)}</button>`).join('')}<button class="b-chip dash" data-cr="new">+ New</button><button class="b-chip dash" data-cr="bestiary">Add from bestiary</button></div>`;
  const right = enc ? `<div class="b-crenc">${enc}</div>` : `<div class="b-dk">${SB.blk('Encounter', '<p class="b-sub" style="margin:0">No encounter running. Start one from the creature, or from a world on the map (its Hazards and animal encounters).</p>')}</div>`;
  return `<div class="b-crpage">${phone}${chips}<div class="b-dk">${sheet}</div>${right}</div>${overlay(cr, cs)}`;
}
function editor(cr) {
  const f = (k, l, t = 'text') => `<label>${l}<input id="cr-${k}" data-crk="${k}" type="${t}" value="${esc(cr[k] ?? '')}"></label>`;
  const beh = Object.entries(AN.ANIMAL_BEHAVIOURS).find(([d]) => d === cr.diet)?.[1] || {};
  return `<div>
    <label>Name<input id="cr-name" data-crk="name" value="${esc(cr.name)}"></label><p class="small muted" style="margin:2px 0 8px">${esc(cr.source || 'custom')}${cr.page ? ' · ' + esc(cr.page) : ''}</p>
    <div class="grid4">${f('hits', 'Hits', 'number')}${f('speed', 'Speed')}
      <label>Diet<select data-crk="diet">${['herbivore', 'omnivore', 'carnivore', 'scavenger', 'other'].map(d => `<option ${d === cr.diet ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label>Behaviour<select data-crk="behaviour">${[...Object.keys(beh), 'other'].map(b => `<option ${b === cr.behaviour ? 'selected' : ''}>${b}</option>`).join('')}</select></label></div>
    <p class="small muted">Size guide (Core p.89): ${esc(AN.sizeRow(+cr.hits || 14).like)}-sized, ${AN.sizeRow(+cr.hits || 14).trait ? esc(AN.sizeRow(+cr.hits || 14).trait.join(' ')) : 'no size trait'}, damage ${esc(AN.sizeRow(+cr.hits || 14).dmg)}. Suggested skills: ${esc((beh[cr.behaviour] || []).join(', ') || 'none')}; all animals have Athletics 0 and Survival 0 unless listed.</p>
    <label>Skills<input id="cr-skills" data-crlist="skills" value="${esc((cr.skills || []).map(s => `${s.name}${s.spec ? ` (${s.spec})` : ''} ${s.level}`).join(', '))}"></label>
    <label>Attacks<input id="cr-attacks" data-crlist="attacks" value="${esc((cr.attacks || []).map(a => `${a.name} (${a.damage})`).join(', '))}"></label>
    <label>Traits<input id="cr-traits" data-crlist="traits" value="${esc((cr.traits || []).map(t => `${t.key}${t.value ? ` (${t.value})` : ''}`).join(', '))}"></label>
    <p class="small">${(cr.traits || []).map(t => `<span class="tag" title="${esc(AN.ANIMAL_TRAITS[t.key] || '')}">${esc(t.key)}${t.value ? ' ' + esc(t.value) : ''}</span>`).join(' ')}</p>
    <fieldset class="conds"><legend>Habitat</legend>${Object.entries(AN.HABITATS).map(([g, hs]) => `<div class="row wrap small"><b>${g}</b>${hs.map(h => `<label class="check"><input type="checkbox" data-crhab="${h}" ${(cr.habitat || []).includes(h) ? 'checked' : ''}> ${esc(AN.HABITAT_NAMES[h])}</label>`).join('')}</div>`).join('')}</fieldset>
    <label>Placed on hexes (blank = anywhere it fits)<input id="cr-home" data-crlist="homeworlds" value="${esc((cr.homeworlds || []).join(' '))}"></label>
    <label>Notes<textarea id="cr-notes" data-crk="notes" rows="3">${esc(cr.notes)}</textarea></label>
    <div class="row end"><button class="danger ghost" data-cr="del">Delete this creature…</button></div></div>`;
}
const parseList = (k, v) => {
  const parts = v.split(/,\s*(?![^()]*\))/).map(x => x.trim()).filter(Boolean);
  if (k === 'homeworlds') return v.split(/[\s,]+/).filter(Boolean);
  if (k === 'skills') return parts.map(t => { const m = t.match(/^(.+?)(?:\s*\(([^)]+)\))?\s*\+?(-?\d+)$/); return m ? { name: m[1].trim(), spec: m[2] || '', level: +m[3] } : { name: t, spec: '', level: 0 }; });
  if (k === 'attacks') return parts.map(t => { const m = t.match(/^(.+?)\s*\(([^)]+)\)$/); return m ? { name: m[1], damage: m[2] } : { name: t, damage: '' }; });
  return parts.map(t => { const m = t.match(/^([^(]+?)\s*(?:\(([^)]*)\))?$/); return { key: m ? m[1].trim() : t, value: m?.[2] ?? '' }; });
};
export function bindCreatures(root, rerender) {
  const cur = () => sel && store.get('creatures', sel);
  root.addEventListener('change', e => {
    if (pageEnc && e.target.closest('.b-crenc')) { encChange(e, pageEnc.st, rerender); return; }
    const c = cur(); if (!c) return;
    if (e.target.dataset.crk) { c[e.target.dataset.crk] = e.target.type === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value; if (e.target.dataset.crk === 'diet') c.behaviour = Object.keys(AN.ANIMAL_BEHAVIOURS[c.diet] || {})[0] || 'other'; store.put('creatures', c, 0); rerender(); }
    if (e.target.dataset.crlist) { c[e.target.dataset.crlist] = parseList(e.target.dataset.crlist, e.target.value); store.put('creatures', c, 0); rerender(); }
    if (e.target.dataset.crhab) { const h = e.target.dataset.crhab; c.habitat = (c.habitat || []).filter(x => x !== h); if (e.target.checked) c.habitat.push(h); store.put('creatures', c, 0); }
  });
  root.addEventListener('click', async e => {
    if (pageEnc && e.target.closest('.b-crenc') && e.target.id) { encClick(e, pageEnc.st, pageEnc.options, root, rerender, () => { pageEnc = null; rerender(); }); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.crpick) { sel = b.dataset.crpick; ui.drawer = null; rerender(); return; }
    const a = b.dataset.cr; if (!a) return;
    if (a === 'open') { ui.drawer = b.dataset.k; rerender(); SB.focusDrawer(); return; }
    if (a === 'close') { ui.drawer = null; rerender(); return; }
    if (['new', 'dup', 'bestiary'].includes(a)) ui.drawer = null;
    if (a === 'new') { const c = store.put('creatures', { name: 'New creature', source: 'custom', hits: 14, speed: '6 m', skills: [], attacks: [{ name: 'Bite', damage: '1D' }], traits: [], diet: 'omnivore', behaviour: 'gatherer', habitat: ['anyLand'], homeworlds: [], notes: '' }, 0); sel = c.id; rerender(); }
    if (a === 'dup') { const c = JSON.parse(JSON.stringify(cur())); delete c.id; c.name += ' (copy)'; c.source = 'custom'; sel = store.put('creatures', c, 0).id; rerender(); }
    if (a === 'del') { if (await confirmBox(`Delete ${cur().name}? This cannot be undone.`)) { store.del('creatures', sel); sel = null; ui.drawer = null; rerender(); } }
    if (a === 'bestiary') bestiaryDialog(rerender);
    if (a === 'encounter') { pageEnc = { st: newEnc([{ c: cur(), f: { ok: true } }]), options: [{ c: cur(), f: { ok: true } }] }; rerender(); }
  });
}
function bestiaryDialog(rerender) {
  const have = new Set(list().map(c => c.name));
  const m = modal('Add from the bestiary', `<p class="small muted">Stat lines from the Core Rulebook (p.84-88) and the Companion (p.89-103).</p><div class="row"><button class="ghost" id="bs-all">Add all missing</button></div>
    <ul>${AN.BESTIARY.map((x, i) => `<li><button class="link" data-bs="${i}" ${have.has(x.name) ? 'disabled' : ''}>${esc(x.name)}</button> <span class="small muted">${esc(x.page)} · ${esc(x.habitat.map(h => AN.HABITAT_NAMES[h]).join(', '))}${have.has(x.name) ? ' · added' : ''}</span></li>`).join('')}</ul>`, { wide: true });
  const add = i => { const x = JSON.parse(JSON.stringify(AN.BESTIARY[i])); x.homeworlds = []; return x; };
  m.el.addEventListener('click', async e => {
    if (e.target.dataset.bs) { const c = store.put('creatures', add(+e.target.dataset.bs), 0); sel = c.id; m.close(); rerender(); }
    if (e.target.id === 'bs-all') { await store.putMany('creatures', AN.BESTIARY.map((x, i) => i).filter(i => !have.has(AN.BESTIARY[i].name)).map(add)); m.close(); rerender(); toast('Bestiary added'); }
  });
}

// Creatures that can be met on a body: { hex, atm, hyd, gg, biomass, biomes }
export function creaturesFor(body) { return list().map(c => ({ c, f: AN.fits(c, body) })).filter(x => x.f.ok); }

// ---------- encounter ----------
const newEnc = options => ({ pick: options[0].c.id, group: null, round: 0, log: [], stunned: {} });
const crOf = (st, options) => store.get('creatures', st.pick) || options.find(o => o.c.id === st.pick)?.c;
const say = (st, t, total = 0) => { st.log.unshift(t); logRoll({ label: `Encounter: ${t}`, total }); };

// The encounter, as HTML from its state. page: drawn on the Creatures page (B blocks) rather than in the dialog.
function encHTML(st, options, page = false) {
  const c = crOf(st, options); const g = st.group; const chars = store.all('chars');
  if (!c) return '';
  if (!g) return `<section class="b-blk b-turn"><div class="b-bh"><div><span class="b-lbl">New encounter</span><h2 class="b-title">${esc(c.name)}</h2></div>${page ? '<button id="en-end" class="b-pen word">Cancel</button>' : ''}</div>
      <div class="b-grid" style="--n:${c.hits == null ? 3 : 2}">${options.length > 1 ? `<label>Creature<select id="en-c">${options.map(o => `<option value="${esc(o.c.id)}" ${o.c.id === st.pick ? 'selected' : ''}>${esc(o.c.name)}${o.f.rare ? ' (rare or introduced)' : ''}</option>`).join('')}</select></label>` : ''}
        <label>How many<input id="en-n" type="number" min="1" value="1"></label>${c.hits == null ? '<label>Hits (the referee sets them)<input id="en-h" type="number" min="1" value="20"></label>' : ''}</div>
      ${c.notes ? `<p class="b-sub" style="margin:0">${esc(c.notes)}</p>` : ''}
      <div class="b-orrow">${options.length > 1 ? '<button id="en-rand">Random (uniform; interpretation 28)</button>' : ''}<button class="primary" id="en-start">Start encounter</button></div></section>`;
  const hits = g.hitsCur.map((h, i) => `<label class="b-tile b-crhit${h != null && h < g.hitsMax ? ' hurt' : ''}"><span class="b-lbl">#${i + 1}</span><span class="b-crhv"><input type="number" data-hit="${i}" value="${h ?? ''}" aria-label="Hits of #${i + 1}"> / ${g.hitsMax ?? '?'}</span><span class="b-sub">${esc(AN.hitsStatus(h, c.hits))}</span></label>`).join('');
  const sel = (id, opts) => `<select id="${id}">${opts}</select>`;
  const dist = `<div class="b-chks">${[['open', 'Clear terrain +3'], ['forest', 'Forest −2'], ['crowd', 'Crowded −2'], ['space', 'In space +4']].map(([k, l]) => `<label class="check"><input type="checkbox" data-dm="${k}"> ${l}</label>`).join('')}</div>
      <div class="b-grid" style="--n:2"><label>Vehicle tons<input id="en-vt" type="number" value="0"></label><label>Best Recon looking<input id="en-rc" type="number" value="0"></label></div>
      <div class="b-grid" style="--n:1"><button id="en-dist">Roll distance</button>${tv(c, 'Strange') != null ? '<button id="en-strange">Strange: END checks</button>' : ''}</div>`;
  const react = `<label>Travellers present<select id="en-who" multiple size="3">${chars.map(x => `<option value="${esc(x.id)}" selected>${esc(x.name)}</option>`).join('')}</select></label>
      ${AN.FIGHT_OR_FLIGHT[c.behaviour]?.cond ? `<label class="check"><input type="checkbox" id="en-q"> ${esc(AN.COND_Q[AN.FIGHT_OR_FLIGHT[c.behaviour].cond])}</label>` : ''}
      ${tv(c, 'Ornery') != null ? '<label class="check"><input type="checkbox" id="en-out"> Heavily outnumbered</label>' : ''}
      <div class="b-grid" style="--n:1"><button id="en-react">Roll reaction</button>${tv(c, 'Alarm') != null ? '<button id="en-alarm">Alarm: 2D more arrive</button>' : ''}</div>`;
  const fight = `<div class="b-grid" style="--n:2"><label>Attack${sel('en-atk', (c.attacks || []).map((a, i) => `<option value="${i}">${esc(a.name)} (${esc(a.damage)})</option>`).join(''))}</label><label>Target${sel('en-tgt', chars.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join(''))}</label></div>
      <div class="b-grid" style="--n:2"><button id="en-init">Initiative</button><button class="primary" id="en-catk">Creature attacks</button></div>
      <div class="b-grid" style="--n:2"><label>Hit #<input id="en-ix" type="number" min="1" value="1"></label><label>Weapon${sel('en-wk', Object.entries(AN.WEAPON_KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join(''))}</label>
        <label>Damage<input id="en-dmg" value="3D"></label><label>+ Effect<input id="en-eff" type="number" value="0"></label></div>
      <div class="b-grid" style="--n:2"><button id="en-hit">Damage it</button>${tv(c, 'Tough') != null ? '<button id="en-rally">Tough: rally</button>' : ''}${tv(c, 'Explosive') != null ? `<button id="en-boom">Explodes (${esc(tv(c, 'Explosive'))})</button>` : ''}${tv(c, 'Toxic') != null ? `<button id="en-toxic">Toxic (${esc(tv(c, 'Toxic'))})</button>` : ''}${tv(c, 'Clever') != null ? '<button id="en-clever">Clever: learned it?</button>' : ''}</div>
      <p class="b-sub" style="font-size:12px;margin:0">Ranged attacks on it: ${tv(c, 'Large') != null ? 'Large DM' + esc(tv(c, 'Large')) : tv(c, 'Small') != null ? 'Small DM' + esc(tv(c, 'Small')) : 'no size DM'}. ${tv(c, 'Armour') != null ? 'Armour ' + esc(tv(c, 'Armour')) + '. ' : ''}${tv(c, 'Gigantic') != null ? 'Gigantic: spacecraft scale for damage (Core p.157); personal damage is not applied. ' : ''}</p>`;
  const last = (re) => { const x = st.log.find(l => re.test(l)); return x ? `<b class="b-crlast">${x.replace(/^.*?: /, '')}</b>` : ''; };
  return `<div class="b-enc">
    <section class="b-blk b-turn"><div class="b-bh"><div><span class="b-lbl">Encounter running · ${esc(cap(c.diet))}, ${esc(c.behaviour)}</span><h2 class="b-title">${esc(c.name)} × ${g.hitsCur.length}</h2></div>
      <div class="b-acts"><button id="en-save">Save as a new creature</button><button class="ghost danger" id="en-end">End encounter</button></div></div>
      <div class="b-crhits">${hits}</div><p class="b-sub" style="font-size:12px;margin:0">Type a Hits value to change it, or use Damage it below.</p></section>
    <div class="b-encblks">
      <section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Distance · Core p.83</h3></div>${last(/^distance/)}${dist}</section>
      <section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Reaction · Core p.90</h3></div>${last(/^reaction/)}${react}</section>
      <section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Fight</h3></div>${fight}</section>
    </div>
    ${st.log.length ? `<section class="b-blk"><h3 class="b-lbl">What happened</h3><ol class="rolllog small" style="margin:0">${st.log.map(l => `<li>${l}</li>`).join('')}</ol></section>` : ''}
  </div>`;
}
function encChange(e, st, redraw) {
  if (e.target.id === 'en-c') { st.pick = e.target.value; redraw(); }
  if (e.target.dataset.hit != null) st.group.hitsCur[+e.target.dataset.hit] = e.target.value === '' ? null : +e.target.value;
}
// scope: the element holding the encounter's inputs; done: called when the encounter ends
function encClick(e, st, options, scope, redraw, done) {
  const id = e.target.id; const c = crOf(st, options); if (!id || !c) return;
  const v = sel => scope.querySelector(sel);
  const who = () => [...(v('#en-who')?.selectedOptions || [])].map(o => store.get('chars', o.value)).filter(Boolean);
  if (id === 'en-rand') { st.pick = options[Math.floor(Math.random() * options.length)].c.id; redraw(); }
  if (id === 'en-start') { const n = Math.max(1, +v('#en-n').value || 1); const hits = c.hits ?? (+v('#en-h')?.value || 20); st.group = { creatureId: c.id, count: n, hitsCur: Array.from({ length: n }, () => hits), hitsMax: hits }; say(st, `${n} × ${c.name}`); redraw(); }
  if (id === 'en-dist') {
    const dm = [...scope.querySelectorAll('[data-dm]:checked')].reduce((s, x) => s + ({ open: 3, forest: -2, crowd: -2, space: 4 })[x.dataset.dm], 0) + 2 * Math.floor((+v('#en-vt').value || 0) / 10) + (+v('#en-rc').value || 0);
    const d = nd(2); const t = sum(d) + dm; const r = AN.distanceRow(t); say(st, `distance 2D ${sum(d)} ${sgn(dm)} = ${t}: ${r.name} (${r.m})`, t); redraw();
  }
  if (id === 'en-strange') { for (const ch of who()) { const r = quickCheck(`${ch.name}: Strange animal END check 10+`, charDM(+ch.chars?.END || 7), 10); if (!r.success) { const d = sum(nd(2)); const row = AN.strangeRow(d + r.effect); const rounds = rollExpr(row.rounds)?.total ?? 0; say(st, `${ch.name} fails (Effect ${r.effect}): ${row.text}${rounds ? ` (${rounds} rounds)` : ''}`, d + r.effect); } else say(st, `${ch.name} keeps their nerve`); } redraw(); }
  if (id === 'en-react') { const d = nd(2); const rr = AN.reaction(c.behaviour, sum(d), { ans: v('#en-q')?.checked, ornery: tv(c, 'Ornery') != null, outnumbered: v('#en-out')?.checked }); say(st, `reaction 2D ${sum(d)}: ${rr.text}`, sum(d)); redraw(); }
  if (id === 'en-alarm') { const n = sum(nd(2)); for (let i = 0; i < n; i++) st.group.hitsCur.push(st.group.hitsMax); say(st, `alarm: ${n} more arrive`, n); redraw(); }
  if (id === 'en-init') { const dm = num(tv(c, 'Fast Metabolism')) + num(tv(c, 'Slow Metabolism')); const d = nd(2); say(st, `${c.name} initiative 2D ${sum(d)} ${sgn(dm)} = ${sum(d) + dm}`, sum(d) + dm); redraw(); }
  if (id === 'en-catk') {
    const a = c.attacks?.[+v('#en-atk').value]; const tgt = store.get('chars', v('#en-tgt')?.value); if (!a) return;
    const sk = (c.skills || []).find(s => s.name === 'Melee')?.level ?? 0;
    const r = quickCheck(`${c.name} attacks ${tgt?.name || ''} with ${a.name} (Melee ${sk})`, sk, 8);
    let t = `${c.name} ${a.name} → ${tgt?.name || 'target'}: ${r.total} vs 8+ (${r.outcome})`;
    if (r.success) { const dr = rollExpr(a.damage); let dmg = (dr?.total ?? 0) + r.effect; const bio = tv(c, 'Bioelectricity'); if (bio) { const b2 = rollExpr(bio.replace('+', ''))?.total ?? num(bio); dmg += b2; t += `, +${b2} bioelectric (Stun)`; } t += `: <b>${dmg}</b> damage (${esc(a.damage)} + Effect) to apply on the sheet`; if (tv(c, 'Poison')) t += `; poison ${esc(tv(c, 'Poison'))}: use the Exposure hazard tool`; }
    say(st, t, r.total); redraw();
  }
  if (id === 'en-hit') {
    const i = Math.max(1, +v('#en-ix').value || 1) - 1; const kind = v('#en-wk').value;
    const rule = AN.damageRule(c, kind); const ap = AN.applyRule(v('#en-dmg').value, rule.rule);
    let dmg = ap.fixed != null ? ap.fixed : rollExpr(ap.expr)?.total ?? 0;
    if (rule.rule !== 'none') dmg += +v('#en-eff').value || 0;
    const arm = num(tv(c, 'Armour')); const net = Math.max(0, dmg - arm);
    if (st.group.hitsCur[i] != null) st.group.hitsCur[i] -= net;
    say(st, `hit on #${i + 1}: ${ap.expr}${rule.why ? ' (' + rule.why + ')' : ''} = ${dmg} − armour ${arm} = <b>${net}</b>; now ${st.group.hitsCur[i] ?? '?'} ${AN.hitsStatus(st.group.hitsCur[i], st.group.hitsMax)}`, net); redraw();
  }
  if (id === 'en-rally') { const i = Math.max(1, +v('#en-ix').value || 1) - 1; const d = sum(nd(2)); if (d >= 8) { st.group.hitsCur[i] = Math.ceil((st.group.hitsMax || 0) / 4); say(st, `#${i + 1} rallies (2D ${d}) with ${st.group.hitsCur[i]} Hits`, d); } else say(st, `#${i + 1} stays down (2D ${d})`, d); redraw(); }
  if (id === 'en-boom') { const [dmgE, rad] = String(tv(c, 'Explosive')).split(/,\s*/); const r = rollExpr(dmgE); say(st, `explodes: ${r?.total ?? 0} damage to everything within ${rad || 'range'}`, r?.total ?? 0); redraw(); }
  if (id === 'en-toxic') { const [rng, dmgE] = String(tv(c, 'Toxic')).split(/,\s*/); const r = rollExpr(dmgE); say(st, `toxic: ${r?.total ?? 0} damage to anyone within ${rng}`, r?.total ?? 0); redraw(); }
  if (id === 'en-clever') { const d = sum(nd(2)); say(st, `clever: 2D ${d} ${d >= 10 ? '— it has learned the control' : '— not yet'}`, d); redraw(); }
  if (id === 'en-save') { const x = JSON.parse(JSON.stringify(c)); delete x.id; x.name += ' (variant)'; x.source = 'custom'; x.hits = st.group?.hitsMax ?? x.hits; store.put('creatures', x, 0); toast('Saved as a new creature'); redraw(); }
  if (id === 'en-end') { if (st.group) say(st, 'encounter ended'); done(); }
}

// The encounter dialog, opened from the map (a world's hazards and animal encounters)
export function encounterDialog({ body = null, creatures = null, biome = null } = {}) {
  const options = creatures ? creatures.map(c => ({ c, f: { ok: true } })) : creaturesFor(body);
  if (!options.length) { toast('No creatures fit here. Add some on the Crew view\'s Creatures tab.'); return; }
  const st = newEnc(options);
  const m = modal('Animal encounter', '<div id="en"></div>', { wide: true });
  const draw = () => { m.el.querySelector('#en').innerHTML = encHTML(st, options); };
  draw();
  m.el.addEventListener('change', e => encChange(e, st, draw));
  m.el.addEventListener('click', e => encClick(e, st, options, m.el, draw, () => m.close()));
}
