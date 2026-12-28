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
import { parseUWP } from './rules.js';
import * as F from './food.js';
import * as FG from './forage.js';
import * as FU from './forage-ui.js';

export const enabled = () => on('lsStores');

// Who uses stores: characters aboard and awake passengers (frozen ones use none)
export function peopleOf(s) {
  const p = M.people(s);
  return { chars: p.chars.length, pax: p.pax.map(x => ({ cls: x.cls })), biosphere: SD.fitCount(s, 'biosphere'), air: airOf(s) };
}
// Landed and open to the air at this system (HR-9 point 5): the mainworld's atmosphere sets the plant stores used.
// The tick lapses when the ship is somewhere else (F4).
export const openHere = s => !!(on('forage') && s.ls?.open && s.ls.open === s.location?.hex);
export function airOf(s) {
  if (!openHere(s)) return 1;
  const u = parseUWP(store.get('systems', s.location.hex)?.uwp); return u ? FG.airFactor(u.atm) : 1;
}
export const useOf = s => LS.weeklyUse(s, peopleOf(s));

// Tally every ship with stores to the clock
export function tallyAll(t = now()) {
  if (!enabled()) return;
  for (const s of store.all('ships')) {
    if (!LS.has(s)) continue;
    const before = JSON.stringify(s.ls);
    LS.tally(s, useOf(s), t);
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
  const L = s.ls, u = useOf(s), cap = LS.capacity(s), have = LS.stores(s), weeks = Math.min(u.use > 0 ? Math.floor((+s.ls.food || 0) / u.use) : Infinity, u.plant > 0 ? Math.floor((+s.ls.plant || 0) / u.plant) : Infinity);
  const pct = cap ? Math.max(0, Math.min(100, have / cap * 100)) : 0;
  const air = LS.airState(s); const warn = [];
  if (L.sick) warn.push(`The foraged ${L.sick.name} eaten in the week to ${stampStr(L.sick.at)} was harmful: a toxin or disease for those who ate it (Companion p.67–74).`);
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
    ${warn.map(w => `<p class="small warn-box">${esc(w)}</p>`).join('')}${L.sick ? '<button class="ghost small" data-ls="sickok">Dealt with</button>' : ''}
    <div class="row wrap">
      <button class="primary" data-ls="buy">Buy stores…</button>
      <label class="check"><input type="checkbox" data-ls-ration ${L.ration ? 'checked' : ''}> Half rations (each week counts as starvation)</label>
      <label class="inline">Extra LSU a week <input id="ls-adj" data-ls-adj type="number" class="short" value="${esc(+L.adj || 0)}" title="Animals, exotic needs (×2), large creatures; negative for someone on fast drug (HR-8 point 4)"></label>
      ${air === 'loop' && (+L.food || 0) > 0 ? '<button data-ls="aircheck">Engineer (life support) check</button>' : ''}
    </div>
    ${extrasHTML(s)}
    <details class="small"><summary>Correct the stores by hand</summary><div class="row wrap">
      <label class="inline">Provisions <input id="ls-food" data-ls-k="food" type="number" min="0" step="0.5" class="short" value="${esc(+L.food || 0)}"></label>
      <label class="inline">Plant stores <input id="ls-plant" data-ls-k="plant" type="number" min="0" step="0.5" class="short" value="${esc(+L.plant || 0)}"></label>
      <span class="muted">An LSU is half provisions (food and water), half plant stores (air consumables, filters, spares).</span></div></details>
    <p class="small muted">The Cr1,000 a stateroom still goes in the monthly life support; the Cr1,000 a person is replaced by buying stores (HR-8 point 2).</p>
  </section>`;
}

// HR-9 and HR-10 lines on the card: the open-air tick, Forage…, the food band here, the variety aboard
function extrasHTML(s) {
  const L = s.ls, sys = s.location?.hex ? store.get('systems', s.location.hex) : null, out = [];
  if (on('foodScore') && sys) { const f = F.score(sys); if (f) out.push(`<p class="small">Food here (${esc(sys.name || sys.id)}): <b>${esc(f.band.name)}</b>, score ${f.score}; food prices ×${f.band.factor}, supply ${esc(f.band.supply.toLowerCase())}, variety ${esc(f.variety)} (HR-10).</p>`); }
  if (on('foodScore') && L.variety) { const dm = F.VARIETY_DM[L.variety] || 0; out.push(`<p class="small">Provisions aboard from ${esc(L.varietyFrom || 'port')}: variety ${esc(L.variety)}${dm ? `; Steward checks to keep high passengers content DM${sgn(dm)}` : ''} (HR-10 point 5).</p>`); }
  if (on('forage') && sys) {
    const u = parseUWP(sys.uwp); const fx = u ? FG.airFactor(u.atm) : 1; const p = L.forage;
    out.push(`<div class="row wrap"><label class="check"><input type="checkbox" data-ls-open ${openHere(s) ? 'checked' : ''}> Landed and open to the air here${fx < 1 ? ` (atmosphere ${u.atm}: ${fx ? 'half' : 'no'} plant stores used)` : ' (this atmosphere saves nothing)'}</label>
      <button data-ls="forage">Forage…</button>${p && (p.food > 0 || p.water > 0) ? `<span class="small muted">Foraged, not yet stored: ${p.food} person-days of food, ${p.water} person-weeks of water</span>` : ''}</div>`);
  }
  return out.join('');
}

// Change events from the card. Returns true if it handled one.
export function change(el, s) {
  if (!LS.has(s)) return false;
  if (el.dataset.lsRation != null) {
    LS.tally(s, useOf(s));
    s.ls.ration = el.checked;
    chronicle('stores', `${s.name}: ${el.checked ? 'half rations from now on' : 'back to full rations'}.`, { shipId: s.id });
    return true;
  }
  if (el.dataset.lsOpen != null) { LS.tally(s, useOf(s)); s.ls.open = el.checked ? s.location?.hex || null : null; return true; }
  if (el.dataset.lsAdj != null) { LS.tally(s, useOf(s)); s.ls.adj = +el.value || 0; return true; }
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
  if (a === 'sickok') { delete s.ls.sick; save(s, 0); rerender(); return; }
  if (a === 'buy') buyDialog(s, { save, rerender, addLedger });
  if (a === 'forage') FU.dialog(s, { save, rerender, useOf });
}

function buyDialog(s, { save, rerender, addLedger }) {
  const sys = s.location?.hex ? store.get('systems', s.location.hex) : null;
  const m = modal(`Buy life support stores: ${sys?.name || 'no system'}`, `<div id="lb-body"></div>`);
  let mode = 'stores', factor = 1, rolled = false;
  const draw = () => {
    const o = LS.offer(s, sys, { mode }); save(s, 0);   // a limited supply is rolled once and kept for the visit
    const cap = LS.capacity(s), have = LS.stores(s), u = useOf(s);
    const room = Math.max(0, cap - (mode === 'plant' ? Math.floor(+s.ls.plant || 0) : have));
    const def = o.kind === 'provisions' ? Math.max(1, Math.ceil(u.people * 4)) : (o.limit != null ? Math.min(room, o.limit) : room);
    const plantOK = !!F.PLANT_ONLY[LS.portOf(sys).cls] && sys;
    const band = o.band ? ` ${esc(o.band.name)} world (food score ${o.fs.score}, HR-10): food ×${o.band.factor}, supply ${esc(o.band.supply.toLowerCase())}, variety ${esc(o.fs.variety)}.` : '';
    const what = o.kind === 'lsu' ? `Class ${esc(o.cls)} starport: Cr${o.price} an LSU${o.limit != null ? `, only ${o.limit} for sale this visit (${o.dice} × 5)` : ', any amount'}.`
      : o.kind === 'plant' ? `Plant stores alone (air consumables, filters, spares), for a ship with provisions from elsewhere: Cr${o.price} each, half the port price (HR-10 point 4).`
      : o.kind === 'provisions' ? `Class ${esc(o.cls)}: no plant stores. Provisions from the locals at the referee's call: Cr${o.price} a person-week, one person's food and water for a week${o.limit != null ? `; only ${o.limit} this visit (${o.dice} × 5)` : ''}.` : '';
    $('#lb-body', m.el).innerHTML = `
      ${plantOK ? `<div class="chips" role="tablist"><button class="chip ${mode === 'stores' ? 'on' : ''}" data-lbm="stores">Stores (LSU)</button><button class="chip ${mode === 'plant' ? 'on' : ''}" data-lbm="plant">Plant stores only</button></div>` : ''}
      ${o.kind === 'none' ? `<p>Nothing for sale here: ${esc(o.why || '')}${o.cls ? ` (Class ${esc(o.cls)})` : ''}.${band}</p>${o.band?.supply === 'Short' ? '<p class="small muted">The government may forbid taking food off-world at all (referee’s call).</p>' : ''}` : `
      <p class="small">${what}${band} Aboard ${have} / ${cap} LSU; uses ${+u.use.toFixed(1)} a week (HR-8 point 6).</p>
      <div class="row wrap"><label class="inline">${o.kind === 'provisions' ? 'Person-weeks' : 'LSU'} <input id="lb-n" type="number" min="0" class="short" value="${def}"></label>
        <label class="check"><input type="checkbox" id="lb-short" ${rolled ? 'checked disabled' : ''}> Roll for a shortage (2D: 2 is ×1.5, 12 is ×0.75)</label></div>
      <p id="lb-cost" class="small"></p>
      <div class="row end"><button class="primary" id="lb-go">Buy</button></div>`}`;
    if (o.kind === 'none') return;
    const show = () => {
      const n = Math.max(0, +$('#lb-n', m.el).value || 0); const unit = Math.round(o.price * factor / 5) * 5;
      const over = o.kind === 'lsu' ? Math.max(0, have + n - cap) : 0;
      $('#lb-cost', m.el).innerHTML = `${n} × Cr${unit} = <b>${cr(n * unit)}</b>${factor !== 1 ? ` (shortage ×${factor})` : ''}. Ship funds ${cr(+s.finance?.funds || 0)}.${over ? ` ${over} LSU over capacity go in the hold: ${Math.round(over / LS.PER_TON * 100) / 100} t of cargo.` : ''}${o.limit != null && n > o.limit ? ` Only ${o.limit} for sale.` : ''}`;
    };
    $('#lb-n', m.el).addEventListener('input', show);
    $('#lb-short', m.el).addEventListener('change', e => {
      if (!e.target.checked) return;
      const r = LS.shortage(); factor = r.factor; rolled = true; e.target.disabled = true;
      logRoll({ label: `${sys?.name || 'Port'}: life support shortage roll ${r.roll}${r.factor !== 1 ? `, price ×${r.factor}` : ', no change'}`, total: r.roll });
      show();
    });
    show();
    $('#lb-go', m.el).onclick = () => {
      const fresh = store.get('ships', s.id) || s;
      LS.tally(fresh, useOf(fresh));
      const r = LS.buy(fresh, sys, +$('#lb-n', m.el).value || 0, { factor, addLedger, mode });
      if (!r) { toast('Nothing bought'); return; }
      save(fresh, 0); rerender(); m.close();
      toast(`Bought ${r.kind === 'provisions' ? r.n + ' person-weeks of provisions' : r.n + (r.kind === 'plant' ? ' LSU of plant stores' : ' LSU')} for ${cr(r.cost)}`);
    };
  };
  m.el.addEventListener('click', e => { const b = e.target.closest('[data-lbm]'); if (b) { mode = b.dataset.lbm; draw(); } });
  draw();
}
