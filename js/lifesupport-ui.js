// The Life support stores card on the Ship sheet and its dialogs (house rule HR-8;
// app/docs/22-life-support.md). Rules are in lifesupport.js. Stores are tallied whenever the
// campaign clock changes, for every ship that has them, at the rate of the people aboard then.
import * as store from './store.js';
import * as LS from './lifesupport.js';
import * as M from './manifest.js';
import * as SD from './shipdesign.js';
import { $, esc, sgn, cr, modal, toast, logRoll, skillLevel } from './ui.js';
import { charDM } from './rules.js';
import { now, on } from './campaign.js';
import { stampStr } from './travel.js';
import { chronicle } from './log.js';

export const enabled = () => on('lsStores');

// Who uses stores: characters aboard and awake passengers (frozen ones use none)
export function peopleOf(s) {
  const p = M.people(s);
  return { chars: p.chars.length, pax: p.pax.map(x => ({ cls: x.cls })), biosphere: SD.fitCount(s, 'biosphere') };
}
export const useOf = s => LS.weeklyUse(s, peopleOf(s));

// Tally every ship with stores to the clock
export function tallyAll(t = now()) {
  if (!enabled()) return;
  for (const s of store.all('ships')) {
    if (!LS.has(s)) continue;
    const before = JSON.stringify(s.ls);
    LS.tally(s, useOf(s).use, t);
    if (JSON.stringify(s.ls) !== before) store.put('ships', s, 0);
  }
}
let last = null;
store.onChange(c => {
  if (c !== 'meta' && c !== '*') return;
  const t = JSON.stringify(now()); if (t === last) return; last = t;
  try { tallyAll(); } catch (e) { console.error(e); }
});

const engineer = s => { const c = (s.crew || []).find(x => x.role === 'Engineer' && x.charId); return c ? store.get('chars', c.charId) : null; };

