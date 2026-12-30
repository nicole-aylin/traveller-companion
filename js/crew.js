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
import * as SU from './sheet-ui.js';
import { now, conditionExpired } from './campaign.js';

let tab = 'chars';
const ui = { drawer: null };   // the open drawer or menu (Option B layout, spec 27)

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
  if (tab === 'creatures' && !o.animals) tab = 'chars';
  const sub = tab === 'creatures' ? creaturesTab() : tab === 'initiative' ? INU.html() : null;
  if (sub != null) { renderInto(root, `${viewHead(o, chars, ch)}${sub}${overlay(ch, o, chars)}`); return; }
  const body = ch ? (WZ.isDraft(ch) ? WZ.html(ch) : `<div class="b-ph">${phoneSheet(ch, o)}</div><div class="b-dk">${deskSheet(ch, o)}</div>`)
    : `<div class="empty"><h2>No characters yet</h2><p>Create a Traveller to track characteristics, skills and gear, and roll checks straight from the sheet.</p><div class="row"><button class="primary big" data-act="wizard">Create with the wizard</button><button class="big" data-act="new">Blank sheet</button></div></div>`;
  renderInto(root, `${viewHead(o, chars, ch)}${body}${overlay(ch, o, chars)}`);
}

// ---------- Option B: switcher, views, menus and drawers ----------
const VIEWS = o => [['chars', 'Characters'], ['initiative', 'Initiative'], ...(o.animals ? [['creatures', 'Creatures']] : [])];
function viewHead(o, chars, ch) {
  const segs = SU.seg(VIEWS(o).map(([k, n]) => [k, n, `data-tab="${k}"`]), tab);
  const people = tab === 'chars' ? chars.map(c => `<button class="b-chip ${c.id === current ? 'on' : ''}" data-pick="${esc(c.id)}" aria-pressed="${c.id === current}">${esc(c.name || 'Unnamed')}</button>`).join('') + '<button class="b-chip dash" data-act="new">+ New</button>' : '';
  const phone = tab !== 'chars' ? SU.backRow('data-tab="chars"', 'Sheet', VIEWS(o).find(v => v[0] === tab)?.[1] || '')
    : ch ? SU.switcher(ch.name || 'Unnamed', { newAttrs: 'data-act="new"', newLabel: 'New character' }) : '';
  return `<div class="b-ph" style="margin-bottom:8px">${phone}</div><div class="b-dk b-people" style="margin-bottom:12px">${people}${segs}<button class="b-sq" data-drawer="menu:tools" aria-haspopup="dialog">Tools ▾</button></div>`;
}

const DRAWERS = {
  identity: ['Edit identity', ch => heroCard(ch)],
  chars: ['Characteristics and damage', ch => charsCard(ch)],
  conditions: ['Conditions', ch => X.conditionsHTML(ch)],
  skills: ['Edit skills', ch => skillsCard(ch)],
  weapons: ['Edit weapons', ch => weaponsCard(ch), true],
  armour: ['Edit armour', ch => armourCard(ch)],
  finances: ['Finances and augments', ch => financesCard(ch)],
  gear: ['Equipment', ch => gearCard(ch)],
  contacts: ['Allies, contacts, rivals, enemies', ch => contactsCard(ch), true],
  records: ['Training, wanted, food, notes', ch => recordsCard(ch)],
  xp: ['Training and experience', ch => X.xpHTML(ch)],
  wanted: ['Wanted', ch => X.wantedHTML(ch)],
  food: ['Food and water', ch => X.survivalHTML(ch)],
  notes: ['Notes', ch => notesCard(ch)],
};
function overlay(ch, o, chars) {
  const d = ui.drawer; if (!d) return '';
  if (d === 'menu:switch') return SU.menu('Switch Traveller', [
    ...chars.map(c => [esc(c.name || 'Unnamed'), esc([c.rank, c.careers, CHARS.map(k => ehex(curScore(c, k))).join('')].filter(Boolean).join(' · ')), `data-pick="${esc(c.id)}"`, { on: c.id === current }]),
    'Add', ['New character', 'Blank sheet', 'data-act="new"'], ['Create with the wizard', 'Career-by-career creation', 'data-act="wizard"']],
    'Tap a name to swap. The list holds every character in the campaign.');
  if (d === 'menu:tools') return SU.menu('Crew tools', [
    ...(ch && !WZ.isDraft(ch) && tab === 'chars' ? ['This Traveller', ['Edit identity', 'Name, species, ancestry, age, rank, careers, home G, jump sickness', 'data-drawer="identity"'],
      ['Characteristics and Luck', `Scores, damage${o.lck ? ', Luck' : ''}${ch.chars.PSI == null ? ' · add PSI' : ''}`, 'data-drawer="chars"']] : []),
    'Crew views', ...VIEWS(o).map(([k, n]) => [n, k === 'chars' ? 'Character sheets' : k === 'initiative' ? 'Turn order for a fight' : 'Animal encounters', `data-tab="${k}"`, { on: tab === k }]),
    'Tools', ['Create with the wizard', '', 'data-act="wizard"'], ['Skills package', '', 'data-act="skillpkg"'],
    ...(o.lck ? [['Random victim', '', 'data-act="victim"']] : []), ...(o.hazards ? [['Hazard tools', '', 'data-act="hazards"']] : []),
    ...(ch && tab === 'chars' ? [['Delete character', esc(ch.name), 'data-act="delete"', { danger: true }]] : [])]);
  const dr = DRAWERS[d]; if (!dr || !ch || WZ.isDraft(ch)) { ui.drawer = null; return ''; }
  return SU.drawer(dr[0], dr[1](ch), { wide: !!dr[2] });
}

