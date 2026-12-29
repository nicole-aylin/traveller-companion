// The Initiative tab of the Crew view (Core p.73-75; app/docs/26-play-aids.md §2). Rules are in initiative.js.
import * as store from './store.js';
import * as IN from './initiative.js';
import { $, esc, sgn, modal, toast, confirmBox, logRoll, openRoll, diceHTML } from './ui.js';
import { charDM } from './rules.js';
import { curScore, effective } from './crew.js';

const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const pcs = () => store.all('chars').filter(c => c.creation?.status !== 'draft').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
// The characteristic a row uses now: a linked character's current score (damage counted), else the typed one
const scoreOf = (r, k = r.use) => { const ch = r.charId && store.get('chars', r.charId); return ch ? curScore(ch, k) : k === 'INT' ? r.int : r.dex; };
const dexOf = r => scoreOf(r, 'DEX');

function rowHTML(f, r, i) {
  const t = IN.total(f, r); const cur = f.active && f.current === r.id;
  const parts = [r.init != null ? `check ${sgn(r.init)}` : '', IN.tacticsDM(f, r.side) ? `Tactics ${sgn(IN.tacticsDM(f, r.side))}` : '', IN.ambushDM(f, r.side) ? `ambush ${sgn(IN.ambushDM(f, r.side))}` : ''].filter(Boolean).join(', ');
  return `<tr data-ini="${esc(r.id)}" class="${cur ? 'ini-cur' : ''}${r.out ? ' muted' : ''}">
    <td>${cur ? '▶ ' : ''}<b>${esc(r.name)}</b> <span class="small muted">${esc(IN.SIDES[r.side])}${r.charId ? '' : ' · NPC'}</span>${r.note ? `<br><span class="small">${esc(r.note)}</span>` : ''}${r.delayed ? ' <span class="tag">delaying</span>' : ''}${r.acted && f.active ? ' <span class="tag ok">acted</span>' : ''}${r.out ? ' <span class="tag red">out</span>' : ''}</td>
    <td><select data-inf="use" aria-label="Check for ${esc(r.name)}">${opt('DEX', r.use, `DEX ${dexOf(r)} (${sgn(charDM(dexOf(r)))})`)}${opt('INT', r.use, `INT ${scoreOf(r, 'INT')} (${sgn(charDM(scoreOf(r, 'INT')))})`)}</select></td>
    <td><input class="short" type="number" data-inf="dm" value="${r.dm || 0}" aria-label="Other DM for ${esc(r.name)}" title="Other DM, e.g. a metabolic accelerator +8 (Core p.115)"></td>
    <td><input class="short" type="number" data-inf="init" value="${r.init ?? ''}" placeholder="–" aria-label="Initiative check Effect for ${esc(r.name)}" title="The check's Effect: roll here, or type the referee's roll">${r.dice ? `<div class="dice small">${diceHTML(r.dice)}</div>` : ''}</td>
    <td class="big-num">${t ?? '–'}<div class="small muted">${esc(parts)}</div></td>
    <td><span class="${r.reactions ? 'neg' : 'muted'}">${r.reactions ? `DM−${r.reactions}` : '0'}</span><br><button class="ghost small" data-in="react" title="Dodge or parry: DM−1 on the next set of actions (Core p.75-76)">+1</button></td>
    <td class="row tight wrap"><button class="ghost" data-in="roll">Roll</button>${f.active && r.delayed ? '<button data-in="actnow">Act now</button>' : ''}<button class="ghost" data-in="out">${r.out ? 'Back in' : 'Out'}</button><button class="icon" data-in="edit" aria-label="Edit ${esc(r.name)}">✎</button><button class="icon" data-in="del" aria-label="Remove ${esc(r.name)}">×</button></td></tr>`;
}

