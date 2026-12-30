// Space combat tracker on the Ship view (rules in combat.js). Documented in app/docs/19-space-combat.md.
import * as store from './store.js';
import * as K from './combat.js';
import * as D from './damage.js';
import * as DU from './damage-ui.js';
import { $, esc, sgn, cr, modal, toast, logRoll, confirmBox, saveFile } from './ui.js';
import { now, advance, opts } from './campaign.js';
import { stampStr } from './travel.js';
import { SHIP_WEAPONS } from './rules.js';
import * as LG from './log.js';
import * as SB from './sheet-ui.js';

let open = null;          // the combat shown
// Option B (spec 27): drawers for a ship, setup, ranges, salvoes, boarding, timers, the log and the combat's name.
// They use data-cb="drw" / "drwclose", because the Ship page has drawers of its own.
const ui = { drawer: null };
const own = h => h.replace(/data-drawer-close(="")?/g, 'data-cb="drwclose"');
const blkify = h => h.replace(/<section class="card">\s*<h3>/g, '<section class="b-blk b-cbsec"><h3 class="b-lbl">').replace(/<span class="hint">/g, '<span class="b-hintx">');
const SIDEC = cs => (cs.shipId ? 'pc' : 'foe');
const STEPS = [['setup', 'Setup'], ['manoeuvre', 'Manoeuvre'], ['attack', 'Attack'], ['actions', 'Actions']];

// ---------- saving ----------
const get = () => (open && store.get('combats', open)) || null;
function save(c, ...ships) {
  for (const cs of ships.flat()) if (cs?.shipId) { const b = K.body(cs); if (b) store.put('ships', b, 0); }
  store.put('combats', c, 0);
}
const saveAll = c => save(c, c.ships);
const log = (c, lines, roll = true) => { K.addLog(c, lines); if (roll) for (const l of [].concat(lines)) logRoll({ label: `${c.name}: ${l}`, total: 0 }); };
export const activeCombat = () => store.all('combats').filter(c => c.step !== 'ended').sort((a, b) => (b.updated || 0) - (a.updated || 0))[0] || null;
export const hasActive = () => !!activeCombat();
export function startWith(shipId) {
  const c = K.newCombat(`Combat ${stampStr(now())}`); const s = store.get('ships', shipId);
  if (s) { K.addSaved(c, s, 'A'); store.put('ships', s, 0); c.name = `${s.name}: combat ${stampStr(now())}`; }
  const x = store.put('combats', c, 0); open = x.id; return x;
}