// ---------- Option B: the read view ----------
const fmtCr = n => (+n || 0).toLocaleString();
const subLine = ch => [ch.ancestry ? ch.ancestry[0] + ch.ancestry.slice(1).toLowerCase() : ch.species, ch.age, ch.careers, ch.rank].filter(x => x !== '' && x != null).map(esc).join(' · ');
const charTile = (ch, k, o) => {
  const cur = curScore(ch, k); const hurt = cur < +ch.chars[k];
  return `<button class="b-char ${hurt ? 'hurt' : ''}" data-rollchar="${k}" title="${esc(k === 'SOC' && o.effSoc ? X.socTitle(ch) : CHAR_NAMES[k])}${['STR', 'DEX', 'END'].includes(k) ? ' · press and hold to mark damage' : ''}"><span class="b-lbl">${k}</span><b>${cur}</b><small>${sgn(charDM(cur))}</small></button>`;
};
const charKeys = ch => [...CHARS, ...(ch.chars.PSI != null ? ['PSI'] : []), ...EXTRA_CHARS.filter(k => ch.chars[k] != null)];
const skillsSplit = ch => { const list = (ch.skills || []).map((s, i) => ({ s, i })); return { up: list.filter(x => +x.s.level > 0), zero: list.filter(x => !(+x.s.level > 0)) }; };
const skillChip = ({ s, i }) => `<button class="chip" data-rollskill="${i}">${esc(skillLabel(s))} ${esc(s.level)}</button>`;
function weaponRows(ch, o) {
  return (ch.weapons || []).map((w, i) => `<div class="b-weapon"><div><b>${esc(w.name || 'Weapon')}</b> <span class="b-sub">${esc(w.skill)}${w.spec ? ` (${esc(w.spec)})` : ''}${w.damage ? ' · ' + esc(w.damage) : ''}${w.range ? ' · ' + esc(w.range) : ''}</span></div>
    ${o.ammo && w.empty ? `<button class="primary b-btn" data-reload="${i}">Reload${w.spare != null && w.spare !== '' ? ` (${w.spare})` : ''}</button>` : `<button class="primary b-btn" data-attack="${i}">Attack</button>`}</div>`).join('') || '<div class="b-sub" style="font-size:14px">No weapons. <button class="b-pen word" data-drawer="weapons">Add one</button></div>';
}
const armourLine = ch => { const a = (ch.armour || [])[0]; return a ? `${esc(a.name || 'Armour')} ${sgn(+a.prot || 0)}` : 'None'; };
const activeConds = ch => { const t = now(); return (ch.conditions || []).filter(c => !conditionExpired(c, t)); };
const condLine = ch => { const l = activeConds(ch); return l.length ? esc(l.map(c => c.name).join(', ')) : 'None · add'; };
const firstLine = t => esc(String(t || '').split('\n').map(x => x.trim()).filter(Boolean)[0] || '');
function contactCounts(ch) {
  if (!Array.isArray(ch.contacts)) return ch.contacts ? 'notes' : 'none';
  const n = {}; ch.contacts.forEach(c => { n[c.kind] = (n[c.kind] || 0) + 1; });
  const PL = { ally: 'allies', contact: 'contacts', rival: 'rivals', enemy: 'enemies' };
  return ['ally', 'contact', 'rival', 'enemy'].filter(k => n[k]).map(k => `${n[k]} ${n[k] > 1 ? PL[k] : k}`).join(' · ') || 'none';
}

