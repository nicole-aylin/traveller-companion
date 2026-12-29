import * as store from './store.js';
import { CHARS, CHAR_NAMES, SKILLS, skillDef, charDM, ehex } from './rules.js';
import { $, esc, sgn, renderInto, setPath, openRoll, confirmBox, skillLabel, toast, EXTRA_CHARS, logRoll } from './ui.js';
import * as X from './crewx.js';
import { nameBtn } from './names-ui.js';
import * as C from './companion.js';
import { opts } from './campaign.js';
import { hazardToolsDialog } from './hazui.js';
import { creaturesTab, bindCreatures } from './creatures.js';
import * as INU from './initiative-ui.js';
import * as WZ from './chargen-ui.js';
import { skillPackageDialog } from './skillpkg.js';
import * as GEAR from './gear.js';

let tab = 'chars';

let current = null;
const BLANK = () => ({
  name: 'New Traveller', species: 'Human', ancestry: '', age: 18, homeworld: '', careers: '', rank: '',
  chars: { STR: 7, DEX: 7, END: 7, INT: 7, EDU: 7, SOC: 7 }, dmg: { STR: 0, DEX: 0, END: 0 },
  skills: [], weapons: [], armour: [], gear: '', credits: 0, pension: 0, debt: 0, notes: '', contacts: '', augments: ''
});
export const curScore = (ch, k) => Math.max(0, (+ch.chars?.[k] || 0) - (+ch.dmg?.[k] || 0) - X.statLossOf(ch, k));
// a view of the character whose characteristic scores include damage
export const effective = ch => ch && ({ ...ch, chars: Object.fromEntries(Object.keys(ch.chars || {}).map(k => [k, curScore(ch, k)])) });

export function render(root) {
  const chars = store.all('chars').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (!current || !store.get('chars', current)) current = chars[0]?.id || null;
  const ch = current && store.get('chars', current);
  const o = opts();
  if (o.animals && tab === 'creatures') { renderInto(root, `${tabsHTML(o)}${creaturesTab()}`); return; }
  if (tab === 'initiative') { renderInto(root, `${tabsHTML(o)}${INU.html()}`); return; }
  renderInto(root, `
    ${tabsHTML(o)}
    <div class="toolbar">
      <div class="chips" role="tablist" aria-label="Characters">${chars.map(c => `<button role="tab" class="chip ${c.id === current ? 'on' : ''}" data-pick="${esc(c.id)}" aria-selected="${c.id === current}">${esc(c.name || 'Unnamed')}</button>`).join('')}</div>
      <button class="primary" data-act="new">New character</button>
      <button data-act="wizard">Create with the wizard</button>
      <button class="ghost" data-act="skillpkg">Skills package</button>
      ${o.lck ? '<button class="ghost" data-act="victim">Random victim</button>' : ''}${o.hazards ? '<button class="ghost" data-act="hazards">Hazard tools</button>' : ''}
    </div>
    ${ch ? (WZ.isDraft(ch) ? WZ.html(ch) : sheet(ch)) : `<div class="empty"><h2>No characters yet</h2><p>Create a Traveller to track characteristics, skills and gear, and roll checks straight from the sheet.</p><div class="row"><button class="primary big" data-act="wizard">Create with the wizard</button><button class="big" data-act="new">Blank sheet</button></div></div>`}
  `);
}

