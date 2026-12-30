// The Initiative tab of the Crew view (Core p.73-75; app/docs/26-play-aids.md §2). Rules are in initiative.js.
import * as store from './store.js';
import * as IN from './initiative.js';
import { $, esc, sgn, modal, toast, confirmBox, logRoll, openRoll, diceHTML } from './ui.js';
import { charDM } from './rules.js';
import { curScore, effective } from './crew.js';
import * as SB from './sheet-ui.js';

const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const pcs = () => store.all('chars').filter(c => c.creation?.status !== 'draft').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
// The characteristic a row uses now: a linked character's current score (damage counted), else the typed one
const scoreOf = (r, k = r.use) => { const ch = r.charId && store.get('chars', r.charId); return ch ? curScore(ch, k) : k === 'INT' ? r.int : r.dex; };
const dexOf = r => scoreOf(r, 'DEX');
// Option B (spec 27): a combatant's drawer and the ambush and Tactics drawer. They use data-in attributes, because the Crew page has drawers of its own.
const ui = { drawer: null };
const own = h => h.replace(/data-drawer-close(="")?/g, 'data-in="close"');

const stateOf = (f, r) => r.out ? ['out', 'Out of the fight'] : f.active && f.current === r.id ? ['act', 'to act'] : r.delayed ? ['', 'delayed'] : r.acted && f.active ? ['', 'acted'] : ['', f.active ? 'waiting' : r.init == null ? 'not rolled' : 'ready'];
function checkStr(f, r) {
  const sc = scoreOf(r); const parts = [`${r.use} ${sc} (${sgn(charDM(sc))})`];
  if (r.dm) parts.push(`DM ${sgn(r.dm)}`);
  parts.push(r.init == null ? 'not rolled' : `Effect ${sgn(r.init)}`);
  if (IN.tacticsDM(f, r.side)) parts.push(`Tactics ${sgn(IN.tacticsDM(f, r.side))}`);
  if (IN.ambushDM(f, r.side)) parts.push(`ambush ${sgn(IN.ambushDM(f, r.side))}`);
  return parts.join(' · ');
}
function rowHTML(f, r) {
  const t = IN.total(f, r); const [cls, st] = stateOf(f, r);
  return `<button class="b-inrow ${cls === 'act' ? 'cur' : ''}${r.out ? ' out' : ''}" data-in="open" data-k="row:${esc(r.id)}" aria-label="${esc(r.name)}: Initiative ${t ?? 'not rolled'}, ${st}">
    <span class="b-side s-${r.side}"></span><b class="b-inv">${t ?? '–'}</b>
    <span class="b-cevt"><b>${esc(r.name)}${r.charId ? '' : ' <span class="b-sub">NPC</span>'}</b><span class="b-sub">${esc(checkStr(f, r))}${r.reactions ? ` · <span class="neg">${r.reactions} reaction${r.reactions === 1 ? '' : 's'}, DM−${r.reactions}</span>` : ''}${r.note ? ` · ${esc(r.note)}` : ''}</span></span>
    <span class="b-inst">${cls === 'act' ? '<b class="neg">to act</b>' : cls === 'out' ? '<span class="tag red">out</span>' : `<span class="b-sub">${st}</span>`} <span class="b-sub">›</span></span></button>`;
}
function deskRow(f, r) {
  const t = IN.total(f, r); const [cls, st] = stateOf(f, r);
  return `<tr data-ini="${esc(r.id)}" class="${cls === 'act' ? 'cur' : ''}${r.out ? ' out' : ''}"><td><span class="b-side s-${r.side}"></span><b>${esc(r.name)}</b> <span class="b-sub">${esc(IN.SIDES[r.side])}${r.charId ? '' : ' · NPC'}</span>${r.note ? `<div class="b-sub" style="font-size:12px">${esc(r.note)}</div>` : ''}</td>
    <td class="b-sub">${esc(checkStr(f, r))}${r.dice ? ` · rolled ${r.dice.join(' + ')}` : ''}</td><td class="n"><b class="b-inv">${t ?? '–'}</b></td>
    <td class="n ${r.reactions ? 'neg' : 'b-sub'}">${r.reactions ? `${r.reactions} · DM−${r.reactions}` : '0'}</td><td>${cls === 'act' ? '<b class="neg">to act</b>' : cls === 'out' ? '<span class="tag red">out</span>' : st}</td>
    <td class="n"><span class="b-acts">${r.init == null ? '<button data-in="roll">Roll</button>' : ''}${f.active && r.delayed ? '<button data-in="actnow">Act now</button>' : ''}<button data-in="react" title="Dodge or parry: DM−1 on the next set of actions (Core p.75–76)">+1 reaction</button><button class="b-pen word" data-in="open" data-k="row:${esc(r.id)}">Edit</button></span></td></tr>`;
}
const BTN = (a, n, cls = '', dis = false) => `<button class="${cls}" data-in="${a}" ${dis ? 'disabled' : ''}>${n}</button>`;