function phoneSheet(ch, o) {
  const { up, zero } = skillsSplit(ch);
  const recs = [o.xp && 'training', o.law && 'wanted', o.hazards && 'food', 'notes'].filter(Boolean);
  return `<div class="b-sheet">
  <div class="b-head"><div class="b-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${subLine(ch)}</div><span class="b-upp">${CHARS.map(k => ehex(curScore(ch, k))).join('')}</span></div>
  <div class="b-chars">${charKeys(ch).slice(0, 7).map(k => charTile(ch, k, o)).join('')}</div>
  ${charKeys(ch).length > 7 ? `<div class="b-chars">${charKeys(ch).slice(7).map(k => charTile(ch, k, o)).join('')}</div>` : ''}
  ${SU.blk('Skills · tap to roll', `<div class="b-chips b-skills">${up.map(skillChip).join('')}${zero.length ? `<button class="chip mut" data-drawer="skills">+${zero.length} at 0</button>` : ''}<button class="chip dash" data-act="untrained">Untrained…</button></div>`, { right: SU.pen('skills', 'Edit skills') })}
  ${SU.blk('Weapons', weaponRows(ch, o), { right: SU.pen('weapons', 'Edit weapons') })}
  <div class="b-tiles" style="--n:3">${SU.tile('Armour', armourLine(ch), { attrs: 'data-drawer="armour"' })}${SU.tile('Credits', fmtCr(ch.credits), { attrs: 'data-drawer="finances"' })}${SU.tile('Conditions', condLine(ch), { attrs: 'data-drawer="conditions"' })}</div>
  <div class="b-list">${SU.row('Equipment', firstLine(ch.gear) || 'none', 'data-drawer="gear"')}${SU.row('Allies, contacts, rivals', contactCounts(ch), 'data-drawer="contacts"')}${SU.row(recs.join(', ').replace(/^./, c => c.toUpperCase()), '', 'data-drawer="records"')}</div>
  </div>`;
}