// Weapon and armour pickers from the shared catalogue (gear.js); "Custom" keeps a typed name
const CUSTOM = '__custom';
function weaponPick(w, i) {
  const cat = GEAR.catalogue(); const hit = w.name && !w.custom && cat.weapons.some(x => x.name === w.name);
  const groups = GEAR.groupsOf(cat.weapons);
  return `<div class="gear-pick"><select id="c-w${i}-pick" data-wpick="${i}" aria-label="Weapon from the catalogue"><option value="">Choose a weapon…</option>${groups.map(gname => `<optgroup label="${esc(gname)}">${cat.weapons.filter(x => (x.group || 'Other') === gname).map(x => `<option value="${esc(x.name)}" ${hit && x.name === w.name ? 'selected' : ''}>${esc(x.name)}${x.tl != null ? ` · TL${x.tl}` : ''}</option>`).join('')}</optgroup>`).join('')}<option value="${CUSTOM}" ${!hit && (w.name || w.custom) ? 'selected' : ''}>Custom…</option></select>
    ${!hit && (w.name || w.custom) ? `<input id="c-w${i}-name" data-k="weapons.${i}.name" value="${esc(w.name)}" placeholder="Weapon name" aria-label="Weapon name">` : ''}</div>`;
}
function weaponRef(w, i, ch) {
  const e = GEAR.findWeapon(w.name); const notes = GEAR.traitNotes(w.traits, ch);
  const facts = e ? [e.tl != null && `TL${e.tl}`, e.kg != null && `${e.kg} kg`, e.cost && `Cr${e.cost.toLocaleString()}`, e.magCost && `magazine ${typeof e.magCost === 'number' ? 'Cr' + e.magCost : e.magCost}`, e.note, e.src].filter(Boolean).join(' · ') : '';
  if (!facts && !notes.length && !(w.name && !e)) return '';
  return `<details class="gear-ref small"><summary>Rules${notes.length ? `: ${esc(notes.map(n => n[0]).join(', '))}` : ''}</summary>
    ${facts ? `<p class="muted">${esc(facts)}</p>` : ''}${notes.length ? `<ul>${notes.map(([t, n]) => `<li><b>${esc(t)}</b>${n ? ': ' + esc(n) : ''}</li>`).join('')}</ul><p class="muted">Weapon traits: Core p.79; those marked CSC, CSC p.131.</p>` : ''}
    ${w.name && !e ? `<button class="ghost tiny" data-wsave="${i}">Add this weapon to the shared catalogue</button>` : ''}</details>`;
}
function armourPick(a, i) {
  const cat = GEAR.catalogue(); const hit = a.name && !a.custom && cat.armour.some(x => x.name === a.name);
  return `<div class="gear-pick"><select id="c-a${i}-pick" data-apick="${i}" aria-label="Armour from the catalogue"><option value="">Choose armour…</option>${GEAR.groupsOf(cat.armour).map(gname => `<optgroup label="${esc(gname)}">${cat.armour.filter(x => (x.group || 'Other') === gname).map(x => `<option value="${esc(x.name)}" ${hit && x.name === a.name ? 'selected' : ''}>${esc(x.name)}${x.prot != null ? ` (+${x.prot})` : ''}</option>`).join('')}</optgroup>`).join('')}<option value="${CUSTOM}" ${!hit && (a.name || a.custom) ? 'selected' : ''}>Custom…</option></select>
    ${!hit && (a.name || a.custom) ? `<input id="c-a${i}-name" data-k="armour.${i}.name" value="${esc(a.name)}" placeholder="Armour name" aria-label="Armour name">` : ''}</div>`;
}
function armourRef(a, i, ch) {
  const e = GEAR.findArmour(a.name); if (!e && !a.name) return '';
  let skill = '';
  if (e?.skill) { const [, nm, lv] = e.skill.match(/^(.*?)\s+(\d+)$/) || []; const have = (ch.skills || []).filter(s => s.name === nm).reduce((m, s) => Math.max(m, +s.level), -1);
    skill = have < 0 ? `Needs ${e.skill}: you have no ${nm}, so DM−3 (unskilled) to all checks in it.` : have < +lv ? `Needs ${e.skill}: you have ${nm} ${have}, so DM−${+lv - have} to all checks in it.` : `Needs ${e.skill}: you have it.`; }
  return `<details class="gear-ref small"><summary>Rules</summary>${e ? `<p class="muted">${esc([e.tl != null && `TL${e.tl}`, e.kg != null && `${e.kg} kg`, e.cost && `Cr${e.cost.toLocaleString()}`, e.note, e.src].filter(Boolean).join(' · '))}</p>` : ''}${skill ? `<p>${esc(skill)}</p>` : ''}${GEAR.armourRules() ? `<p class="muted">${esc(GEAR.armourRules())}</p>` : ''}
    ${a.name && !e ? `<button class="ghost tiny" data-asave="${i}">Add this armour to the shared catalogue</button>` : ''}</details>`;
}

