// The Crew & morale tab of the Ship view (Pirates of Drinax p.10-12; HR-22; app/docs/26-play-aids.md §4).
// Rules are in crewpay.js.
import * as store from './store.js';
import * as CP from './crewpay.js';
import { $, esc, sgn, cr, modal, toast, confirmBox, logRoll, openRoll, diceHTML } from './ui.js';
import { nameBtn } from './names-ui.js';
import { stampStr } from './travel.js';
import { charDM } from './rules.js';

let rateTable = 'drinax', lastCheck = null;   // the last morale check, shown until the next
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const STATE = { unset: ['', 'Not set'], steady: ['ok', 'Steady'], discontent: ['warn', 'Discontented'], mutiny: ['red', 'Mutiny!'] };

export function html(s) {
  if (!s) return '<div class="empty"><h2>No ship yet</h2><p>Add a ship on the Ship sheet first.</p></div>';
  const m = CP.morale(s); const st = CP.state(m.mor); const due = CP.monthsDue(s); const hs = CP.hired(s);
  return `<section class="card">
    <h2>Crew morale <span class="hint">MOR, Pirates of Drinax p.12</span></h2>
    ${m.mor == null ? `<p>Morale is a characteristic of the whole crew. It starts at 1D+6.</p><div class="row wrap"><button class="primary" data-cp="start">Roll starting morale (1D+6)</button><label class="inline">or set <input id="cp-set" type="number" class="short" min="0" max="${CP.MOR_MAX}" placeholder="MOR"></label></div>`
    : `<div class="row wrap" style="align-items:center"><span class="big-num">${m.mor}</span><span class="tag ${STATE[st][0]}">${STATE[st][1]}</span><span class="small muted">DM ${sgn(charDM(m.mor))} · last division of the spoils ${esc(CP.since(m.lastDivision))}</span>
        <label class="inline">Set <input id="cp-set" type="number" class="short" min="0" max="${CP.MOR_MAX}" value="${m.mor}" aria-label="Set morale"></label></div>
      ${st === 'mutiny' ? '<p class="neg"><b>MOR 0: the crew mutiny</b> and try to overthrow the leadership and seize the ship.</p>' : st === 'discontent' ? '<p class="neg">The crew are discontented (MOR 3 or less, interpretation CM3).</p>' : ''}
      ${due ? `<p class="neg">${due} month${due === 1 ? '' : 's'} without a division of the spoils: MOR −1 each. <button data-cp="months">Apply −${due}</button></p>` : ''}
      <div class="row wrap"><label class="inline">Morale check for <select id="cp-why">${CP.CHECK_REASONS.map(r => opt(r, '', r)).join('')}</select></label><button data-cp="check">MOR check (2D + DM, 8+)</button></div>
      <div class="row wrap">${CP.LOSS_REASONS.map((r, i) => `<button class="ghost" data-cp="lose" data-i="${i}" title="${esc(r)}">−1: ${esc(r.replace('A month without a division of the spoils', 'month without spoils'))}</button>`).join('')}
        ${CP.GAIN_REASONS.map((r, i) => `<button class="ghost" data-cp="gain" data-i="${i}" title="${esc(r)}">+1: ${esc(r)}</button>`).join('')}</div>
      <div id="cp-out" aria-live="polite">${lastCheck && lastCheck.ship === s.id ? lastCheck.html : ''}</div>
      ${(m.history || []).length ? `<details><summary class="small">History</summary><ol class="rolllog">${m.history.map(h => `<li><span class="muted small">${esc(stampStr(h.at))}</span> ${h.from ?? '–'} → <b>${h.to}</b> ${esc(h.why)}</li>`).join('')}</ol></details>` : ''}`}
    <p class="small muted">Check morale when the ship is endangered (Hull under 10%), the crew are ordered to risk their lives, endure undue hardship, or the leadership is divided. A failed check costs 1D. MOR drops 1 a month without a division of the spoils and for a failed capture; it rises 1 for a good capture or shore leave.</p>
  </section>
  <section class="card">
    <h2>Hired crew <span class="hint">${hs.length} aboard · ${cr(CP.payroll(s))} a month</span></h2>
    <div class="row wrap"><button class="primary" data-cp="hire">Hire a crewman…</button>
      <button class="ghost" data-cp="setpay" ${hs.length ? '' : 'disabled'} title="Puts the payroll into the ship's Crew salaries / month">Use as crew salaries (now ${cr(+s.finance?.crewPay || 0)})</button>
      <button class="ghost" data-cp="spoils">Division of the spoils…</button></div>
    <table class="stack"><thead><tr><th>Name</th><th>Position</th><th>Quality</th><th>Pay / month</th><th>Shares</th><th></th></tr></thead><tbody>
    ${hs.map(h => { const q = CP.QUALITY[h.quality]; return `<tr data-hid="${esc(h.id)}"><td><b>${esc(h.name)}</b>${h.leaving ? ' <span class="tag warn">leaving at the next Tolerant port</span>' : ''}${h.note ? `<br><span class="small">${esc(h.note)}</span>` : ''}</td>
      <td>${esc(h.pos)}<div class="small muted">${esc(CP.rateOf(rateTable, h.pos)?.[1] || '')}</div></td><td>${esc(q.name)}<div class="small muted">key skills DM${sgn(q.key)}, others DM${sgn(q.other)}</div></td>
      <td><input class="short" type="number" data-cpf="pay" value="${h.pay}" aria-label="Pay for ${esc(h.name)}"></td><td><input class="short" type="number" min="0" data-cpf="shares" value="${h.shares}" aria-label="Shares for ${esc(h.name)}"></td>
      <td class="row tight wrap"><button class="ghost" data-cp="task" data-k="key">Key skill</button><button class="ghost" data-cp="task" data-k="other">Other</button>${h.leaving ? '<button class="ghost" data-cp="stay">Stays after all</button>' : ''}<button class="ghost" data-cp="dismiss">Leaves…</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="muted small">No hired crew. The Travellers in the ship\'s crew roles are on the Ship sheet.</td></tr>'}
    </tbody></table>
  </section>
  <section class="card">
    <h3>Pay rates <span class="hint">base salary a month</span></h3>
    <label class="inline">Table <select id="cp-rates">${Object.entries(CP.RATES).map(([k, r]) => opt(k, rateTable, r.name)).join('')}</select></label>
    <table class="stack small"><thead><tr><th>Position</th><th>Key skills</th><th>Salary</th></tr></thead><tbody>${CP.RATES[rateTable].rows.map(([p, k, c]) => `<tr><td>${esc(p)}</td><td>${esc(k)}</td><td>${cr(c)}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">Pirate crew are paid twice: their salary, and a share of the loot at each division of the spoils. A green recruit has DM+0 for key skills and DM−2 for others; average DM+1/+0; good DM+2/+1; excellent DM+3/+2; legendary DM+4/+2 (PoD p.10–11). Zero-G in the Drinax table is Vacc Suit in Mongoose 2e.</p>
  </section>`;
}

function hireDialog(s, rerender) {
  const rows = CP.RATES[rateTable].rows;
  const m = modal('Hire a crewman', `
    <label>Name <span class="row tight"><input id="hd-n" placeholder="Name">${nameBtn('npc', 'hd-n')}</span></label>
    <div class="row wrap"><label class="inline">Position <select id="hd-p">${rows.map(([p]) => opt(p, 'Gunner', p)).join('')}</select></label>
      <label class="inline">Quality <select id="hd-q">${Object.entries(CP.QUALITY).map(([k, q]) => opt(k, 'average', `${q.name} (key DM${sgn(q.key)}, others DM${sgn(q.other)})`)).join('')}</select></label></div>
    <div class="row wrap"><label class="inline">Pay / month <input id="hd-pay" type="number" class="short"></label><label class="inline">Shares <input id="hd-sh" type="number" class="short" min="0"></label></div>
    <p class="small muted" id="hd-note"></p>
    <label>Note <input id="hd-note2" placeholder="Quirk, skills, where they signed on"></label>
    <div class="row end"><button class="primary" id="hd-ok">Hire</button></div>`);
  const fill = () => { const r = CP.rateOf(rateTable, $('#hd-p', m.el).value); const q = CP.QUALITY[$('#hd-q', m.el).value]; $('#hd-pay', m.el).value = r?.[2] || 0; $('#hd-sh', m.el).value = q.shares; $('#hd-note', m.el).textContent = `Key skills: ${r?.[1] || '–'}. ${q.note}`; };
  m.el.addEventListener('change', e => { if (['hd-p', 'hd-q'].includes(e.target.id)) fill(); });
  fill();
  $('#hd-ok', m.el).onclick = () => {
    const x = store.thaw(store.get('ships', s.id));
    CP.addHired(x, { name: $('#hd-n', m.el).value.trim() || 'Crewman', pos: $('#hd-p', m.el).value, quality: $('#hd-q', m.el).value, pay: +$('#hd-pay', m.el).value || 0, shares: +$('#hd-sh', m.el).value, note: $('#hd-note2', m.el).value });
    store.put('ships', x, 0); m.close(); rerender();
  };
}

function spoilsDialog(s, rerender, addLedger) {
  const trav = CP.travellers(s); const hs = CP.hired(s).filter(h => !h.leaving);
  const people = [...trav.map(t => ({ key: 'c:' + t.charId, name: t.name + (t.captain ? ' (captain)' : ''), shares: t.shares, charId: t.charId })), ...hs.map(h => ({ key: 'h:' + h.id, name: h.name, shares: h.shares, hid: h.id }))];
  const m = modal('Division of the spoils', `
    <p class="small muted">Divided in a safe harbour, once captured cargo has been sold (PoD p.12). The tithe comes off the top; the rest is split by shares: ordinary crewmen 1, Travellers 2, the captain 5.</p>
    <div class="row wrap"><label class="inline">Proceeds (Cr) <input id="sp-p" type="number" min="0" value="0"></label>
      <label class="inline">Tithe % <input id="sp-t" type="number" class="short" min="0" max="100" value="10"></label><span class="small muted">King Oleb's royal tithe is 10%; refusing it loses the letter of marque. Set 0 outside Drinax service.</span></div>
    <label class="check"><input type="checkbox" id="sp-in" checked> The proceeds are already in the ship's funds (the cargo was sold through the Trade view)</label>
    <label class="check"><input type="checkbox" id="sp-tr" checked> Pay the Travellers' shares into their own credits</label>
    <table class="stack"><thead><tr><th>Who</th><th>Shares</th><th>Takes</th></tr></thead><tbody>${people.map(p => `<tr data-pk="${esc(p.key)}"><td>${esc(p.name)}</td><td><input class="short" type="number" min="0" data-sps="1" value="${p.shares}"></td><td class="sp-amt"></td></tr>`).join('') || '<tr><td colspan="3" class="muted small">Nobody in the crew roles or hired.</td></tr>'}</tbody></table>
    <p id="sp-sum"></p>
    <label class="check"><input type="checkbox" id="sp-ret" checked> Roll to retain each hired crewman (2D + MOR, 6+ stays)${CP.morale(s).mor == null ? ' <span class="neg small">morale not set: rolls use MOR 0</span>' : ''}</label>
    <div class="row end"><button class="primary" id="sp-ok">Divide</button></div><div id="sp-out"></div>`, { wide: true });
  const calc = () => {
    for (const p of people) p.shares = +m.el.querySelector(`[data-pk="${CSS.escape(p.key)}"] [data-sps]`)?.value || 0;
    const d = CP.division(+$('#sp-p', m.el).value, { tithe: +$('#sp-t', m.el).value, people });
    for (const p of d.pay) { const td = m.el.querySelector(`[data-pk="${CSS.escape(p.key)}"] .sp-amt`); if (td) td.textContent = cr(p.amount); }
    $('#sp-sum', m.el).innerHTML = `Tithe <b>${cr(d.tithe)}</b> · ${d.shares} shares of <b>${cr(Math.floor(d.per))}</b> from ${cr(d.rest)}`;
    return d;
  };
  m.el.addEventListener('input', calc); calc();
  $('#sp-ok', m.el).onclick = () => {
    const d = calc(); if (!d.proceeds) { toast('Enter the proceeds first'); return; }
    const x = store.thaw(store.get('ships', s.id));
    if (!$('#sp-in', m.el).checked) addLedger(x, 'Spoils sold', d.proceeds);
    if (d.tithe) addLedger(x, 'Royal tithe on the spoils', -d.tithe);
    const crewPay = d.pay.filter(p => p.hid).reduce((t, p) => t + p.amount, 0);
    if (crewPay) addLedger(x, `Crew shares of the spoils (${d.pay.filter(p => p.hid).length} crewmen)`, -crewPay);
    if ($('#sp-tr', m.el).checked) for (const p of d.pay.filter(q => q.charId && q.amount)) {
      const ch = store.thaw(store.get('chars', p.charId)); if (!ch) continue;
      ch.credits = (+ch.credits || 0) + p.amount; store.put('chars', ch, 0); addLedger(x, `Share of the spoils: ${ch.name}`, -p.amount);
    }
    CP.markDivision(x, d);
    let ret = [];
    if ($('#sp-ret', m.el).checked) { ret = CP.retention(x); for (const r of ret) logRoll({ label: `${r.name}: stays after the division? 2D + MOR`, total: r.total, target: 6, effect: r.total - 6, dice: r.dice }); }
    store.put('ships', x, 0);
    $('#sp-out', m.el).innerHTML = ret.length ? `<p>${ret.map(r => `${esc(r.name)}: ${diceHTML(r.dice)} = ${r.total} ${r.stays ? 'stays' : '<b class="neg">leaves at the next Tolerant or better port</b>'}`).join('<br>')}</p>` : '<p>Done.</p>';
    $('#sp-ok', m.el).disabled = true; rerender();
  };
}

export function change(e, s) {
  if (e.target.id === 'cp-rates') { rateTable = e.target.value; return 'rerender'; }
  if (e.target.id === 'cp-set' && e.target.value !== '') { CP.setValue(s, +e.target.value); return 'save'; }
  const f = e.target.dataset.cpf; const id = e.target.closest('[data-hid]')?.dataset.hid;
  if (f && id) { const h = CP.hired(s).find(x => x.id === id); if (h) h[f] = +e.target.value || 0; return 'save'; }
  return false;
}

export async function click(b, s, { rerender, addLedger, root }) {
  const a = b.dataset.cp; if (!a) return false;
  const id = b.closest('[data-hid]')?.dataset.hid; const h = id && CP.hired(s).find(x => x.id === id);
  const save = () => { store.put('ships', s, 0); rerender(); };
  if (a === 'start') { CP.rollStart(s); logRoll({ label: `${s.name}: starting crew morale 1D+6`, total: CP.morale(s).mor }); save(); }
  if (a === 'check') {
    const why = $('#cp-why', root)?.value || CP.CHECK_REASONS[0]; const r = CP.check(s, why);
    logRoll({ label: `${s.name}: crew morale check (${why})`, total: r.total, target: CP.CHECK_TARGET, effect: r.total - CP.CHECK_TARGET, dice: r.dice });
    lastCheck = { ship: s.id, html: `<div class="result ${r.ok ? 'ok' : 'bad'}"><div class="dice">${diceHTML(r.dice)}</div><div><div class="big-num">${r.total}</div><div>${r.ok ? 'The crew hold firm' : `Failed: MOR −${r.loss} (1D)`}</div><div class="small muted">2D ${sgn(r.dm)} vs 8+</div></div></div>` };
    save();
  }
  if (a === 'lose') { CP.adjust(s, -1, CP.LOSS_REASONS[+b.dataset.i].toLowerCase()); save(); }
  if (a === 'gain') { CP.adjust(s, 1, CP.GAIN_REASONS[+b.dataset.i].toLowerCase()); save(); }
  if (a === 'months') { CP.chargeMonths(s); save(); }
  if (a === 'hire') { hireDialog(s, rerender); }
  if (a === 'setpay') { s.finance = s.finance || {}; s.finance.crewPay = CP.payroll(s); toast(`Crew salaries set to ${cr(CP.payroll(s))} a month`); save(); }
  if (a === 'spoils') spoilsDialog(s, rerender, addLedger);
  if (a === 'stay' && h) { h.leaving = false; save(); }
  if (a === 'dismiss' && h) { if (await confirmBox(`Remove ${h.name} from the crew?`, 'Remove')) { CP.removeHired(s, id, h.leaving ? 'leaves the ship after the division of the spoils' : 'leaves the ship'); save(); } }
  if (a === 'task' && h) {
    const q = CP.QUALITY[h.quality]; const key = b.dataset.k === 'key';
    openRoll({ title: `${h.name}: ${key ? 'key skill' : 'other skill'} check`, charKey: '', extra: [[`${q.name}, ${key ? `key skill (${CP.rateOf(rateTable, h.pos)?.[1] || h.pos})` : 'other skills'}`, key ? q.key : q.other]] });
  }
  return true;
}