function deskSheet(ch, o) {
  const { up, zero } = skillsSplit(ch);
  const hurt = ['STR', 'DEX', 'END'].filter(k => +ch.dmg?.[k]);
  const lck = o.lck && ch.chars.LCK != null ? ` · Luck ${+ch.lckSpent || 0} of ${ch.chars.LCK} spent${+ch.lckSpent ? ' · <button class="b-pen word" data-cx="newadv">restore</button>' : ''}` : '';
  const conds = activeConds(ch);
  const people = Array.isArray(ch.contacts) ? ch.contacts.map(c => `<button class="b-person" data-drawer="contacts"><span><b>${esc(c.name || 'Unnamed')}</b> <span class="b-sub">${esc(c.kind ? c.kind[0].toUpperCase() + c.kind.slice(1) : '')}${c.notes ? ' · ' + esc(String(c.notes).split('·')[0].trim()) : ''}</span>
      <span class="b-sub" style="display:block;font-size:12px">${[+c.affinity && `Affinity ${sgn(+c.affinity)}`, +c.enmity && `Enmity ${c.enmity}`, `Power ${+c.power || 0}`, `Influence ${+c.influence || 0}`].filter(Boolean).join(' · ')}</span></span><span class="b-sub">›</span></button>`).join('')
    : ch.contacts ? `<div style="font-size:14px;white-space:pre-line">${esc(String(ch.contacts).slice(0, 400))}</div>` : '';
  const xp = ch.xp || [], wanted = ch.wanted || [];
  return `<div class="b-desk-sheet">
  <div class="b-head"><div><h1 class="b-h1">${esc(ch.name || 'Unnamed')}</h1><div class="b-sub" style="font-size:14px">${[ch.species, ch.ancestry && ch.ancestry[0] + ch.ancestry.slice(1).toLowerCase(), ch.age !== '' && ch.age != null && `age ${ch.age}`, ch.rank, ch.careers, ch.homeworld, o.hazards && `home ${ch.homeG ?? 1} G`].filter(Boolean).map(esc).join(' · ')}</div></div>
    <span class="b-upp">${CHARS.map(k => ehex(curScore(ch, k))).join('')}</span>${SU.pen('identity', 'Edit identity', true)}</div>
  <div class="b-cols3">
  <div class="b-col">
    ${SU.blk('Characteristics · tap to roll', `<div class="b-chars wide">${charKeys(ch).map(k => charTile(ch, k, o)).join('')}${ch.chars.PSI == null ? '<button class="b-char add" data-act="addpsi">+ PSI</button>' : ''}</div>
      <div class="b-sub">${hurt.length ? hurt.map(k => `${k} −${ch.dmg[k]}`).join(', ') : 'No damage'}${lck}</div>`, { right: SU.pen('chars', 'Damage', true) })}
    ${SU.blk('Conditions', `<div style="font-size:14px">${conds.length ? conds.map(c => `<b>${esc(c.name)}</b>${c.dm ? ` ${sgn(c.dm)} ${esc(c.applies)}` : ''}`).join('<br>') : 'None.'}</div>`, { right: SU.pen('conditions', 'Add', true) })}
    ${SU.blk('Armour', `<div style="font-size:14px">${(ch.armour || []).map(a => `<b>${esc(a.name || 'Armour')}</b> · Protection ${sgn(+a.prot || 0)} · Rad ${+a.rad || 0}`).join('<br>') || 'None.'}</div>`, { right: SU.pen('armour', 'Edit', true) })}
    ${SU.blk('Finances', `<div class="b-kv"><span>Credits</span><b>Cr ${fmtCr(ch.credits)}</b><span>Pension</span><b>${+ch.pension ? `Cr ${fmtCr(ch.pension)} a year` : 'none'}</b><span>Debt</span><b>${+ch.debt ? `Cr ${fmtCr(ch.debt)}` : 'none'}</b>${ch.augments ? `<span>Augments</span><b>${esc(ch.augments)}</b>` : ''}</div>`, { right: SU.pen('finances', 'Edit', true) })}
  </div>
  <div class="b-col">
    ${SU.blk('Skills · tap to roll', `<div class="b-chips b-skills">${up.map(skillChip).join('') || '<span class="b-sub">No skills above 0.</span>'}</div>
      ${zero.length ? `<div class="b-sub" style="font-size:12px">At 0: ${zero.map(({ s, i }) => `<button class="b-pen word" style="color:inherit;text-transform:none;letter-spacing:0;font:400 12px var(--body);min-height:0;min-width:0" data-rollskill="${i}">${esc(skillLabel(s))}</button>`).join(', ')}</div>` : ''}
      <button class="b-chip dash" style="align-self:flex-start" data-act="untrained">Roll an untrained skill</button>`, { right: SU.pen('skills', 'Edit', true) })}
    ${SU.blk('Weapons', weaponRows(ch, o), { right: SU.pen('weapons', 'Edit', true) })}
    ${SU.blk('Equipment', `<div style="font-size:14px;white-space:pre-line;max-height:9.5em;overflow:hidden">${esc(ch.gear) || 'None.'}</div>`, { right: SU.pen('gear', 'Edit', true) })}
  </div>
  <div class="b-col">
    ${SU.blk('Allies, contacts, rivals, enemies', people || '<div class="b-sub" style="font-size:14px">None yet.</div>', { right: SU.pen('contacts', o.contacts ? 'Add' : 'Edit', true) })}
    <div class="b-list">${o.xp ? SU.row('Training', xp.length ? `${xp.length} under way` : 'none', 'data-drawer="xp"') : ''}${o.law ? SU.row('Wanted', wanted.length ? `${wanted.length} world${wanted.length > 1 ? 's' : ''}` : 'no', 'data-drawer="wanted"') : ''}${o.hazards ? SU.row('Food and water', ch.survival?.foodSince || ch.survival?.waterSince ? 'short' : '', 'data-drawer="food"') : ''}${SU.row('Notes', firstLine(ch.notes).slice(0, 28) || 'none', 'data-drawer="notes"')}</div>
  </div></div></div>`;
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

// The cards of the old sheet, now the drawers' contents: every input keeps its id and data-k
function heroCard(ch) {
  const o = opts();
  const field = (k, label, type = 'text', attrs = '') => `<label>${label}<input id="c-${k}" data-k="${k}" type="${type}" value="${esc(ch[k] ?? '')}" ${attrs}></label>`;
  const upp = CHARS.map(k => ehex(curScore(ch, k))).join('');
  return `<section class="card hero">
      <div class="hero-main">
        <div class="name-row"><input class="name-input" id="c-name" data-k="name" value="${esc(ch.name)}" aria-label="Character name">${nameBtn('npc', 'c-name')}</div>
        <div class="upp">UPP <b>${upp}</b></div>
      </div>
      <div class="grid4">${field('species', 'Species')}${field('ancestry', 'Ancestry', 'text', 'placeholder="e.g. Solomani, Vilani, mixed"')}${field('age', 'Age', 'number', 'inputmode="numeric"')}${field('homeworld', 'Homeworld')}${field('rank', 'Rank / title')}</div>
      ${field('careers', 'Careers and terms')}
      <div class="row wrap hero-extra">${o.hazards ? `<label class="inline small"><span class="lbl-lg">Home gravity (G)</span><span class="lbl-sm">Home G</span> <input id="c-homeG" class="short" data-k="homeG" type="number" step="0.1" value="${esc(ch.homeG ?? 1)}"></label>` : ''}${X.jumpTNHTML(ch)}</div>
    </section>`;
}
function charsCard(ch) {
  const o = opts();
  const field = (k, label, type = 'text', attrs = '') => `<label>${label}<input id="c-${k}" data-k="${k}" type="${type}" value="${esc(ch[k] ?? '')}" ${attrs}></label>`;
  return `<section class="card">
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
    </section>`;
}
function skillsCard(ch) {
  return `<section class="card">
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
    </section>`;
}
function weaponsCard(ch) {
  const o = opts();
  return `<section class="card">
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
    </section>`;
}
function armourCard(ch) {
  return `<section class="card">
        <h3>Armour</h3>
        ${(ch.armour || []).map((a, i) => `<div class="item-row armour">
          ${armourPick(a, i)}
          <label class="short">Protection<input id="c-a${i}-prot" data-k="armour.${i}.prot" type="number" inputmode="numeric" value="${esc(a.prot)}"></label>
          <label class="short">Rad<input id="c-a${i}-rad" data-k="armour.${i}.rad" type="number" inputmode="numeric" value="${esc(a.rad)}"></label>
          <button class="icon" data-del="armour.${i}" aria-label="Remove armour">✕</button>${armourRef(a, i, ch)}</div>`).join('')}
        <button data-act="addarmour">Add armour</button>
      </section>`;
}
function financesCard(ch) {
  const o = opts();
  const field = (k, label, type = 'text', attrs = '') => `<label>${label}<input id="c-${k}" data-k="${k}" type="${type}" value="${esc(ch[k] ?? '')}" ${attrs}></label>`;
  return `<section class="card">
        <h3>Finances</h3>
        <div class="grid3">${field('credits', 'Credits', 'number', 'inputmode="numeric"')}${field('pension', 'Pension / yr', 'number', 'inputmode="numeric"')}${field('debt', 'Debt', 'number', 'inputmode="numeric"')}</div>
        <label>Augments<textarea id="c-augments" data-k="augments" rows="2">${esc(ch.augments)}</textarea></label>
      </section>`;
}
function gearCard(ch) {
  return `<section class="card"><h3>Equipment</h3><textarea id="c-gear" data-k="gear" rows="7" aria-label="Equipment">${esc(ch.gear)}</textarea></section>`;
}
function contactsCard(ch) {
  const o = opts();
  return o.contacts ? X.contactsHTML(ch) : `<section class="card"><h3>Contacts, allies, rivals, enemies</h3><textarea id="c-contacts" data-k="${Array.isArray(ch.contacts) ? 'contactsText' : 'contacts'}" rows="7" aria-label="Contacts">${esc(Array.isArray(ch.contacts) ? ch.contactsText : ch.contacts)}</textarea></section>`;
}
function notesCard(ch) {
  return `<section class="card"><h3>Notes</h3><textarea id="c-notes" data-k="notes" rows="5" aria-label="Notes">${esc(ch.notes)}</textarea></section>`;
}
function recordsCard(ch) {
  const o = opts();
  return `${o.xp ? X.xpHTML(ch) : ''}${o.law ? X.wantedHTML(ch) : ''}${o.hazards ? X.survivalHTML(ch) : ''}${notesCard(ch)}`;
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
  // Press and hold a characteristic to mark damage (Option B)
  SU.onHold(root, '.b-char[data-rollchar]', () => { ui.drawer = 'chars'; rerender(); SU.focusDrawer(); });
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
    if (SU.drawerClick(e, ui, rerender)) return;
    const inMenu = !!b.closest('.b-menu'); if (inMenu) { ui.drawer = null; rerender(); }
    if (b.dataset.tab) { tab = b.dataset.tab; ui.drawer = null; rerender(); return; }
    if (tab === 'initiative' && !inMenu) { await INU.click(e, rerender); return; }
    if (tab === 'creatures' && !inMenu) return;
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
    if (act === 'delete') { if (await confirmBox(`Delete ${c.name}? This cannot be undone.`)) { store.del('chars', c.id); current = null; ui.drawer = null; rerender(); } return; }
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