const tabsHTML = o => { if (tab === 'creatures' && !o.animals) tab = 'chars'; const T = [['chars', 'Characters'], ['initiative', 'Initiative'], ...(o.animals ? [['creatures', 'Creatures']] : [])];
  return `<div class="chips tabs" role="tablist" aria-label="Crew view">${T.map(([k, n]) => `<button role="tab" class="chip ${tab === k ? 'on' : ''}" data-tab="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>`; };

function sheet(ch) {
  const o = opts();
  const upp = CHARS.map(k => ehex(curScore(ch, k))).join('');
  const field = (k, label, type = 'text', attrs = '') => `<label>${label}<input id="c-${k}" data-k="${k}" type="${type}" value="${esc(ch[k] ?? '')}" ${attrs}></label>`;
  return `
  <article class="sheet" data-id="${esc(ch.id)}">
    <section class="card hero">
      <div class="hero-main">
        <div class="name-row"><input class="name-input" id="c-name" data-k="name" value="${esc(ch.name)}" aria-label="Character name">${nameBtn('npc', 'c-name')}</div>
        <div class="upp">UPP <b>${upp}</b></div>
      </div>
      <div class="grid4">${field('species', 'Species')}${field('ancestry', 'Ancestry', 'text', 'placeholder="e.g. Solomani, Vilani, mixed"')}${field('age', 'Age', 'number', 'inputmode="numeric"')}${field('homeworld', 'Homeworld')}${field('rank', 'Rank / title')}</div>
      ${field('careers', 'Careers and terms')}
      <div class="row wrap hero-extra">${o.hazards ? `<label class="inline small"><span class="lbl-lg">Home gravity (G)</span><span class="lbl-sm">Home G</span> <input id="c-homeG" class="short" data-k="homeG" type="number" step="0.1" value="${esc(ch.homeG ?? 1)}"></label>` : ''}${X.jumpTNHTML(ch)}</div>
    </section>

    <section class="card">
      <h3>Characteristics <span class="hint">Tap a name to roll a characteristic check</span></h3>
      <div class="chars">${[...CHARS, ...(ch.chars.PSI != null ? ['PSI'] : []), ...EXTRA_CHARS.filter(k => ch.chars[k] != null)].map(k => {
        const phys = ['STR', 'DEX', 'END'].includes(k);
        const cur = curScore(ch, k);
        return `<div class="charbox ${phys && ch.dmg?.[k] ? 'hurt' : ''}">
          <button class="charname" data-rollchar="${k}" title="${esc(k === 'SOC' && o.effSoc ? X.socTitle(ch) : CHAR_NAMES[k])}">${k}</button>
          <input id="c-chars-${k}" data-k="chars.${k}" type="number" inputmode="numeric" value="${esc(ch.chars[k])}" aria-label="${CHAR_NAMES[k]} score">
          <div class="dm">${sgn(charDM(cur))}</div>
          ${!phys && cur !== +ch.chars[k] ? `<div class="small muted">Now ${cur}</div>` : ''}
          ${phys ? `<label class="dmg">Damage<input id="c-dmg-${k}" data-k="dmg.${k}" type="number" inputmode="numeric" min="0" value="${esc(ch.dmg?.[k] || 0)}"></label><div class="small muted">Now ${cur}</div>` : ''}
        </div>`;
      }).join('')}</div>
      ${ch.chars.PSI == null ? '<button class="link" data-act="addpsi">Add PSI characteristic</button>' : ''}
      ${X.extraCharsHTML(ch)}
    </section>
    ${(ch.conditions || []).length || o.hazards || o.jumpSickness ? X.conditionsHTML(ch) : ''}

    <section class="card">
      <h3>Skills <span class="hint">Tap a skill to roll it</span></h3>
      <div class="skills">${(ch.skills || []).map((s, i) => `
        <div class="skill">
          <button class="skill-roll" data-rollskill="${i}">${esc(skillLabel(s))}</button>
          <input id="c-skill-${i}" class="lvl" data-k="skills.${i}.level" type="number" inputmode="numeric" min="0" max="6" value="${esc(s.level)}" aria-label="${esc(skillLabel(s))} level">
          <button class="icon" data-delskill="${i}" aria-label="Remove ${esc(skillLabel(s))}">✕</button>
        </div>`).join('') || '<p class="muted">No skills yet. Add background skills at level 0 and career skills below.</p>'}</div>
      <div class="add-row">
        <select id="add-skill" aria-label="Skill to add">${SKILLS.map(s => `<option>${esc(s.name)}</option>`).join('')}</select>
        <select id="add-spec" aria-label="Speciality"></select>
        <input id="add-level" type="number" inputmode="numeric" min="0" max="6" value="0" aria-label="Level">
        <button data-act="addskill">Add skill</button>
      </div>
      <button class="ghost" data-act="untrained">Roll an untrained skill</button>
    </section>

    <section class="card">
      <h3>Weapons</h3>
      ${(ch.weapons || []).map((w, i) => `
        <div class="item-row weapon">
          ${weaponPick(w, i)}
          <select id="c-w${i}-skill" data-k="weapons.${i}.skill" aria-label="Weapon skill">${['Gun Combat', 'Melee', 'Heavy Weapons', 'Explosives', 'Athletics'].map(s => `<option ${s === w.skill ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <select id="c-w${i}-spec" data-k="weapons.${i}.spec" aria-label="Speciality">${['', ...(skillDef(w.skill)?.specs || [])].map(s => `<option ${s === (w.spec || '') ? 'selected' : ''} value="${esc(s)}">${esc(s || '—')}</option>`).join('')}</select>
          <input id="c-w${i}-dmg" data-k="weapons.${i}.damage" value="${esc(w.damage)}" placeholder="3D" aria-label="Damage" class="short">
          <input id="c-w${i}-range" data-k="weapons.${i}.range" value="${esc(w.range)}" placeholder="Range" aria-label="Range" class="short">
          <input id="c-w${i}-traits" data-k="weapons.${i}.traits" value="${esc(w.traits)}" placeholder="Traits" aria-label="Traits">
          <input id="c-w${i}-mag" data-k="weapons.${i}.mag" value="${esc(w.mag)}" placeholder="Mag" aria-label="Magazine" class="short">
          ${o.law ? `<label class="short">Cat<select id="c-w${i}-cat" data-k="weapons.${i}.cat" aria-label="Weapon category">${['', 1, 2, 3, 4, 5].map(n => `<option value="${n}" ${String(w.cat ?? C.catHint(w.name) ?? '') === String(n) ? 'selected' : ''}>${n || '?'}</option>`).join('')}</select></label>` : ''}
          <div class="row tight">${o.ammo && w.empty ? `<button class="primary" data-reload="${i}">Reload${w.spare != null && w.spare !== '' ? ` (${w.spare} left)` : ''}</button>` : `<button class="primary" data-attack="${i}">Attack</button>`}<button class="icon" data-del="weapons.${i}" aria-label="Remove weapon">✕</button></div>
          ${o.ammo ? `<div class="row wrap small ammo"><label class="inline">Type <select id="c-w${i}-wtype" data-k="weapons.${i}.wtype">${['', ...Object.keys(C.RELOAD_TYPES)].map(t => `<option value="${t}" ${t === (w.wtype || '') ? 'selected' : ''}>${t ? C.RELOAD_TYPES[t].name : 'No ammunition'}</option>`).join('')}</select></label>
            ${w.wtype ? `<label class="inline">Rounds <input id="c-w${i}-cap" class="short" data-k="weapons.${i}.cap" type="number" value="${esc(w.cap ?? C.RELOAD_TYPES[w.wtype].cap)}"></label>
            <label class="inline">Max rate <select id="c-w${i}-max" data-k="weapons.${i}.maxMode">${C.MODES.slice(1).map(md => `<option value="${md}" ${md === (w.maxMode || C.RELOAD_TYPES[w.wtype].mode) ? 'selected' : ''}>${C.MODE_NAMES[md]}</option>`).join('')}</select></label>
            <label class="inline">Spare mags <input id="c-w${i}-spare" class="short" data-k="weapons.${i}.spare" type="number" min="0" value="${esc(w.spare ?? '')}"></label>
            <label class="inline">Attack as <select id="c-w${i}-mode" data-wmode="${i}">${C.MODES.slice(0, C.MODES.indexOf(w.maxMode || C.RELOAD_TYPES[w.wtype].mode) + 1).map(md => `<option value="${md}" ${md === (w.mode || C.RELOAD_TYPES[w.wtype].mode) ? 'selected' : ''}>${C.MODE_NAMES[md]} (RT ${['single', 'double'].includes(w.wtype) ? '–' : C.reloadThreshold(w.wtype, w.cap ?? C.RELOAD_TYPES[w.wtype].cap, md, C.RELOAD_TYPES[w.wtype].mode)})</option>`).join('')}</select></label>${w.empty ? '<span class="tag red">empty</span>' : ''}` : ''}</div>` : ''}
          ${weaponRef(w, i, ch)}
        </div>`).join('')}
      ${o.law ? '<p class="small muted">Weapon categories (Companion p.135-136): 1 unrestricted, 2 civilian smallarms, 3 paramilitary, 4 military, 5 restricted military. Category 2 is the polite limit; heavier draws attention.</p>' : ''}
      ${GEAR.hasCatalogue() ? '' : '<p class="small muted">No gear catalogue in the campaign database yet, so the lists only offer Custom. Import one in Campaign settings.</p>'}
      <button data-act="addweapon">Add weapon</button>
    </section>

    <div class="cols2">
      <section class="card">
        <h3>Armour</h3>
        ${(ch.armour || []).map((a, i) => `<div class="item-row armour">
          ${armourPick(a, i)}
          <label class="short">Protection<input id="c-a${i}-prot" data-k="armour.${i}.prot" type="number" inputmode="numeric" value="${esc(a.prot)}"></label>
          <label class="short">Rad<input id="c-a${i}-rad" data-k="armour.${i}.rad" type="number" inputmode="numeric" value="${esc(a.rad)}"></label>
          <button class="icon" data-del="armour.${i}" aria-label="Remove armour">✕</button>${armourRef(a, i, ch)}</div>`).join('')}
        <button data-act="addarmour">Add armour</button>
      </section>
      <section class="card">
        <h3>Finances</h3>
        <div class="grid3">${field('credits', 'Credits', 'number', 'inputmode="numeric"')}${field('pension', 'Pension / yr', 'number', 'inputmode="numeric"')}${field('debt', 'Debt', 'number', 'inputmode="numeric"')}</div>
        <label>Augments<textarea id="c-augments" data-k="augments" rows="2">${esc(ch.augments)}</textarea></label>
      </section>
    </div>
    <div class="cols2">
      <section class="card"><h3>Equipment</h3><textarea id="c-gear" data-k="gear" rows="7" aria-label="Equipment">${esc(ch.gear)}</textarea></section>
      ${o.contacts ? '' : `<section class="card"><h3>Contacts, allies, rivals, enemies</h3><textarea id="c-contacts" data-k="${Array.isArray(ch.contacts) ? 'contactsText' : 'contacts'}" rows="7" aria-label="Contacts">${esc(Array.isArray(ch.contacts) ? ch.contactsText : ch.contacts)}</textarea></section>`}
    </div>
    ${o.contacts ? X.contactsHTML(ch) : ''}
    ${o.xp ? X.xpHTML(ch) : ''}
    ${o.law ? X.wantedHTML(ch) : ''}
    ${o.hazards ? X.survivalHTML(ch) : ''}
    <section class="card"><h3>Notes</h3><textarea id="c-notes" data-k="notes" rows="5" aria-label="Notes">${esc(ch.notes)}</textarea></section>
    <div class="row end"><button class="danger ghost" data-act="delete">Delete character</button></div>
  </article>`;
}

export function bind(root, rerender) {
  const ch = () => current && store.get('chars', current);
  const save = (c, delay) => store.put('chars', c, delay);
  const fillSpec = () => {
    const sel = $('#add-skill', root), spec = $('#add-spec', root); if (!sel || !spec) return;
    const d = skillDef(sel.value); spec.innerHTML = (d?.specs || []).length ? ['<option value="">(base skill)</option>', ...d.specs.map(s => `<option>${esc(s)}</option>`)].join('') : '<option value="">—</option>';
    spec.disabled = !(d?.specs || []).length;
  };
  bindCreatures(root, rerender);
  root.addEventListener('input', e => {
    if (tab === 'creatures' || tab === 'initiative') return;
    const c0 = ch(); if (c0 && WZ.isDraft(c0)) { const r = WZ.input(e.target, c0, save); if (r === 'rerender') rerender(); return; }
    if (c0 && X.input(e.target, c0, save)) return;
    if (e.target.dataset.wmode && c0) { c0.weapons[+e.target.dataset.wmode].mode = e.target.value; save(c0, 0); return; }
    const k = e.target.dataset.k; const c = ch(); if (!k || !c) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value;
    setPath(c, k, v); save(c, 700);
  });
  root.addEventListener('change', e => {
    if (tab === 'initiative') { INU.change(e, rerender); return; }
    if (tab === 'creatures') return;
    const cw = ch(); if (cw && WZ.isDraft(cw)) { if (e.target.dataset.wz === 'pickworld') { const sys = store.get('systems', e.target.value); cw.wiz.ch.homeworld = sys ? { hex: sys.id, name: sys.name || sys.id, uwp: sys.uwp } : { hex: null, name: '', uwp: '' }; save(cw, 0); rerender(); return; } const r = WZ.input(e.target, cw, save); if (r) rerender(); return; }
    if (e.target.id === 'add-skill') return fillSpec();
    if (e.target.dataset.cxChk || e.target.dataset.cxSel || e.target.dataset.wmode) { rerender(); return; }
    if (e.target.dataset.wpick != null || e.target.dataset.apick != null) { const c = ch(); if (!c) return;
      const isW = e.target.dataset.wpick != null; const i = +(isW ? e.target.dataset.wpick : e.target.dataset.apick); const list = isW ? c.weapons : c.armour; const v = e.target.value;
      if (v === CUSTOM) list[i] = { ...list[i], custom: true };
      else if (v) { const x = isW ? GEAR.findWeapon(v) : GEAR.findArmour(v); if (x) { list[i] = { ...list[i], ...(isW ? GEAR.weaponRow(x) : GEAR.armourRow(x)), custom: false }; if (isW) delete list[i].cat; } }
      save(c, 0); rerender(); return; }
    if (e.target.dataset.k) { const c = ch(); if (c && /^weapons\.\d+\.skill$/.test(e.target.dataset.k)) setPath(c, e.target.dataset.k.replace('skill', 'spec'), ''); rerender(); }
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; rerender(); return; }
    if (tab === 'initiative') { await INU.click(e, rerender); return; }
    if (tab === 'creatures') return;
    const c = ch();
    if (b.dataset.pick) { current = b.dataset.pick; rerender(); return; }
    if (b.dataset.act === 'victim') { X.randomVictimDialog(); return; }
    if (b.dataset.act === 'hazards') { hazardToolsDialog(c); return; }
    if (b.dataset.act === 'skillpkg') { skillPackageDialog(rerender); return; }
    if (b.dataset.wsave != null && c) { const w = c.weapons[+b.dataset.wsave]; GEAR.saveToCatalogue('weapons', { group: 'Added', name: w.name, skill: w.skill, spec: w.spec || '', damage: w.damage || '', range: w.range || '', traits: w.traits || '', mag: w.mag ?? '', src: 'Added in play' }); c.weapons[+b.dataset.wsave].custom = false; save(c, 0); rerender(); toast(`${w.name} added to the catalogue`); return; }
    if (b.dataset.asave != null && c) { const a = c.armour[+b.dataset.asave]; GEAR.saveToCatalogue('armour', { name: a.name, prot: +a.prot || 0, rad: +a.rad || 0, tl: null, kg: null, cost: 0, skill: '', note: '', src: 'Added in play' }); c.armour[+b.dataset.asave].custom = false; save(c, 0); rerender(); toast(`${a.name} added to the catalogue`); return; }
    if (b.dataset.cx && c) { await X.action(b, c, save, rerender); return; }
    if (b.dataset.reload && c) { const w = c.weapons[+b.dataset.reload]; if (w.spare != null && w.spare !== '' && +w.spare <= 0) { toast('No spare magazines'); return; } if (w.spare != null && w.spare !== '') w.spare = +w.spare - 1; w.empty = false; logRoll({ label: `${c.name}: reloads ${w.name || 'weapon'}`, total: +w.spare || 0 }); save(c, 0); rerender(); return; }
    if (c && WZ.isDraft(c) && b.dataset.wz) { await WZ.click(b, c, { save, rerender, root, onDone: id => { current = id; } }); return; }
    const act = b.dataset.act;
    if (act === 'wizard') { const n = save(WZ.newDraftRecord(), 0); current = n.id; rerender(); return; }
    if (act === 'new') { const n = save(BLANK(), 0); current = n.id; rerender(); setTimeout(() => $('#c-name', root)?.select(), 50); return; }
    if (!c) return;
    if (act === 'delete') { if (await confirmBox(`Delete ${c.name}? This cannot be undone.`)) { store.del('chars', c.id); current = null; rerender(); } return; }
    if (act === 'addpsi') { c.chars.PSI = 0; save(c, 0); rerender(); }
    if (act === 'addskill') {
      const name = $('#add-skill', root).value, spec = $('#add-spec', root).value, level = +$('#add-level', root).value || 0;
      c.skills = c.skills || [];
      const ex = c.skills.find(s => s.name === name && (s.spec || '') === spec);
      if (ex) ex.level = level; else c.skills.push({ name, spec, level });
      c.skills.sort((a, b) => skillLabel(a).localeCompare(skillLabel(b)));
      save(c, 0); rerender(); toast(`${name}${spec ? ' (' + spec + ')' : ''} ${level} added`);
    }
    if (b.dataset.delskill) { c.skills.splice(+b.dataset.delskill, 1); save(c, 0); rerender(); }
    if (b.dataset.rollskill) { const s = c.skills[+b.dataset.rollskill]; openRoll({ title: `${c.name}: ${skillLabel(s)}`, ch: effective(c), skill: s.name, spec: s.spec }); }
    if (b.dataset.rollchar) { const k = b.dataset.rollchar; openRoll({ title: `${c.name}: ${CHAR_NAMES[k]} check`, ch: effective(c), charKey: k }); }
    if (act === 'untrained') openRoll({ title: `${c.name}: skill check`, ch: effective(c), skill: 'Admin' });
    if (act === 'addweapon') { (c.weapons = c.weapons || []).push({ name: '', skill: 'Gun Combat', spec: 'Slug', damage: '', range: '', traits: '', mag: '' }); save(c, 0); rerender(); }
    if (act === 'addarmour') { (c.armour = c.armour || []).push({ name: '', prot: 0, rad: 0 }); save(c, 0); rerender(); }
    if (b.dataset.del) { const [arr, i] = b.dataset.del.split('.'); c[arr].splice(+i, 1); save(c, 0); rerender(); }
    if (b.dataset.attack) {
      const w = c.weapons[+b.dataset.attack];
      const ck = w.skill === 'Melee' ? (w.spec === 'Blade' ? 'DEX' : 'STR') : 'DEX';
      const o = opts(); let extraDie = null; const extra = [];
      if (o.ammo && w.wtype) {
        const t = C.RELOAD_TYPES[w.wtype]; const mode = w.mode || t.mode;
        const rt = w.wtype === 'single' ? 6 : w.wtype === 'double' ? null : C.reloadThreshold(w.wtype, w.cap ?? t.cap, mode, t.mode);
        if (mode === 'aimed') extra.push(['Aimed fire (Companion p.47)', 0]);
        if (rt != null) extraDie = { label: `Reload die (${C.MODE_NAMES[mode]})`, rt };
      }
      openRoll({ title: `${c.name}: attack with ${w.name || 'weapon'}`, ch: effective(c), skill: w.skill, spec: w.spec, charKey: ck, damage: w.damage, extraDie, extra,
        after: r => { if (!o.ammo || !w.wtype) return; const fresh = store.get('chars', c.id); const fw = fresh.weapons[+b.dataset.attack];
          if (w.wtype === 'double') { fw.shots = (+fw.shots || 0) + 1; if (fw.shots >= 2) { fw.empty = true; fw.shots = 0; } }
          else if (r.empty) fw.empty = true;
          save(fresh, 0); } });
    }
  });
  // populate speciality list after each render
  new MutationObserver(fillSpec).observe(root, { childList: true });
  fillSpec();
}
