// Crew view additions for the Companion rules (spec §0.1, 1.7, 3.4, 6-8, 10.4).
import * as store from './store.js';
import * as C from './companion.js';
import { CHARS, CHAR_NAMES, charDM, SKILLS, skillDef, parseUWP } from './rules.js';
import { nd, sum, d3, d6, rollExpr } from './dice.js';
import { $, esc, sgn, cr, modal, toast, logRoll, quickCheck, resultHTML, taskRoll, skillLabel, EXTRA_CHARS } from './ui.js';
import { opts, now, addCondition, clearCondition, conditionActive, conditionExpired, conditionPending, advance } from './campaign.js';
import { stampStr, hoursBetween, addHours } from './travel.js';
import * as P from './ports.js';
import { nameBtn } from './names-ui.js';

const curOf = (ch, k) => Math.max(0, (+ch.chars?.[k] || 0) - (+ch.dmg?.[k] || 0) - statLossOf(ch, k));
// statLoss with Sanity recovery: 1 point per campaign day while "safe" (spec §6.5)
export function statLossOf(ch, k, t = now()) {
  return (ch?.conditions || []).filter(c => c.stat === k && conditionActive(c, t)).reduce((s, c) => s + condLoss(c, t), 0);
}
export function condLoss(c, t = now()) {
  let l = +c.statLoss || 0;
  if (c.safe && c.safeFrom) l -= Math.floor(Math.max(0, hoursBetween(c.safeFrom, t)) / 24);
  return Math.max(0, l);
}