function overlay(f) {
  const d = ui.drawer; if (!d) return '';
  if (d.startsWith('row:')) {
    const r = f.list.find(x => x.id === d.slice(4)); if (!r) { ui.drawer = null; return ''; }
    const t = IN.total(f, r);
    return own(SB.drawer(r.name, `<div data-ini="${esc(r.id)}">
      <p class="b-sub" style="margin-top:0">${esc(IN.SIDES[r.side])}${r.charId ? ' · DEX and INT come from the character sheet' : ' · NPC'}${r.note ? ` · ${esc(r.note)}` : ''}</p>
      <div class="b-grid" style="--n:2"><div class="b-tile"><span class="b-lbl">Initiative</span><b class="b-big">${t ?? '–'}</b></div><div class="b-tile"><span class="b-lbl">Reactions</span><b class="b-big ${r.reactions ? 'neg' : ''}">${r.reactions ? `DM−${r.reactions}` : '0'}</b></div></div>
      <div class="b-grid" style="--n:3;margin-top:10px"><label>Check<select data-inf="use">${opt('DEX', r.use, `DEX ${dexOf(r)} (${sgn(charDM(dexOf(r)))})`)}${opt('INT', r.use, `INT ${scoreOf(r, 'INT')} (${sgn(charDM(scoreOf(r, 'INT')))})`)}</select></label>
        <label>Other DM<input type="number" data-inf="dm" value="${r.dm || 0}" title="e.g. a metabolic accelerator +8 (Core p.115)"></label>
        <label>Effect<input type="number" data-inf="init" value="${r.init ?? ''}" placeholder="–" title="Roll here, or type the referee's roll"></label></div>
      ${r.dice ? `<div class="dice small" style="margin-top:6px">${diceHTML(r.dice)}</div>` : ''}
      <div class="b-grid" style="--n:2;margin-top:10px">${BTN('roll', r.init == null ? 'Roll Initiative' : 'Roll again', r.init == null ? 'primary' : '')}${BTN('react', '+1 reaction')}
        ${r.reactions ? BTN('unreact', 'Clear reactions') : ''}${f.active && r.delayed ? BTN('actnow', 'Act now', 'primary') : ''}${BTN('out', r.out ? 'Back in the fight' : 'Out of the fight')}${BTN('edit', 'Edit name, side, note…')}${BTN('del', 'Remove', 'ghost danger')}</div>
      <p class="small muted">A Reaction (dodge or parry) gives DM−1 to the next set of actions (Core p.75–76).</p></div>`));
  }
  if (d === 'setup') {
    const tac = side => `<label>${side === 'pc' ? 'Travellers and allies' : 'Opposition'}: Tactics Effect<input type="number" data-tac="${side}" value="${f.tactics?.[side] ?? ''}" placeholder="–" ${IN.canTactics(f, side) ? '' : 'disabled'}></label>${IN.canTactics(f, side) ? '' : '<p class="small muted" style="margin:0">Surprised: no Tactics.</p>'}`;
    return own(SB.drawer('Ambush and Tactics', `<label>Ambush<select id="in-amb">${opt('', f.ambush, 'None')}${opt('pc', f.ambush, 'Travellers aware, opposition surprised')}${opt('foe', f.ambush, 'Opposition aware, Travellers surprised')}</select></label>
      <p class="small muted">DM+6 to the aware side, DM−6 to the surprised, first round only.</p>
      ${tac('pc')}${tac('foe')}<button data-in="tactics" style="width:100%;margin-top:10px">Roll Tactics for the Travellers…</button>
      <p class="small muted">One Tactics check per side adds its Effect to everyone on that side (Core p.73).</p>`));
  }
  ui.drawer = null; return '';
}

