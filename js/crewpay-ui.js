// The Crew & morale tab of the Ship view (Pirates of Drinax p.10-12; HR-22; app/docs/26-play-aids.md §4).
// Rules are in crewpay.js.
import * as store from './store.js';
import * as CP from './crewpay.js';
import { $, esc, sgn, cr, modal, toast, confirmBox, logRoll, openRoll, diceHTML } from './ui.js';
import { nameBtn } from './names-ui.js';
import { stampStr } from './travel.js';
import { charDM } from './rules.js';
import * as SB from './sheet-ui.js';

let rateTable = 'drinax', lastCheck = null;   // the last morale check, shown until the next
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const STATE = { unset: ['', 'Not set'], steady: ['ok', 'Steady'], discontent: ['warn', 'Discontented'], mutiny: ['red', 'Mutiny!'] };

// Option B (spec 27): read-only sheet; inputs sit in drawers that use data-cp="drw" / "drwclose",
// because the Ship page has drawers of its own.
const ui = { drawer: null };
const own = h => h.replace(/data-drawer-close(="")?/g, 'data-cp="drwclose"');
const pn = (k, label = 'Edit') => `<button class="b-pen word" data-cp="drw" data-k="${k}">${esc(label)}</button>`;
const shareStr = n => (+n === 0.5 ? '½' : String(n ?? 0));