// ---------- the sections ----------
export function extraCharsHTML(ch) {
  const o = opts(); const out = [];
  const add = EXTRA_CHARS.filter(k => o[k.toLowerCase()] && ch.chars?.[k] == null);
  if (add.length) out.push(`<div class="row wrap">${add.map(k => `<button class="link" data-cx="addchar" data-k2="${k}">Add ${k} (${CHAR_NAMES[k]})</button>`).join('')}</div>`);
  const tools = [];
  if (o.wlt && ch.chars?.WLT != null) tools.push(`<span class="small">WLT ${ch.chars.WLT}: cash to hand ${cr(C.wealthCash(curOf(ch, 'WLT')))} a month</span><button data-cx="wealth">Big purchase…</button>`);
  if (o.lck && ch.chars?.LCK != null) tools.push(`<span class="small">Luck spent ${+ch.lckSpent || 0} of ${ch.chars.LCK}</span><button class="ghost" data-cx="newadv">New adventure</button><button data-cx="disaster">Survive a disaster…</button>`);
  if (o.mrl && ch.chars?.MRL != null) tools.push(`<button data-cx="morale">Morale check…</button>`);
  if (o.sty && ch.chars?.STY != null) tools.push(`<button data-cx="sanity">Sanity check…</button>${curOf(ch, 'STY') === 0 ? '<span class="tag red">Temporarily insane</span>' : ''}`);
  if (tools.length) out.push(`<div class="row wrap">${tools.join('')}</div>`);
  if (o.effSoc) {
    const eff = ch.effSoc ?? ch.chars?.SOC ?? 7; const need = C.TITLES[ch.title] || null;
    out.push(`<div class="row wrap"><label class="inline">Effective SOC <input id="c-effSoc" class="short" data-k="effSoc" type="number" value="${esc(eff)}"></label>
      <label class="inline">Title <select id="c-title" data-k="title"><option value="">None</option>${Object.keys(C.TITLES).map(t => `<option ${t === ch.title ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${need && eff <= need - 3 ? `<span class="tag red">Effective SOC ${eff} is 3+ below ${ch.title} (${need}): the title is at risk</span>` : ''}</div>
      <p class="small muted">Etiquette and knowledge rolls use SOC; reactions and persuasion use Effective SOC (Companion p.9-10). Drift (not automated): Effective SOC below SOC for 3 months drops SOC by 1 unless a Difficult 10+ Admin, Carouse, Deception or Diplomat check passes; 1+ above raises SOC by 1 after 6 months (SOC to 10) or 12 months (11+).</p>`);
  }
  return out.join('');
}
export const socTitle = ch => `${CHAR_NAMES.SOC}: ${C.socBand(+ch.chars?.SOC || 0)}`;

export function jumpTNHTML(ch) {
  const o = opts(); if (!o.jumpSickness) return '';
  const inJump = store.all('ships').some(s => s.inJump && (s.crew || []).some(c => c.charId === ch.id));
  const t = ch.jumpTN;
  return `<div class="jumptn"><span class="small" title="Jump sickness target number (house rule HR-1)"><span class="lbl-lg">Jump sickness</span><span class="lbl-sm">Jump TN</span></span> ${t ? `<input id="c-jtn" class="short" type="number" value="${esc(t.tn)}" data-cx-in="jtn" aria-label="Jump sickness target number" title="2D ${t.roll} − END DM ${sgn(t.endDM)} + PSI DM ${sgn(t.psiDM)}${t.at ? ', rolled ' + stampStr(t.at) : ''}"><span class="small">+</span><button class="ghost tiny" data-cx="rolltn" aria-label="Reroll jump sickness target number" title="Reroll">↻</button>` : '<button class="tiny" data-cx="rolltn" aria-label="Roll jump sickness target number">Roll</button>'}
    ${inJump ? '<span class="tag warn">in jump</span>' : ''}</div>`;
}

export function conditionsHTML(ch) {
  const t = now(); const list = ch.conditions || [];
  const row = c => {
    const exp = conditionExpired(c, t), pend = conditionPending(c, t);
    const loss = c.stat ? condLoss(c, t) : 0;
    return `<li class="${exp ? 'expired' : ''}"><span class="${exp ? 'strike' : ''}">${esc(c.name)}${c.dm ? ` <b>${sgn(c.dm)}</b> ${esc(c.applies)}` : ''}${c.stat ? ` <b>−${loss}</b> ${esc(c.stat)}${loss !== +c.statLoss ? ` <span class="muted">(of ${c.statLoss})</span>` : ''}` : ''}</span>
      <span class="small muted">${c.start ? stampStr(c.start) : ''}${c.until ? ' → ' + stampStr(c.until) : ''}${pend ? ' · not yet' : exp ? ' · expired' : ''}${c.serious ? ' · serious' : ''}${c.note ? ' · ' + esc(c.note) : ''}</span>
      ${c.stat === 'STY' ? `<label class="check small"><input type="checkbox" data-cx-chk="safe" data-id="${esc(c.id)}" ${c.safe ? 'checked' : ''}> safe (recovers 1/day)</label><button class="ghost small" data-cx="permsty" data-id="${esc(c.id)}">Make permanent</button>` : ''}
      ${/Shaken|Panic/.test(c.name) ? `<button class="ghost" data-cx="rally" data-id="${esc(c.id)}">Rally</button>` : ''}
      ${c.agent ? `<button class="ghost" data-cx="agentagain" data-id="${esc(c.id)}">Check again</button>` : ''}
      <button class="ghost" data-cx="clearcond" data-id="${esc(c.id)}">Clear</button></li>`;
  };
  return `<section class="card"><h3>Conditions <span class="hint">Lasting DMs and characteristic loss. Campaign time ${stampStr(t)}</span></h3>
    <ul class="conds-list">${list.map(row).join('') || '<li class="muted">None.</li>'}</ul>
    <details><summary>Add a condition</summary><div class="grid4">
      <label>Name<input id="cn-name" value="Injured"></label><label>DM<input id="cn-dm" type="number" value="-1"></label>
      <label>Applies to<select id="cn-app">${['all', 'physical', 'mental', 'ship'].map(a => `<option>${a}</option>`).join('')}</select></label>
      <label>Hours (blank = until cleared)<input id="cn-h" type="number" min="0"></label></div>
      <div class="grid4"><label>Characteristic loss<select id="cn-stat"><option value="">None</option>${[...CHARS, ...EXTRA_CHARS].map(k => `<option>${k}</option>`).join('')}</select></label><label>Points<input id="cn-loss" type="number" min="0" value="0"></label></div>
      <button data-cx="addcond">Add condition</button></details></section>`;
}

const KINDS = ['ally', 'contact', 'rival', 'enemy'];
// HR-15 point 2: Affinity and Enmity nudged ±1 by hand after a meeting (capped at 6)
const nudge = (i, k) => `<span class="row"><button class="icon" data-cx="nudge" data-i="${i}" data-k2="${k}" data-d="-1" aria-label="${k} −1" title="Less ${k}">−</button><button class="icon" data-cx="nudge" data-i="${i}" data-k2="${k}" data-d="1" aria-label="${k} +1" title="More ${k}">+</button></span>`;
export function contactsHTML(ch) {
  const list = Array.isArray(ch.contacts) ? ch.contacts : [];
  const textKey = Array.isArray(ch.contacts) ? 'contactsText' : 'contacts';
  const text = Array.isArray(ch.contacts) ? ch.contactsText : ch.contacts;
  const row = (c, i) => `<div class="contact">
    <div class="row wrap"><span class="name-row"><input id="ct${i}-name" data-k="contacts.${i}.name" value="${esc(c.name)}" placeholder="Name" aria-label="Contact name">${nameBtn('npc', `ct${i}-name`, { nickname: 0.15 })}</span>
      <select id="ct${i}-kind" data-k="contacts.${i}.kind" aria-label="Kind">${KINDS.map(k => `<option ${k === c.kind ? 'selected' : ''} value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select>
      <span class="tag ${c.affinity + c.enmity > 0 ? 'ok' : c.affinity + c.enmity < 0 ? 'red' : ''}">net ${sgn((+c.affinity || 0) + (+c.enmity || 0))}</span>
      ${c.from ? `<span class="small muted">from ${esc(c.from)}</span>` : ''}
      <span class="small muted">last met ${c.lastMet ? stampStr(c.lastMet) : 'before play'}</span><button data-cx="metagain" data-i="${i}" title="HR-15: after 6+ months apart, 2D 8+ rolls a special characteristic">Met again</button>
      <button class="ghost" data-cx="rollcontact" data-i="${i}">Roll details</button><button class="icon" data-cx="delcontact" data-i="${i}" aria-label="Remove contact">✕</button></div>
    <div class="grid4 small">
      <label>Affinity<input id="ct${i}-a" data-k="contacts.${i}.affinity" type="number" min="0" max="6" value="${esc(c.affinity)}">${nudge(i, 'affinity')}<span class="muted">${esc(C.AFFINITY_NAMES[+c.affinity || 0])}</span></label>
      <label>Enmity<input id="ct${i}-e" data-k="contacts.${i}.enmity" type="number" min="-6" max="0" value="${esc(c.enmity)}">${nudge(i, 'enmity')}<span class="muted">${esc(C.ENMITY_NAMES[-(+c.enmity || 0)])}</span></label>
      <label>Power<input id="ct${i}-p" data-k="contacts.${i}.power" type="number" min="0" max="6" value="${esc(c.power)}"><span class="muted">${esc(C.POWER_NAMES[+c.power || 0])}</span></label>
      <label>Influence<input id="ct${i}-f" data-k="contacts.${i}.influence" type="number" min="0" max="6" value="${esc(c.influence)}"><span class="muted">${esc(C.INFLUENCE_NAMES[+c.influence || 0])}</span></label></div>
    ${c.specials?.length ? `<ul class="small">${c.specials.map(v => `<li>${v}: ${esc(C.CONTACT_SPECIALS[v])}</li>`).join('')}</ul>` : ''}
    <input id="ct${i}-notes" data-k="contacts.${i}.notes" value="${esc(c.notes)}" placeholder="Notes" aria-label="Notes"></div>`;
  return `<section class="card"><h3>Allies, contacts, rivals and enemies <span class="hint">Companion p.24-29</span></h3>
    ${list.map(row).join('')}
    <div class="row wrap"><select id="ct-newkind" aria-label="Kind">${KINDS.map(k => `<option value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select><button data-cx="addcontact">Add</button><button class="ghost" data-cx="addcontactroll">Add and roll details</button></div>
    <label>Other notes<textarea id="c-contacts" data-k="${textKey}" rows="3">${esc(text)}</textarea></label></section>`;
}

export function xpHTML(ch) {
  const list = ch.xp || [];
  const row = (x, i) => {
    const due = C.studyDue(x); const per = C.XP_STUDY[x.study]?.weeks;
    return `<li>${esc(x.target)} <span class="muted small">${x.kind} ${x.have}/${x.need}${per ? ' · ' + esc(C.XP_STUDY[x.study].label) + ` · ${+x.weeks || 0}/${per} study weeks` : ''}</span>
      <b>${x.have}/${x.need}</b>
      <button class="ghost" data-cx="xpplus" data-i="${i}">+1</button>
      <select data-cx-sel="xpstudy" data-i="${i}" aria-label="Study"><option value="">No study</option>${Object.entries(C.XP_STUDY).map(([k, v]) => `<option value="${k}" ${x.study === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
      ${per ? `<button class="ghost" data-cx="xpweek" data-i="${i}" title="HR-14: a week spent studying (every week in jump counts; a port week only if spent studying)">+1 study week</button>` : ''}
      ${due ? `<button class="primary" data-cx="xpdue" data-i="${i}">${x.study === 'taught' ? 'Roll taught check' : 'Award study point'}</button>` : ''}
      ${x.have >= x.need ? `<button class="primary" data-cx="xpgain" data-i="${i}">Gain</button>` : ''}
      <button class="icon" data-cx="xpdel" data-i="${i}" aria-label="Remove">✕</button></li>`;
  };
  return `<section class="card"><h3>Training and experience <span class="hint">HR-14: Dedicated points from study only, counted in study weeks; Companion p.38-39 costs, each level bought in turn</span></h3>
    <ul class="xp-list">${list.map(row).join('') || '<li class="muted">Nothing being worked towards.</li>'}</ul>
    <div class="row wrap"><select id="xp-what" aria-label="Target">${SKILLS.filter(s => s.char).map(s => `<option value="skill:${esc(s.name)}">${esc(s.name)}</option>`).join('')}${['STR', 'DEX', 'END', 'INT', 'EDU'].map(k => `<option value="char:${k}">${k} +1</option>`).join('')}</select>
<button data-cx="xpadd">Work towards it</button></div>
    <p class="small muted">Jumps on the Ship view add their study weeks to every crew member who is studying.</p></section>`;
}

export function wantedHTML(ch) {
  const list = ch.wanted || [];
  return `<section class="card"><h3>Wanted <span class="hint">Companion p.134-138</span></h3>
    <ul>${list.map((w, i) => `<li><b>${esc(w.world || w.hex)}</b> ${esc(w.crime)} <span class="small muted">${esc(w.severity)} · crime DM ${sgn(w.dm)} · ${esc(w.response)}${w.bounty ? ' · bounty ' + cr(w.bounty) : ''}${w.agents ? ` · ${w.agents} agents until ${stampStr(w.until)}` : ''}${w.reach?.length ? ` · also wanted at ${w.reach.length} treaty world${w.reach.length > 1 ? 's' : ''}: ${esc(w.reach.join(', '))}` : ''}</span> <button class="icon" data-cx="delwanted" data-i="${i}" aria-label="Remove">✕</button></li>`).join('') || '<li class="muted">Not wanted anywhere.</li>'}</ul>
    <div class="row wrap"><button data-cx="charge">Charges on leaving a world…</button>${P.tradeOpts().detention ? '<button data-cx="arrest">Arrest and detention… <small>Starports p.47</small></button>' : ''}</div></section>`;
}

export function survivalHTML(ch) {
  const s = ch.survival || {}; const t = now();
  const end = +ch.chars?.END || 7;
  const food = s.foodSince ? hoursBetween(s.foodSince, t) / 24 : null;
  const water = s.waterSince ? hoursBetween(s.waterSince, t) : null;
  let foodLine = '';
  if (food != null) foodLine = food < end ? `day ${Math.floor(food) + 1}: no harm yet (to day ${end})` : food < 3 * end ? `day ${Math.floor(food) + 1}: no natural healing, DM−2 physical` : `day ${Math.floor(food) + 1}: −1 a day to the higher of STR and END`;
  const due = water != null && water >= 36 ? Math.floor((water - 36) / 3) + 1 - (+s.checksMade || 0) : 0;
  return `<section class="card"><h3>Food and water <span class="hint">Companion p.75-76</span></h3>
    <div class="row wrap">${s.foodSince ? `<span>Short of food since ${stampStr(s.foodSince)}: ${esc(foodLine)}</span><button class="ghost" data-cx="ate">Ate well</button>` : '<button class="ghost" data-cx="nofood">Short of food from now</button>'}
    ${s.waterSince ? `<span>Short of water since ${stampStr(s.waterSince)}: ${Math.floor(water)} h${water < 36 ? ' (harm starts at 36 h)' : ''}</span><button class="ghost" data-cx="drank">Has water again</button>` : '<button class="ghost" data-cx="nowater">Short of water from now</button>'}</div>
    ${s.waterSince ? `<div class="row wrap"><label class="check"><input type="checkbox" data-cx-chk="hot" ${s.hot ? 'checked' : ''}> Hot or dusty</label><label class="check"><input type="checkbox" data-cx-chk="someWater" ${s.someWater ? 'checked' : ''}> Some water</label>${due > 0 ? `<button class="primary" data-cx="thirst">END check due (${due})</button>` : ''}</div>` : ''}</section>`;
}

// ---------- actions ----------
export async function action(b, ch, save, rerender) {
  const a = b.dataset.cx; const i = +b.dataset.i;
  const done = () => { save(ch, 0); rerender(); };
  if (a === 'addchar') { ch.chars[b.dataset.k2] = b.dataset.k2 === 'WLT' ? (+ch.chars.SOC || 7) : sum(nd(2)); logRoll({ label: `${ch.name}: ${b.dataset.k2} set to ${ch.chars[b.dataset.k2]}${b.dataset.k2 === 'WLT' ? ' (= SOC; adjust for muster-out)' : ' (2D)'}`, total: ch.chars[b.dataset.k2] }); return done(); }
  if (a === 'rolltn') {
    const d = nd(2); const r = C.jumpTN(sum(d), ch.chars?.END ?? 7, ch.chars?.PSI ?? null, charDM);
    ch.jumpTN = { ...r, at: now() };
    logRoll({ label: `${ch.name}: jump sickness number 2D ${r.roll} − END DM ${sgn(r.endDM)} + PSI DM ${sgn(r.psiDM)} = TN ${r.tn}`, total: r.tn, dice: d });
    return done();
  }
  if (a === 'addcond') {
    const h = $('#cn-h').value; const stat = $('#cn-stat').value;
    addCondition(ch, { name: $('#cn-name').value || 'Condition', dm: +$('#cn-dm').value || 0, applies: $('#cn-app').value, until: h ? addHours(now(), +h) : null, stat: stat || null, statLoss: stat ? +$('#cn-loss').value || 0 : 0 });
    return done();
  }
  if (a === 'clearcond') { clearCondition(ch, b.dataset.id); return done(); }
  if (a === 'permsty') { const c = ch.conditions.find(x => x.id === b.dataset.id); if (c) { ch.chars.STY = Math.max(0, (+ch.chars.STY || 0) - condLoss(c)); logRoll({ label: `${ch.name}: Sanity loss made permanent; STY now ${ch.chars.STY}`, total: ch.chars.STY }); clearCondition(ch, c.id); } return done(); }
  if (a === 'newadv') { ch.lckSpent = 0; toast('Luck restored for the new adventure'); return done(); }
  if (a === 'disaster') return disasterDialog(ch, done);
  if (a === 'wealth') return wealthDialog(ch, done);
  if (a === 'morale') return moraleDialog(ch, done);
  if (a === 'rally') return moraleDialog(ch, done, b.dataset.id);
  if (a === 'sanity') return sanityDialog(ch, done);
  if (a === 'addcontact' || a === 'addcontactroll') {
    if (!Array.isArray(ch.contacts)) { ch.contactsText = ch.contacts || ''; ch.contacts = []; }
    const kind = $('#ct-newkind').value;
    if (a === 'addcontactroll') { const g = C.generateContact(kind, ''); for (const x of [g.contact, ...g.spawned]) x.lastMet = now(); ch.contacts.push(g.contact, ...g.spawned); logRoll({ label: `${ch.name}: new ${kind}: Affinity ${g.contact.affinity}, Enmity ${g.contact.enmity}, Power ${g.contact.power}, Influence ${g.contact.influence}${g.log.length ? '; ' + g.log.join('; ') : ''}`, total: g.contact.affinity + g.contact.enmity }); }
    else ch.contacts.push({ id: Math.random().toString(36).slice(2, 9), name: '', kind, affinity: 0, enmity: 0, power: 0, influence: 0, specials: [], notes: '', lastMet: now() });
    return done();
  }
  if (a === 'rollcontact') { const c = ch.contacts[i]; const g = C.generateContact(c.kind, c.name); Object.assign(c, { ...g.contact, id: c.id, name: c.name, notes: c.notes }); ch.contacts.push(...g.spawned); logRoll({ label: `${ch.name}: ${c.name || c.kind}: Affinity ${c.affinity}, Enmity ${c.enmity}, Power ${c.power}, Influence ${c.influence}${g.log.length ? '; ' + g.log.join('; ') : ''}`, total: c.affinity + c.enmity }); return done(); }
  if (a === 'delcontact') { ch.contacts.splice(i, 1); return done(); }
  if (a === 'nudge') { C.nudgeRelation(ch.contacts[i], b.dataset.k2, +b.dataset.d); return done(); }
  if (a === 'metagain') {
    const c = ch.contacts[i]; const t = now(); const since = c.lastMet ? hoursBetween(c.lastMet, t) : null;
    const g = C.metAgain(c, since); c.lastMet = t; for (const x of g.spawned) x.lastMet = t; ch.contacts.push(...g.spawned);
    const who = `${ch.name}: met ${c.name || 'a ' + c.kind} again`;
    if (!g.due) { logRoll({ label: `${who} (${Math.floor(since / 24)} days since last met: under 6 months, no change roll; HR-15)`, total: 0 }); toast('Under 6 months: no change roll'); }
    else { logRoll({ label: `${who} after ${since == null ? 'a time before play' : Math.floor(since / 24) + ' days'}: 2D ${g.roll} ${g.changed ? '8+, something has changed: ' + g.log.join('; ') : 'under 8, no change'} (HR-15)`, total: g.roll }); toast(g.changed ? 'Something has changed' : 'No change'); }
    return done();
  }
  if (a === 'xpadd') {
    const [type, what] = $('#xp-what').value.split(':');
    let need, target;
    if (type === 'skill') { const cur = Math.max(-1, ...(ch.skills || []).filter(s => s.name === what).map(s => +s.level || 0)); const lvl = cur + 1; need = C.xpSkillCost(lvl); target = `${what} ${lvl}`; }
    else { const nv = (+ch.chars[what] || 0) + 1; need = C.xpCharCost(what, nv); target = `${what} ${nv}`; }
    (ch.xp = ch.xp || []).push({ id: Math.random().toString(36).slice(2, 9), target, type, what, kind: 'dedicated', have: 0, need, study: '', weeks: 0 });
    return done();
  }
  if (a === 'xpplus') { ch.xp[i].have++; logRoll({ label: `${ch.name}: +1 XP towards ${ch.xp[i].target}`, total: ch.xp[i].have }); return done(); }
  if (a === 'xpdel') { ch.xp.splice(i, 1); return done(); }
  if (a === 'xpweek') { const due = C.addStudyWeeks(ch.xp[i], 1); if (due) toast(`${ch.xp[i].target}: study period complete`); return done(); }
  if (a === 'xpgain') {
    const x = ch.xp[i];
    if (x.type === 'skill') { const lvl = +x.target.split(' ').pop(); const ex = (ch.skills = ch.skills || []).find(s => s.name === x.what && !s.spec); if (ex) ex.level = lvl; else ch.skills.push({ name: x.what, spec: '', level: lvl }); }
    else ch.chars[x.what] = +x.target.split(' ').pop();
    logRoll({ label: `${ch.name}: gained ${x.target} through training`, total: x.need });
    ch.xp.splice(i, 1); return done();
  }
  if (a === 'xpdue') {
    const x = ch.xp[i]; if (!C.studyDue(x)) return done();
    if (x.study === 'taught') {
      const lvl = x.type === 'skill' ? +x.target.split(' ').pop() : 0;
      const r = quickCheck(`${ch.name}: taught ${x.target} (INT, Average 8+, DM −${lvl})`, charDM(curOf(ch, 'INT')) - lvl, 8);
      if (r.success) x.have++;
      toast(`${r.outcome}: ${r.success ? '+1 dedicated point' : 'no point this time'}`);
    } else { x.have++; logRoll({ label: `${ch.name}: study point towards ${x.target}`, total: x.have }); }
    C.spendStudyPeriod(x); return done();
  }
  if (a === 'delwanted') { ch.wanted.splice(i, 1); return done(); }
  if (a === 'charge') return chargeDialog(ch, done);
  if (a === 'arrest') return P.arrestDialog(ch, done, curOf);
  if (a === 'nofood') { ch.survival = { ...(ch.survival || {}), foodSince: now() }; return done(); }
  if (a === 'ate') { ch.survival.foodSince = null; return done(); }
  if (a === 'nowater') { ch.survival = { ...(ch.survival || {}), waterSince: now(), checksMade: 0 }; return done(); }
  if (a === 'drank') { ch.survival.waterSince = null; ch.survival.checksMade = 0; return done(); }
  if (a === 'thirst') {
    const s = ch.survival; const n = +s.checksMade || 0; const diff = s.hot ? 10 : s.someWater ? 6 : 8;
    const r = quickCheck(`${ch.name}: thirst END check #${n + 1} (${diff}+, DM −${n})`, charDM(curOf(ch, 'END')) - n, diff);
    s.checksMade = n + 1;
    if (!r.success) addCondition(ch, { name: 'Thirst', source: 'thirst', stat: 'END', statLoss: 1, applies: 'all' });
    toast(r.success ? 'Holds out' : 'Fails: −1 END'); return done();
  }
}
export function input(el, ch, save) {
  if (el.dataset.cxIn === 'jtn') { ch.jumpTN = { ...(ch.jumpTN || {}), tn: +el.value, set: true }; save(ch, 700); return true; }
  if (el.dataset.cxChk) {
    const k = el.dataset.cxChk;
    if (k === 'safe') { const c = ch.conditions.find(x => x.id === el.dataset.id); if (c) { if (el.checked) { c.statLoss = condLoss(c); c.safe = true; c.safeFrom = now(); } else { c.statLoss = condLoss(c); c.safe = false; } } }
    else ch.survival = { ...(ch.survival || {}), [k]: el.checked };
    save(ch, 0); return true;
  }
  if (el.dataset.cxSel === 'xpstudy') { const x = ch.xp[+el.dataset.i]; if (x.study !== el.value) x.weeks = 0; x.study = el.value; delete x.nextAt; save(ch, 0); return true; }
  return false;
}

// ---------- dialogs ----------
function disasterDialog(ch, done) {
  const left = Math.max(0, (+ch.chars.LCK || 0) - (+ch.lckSpent || 0));
  const m = modal(`${ch.name}: survive a disaster`, `<p>Very Difficult 12+, no characteristic DM. Each Luck point burned adds +1 and comes off the score permanently (Companion p.5).</p>
    <label class="inline">Points to burn <input id="dz-n" type="number" min="0" max="${ch.chars.LCK}" value="${Math.min(left, 2)}"></label><button class="primary" id="dz-go">Roll</button><div id="dz-out"></div>`);
  $('#dz-go', m.el).onclick = () => { const n = Math.max(0, Math.min(+ch.chars.LCK || 0, +$('#dz-n', m.el).value || 0)); const r = quickCheck(`${ch.name}: survive a disaster, burning ${n} Luck`, n, 12); ch.chars.LCK = Math.max(0, (+ch.chars.LCK || 0) - n); $('#dz-out', m.el).innerHTML = resultHTML(r, `LCK is now ${ch.chars.LCK}`); done(); };
}
function wealthDialog(ch, done) {
  const m = modal(`${ch.name}: a bigger purchase`, `<p>WLT check, Average 8+ (interpretation 14), DM −1 per Cr5,000 spent. WLT covers personal spending only.</p>
    <label class="inline">Cost (Cr) <input id="wl-c" type="number" min="0" value="5000"></label><button class="primary" id="wl-go">Roll</button><div id="wl-out"></div>`);
  const go = () => {
    const cost = +$('#wl-c', m.el).value || 0; const dm = charDM(curOf(ch, 'WLT')) - Math.floor(cost / 5000);
    const r = quickCheck(`${ch.name}: WLT purchase ${cr(cost)} (DM ${sgn(dm)})`, dm, 8);
    $('#wl-out', m.el).innerHTML = resultHTML(r) + (r.success ? '' : '<div class="row"><button class="ghost" id="wl-drop">Drop the purchase</button><button class="danger" id="wl-lose">Lose 1 WLT permanently and try again</button></div>');
    $('#wl-drop', m.el)?.addEventListener('click', () => m.close());
    $('#wl-lose', m.el)?.addEventListener('click', () => { ch.chars.WLT = Math.max(0, (+ch.chars.WLT || 0) - 1); logRoll({ label: `${ch.name}: loses 1 WLT (now ${ch.chars.WLT})`, total: ch.chars.WLT }); done(); go(); });
  };
  $('#wl-go', m.el).onclick = go;
}
function moraleDialog(ch, done, rallyId) {
  const resolute = (ch.conditions || []).some(c => c.name === 'Resolute' && !c.cleared);
  const m = modal(`${ch.name}: ${rallyId ? 'rally' : 'morale check'}`, `<div class="grid2"><label>Circumstance<select id="mo-c">${C.MORALE_CHECKS.map((x, i) => `<option value="${x.diff}" ${i === 1 ? 'selected' : ''}>${esc(x.text)} (${x.diff}+)</option>`).join('')}</select></label></div>
    <fieldset class="conds"><legend>Modifiers</legend>${C.MORALE_MODS.map((x, i) => `<label class="check"><input type="checkbox" data-shift="${x.shift}"> ${esc(x.text)} (${x.shift > 0 ? x.shift + ' harder' : -x.shift + ' easier'})</label>`).join('')}</fieldset>
    ${resolute ? '<p class="small">Resolute: Boon on this check.</p>' : ''}<button class="primary" id="mo-go">Roll MRL check</button><div id="mo-out"></div>`);
  $('#mo-go', m.el).onclick = () => {
    const shift = [...m.el.querySelectorAll('[data-shift]:checked')].reduce((s, x) => s + +x.dataset.shift, 0);
    const diff = Math.max(2, Math.min(16, +$('#mo-c', m.el).value + 2 * shift));
    const r = taskRoll(charDM(curOf(ch, 'MRL')), diff, resolute ? 1 : 0);
    logRoll({ label: `${ch.name}: ${rallyId ? 'rally' : 'morale'} check`, total: r.total, target: diff, effect: r.effect, outcome: r.outcome, dice: r.dice });
    let note = '';
    if (rallyId) { if (r.success) { clearCondition(ch, rallyId); note = 'Rallied.'; } else note = 'Still shaken.'; }
    else if (r.effect <= -6) { addCondition(ch, { name: 'Panic / rout', source: 'morale', applies: 'all' }); note = 'Panics or routs.'; }
    else if (!r.success) { addCondition(ch, { name: 'Shaken', source: 'morale', applies: 'all', note: 'seeks cover or retreats until rallied' }); note = 'Shaken: seeks cover or retreats until rallied.'; }
    else if (r.effect >= 6) { addCondition(ch, { name: 'Resolute', source: 'morale', applies: 'all', note: 'Boon on later morale checks until one fails' }); note = 'Resolute.'; }
    if (!r.success && resolute) { const c = ch.conditions.find(x => x.name === 'Resolute'); if (c) clearCondition(ch, c.id); }
    $('#mo-out', m.el).innerHTML = resultHTML(r, note); done();
  };
}
function sanityDialog(ch, done) {
  const m = modal(`${ch.name}: Sanity check`, `<label>Difficulty<select id="sy-d">${[6, 8, 10, 12, 14].map(d => `<option value="${d}" ${d === 8 ? 'selected' : ''}>${d}+</option>`).join('')}</select></label><button class="primary" id="sy-go">Roll STY check</button><div id="sy-out"></div>`);
  $('#sy-go', m.el).onclick = () => {
    const r = quickCheck(`${ch.name}: STY check`, charDM(curOf(ch, 'STY')), +$('#sy-d', m.el).value);
    $('#sy-out', m.el).innerHTML = resultHTML(r) + (r.success ? '' : '<div class="row"><button data-l="D3">Lose D3 STY</button><button data-l="1D">Lose 1D STY</button></div>');
    m.el.querySelectorAll('[data-l]').forEach(x => x.onclick = () => { const l = rollExpr(x.dataset.l).total; addCondition(ch, { name: 'Sanity loss', source: 'sanity', stat: 'STY', statLoss: l, applies: 'all' }); toast(`−${l} STY`); done(); m.close(); });
  };
}
function chargeDialog(ch, done) {
  const systems = store.all('systems').sort((a, b) => a.id.localeCompare(b.id));
  const ship = store.all('ships').find(s => (s.crew || []).some(c => c.charId === ch.id));
  const here = ship?.location?.hex || systems[0]?.id;
  const m = modal(`${ch.name}: leaving a world with charges outstanding`, `<div class="grid2">
    <label>World<select id="wd-w">${systems.map(s => `<option value="${esc(s.id)}" ${s.id === here ? 'selected' : ''}>${esc(s.id)} ${esc(s.name)} (Law ${esc(parseUWP(s.uwp)?.law ?? '?')})</option>`).join('')}</select></label>
    <label>Crime<input id="wd-c" placeholder="e.g. armed robbery"></label>
    <label>Severity<select id="wd-s">${C.CRIMES.map((c, i) => `<option value="${i}" ${i === 4 ? 'selected' : ''}>${esc(c.name)}: ${esc(c.eg)} (Law ${c.dm >= 0 ? '+' : ''}${c.dm})</option>`).join('')}</select></label>
    <label>Circumstances<select id="wd-sh">${[-2, -1, 0, 1, 2].map(n => `<option value="${n}" ${n === 0 ? 'selected' : ''}>${n ? (n > 0 ? 'Aggravating +' + n : 'Mitigating ' + n) : 'None'}</option>`).join('')}</select></label></div>
    <p class="small muted">Government response: 2D + crime DM (Companion p.135). A weapon used adds its category as a DM on Sentencing (Core p.225).</p>
    <button class="primary" id="wd-go">Roll the response</button><div id="wd-out"></div>`);
  $('#wd-go', m.el).onclick = () => {
    const sys = store.get('systems', $('#wd-w', m.el).value); const law = parseUWP(sys?.uwp)?.law || 0;
    const idx = Math.max(0, Math.min(C.CRIMES.length - 1, +$('#wd-s', m.el).value + +$('#wd-sh', m.el).value));
    const dm = C.crimeDM(law, idx); const d = nd(2); const tot = sum(d) + dm; const row = C.govResponseRow(tot);
    const w = { hex: sys.id, world: sys.name, crime: $('#wd-c', m.el).value || 'offence', severity: C.CRIMES[idx].name, dm, response: row.text, start: now(), reach: [], note: '' };
    if (row.bounty) { const b2 = sum(nd(2)); w.bounty = C.bountyCr(b2, dm, row.bounty); }
    if (row.agents) { w.agents = rollExpr(row.agents).total; w.until = addHours(now(), 365 * 24); }
    if (row.extradition) w.reach = extradition(sys, sum(nd(2)));
    (ch.wanted = ch.wanted || []).push(w);
    logRoll({ label: `${ch.name}: government response on ${sys.name}: 2D ${sum(d)} ${sgn(dm)} = ${tot}: ${row.text}${w.bounty ? ', bounty ' + cr(w.bounty) + ' (interpretation 9)' : ''}`, total: tot, dice: d });
    $('#wd-out', m.el).innerHTML = `<p><b>${tot}</b>: ${esc(row.text)}${w.bounty ? ` · bounty ${cr(w.bounty)}` : ''}${w.agents ? ` · ${w.agents} agents for a year` : ''}${row.extradition ? ` · treaty worlds reached: ${esc(w.reach.join(', ') || 'none')}` : ''}</p>`;
    done();
  };
}
// Extradition request to worlds within `pc` parsecs; a world is reached only where a treaty exists (rolled once per pair, stored)
export function extradition(sys, pc) {
  const hexDistLocal = (a, b) => { const cube = h => { const c = +h.slice(0, 2), r = +h.slice(2, 4); const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; }; const [x1, y1, z1] = cube(a), [x2, y2, z2] = cube(b); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); };
  const t = { id: 'treaties', ...(store.get('meta', 'treaties') || {}) };
  const out = [];
  const l1 = parseUWP(sys.uwp)?.law || 0;
  for (const o of store.all('systems')) {
    if (o.id === sys.id) continue; const d = hexDistLocal(o.id, sys.id); if (d > pc) continue;
    const k = C.treatyKey(sys.id, o.id);
    if (t[k] == null) { const same = !!sys.allegiance && sys.allegiance === o.allegiance; const dm = C.treatyDM(l1, parseUWP(o.uwp)?.law || 0, d, same); const r = sum(nd(2)); t[k] = r + dm >= 8; logRoll({ label: `Extradition treaty ${sys.name}–${o.name}: 2D ${r} + ${dm.toFixed(1)} ${t[k] ? '≥' : '<'} 8${same ? ' (same allegiance, interpretation 10)' : ''}`, total: r }); }
    if (t[k]) out.push(o.id);
  }
  store.put('meta', t, 0);
  return out;
}
// Hexes where any crew member is wanted (badge on the map)
export function wantedHexes() {
  const m = new Map();
  for (const c of store.all('chars')) for (const w of c.wanted || []) for (const h of new Set([w.hex, ...(w.reach || []), ...P.reportedHexes(w)])) { if (!m.has(h)) m.set(h, []); m.get(h).push({ who: c.name, w }); }
  return m;
}

// Random victim (Companion p.4): opposed LCK checks, lowest Effect named
export function randomVictimDialog() {
  const chars = store.all('chars').filter(c => c.chars?.LCK != null);
  if (!chars.length) { toast('No one has a LCK score'); return; }
  const m = modal('Random victim', `<p>Each selected Traveller rolls LCK, Average 8+. The lowest Effect is the victim.</p>${chars.map(c => `<label class="check"><input type="checkbox" data-v="${esc(c.id)}" checked> ${esc(c.name)} (LCK ${c.chars.LCK})</label>`).join('')}<button class="primary" id="rv-go">Roll</button><div id="rv-out"></div>`);
  $('#rv-go', m.el).onclick = () => {
    const res = chars.filter(c => m.el.querySelector(`[data-v="${c.id}"]`).checked).map(c => ({ c, r: quickCheck(`${c.name}: LCK (random victim)`, charDM(curOf(c, 'LCK')), 8) }));
    const low = res.reduce((a, x) => (!a || x.r.effect < a.r.effect ? x : a), null);
    $('#rv-out', m.el).innerHTML = `<ul>${res.map(x => `<li>${esc(x.c.name)}: ${x.r.total} (Effect ${sgn(x.r.effect)})</li>`).join('')}</ul>${low ? `<p>Victim: <b>${esc(low.c.name)}</b></p>` : ''}`;
  };
}

// HR-14: count study weeks for everyone studying (the Ship view calls this when a jump ends). Returns log lines.
export function tickStudyWeeks(chars, n, why = 'week in jump') {
  const lines = [];
  for (const ch of chars) {
    const xs = (ch.xp || []).filter(x => x.study && C.XP_STUDY[x.study]); if (!xs.length) continue;
    for (const x of xs) { const due = C.addStudyWeeks(x, n); lines.push(`${ch.name}: +${n} study week${n === 1 ? '' : 's'} on ${x.target} (${x.weeks}/${C.XP_STUDY[x.study].weeks})${due ? ', period complete' : ''}`); }
    store.put('chars', ch, 0);
  }
  if (lines.length) logRoll({ label: `Study (${why}, HR-14): ${lines.join('; ')}`, total: n });
  return lines;
}