export function html() {
  const f = IN.fight(); const ord = IN.order(f); const out = f.list.filter(r => r.out);
  const cur = f.list.find(r => r.id === f.current);
  const unrolled = f.list.filter(r => !r.out && r.init == null).length;
  const more = IN.order(f).filter(r => !r.acted && !r.delayed && r.id !== f.current).length;
  const amb = f.ambush === 'pc' ? 'Ambush: Travellers aware' : f.ambush === 'foe' ? 'Ambush: Travellers surprised' : 'Ambush off';
  const head = f.active ? `Round ${f.round} · fight running` : f.list.length ? 'Not started' : 'No fight yet';
  const title = f.active ? (cur ? `${cur.name} to act` : 'Nobody to act') : f.list.length ? 'Ready to start' : 'Add the combatants';
  const turnBtns = f.active ? `${BTN('next', more ? 'Done, next ›' : 'End round ›', 'primary')}${BTN('delay', 'Delay', '', !cur)}${BTN('end', 'End the fight')}` : BTN('start', 'Start the fight', 'primary', !ord.length);
  const turn = right => `<div class="b-bh"><div><span class="b-lbl">${head}</span><h2 class="b-title">${esc(title)}${cur?.reactions ? ` <span class="b-sub neg">DM−${cur.reactions}</span>` : ''}</h2></div>${right}</div>
    ${unrolled && f.active ? `<p class="small neg" style="margin:0">${unrolled} combatant${unrolled === 1 ? ' has' : 's have'} no Initiative yet and act${unrolled === 1 ? 's' : ''} last.</p>` : ''}`;
  const rows = [...ord, ...out];
  const legend = `<div class="b-sub b-inleg"><span><i class="b-side s-pc"></i>Travellers</span><span><i class="b-side s-ally"></i>allies</span><span><i class="b-side s-foe"></i>opposition</span></div>`;
  const phone = `<div class="b-ph b-sheet">
    <section class="b-blk b-turn">${turn(`<button class="b-chip ${f.ambush ? 'on' : ''}" data-in="open" data-k="setup">${amb}</button>`)}<div class="b-grid" style="--n:${f.active ? 3 : 1}">${turnBtns}</div></section>
    <section class="b-blk" style="padding:0;gap:0"><div class="b-lr" style="min-height:32px;padding:0 10px"><span class="b-lbl">Order · tap a name to edit, react, act now or drop out</span></div>${rows.map(r => rowHTML(f, r)).join('') || '<p class="b-sub" style="margin:10px">Nobody yet: add the crew and the opposition.</p>'}</section>
    ${legend}
    <div class="b-grid" style="--n:3">${BTN('addpcs', 'Add the crew')}${BTN('addnpc', 'Add a combatant…')}${BTN('tactics', 'Roll Tactics…')}${BTN('rollall', 'Roll the rest', '', !unrolled)}${BTN('rollfoes', 'Opponents: 1 roll')}${BTN('clear', 'Clear…', 'ghost danger', !f.list.length)}</div>
  </div>`;
  const n = side => f.list.filter(r => r.side === side && !r.out).length;
  const desk = `<div class="b-dk b-incols">
    <section class="b-blk b-turn">${turn(`<div class="b-acts">${turnBtns}</div>`)}
      <div class="scroll"><table class="b-tb b-intb"><thead><tr><th scope="col">Combatant</th><th scope="col">Check</th><th scope="col" class="n">Initiative</th><th scope="col" class="n">Reactions</th><th scope="col">State</th><th scope="col" class="n"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>${rows.map(r => deskRow(f, r)).join('') || '<tr><td colspan="6" class="b-sub">Nobody yet: add the crew and the opposition.</td></tr>'}</tbody></table></div>
      <p class="b-sub" style="font-size:12px;margin:0">Each round: one Significant and one Minor action, or three Minor actions, plus any Reactions (Core p.74–75). Highest goes first; ties go to the higher DEX. Out of the fight, Back in, Remove and the check's DM are in each row's Edit.</p></section>
    <div class="b-sheet">
      ${SB.blk('Add to the order', `<div class="b-grid" style="--n:2">${BTN('addpcs', 'Add the crew')}${BTN('addnpc', 'Add a combatant…')}</div><p class="b-sub" style="font-size:12px;margin:0">A combatant has a name, side, DEX, INT, how many and a note (weapon, armour).</p>`)}
      ${SB.blk('Roll', `<div class="b-grid" style="--n:1">${BTN('rollall', 'Roll for everyone not rolled', '', !unrolled)}${BTN('rollfoes', 'One roll for the opposition')}${BTN('tactics', 'Roll Tactics…')}</div>
        <button class="b-lr" data-in="open" data-k="setup" style="padding:0"><span>${amb}${f.tactics?.pc != null || f.tactics?.foe != null ? ` · Tactics ${f.tactics?.pc != null ? sgn(f.tactics.pc) : '–'} / ${f.tactics?.foe != null ? sgn(f.tactics.foe) : '–'}` : ''}</span><span class="b-pen word">Change</span></button>`)}
      <section class="b-blk"><div class="b-bh"><h3 class="b-lbl">Sides</h3>${BTN('clear', 'Clear…', 'b-pen word', !f.list.length)}</div>
        <dl class="b-kv"><dt><i class="b-side s-pc"></i>Travellers</dt><dd>${n('pc')}</dd><dt><i class="b-side s-ally"></i>Allies</dt><dd>${n('ally')}</dd><dt><i class="b-side s-foe"></i>Opposition</dt><dd>${n('foe')}</dd>${out.length ? `<dt>Out of the fight</dt><dd>${out.length}</dd>` : ''}</dl></section>
    </div></div>`;
  return phone + desk + overlay(f);
}