// ---------- small pieces ----------
const dmRows = (parts, pre) => parts.map(([l, v], i) => `<label class="check"><input type="checkbox" id="${pre}-${i}" data-dmv="${+v || 0}" checked> ${esc(l)} <b>${sgn(+v || 0)}</b></label>`).join('');
const dmSum = (el, pre) => [...el.querySelectorAll(`[id^="${pre}-"][data-dmv]`)].filter(x => x.checked).reduce((t, x) => t + +x.dataset.dmv, 0) + (+$(`#${pre}-other`, el)?.value || 0);
const otherDM = pre => `<label class="inline">Other DM <input id="${pre}-other" class="short" type="number" value="0"></label>`;
const rollLine = (r, label) => `<div class="result ${r.success ? 'ok' : 'bad'}"><div class="dice"><span class="die">${r.nat}</span></div><div><div class="big-num">${r.total}</div><div>${esc(r.outcome)} · Effect ${sgn(r.effect)}</div><div class="small muted">${esc(label)}: 2D ${r.nat} ${sgn(r.mod)} vs ${r.target}+</div></div></div>`;
const list = lines => `<ul class="small">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
const hullBar = b => { const p = b.hull?.max ? Math.max(0, Math.min(100, (+b.hull.cur || 0) / b.hull.max * 100)) : 0; return `<div class="bar small-bar"><span style="width:${p}%" class="${p < 34 ? 'low' : ''}"></span></div>`; };
const crewChoices = (cs, sel) => cs.shipId ? `<option value="">Station holder</option>${store.all('chars').map(ch => `<option value="${esc(ch.id)}" ${ch.id === sel ? 'selected' : ''}>${esc(ch.name)}</option>`).join('')}` : '<option value="">NPC crew</option>';

// A generic check dialog: the DMs listed with tick boxes, an editable target, and what a result does
function checkDialog({ title, intro = '', parts, target = 8, label, onResult, extraHTML = '', who = null }) {
  const m = modal(title, `${intro ? `<p class="small">${intro}</p>` : ''}${who ? `<label class="inline">Who <select id="ck-who">${crewChoices(who.cs, '')}</select></label>` : ''}
    <div id="ck-dms">${dmRows(parts, 'ck')}</div>${otherDM('ck')}
    <label class="inline">Target <input id="ck-t" class="short" type="number" value="${target}">+</label>${extraHTML}
    <div class="row end"><button class="primary" id="ck-go">Roll</button></div><div id="ck-out"></div>`);
  if (who) $('#ck-who', m.el).onchange = e => { $('#ck-dms', m.el).innerHTML = dmRows(who.parts(e.target.value || null), 'ck'); };
  $('#ck-go', m.el).onclick = () => {
    const r = D.check(dmSum(m.el, 'ck'), +$('#ck-t', m.el).value || 8);
    logRoll({ label: label || title, total: r.total, target: r.target, effect: r.effect, outcome: r.outcome, dice: [r.nat] });
    const lines = onResult(r, m) || [];
    $('#ck-out', m.el).innerHTML = rollLine(r, label || title) + list(lines);
    $('#ck-go', m.el).disabled = true;
  };
  return m;
}

// ---------- rendering ----------
export function html(shipId) {
  const c = get() || (open === null ? activeCombat() : null);
  if (c && !open) open = c.id;
  if (!c) return listHTML(shipId);
  try { return combatHTML(c); } catch (e) { console.error(e); return `<div class="card warn"><h3>Combat tracker problem</h3><p>${esc(e.message)}</p><button data-cb="close">Back to the list</button></div>`; }
}
function listHTML(shipId) {
  const all = store.all('combats').sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const s = shipId && store.get('ships', shipId);
  return `<div class="b-sheet">${SB.blk('Space combat', `<p class="b-sub" style="margin:0">Round by round: detection, initiative, ranges, Thrust, attacks, salvoes, actions (Core p.164–175 with High Guard).</p>
    ${s ? `<button class="primary" data-cb="start">Start a combat with ${esc(s.name)}</button>` : '<p class="b-sub" style="margin:0">Add a ship first.</p>'}`)}
    <section class="b-blk" style="gap:0"><div class="b-bh b-cuph"><h3 class="b-lbl">Combats</h3><span class="b-sub">${all.length}</span></div>
    ${all.map(c => `<div class="b-cbitem"><button class="b-lr" data-cb="open" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b> <span class="b-sub">${c.step === 'ended' ? 'ended' : 'in progress'} · round ${c.round || '–'}</span></span><span class="b-sub">Open ›</span></button>
      <button class="b-pen word" data-cb="export" data-id="${esc(c.id)}">Export log</button><button class="b-pen" data-cb="delcombat" data-id="${esc(c.id)}" aria-label="Delete ${esc(c.name)}">✕</button></div>`).join('') || '<p class="b-sub" style="margin:8px 0 0">No combats yet.</p>'}</section></div>`;
}
function combatHTML(c) {
  const stepIdx = STEPS.findIndex(([k]) => k === c.step);
  const next = { setup: 'Start round 1 ›', manoeuvre: 'Resolve movement → Attack ›', attack: 'Attack done → Actions ›', actions: 'End round ›' }[c.step];
  const stepName = c.step === 'ended' ? 'Combat ended' : `${STEPS[stepIdx]?.[1] || ''} step`;
  const seg = `<div class="b-seg b-cbsteps" aria-label="Steps">${STEPS.filter(([k]) => k !== 'setup' || c.step === 'setup').map(([k, n]) => `<span class="${k === c.step ? 'on' : STEPS.findIndex(x => x[0] === k) < stepIdx ? 'done' : ''}">${n}</span>`).join('')}</div>`;
  const btns = c.step !== 'ended' ? `<button data-cb="close">All combats</button><button data-cb="end">End combat…</button><button class="primary" data-cb="next">${next}</button>` : '<button data-cb="close">All combats</button><button class="primary" data-cb="start">Start a new combat</button>';
  const head = `<section class="b-blk b-turn b-cbhead"><div class="b-bh"><div class="b-cbhl"><div><span class="b-lbl">${esc(c.name)}${c.step !== 'setup' && c.step !== 'ended' ? ` · round ${c.round || 0} · ${esc(K.elapsed(c))}` : ''} <button class="b-pen" data-cb="drw" data-k="name" aria-label="Combat name and clock">${SB.PEN}</button></span><h2 class="b-title">${stepName}</h2></div>${c.step !== 'ended' ? seg : ''}</div>
    <div class="b-acts b-dk">${btns}</div></div><div class="b-ph b-grid" style="--n:${c.step === 'ended' ? 2 : 3}">${btns}</div>
    <div class="b-dk">${shipsTable(c)}</div></section>`;
  const step = c.step === 'setup' ? blkify(setupHTML(c)) : c.step === 'manoeuvre' ? blkify(manoeuvreHTML(c)) : c.step === 'attack' ? blkify(attackHTML(c)) : c.step === 'actions' ? blkify(actionsHTML(c)) : '';
  const fl = K.inFlight(c), bd = c.boarding.filter(x => x.state !== 'done'), tm = c.timers.filter(t => !t.done);
  const rk = rangeSummary(c);
  const rangesBlk = `<section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Ranges and detection</h3><button class="b-pen word" data-cb="drw" data-k="ranges">Change</button></div>${rk || '<p class="b-sub" style="margin:0">Add ships on at least two sides.</p>'}</section>`;
  const sideBlks = `${rangesBlk}
    <section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Salvoes in flight</h3><span class="b-sub">${fl.length}</span></div>${fl.length ? fl.map(x => salvoRow(c, x, false)).join('') : '<p class="b-sub" style="margin:0">None.</p>'}</section>
    <section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Boarding · Timers</h3><button class="b-pen word" data-cb="drw" data-k="timers">Add timer</button></div>${blkInner(boardingHTML(c))}${tm.map(t => `<div class="b-lr" style="padding:0;min-height:34px"><span>${esc(t.label)}: round ${t.at} <span class="b-sub">(${Math.max(0, t.at - c.round)} to go)</span></span><button class="b-pen" data-cb="rmtimer" data-id="${t.id}" aria-label="Remove timer">✕</button></div>`).join('')}${!bd.length && !tm.length ? '<p class="b-sub" style="margin:0">No boarding actions · no timers.</p>' : ''}</section>`;
  const logBlk = `<section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Combat log</h3><button class="b-pen word" data-cb="export" data-id="${esc(c.id)}">Export</button></div>${logList(c, 30)}</section>`;
  const phone = `<div class="b-ph b-sheet">
    <section class="b-blk" style="padding:0;gap:0"><div class="b-lr" style="min-height:32px;padding:0 10px"><span class="b-lbl">Ships · tap for initiative, status, damage</span>${c.step === 'setup' ? '<button class="b-pen word" data-cb="drw" data-k="setup">+ Add</button>' : ''}</div>${shipRows(c)}</section>
    <button class="b-blk b-cbrange" data-cb="drw" data-k="ranges"><span><span class="b-lbl">Range and detection</span><span style="display:block;font-size:14px">${rk ? rangeLine(c) : 'Add ships on at least two sides.'}</span></span><span class="b-sub">›</span></button>
    ${step}
    <div class="b-list">${SB.row('Salvoes in flight', fl.length ? String(fl.length) : 'none', 'data-cb="drw" data-k="salvoes"')}${SB.row('Boarding · Timers', bd.length + tm.length ? String(bd.length + tm.length) : '', 'data-cb="drw" data-k="timers"')}${SB.row('Combat log', `${c.log.length} line${c.log.length === 1 ? '' : 's'}`, 'data-cb="drw" data-k="log"')}</div>
  </div>`;
  const desk = `<div class="b-dk b-cbcols"><div class="b-sheet">${step || SB.blk('Combat', '<p class="b-sub" style="margin:0">This combat has ended. Its log is kept.</p>')}</div><div class="b-sheet">${sideBlks}</div><div class="b-sheet">${logBlk}</div></div>`;
  return `<div class="b-sheet b-combat">${head}${phone}${desk}</div>${overlay(c)}`;
}
const blkInner = h => h ? h.replace(/^\s*<section class="card"><h3>[\s\S]*?<\/h3>/, '').replace(/<\/section>\s*$/, '') : '';
const logList = (c, n) => `<ol class="rolllog b-cblog">${c.log.slice(-n).reverse().map(l => `<li><span class="b-sub">R${l.r}</span> ${esc(l.t)}</li>`).join('') || '<li class="b-sub">Nothing yet.</li>'}</ol>`;
function pairs(c) {
  const l = c.step === 'setup' ? c.ships.filter(x => K.body(x)) : K.active(c); const out = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].side !== l[j].side) out.push([l[i], l[j]]);
  return out;
}
function rangeSummary(c) {
  const p = pairs(c); if (!p.length) return '';
  return `<dl class="b-kv">${p.map(([a, b]) => `<dt>${esc(K.nameOf(a))} ↔ ${esc(K.nameOf(b))}</dt><dd><b>${esc(K.bandName(K.range(c, a.id, b.id).band))}</b></dd>
    <dt>${esc(K.nameOf(a))} sees ${esc(K.nameOf(b))}</dt><dd class="${K.canSee(a, b) ? 'pos' : 'neg'}">${K.canSee(a, b) ? 'fix' : 'no fix'}</dd>
    <dt>${esc(K.nameOf(b))} sees ${esc(K.nameOf(a))}</dt><dd class="${K.canSee(b, a) ? 'pos' : 'neg'}">${K.canSee(b, a) ? 'fix' : 'no fix'}</dd>`).join('')}</dl>`;
}
function rangeLine(c) {
  return pairs(c).map(([a, b]) => { const both = K.canSee(a, b) && K.canSee(b, a), none = !K.canSee(a, b) && !K.canSee(b, a);
    return `${esc(K.nameOf(a))} ↔ ${esc(K.nameOf(b))}: <b>${esc(K.bandName(K.range(c, a.id, b.id).band))}</b> · ${both ? 'both have a fix' : none ? 'no fix either way' : K.canSee(a, b) ? `${esc(K.nameOf(a))} has a fix` : `${esc(K.nameOf(b))} has a fix`}`; }).join('<br>');
}
const shipOrder = c => c.step === 'setup' ? c.ships : [...K.order(c), ...c.ships.filter(x => !K.active(c).includes(x))];
function shipRows(c) {
  return shipOrder(c).map(cs => { const b = K.body(cs);
    if (!b) return `<div class="b-lr" style="padding:0 10px"><span class="b-sub">A saved ship in this combat has been deleted.</span><button class="b-pen" data-cb="rmship" data-ship="${cs.id}" aria-label="Remove">✕</button></div>`;
    const hits = D.hits(b); const st = [cs.status !== 'active' ? cs.status : '', hits.length ? `${hits.length} critical${hits.length === 1 ? '' : 's'}: ${hits.map(h => h.loc).join(', ')}` : '', ...K.enemies(c, cs).filter(e => K.canSee(cs, e)).map(e => `fix on ${K.nameOf(e)}`)].filter(Boolean).join(' · ');
    return `<button class="b-inrow${K.isActive(cs) ? '' : ' out'}" data-cb="drw" data-k="ship:${cs.id}"><span class="b-side s-${SIDEC(cs)}"></span>
      <span class="b-cevt"><b>${esc(b.name)}${cs.shipId ? '' : ' <span class="b-sub">NPC</span>'} <span class="b-sub">side ${esc(cs.side)}</span></b><span class="b-sub">Init ${cs.init ?? '?'} · Thrust ${K.thrustNow(cs)} · Armour ${D.effects(b).armour}${st ? ' · ' + esc(st) : ''}</span></span>
      <b class="b-cbhull">${esc(b.hull?.cur)} / ${esc(b.hull?.max)}</b></button>`; }).join('') || '<p class="b-sub" style="margin:10px">No ships yet.</p>';
}
function shipsTable(c) {
  const setup = c.step === 'setup';
  return `<div class="scroll"><table class="b-tb b-cbtb"><thead><tr><th scope="col">Ship</th><th scope="col">Side</th><th scope="col" class="n">Init</th><th scope="col" class="n">Hull</th><th scope="col" class="n">Thrust</th><th scope="col" class="n">Power</th><th scope="col" class="n">Armour</th><th scope="col">Status</th><th scope="col" class="n">${setup ? '<button class="b-pen word" data-cb="drw" data-k="setup">+ Add</button>' : '<span class="sr-only">Actions</span>'}</th></tr></thead><tbody>
    ${shipOrder(c).map(cs => { const b = K.body(cs); if (!b) return `<tr><td colspan="9" class="b-sub">A saved ship in this combat has been deleted. <button class="b-pen" data-cb="rmship" data-ship="${cs.id}" aria-label="Remove">✕</button></td></tr>`;
      const e = D.effects(b); const hits = D.hits(b);
      return `<tr class="${K.isActive(cs) ? '' : 'out'}"><td><span class="b-side s-${SIDEC(cs)}"></span><b>${esc(b.name)}</b>${cs.shipId ? '' : ' <span class="b-sub">NPC</span>'}<div class="b-sub" style="font-size:12px">${esc(b.tons)} t · TL${esc(b.tl)}${!cs.shipId ? ` · crew skill ${esc(cs.npcSkill)}` : ''}</div></td>
        <td>${esc(cs.side)}</td><td class="n">${cs.init ?? '–'}</td><td class="n">${esc(b.hull?.cur)} / ${esc(b.hull?.max)}${hullBar(b)}</td>
        <td class="n">${K.thrustNow(cs)}${c.step === 'manoeuvre' || c.step === 'attack' ? `<div class="b-sub" style="font-size:11px">evasion ${K.evasionLeft(cs)}</div>` : ''}</td><td class="n">${K.powerNow(cs)}</td><td class="n">${e.armour}${b.reflec ? ' +Reflec' : ''}</td>
        <td>${esc(cs.status)}${hits.length ? `<div class="b-sub" style="font-size:12px">${hits.map(h => `${h.loc} ${h.sev}`).join(', ')}</div>` : ''}${D.wrecked(b) ? ' <span class="tag red">Hull 0</span>' : ''}</td>
        <td class="n"><span class="b-acts"><button data-cb="dmg" data-ship="${cs.id}">Damage…</button><button class="b-pen word" data-cb="drw" data-k="ship:${cs.id}">Edit</button></span></td></tr>`; }).join('') || '<tr><td colspan="9" class="b-sub">No ships yet: + Add.</td></tr>'}
    </tbody></table></div>`;
}
function shipDrawer(c, cs) {
  const b = K.body(cs); if (!b) return '';
  const setup = c.step === 'setup'; const e = D.effects(b); const hits = D.hits(b);
  return own(SB.drawer(b.name, `<p class="b-sub" style="margin-top:0">${cs.shipId ? 'Saved ship' : 'NPC ship'} · ${esc(b.tons)} t · TL${esc(b.tl)} · Hull ${esc(b.hull?.cur)} / ${esc(b.hull?.max)} · Thrust ${K.thrustNow(cs)}${K.thrustNow(cs) !== (+b.thrust || 0) ? ` (base ${esc(b.thrust)})` : ''} · Power ${K.powerNow(cs)} · Armour ${e.armour}${hits.length ? ` · critical hits: ${esc(hits.map(h => `${h.loc} ${h.sev}`).join(', '))}` : ''}</p>
    <div class="b-grid" style="--n:2">
      <label>Side${setup ? `<select id="cb-side-${cs.id}" data-ck="side" data-ship="${cs.id}">${['A', 'B', 'C', 'D'].map(x => `<option ${x === cs.side ? 'selected' : ''}>${x}</option>`).join('')}</select>` : `<input value="${esc(cs.side)}" disabled>`}</label>
      <label>Status<select id="cb-st-${cs.id}" data-ck="status" data-ship="${cs.id}">${['active', 'fled', 'jumped', 'surrendered', 'wrecked', 'boarded'].map(x => `<option ${x === cs.status ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>Initiative<input id="cb-init-${cs.id}" type="number" data-ck="init" data-ship="${cs.id}" value="${esc(cs.init ?? '')}"></label>
      ${!cs.shipId ? `<label>Crew skill<input id="cb-sk-${cs.id}" type="number" data-ck="npcSkill" data-ship="${cs.id}" value="${esc(cs.npcSkill)}"></label>` : '<span></span>'}
      ${setup ? `<label>Tactics Effect<input id="cb-tac-${cs.id}" type="number" data-ck="tactics" data-ship="${cs.id}" value="${esc(cs.tactics || 0)}"></label><label class="check"><input type="checkbox" id="cb-sur-${cs.id}" data-ck="surprised" data-ship="${cs.id}" ${cs.surprised ? 'checked' : ''}> Surprised</label>` : ''}
    </div>
    <div class="b-grid" style="--n:2;margin-top:10px">${setup ? `<button data-cb="init1" data-ship="${cs.id}">Roll initiative</button>` : ''}<button data-cb="dmg" data-ship="${cs.id}">Damage…</button>${setup ? `<button class="ghost danger" data-cb="rmship" data-ship="${cs.id}">Remove from the combat</button>` : ''}</div>
    <p class="small muted">Initiative: 2D + Pilot + Thrust + the captain's Tactics (naval) Effect (Battle System adds its score). A surprised ship takes no actions in round 1.</p>`));
}
function overlay(c) {
  const d = ui.drawer; if (!d) return '';
  if (d.startsWith('ship:')) { const cs = K.shipById(c, d.slice(5)); const h = cs && shipDrawer(c, cs); if (h) return h; }
  if (d === 'setup' && c.step === 'setup') return own(SB.drawer('Add ships and set up', blkInner(setupHTML(c)), { wide: true }));
  if (d === 'ranges') return own(SB.drawer('Ranges and detection', blkInner(rangesHTML(c)), { wide: true }));
  if (d === 'salvoes') { const f = K.inFlight(c); return own(SB.drawer('Salvoes in flight', f.length ? f.map(x => salvoRow(c, x, false)).join('') + '<p class="small muted">HG p.37: halved every full 5 rounds, except torpedoes and long-range missiles.</p>' : '<p class="b-sub">None.</p>')); }
  if (d === 'timers') return own(SB.drawer('Boarding and timers', `${blkInner(boardingHTML(c)) || '<p class="b-sub">No boarding actions.</p>'}${blkInner(timersHTML(c))}`));
  if (d === 'log') return own(SB.drawer('Combat log', `<button data-cb="export" data-id="${esc(c.id)}">Export</button>${logList(c, 200)}`, { wide: true }));
  if (d === 'name') return own(SB.drawer('Combat', `<label>Name<input id="cb-name" data-ck="name" value="${esc(c.name)}"></label>
    <label class="check"><input type="checkbox" id="cb-clock" data-ck="clock" ${c.clock ? 'checked' : ''}> Advance the campaign clock (an hour every 10 rounds)</label>
    ${c.step !== 'setup' && c.step !== 'ended' ? `<p class="small muted">Round ${c.round || 0} · elapsed ${esc(K.elapsed(c))} (6 minutes a round).</p>` : ''}`));
  ui.drawer = null; return '';
}
function shipsHTML(c) {
  const ord = c.step === 'setup' ? c.ships : [...K.order(c), ...c.ships.filter(x => !K.active(c).includes(x))];
  const setup = c.step === 'setup';
  return `<section class="card"><h3>Ships</h3><table class="stack combat-ships"><thead><tr><th>Ship</th><th>Side</th><th>Init</th><th>Hull</th><th>Thrust</th><th>Power</th><th>Armour</th><th>Status</th><th></th></tr></thead><tbody>
    ${ord.map(cs => { const b = K.body(cs); if (!b) return `<tr><td colspan="9" class="muted">A saved ship in this combat has been deleted. <button class="icon" data-cb="rmship" data-ship="${cs.id}">✕</button></td></tr>`;
      const e = D.effects(b); const hits = D.hits(b);
      return `<tr class="${K.isActive(cs) ? '' : 'muted'}"><td><b>${esc(b.name)}</b>${cs.shipId ? '' : ' <span class="tag">NPC</span>'}<div class="small muted">${esc(b.tons)} t · TL${esc(b.tl)}${hits.length ? ' · critical hits: ' + hits.map(h => `${h.loc} ${h.sev}`).join(', ') : ''}</div>
        ${!cs.shipId ? `<label class="inline small">Crew skill <input id="cb-sk-${cs.id}" class="short" type="number" data-ck="npcSkill" data-ship="${cs.id}" value="${esc(cs.npcSkill)}"></label>` : ''}</td>
        <td>${setup ? `<select id="cb-side-${cs.id}" data-ck="side" data-ship="${cs.id}">${['A', 'B', 'C', 'D'].map(s => `<option ${s === cs.side ? 'selected' : ''}>${s}</option>`).join('')}</select>` : `<span class="tag">${esc(cs.side)}</span>`}</td>
        <td><input id="cb-init-${cs.id}" class="short" type="number" data-ck="init" data-ship="${cs.id}" value="${esc(cs.init ?? '')}" aria-label="Initiative">${setup ? `<button class="ghost small" data-cb="init1" data-ship="${cs.id}">Roll</button>` : ''}
          ${setup ? `<label class="small">Tactics Effect<input id="cb-tac-${cs.id}" class="short" type="number" data-ck="tactics" data-ship="${cs.id}" value="${esc(cs.tactics || 0)}"></label><label class="check small"><input type="checkbox" id="cb-sur-${cs.id}" data-ck="surprised" data-ship="${cs.id}" ${cs.surprised ? 'checked' : ''}> Surprised</label>` : ''}</td>
        <td>${esc(b.hull?.cur)} / ${esc(b.hull?.max)}${hullBar(b)}</td>
        <td>${K.thrustNow(cs)}${K.thrustNow(cs) !== (+b.thrust || 0) ? ` <span class="small muted">(base ${esc(b.thrust)})</span>` : ''}${c.step === 'manoeuvre' || c.step === 'attack' ? `<div class="small">Evasion left ${K.evasionLeft(cs)}</div>` : ''}</td>
        <td>${K.powerNow(cs)}</td><td>${e.armour}${b.reflec ? ' <span class="small">+Reflec</span>' : ''}</td>
        <td><select id="cb-st-${cs.id}" data-ck="status" data-ship="${cs.id}">${['active', 'fled', 'jumped', 'surrendered', 'wrecked', 'boarded'].map(s => `<option ${s === cs.status ? 'selected' : ''}>${s}</option>`).join('')}</select>${D.wrecked(b) ? '<div class="tag red">Hull 0</div>' : ''}</td>
        <td class="row tight"><button class="ghost small" data-cb="dmg" data-ship="${cs.id}" title="The Damage dialog of the ship sheet">Damage…</button>${setup ? `<button class="icon" data-cb="rmship" data-ship="${cs.id}" aria-label="Remove from the combat">✕</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></section>`;
}
function setupHTML(c) {
  const inCombat = new Set(c.ships.map(x => x.shipId).filter(Boolean));
  const free = store.all('ships').filter(s => !inCombat.has(s.id));
  return `<section class="card"><h3>Setup <span class="hint">Core p.165; HG p.76-77</span></h3>
    <div class="row wrap">${free.length ? `<label class="inline">Saved ship <select id="cb-addsel">${free.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label><label class="inline">Side <select id="cb-addside"><option>A</option><option selected>B</option><option>C</option></select></label><button data-cb="addsaved">Add</button>` : ''}
      <button data-cb="npcform">Add an NPC ship…</button></div>
    <div class="row wrap"><button data-cb="initall">Roll initiative for all</button><button data-cb="detectall">Roll detection for every pair</button><button class="ghost" data-cb="seeall">Everyone has a fix on everyone</button></div>
    <p class="small muted">Initiative: 2D + Pilot + Thrust + the captain's Tactics (naval) Effect (Battle System adds its score). Ties: higher Thrust, then a reroll. A ship can only attack, lock or launch at a ship it has detected. Starting range defaults to Very Long (Core p.165); set each pair below. A surprised ship takes no actions in round 1.</p></section>`;
}
function rangesHTML(c) {
  const l = c.step === 'setup' ? c.ships.filter(x => K.body(x)) : K.active(c); const rows = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j]; if (a.side === b.side) continue;
    const r = K.range(c, a.id, b.id); const k = K.pairKey(a.id, b.id); const df = c.dogfights[k];
    const det = (x, y) => `<button class="ghost small ${K.canSee(x, y) ? 'on' : ''}" data-cb="detect" data-ship="${x.id}" data-tgt="${y.id}" title="${K.canSee(x, y) ? 'Has a fix; click to roll again or clear' : 'Roll to detect'}">${esc(K.nameOf(x))} ${K.canSee(x, y) ? 'sees' : 'can\'t see'} ${esc(K.nameOf(y))}</button>`;
    rows.push(`<tr><td>${esc(K.nameOf(a))} ↔ ${esc(K.nameOf(b))}</td>
      <td><select id="cb-r-${k.replace('|', '-')}" data-ck="band" data-pair="${k}">${K.BANDS.map((n, bi) => `<option value="${bi}" ${bi === r.band ? 'selected' : ''}>${n}</option>`).join('')}</select>${r.band < 7 && r.progress ? `<div class="small muted">${r.progress > 0 ? 'closing' : 'opening'} ${Math.abs(r.progress)} / ${K.SHIP_MOVEMENT[r.band]}</div>` : ''}</td>
      <td class="row wrap tight">${det(a, b)}${det(b, a)}</td>
      <td class="row wrap tight">${r.band <= 1 && c.step !== 'setup' ? `<button class="small" data-cb="dogfight" data-ship="${a.id}" data-tgt="${b.id}">Dogfight roll</button>${df?.round === c.round ? `<span class="tag">${df.winner === 'draw' ? 'Drawn' : esc(K.nameOf(K.shipById(c, df.winner))) + ' won by ' + df.margin}</span>` : ''}` : ''}
        ${r.band === 0 && c.step !== 'setup' ? `<button class="small" data-cb="board" data-ship="${a.id}" data-tgt="${b.id}">Boarding…</button>` : ''}</td></tr>`);
  }
  return `<section class="card"><h3>Ranges and detection <span class="hint">Kept per pair (interpretation SC2). Thrust to leave a band: ${K.SHIP_MOVEMENT.map((n, i) => `${K.BANDS[i]} ${n}`).join(', ')}</span></h3>
    <table class="stack"><thead><tr><th>Pair</th><th>Range</th><th>Detection</th><th></th></tr></thead><tbody>${rows.join('') || '<tr><td colspan="4" class="muted">Add ships on at least two sides.</td></tr>'}</tbody></table></section>`;
}
function manoeuvreHTML(c) {
  return `<section class="card"><h3>Manoeuvre step <span class="hint">Core p.165-166: Thrust to movement, combat manoeuvres (1 each), and the rest held for Evasive Action</span></h3>
    ${K.order(c).map(cs => { const t = K.thrustNow(cs); const en = K.enemies(c, cs);
      return `<div class="combat-row"><b>${esc(K.nameOf(cs))}</b> Thrust ${t}${cs.surprised && c.round === 1 ? ' <span class="tag warn">Surprised: no actions this round</span>' : ''}
        <div class="row wrap">${en.map(e => `<label class="inline">${esc(K.nameOf(e))} (${K.bandName(K.range(c, cs.id, e.id).band)}) <input id="cb-mv-${cs.id}-${e.id}" class="short" type="number" data-ck="move" data-ship="${cs.id}" data-tgt="${e.id}" value="${esc(cs.alloc.moves[e.id] ?? 0)}" title="+ closes, − opens"></label>`).join('')}
          <label class="check"><input type="checkbox" id="cb-aid-${cs.id}" data-ck="aid" data-ship="${cs.id}" ${cs.alloc.aid ? 'checked' : ''}> Aid gunners</label>${cs.alloc.aid ? `<button class="small" data-cb="aidroll" data-ship="${cs.id}">${cs.aidDM == null ? 'Roll Pilot' : 'Chain DM ' + sgn(cs.aidDM)}</button>` : ''}
          <label class="check"><input type="checkbox" id="cb-dock-${cs.id}" data-ck="dock" data-ship="${cs.id}" ${cs.alloc.dock ? 'checked' : ''}> Docking</label>${cs.alloc.dock ? `<button class="small" data-cb="dockroll" data-ship="${cs.id}">Roll docking</button>` : ''}
          <span class="small ${K.thrustSpent(cs) > t ? 'neg' : ''}">Spent ${K.thrustSpent(cs)} of ${t} · Evasion pool ${K.evasionLeft(cs)}</span></div></div>`; }).join('')}
    <p class="small muted">Positive Thrust closes the range to that ship, negative opens it. For each pair the two ships' Thrust is added (both closing), or the lower is taken from the higher. Progress carries over between rounds.</p></section>`;
}
function attackHTML(c) {
  const arr = K.arriving(c);
  return `<section class="card"><h3>Attack step <span class="hint">Core p.166-168: arriving salvoes first, then each ship in initiative order</span></h3>
    ${arr.length ? `<h4>Salvoes arriving</h4>${arr.map(s => salvoRow(c, s, true)).join('')}` : ''}
    ${K.order(c).map(cs => { const b = K.body(cs); const en = K.enemies(c, cs).filter(e => K.canSee(cs, e));
      return `<div class="combat-row"><b>${esc(b.name)}</b> <label class="check small"><input type="checkbox" id="cb-pf-${cs.id}" data-ck="pilotFires" data-ship="${cs.id}" ${cs.pilotFires ? 'checked' : ''}> The pilot fires a turret (DM−2)</label>
        ${(b.weapons || []).map((w, wi) => { const i = K.weaponInfo(w); const sel = $sel(cs, wi, en); const prob = K.weaponProblem(c, cs, wi, null);
          if (i.kind === 'sand') return `<div class="small muted">${esc(w.name)}: ${w.ammo ?? '?'} canisters (used as a reaction)</div>`;
          return `<div class="row wrap weapon-line"><span>${esc(w.name)}${(+w.count || 1) > 1 ? ' ×' + w.count : ''} <span class="small muted">${esc(D.MOUNT_NAMES[i.mount] || i.mount)}, ${i.kind === 'missile' || i.kind === 'torpedo' ? 'salvo' : i.range}${i.ammoMax ? `, ${w.ammo ?? 0}/${w.ammoMax ?? i.ammoMax}` : ''}</span></span>
            ${sel}${prob ? `<span class="tag warn">${esc(prob)}</span>` : i.kind === 'missile' || i.kind === 'torpedo' ? `<button class="primary small" data-cb="launch" data-ship="${cs.id}" data-w="${wi}">Launch</button>` : `<button class="primary small" data-cb="fire" data-ship="${cs.id}" data-w="${wi}">Fire</button>`}</div>`; }).join('') || '<div class="small muted">No weapons.</div>'}
        ${!en.length ? '<div class="small muted">No detected enemy.</div>' : ''}</div>`; }).join('')}</section>`;
}
const $sel = (cs, wi, en) => `<select id="cb-tg-${cs.id}-${wi}" aria-label="Target">${en.map(e => `<option value="${e.id}">${esc(K.nameOf(e))}</option>`).join('')}</select>`;
function salvoRow(c, s, arriving) {
  const d = K.salvoDef(s); const tgt = K.shipById(c, s.to);
  return `<div class="row wrap salvo-line"><span><b>${s.count}</b> ${esc(d.name)} ${s.kind === 'torpedo' ? '' : 'missiles'} from ${esc(K.nameOf(K.shipById(c, s.from)))} at <b>${esc(K.nameOf(tgt))}</b>${arriving ? '' : `, ${s.roundsLeft} round${s.roundsLeft === 1 ? '' : 's'} to impact`}${s.launched !== s.count ? ` <span class="small muted">(${s.launched} launched)</span>` : ''}</span>
    ${arriving ? `<button class="small" data-cb="pd" data-salvo="${s.id}">Point defence…</button><button class="primary small" data-cb="salvoatk" data-salvo="${s.id}">Attack</button>` : ''}
    <span class="small muted">Detected by ${Object.keys(s.detected).map(id => esc(K.nameOf(K.shipById(c, id)))).join(', ')}</span></div>`;
}
function actionsHTML(c) {
  return `<section class="card"><h3>Actions step <span class="hint">Core p.171-172: one action per crew member; gunners who fired or made point defence have acted</span></h3>
    ${K.order(c).map(cs => `<div class="combat-row"><b>${esc(K.nameOf(cs))}</b>${cs.surprised && c.round === 1 ? ' <span class="tag warn">Surprised</span>' : ''}
      ${['captain', 'engineer', 'sensop', 'gunner', 'marine'].map(duty => { const opts = [...K.ACTIONS[duty], ...K.ACTIONS.any]; const done = cs.acted[duty];
        const who = cs.shipId ? K.crewChar(cs, duty)?.name || 'nobody' : 'NPC crew';
        return `<div class="row wrap action-line"><span class="small"><b>${K.DUTIES[duty]}</b> (${esc(who)})</span>
          <select id="ac-${cs.id}-${duty}" aria-label="${K.DUTIES[duty]} action">${opts.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select>
          ${done ? `<span class="tag ok">${esc(done)}</span>` : `<button class="small" data-cb="act" data-ship="${cs.id}" data-duty="${duty}">Go</button>`}</div>`; }).join('')}</div>`).join('')}
    <p class="small muted">Overloads: Difficult (10+) Engineer, INT, DM−2 for each earlier attempt this battle. Sensor Lock: Electronics (sensors), DM+2 to this ship's attacks on the target until broken. Electronic warfare against a salvo: Difficult (10+), Effect missiles removed, once per salvo a round.</p></section>`;
}
function salvoHTML(c) {
  const f = K.inFlight(c); if (!f.length) return '';
  return `<section class="card"><h3>Salvoes in flight <span class="hint">HG p.37: halved every full 5 rounds, except torpedoes and long-range missiles</span></h3>${f.map(s => salvoRow(c, s, false)).join('')}</section>`;
}
function boardingHTML(c) {
  const l = c.boarding.filter(x => x.state !== 'done'); if (!l.length) return '';
  return `<section class="card"><h3>Boarding actions <span class="hint">Core p.175</span></h3>${l.map(x => `<div class="row wrap"><span><b>${esc(K.nameOf(K.shipById(c, x.att)))}</b> boarding <b>${esc(K.nameOf(K.shipById(c, x.def)))}</b>: ${c.round >= x.at ? 'ready to resolve' : `resolves in round ${x.at}`}${x.ahead ? ` · ${x.ahead === 'attacker' ? 'attackers' : 'defenders'} ahead` : ''}</span><button class="small" data-cb="boardroll" data-id="${x.id}" ${c.round >= x.at ? '' : 'disabled'}>Resolve</button><button class="icon" data-cb="boardstop" data-id="${x.id}" aria-label="Stop">✕</button></div>`).join('')}</section>`;
}
function timersHTML(c) {
  const l = c.timers.filter(t => !t.done);
  return `<section class="card"><h3>Timers</h3>${l.map(t => `<div class="row wrap"><span>${esc(t.label)}: round ${t.at} <span class="small muted">(${Math.max(0, t.at - c.round)} to go)</span></span><button class="icon" data-cb="rmtimer" data-id="${t.id}" aria-label="Remove timer">✕</button></div>`).join('') || '<p class="small muted">None. Life support failures from critical hits are added here; jury-rigs run on the campaign clock.</p>'}
    <div class="row wrap"><input id="cb-tl" placeholder="Timer label" aria-label="Timer label"><input id="cb-tr" class="short" type="number" min="1" value="1" aria-label="Rounds"><button class="ghost" data-cb="addtimer">Add timer (rounds)</button></div></section>`;
}

