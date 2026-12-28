// Creatures tab (Crew view) and the animal encounter dialog (Companion p.87-103; Core p.83-90; spec §12).
import * as store from './store.js';
import * as AN from './animals.js';
import { rollExpr, nd, sum, d6 } from './dice.js';
import { $, esc, sgn, modal, toast, logRoll, quickCheck, resultHTML, skillLevel, confirmBox } from './ui.js';
import { charDM } from './rules.js';

let sel = null;
const list = () => store.all('creatures').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
const tv = (cr, k) => AN.traitVal(cr, k);
const num = v => parseInt(String(v || '').replace(/[^-\d]/g, ''), 10) || 0;

export function creaturesTab() {
  const cs = list(); if (!sel || !store.get('creatures', sel)) sel = cs[0]?.id || null;
  const cr = sel && store.get('creatures', sel);
  return `<div class="toolbar"><div class="chips">${cs.map(c => `<button class="chip ${c.id === sel ? 'on' : ''}" data-crpick="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>
    <button class="primary" data-cr="new">New creature</button><button data-cr="bestiary">Add from bestiary</button>${cr ? '<button class="ghost" data-cr="dup">Duplicate</button>' : ''}</div>
    ${cr ? editor(cr) : '<div class="empty"><h2>No creatures yet</h2><p>Add the Core and Companion animals from the bestiary, or build your own (Core p.84-89).</p></div>'}`;
}
function editor(cr) {
  const f = (k, l, t = 'text') => `<label>${l}<input id="cr-${k}" data-crk="${k}" type="${t}" value="${esc(cr[k] ?? '')}"></label>`;
  const beh = Object.entries(AN.ANIMAL_BEHAVIOURS).find(([d]) => d === cr.diet)?.[1] || {};
  return `<article class="sheet"><section class="card">
    <div class="hero-main"><input class="name-input" id="cr-name" data-crk="name" value="${esc(cr.name)}" aria-label="Creature name"><span class="small muted">${esc(cr.source || 'custom')}${cr.page ? ' · ' + esc(cr.page) : ''}</span></div>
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
    <div class="row between"><button data-cr="encounter">Encounter this creature…</button><button class="danger ghost" data-cr="del">Delete</button></div></section></article>`;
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
    const c = cur(); if (!c) return;
    if (e.target.dataset.crk) { c[e.target.dataset.crk] = e.target.type === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value; if (e.target.dataset.crk === 'diet') c.behaviour = Object.keys(AN.ANIMAL_BEHAVIOURS[c.diet] || {})[0] || 'other'; store.put('creatures', c, 0); rerender(); }
    if (e.target.dataset.crlist) { c[e.target.dataset.crlist] = parseList(e.target.dataset.crlist, e.target.value); store.put('creatures', c, 0); rerender(); }
    if (e.target.dataset.crhab) { const h = e.target.dataset.crhab; c.habitat = (c.habitat || []).filter(x => x !== h); if (e.target.checked) c.habitat.push(h); store.put('creatures', c, 0); }
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.crpick) { sel = b.dataset.crpick; rerender(); return; }
    const a = b.dataset.cr; if (!a) return;
    if (a === 'new') { const c = store.put('creatures', { name: 'New creature', source: 'custom', hits: 14, speed: '6 m', skills: [], attacks: [{ name: 'Bite', damage: '1D' }], traits: [], diet: 'omnivore', behaviour: 'gatherer', habitat: ['anyLand'], homeworlds: [], notes: '' }, 0); sel = c.id; rerender(); }
    if (a === 'dup') { const c = JSON.parse(JSON.stringify(cur())); delete c.id; c.name += ' (copy)'; c.source = 'custom'; sel = store.put('creatures', c, 0).id; rerender(); }
    if (a === 'del') { if (await confirmBox(`Delete ${cur().name}?`)) { store.del('creatures', sel); sel = null; rerender(); } }
    if (a === 'bestiary') bestiaryDialog(rerender);
    if (a === 'encounter') encounterDialog({ creatures: [cur()] });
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
export function encounterDialog({ body = null, creatures = null, biome = null } = {}) {
  const options = creatures ? creatures.map(c => ({ c, f: { ok: true } })) : creaturesFor(body);
  if (!options.length) { toast('No creatures fit here. Add some on the Crew view\'s Creatures tab.'); return; }
  const chars = store.all('chars');
  const st = { pick: options[0].c.id, group: null, round: 0, log: [], stunned: {} };
  const m = modal('Animal encounter', '<div id="en"></div>', { wide: true });
  const say = (t, total = 0) => { st.log.unshift(t); logRoll({ label: `Encounter: ${t}`, total }); };
  const cr = () => store.get('creatures', st.pick) || options.find(o => o.c.id === st.pick)?.c;
  const draw = () => {
    const c = cr();
    const g = st.group;
    m.el.querySelector('#en').innerHTML = !g ? `
      <div class="grid2"><label>Creature<select id="en-c">${options.map(o => `<option value="${esc(o.c.id)}" ${o.c.id === st.pick ? 'selected' : ''}>${esc(o.c.name)}${o.f.rare ? ' (rare or introduced)' : ''}</option>`).join('')}</select></label>
        <label>Count<input id="en-n" type="number" min="1" value="1"></label>${c.hits == null ? '<label>Hits (unknown in the book: the referee sets them)<input id="en-h" type="number" min="1" value="20"></label>' : ''}</div>
      <p class="small muted">${esc(c.notes || '')}</p>
      <div class="row"><button class="ghost" id="en-rand">Random (uniform; interpretation 28)</button><button class="primary" id="en-start">Start encounter</button></div>`
    : `<h3>${esc(c.name)} × ${g.hitsCur.length} <span class="small muted">${esc(c.diet)}, ${esc(c.behaviour)}</span></h3>
      <div class="grid4 small">${g.hitsCur.map((h, i) => `<label>#${i + 1} Hits <input type="number" class="short" data-hit="${i}" value="${h ?? ''}"> <span class="muted">${esc(AN.hitsStatus(h, c.hits))}</span></label>`).join('')}</div>
      <fieldset class="conds"><legend>Distance (Core p.83)</legend><div class="row wrap small">
        ${[['open', 'Clear terrain +3'], ['forest', 'Forest −2'], ['crowd', 'Crowded −2'], ['space', 'In space +4']].map(([k, l]) => `<label class="check"><input type="checkbox" data-dm="${k}"> ${l}</label>`).join('')}
        <label class="inline">Vehicle tons <input id="en-vt" class="short" type="number" value="0"></label><label class="inline">Best Recon looking <input id="en-rc" class="short" type="number" value="0"></label><button id="en-dist">Roll distance</button></div></fieldset>
      <div class="row wrap"><label class="inline">Travellers present <select id="en-who" multiple size="3">${chars.map(x => `<option value="${esc(x.id)}" selected>${esc(x.name)}</option>`).join('')}</select></label>
        ${tv(c, 'Strange') != null ? '<button id="en-strange">Strange: END checks</button>' : ''}</div>
      <fieldset class="conds"><legend>Reaction (Core p.90)</legend><div class="row wrap">
        ${AN.FIGHT_OR_FLIGHT[c.behaviour]?.cond ? `<label class="check"><input type="checkbox" id="en-q"> ${esc(AN.COND_Q[AN.FIGHT_OR_FLIGHT[c.behaviour].cond])}</label>` : ''}
        ${tv(c, 'Ornery') != null ? '<label class="check"><input type="checkbox" id="en-out"> Heavily outnumbered</label>' : ''}<button id="en-react">Roll reaction</button>
        ${tv(c, 'Alarm') != null ? '<button class="ghost" id="en-alarm">Alarm: 2D more arrive</button>' : ''}</div></fieldset>
      <fieldset class="conds"><legend>Fight</legend><div class="row wrap">
        <button id="en-init">Initiative</button>
        <label class="inline">Attack <select id="en-atk">${(c.attacks || []).map((a, i) => `<option value="${i}">${esc(a.name)} (${esc(a.damage)})</option>`).join('')}</select></label>
        <label class="inline">Target <select id="en-tgt">${chars.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><button id="en-catk">Creature attacks</button></div>
        <div class="row wrap"><label class="inline">Hit #<input id="en-ix" class="short" type="number" min="1" value="1"></label>
        <label class="inline">Weapon <select id="en-wk">${Object.entries(AN.WEAPON_KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
        <label class="inline">Damage <input id="en-dmg" class="short" value="3D"></label><label class="inline">+ Effect <input id="en-eff" class="short" type="number" value="0"></label>
        <button id="en-hit">Damage it</button>${tv(c, 'Tough') != null ? '<button class="ghost" id="en-rally">Tough: rally check</button>' : ''}${tv(c, 'Explosive') != null ? `<button class="ghost" id="en-boom">Explodes (${esc(tv(c, 'Explosive'))})</button>` : ''}${tv(c, 'Toxic') != null ? `<button class="ghost" id="en-toxic">Toxic (${esc(tv(c, 'Toxic'))})</button>` : ''}${tv(c, 'Clever') != null ? '<button class="ghost" id="en-clever">Clever: learned it?</button>' : ''}</div>
        <p class="small muted">Ranged attacks on it: ${tv(c, 'Large') != null ? 'Large DM' + esc(tv(c, 'Large')) : tv(c, 'Small') != null ? 'Small DM' + esc(tv(c, 'Small')) : 'no size DM'}. ${tv(c, 'Armour') != null ? 'Armour ' + esc(tv(c, 'Armour')) + '. ' : ''}${tv(c, 'Gigantic') != null ? 'Gigantic: spacecraft scale for damage (Core p.157); personal damage is not applied. ' : ''}</p></fieldset>
      <ol class="rolllog small">${st.log.map(l => `<li>${l}</li>`).join('')}</ol>
      <div class="row end"><button class="ghost" id="en-save">Save as a new creature</button><button class="danger" id="en-end">End encounter</button></div>`;
  };
  draw();
  const who = () => [...(m.el.querySelector('#en-who')?.selectedOptions || [])].map(o => store.get('chars', o.value)).filter(Boolean);
  m.el.addEventListener('change', e => {
    if (e.target.id === 'en-c') { st.pick = e.target.value; draw(); }
    if (e.target.dataset.hit != null) st.group.hitsCur[+e.target.dataset.hit] = e.target.value === '' ? null : +e.target.value;
  });
  m.el.addEventListener('click', e => {
    const id = e.target.id; const c = cr(); if (!id) return;
    if (id === 'en-rand') { st.pick = options[Math.floor(Math.random() * options.length)].c.id; draw(); }
    if (id === 'en-start') { const n = Math.max(1, +$('#en-n', m.el).value || 1); const hits = c.hits ?? (+$('#en-h', m.el)?.value || 20); st.group = { creatureId: c.id, count: n, hitsCur: Array.from({ length: n }, () => hits), hitsMax: hits }; say(`${n} × ${c.name}`); draw(); }
    if (id === 'en-dist') {
      const dm = [...m.el.querySelectorAll('[data-dm]:checked')].reduce((s, x) => s + ({ open: 3, forest: -2, crowd: -2, space: 4 })[x.dataset.dm], 0) + 2 * Math.floor((+$('#en-vt', m.el).value || 0) / 10) + (+$('#en-rc', m.el).value || 0);
      const d = nd(2); const t = sum(d) + dm; const r = AN.distanceRow(t); say(`distance 2D ${sum(d)} ${sgn(dm)} = ${t}: ${r.name} (${r.m})`, t); draw();
    }
    if (id === 'en-strange') { for (const ch of who()) { const r = quickCheck(`${ch.name}: Strange animal END check 10+`, charDM(+ch.chars?.END || 7), 10); if (!r.success) { const d = sum(nd(2)); const row = AN.strangeRow(d + r.effect); const rounds = rollExpr(row.rounds)?.total ?? 0; say(`${ch.name} fails (Effect ${r.effect}): ${row.text}${rounds ? ` (${rounds} rounds)` : ''}`, d + r.effect); } else say(`${ch.name} keeps their nerve`); } draw(); }
    if (id === 'en-react') { const d = nd(2); const rr = AN.reaction(c.behaviour, sum(d), { ans: $('#en-q', m.el)?.checked, ornery: tv(c, 'Ornery') != null, outnumbered: $('#en-out', m.el)?.checked }); say(`reaction 2D ${sum(d)}: ${rr.text}`, sum(d)); draw(); }
    if (id === 'en-alarm') { const n = sum(nd(2)); for (let i = 0; i < n; i++) st.group.hitsCur.push(st.group.hitsMax); say(`alarm: ${n} more arrive`, n); draw(); }
    if (id === 'en-init') { const dm = num(tv(c, 'Fast Metabolism')) + num(tv(c, 'Slow Metabolism')); const d = nd(2); say(`${c.name} initiative 2D ${sum(d)} ${sgn(dm)} = ${sum(d) + dm}`, sum(d) + dm); draw(); }
    if (id === 'en-catk') {
      const a = c.attacks?.[+$('#en-atk', m.el).value]; const tgt = store.get('chars', $('#en-tgt', m.el).value); if (!a) return;
      const sk = (c.skills || []).find(s => s.name === 'Melee')?.level ?? 0;
      const r = quickCheck(`${c.name} attacks ${tgt?.name || ''} with ${a.name} (Melee ${sk})`, sk, 8);
      let t = `${c.name} ${a.name} → ${tgt?.name || 'target'}: ${r.total} vs 8+ (${r.outcome})`;
      if (r.success) { const dr = rollExpr(a.damage); let dmg = (dr?.total ?? 0) + r.effect; const bio = tv(c, 'Bioelectricity'); if (bio) { const b2 = rollExpr(bio.replace('+', ''))?.total ?? num(bio); dmg += b2; t += `, +${b2} bioelectric (Stun)`; } t += `: <b>${dmg}</b> damage (${esc(a.damage)} + Effect) to apply on the sheet`; if (tv(c, 'Poison')) t += `; poison ${esc(tv(c, 'Poison'))}: use the Exposure hazard tool`; }
      say(t, r.total); draw();
    }
    if (id === 'en-hit') {
      const i = Math.max(1, +$('#en-ix', m.el).value || 1) - 1; const kind = $('#en-wk', m.el).value;
      const rule = AN.damageRule(c, kind); const ap = AN.applyRule($('#en-dmg', m.el).value, rule.rule);
      let dmg = ap.fixed != null ? ap.fixed : rollExpr(ap.expr)?.total ?? 0;
      if (rule.rule !== 'none') dmg += +$('#en-eff', m.el).value || 0;
      const arm = num(tv(c, 'Armour')); const net = Math.max(0, dmg - arm);
      if (st.group.hitsCur[i] != null) st.group.hitsCur[i] -= net;
      say(`hit on #${i + 1}: ${ap.expr}${rule.why ? ' (' + rule.why + ')' : ''} = ${dmg} − armour ${arm} = <b>${net}</b>; now ${st.group.hitsCur[i] ?? '?'} ${AN.hitsStatus(st.group.hitsCur[i], st.group.hitsMax)}`, net); draw();
    }
    if (id === 'en-rally') { const i = Math.max(1, +$('#en-ix', m.el).value || 1) - 1; const d = sum(nd(2)); if (d >= 8) { st.group.hitsCur[i] = Math.ceil((st.group.hitsMax || 0) / 4); say(`#${i + 1} rallies (2D ${d}) with ${st.group.hitsCur[i]} Hits`, d); } else say(`#${i + 1} stays down (2D ${d})`, d); draw(); }
    if (id === 'en-boom') { const [dmgE, rad] = String(tv(c, 'Explosive')).split(/,\s*/); const r = rollExpr(dmgE); say(`explodes: ${r?.total ?? 0} damage to everything within ${rad || 'range'}`, r?.total ?? 0); draw(); }
    if (id === 'en-toxic') { const [rng, dmgE] = String(tv(c, 'Toxic')).split(/,\s*/); const r = rollExpr(dmgE); say(`toxic: ${r?.total ?? 0} damage to anyone within ${rng}`, r?.total ?? 0); draw(); }
    if (id === 'en-clever') { const d = sum(nd(2)); say(`clever: 2D ${d} ${d >= 10 ? '— it has learned the control' : '— not yet'}`, d); draw(); }
    if (id === 'en-save') { const x = JSON.parse(JSON.stringify(c)); delete x.id; x.name += ' (variant)'; x.source = 'custom'; x.hits = st.group?.hitsMax ?? x.hits; store.put('creatures', x, 0); toast('Saved as a new creature'); }
    if (id === 'en-end') { say('encounter ended'); m.close(); }
  });
}