export function cardHTML(s) {
  if (!enabled()) return '';
  const head = `<h3>Life support stores <span class="hint">house rule HR-8; Core p.154, p.82</span></h3>`;
  if (s.tons > 5000) return `<section class="card" id="ls-card">${head}<p class="small muted">Capital ships use High Guard Supply Units (HG p.53) instead (HR-8 point 9).</p></section>`;
  if (!LS.has(s)) return `<section class="card" id="ls-card">${head}
    <p class="small">Stores not set. A new ship starts full (${LS.capacity(s)} LSU: ${LS.PER_ROOM} a stateroom); a second-hand one has 1D × 4 a stateroom (HR-8 point 7).</p>
    <div class="row wrap"><button class="primary" data-ls="full">Full (${LS.capacity(s)} LSU)</button><button data-ls="used">Second-hand: roll</button>
      <label class="inline">Or <input id="ls-n" type="number" min="0" class="short" value="0"> LSU</label><button class="ghost" data-ls="set">Set</button></div></section>`;
  const L = s.ls, u = useOf(s), cap = LS.capacity(s), have = LS.stores(s), weeks = LS.weeksLeft(s, u.use);
  const pct = cap ? Math.max(0, Math.min(100, have / cap * 100)) : 0;
  const air = LS.airState(s); const warn = [];
  if ((+L.food || 0) <= 0) warn.push('No provisions: food and water are gone (Companion starvation and thirst, p.75–77).');
  if (air === 'loop') warn.push(`No plant stores: the air plant runs on its loop until ${stampStr(L.airUntil)}.${(+L.food || 0) > 0 ? ' A weekly Engineer (life support) Average (8+) check keeps it going a week more.' : ''}`);
  if (air === 'bad') warn.push('The air has gone bad: suffocation, 1D damage a minute without other life support (Core p.82).');
  if (u.overloaded) warn.push('More than 4 people a stateroom: the air plant can’t keep up. Treat it as running out of stores for air (HR-8 point 5).');
  else if (u.crowded) warn.push('More than 2 people a stateroom: the extras use 2 LSU each and sleep in common areas; the referee may give DM−1 on social checks aboard (HR-8 point 5).');
  if (air === 'ok' && have > 0 && weeks < 4) warn.push(`Stores for ${weeks} week${weeks === 1 ? '' : 's'} at this rate.`);
  const split = Math.abs((+L.food || 0) - (+L.plant || 0)) >= 0.5 ? ` (provisions ${+L.food || 0}, plant stores ${+L.plant || 0})` : '';
  return `<section class="card" id="ls-card">${head}
    <div class="bars"><div><div class="barlabel">Stores ${have} / ${cap} LSU${split}${LS.holdLSU(s) ? ` · ${LS.holdLSU(s)} in the hold (${LS.holdTons(s)} t of cargo)` : ''}</div><div class="bar"><span style="width:${pct}%" class="${weeks < 4 ? 'low' : ''}"></span></div></div></div>
    <p class="small">Uses <b>${+u.use.toFixed(1)} LSU a week</b>${u.parts.length ? ': ' + u.parts.map(esc).join(', ') : ''}. ${u.use > 0 ? `About ${weeks} week${weeks === 1 ? '' : 's'} left.` : 'Nobody aboard uses stores.'} This week so far: ${+(+L.acc || 0).toFixed(1)} LSU (settled, rounded up, on ${stampStr(LS.weekEnd(s))}).</p>
    ${warn.map(w => `<p class="small warn-box">${esc(w)}</p>`).join('')}
    <div class="row wrap">
      <button class="primary" data-ls="buy">Buy stores…</button>
      <label class="check"><input type="checkbox" data-ls-ration ${L.ration ? 'checked' : ''}> Half rations (each week counts as starvation)</label>
      <label class="inline">Extra LSU a week <input id="ls-adj" data-ls-adj type="number" class="short" value="${esc(+L.adj || 0)}" title="Animals, exotic needs (×2), large creatures; negative for someone on fast drug (HR-8 point 4)"></label>
      ${air === 'loop' && (+L.food || 0) > 0 ? '<button data-ls="aircheck">Engineer (life support) check</button>' : ''}
    </div>
    <details class="small"><summary>Correct the stores by hand</summary><div class="row wrap">
      <label class="inline">Provisions <input id="ls-food" data-ls-k="food" type="number" min="0" step="0.5" class="short" value="${esc(+L.food || 0)}"></label>
      <label class="inline">Plant stores <input id="ls-plant" data-ls-k="plant" type="number" min="0" step="0.5" class="short" value="${esc(+L.plant || 0)}"></label>
      <span class="muted">An LSU is half provisions (food and water), half plant stores (air consumables, filters, spares).</span></div></details>
    <p class="small muted">The Cr1,000 a stateroom still goes in the monthly life support; the Cr1,000 a person is replaced by buying stores (HR-8 point 2).</p>
  </section>`;
}

// Change events from the card. Returns true if it handled one.
export function change(el, s) {
  if (!LS.has(s)) return false;
  if (el.dataset.lsRation != null) {
    LS.tally(s, useOf(s).use);
    s.ls.ration = el.checked;
    chronicle('stores', `${s.name}: ${el.checked ? 'half rations from now on' : 'back to full rations'}.`, { shipId: s.id });
    return true;
  }
  if (el.dataset.lsAdj != null) { LS.tally(s, useOf(s).use); s.ls.adj = +el.value || 0; return true; }
  if (el.dataset.lsK) { const v = Math.max(0, Math.round((+el.value || 0) * 2) / 2); s.ls[el.dataset.lsK] = v; if (el.dataset.lsK === 'plant' && v > 0) s.ls.airUntil = null; return true; }
  return false;
}

export async function click(b, s, { save, rerender, addLedger }) {
  const a = b.dataset.ls;
  if (a === 'full' || a === 'used' || a === 'set') {
    const n = LS.setup(s, a === 'set' ? +($('#ls-n')?.value || 0) : a);
    logRoll({ label: `${s.name}: life support stores set to ${n} LSU${a === 'used' ? ' (second-hand: 1D × 4 a stateroom)' : ''}`, total: n });
    save(s, 0); rerender(); return;
  }
  if (a === 'aircheck') {
    const ch = engineer(s);
    const dm = ch ? skillLevel(ch, 'Engineer', 'life support').level + charDM(+ch.chars?.EDU || 0) : -3;
    const nat = LS.roll('2D'); const ok = nat + dm >= 8;
    const msg = LS.airCheck(s, ok);
    logRoll({ label: `${s.name}: Engineer (life support) 8+ for the air plant${ch ? ` (${ch.name})` : ' (nobody at the Engineer station)'}: ${msg}`, total: nat + dm, effect: nat + dm - 8, target: 8 });
    chronicle('stores', `${s.name}: ${msg}.`, { shipId: s.id });
    save(s, 0); rerender(); toast(msg); return;
  }
  if (a === 'buy') buyDialog(s, { save, rerender, addLedger });
}