export function html(s) {
  if (!s) return `<div class="b-sheet">${SB.blk('Crew & morale', '<p style="margin:0">Add a ship on the Ship sheet first.</p>')}</div>`;
  const m = CP.morale(s); const st = CP.state(m.mor); const due = CP.monthsDue(s); const hs = CP.hired(s);
  const pay = CP.payroll(s), now = +s.finance?.crewPay || 0;
  const whySel = `<select id="cp-why" aria-label="Morale check for">${CP.CHECK_REASONS.map(r => opt(r, '', r)).join('')}</select>`;
  const out = lastCheck && lastCheck.ship === s.id ? lastCheck.html : '';
  const warn = `${st === 'mutiny' ? '<p class="neg" style="margin:0"><b>MOR 0: the crew mutiny</b> and try to overthrow the leadership and seize the ship.</p>' : st === 'discontent' ? '<p class="neg" style="margin:0">The crew are discontented (MOR 3 or less, interpretation CM3).</p>' : ''}
    ${due ? `<p class="neg" style="margin:0">${due} month${due === 1 ? '' : 's'} without a division of the spoils: MOR −1 each. <button data-cp="months">Apply −${due}</button></p>` : ''}`;
  const tag = STATE[st][1] && st !== 'unset' ? ` <span class="tag ${STATE[st][0]}">${STATE[st][1]}</span>` : '';
  const facts = m.mor == null ? '' : `DM ${sgn(charDM(m.mor))} · last division of the spoils ${esc(CP.since(m.lastDivision))}`;
  const moraleDesk = m.mor == null
    ? SB.blk('Crew morale · Pirates of Drinax p.12', `<p style="margin:0">Morale is a characteristic of the whole crew. It starts at 1D+6.</p><button class="primary" data-cp="start">Roll starting morale (1D+6)</button>`, { cls: 'b-turn', right: pn('set', 'Set') })
    : SB.blk('Crew morale · Pirates of Drinax p.12', `<div class="b-mor"><b class="b-morv">${m.mor}</b><div class="b-sub">${facts}${tag}<br>Checks are 2D + DM, 8+.</div></div>
      <label class="b-cpwhy">Check for ${whySel}</label><button class="primary" data-cp="check">MOR check (2D + DM, 8+)</button>${out ? `<div aria-live="polite">${out}</div>` : ''}${warn}`, { cls: 'b-turn', right: pn('set', 'Set') });
  const moralePh = m.mor == null
    ? SB.blk('Crew morale', `<p style="margin:0">Morale is a characteristic of the whole crew. It starts at 1D+6.</p><div class="b-grid" style="--n:2"><button class="primary" data-cp="start">Roll 1D+6</button><button data-cp="drw" data-k="set">Set it</button></div>`)
    : `<section class="b-blk b-morph"><div class="b-morbox"><span class="b-lbl">Morale</span><b class="b-morv">${m.mor}</b></div><div class="b-sheet" style="flex:1"><button class="primary" data-cp="check">MOR check (2D + DM, 8+)</button>
      <label class="b-cpwhy">Check for ${whySel}</label><div class="b-sub" style="font-size:12px">${facts}${tag} · <button class="b-pen word" data-cp="drw" data-k="set">Set or reroll</button></div></div></section>${out ? `<div aria-live="polite">${out}</div>` : ''}${warn}`;
  const changes = m.mor == null ? '' : SB.blk('What changed it this month', `<div class="b-chips">${CP.GAIN_REASONS.map((r, i) => `<button class="b-chip" data-cp="gain" data-i="${i}" title="${esc(r)}">+1 ${esc(r.toLowerCase())}</button>`).join('')}${CP.LOSS_REASONS.map((r, i) => `<button class="b-chip" data-cp="lose" data-i="${i}" title="${esc(r)}">−1 ${esc(r.replace('A month without a division of the spoils', 'no division of the spoils').toLowerCase())}</button>`).join('')}</div>`);
  const hiredRows = hs.map(h => { const q = CP.QUALITY[h.quality]; return `<button class="b-lr" data-cp="drw" data-k="hire:${esc(h.id)}"><span><b>${esc(h.name)}</b>${h.leaving ? ' <span class="tag warn">leaving</span>' : ''}<span class="b-sub" style="display:block;font-size:12px">${esc(h.pos)} · ${esc(q.name)} · ${cr(h.pay)} a month · ${shareStr(h.shares)} share${+h.shares === 1 ? '' : 's'}</span></span><span class="b-sub">›</span></button>`; }).join('') || '<p class="b-sub" style="margin:10px">No hired crew.</p>';
  const hiredTable = `<table class="b-tb"><thead><tr><th scope="col">Name</th><th scope="col">Position</th><th scope="col">Quality</th><th scope="col" class="n">Pay / mo</th><th scope="col" class="n">Shares</th><th scope="col" class="n"><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${hs.map(h => { const q = CP.QUALITY[h.quality]; return `<tr data-hid="${esc(h.id)}"><td><b>${esc(h.name)}</b>${h.leaving ? ' <span class="tag warn">leaving at the next Tolerant port</span>' : ''}${h.note ? `<div class="b-sub" style="font-size:12px;white-space:normal">${esc(h.note)}</div>` : ''}</td><td>${esc(h.pos)}</td><td>${esc(q.name)}</td><td class="n">${cr(h.pay)}</td><td class="n">${shareStr(h.shares)}</td>
      <td class="n"><span class="b-acts"><button data-cp="dismiss">Leaves…</button><button class="b-pen word" data-cp="drw" data-k="hire:${esc(h.id)}">Edit</button></span></td></tr>`; }).join('') || '<tr><td colspan="6" class="b-sub">No hired crew yet.</td></tr>'}</tbody></table>`;
  const payLine = `<span>Monthly pay <b>${cr(pay)}</b> · ship's crew salaries now <b>${cr(now)}</b></span>`;
  const rates = (sel) => `${sel ? `<label class="b-cpwhy">Table <select id="cp-rates">${Object.entries(CP.RATES).map(([k, r]) => opt(k, rateTable, r.name)).join('')}</select></label>` : ''}<table class="b-tb"><thead><tr><th scope="col">Position</th><th scope="col">Key skill</th><th scope="col" class="n">Salary</th></tr></thead><tbody>${CP.RATES[rateTable].rows.map(([p, k, c]) => `<tr><td>${esc(p)}</td><td style="white-space:normal">${esc(k)}</td><td class="n">${cr(c)}</td></tr>`).join('')}</tbody></table>
    <p class="b-sub" style="font-size:12px;margin:0">Base salary a month. Pirate crew are paid twice: their salary, and a share of the loot at each division of the spoils. A green recruit has DM+0 for key skills and DM−2 for others; average DM+1/+0; good DM+2/+1; excellent DM+3/+2; legendary DM+4/+2 (PoD p.10–11). Zero-G in the Drinax table is Vacc Suit in Mongoose 2e.</p>`;
  const phone = `<div class="b-ph b-sheet">${moralePh}${changes}
    <section class="b-blk" style="padding:0;gap:0"><div class="b-lr" style="padding:0 10px;min-height:40px"><span class="b-lbl">Hired crew · ${hs.length}</span><button class="primary" data-cp="hire" style="min-height:32px">Hire…</button></div>${hiredRows}</section>
    <dl class="b-kv" style="padding:0 4px"><dt>Monthly pay</dt><dd>${cr(pay)}</dd><dt>Ship's crew salaries</dt><dd>${cr(now)}${hs.length && pay !== now ? ` · <button class="b-pen word" data-cp="setpay">Use ${cr(pay)}</button>` : ''}</dd></dl>
    <div class="b-grid" style="--n:2"><button data-cp="spoils">Division of the spoils…</button><button data-cp="drw" data-k="rates">Pay rates</button></div></div>`;
  const desk = `<div class="b-dk b-cpcols"><div class="b-sheet">${moraleDesk}${changes}</div>
    ${SB.blk(`Hired crew · ${hs.length} aboard`, `${hiredTable}<div class="b-lr" style="padding:0;border:0">${payLine}<button data-cp="setpay" ${hs.length ? '' : 'disabled'} title="Puts the payroll into the ship's Crew salaries / month">Use as crew salaries</button></div>`, { right: '<span class="b-acts"><button data-cp="spoils">Division of the spoils…</button><button class="primary" data-cp="hire">Hire a crewman…</button></span>' })}
    ${SB.blk('Pay rates', rates(true))}</div>`;
  return `${phone}${desk}${overlay(s, m, hs)}`;
}