// ---------- dialogs ----------
function npcForm(c, rerender) {
  const m = modal('Add an NPC ship', `<div class="grid4">
    <label>Name<input id="nf-name" value="Pirate"></label><label>Side<select id="nf-side"><option>A</option><option selected>B</option><option>C</option></select></label>
    <label>Tons<input id="nf-tons" type="number" value="200"></label><label>TL<input id="nf-tl" type="number" value="12"></label>
    <label>Hull<input id="nf-hull" type="number" value="80"></label><label>Armour<input id="nf-arm" type="number" value="2"></label>
    <label>Thrust<input id="nf-thr" type="number" value="2"></label><label>Jump<input id="nf-jump" type="number" value="1"></label>
    <label>Power<input id="nf-pow" type="number" value="60"></label><label>Fuel<input id="nf-fuel" type="number" value="40"></label>
    <label>Sensor DM<input id="nf-sen" type="number" value="-2"></label><label>Stealth<select id="nf-st"><option value="0">None</option><option value="-2">Basic / Improved −2</option><option value="-4">Enhanced −4</option><option value="-6">Advanced −6</option></select></label>
    <label>Crew skill<input id="nf-sk" type="number" value="1"></label><label>Cargo tons<input id="nf-cargo" type="number" value="20"></label></div>
    <label>Software<input id="nf-sw" value="Fire Control/1"></label><div class="row wrap"><label class="check"><input type="checkbox" id="nf-reflec"> Reflec</label><label class="check"><input type="checkbox" id="nf-tp"> Transponder on</label></div>
    <h4>Weapons</h4><div id="nf-w"></div><button class="ghost" id="nf-addw">Add weapon</button>
    <div class="row end"><button class="primary" id="nf-go">Add ship</button></div>`, { wide: true });
  const ws = [{ mount: 'turret', name: 'Pulse Laser', count: 1 }];
  const draw = () => { $('#nf-w', m.el).innerHTML = ws.map((w, i) => `<div class="row wrap"><select data-nw="${i}" data-f="mount">${D.MOUNTS.map(k => `<option value="${k}" ${k === w.mount ? 'selected' : ''}>${D.MOUNT_NAMES[k]}</option>`).join('')}</select>
    <input data-nw="${i}" data-f="name" list="nf-wl" value="${esc(w.name)}"><label class="inline">×<input class="short" type="number" min="1" data-nw="${i}" data-f="count" value="${w.count}"></label><label class="inline">Damage<input class="short" data-nw="${i}" data-f="damage" value="${esc(w.damage || '')}" placeholder="auto"></label><button class="icon" data-rmw="${i}">✕</button></div>`).join('') + `<datalist id="nf-wl">${['Beam Laser', 'Pulse Laser', 'Particle Beam', 'Plasma Gun', 'Fusion Gun', 'Railgun', 'Missile Rack', 'Sandcaster', 'Laser Drill', 'Ion Cannon', 'Meson Gun', 'Torpedo', ...SHIP_WEAPONS.map(x => x.name)].map(n => `<option>${n}</option>`).join('')}</datalist>`; };
  draw();
  m.el.addEventListener('input', e => { const i = e.target.dataset.nw; if (i != null) ws[+i][e.target.dataset.f] = e.target.type === 'number' ? +e.target.value : e.target.value; });
  m.el.addEventListener('change', e => { const i = e.target.dataset.nw; if (i != null) ws[+i][e.target.dataset.f] = e.target.value; });
  m.el.addEventListener('click', e => { if (e.target.id === 'nf-addw') { ws.push({ mount: 'turret', name: 'Pulse Laser', count: 1 }); draw(); } const r = e.target.dataset.rmw; if (r != null) { ws.splice(+r, 1); draw(); } });
  $('#nf-go', m.el).onclick = () => {
    const v = id => $('#' + id, m.el).value;
    const cs = K.addNPC(c, { name: v('nf-name'), side: v('nf-side'), tons: +v('nf-tons'), tl: +v('nf-tl'), hull: +v('nf-hull'), armour: +v('nf-arm'), thrust: +v('nf-thr'), jump: +v('nf-jump'), power: +v('nf-pow'), fuel: +v('nf-fuel'),
      sensorsDM: +v('nf-sen'), stealth: +v('nf-st'), npcSkill: +v('nf-sk'), cargo: +v('nf-cargo'), software: v('nf-sw'), reflec: $('#nf-reflec', m.el).checked, transponderOn: $('#nf-tp', m.el).checked,
      weapons: ws.filter(w => w.name).map(w => { const i = K.weaponInfo(w); return { mount: w.mount, name: w.name, count: +w.count || 1, damage: w.damage || i.damage, dm: i.dm, range: i.range }; }) });
    log(c, `${K.nameOf(cs)} joins on side ${cs.side}`, false); save(c); m.close(); rerender();
  };
}
function detectDialog(c, det, tgt, rerender) {
  const sens = (id = null) => K.crewDM(det, 'sensop', 'Electronics', 'Sensors', 'EDU', id).parts;
  const parts = id => [...sens(id), ...K.detectDMs(c, det, tgt)];
  const m = checkDialog({ title: `${K.nameOf(det)}: detect ${K.nameOf(tgt)}`, intro: 'Average (8+) Electronics (sensors), 1D minutes, EDU, with the Initial Detection DMs (HG p.76-77). Untick what doesn\'t apply.', parts: parts(), target: 8,
    who: { cs: det, parts }, label: `${K.nameOf(det)}: detect ${K.nameOf(tgt)}`,
    extraHTML: K.canSee(det, tgt) ? '<div class="row"><button class="ghost" id="dt-clear">Lose the fix</button></div>' : '',
    onResult: r => { const c2 = get(); const d2 = K.shipById(c2, det.id); if (r.success) d2.detected[tgt.id] = true; else delete d2.detected[tgt.id];
      const line = `${K.nameOf(d2)} ${r.success ? 'has a fix on' : 'has not found'} ${K.nameOf(tgt)}${r.effect <= -6 ? ' (exceptional failure: not noticed, or taken for junk)' : ''}`; log(c2, line, false); save(c2); rerender(); return [line]; } });
  $('#dt-clear', m.el)?.addEventListener('click', () => { const c2 = get(); delete K.shipById(c2, det.id).detected[tgt.id]; K.shipById(c2, det.id).locks = K.shipById(c2, det.id).locks.filter(x => x !== tgt.id); log(c2, `${K.nameOf(det)} loses its fix on ${K.nameOf(tgt)}`, false); save(c2); rerender(); m.close(); });
}
function attackDialog(c, att, wi, tgt, rerender) {
  const b = K.body(att), bt = K.body(tgt); const w = b.weapons[wi]; const i = K.weaponInfo(w);
  const gun = id => [...K.gunnerFor(att, wi, id).parts, ...K.attackDMs(c, att, wi, tgt, { pilotFires: !!att.pilotFires })];
  const sand = K.body(tgt).weapons?.map((x, k) => [x, k]).filter(([x, k]) => K.weaponInfo(x).kind === 'sand' && (+x.ammo || 0) > 0 && !tgt.fired.includes(k)) || [];
  const evade = K.evasionLeft(tgt) > 0;
  const m = modal(`${b.name}: ${w.name} at ${bt.name}`, `
    <label class="inline">Gunner <select id="at-who">${att.shipId ? `<option value="">${esc(K.gunnerFor(att, wi).name)} (assigned)</option>${store.all('chars').map(ch => `<option value="${esc(ch.id)}">${esc(ch.name)}</option>`).join('')}` : '<option value="">NPC crew</option>'}</select></label>
    <div id="at-dms">${dmRows(gun(), 'at')}</div>
    <fieldset><legend>${esc(bt.name)}'s reactions (Core p.171)</legend>
      ${evade ? `<label class="check"><input type="checkbox" id="at-ev"> Evasive Action: spend 1 of ${K.evasionLeft(tgt)} Thrust, DM ${sgn(K.evadeDM(tgt))} (Pilot)</label>` : '<p class="small muted">No Thrust left for Evasive Action.</p>'}
      ${(i.laser || /bomb/i.test(w.name)) && sand.length && !tgt.sandUsed ? `<div class="row wrap"><button class="ghost" id="at-sand">Disperse Sand (${esc(sand[0][0].name)}, ${sand[0][0].ammo} canisters)</button><span id="at-sand-out" class="small"></span></div>` : ''}
    </fieldset>${otherDM('at')}
    <div class="row end"><button class="primary" id="at-go">Roll attack</button></div><div id="at-out"></div><div id="at-dmg"></div>`, { wide: true });
  let sandProt = 0, rolled = null;
  $('#at-who', m.el).onchange = e => { $('#at-dms', m.el).innerHTML = dmRows(gun(e.target.value || null), 'at'); };
  $('#at-sand', m.el)?.addEventListener('click', () => {
    const [sw, sk] = sand[0]; const g = K.crewDM(tgt, 'gunner', 'Gunner', 'Turret', 'DEX', sw.gunner || null);
    const linked = Math.max(0, (+sw.count || 1) - 1);
    const r = D.check(g.dm, 8); const c2 = get(); const t2 = K.shipById(c2, tgt.id); const b2 = K.body(t2);
    t2.sandUsed = true; t2.fired.push(sk); b2.weapons[sk].ammo = Math.max(0, (+b2.weapons[sk].ammo || 0) - 1); (c2.spent[t2.id] = c2.spent[t2.id] || {}).sand = ((c2.spent[t2.id] || {}).sand || 0) + 1;
    sandProt = r.success ? D.roll('1D') + r.effect + linked : 0;
    const line = `${b2.name} disperses sand: Gunner 2D ${r.nat} ${sgn(g.dm)} = ${r.total}, ${r.success ? `+${sandProt} armour against this attack${linked ? ` (incl. +${linked} linked)` : ''}` : 'no effect'}`;
    log(c2, line); save(c2, t2); $('#at-sand-out', m.el).textContent = line; $('#at-sand', m.el).disabled = true;
  });
  $('#at-go', m.el).onclick = () => {
    const c2 = get(); const a2 = K.shipById(c2, att.id), t2 = K.shipById(c2, tgt.id);
    let dm = dmSum(m.el, 'at');
    if ($('#at-ev', m.el)?.checked) { dm += K.evadeDM(t2); t2.evasionUsed = (+t2.evasionUsed || 0) + 1; }
    const r = D.check(dm, 8); rolled = r;
    a2.fired.push(wi); if (a2.pilotFires) { a2.pilotFired = true; a2.pilotFires = false; }
    const bw = K.body(a2).weapons[wi]; if (i.ammoMax && bw.ammo != null) bw.ammo = Math.max(0, (+bw.ammo || 0) - 1);
    const line = `${b.name} fires ${w.name} at ${bt.name}: 2D ${r.nat} ${sgn(dm)} = ${r.total}, ${r.success ? 'hit, Effect ' + r.effect : 'miss'}`;
    log(c2, line); logRoll({ label: line, total: r.total, target: 8, effect: r.effect, outcome: r.outcome, dice: [r.nat] }); save(c2, a2, t2);
    $('#at-out', m.el).innerHTML = rollLine(r, 'Attack'); $('#at-go', m.el).disabled = true; $('#at-sand', m.el)?.setAttribute('disabled', '');
    if (r.success) damagePanel(m, c2, a2, t2, { dice: i.damage, count: +w.count || 1, effect: r.effect, laser: i.laser || /bomb/i.test(w.name), multiple: i.multiple, ap: i.ap || 0, mount: i.mount, sand: sandProt, ion: i.kind === 'ion', name: w.name }, rerender);
    rerender();
  };
}
// The damage panel: every number editable before Apply (Core p.168; HG p.29-30)
function damagePanel(m, c, att, tgt, o, rerender) {
  const bt = K.body(tgt); const roll = D.roll(o.dice || '2D'); const dice = K.diceCount(o.dice);
  $('#at-dmg', m.el).innerHTML = `<fieldset><legend>Damage</legend><div class="grid4">
    <label>Damage dice ${esc(o.dice)}<input id="dp-roll" type="number" value="${roll}"></label><label>Effect<input id="dp-eff" type="number" value="${o.effect}"></label>
    <label>Linked weapons<input id="dp-count" type="number" min="1" value="${o.count}"></label><label>Armour<input id="dp-arm" type="number" value="${D.effects(bt).armour}"></label>
    <label>Sand<input id="dp-sand" type="number" value="${o.sand || 0}"></label><label>AP<input id="dp-ap" type="number" value="${o.ap || 0}"></label>
    <label>Damage multiple<input id="dp-mult" type="number" value="${o.multiple}"></label>${o.laser && bt.reflec ? '<label class="check"><input type="checkbox" id="dp-ref" checked> Reflec +3</label>' : ''}</div>
    <p id="dp-sum"></p><label class="check"><input type="checkbox" id="dp-crit"> Critical hit (Effect 6+ and damage past the armour)</label>
    ${o.ion ? '<p class="small">Ion (HG p.30): the damage comes off Power instead of Hull, until the target next acts (D3 rounds on Effect 6+).</p>' : ''}
    <div class="row end"><button class="primary" id="dp-go">Apply to ${esc(bt.name)}</button></div><div id="dp-out"></div></fieldset>`;
  const calc = () => { const v = id => +$('#' + id, m.el)?.value || 0; const d = K.damageFor({ roll: v('dp-roll'), effect: v('dp-eff'), dice, count: v('dp-count'), armour: v('dp-arm'), sand: v('dp-sand'), ap: v('dp-ap'), multiple: v('dp-mult'), laser: o.laser, reflec: !!$('#dp-ref', m.el)?.checked });
    $('#dp-sum', m.el).innerHTML = `${d.raw} − protection ${d.prot}${v('dp-mult') !== 1 ? ` × ${v('dp-mult')}` : ''} = <b>${d.damage}</b> ${o.ion ? 'Power' : 'damage'}`; return d; };
  const cb = $('#dp-crit', m.el); const auto = () => { cb.checked = (+$('#dp-eff', m.el).value || 0) >= 6 && calc().damage > 0; };
  m.el.addEventListener('input', e => { if (e.target.id?.startsWith('dp-')) { calc(); if (e.target.id !== 'dp-crit') auto(); } });
  calc(); auto();
  $('#dp-go', m.el).onclick = () => {
    const d = calc(); const c2 = get(); const t2 = K.shipById(c2, tgt.id); let lines;
    if (o.ion) { const rounds = K.applyIon(c2, t2, d.damage, +$('#dp-eff', m.el).value || 0); lines = [`${K.nameOf(t2)}: Power −${d.damage}${rounds ? ` for ${rounds} rounds` : ' until it next acts'} (ion)`]; }
    else lines = K.applyHit(c2, t2, { damage: d.damage, effect: +$('#dp-eff', m.el).value, crit: cb.checked, mount: o.mount });
    if (!lines.length) lines = ['No damage'];
    log(c2, lines.map(l => `${K.nameOf(t2)}: ${l}`)); save(c2, t2); rerender();
    $('#dp-out', m.el).innerHTML = list(lines); $('#dp-go', m.el).disabled = true;
  };
}
function launchDialog(c, att, wi, tgt, rerender) {
  const b = K.body(att); const w = b.weapons[wi]; const i = K.weaponInfo(w); const kind = i.kind; const table = kind === 'torpedo' ? K.TORPEDOES : K.MISSILES;
  const band = K.range(c, att.id, tgt.id).band;
  const m = modal(`${b.name}: launch at ${K.nameOf(tgt)}`, `<div class="grid3"><label>Type<select id="ln-type">${Object.entries(table).map(([k, d]) => `<option value="${k}" ${k === (w.ammoType || 'standard') ? 'selected' : ''}>${esc(d.name)} (Thrust ${d.thrust}, ${esc(d.damage || '–')})</option>`).join('')}</select></label>
    <label>Number<input id="ln-n" type="number" min="1" value="${Math.min(i.salvo, w.ammo ?? i.salvo)}"></label><p class="small" id="ln-ft"></p></div>
    <p class="small muted">All missiles one ship fires at one target in a round are one salvo. Launched at ${K.bandName(band)}${band <= 1 ? ': no Smart trait at Adjacent or Close' : ''}. ${w.ammo != null ? `${w.ammo} left in this mount.` : ''}</p>
    <div class="row end"><button class="primary" id="ln-go">Launch</button></div><div id="ln-out"></div>`);
  const ft = () => { const d = table[$('#ln-type', m.el).value]; const n = K.flightRounds(band, d.thrust); $('#ln-ft', m.el).textContent = n ? `Arrives in round ${c.round + n} (${n} round${n > 1 ? 's' : ''})` : 'Arrives this round'; };
  $('#ln-type', m.el).onchange = ft; ft();
  $('#ln-go', m.el).onclick = () => {
    const c2 = get(); const a2 = K.shipById(c2, att.id), t2 = K.shipById(c2, tgt.id);
    const n = Math.max(1, Math.min(+$('#ln-n', m.el).value || 1, w.ammo ?? 999));
    const s = K.launch(c2, a2, t2, { kind, type: $('#ln-type', m.el).value, count: n, wi });
    const lines = [`${b.name} launches ${n} ${K.salvoDef(s).name.toLowerCase()} ${kind === 'torpedo' ? '' : 'missile' + (n > 1 ? 's' : '')} at ${K.nameOf(t2)}: ${s.roundsLeft ? `impact in round ${c2.round + s.roundsLeft}` : 'impact this round'}`];
    // every other ship may try to detect the launch at once (Core p.172)
    for (const o of K.active(c2).filter(x => x.id !== a2.id)) {
      const ld = K.launchDetect(c2, o, s); const sd = K.crewDM(o, 'sensop', 'Electronics', 'Sensors', 'EDU'); const r = D.check(sd.dm + K.total(ld.dms) + (+K.body(o)?.sensors?.dm || 0), ld.target);
      if (r.success) s.detected[o.id] = true; lines.push(`${K.nameOf(o)} ${r.success ? 'detects' : 'misses'} the launch (2D ${r.nat}, ${r.total} vs ${ld.target}+)`);
    }
    log(c2, lines); save(c2, a2); rerender(); $('#ln-out', m.el).innerHTML = list(lines); $('#ln-go', m.el).disabled = true;
  };
}
function pdDialog(c, s, rerender) {
  const tgt = K.shipById(c, s.to); const bt = K.body(tgt);
  // the target and allies' unused laser turrets, and point-defence batteries
  const turrets = []; for (const cs of K.active(c).filter(x => x.side === tgt.side)) (K.body(cs).weapons || []).forEach((w, wi) => { const i = K.weaponInfo(w); if (i.laser && i.mount === 'turret' && !cs.fired.includes(wi) && !['disabled', 'destroyed'].includes(D.weaponState(K.body(cs), wi)) && (cs.id === tgt.id || K.range(c, cs.id, tgt.id).band <= 1)) turrets.push({ cs, wi, w }); });
  const pds = (bt.pd || []).map((p, k) => ({ ...p, k })).filter(p => !(s.pdDone || []).includes('b' + p.k));
  const m = modal(`Point defence against ${s.count} ${K.salvoDef(s).name}`, `<p class="small">Each laser turret not used to attack makes a Gunner (turret) check; Effect missiles are removed (torpedoes: half the Effect). A double turret DM+1, triple DM+2. Point-defence batteries remove their Intercept (HG p.40).</p>
    ${turrets.map((t, k) => `<div class="row wrap"><span>${esc(K.nameOf(t.cs))}: ${esc(t.w.name)} ×${t.w.count || 1}</span><button class="small" data-pdk="${k}">Gunner check</button></div>`).join('') || '<p class="muted">No unused laser turret.</p>'}
    ${pds.map(p => `<div class="row wrap"><span>${esc(p.name || 'Point-defence battery')} (Intercept ${esc(p.intercept)})</span><button class="small" data-pdb="${p.k}">Intercept</button></div>`).join('')}
    <div class="row wrap"><label class="inline">Remove missiles by hand <input id="pd-n" class="short" type="number" min="0" value="0"></label><button class="ghost" id="pd-hand">Remove</button></div><div id="pd-out"></div>`);
  const out = []; const show = () => { $('#pd-out', m.el).innerHTML = list(out) + `<p>Missiles left: <b>${K.arriving(get()).find(x => x.id === s.id)?.count ?? 0}</b></p>`; };
  m.el.addEventListener('click', e => {
    const k = e.target.dataset.pdk, bk = e.target.dataset.pdb; if (k == null && bk == null && e.target.id !== 'pd-hand') return;
    const c2 = get(); const s2 = c2.salvoes.find(x => x.id === s.id); if (!s2) return;
    if (k != null) { const t = turrets[+k]; const cs2 = K.shipById(c2, t.cs.id); const g = K.crewDM(cs2, 'gunner', 'Gunner', 'Turret', 'DEX', t.w.gunner || null); const pd = K.pdDMs(s2, +t.w.count || 1);
      const r = D.check(g.dm + K.total(pd), 8); const n = K.pointDefence(s2, r.effect); cs2.fired.push(t.wi);
      out.push(`${K.nameOf(cs2)} ${t.w.name}: 2D ${r.nat} ${sgn(g.dm + K.total(pd))} = ${r.total}, ${r.success ? `Effect ${r.effect}: ${n} removed` : 'none removed'}`); e.target.disabled = true; save(c2, cs2); }
    if (bk != null) { const p = bt.pd[+bk]; const n = K.intercept(s2, D.roll(p.intercept || '2D')); s2.pdDone = [...(s2.pdDone || []), 'b' + bk]; out.push(`${p.name || 'Battery'} intercepts ${n}`); e.target.disabled = true; save(c2); }
    if (e.target.id === 'pd-hand') { const n = K.intercept(s2, +$('#pd-n', m.el).value); out.push(`${n} removed by hand`); save(c2); }
    log(c2, out.at(-1)); if (s2.count <= 0) { s2.done = true; out.push('The salvo is destroyed'); save(c2); } show(); rerender();
  });
  show();
}
function salvoAttackDialog(c, s, rerender) {
  const tgt = K.shipById(c, s.to); const bt = K.body(tgt); const def = K.salvoDef(s); const evade = K.evasionLeft(tgt) > 0;
  const m = modal(`${def.name} salvo at ${bt.name}`, `<p class="small">2D + 1 per missile + Smart + Launch Solution; no Gunner or range DMs (Core p.173). Damage: one missile's damage − armour, × Effect (at most the missiles left).${def.note ? ' ' + esc(def.note) + '.' : ''}</p>
    ${dmRows(K.salvoDMs(c, s), 'sa')}${evade ? `<label class="check"><input type="checkbox" id="sa-ev"> Evasive Action: spend 1 of ${K.evasionLeft(tgt)} Thrust, DM ${sgn(K.evadeDM(tgt))}</label>` : ''}${otherDM('sa')}
    <div class="row end"><button class="primary" id="sa-go">Roll attack</button></div><div id="sa-out"></div>`);
  $('#sa-go', m.el).onclick = () => {
    const c2 = get(); const s2 = c2.salvoes.find(x => x.id === s.id); const t2 = K.shipById(c2, s.to); const b2 = K.body(t2);
    let dm = dmSum(m.el, 'sa'); if ($('#sa-ev', m.el)?.checked) { dm += K.evadeDM(t2); t2.evasionUsed = (+t2.evasionUsed || 0) + 1; }
    const r = D.check(dm, 8); const lines = [`${def.name} salvo (${s2.count}) at ${b2.name}: 2D ${r.nat} ${sgn(dm)} = ${r.total}, ${r.success ? 'hit, Effect ' + r.effect : 'miss'}`];
    if (r.success) {
      const one = def.damage ? D.roll(def.damage) : 0; const sd = K.salvoDamage(s2, { roll: one, effect: r.effect, armour: D.effects(b2).armour });
      if (def.ion) { const amt = K.ionLoss(def, sd.times); t2.ion.push({ amount: amt, until: c2.round + r.effect }); lines.push(`Ion: Power −${amt} for ${r.effect} rounds`); }
      else if (def.damage) { lines.push(`Damage ${def.damage} ${one} − armour ${sd.prot}, × ${sd.times} = ${sd.damage}`); lines.push(...K.applyHit(c2, t2, { damage: sd.damage, effect: r.effect, mount: '' }).map(l => `${b2.name}: ${l}`)); }
      if (def.note && !def.ion) lines.push(def.note);
    }
    s2.done = true; log(c2, lines); save(c2, t2); rerender();
    $('#sa-out', m.el).innerHTML = rollLine(r, 'Salvo') + list(lines); $('#sa-go', m.el).disabled = true;
  };
}
function dogfightDialog(c, a, b, rerender) {
  const m = modal(`Dogfight: ${K.nameOf(a)} and ${K.nameOf(b)}`, `<p class="small">Opposed Pilot checks (Core p.174; HG p.103-104). The winner adds DM+2 to its attacks on the other this round and the loser DM−2; a draw allows no fixed-mount fire. The last round's winner adds its margin. Ships outside firing in take DM−4.</p>
    <div class="grid2"><div><h4>${esc(K.nameOf(a))}</h4><label class="inline">Thrust committed <input id="df-ta" class="short" type="number" min="0" value="0"></label><div id="df-a"></div></div>
    <div><h4>${esc(K.nameOf(b))}</h4><label class="inline">Thrust committed <input id="df-tb" class="short" type="number" min="0" value="0"></label><div id="df-b"></div></div></div>
    <div class="row end"><button class="primary" id="df-go">Roll both</button></div><div id="df-out"></div>`, { wide: true });
  const draw = () => { $('#df-a', m.el).innerHTML = dmRows(K.dogfightDMs(c, a, b, { committed: +$('#df-ta', m.el).value || 0 }), 'dfa'); $('#df-b', m.el).innerHTML = dmRows(K.dogfightDMs(c, b, a, { committed: +$('#df-tb', m.el).value || 0 }), 'dfb'); };
  m.el.addEventListener('input', e => { if (e.target.id === 'df-ta' || e.target.id === 'df-tb') draw(); }); draw();
  $('#df-go', m.el).onclick = () => {
    const ra = D.check(dmSum(m.el, 'dfa'), 8), rb = D.check(dmSum(m.el, 'dfb'), 8); const c2 = get();
    const diff = ra.effect - rb.effect; const winner = diff > 0 ? a.id : diff < 0 ? b.id : 'draw';
    c2.dogfights[K.pairKey(a.id, b.id)] = { winner, margin: Math.abs(diff), round: c2.round };
    const line = `Dogfight: ${K.nameOf(a)} ${ra.total} (Effect ${sgn(ra.effect)}) against ${K.nameOf(b)} ${rb.total} (Effect ${sgn(rb.effect)}): ${winner === 'draw' ? 'drawn' : (winner === a.id ? K.nameOf(a) : K.nameOf(b)) + ' wins by ' + Math.abs(diff)}`;
    log(c2, line); save(c2); rerender(); $('#df-out', m.el).innerHTML = rollLine(ra, K.nameOf(a)) + rollLine(rb, K.nameOf(b)) + list([line]); $('#df-go', m.el).disabled = true;
  };
}
function boardDialog(c, x, rerender) {
  const m = modal(`Boarding: ${K.nameOf(K.shipById(c, x.att))} against ${K.nameOf(K.shipById(c, x.def))}`, `<p class="small">Core p.175: both sides roll 2D + DMs; attacker minus defender gives the result. HG p.125-134 adds tumbling, forced entry and fighting aboard: use the normal combat tools for those.</p>
    <div class="grid2">${['att', 'def'].map(side => `<div><h4>${side === 'att' ? 'Attackers' : 'Defenders'}</h4>${K.BOARDING_DMS.filter(([k]) => !(side === 'att' && k === 'nomarines')).map(([k, n, v]) => `<label class="check"><input type="checkbox" id="bd-${side}-${k}" data-dmv="${v}" ${(k === 'ahead' && x.ahead === (side === 'att' ? 'attacker' : 'defender')) || (k === 'counter' && x.counter && side === 'att') ? 'checked' : ''}> ${esc(n)} <b>${sgn(v)}</b></label>`).join('')}${otherDM('bd-' + side)}</div>`).join('')}</div>
    <div class="row end"><button class="primary" id="bd-go">Roll both</button></div><div id="bd-out"></div>`, { wide: true });
  $('#bd-go', m.el).onclick = () => {
    const ad = dmSum(m.el, 'bd-att'), dd = dmSum(m.el, 'bd-def'); const na = D.roll('2D'), nd = D.roll('2D'); const diff = (na + ad) - (nd + dd);
    const res = K.boardingResult(diff); const c2 = get(); const x2 = c2.boarding.find(y => y.id === x.id); const def = K.shipById(c2, x.def);
    const lines = [`Boarding: attackers 2D ${na} ${sgn(ad)} = ${na + ad}, defenders 2D ${nd} ${sgn(dd)} = ${nd + dd}; ${sgn(diff)}: ${res.text}`];
    if (res.hull) { const n = D.roll('2D'); lines.push(...K.applyHit(c2, def, { damage: n }).map(l => `${K.nameOf(def)}: ${l}`)); }
    if (res.key === 'continues') { x2.at = c2.round + D.roll('1D'); x2.ahead = res.ahead; lines.push(`Fighting continues: resolve again in round ${x2.at}`); }
    else if (res.key === 'success') { lines.push(...K.applyHit(c2, def, { damage: D.roll('1D') }).map(l => `${K.nameOf(def)}: ${l} (ignores armour)`)); x2.state = 'done'; const t = D.roll('2D'); c2.timers.push({ id: K.uid(), label: `${K.nameOf(def)} is under the boarders' control`, ship: def.id, at: c2.round + t }); lines.push(`Control after ${t} rounds`); }
    else if (res.key === 'control') { def.status = 'boarded'; x2.state = 'done'; }
    else if (res.key === 'routed') { x2.state = 'done'; lines.push('The defenders may counter-board (start a boarding the other way; tick Counter-boarding)'); }
    else x2.state = 'done';
    log(c2, lines); save(c2, def); rerender(); $('#bd-out', m.el).innerHTML = list(lines); $('#bd-go', m.el).disabled = true;
  };
}
// The actions step
function doAction(c, cs, duty, key, rerender, shipCtx) {
  const b = K.body(cs); const nm = b.name; const en = K.enemies(c, cs);
  const done = (label, extra = {}) => { const c2 = get(); const x = K.shipById(c2, cs.id); x.acted[duty] = label; Object.assign(x, extra); save(c2, x); rerender(); return x; };
  const pick = (opts, title, go) => { if (!opts.length) { toast('Nothing to choose'); return; } if (opts.length === 1) return go(opts[0][0]); const m = modal(title, opts.map(([v, n]) => `<button class="ghost" data-pk="${esc(v)}">${esc(n)}</button>`).join(' ')); m.el.addEventListener('click', e => { const v = e.target.dataset.pk; if (v != null) { m.close(); go(v); } }); };
  const crew = (sk, spec, ch, id) => K.crewDM(cs, duty, sk, spec, ch, id).parts;
  if (key === 'reassign') { log(c, `${nm}: ${K.DUTIES[duty]} reassigns (new duty from next round)`, false); done('Reassigned'); return; }
  if (key === 'lead') return checkDialog({ title: `${nm}: Improve Initiative`, intro: 'Leadership check; its Effect, even negative, is added to next round\'s Initiative (Core p.171).', parts: crew('Leadership', '', 'SOC'), who: { cs, parts: id => crew('Leadership', '', 'SOC', id) },
    onResult: r => { done(`Leadership ${sgn(r.effect)}`, { initBonusNext: r.effect }); const l = `${nm}: Leadership Effect ${sgn(r.effect)} to next round's Initiative`; log(get(), l, false); save(get()); return [l]; } });
  if (key === 'overDrive' || key === 'overPlant') { const kind = key === 'overDrive' ? 'drive' : 'plant';
    return checkDialog({ title: `${nm}: Overload ${kind === 'drive' ? 'Drive' : 'Plant'}`, intro: `Difficult (10+) Engineer (${kind === 'drive' ? 'm-drive' : 'power'}), INT. Success: ${kind === 'drive' ? '+1 Thrust' : '+10% Power'} next round. Effect −6 or worse: a Severity 1 critical hit to the ${kind === 'drive' ? 'M-Drive' : 'Power Plant'}.`, target: 10,
      parts: [...crew('Engineer', kind === 'drive' ? 'M-drive' : 'Power', 'INT'), ...K.overloadDMs(cs, kind)], who: { cs, parts: id => [...crew('Engineer', kind === 'drive' ? 'M-drive' : 'Power', 'INT', id), ...K.overloadDMs(cs, kind)] },
      onResult: r => { const c2 = get(); const x = K.shipById(c2, cs.id); const l = K.overloadResult(x, kind, r); x.acted[duty] = r.success ? 'Overloaded' : 'Overload failed'; log(c2, l, false); save(c2, x); rerender(); return l; } }); }
  if (key === 'offline') { log(c, `${nm}: Engineer takes a system offline (Engineer (power), 1 round, EDU; frees its Power from next round)`, false); done('Offline'); return; }
  if (key === 'repair') { const hs = D.hits(b).filter(D.canJury);
    if (!hs.length) { toast('No critical hit that can be jury-rigged'); return; }
    return pick(hs.map(h => [h.id, `${h.loc} ${h.sev}`]), 'Jury-rig which hit?', id => { const h = D.hits(b).find(x => x.id === id);
      DU.openJury(b, h, (s2) => { const c2 = get(); const x = K.shipById(c2, cs.id); if (!x.shipId) x.npc = s2; x.acted[duty] = 'Repair System'; save(c2, x); }, rerender); }); }
  if (key === 'jump') { const no = D.refusal(b, 'jump'); if (no) { toast(no); return; }
    if (cs.shipId && opts().jumpVariance) { toast('Opening the jump sequence: both checks one level harder in combat'); shipCtx.jump(b); done('Jump'); return; }
    return checkDialog({ title: `${nm}: jump in combat`, intro: 'Engineer (j-drive), one level harder than usual: Routine (6+), 1D minutes (Core p.171). Also needs a plotted jump (Astrogation, one level harder). Success: the ship leaves the combat.', target: 6,
      parts: [...crew('Engineer', 'J-drive', 'EDU'), ...D.rollExtra(b, 'jump')], who: { cs, parts: id => crew('Engineer', 'J-drive', 'EDU', id) },
      onResult: r => { const x = done(r.success ? 'Jumped' : 'Jump failed'); if (r.success) { const c2 = get(); K.shipById(c2, cs.id).status = 'jumped'; save(c2); rerender(); } const l = `${nm}: ${r.success ? 'jumps out of the combat' : 'jump failed' + (r.effect <= -6 ? ' (misjump risk)' : '')}`; log(get(), l, false); save(get()); return [l]; } }); }
  if (key === 'reload') { const ws = (b.weapons || []).map((w, i) => [w, i]).filter(([w]) => K.weaponInfo(w).ammoMax);
    return pick(ws.map(([w, i]) => [String(i), `${w.name} (${w.ammo ?? 0}/${w.ammoMax ?? K.weaponInfo(w).ammoMax})`]), 'Reload which weapon?', v => { const c2 = get(); const x = K.shipById(c2, cs.id); const w = K.body(x).weapons[+v]; const mx = +w.ammoMax || K.weaponInfo(w).ammoMax; w.ammo = mx; x.reloading.push(+v); x.acted[duty] = `Reloaded ${w.name}`; log(c2, `${nm}: reloads ${w.name} (it can't attack this round)`, false); save(c2, x); rerender(); }); }
  const sens = (id, ch = 'INT', spec = 'Sensors') => [...K.crewDM(cs, 'sensop', 'Electronics', spec, ch, id).parts, ...(+b.sensors?.dm ? [[`${b.sensors.type || 'Sensors'} suite`, +b.sensors.dm]] : []), ...(D.effects(b).sensorsDM ? [['Sensors critical hit', D.effects(b).sensorsDM]] : [])];
  if (key === 'lock') return pick(en.filter(e => K.canSee(cs, e) && !cs.locks.includes(e.id)).map(e => [e.id, K.nameOf(e)]), 'Lock onto which ship?', tid => checkDialog({ title: `${nm}: sensor lock on ${K.nameOf(K.shipById(c, tid))}`, intro: 'Electronics (sensors) check: DM+2 to this ship\'s attacks on the target until the lock is broken (Core p.172).', parts: sens(null), who: { cs, parts: id => sens(id) },
    onResult: r => { const c2 = get(); const x = K.shipById(c2, cs.id); if (r.success) x.locks.push(tid); x.acted[duty] = r.success ? 'Sensor lock' : 'Lock failed'; const l = `${nm}: ${r.success ? 'locks onto' : 'fails to lock onto'} ${K.nameOf(K.shipById(c2, tid))}`; log(c2, l, false); save(c2); rerender(); return [l]; } }));
  if (key === 'breakLock') { const holders = en.filter(e => e.locks.includes(cs.id));
    return pick(holders.map(e => [e.id, K.nameOf(e)]), 'Break whose lock?', tid => { const h = K.shipById(c, tid);
      const opp = K.crewDM(h, 'sensop', 'Electronics', 'Sensors', 'INT'); const or = D.check(opp.dm + (+K.body(h).sensors?.dm || 0), 8);
      checkDialog({ title: `${nm}: break ${K.nameOf(h)}'s lock`, intro: `Opposed Electronics (sensors). ${K.nameOf(h)} rolled ${or.total} (Effect ${sgn(or.effect)}); beat that Effect.`, parts: [...sens(null), ...(software(b, 'Electronic Warfare') ? [[`Electronic Warfare/${software(b, 'Electronic Warfare')}`, software(b, 'Electronic Warfare')]] : [])],
        onResult: r => { const c2 = get(); const ok = r.effect > or.effect; if (ok) K.shipById(c2, tid).locks = K.shipById(c2, tid).locks.filter(x => x !== cs.id); K.shipById(c2, cs.id).acted[duty] = ok ? 'Lock broken' : 'EW failed'; const l = `${nm}: ${ok ? 'breaks' : 'fails to break'} ${K.nameOf(h)}'s sensor lock (${r.effect} against ${or.effect})`; log(c2, l, false); save(c2); rerender(); return [l]; } }); }); }
  if (key === 'jam') return pick(en.map(e => [e.id, K.nameOf(e)]), 'Jam whose comms?', tid => checkDialog({ title: `${nm}: jam ${K.nameOf(K.shipById(c, tid))}`, intro: 'Opposed Electronics (comms); the referee decides what jammed comms cost the target (Core p.172).', parts: sens(null, 'INT', 'Comms'),
    onResult: r => { const l = `${nm}: jams ${K.nameOf(K.shipById(c, tid))}'s comms, Effect ${sgn(r.effect)} (opposed)`; done('Jamming'); log(get(), l, false); save(get()); return [l]; } }));
  if (key === 'ewSalvo') { const ss = K.inFlight(c).concat(K.arriving(c)).filter(s => K.shipById(c, s.to)?.side === cs.side && s.detected[cs.id] && !s.ew?.[c.round]);
    return pick(ss.map(s => [s.id, `${s.count} ${K.salvoDef(s).name} at ${K.nameOf(K.shipById(c, s.to))}`]), 'Jam which salvo?', sid => checkDialog({ title: `${nm}: electronic warfare against a salvo`, intro: 'Difficult (10+) Electronics (sensors): Effect missiles removed; once per salvo a round (Core p.173).', target: 10,
      parts: [...sens(null), ...(software(b, 'Electronic Warfare') ? [[`Electronic Warfare/${software(b, 'Electronic Warfare')}`, software(b, 'Electronic Warfare')]] : [])],
      onResult: r => { const c2 = get(); const s2 = c2.salvoes.find(x => x.id === sid); s2.ew = { ...(s2.ew || {}), [c2.round]: true }; const n = K.ewSalvo(s2, r.effect); if (s2.count <= 0) s2.done = true; K.shipById(c2, cs.id).acted[duty] = `EW: ${n} removed`; const l = `${nm}: electronic warfare removes ${n} from the salvo (${s2.count} left)`; log(c2, l, false); save(c2); rerender(); return [l]; } })); }
  if (key === 'detect') return pick(en.map(e => [e.id, `${K.nameOf(e)}${K.canSee(cs, e) ? ' (has a fix)' : ''}`]), 'Detect which ship?', tid => { done('Sensors'); detectDialog(get(), K.shipById(get(), cs.id), K.shipById(get(), tid), rerender); });
  if (key === 'detectSalvo') { const ss = c.salvoes.filter(s => !s.done && !s.detected[cs.id]);
    return pick(ss.map(s => [s.id, `${s.count} ${K.salvoDef(s).name} from ${K.nameOf(K.shipById(c, s.from))}`]), 'Look for which salvo?', sid => { const s = c.salvoes.find(x => x.id === sid);
      checkDialog({ title: `${nm}: detect a salvo`, intro: 'Average (8+) Electronics (sensors) for a salvo not yet detected (Core p.172).', parts: [...sens(null), ...K.launchDetect(c, cs, s).dms], target: 8,
        onResult: r => { const c2 = get(); const s2 = c2.salvoes.find(x => x.id === sid); if (r.success) s2.detected[cs.id] = true; K.shipById(c2, cs.id).acted[duty] = r.success ? 'Salvo detected' : 'Salvo not found'; save(c2); rerender(); return [`${nm} ${r.success ? 'detects' : 'does not find'} the salvo`]; } }); }); }
  if (key === 'board') { const adj = en.filter(e => K.range(c, cs.id, e.id).band === 0);
    if (!adj.length) { toast('Boarding needs an enemy at Adjacent range'); return; }
    return pick(adj.map(e => [e.id, K.nameOf(e)]), 'Board which ship?', tid => startBoarding(c, cs, K.shipById(c, tid), rerender, duty)); }
}
const software = (b, n) => K.software(b, n);
function startBoarding(c, att, def, rerender, duty = 'marine') {
  const c2 = get(); const t = D.roll('2D');
  c2.boarding.push({ id: K.uid(), att: att.id, def: def.id, at: c2.round + t, ahead: null, state: 'fighting', counter: false });
  K.shipById(c2, att.id).acted[duty] = 'Boarding';
  log(c2, `${K.nameOf(att)} starts boarding ${K.nameOf(def)}: resolved after ${t} rounds, in round ${c2.round + t} (Core p.175)`); save(c2); rerender();
}
function endDialog(c, rerender, addLedger) {
  const rows = c.ships.filter(cs => K.body(cs)).map(cs => { const b = K.body(cs); const sp = K.spentCost(c, cs); const tot = sp.reduce((t, x) => t + x.cr, 0);
    return `<tr><td><b>${esc(b.name)}</b>${cs.shipId ? '' : ' (NPC)'}</td><td>${esc(cs.status)}</td><td>Hull ${esc(b.hull.cur)}/${esc(b.hull.max)}${D.hits(b).length ? ' · ' + D.hits(b).map(h => `${h.loc} ${h.sev}`).join(', ') : ''}</td>
      <td>${sp.map(x => esc(x.desc)).join(', ') || '–'}${cs.shipId && tot ? `<label class="check small"><input type="checkbox" data-led="${cs.id}" checked> Ledger: ${cr(-tot)} to refill</label>` : ''}</td>
      <td>${cs.shipId ? '' : `<label class="check small"><input type="checkbox" data-keep="${cs.id}"> Save as a ship</label>`}</td></tr>`; }).join('');
  const m = modal('End combat', `<p class="small">Hull, critical hits, fuel and ammunition of saved ships are already on their records. Refill costs: missiles and torpedoes at High Guard prices (p.36, p.39), sand at Cr1,250 a canister (p.38).</p>
    <table class="stack"><thead><tr><th>Ship</th><th>Status</th><th>State</th><th>Spent</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    <div class="row end"><button class="primary" id="ed-go">End combat</button></div>`, { wide: true });
  $('#ed-go', m.el).onclick = () => {
    const c2 = get();
    for (const el of m.el.querySelectorAll('[data-led]:checked')) { const cs = K.shipById(c2, el.dataset.led); const b = K.body(cs); for (const x of K.spentCost(c2, cs)) addLedger(b, `${c2.name}: ${x.desc} used`, -x.cr); store.put('ships', b, 0); }
    for (const el of m.el.querySelectorAll('[data-keep]:checked')) { const cs = K.shipById(c2, el.dataset.keep); const s = store.thaw(cs.npc); s.id = store.uid(); s.cls = s.cls || 'Prize'; s.crew = []; s.finance = { funds: 0 }; s.notes = `Taken in ${c2.name}`; store.put('ships', s, 0); cs.savedAs = s.id; }
    { const mine = c2.ships.find(cs => cs.shipId); if (mine) LG.chronicle('combat', `Combat ended after ${c2.round || 0} round${c2.round === 1 ? '' : 's'}: ${c2.ships.map(cs => `${K.nameOf(cs)} ${cs.status}${K.body(cs) ? ` (hull ${K.body(cs).hull.cur}/${K.body(cs).hull.max})` : ''}`).join(', ')}.`, { shipId: mine.shipId, ref: { coll: 'combats', id: c2.id }, data: { rounds: c2.round || 0 } }); }
    c2.step = 'ended'; c2.endedAt = now(); log(c2, 'Combat ended', false); save(c2); m.close(); rerender();
  };
}