export function html() {
  const f = IN.fight(); const ord = IN.order(f); const out = f.list.filter(r => r.out);
  const cur = f.list.find(r => r.id === f.current);
  const unrolled = f.list.filter(r => !r.out && r.init == null).length;
  const tac = side => `<div class="row wrap" style="align-items:center"><span>${esc(side === 'pc' ? 'Travellers and allies' : 'Opposition')}: Tactics</span>
      <input class="short" type="number" data-tac="${side}" value="${f.tactics?.[side] ?? ''}" placeholder="–" aria-label="Tactics Effect for ${side === 'pc' ? 'the Travellers' : 'the opposition'}" ${IN.canTactics(f, side) ? '' : 'disabled'}>
      ${side === 'pc' ? `<button class="ghost" data-in="tactics">Roll Tactics…</button>` : ''}${IN.canTactics(f, side) ? '' : '<span class="small muted">surprised: no Tactics</span>'}</div>`;
  return `<section class="card">
    <h2>Initiative <span class="hint">personal combat, Core p.73–75</span></h2>
    <p class="small muted">Each combatant makes a DEX or INT check; its Effect is their Initiative for the whole fight. One Tactics check per side adds its Effect to everyone on that side. Highest goes first; ties go to the higher DEX. Anyone may delay until later in the round. For ship combat use the Ship view's Space combat tab.</p>
    <div class="row wrap"><button class="ghost" data-in="addpcs">Add the crew</button><button class="ghost" data-in="addnpc">Add a combatant…</button>
      <button class="ghost" data-in="rollall" ${unrolled ? '' : 'disabled'}>Roll for everyone not rolled</button><button class="ghost" data-in="rollfoes">One roll for the opposition</button>
      <button class="ghost danger" data-in="clear" ${f.list.length ? '' : 'disabled'}>Clear…</button></div>
    <div class="row wrap"><label class="inline">Ambush <select id="in-amb">${opt('', f.ambush, 'None')}${opt('pc', f.ambush, 'Travellers aware, opposition surprised')}${opt('foe', f.ambush, 'Opposition aware, Travellers surprised')}</select></label><span class="small muted">DM+6 to the aware side, DM−6 to the surprised, first round only.</span></div>
    ${tac('pc')}${tac('foe')}
  </section>
  <section class="card">
    <div class="row between"><h3>${f.active ? `Round ${f.round}` : 'Order'}${cur ? ` · ${esc(cur.name)} to act${cur.reactions ? ` (DM−${cur.reactions} from Reactions)` : ''}` : ''}</h3>
      <div class="row tight">${f.active ? `<button class="primary" data-in="next">${IN.order(f).filter(r => !r.acted && !r.delayed && r.id !== f.current).length ? 'Next' : 'End round'}</button><button class="ghost" data-in="delay" ${cur ? '' : 'disabled'}>Delay</button><button class="ghost" data-in="end">End the fight</button>` : `<button class="primary" data-in="start" ${ord.length ? '' : 'disabled'}>Start the fight</button>`}</div></div>
    ${unrolled && f.active ? `<p class="small neg">${unrolled} combatant${unrolled === 1 ? ' has' : 's have'} no Initiative yet and act${unrolled === 1 ? 's' : ''} last.</p>` : ''}
    <table class="stack ini"><thead><tr><th>Combatant</th><th>Check</th><th>DM</th><th>Effect</th><th>Initiative</th><th>Reactions</th><th></th></tr></thead>
      <tbody>${ord.map((r, i) => rowHTML(f, r, i)).join('') || '<tr><td colspan="7" class="muted small">Nobody yet: add the crew and the opposition.</td></tr>'}${out.map((r, i) => rowHTML(f, r, i)).join('')}</tbody></table>
    <p class="small muted">Each round: one Significant and one Minor action, or three Minor actions, plus any Reactions (Core p.74–75). Rerolling during a fight is the referee's call: Initiative normally lasts the whole fight.</p>
  </section>`;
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
  if (a === 'addpcs') { let n = 0; for (const c of pcs()) if (!f.list.some(x => x.charId === c.id)) { IN.addCombatant(f, { name: c.name, charId: c.id, side: 'pc', use: curScore(c, 'INT') > curScore(c, 'DEX') ? 'INT' : 'DEX' }); n++; } if (!n) toast('Every character is already in the list'); }
  if (a === 'addnpc') { npcDialog(null, rerender); return true; }
  if (a === 'edit' && r) { npcDialog(id, rerender); return true; }
  if (a === 'del' && r) IN.removeCombatant(f, id);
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