function npcDialog(id, rerender) {
  const f = IN.fight(); const r = id ? f.list.find(x => x.id === id) : { name: '', side: 'foe', dex: 7, int: 7, dm: 0, note: '' };
  const m = modal(id ? `Edit ${r.name}` : 'Add a combatant', `
    <label>Name <input id="nc-n" value="${esc(r.name)}" placeholder="Pirate 1"></label>
    <div class="row wrap"><label class="inline">Side <select id="nc-s">${Object.entries(IN.SIDES).map(([k, n]) => opt(k, r.side, n)).join('')}</select></label>
      ${r.charId ? '<span class="small muted">DEX and INT come from the character sheet.</span>' : `<label class="inline">DEX <input id="nc-d" type="number" class="short" value="${r.dex}"></label><label class="inline">INT <input id="nc-i" type="number" class="short" value="${r.int}"></label>`}
      ${id ? '' : '<label class="inline">How many <input id="nc-c" type="number" class="short" min="1" max="20" value="1"></label>'}</div>
    <label>Note <input id="nc-note" value="${esc(r.note)}" placeholder="Autopistol, cloth armour"></label>
    <div class="row end"><button class="primary" id="nc-ok">${id ? 'Save' : 'Add'}</button></div>`);
  $('#nc-ok', m.el).onclick = () => {
    const g = IN.fight(); const name = $('#nc-n', m.el).value.trim() || 'Combatant';
    const v = { name, side: $('#nc-s', m.el).value, note: $('#nc-note', m.el).value };
    if (!r.charId) { v.dex = +$('#nc-d', m.el).value || 7; v.int = +$('#nc-i', m.el).value || 7; }
    if (id) Object.assign(g.list.find(x => x.id === id), v);
    else { const n = Math.min(20, Math.max(1, +$('#nc-c', m.el).value || 1)); for (let i = 1; i <= n; i++) IN.addCombatant(g, { ...v, name: n > 1 ? `${name} ${i}` : name }); }
    IN.save(g); m.close(); rerender();
  };
}

function rollOne(f, r) {
  const sc = scoreOf(r); const res = IN.rollFor(r, sc);
  logRoll({ label: `${r.name}: Initiative (${r.use} ${sc}${r.dm ? `, DM ${sgn(r.dm)}` : ''})`, total: res.effect + 8, target: 8, effect: res.effect, dice: res.dice });
}

export function change(e, rerender) {
  const f = IN.fight();
  if (e.target.id === 'in-amb') { f.ambush = e.target.value; IN.save(f); rerender(); return true; }
  if (e.target.dataset.tac) { f.tactics = { ...f.tactics, [e.target.dataset.tac]: e.target.value === '' ? null : +e.target.value }; IN.save(f); rerender(); return true; }
  const k = e.target.dataset.inf; const id = e.target.closest('[data-ini]')?.dataset.ini;
  if (k && id) { const r = f.list.find(x => x.id === id); if (!r) return true;
    if (k === 'use') r.use = e.target.value;
    if (k === 'dm') r.dm = +e.target.value || 0;
    if (k === 'init') { r.init = e.target.value === '' ? null : +e.target.value; r.dice = null; }
    IN.save(f); rerender(); return true; }
  return false;
}