// ---------- events (called from ship.js) ----------
export async function click(b, ctx) {
  const a = b.dataset.cb; const { rerender } = ctx;
  if (a === 'drw') { ui.drawer = b.dataset.k; rerender(); SB.focusDrawer(); return; }
  if (a === 'drwclose') { ui.drawer = null; rerender(); return; }
  if (['close', 'open', 'start', 'end', 'next', 'delcombat'].includes(a) || (a === 'rmship' && ui.drawer?.startsWith('ship:'))) ui.drawer = null;
  if (a === 'start') { startWith(ctx.shipId()); rerender(); return; }
  if (a === 'open') { open = b.dataset.id; rerender(); return; }
  if (a === 'close') { open = ''; rerender(); return; }
  if (a === 'export') { const c = store.get('combats', b.dataset.id); if (!c) return; const txt = `${c.name}\n${c.log.map(l => `R${l.r} ${l.s}: ${l.t}`).join('\n')}\n`; saveFile(`${c.name.replace(/[^\w-]+/g, '_')}.txt`, new Blob([txt], { type: 'text/plain' })); return; }
  if (a === 'delcombat') { if (await confirmBox('Delete this combat and its log? Ships keep their damage.')) { store.del('combats', b.dataset.id); if (open === b.dataset.id) open = ''; rerender(); } return; }
  const c = get(); if (!c) return;
  const cs = b.dataset.ship ? K.shipById(c, b.dataset.ship) : null; const tg = b.dataset.tgt ? K.shipById(c, b.dataset.tgt) : null;
  if (a === 'addsaved') { const s = store.get('ships', $('#cb-addsel').value); if (!s) return; const x = K.addSaved(c, s, $('#cb-addside').value); log(c, `${s.name} joins on side ${x.side}`, false); save(c, x); rerender(); return; }
  if (a === 'npcform') return npcForm(c, rerender);
  if (a === 'rmship') { c.ships = c.ships.filter(x => x.id !== b.dataset.ship); save(c); rerender(); return; }
  if (a === 'init1' && cs) { const r = K.rollInit(cs); log(c, `${K.nameOf(cs)}: Initiative 2D ${r.nat} → ${r.total}`); save(c); rerender(); return; }
  if (a === 'initall') { for (const x of c.ships.filter(x => K.body(x))) { const r = K.rollInit(x); log(c, `${K.nameOf(x)}: Initiative 2D ${r.nat} → ${r.total}`); } save(c); rerender(); return; }
  if (a === 'seeall') { for (const x of c.ships) for (const y of c.ships) if (x.side !== y.side) x.detected[y.id] = true; log(c, 'Every ship has a fix on every enemy', false); save(c); rerender(); return; }
  if (a === 'detectall') {
    const lines = [];
    for (const x of c.ships.filter(x => K.body(x))) for (const y of c.ships.filter(y => K.body(y) && y.side !== x.side)) {
      const parts = [...K.crewDM(x, 'sensop', 'Electronics', 'Sensors', 'EDU').parts, ...K.detectDMs(c, x, y)]; const r = D.check(K.total(parts), 8);
      if (r.success) x.detected[y.id] = true; else delete x.detected[y.id];
      lines.push(`${K.nameOf(x)} → ${K.nameOf(y)}: 2D ${r.nat} ${sgn(K.total(parts))} = ${r.total}, ${r.success ? 'fix' : 'no fix'}${r.effect <= -6 ? ' (not noticed)' : ''}`);
    }
    log(c, lines); save(c); rerender(); modal('Detection', list(lines)); return;
  }
  if (a === 'detect' && cs && tg) return detectDialog(c, cs, tg, rerender);
  if (a === 'dogfight' && cs && tg) return dogfightDialog(c, cs, tg, rerender);
  if (a === 'board' && cs && tg) { if (c.step === 'actions' || await confirmBox('Boarding actions are normally started by marines in the actions step. Start one now?', 'Start')) startBoarding(c, cs, tg, rerender); return; }
  if (a === 'boardroll') { const x = c.boarding.find(y => y.id === b.dataset.id); if (x) boardDialog(c, x, rerender); return; }
  if (a === 'boardstop') { const x = c.boarding.find(y => y.id === b.dataset.id); if (x) { x.state = 'done'; log(c, 'Boarding action called off', false); save(c); rerender(); } return; }
  if (a === 'rmtimer') { c.timers = c.timers.filter(t => t.id !== b.dataset.id); save(c); rerender(); return; }
  if (a === 'addtimer') { const n = Math.max(1, +$('#cb-tr').value || 1); c.timers.push({ id: K.uid(), label: $('#cb-tl').value || 'Timer', at: c.round + n }); save(c); rerender(); return; }
  if (a === 'dmg' && cs) { const bd = K.body(cs); DU.action({ dataset: { dm: 'damage' } }, bd, (s2) => { const c2 = get(); const x = K.shipById(c2, cs.id); if (x.shipId) store.put('ships', s2, 0); else x.npc = s2; save(c2); }, rerender); return; }
  if (a === 'aidroll' && cs) return checkDialog({ title: `${K.nameOf(cs)}: aid gunners`, intro: 'Pilot check; its Effect starts a task chain for this ship\'s gunners this round (Core p.166, p.64).', parts: [...K.crewDM(cs, 'pilot', 'Pilot', 'Spacecraft', 'DEX').parts, ...D.rollExtra(K.body(cs), 'pilot')],
    onResult: r => { const c2 = get(); const x = K.shipById(c2, cs.id); x.aidDM = K.chainDM(r.effect); const l = `${K.nameOf(x)}: aid gunners, Effect ${sgn(r.effect)}: DM ${sgn(x.aidDM)} to its attacks this round`; log(c2, l, false); save(c2); rerender(); return [l]; } });
  if (a === 'dockroll' && cs) return checkDialog({ title: `${K.nameOf(cs)}: docking`, intro: 'Pilot check; if the other ship doesn\'t want it, it is opposed and the docking ship takes DM−2 (Core p.166). Success brings the pair to Adjacent.', parts: [...K.crewDM(cs, 'pilot', 'Pilot', 'Spacecraft', 'DEX').parts, ...D.rollExtra(K.body(cs), 'pilot')],
    onResult: r => [`${K.nameOf(cs)}: docking ${r.success ? 'succeeds: set the pair to Adjacent' : 'fails'}`] });
  if (a === 'fire' || a === 'launch') {
    const wi = +b.dataset.w; const tsel = $(`#cb-tg-${cs.id}-${wi}`, b.closest('.b-ph, .b-dk') || document); const t = tsel && K.shipById(c, tsel.value); if (!t) { toast('Choose a detected target'); return; }
    const p = K.weaponProblem(c, cs, wi, t); if (p) { toast(p); return; }
    return a === 'fire' ? attackDialog(c, cs, wi, t, rerender) : launchDialog(c, cs, wi, t, rerender);
  }
  if (a === 'pd') { const s = c.salvoes.find(x => x.id === b.dataset.salvo); if (s) pdDialog(c, s, rerender); return; }
  if (a === 'salvoatk') { const s = c.salvoes.find(x => x.id === b.dataset.salvo); if (s) salvoAttackDialog(c, s, rerender); return; }
  if (a === 'act' && cs) { const key = $(`#ac-${cs.id}-${b.dataset.duty}`, b.closest('.b-ph, .b-dk') || document)?.value; if (cs.surprised && c.round === 1) { toast('Surprised: no actions in round 1'); return; } return doAction(c, cs, b.dataset.duty, key, rerender, ctx); }
  if (a === 'end') return endDialog(c, rerender, ctx.addLedger);
  if (a === 'next') return nextStep(c, rerender);
}
function nextStep(c, rerender) {
  if (c.step === 'setup') {
    if (K.sideNames(c).length < 2) { toast('Add ships on at least two sides'); return; }
    for (const x of c.ships.filter(x => K.body(x) && x.init == null)) { const r = K.rollInit(x); log(c, `${K.nameOf(x)}: Initiative 2D ${r.nat} → ${r.total}`); }
    c.round = 1; c.step = 'manoeuvre'; c.startedAt = now();
    { const mine = c.ships.find(cs => cs.shipId); const others = c.ships.filter(cs => cs !== mine).map(cs => K.nameOf(cs)); if (mine) LG.chronicle('combat', `${K.nameOf(mine)} engaged ${others.join(', ') || 'an enemy'}${c.ranges ? '' : ''}.`, { shipId: mine.shipId, ref: { coll: 'combats', id: c.id } }); } log(c, 'Round 1: manoeuvre step', false); save(c); rerender(); return;
  }
  if (c.step === 'manoeuvre') {
    const over = K.active(c).filter(x => K.thrustSpent(x) > K.thrustNow(x)); if (over.length) { toast(`${K.nameOf(over[0])} has spent more Thrust than it has`); return; }
    const lines = K.resolveMovement(c); log(c, lines.length ? lines : ['No range changes'], false);
    const df = K.dogfightOffer(c); if (df.length) log(c, `At Close or Adjacent: ${df.map(([a, b]) => `${K.nameOf(a)} and ${K.nameOf(b)}`).join('; ')} may dogfight (Core p.174)`, false);
    c.step = 'attack'; save(c); rerender(); return;
  }
  if (c.step === 'attack') {
    const left = K.arriving(c); if (left.length) for (const s of left) { s.done = true; log(c, `${K.salvoDef(s).name} salvo at ${K.nameOf(K.shipById(c, s.to))} not resolved: removed`, false); }
    c.step = 'actions'; save(c); rerender(); return;
  }
  if (c.step === 'actions') {
    const { log: lines, hours } = K.endRound(c); log(c, lines, false);
    if (c.clock && hours > 0) advance(hours, `space combat (${c.name})`);
    for (const t of c.timers.filter(t => t.done && !t.told)) { t.told = true; toast(t.label); }
    saveAll(c); rerender();
  }
}
export function change(el) {
  const c = get(); if (!c) return false; const k = el.dataset.ck; if (!k) return false;
  const cs = el.dataset.ship ? K.shipById(c, el.dataset.ship) : null;
  if (k === 'name') c.name = el.value;
  else if (k === 'clock') c.clock = el.checked;
  else if (k === 'band') { const r = c.ranges[el.dataset.pair] || (c.ranges[el.dataset.pair] = { band: 5, progress: 0 }); r.band = +el.value; r.progress = 0; log(c, `Range set by hand: ${el.dataset.pair.split('|').map(id => K.nameOf(K.shipById(c, id))).join(' and ')} at ${K.bandName(r.band)}`, false); }
  else if (cs && k === 'move') cs.alloc.moves[el.dataset.tgt] = +el.value || 0;
  else if (cs && (k === 'aid' || k === 'dock')) { cs.alloc[k] = el.checked; if (k === 'aid' && !el.checked) cs.aidDM = null; }
  else if (cs && k === 'pilotFires') cs.pilotFires = el.checked;
  else if (cs && k === 'surprised') cs.surprised = el.checked;
  else if (cs && k === 'status') cs.status = el.value;
  else if (cs && k === 'side') cs.side = el.value;
  else if (cs && ['init', 'tactics', 'npcSkill'].includes(k)) cs[k] = el.value === '' ? null : +el.value;
  else return false;
  save(c); return true;
}
