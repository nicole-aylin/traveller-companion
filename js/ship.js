import * as store from './store.js';
import { SHIP_RANGES, SHIP_WEAPONS, CREW_ROLES } from './rules.js';
import { rollExpr, nd, sum } from './dice.js';
import { $, esc, sgn, cr, renderInto, setPath, openRoll, confirmBox, modal, diceHTML, logRoll, skillLevel, toast } from './ui.js';
import { now } from './campaign.js';
import { effective } from './crew.js';
import * as SX from './shipx.js';
import { nameBtn } from './names-ui.js';
import * as P from './ports.js';
import * as C from './companion.js';
import { opts } from './campaign.js';
import { hazardToolsDialog } from './hazui.js';
import * as B from './biz.js';
import * as D from './damage.js';
import * as DU from './damage-ui.js';
import * as SD from './shipdesign.js';
import * as CU from './combat-ui.js';
import * as V from './vehicles.js';
import * as VU from './vehicles-ui.js';
import * as LG from './log.js';
import * as M from './manifest.js';
import * as MU from './manifest-ui.js';
import * as LS from './lifesupport.js';
import * as LSU from './lifesupport-ui.js';
import * as TF from './traffic.js';
import { stampStr } from './travel.js';
import * as KU from './locker-ui.js';
import * as UK from './upkeep.js';
import * as CPU from './crewpay-ui.js';

let wind = 'none';
let view = 'sheet'; // 'sheet', 'combat' (the space combat tracker) or 'vehicles'

let current = null;
let rangeIdx = 3;
export const currentShipId = () => current || store.all('ships')[0]?.id;
export const setCurrentShip = id => { current = id; };

const BLANK = () => ({
  name: 'New Ship', cls: 'Free Trader', type: 'A', tl: 12, tons: 200,
  hull: { max: 80, cur: 80 }, armour: 2, thrust: 1, jump: 1, power: 60,
  fuel: { max: 41, cur: 41 }, unrefined: false, streamlined: true, fuelProc: 0, maintMonths: 0,
  computer: 'Computer/5', software: 'Manoeuvre/0, Jump Control/1, Library', sensors: { type: 'Civilian', dm: -2 },
  weapons: [], crew: [{ role: 'Pilot', charId: '' }, { role: 'Astrogator', charId: '' }, { role: 'Engineer', charId: '' }],
  staterooms: 10, lowBerths: 20, cargo: { cap: 81, lots: [] }, location: { hex: '' },
  finance: { funds: 0, mortgage: 0, maintenance: 0, crewPay: 0, life: 0, other: 0 }, ledger: [], crits: '', notes: ''
});

// Spare parts take cargo space (interpretation D8), and so do carried vehicles not in a bay (15 V6)
export const cargoUsed = s => Math.round(((s.cargo?.lots || []).reduce((t, l) => t + (+l.tons || 0), 0) + (+s.spares || 0) + V.cargoTons(s.id) + M.cargoTons(s) + (LSU.enabled() ? LS.holdTons(s) : 0) + KU.cargoTons(s)) * 10) / 10;
const crewFor = (s, role) => { const c = (s.crew || []).find(x => x.role === role && x.charId); return c ? store.get('chars', c.charId) : null; };
const monthly = f => ['mortgage', 'maintenance', 'crewPay', 'life', 'other'].reduce((t, k) => t + (+f?.[k] || 0), 0);