function overlay(s, m, hs) {
  const d = ui.drawer; if (!d) return '';
  const D = (title, body, wide) => own(SB.drawer(title, body, { wide }));
  if (d === 'set') return D('Crew morale', `<label>Set morale<input id="cp-set" type="number" min="0" max="${CP.MOR_MAX}" value="${m.mor ?? ''}"></label>
    <button data-cp="start">${m.mor == null ? 'Roll starting morale (1D+6)' : 'Reroll starting morale (1D+6)'}</button>
    ${(m.history || []).length ? `<h3 class="b-lbl" style="margin-top:12px">History</h3><ol class="rolllog small" style="margin:0">${m.history.map(h => `<li><span class="b-sub">${esc(stampStr(h.at))}</span> ${h.from ?? '–'} → <b>${h.to}</b> ${esc(h.why)}</li>`).join('')}</ol>` : ''}
    <p class="small muted">Check morale when the ship is endangered (Hull under 10%), the crew are ordered to risk their lives, endure undue hardship, or the leadership is divided. A failed check costs 1D. MOR drops 1 a month without a division of the spoils (Pirates of Drinax p.12; HR-22).</p>`);
  if (d === 'rates') return D('Pay rates', `<label>Table<select id="cp-rates">${Object.entries(CP.RATES).map(([k, r]) => opt(k, rateTable, r.name)).join('')}</select></label>${ratesBody()}`);
  if (d.startsWith('hire:')) {
    const h = hs.find(x => x.id === d.slice(5));
    if (h) { const q = CP.QUALITY[h.quality];
      return D(h.name, `<div data-hid="${esc(h.id)}"><p class="b-sub" style="margin-top:0">${esc(h.pos)} (key skills ${esc(CP.rateOf(rateTable, h.pos)?.[1] || '–')}) · ${esc(q.name)}: key skills DM${sgn(q.key)}, others DM${sgn(q.other)}${h.leaving ? ' · <b class="neg">leaving at the next Tolerant port</b>' : ''}</p>${h.note ? `<p style="margin-top:0">${esc(h.note)}</p>` : ''}
        <div class="b-grid" style="--n:2"><label>Pay / month<input id="cp-pay-${esc(h.id)}" type="number" data-cpf="pay" value="${h.pay}"></label><label>Shares<input id="cp-sh-${esc(h.id)}" type="number" min="0" step="0.5" data-cpf="shares" value="${h.shares}"></label></div>
        <div class="b-grid" style="--n:2;margin-top:10px"><button data-cp="task" data-k="key">Key skill check</button><button data-cp="task" data-k="other">Other skill check</button>${h.leaving ? '<button data-cp="stay">Stays after all</button>' : ''}<button class="ghost danger" data-cp="dismiss">Leaves the crew…</button></div></div>`); }
  }
  ui.drawer = null; return '';
}
const ratesBody = () => `<table class="b-tb"><thead><tr><th scope="col">Position</th><th scope="col">Key skill</th><th scope="col" class="n">Salary</th></tr></thead><tbody>${CP.RATES[rateTable].rows.map(([p, k, c]) => `<tr><td>${esc(p)}</td><td style="white-space:normal">${esc(k)}</td><td class="n">${cr(c)}</td></tr>`).join('')}</tbody></table>
  <p class="small muted">Base salary a month. A green recruit has DM+0 for key skills and DM−2 for others; average DM+1/+0; good DM+2/+1; excellent DM+3/+2; legendary DM+4/+2 (PoD p.10–11).</p>`;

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
  if (a === 'drw') { ui.drawer = b.dataset.k; rerender(); SB.focusDrawer(); return true; }
  if (a === 'drwclose') { ui.drawer = null; rerender(); return true; }
  if (['hire', 'spoils'].includes(a)) ui.drawer = null;
  const id = b.closest('[data-hid]')?.dataset.hid; const h = id && CP.hired(s).find(x => x.id === id);
  const save = () => { store.put('ships', s, 0); rerender(); };
  if (a === 'start') { CP.rollStart(s); logRoll({ label: `${s.name}: starting crew morale 1D+6`, total: CP.morale(s).mor }); save(); }
  if (a === 'check') {
    const why = $('#cp-why', b.closest('.b-ph, .b-dk') || root)?.value || CP.CHECK_REASONS[0]; const r = CP.check(s, why);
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
  if (a === 'dismiss' && h) { if (await confirmBox(`Remove ${h.name} from the crew?`, 'Remove')) { CP.removeHired(s, id, h.leaving ? 'leaves the ship after the division of the spoils' : 'leaves the ship'); ui.drawer = null; save(); } }
  if (a === 'task' && h) {
    const q = CP.QUALITY[h.quality]; const key = b.dataset.k === 'key';
    openRoll({ title: `${h.name}: ${key ? 'key skill' : 'other skill'} check`, charKey: '', extra: [[`${q.name}, ${key ? `key skill (${CP.rateOf(rateTable, h.pos)?.[1] || h.pos})` : 'other skills'}`, key ? q.key : q.other]] });
  }
  return true;
}