export async function click(e, rerender) {
  const b = e.target.closest('[data-in]'); if (!b) return false;
  const a = b.dataset.in; const f = IN.fight(); const id = b.closest('[data-ini]')?.dataset.ini; const r = id && f.list.find(x => x.id === id);
  if (a === 'open') { ui.drawer = b.dataset.k; rerender(); SB.focusDrawer(); return true; }
  if (a === 'close') { ui.drawer = null; rerender(); return true; }
  if (a === 'unreact' && r) r.reactions = 0;
  if (['del', 'edit', 'tactics'].includes(a)) ui.drawer = null;
  if (a === 'addpcs') { let n = 0; for (const c of pcs()) if (!f.list.some(x => x.charId === c.id)) { IN.addCombatant(f, { name: c.name, charId: c.id, side: 'pc', use: curScore(c, 'INT') > curScore(c, 'DEX') ? 'INT' : 'DEX' }); n++; } if (!n) toast('Every character is already in the list'); }
  if (a === 'addnpc') { npcDialog(null, rerender); return true; }
  if (a === 'edit' && r) { npcDialog(id, rerender); return true; }
  if (a === 'del' && r) { if (!(await confirmBox(`Remove ${r.name} from the order?`, 'Remove'))) return true; IN.removeCombatant(f, id); }
  if (a === 'roll' && r) rollOne(f, r);
  if (a === 'rollall') for (const x of f.list) if (!x.out && x.init == null) rollOne(f, x);
  if (a === 'rollfoes') {
    const foes = f.list.filter(x => x.side === 'foe' && !x.out); if (!foes.length) { toast('No opposition in the list'); return true; }
    // Core p.73: one check for all the referee's forces, with the highest DEX or INT among them
    const best = foes.reduce((m, x) => Math.max(m, scoreOf(x, 'DEX'), scoreOf(x, 'INT')), 0);
    const tmp = { name: 'Opposition', use: 'DEX', dm: 0 }; const res = IN.rollFor(tmp, best);
    for (const x of foes) { x.init = res.effect; x.dice = res.dice; }
    logRoll({ label: `Opposition: one Initiative check (best DEX/INT ${best})`, total: res.effect + 8, target: 8, effect: res.effect, dice: res.dice });
  }
  if (a === 'react' && r) r.reactions = (r.reactions || 0) + 1;
  if (a === 'out' && r) { r.out = !r.out; if (r.out && f.current === id) IN.next(f); }
  if (a === 'tactics') {
    const list = f.list.filter(x => x.side !== 'foe' && x.charId).map(x => store.get('chars', x.charId)).filter(Boolean);
    const ch = list.find(c => (c.skills || []).some(s => s.name === 'Tactics')) || list[0];
    openRoll({ title: 'Tactics: Initiative for the Travellers\u2019 side', ch: effective(ch), skill: 'Tactics', spec: 'military', charKey: 'INT', difficulty: 8,
      after: res => { const g = IN.fight(); g.tactics = { ...g.tactics, pc: res.effect }; IN.save(g); rerender(); } });
    return true;
  }
  if (a === 'start') { if (f.list.some(x => !x.out && x.init == null) && !(await confirmBox('Some combatants have no Initiative yet; they will act last. Start anyway?', 'Start'))) return true; IN.start(f); }
  if (a === 'next') { if (IN.next(f) === 'round') toast(`Round ${f.round}`); }
  if (a === 'delay') IN.delay(f);
  if (a === 'actnow' && r) IN.actNow(f, id);
  if (a === 'end') IN.end(f);
  if (a === 'clear') { if (!(await confirmBox('Clear the initiative list? The fight ends and everyone is removed.', 'Clear'))) return true; IN.save({ id: 'initiative', list: [], active: false, round: 1, current: null, ambush: '', tactics: { pc: null, foe: null } }); rerender(); return true; }
  IN.save(f); rerender(); return true;
}