export function render(root) {
  const ships = store.all('ships').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (!current || !store.get('ships', current)) current = ships[0]?.id || null;
  const s = current && store.get('ships', current);
  renderInto(root, `
    <div class="toolbar">
      <div class="chips" role="tablist" aria-label="Ships">${ships.map(x => `<button role="tab" class="chip ${x.id === current ? 'on' : ''}" data-pick="${esc(x.id)}" aria-selected="${x.id === current}">${esc(x.name || 'Unnamed')}</button>`).join('')}</div>
      <button class="primary" data-act="new">New ship</button>
    </div>
    <div class="chips tabs" role="tablist" aria-label="Ship view"><button role="tab" class="chip ${view === 'sheet' ? 'on' : ''}" data-shiptab="sheet" aria-selected="${view === 'sheet'}">Ship sheet</button><button role="tab" class="chip ${view === 'combat' ? 'on' : ''}" data-shiptab="combat" aria-selected="${view === 'combat'}">Space combat${CU.hasActive() ? ' <span class="tag warn">in progress</span>' : ''}</button><button role="tab" class="chip ${view === 'vehicles' ? 'on' : ''}" data-shiptab="vehicles" aria-selected="${view === 'vehicles'}">Vehicles${store.all('vehicles').length ? ` <span class="small">${store.all('vehicles').length}</span>` : ''}</button><button role="tab" class="chip ${view === 'crew' ? 'on' : ''}" data-shiptab="crew" aria-selected="${view === 'crew'}">Crew &amp; morale${s?.morale?.mor != null ? ` <span class="small">MOR ${s.morale.mor}</span>` : ''}</button></div>
    ${view === 'combat' ? CU.html(s?.id) : view === 'vehicles' ? VU.html() : view === 'crew' ? CPU.html(s) : s ? sheet(s) : `<div class="empty"><h2>No ship yet</h2><p>Add your ship to track hull, fuel, cargo and finances, and roll jumps, sensors and gunnery with your crew's skills.</p><button class="primary big" data-act="new">Add a ship</button></div>`}`);
}

function sheet(s) {
  const o = opts();
  const chars = store.all('chars');
  const loc = s.location?.hex ? store.get('systems', s.location.hex) : null;
  const n = (k, label, attrs = '') => `<label>${label}<input id="s-${k.replace(/\./g, '-')}" data-k="${k}" type="number" inputmode="numeric" value="${esc(getv(s, k))}" ${attrs}></label>`;
  const t = (k, label) => `<label>${label}<input id="s-${k.replace(/\./g, '-')}" data-k="${k}" value="${esc(getv(s, k))}"></label>`;
  const used = cargoUsed(s);
  const hullPct = s.hull?.max ? Math.max(0, Math.min(100, (s.hull.cur / s.hull.max) * 100)) : 0;
  const fuelPct = s.fuel?.max ? Math.max(0, Math.min(100, (s.fuel.cur / s.fuel.max) * 100)) : 0;
  const jumpFuel = Math.ceil((s.tons || 0) * 0.1 * (s.jump || 1));
  return `
  <article class="sheet">
    <section class="card hero">
      <div class="hero-main"><div class="name-row"><input class="name-input" id="s-name" data-k="name" value="${esc(s.name)}" aria-label="Ship name">${nameBtn('ship', 's-name')}</div>
        <div class="upp">${esc(s.cls)} · Type ${esc(s.type)} · ${esc(s.tons)} tons · TL${esc(s.tl)}</div>
        <a href="#log" class="small">Today's log (${LG.getDay(LG.dayId(now()))?.entries.length || 0} entr${LG.getDay(LG.dayId(now()))?.entries.length === 1 ? 'y' : 'ies'})</a></div>
      <div class="grid4">${t('cls', 'Class')}${t('type', 'Type')}${n('tons', 'Tons')}${n('tl', 'TL')}</div>
      <p class="small">Location: <b>${loc ? esc(loc.name) + ' (' + esc(loc.hex) + ')' : s.location?.hex ? esc(s.location.hex) + ' (no system recorded' + (s.location.hex.includes(',') ? ', outside the mapped sector' : '') + ')' : 'not set'}${s.location?.body ? ' · at ' + esc(s.location.body) : ''}</b> <a href="#map">set on the map</a></p>
      ${SX.jumpStateHTML(s)}
      ${P.certHTML(s)}
    </section>

    <section class="card">
      <h3>Status</h3>
      <div class="bars">
        <div><div class="barlabel">Hull ${esc(s.hull?.cur)} / ${esc(s.hull?.max)}</div><div class="bar"><span style="width:${hullPct}%" class="${hullPct < 34 ? 'low' : ''}"></span></div></div>
        <div><div class="barlabel">Fuel ${esc(s.fuel?.cur)} / ${esc(s.fuel?.max)} tons · Jump-${esc(s.jump)} uses ${jumpFuel}</div><div class="bar fuel"><span style="width:${fuelPct}%"></span></div></div>
      </div>
      <div class="grid4">${n('hull.cur', 'Hull now')}${n('hull.max', 'Hull max')}${n('armour', 'Armour')}${n('power', 'Power')}
        ${n('thrust', 'Thrust (M-drive)')}${n('jump', 'Jump')}${n('fuel.cur', 'Fuel now')}${n('fuel.max', 'Fuel max')}</div>
      <div class="row wrap">
        <label class="check"><input type="checkbox" id="s-unrefined" data-k="unrefined" ${s.unrefined ? 'checked' : ''}> Unrefined fuel aboard</label>
        <label class="check"><input type="checkbox" id="s-streamlined" data-k="streamlined" ${s.streamlined !== false ? 'checked' : ''}> Streamlined (can skim and land)</label>
        <label class="inline">Fuel processor tons <input id="s-fuelProc" class="short" data-k="fuelProc" type="number" inputmode="numeric" min="0" value="${esc(s.fuelProc || 0)}"></label>
        <label class="inline">Months behind on maintenance <input id="s-maint" class="short" data-k="maintMonths" type="number" inputmode="numeric" min="0" value="${esc(s.maintMonths || 0)}"></label>
        <button data-act="burnjump">Jump: burn ${jumpFuel} tons</button>
        <button class="ghost" data-act="refuel">Refuel to full</button>
      </div>
    </section>
    ${LSU.cardHTML(s)}
    ${KU.cardHTML(s)}
    ${DU.cardHTML(s)}

    <section class="card">
      <h3>Ship actions <span class="hint">Rolls use the skills of whoever holds each crew station</span></h3>
      ${SX.windSelect(wind)}
      <div class="actions">
        <button data-shiptab="combat" data-startcombat="1">Space combat<small>Round-by-round tracker</small></button>
        <button data-roll="init">Initiative<small>2D + Pilot + Thrust</small></button>
        ${o.jumpVariance ? '<button data-sxjump="1">Jump<small>Plot, jump, variance and misjump (Companion p.140)</small></button>' : `<button data-roll="plot">Plot jump<small>Astrogation, Easy, −distance</small></button>
        <button data-roll="jump">Jump<small>Engineer (J-drive), Easy</small></button>`}
        <button data-roll="pilot">Manoeuvre<small>Pilot (Spacecraft)</small></button>
        <button data-roll="sensors">Sensor scan<small>Electronics (Sensors)</small></button>
        <button data-roll="repair">Repair<small>Mechanic / Engineer</small></button>
        <button data-roll="scoop">Skim gas giant<small>Pilot, Difficult</small></button>
        ${SX.landingButtons(s)}${o.hazards ? '<button data-act="hazards">Hazard tools<small>Decompression, vacuum…</small></button>' : ''}
      </div>
    </section>

    <section class="card">
      <h3>Weapons</h3>
      <label class="inline">Range to target <select id="s-range">${SHIP_RANGES.map(([r, dm], i) => `<option value="${i}" ${i === rangeIdx ? 'selected' : ''} ${outOfSensors(s, i) ? 'disabled' : ''}>${r} (${sgn(dm)})${outOfSensors(s, i) ? ' · beyond the sensors' : ''}</option>`).join('')}</select></label>
      ${(s.weapons || []).map((w, i) => `<div class="item-row sweapon">
        <select id="s-w${i}-mount" data-k="weapons.${i}.mount" aria-label="Mount" class="short">${mountOpts(w.mount)}</select>
        <select id="s-w${i}-name" data-k="weapons.${i}.name" aria-label="Weapon">${SHIP_WEAPONS.map(x => `<option ${x.name === w.name ? 'selected' : ''}>${x.name}</option>`).join('')}<option ${!SHIP_WEAPONS.some(x => x.name === w.name) ? 'selected' : ''}>Other</option></select>
        <label class="short">Count<input id="s-w${i}-count" data-k="weapons.${i}.count" type="number" min="1" value="${esc(w.count || 1)}"></label>
        <input id="s-w${i}-dmg" data-k="weapons.${i}.damage" value="${esc(w.damage)}" aria-label="Damage" class="short">
        <select id="s-w${i}-gunner" data-k="weapons.${i}.gunner" aria-label="Gunner"><option value="">Gunner: none</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === w.gunner ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        ${o.law ? `<span class="small tag" title="Weapon category (Companion p.135)">Cat ${esc(w.cat ?? C.shipWeaponCat(w.name) ?? '?')}</span>` : ''}
        ${D.weaponState(s, i) ? `<span class="tag ${D.weaponState(s, i) === 'dm' ? 'warn' : 'red'}">${D.weaponState(s, i) === 'dm' ? 'DM−1 (critical hit)' : esc(D.weaponState(s, i))}</span>` : ''}
        <div class="row tight"><button class="primary" data-fire="${i}" ${['disabled', 'destroyed'].includes(D.weaponState(s, i)) ? 'disabled' : ''}>Fire</button><button class="icon" data-del="weapons.${i}" aria-label="Remove weapon">✕</button></div>
      </div>`).join('') || '<p class="muted">No weapons fitted.</p>'}
      <button data-act="addweapon">Add weapon</button>
    </section>

    <div class="cols2">
      <section class="card">
        <h3>Crew stations</h3>
        ${(s.crew || []).map((c, i) => `<div class="item-row crew">
          <select id="s-c${i}-role" data-k="crew.${i}.role" aria-label="Role">${CREW_ROLES.map(r => `<option ${r === c.role ? 'selected' : ''}>${r}</option>`).join('')}</select>
          <select id="s-c${i}-char" data-k="crew.${i}.charId" aria-label="Crew member"><option value="">Unassigned</option>${chars.map(x => `<option value="${esc(x.id)}" ${x.id === c.charId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
          <button class="icon" data-del="crew.${i}" aria-label="Remove station">✕</button></div>`).join('')}
        <button data-act="addcrew">Add station</button>
      </section>
      <section class="card">
        <h3>Systems <span class="hint">Core p.181-182; High Guard p.19-21</span></h3>
        ${SD.systemsHTML(s, t, n)}
        ${SX.automationHTML(s)}
      </section>
    </div>
    ${SD.accommodationHTML(s)}
    ${SD.fittingsHTML(s)}

    <section class="card">
      <h3>Cargo <span class="hint">${used} / ${esc(s.cargo?.cap || 0)} tons used${+s.spares ? ` (${+s.spares} t of spare parts)` : ''}${V.cargoTons(s.id) ? ` (${V.cargoTons(s.id)} t of vehicles)` : ''} · ${Math.max(0, Math.round(((s.cargo?.cap || 0) - used) * 10) / 10)} free</span></h3>
      <div class="bar cargo"><span style="width:${s.cargo?.cap ? Math.min(100, used / s.cargo.cap * 100) : 0}%"></span></div>
      ${n('cargo.cap', 'Cargo capacity (tons)')}
      <table class="stack"><thead><tr><th>Goods</th><th>Tons</th><th>Paid / ton</th><th>Bought at</th><th></th></tr></thead><tbody>
      ${(s.cargo?.lots || []).map((l, i) => `<tr><td><input id="s-l${i}-good" data-k="cargo.lots.${i}.good" value="${esc(l.good)}" aria-label="Goods"></td>
        <td><input id="s-l${i}-tons" data-k="cargo.lots.${i}.tons" type="number" class="short" value="${esc(l.tons)}" aria-label="Tons"></td>
        <td>${cr(l.paid)}</td><td>${esc(l.fromName || l.from || '')}${TF.isWaiting(l) ? ` <span class="tag warn" title="Booked ahead: the space is held, and leaving ${esc(l.fromName || 'that port')} before then breaks the contract">loads ${esc(stampStr(l.departs))}</span>` : ''}</td>
        <td><button class="icon" data-del="cargo.lots.${i}" aria-label="Remove lot">✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Hold is empty. Buy speculative cargo in Trade, or add freight here.</td></tr>'}
      </tbody></table>
      <button data-act="addlot">Add cargo lot</button>
      ${V.carried(s.id).length ? `<h4>Vehicles carried</h4><table class="stack"><thead><tr><th>Vehicle</th><th>Shipping</th><th>Where</th><th>Maintenance</th></tr></thead><tbody>${V.carried(s.id).map(x => `<tr><td><button class="link" data-openveh="${esc(x.id)}">${esc(x.name)}</button>${V.wrecked(x) ? ' <span class="tag red">wrecked</span>' : V.hits(x).length ? ' <span class="tag warn">damaged</span>' : ''}</td><td>${V.shipTons(x)} t</td><td>${x.inBay ? 'Hangar or bay' : 'Cargo hold'}</td><td>${cr(V.maintMonthly(x))} / month</td></tr>`).join('')}</tbody></table>` : ''}
    </section>

    <section class="card">
      <h3>Finances <span class="hint">Monthly costs ${cr(monthly(s.finance))}${SX.piracyMarkup(s) ? ` · maintenance here +${SX.piracyMarkup(s)}% (piracy): ${cr((+s.finance?.maintenance || 0) * (1 + SX.piracyMarkup(s) / 100))}` : ''}${o.transponder && s.finance?.mortgage ? ' · the mortgage goes into escrow' : ''}${UK.monthly(s) ? ` · personal incidentals ${cr(UK.monthly(s))} (HR-13)` : ''}</span></h3>
      <div class="grid3">${n('finance.funds', 'Ship funds (Cr)')}${n('finance.mortgage', 'Mortgage / month')}${n('finance.maintenance', 'Maintenance / month')}<button class="ghost" data-dm="setmaint" title="Purchase price ÷ 12,000 (0.1% a year, Core p.154)">Set from cost${+s.cost > 0 ? ` (${cr(D.maintFromCost(s.cost))})` : ''}</button>${n('finance.crewPay', 'Crew salaries / month')}${n('finance.life', 'Life support / month')}${n('finance.other', 'Other / month')}</div>
      <div class="row wrap"><label class="check"><input type="checkbox" id="s-skipmaint"> Skip maintenance this month</label>${UK.monthly(s) ? '<label class="check"><input type="checkbox" id="s-skipupkeep"> Skip personal incidentals this month</label>' : ''}<button data-act="paymonth">Pay one month (${cr(monthly(s.finance) + B.loansMonthly(s) + V.carriedMaint(s.id) + UK.monthly(s))}${[B.loansMonthly(s) ? 'loans' : '', V.carriedMaint(s.id) ? 'vehicles' : '', UK.monthly(s) ? 'incidentals' : ''].filter(Boolean).join(', ')}${B.loansMonthly(s) || V.carriedMaint(s.id) || UK.monthly(s) ? ' included' : ''})</button>${UK.enabled() ? '<button class="ghost" data-act="nights">Nights ashore…</button>' : ''}
        <input id="led-desc" placeholder="Ledger entry" aria-label="Ledger description"><input id="led-amt" type="number" inputmode="numeric" placeholder="+/- Cr" class="short" aria-label="Amount"><button data-act="ledger">Add entry</button></div>
      <table class="stack"><thead><tr><th>When</th><th>Entry</th><th>Amount</th></tr></thead><tbody>
      ${(s.ledger || []).slice(-12).reverse().map(l => `<tr><td>${esc(new Date(l.at).toLocaleDateString())}</td><td>${esc(l.desc)}</td><td class="${l.amount < 0 ? 'neg' : 'pos'}">${cr(l.amount)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No entries yet.</td></tr>'}
      </tbody></table>
    </section>
    ${SX.transponderHTML(s)}
    ${B.shipCardHTML(s)}
    <section class="card"><h3>Notes</h3><textarea id="s-notes" data-k="notes" rows="4" aria-label="Ship notes">${esc(s.notes)}</textarea></section>
    <div class="row end"><button class="danger ghost" data-act="delete">Delete ship</button></div>
  </article>`;
}
// Range bands beyond a Sensors critical hit's limit (Core p.170)
const outOfSensors = (s, i) => { const mx = D.effects(s).sensorsMax; return !!mx && i > D.RANGE_ORDER.indexOf(mx); };
const mountOpts = m => { const v = String(m || '').toLowerCase(); const known = D.MOUNTS.includes(v); return `${!known && m ? `<option value="${esc(m)}" selected>${esc(m)}</option>` : ''}${!m ? '<option value="" selected>Mount</option>' : ''}${D.MOUNTS.map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${D.MOUNT_NAMES[k]}</option>`).join('')}`; };
const getv = (o, k) => k.split('.').reduce((x, p) => (x == null ? '' : x[p]), o) ?? '';

// Every ledger line is also a `money` log entry, unless the action that wrote it logs itself ({ logged: true }, L6)
export function addLedger(s, desc, amount, { logged = false } = {}) {
  s.ledger = s.ledger || []; s.ledger.push({ at: Date.now(), t: now(), desc, amount: Math.round(amount) });
  s.finance = s.finance || {}; s.finance.funds = Math.round((+s.finance.funds || 0) + amount);
  if (!logged && Math.round(amount)) LG.chronicle('money', `${desc}, ${cr(amount)}.`, { shipId: s.id, hex: s.location?.hex || null, data: { amount: Math.round(amount), funds: s.finance.funds } });
}

export function bind(root, rerender) {
  const sh = () => current && store.get('ships', current);
  const save = (s, d) => store.put('ships', s, d);
  root.addEventListener('input', e => {
    if (view === 'vehicles') { VU.input(e.target); return; }
    if (view === 'crew') return;
    const s0 = sh(); if (s0 && SX.inputAction(e.target, s0, save)) return;
    const k = e.target.dataset.k; const s = sh(); if (!k || !s) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value;
    setPath(s, k, v); save(s, 700);
  });
  root.addEventListener('change', e => {
    if (e.target.dataset.ck) { if (CU.change(e.target)) rerender(); return; }
    if (view === 'vehicles') { if (VU.change(e.target)) rerender(); return; }
    if (view === 'crew') { const s1 = sh() && store.thaw(sh()); if (!s1) return; const r = CPU.change(e, s1); if (r === 'save') { save(s1, 0); rerender(); } else if (r) rerender(); return; }
    if (e.target.id === 's-range') { rangeIdx = +e.target.value; return; }
    if (e.target.id === 's-wind') { wind = e.target.value; return; }
    const s = sh();
    if (s && LSU.change(e.target, s)) { save(s, 0); rerender(); return; }
    if (s && KU.change(e.target, s)) { save(s, 0); rerender(); return; }
    if (s && MU.change(e.target, s)) { save(s, 0); rerender(); return; }
    if (s && SD.change(e.target, s)) { save(s, 0); rerender(); return; }
    if (s && /^crew\.\d+\.(charId|role)$/.test(e.target.dataset.k || '')) { const c = s.crew[+e.target.dataset.k.split('.')[1]]; const ch = c?.charId && store.get('chars', c.charId); if (ch) LG.chronicle('crew', `${ch.name || 'A crew member'} ${e.target.dataset.k.endsWith('role') ? 'took the post of' : 'signed on as'} ${c.role} aboard ${s.name}.`, { shipId: s.id, data: { charId: ch.id, role: c.role } }); }
    if (s && (e.target.dataset.bzk || e.target.dataset.share != null)) {
      const r = B.shipChange(e.target, s);
      if (r && typeof r === 'object') { const w = store.get('systems', r.hex); if (!B.money(s, w, -r.cost, r.desc, addLedger)) { toast(`Not enough funds for ${r.desc} (${cr(r.cost)})`); } else r.then(); }
      save(s, 0); rerender(); return;
    }
    if (s && /^weapons\.\d+\.name$/.test(e.target.dataset.k || '')) {
      const w = s.weapons[+e.target.dataset.k.split('.')[1]]; const d = SHIP_WEAPONS.find(x => x.name === w.name);
      if (d) { w.damage = d.damage; w.dm = d.dm; w.range = d.range; save(s, 0); }
    }
    if (e.target.dataset.k) rerender();
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pick) { current = b.dataset.pick; rerender(); return; }
    if (b.dataset.shiptab) { view = b.dataset.shiptab; if (b.dataset.startcombat && !CU.hasActive() && sh()) CU.startWith(sh().id); rerender(); window.scrollTo({ top: 0 }); return; }
    if (b.dataset.cb) { await CU.click(b, { rerender, shipId: () => sh()?.id, addLedger, jump: x => SX.jumpDialog(x) }); return; }
    if (b.dataset.va) { await VU.click(b, { rerender, addLedger }); return; }
    if (b.dataset.cp) { const s1 = sh() && store.thaw(sh()); if (s1) await CPU.click(b, s1, { rerender, addLedger, root }); return; }
    if (b.dataset.openveh) { VU.select(b.dataset.openveh); view = 'vehicles'; rerender(); window.scrollTo({ top: 0 }); return; }
    const act = b.dataset.act; const s = sh();
    if (act === 'new') { const nb = BLANK(); if (LSU.enabled()) LS.setup(nb, 'full'); const x = save(nb, 0); current = x.id; rerender(); return; }
    if (!s) return;
    if (b.dataset.sx) { await SX.action(b, s, save, rerender, wind); return; }
    if (b.dataset.px) { await P.shipAction(b, s, save, rerender, addLedger); return; }
    if (b.dataset.dm) { await DU.action(b, s, save, rerender, addLedger); return; }
    if (b.dataset.bz) { await B.shipAction(b, s, save, rerender, addLedger); return; }
    if (b.dataset.pl) { await MU.click(b, s, { save, rerender, addLedger }); return; }
    if (b.dataset.ls) { await LSU.click(b, s, { save, rerender, addLedger }); return; }
    if (b.dataset.lk) { await KU.click(b, s, { save, rerender, addLedger }); return; }
    if (b.dataset.sd) { if (SD.action(b, s)) { save(s, 0); rerender(); } return; }
    if (b.dataset.sxjump) { SX.jumpDialog(s); return; }
    if (act === 'hazards') { hazardToolsDialog(null); return; }
    if (act === 'delete') { if (await confirmBox(`Delete ${s.name}? This cannot be undone.`)) { store.del('ships', s.id); current = null; rerender(); } return; }
    if (act === 'addweapon') { (s.weapons = s.weapons || []).push({ mount: 'turret', name: 'Pulse Laser', count: 1, damage: '2D', dm: 2, range: 'Long', gunner: '' }); save(s, 0); rerender(); }
    if (act === 'addcrew') { (s.crew = s.crew || []).push({ role: 'Gunner', charId: '' }); save(s, 0); rerender(); }
    if (act === 'addlot') { s.cargo = s.cargo || { cap: 0, lots: [] }; s.cargo.lots.push({ good: 'Freight', tons: 10, paid: 0, from: s.location?.hex || '' }); save(s, 0); rerender(); }
    if (b.dataset.del) { const parts = b.dataset.del.split('.'); const i = +parts.pop(); const arr = parts.reduce((o, k) => o[k], s); arr.splice(i, 1); save(s, 0); rerender(); }
    if (act === 'burnjump') { const f = Math.ceil((s.tons || 0) * 0.1 * (s.jump || 1)); s.fuel.cur = Math.max(0, (+s.fuel.cur || 0) - f); save(s, 0); rerender(); }
    if (act === 'refuel') { const need = (+s.fuel.max || 0) - (+s.fuel.cur || 0); const mk = SX.corpMarkup(s); s.fuel.cur = s.fuel.max; if (need > 0) { const c = need * (s.unrefined ? 100 : 500) * (1 + mk / 100); addLedger(s, `Refuel ${need} tons (${s.unrefined ? 'unrefined' : 'refined'})${mk ? `, corporate freeport +${mk}%` : ''}`, -c, { logged: true }); LG.chronicle('fuel', `Refuelled ${need} t ${s.unrefined ? 'unrefined' : 'refined'} fuel, ${cr(c)}.`, { shipId: s.id, hex: s.location?.hex || null, data: { tons: need, refined: !s.unrefined, cost: Math.round(c) } }); } save(s, 0); rerender(); }
    if (act === 'paymonth') { const skip = !!$('#s-skipmaint', root)?.checked; const mskip = skip ? (+s.finance?.maintenance || 0) : 0; DU.maintenanceStep(s, skip); for (const l of s.finance?.loans || []) if ((l.paid || 0) < l.months) { addLedger(s, `Loan payment (${l.lender})`, -B.loanPayment(l)); l.paid = (l.paid || 0) + 1; } if (s.finance?.loans) s.finance.loans = s.finance.loans.filter(l => l.paid < l.months); if (opts().transponder) SX.payMonth(s, monthly(s.finance) - mskip, addLedger, { skipMaint: skip }); else { const pm = skip ? 0 : SX.piracyMarkup(s); const mc = monthly(s.finance) - mskip + (+s.finance?.maintenance || 0) * pm / 100; addLedger(s, `Monthly costs${skip ? ', maintenance skipped' : ''}${pm ? `, maintenance +${pm}% piracy` : ''}`, -mc, { logged: true }); LG.chronicle('maint', `Paid the month's costs, ${cr(mc)}${skip ? ', maintenance skipped' : ', maintenance included'}.`, { shipId: s.id, data: { amount: Math.round(mc), skipped: skip } }); } for (const x of V.carried(s.id)) if (V.maintMonthly(x)) addLedger(s, `Vehicle maintenance: ${x.name} (VH p.3)`, -V.maintMonthly(x)); UK.payIncidentals(s, addLedger, { skip: !!$('#s-skipupkeep', root)?.checked }); save(s, 0); rerender(); }
    if (act === 'nights') { UK.nightsDialog(s, { save, rerender, addLedger }); return; }
    if (act === 'ledger') { const d = $('#led-desc', root).value || 'Entry', a = +$('#led-amt', root).value || 0; if (a) { addLedger(s, d, a); save(s, 0); rerender(); } }
    if (b.dataset.roll) shipRoll(s, b.dataset.roll);
    if (b.dataset.fire) {
      const wi = +b.dataset.fire; const ws = D.weaponState(s, wi);
      if (ws === 'disabled' || ws === 'destroyed') { toast(`Weapon ${wi + 1} is ${ws} (critical hit)`); return; }
      if (D.refusal(s, 'sensors')) { toast('The sensors are disabled: no targeting (critical hit)'); }
      if (outOfSensors(s, rangeIdx)) { toast(`Sensors are out beyond ${D.effects(s).sensorsMax} range (critical hit)`); return; }
      const w = s.weapons[wi]; const g = w.gunner ? store.get('chars', w.gunner) : crewFor(s, 'Gunner');
      const [rn, rdm] = SHIP_RANGES[rangeIdx];
      const extra = [[`${rn} range`, rdm]]; if (w.dm) extra.push([w.name, w.dm]);
      const dmg = w.count > 1 && /^\d*D/.test(w.damage || '') ? `${w.damage}+${(w.count - 1) * (parseInt(w.damage) || 1)}` : w.damage;
      extra.push(...SX.autoExtra(s)); if (ws === 'dm') extra.push(['Weapon critical hit (Core p.170)', -1]);
      openRoll({ title: `${s.name}: fire ${w.name}${g ? ' (' + g.name + ')' : ''}`, ch: effective(g), skill: 'Gunner', spec: 'Turret', charKey: 'DEX', extra, damage: dmg, ship: true });
    }
  });
}

function shipRoll(s, kind) {
  const P = crewFor(s, 'Pilot'), A = crewFor(s, 'Astrogator'), E = crewFor(s, 'Engineer'), S = crewFor(s, 'Sensor Operator') || A || P;
  const name = s.name; const o = opts();
  const au = SX.autoExtra(s);
  const no = D.refusal(s, kind); if (no) { toast(no); return; }
  const dx = [...D.rollExtra(s, kind), ...SD.bridgeExtra(s, kind)];
  if (kind === 'init') {
    const th = D.effects(s).thrust;
    const pl = skillLevel(P, 'Pilot', 'Spacecraft').level; const d = nd(2); const bx = SD.bridgeExtra(s, 'init'); const tot = sum(d) + pl + th + bx.reduce((t, [, v]) => t + v, 0);
    modal(`${name}: initiative`, `<div class="result"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${tot}</div><div class="small muted">2D ${sum(d)} + Pilot ${sgn(pl)}${P ? ' (' + esc(P.name) + ')' : ' (no pilot assigned)'} + Thrust ${th}${th !== (+s.thrust || 0) ? ' (effective, critical hit)' : ''}${bx.map(([l, v]) => ` ${v < 0 ? '−' : '+'} ${esc(l)} ${Math.abs(v)}`).join('')}. Add the Effect of a Tactics (naval) check if the captain makes one (Core p.165).</div></div></div>`);
    logRoll({ label: `${name}: initiative`, total: tot, dice: d });
  }
  if (kind === 'plot') openRoll({ title: `${name}: plot jump-${s.jump}`, ch: effective(A), skill: 'Astrogation', charKey: 'EDU', difficulty: 4, extra: [[`Jump distance ${s.jump}`, -(+s.jump || 1)], ...au], ship: true });
  if (kind === 'jump') {
    const extra = [...au, ...dx]; if (s.unrefined) extra.push(['Unrefined fuel', -2]); if (s.maintMonths) extra.push(['Maintenance overdue', -s.maintMonths]);
    const m = openRoll({ title: `${name}: jump (failure = misjump)`, ch: effective(E), skill: 'Engineer', spec: 'J-drive', charKey: 'EDU', difficulty: 4, extra, ship: true,
      after: r => {
        const out = m.el.querySelector('#rf-out');
        const dests = store.all('systems').filter(x => s.location?.hex && x.id !== s.location.hex);
        const destSel = `<label class="inline">Destination <select id="ij-dest"><option value="">Not set</option>${dests.map(x => `<option value="${esc(x.id)}" ${x.id === s.plot?.dest ? 'selected' : ''}>${esc(x.id)} ${esc(x.name)}</option>`).join('')}</select></label>`;
        const pax = '<label class="inline">Passengers <input id="ij-pax" class="short" type="number" min="0" value="${SD.passengerCount(s)}"></label>';
        if (o.jumpSickness) out.insertAdjacentHTML('beforeend', `<div class="row wrap">${destSel}${pax}<button class="primary" id="ij-go">${r.success ? 'Roll entry sickness' : 'Misjump: roll entry sickness and the Bad Jump pair'}</button></div>`);
        else if (!r.success) out.insertAdjacentHTML('beforeend', `<div class="row wrap">${pax}<button class="primary" id="ij-go">Misjump: roll the Bad Jump checks</button></div>`);
        m.el.querySelector('#ij-go')?.addEventListener('click', ev => {
          const fresh = store.get('ships', s.id); const id = Math.random().toString(36).slice(2, 9);
          const pair = r.success ? null : 'bad'; const passengers = +m.el.querySelector('#ij-pax')?.value || 0;
          const log = SX.rollSickness(fresh, { moments: o.jumpSickness ? ['entry'] : [], pair, stamps: { entry: now(), emergence: null }, jumpId: id, passengers });
          if (o.jumpSickness) fresh.inJump = { id, at: now(), dest: m.el.querySelector('#ij-dest')?.value || '', pair: null, passengers };
          SX.transponderLog(fresh, fresh.location?.hex, 'out');
          const dHex = m.el.querySelector('#ij-dest')?.value || ''; const fromHex = fresh.location?.hex || '';
          LG.chronicle('jump', `Jumped from ${store.get('systems', fromHex)?.name || fromHex || 'an unknown place'}${fromHex ? ` (${fromHex})` : ''}${dHex ? ` for ${store.get('systems', dHex)?.name || dHex} (${dHex})` : ''}. Engineer ${r.total}, ${r.success ? 'success' : 'failure: misjump'}.`, { shipId: fresh.id, hex: fromHex || null, data: { from: fromHex, to: dHex, misjump: !r.success } });
          store.put('ships', fresh, 0); ev.target.disabled = true;
          out.insertAdjacentHTML('beforeend', `<ul class="small">${log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${o.jumpSickness ? '<p class="small">Press Emergence on the Ship view when the ship leaves jump.</p>' : ''}`);
        });
      } });
  }
  if (kind === 'pilot') {
    const sc = (s.shipConditions || []).filter(c => c.applies === 'takeoff');
    openRoll({ title: `${name}: manoeuvre`, ch: effective(P), skill: 'Pilot', spec: 'Spacecraft', charKey: 'DEX', extra: [...au, ...dx, ...SX.windExtra(s, wind), ...sc.map(c => [c.note, c.dm])], ship: true,
      after: () => { if (sc.length) { const f = store.get('ships', s.id); f.shipConditions = (f.shipConditions || []).filter(c => c.applies !== 'takeoff'); store.put('ships', f, 0); } } });
  }
  if (kind === 'sensors') openRoll({ title: `${name}: sensor scan`, ch: effective(S), skill: 'Electronics', spec: 'Sensors', charKey: 'INT', extra: [...(s.sensors?.dm ? [['Sensors', +s.sensors.dm]] : []), ...au, ...dx], ship: true });
  if (kind === 'repair') DU.openRepair(s, (x, d) => store.put('ships', x, d), () => {}, addLedger);
  if (kind === 'scoop') openRoll({ title: `${name}: skim fuel from a gas giant`, ch: effective(P), skill: 'Pilot', spec: 'Spacecraft', charKey: 'DEX', difficulty: 10, extra: [...au, ...dx], ship: true });
}