function buyDialog(s, { save, rerender, addLedger }) {
  const sys = s.location?.hex ? store.get('systems', s.location.hex) : null;
  const o = LS.offer(s, sys); save(s, 0);   // a Class D supply roll is kept for the visit
  const cap = LS.capacity(s), have = LS.stores(s), u = useOf(s);
  const room = Math.max(0, cap - have);
  const def = o.kind === 'lsu' ? (o.limit != null ? Math.min(room, o.limit) : room) : Math.max(1, Math.ceil(u.people * 4));
  const m = modal(`Buy life support stores: ${sys?.name || 'no system'}`, o.kind === 'none'
    ? `<p>Nothing for sale here: ${esc(o.why || '')}${o.cls ? ` (Class ${esc(o.cls)})` : ''}.</p>`
    : `<p class="small">${o.kind === 'lsu'
        ? `Class ${esc(o.cls)} starport: Cr${o.price} an LSU${o.limit != null ? `, only ${o.limit} for sale this visit (2D × 5)` : ', any amount'}.`
        : `Class ${esc(o.cls)}: no plant stores. Provisions from the locals at the referee's call: Cr${LS.PROVISIONS} a person-week: one person's food and water for a week, the provisions half of an LSU.`}
       Aboard ${have} / ${cap} LSU; uses ${+u.use.toFixed(1)} a week (HR-8 point 6).</p>
      <div class="row wrap"><label class="inline">${o.kind === 'lsu' ? 'LSU' : 'Person-weeks'} <input id="lb-n" type="number" min="0" class="short" value="${def}"></label>
        <label class="check"><input type="checkbox" id="lb-short"> Roll for a shortage (2D: 2 is ×1.5, 12 is ×0.75)</label></div>
      <p id="lb-cost" class="small"></p>
      <div class="row end"><button class="primary" id="lb-go">Buy</button></div><div id="lb-out"></div>`);
  if (o.kind === 'none') return;
  let factor = 1;
  const show = () => {
    const n = Math.max(0, +$('#lb-n', m.el).value || 0); const unit = Math.round(o.price * factor / 5) * 5;
    const over = o.kind === 'lsu' ? Math.max(0, have + n - cap) : 0;
    $('#lb-cost', m.el).innerHTML = `${n} × Cr${unit} = <b>${cr(n * unit)}</b>${factor !== 1 ? ` (shortage ×${factor})` : ''}. Ship funds ${cr(+s.finance?.funds || 0)}.${over ? ` ${over} LSU over capacity go in the hold: ${Math.round(over / LS.PER_TON * 100) / 100} t of cargo.` : ''}${o.limit != null && n > o.limit ? ` Only ${o.limit} for sale.` : ''}`;
  };
  $('#lb-n', m.el).addEventListener('input', show);
  $('#lb-short', m.el).addEventListener('change', e => {
    if (!e.target.checked) { factor = 1; show(); return; }
    const r = LS.shortage(); factor = r.factor; e.target.disabled = true;
    logRoll({ label: `${sys?.name || 'Port'}: life support shortage roll ${r.roll}${r.factor !== 1 ? `, price ×${r.factor}` : ', no change'}`, total: r.roll });
    show();
  });
  show();
  $('#lb-go', m.el).onclick = () => {
    const fresh = store.get('ships', s.id) || s;
    LS.tally(fresh, useOf(fresh).use);
    const r = LS.buy(fresh, sys, +$('#lb-n', m.el).value || 0, { factor, addLedger });
    if (!r) { toast('Nothing bought'); return; }
    save(fresh, 0); rerender(); m.close();
    toast(`Bought ${r.kind === 'lsu' ? r.n + ' LSU' : r.n + ' person-weeks of provisions'} for ${cr(r.cost)}`);
  };
}
