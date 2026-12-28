// The Vehicles tab of the Ship view: vehicle sheets, trips, vehicle actions and combat, damage, collisions,
// repair, maintenance, detection and used vehicles (rules in vehicles.js). Documented in app/docs/15-vehicles.md.
import * as store from './store.js';
import * as V from './vehicles.js';
import { charDM } from './rules.js';
import { $, esc, sgn, cr, modal, toast, logRoll, skillLevel, confirmBox, openRoll, setPath } from './ui.js';
import { now, advance, fmtHours } from './campaign.js';
import { stampStr } from './travel.js';

let current = null;
export const select = id => { current = id; };
// Per-session combat state for each vehicle: its band now, the target's band, evasive and dogfight DMs
const fight = new Map();
const F = id => { if (!fight.has(id)) fight.set(id, { band: null, target: 0, evasive: 0, dogfight: 0, weave: 1, enemies: 1 }); return fight.get(id); };

const veh = () => current && store.get('vehicles', current);
const save = (v, d = 0) => store.put('vehicles', v, d);
const getv = (o, k) => k.split('.').reduce((x, p) => (x == null ? '' : x[p]), o) ?? '';
const cur = (ch, k) => (ch ? Math.max(0, (+ch.chars?.[k] || 0) - (+ch.dmg?.[k] || 0)) : 7);
const driverOf = v => (v.driver ? store.get('chars', v.driver) : null);
const listHTML = log => `<ul class="small">${log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
const logAll = (v, log) => { for (const l of log) logRoll({ label: `${v.name}: ${l}`, total: 0 }); };
const bandOpts = (sel, max = 10) => V.SPEED_BANDS.slice(0, max + 1).map(([n], i) => `<option value="${i}" ${i === +sel ? 'selected' : ''}>${i} ${n}</option>`).join('');
const where = v => { const s = v.location?.shipId && store.get('ships', v.location.shipId); if (s) return `aboard ${s.name}${v.inBay ? ' (in a bay)' : ''}`; const h = v.location?.hex; const sys = h && store.get('systems', h); return h ? `at ${sys?.name || h}${v.location.place ? ', ' + v.location.place : ''}` : 'location not set'; };

// Who pays: the carrying ship's ledger, a character's credits, or the ship picked (§6)
function payerOf(v) {
  const p = v.payer || '';
  if (p.startsWith('char:')) { const ch = store.get('chars', p.slice(5)); return ch ? { kind: 'char', rec: ch, name: ch.name } : null; }
  const sid = p.startsWith('ship:') ? p.slice(5) : v.location?.shipId; const s = sid && store.get('ships', sid);
  return s ? { kind: 'ship', rec: s, name: s.name } : null;
}
function charge(v, amount, desc, addLedger) {
  if (!amount) return '';
  const p = payerOf(v); if (!p) return ` (Cr${Math.round(amount).toLocaleString()}: nobody set to pay)`;
  if (p.kind === 'ship') { addLedger(p.rec, `${v.name}: ${desc}`, -amount); store.put('ships', p.rec, 0); }
  else { p.rec.credits = Math.round((+p.rec.credits || 0) - amount); store.put('chars', p.rec, 0); }
  return ` (Cr${Math.round(amount).toLocaleString()} charged to ${p.name})`;
}

// ---------- the tab ----------
export function html() {
  const list = store.all('vehicles').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (!current || !store.get('vehicles', current)) current = list[0]?.id || null;
  const v = veh();
  return `<div class="toolbar">
      <div class="chips" role="tablist" aria-label="Vehicles">${list.map(x => `<button role="tab" class="chip ${x.id === current ? 'on' : ''}" data-va="pick" data-id="${esc(x.id)}" aria-selected="${x.id === current}">${esc(x.name || 'Unnamed')}${V.wrecked(x) ? ' <span class="tag red">wrecked</span>' : ''}</button>`).join('')}</div>
      <button class="primary" data-va="new">New vehicle</button></div>
    ${v ? sheet(v) : `<div class="empty"><h2>No vehicles yet</h2><p>Add the ship's air/raft, a rented ground car or a captured g/carrier. Each gets a sheet with its stats, damage and critical hits, and tools for trips, vehicle combat, collisions, repair and maintenance (Core p.136-148).</p><button class="primary big" data-va="new">Add a vehicle</button></div>`}`;
}

function sheet(v) {
  const e = V.effects(v); const fs = F(v.id);
  const chars = store.all('chars'); const ships = store.all('ships');
  const n = (k, label, attrs = '') => `<label>${label}<input id="v-${k.replace(/\./g, '-')}" data-vk="${k}" type="number" inputmode="decimal" value="${esc(getv(v, k))}" ${attrs}></label>`;
  const t = (k, label) => `<label>${label}<input id="v-${k.replace(/\./g, '-')}" data-vk="${k}" value="${esc(getv(v, k))}"></label>`;
  const hullPct = v.hull?.max ? Math.max(0, Math.min(100, v.hull.cur / v.hull.max * 100)) : 0;
  const crg = V.cruiseRangeOf(v), left = V.rangeLeftOf(v);
  const fuelPct = crg ? Math.max(0, Math.min(100, left / crg * 100)) : 0;
  const eff = [];
  if (e.speed !== (+v.speed || 0)) eff.push(`Speed ${e.speed} (${V.bandName(e.speed)})`);
  if (e.controlDM) eff.push(`Control DM${sgn(e.controlDM)}`);
  if (e.systemsDM) eff.push(`Comms, sensors and computer DM${sgn(e.systemsDM)}`);
  if (e.lost.length) eff.push(`Lost: ${e.lost.join(', ')}`);
  for (const f of ['front', 'rear', 'sides']) if (e.armour[f] !== V.armourBase(v, f)) eff.push(`Armour ${f} ${e.armour[f]}`);
  const cl = V.hitAt(v, 'Cargo'); if (cl?.cargoLost) eff.push(`${cl.cargoLost}% of the cargo destroyed`);
  eff.push(...e.notes);
  const loc = v.location || {};
  const ac = V.isAircraft(v) ? V.aircraftOK(v, (store.get('systems', loc.hex) || {}).uwp) : null;
  return `<article class="sheet">
    <section class="card hero">
      <div class="hero-main"><div class="name-row"><input class="name-input" id="v-name" data-vk="name" value="${esc(v.name)}" aria-label="Vehicle name"></div>
        <div class="upp">${esc(v.model || 'Custom')} · TL${esc(v.tl)} · ${esc(v.skill)} · ${esc(where(v))}${v.used ? ' · bought used' : ''}</div></div>
      <div class="grid4">${t('model', 'Model')}${n('tl', 'TL')}
        <label>Skill<select id="v-skill" data-vk="skill">${V.VEHICLE_SKILLS.map(s => `<option ${s === v.skill ? 'selected' : ''}>${s}</option>`).join('')}${V.VEHICLE_SKILLS.includes(v.skill) ? '' : `<option selected>${esc(v.skill)}</option>`}</select></label>
        ${n('agility', 'Agility')}
        <label>Speed<select id="v-speed" data-vk="speed" data-num="1">${bandOpts(v.speed)}</select></label>
        <label>Cruise<select id="v-cruise" data-vk="cruise" data-num="1">${bandOpts(V.cruiseOf(v))}</select></label>
        ${n('range', 'Range (km)')}${n('cruiseRange', 'Cruise range (km)', `placeholder="${v.range ? Math.round(v.range * 1.5) : ''}"`)}
        ${n('crew', 'Crew')}${n('passengers', 'Passengers')}${n('cargo', 'Cargo (tons)', 'step="0.05"')}${n('shipping', 'Shipping (tons)', 'step="0.5"')}
        ${n('cost', 'Cost (Cr)')}${n('spaces', 'Spaces (VH)', 'placeholder="optional"')}</div>
      <div class="row wrap">${Object.entries(V.TRAITS).map(([k, l]) => `<label class="check"><input type="checkbox" data-vtrait="${k}" ${V.hasTrait(v, k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
      <div class="grid3">
        <label>Where<select id="v-where" data-vwhere="1"><option value="">On a world</option>${ships.map(s => `<option value="${esc(s.id)}" ${loc.shipId === s.id ? 'selected' : ''}>Aboard ${esc(s.name)}</option>`).join('')}</select></label>
        ${loc.shipId ? `<label class="check"><input type="checkbox" data-vk="inBay" ${v.inBay ? 'checked' : ''}> In a hangar or vehicle bay (not cargo space)</label>${+v.shipping > 30 ? `<label class="check"><input type="checkbox" data-vk="halfShip" ${v.halfShip ? 'checked' : ''}> Shipped at half tonnage, min 30 (VH p.3)</label>` : ''}`
          : `<label>Hex<input id="v-hex" data-vk="location.hex" value="${esc(loc.hex || '')}" placeholder="e.g. 1910"></label><label>Place<input id="v-place" data-vk="location.place" value="${esc(loc.place || '')}"></label>`}
        <label>Driver<select id="v-driver" data-vk="driver"><option value="">Nobody (rolls as average, R-4)</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === v.driver ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label>Costs paid by<select id="v-payer" data-vk="payer"><option value="">${loc.shipId ? 'The carrying ship' : 'Nobody set'}</option>${ships.map(s => `<option value="ship:${esc(s.id)}" ${v.payer === 'ship:' + s.id ? 'selected' : ''}>Ship: ${esc(s.name)}</option>`).join('')}${chars.map(c => `<option value="char:${esc(c.id)}" ${v.payer === 'char:' + c.id ? 'selected' : ''}>${esc(c.name)}'s credits</option>`).join('')}</select></label>
        ${V.isAircraft(v) ? `${n('homeSA.size', 'Home Size')}${n('homeSA.atm', 'Home Atmosphere')}` : ''}</div>
      ${ac && ac.why ? `<p class="small ${ac.ok ? '' : 'neg'}">Aircraft (Core p.137): ${esc(ac.why)}</p>` : ''}
    </section>

    <section class="card">
      <h3>Status <span class="hint">Core p.136-141</span></h3>
      ${V.wrecked(v) ? '<p class="warn-box"><b>Wrecked.</b> Hull 0 (Core p.140).</p>' : ''}
      <div class="bars">
        <div><div class="barlabel">Hull ${esc(v.hull?.cur)} / ${esc(v.hull?.max)}</div><div class="bar"><span style="width:${hullPct}%" class="${hullPct < 34 ? 'low' : ''}"></span></div></div>
        ${crg != null ? `<div><div class="barlabel">Fuel ${esc(left)} / ${esc(crg)} km at cruise (${esc(v.range)} km at full speed)</div><div class="bar fuel"><span style="width:${fuelPct}%"></span></div></div>` : '<p class="small muted">No fuel: range not limited.</p>'}
      </div>
      <div class="grid4">${n('hull.cur', 'Hull now')}${n('hull.max', 'Hull max')}${crg != null ? n('rangeLeft', 'Range left (km)') : ''}
        ${n('armour.front', 'Armour front')}${n('armour.rear', 'Armour rear')}${n('armour.sides', 'Armour sides')}
        ${n('armourRoof', 'Roof', `placeholder="${V.armourBase({ armour: v.armour }, 'roof')}"`)}${n('armourFloor', 'Floor', `placeholder="${V.armourBase({ armour: v.armour }, 'floor')}"`)}</div>
      <p class="small">Speed ${e.speed} ${V.bandName(e.speed)} (cruise ${e.cruise} ${V.bandName(e.cruise)}) · Agility ${sgn(+v.agility || 0)} · Size DM to hit it ${sgn(V.sizeDM(v.shipping))}</p>
      ${eff.length ? `<p class="small"><b>In effect:</b> ${eff.map(esc).join(' · ')}</p>` : ''}
      <div class="actions">
        <button data-va="trip">Trip<small>Distance, band, terrain, fuel and time</small></button>
        ${crg != null ? `<button data-va="refuel">Refuel<small>Back to ${crg} km</small></button>` : ''}
        <button data-va="collision">Collision<small>1D per Speed Band (Core p.142)</small></button>
        <button data-va="detect">Detect<small>Electronics (sensors), VH p.3</small></button>
      </div>
    </section>

    <section class="card">
      <h3>Driving and vehicle combat <span class="hint">Core p.138-139 · driver ${esc(driverOf(v)?.name || 'none')}</span></h3>
      <div class="grid4">
        <label>Our band now<select data-vf="band">${bandOpts(fs.band ?? e.cruise, e.speed)}</select></label>
        <label>Target's band<select data-vf="target">${bandOpts(fs.target)}</select></label>
        <label>Evasive (Effect)<input type="number" data-vf="evasive" min="0" value="${fs.evasive}"></label>
        <label>Dogfight DM<select data-vf="dogfight">${[[2, 'Won (+2)'], [0, 'None'], [-2, 'Lost (−2)']].map(([x, l]) => `<option value="${x}" ${+fs.dogfight === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Enemies in the dogfight<input type="number" data-vf="enemies" min="1" value="${fs.enemies}"></label>
        <label>Weave score<input type="number" data-vf="weave" min="1" max="${Math.max(1, fs.band ?? e.cruise)}" value="${fs.weave}"></label></div>
      <div class="actions">
        <button data-va="control">Control check<small>${esc(v.skill)} + Agility</small></button>
        <button data-va="dogfight">Dogfight<small>Opposed; within 1 km and 1 band</small></button>
        <button data-va="evasive">Evasive action<small>Effect as DM− to attacks</small></button>
        <button data-va="weave">Weave<small>DM − weave score; failure crashes</small></button>
        <button data-va="ram">Ram<small>Check, then a collision</small></button>
        <button data-va="stunt">Stunt<small>Referee sets the difficulty</small></button>
        <button data-va="mishap">Vehicle mishap<small>Companion hazards table</small></button>
      </div>
      <p class="small muted">Manoeuvre needs no check: avoid obvious obstacles or move between enemy fire arcs. Evasive action and dogfight DMs last until the driver's next action; clear them here when they end.</p>
    </section>

    <section class="card">
      <h3>Weapons <span class="hint">Heavy Weapons (vehicle); ranges in km; beyond 1 km is Extreme unless Scope</span></h3>
      ${(v.weapons || []).map((x, i) => { const st = V.weaponState(v, i); return `<div class="item-row vweapon">
        <input data-vk="weapons.${i}.name" value="${esc(x.name)}" aria-label="Weapon">
        <select data-vk="weapons.${i}.mount" aria-label="Mount">${Object.entries(V.MOUNTS).map(([k, l]) => `<option value="${k}" ${k === x.mount ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <input data-vk="weapons.${i}.damage" value="${esc(x.damage)}" aria-label="Damage" class="short">
        <label class="short">km<input data-vk="weapons.${i}.range" type="number" step="0.1" value="${esc(x.range)}"></label>
        <input data-vk="weapons.${i}.traits" value="${esc(x.traits || '')}" aria-label="Traits" placeholder="Traits">
        ${x.magMax ? `<label class="short">Ammo<input data-vk="weapons.${i}.mag" type="number" value="${esc(x.mag)}"></label>` : '<span></span>'}
        <select data-vk="weapons.${i}.gunner" aria-label="Gunner"><option value="">Gunner: driver</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === x.gunner ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <div class="row tight">${st ? `<span class="tag ${st === 'dm' ? 'warn' : 'red'}">${st === 'dm' ? 'DM−2' : esc(st)}</span>` : ''}${x.magMax ? `<button class="ghost" data-va="reload" data-i="${i}" title="Cr${esc(x.magCost || 0)}">Reload</button>` : ''}<button class="primary" data-va="fire" data-i="${i}" ${['disabled', 'destroyed'].includes(st) ? 'disabled' : ''}>Fire</button><button class="icon" data-va="delw" data-i="${i}" aria-label="Remove weapon">✕</button></div>
      </div>`; }).join('') || '<p class="muted">No weapons.</p>'}
      <button data-va="addw">Add weapon</button>
      <p class="small muted">${V.hasTrait(v, 'open') ? 'Open vehicle: no cover, and anyone aboard can fire in any direction.' : `Closed vehicle: visible occupants have cover equal to the facing's armour; up to ${V.hasTrait(v, 'afv') ? 'one person' : 'two people'} per arc can fire out. Weapons can't fire at targets within 5% of their range.`}</p>
    </section>

    <section class="card">
      <h3>Damage and repair <span class="hint">Core p.140-142; VH p.3</span></h3>
      <div class="row wrap"><button class="primary" data-va="attack">Attack this vehicle</button>${(+v.hull?.cur || 0) < (+v.hull?.max || 0) && !V.wrecked(v) ? '<button data-va="hullrep">Repair hull</button>' : ''}
        <button class="ghost" data-va="maint">Pay maintenance (${cr(V.maintMonthly(v))} a month)</button>
        <span class="small">Sustained-damage hits taken: ${+v.sustained || 0}</span></div>
      <table class="stack"><thead><tr><th>Location</th><th>Sev.</th><th>Effect</th><th></th></tr></thead><tbody>
      ${V.hits(v).map(h => { const jr = V.juryOn(h); return `<tr><td><b>${esc(h.loc)}</b><div class="small muted">${esc(h.source)}</div></td><td>${h.sev}</td>
        <td>${esc(V.effectText(v, h))}${(h.weapons || []).length ? `<div class="small">${h.weapons.map(x => `Weapon ${x.i + 1} (${esc(x.name)}): ${x.state === 'dm' ? 'DM−2' : esc(x.state)}`).join('; ')}</div>` : ''}${h.lost?.length ? `<div class="small">Lost: ${esc(h.lost.join(', '))}</div>` : ''}${h.destroyed?.length ? `<div class="small"><b class="neg">destroyed: ${esc(h.destroyed.join(', '))}</b></div>` : ''}${jr ? `<div class="small"><span class="tag ok">jury-rigged until ${esc(stampStr(h.jury.until))}</span></div>` : ''}</td>
        <td><div class="row tight wrap">${V.canJury(h) ? `<button data-va="jury" data-id="${esc(h.id)}">Jury-rig</button>` : ''}${V.canRepair(h) ? `<button data-va="critrep" data-id="${esc(h.id)}">Repair</button>` : ''}${(h.destroyed || []).map(x => `<button data-va="replace" data-id="${esc(h.id)}" data-item="${esc(x)}">Replaced ${esc(x)}</button>`).join('')}<button class="icon" data-va="clearhit" data-id="${esc(h.id)}" aria-label="Remove this record" title="Remove this record (referee correction)">✕</button></div></td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">No critical hits.</td></tr>'}</tbody></table>
      <p class="small muted">Every vehicle should spend a day in a well-equipped workshop each year (VH p.3).${v.lastWorkshop ? ` Last: ${esc(stampStr(v.lastWorkshop))}.` : ''} <button class="ghost" data-va="workshop">Workshop day done</button></p>
    </section>

    <section class="card">
      <h3>Equipment <span class="hint">VH p.47-54</span></h3>
      <div class="grid4">${n('equipment.autopilot', 'Autopilot skill', 'placeholder="none"')}${n('equipment.comms', 'Comms range (km)', 'placeholder="none"')}${n('equipment.nav', 'Navigation DM', 'placeholder="none"')}
        <label>Sensors<select data-vsens="1"><option value="">None</option>${Object.entries(V.SENSORS).map(([k, s]) => `<option value="${k}" ${v.equipment?.sensors && +v.equipment.sensors.dm === s.dm && +v.equipment.sensors.km === s.km ? 'selected' : ''}>${k[0].toUpperCase() + k.slice(1)} (DM${sgn(s.dm)}, ${s.km} km)</option>`).join('')}${v.equipment?.sensors && !Object.values(V.SENSORS).some(s => +v.equipment.sensors.dm === s.dm && +v.equipment.sensors.km === s.km) ? `<option selected>Custom (DM${sgn(+v.equipment.sensors.dm)}, ${v.equipment.sensors.km} km)</option>` : ''}</select></label>
        ${t('equipment.computer', 'Computer')}${t('equipment.lifeSupport', 'Life support')}</div>
      ${t('equipment.other', 'Other equipment')}
    </section>
    <section class="card"><h3>Quirks and notes</h3>
      ${(v.quirks || []).length ? `<ul class="small">${v.quirks.map((q, i) => `<li>${esc(q)} <button class="icon" data-va="delq" data-i="${i}" aria-label="Remove quirk">✕</button></li>`).join('')}</ul>` : ''}
      <textarea id="v-notes" data-vk="notes" rows="3" aria-label="Vehicle notes">${esc(v.notes)}</textarea></section>
    <div class="row end"><button class="danger ghost" data-va="delete">Delete vehicle</button></div>
  </article>`;
}

// ---------- events (called from ship.js) ----------
const numKeys = /^(tl|agility|speed|cruise|range|cruiseRange|rangeLeft|crew|passengers|cargo|shipping|cost|spaces|armourRoof|armourFloor|hull\.(cur|max)|armour\.\w+|homeSA\.\w+|equipment\.(autopilot|comms|nav)|weapons\.\d+\.(range|mag))$/;
export function input(target) {
  const k = target.dataset.vk; const v = veh(); if (!k || !v) return false;
  let val = target.type === 'checkbox' ? target.checked : target.value;
  if (numKeys.test(k) || target.dataset.num) val = val === '' ? (/^(equipment|armourRoof|armourFloor|cruise|cruiseRange|rangeLeft|spaces|homeSA)/.test(k) ? null : '') : +val;
  setPath(v, k, val);
  if (k === 'hull.max' && (+v.hull.cur || 0) > +v.hull.max) v.hull.cur = +v.hull.max;
  save(v, target.tagName === 'SELECT' || target.type === 'checkbox' ? 0 : 700);
  return true;
}
export function change(target) {
  const v = veh();
  if (target.dataset.vf && v) { const fs = F(v.id); fs[target.dataset.vf] = +target.value || 0; return true; }
  if (!v) return false;
  if (target.dataset.vtrait) { const k = target.dataset.vtrait; v.traits = (v.traits || []).filter(x => x !== k); if (target.checked) v.traits.push(k); save(v); return true; }
  if (target.dataset.vwhere) { v.location = target.value ? { shipId: target.value } : { hex: '' }; if (!target.value) v.inBay = false; save(v); return true; }
  if (target.dataset.vsens) { v.equipment = v.equipment || {}; v.equipment.sensors = target.value && V.SENSORS[target.value] ? { ...V.SENSORS[target.value] } : null; save(v); return true; }
  if (target.dataset.vk) return input(target) && true;
  return false;
}

export async function click(b, { rerender, addLedger }) {
  const a = b.dataset.va; if (!a) return false;
  if (a === 'pick') { current = b.dataset.id; rerender(); return true; }
  if (a === 'new') { newDialog(rerender, addLedger); return true; }
  const v = veh(); if (!v) return true;
  const i = +b.dataset.i; const h = b.dataset.id ? V.hits(v).find(x => x.id === b.dataset.id) : null;
  const done = () => { save(v); rerender(); };
  switch (a) {
    case 'delete': if (await confirmBox(`Delete ${v.name}? This cannot be undone.`)) { store.del('vehicles', v.id); current = null; rerender(); } break;
    case 'refuel': v.rangeLeft = V.cruiseRangeOf(v); { const fu = V.hitAt(v, 'Fuel'); if (fu?.leak) toast('The fuel leak is still there: repair the Fuel hit'); } done(); break;
    case 'addw': (v.weapons = v.weapons || []).push({ name: 'Weapon', mount: 'turret', damage: '3D', range: 1, traits: '', mag: null, magMax: null, magCost: null }); done(); break;
    case 'delw': v.weapons.splice(i, 1); done(); break;
    case 'reload': { const x = v.weapons[i]; x.mag = x.magMax; const c = charge(v, +x.magCost || 0, `reload ${x.name}`, addLedger); toast(`${x.name} reloaded${c}`); done(); break; }
    case 'delq': v.quirks.splice(i, 1); done(); break;
    case 'workshop': v.lastWorkshop = now(); done(); break;
    case 'clearhit': V.clearHit(v, h.id); done(); break;
    case 'replace': V.replaceItem(v, h.id, b.dataset.item); logRoll({ label: `${v.name}: ${b.dataset.item} replaced (full cost, referee)`, total: 0 }); done(); break;
    case 'maint': { const c = charge(v, V.maintMonthly(v), 'maintenance, one month (VH p.3)', addLedger); toast(`Maintenance paid${c}`); rerender(); break; }
    case 'trip': tripDialog(v, rerender); break;
    case 'collision': collisionDialog(v, rerender); break;
    case 'attack': attackDialog(v, rerender); break;
    case 'detect': detect(v); break;
    case 'hullrep': repairDialog(v, null, rerender, addLedger); break;
    case 'critrep': repairDialog(v, h, rerender, addLedger); break;
    case 'jury': juryDialog(v, h, rerender); break;
    case 'fire': fire(v, i, rerender); break;
    case 'mishap': import('./hazui.js').then(m => m.hazardToolsDialog(null)); break;
    default: driving(v, a, rerender);
  }
  return true;
}

// ---------- rolls ----------
function control(v, { title, extra = [], after, difficulty = 8 }) {
  const { name, spec } = V.skillParts(v.skill);
  return openRoll({ title, ch: driverOf(v), skill: name, spec, charKey: 'DEX', difficulty, extra: [...V.controlDMs(v), ...extra], after });
}
function driving(v, a, rerender) {
  const fs = F(v.id); const band = fs.band ?? V.effects(v).cruise;
  if (a === 'control') control(v, { title: `${v.name}: control check` });
  if (a === 'evasive') control(v, { title: `${v.name}: evasive action`, after: r => { fs.evasive = r.success ? Math.max(0, r.effect) : 0; logRoll({ label: `${v.name}: evasive action, DM−${fs.evasive} to attacks on and from it`, total: fs.evasive }); rerender(); } });
  if (a === 'stunt') control(v, { title: `${v.name}: stunt (set the difficulty)` });
  if (a === 'ram') control(v, { title: `${v.name}: ram`, after: r => { if (r.success) { toast('Rammed: resolve the collision'); setTimeout(() => collisionDialog(v, rerender), 300); } } });
  if (a === 'weave') {
    const score = Math.max(1, Math.min(Math.max(1, band), +fs.weave || 1));
    control(v, { title: `${v.name}: weave (score ${score})`, extra: [['Weave score', -score]], after: r => { logRoll({ label: r.success ? `${v.name}: weaved at ${score}; pursuers must weave at DM−${score} or break off` : `${v.name}: failed to weave: crash`, total: score }); if (!r.success) setTimeout(() => collisionDialog(v, rerender), 300); } });
  }
  if (a === 'dogfight') {
    const enemies = Math.max(1, +fs.enemies || 1);
    const m = control(v, { title: `${v.name}: dogfight`, extra: [...(enemies > 1 ? [[`${enemies - 1} extra enem${enemies > 2 ? 'ies' : 'y'}`, -(enemies - 1)]] : []), ...(fs.lastWin ? [['Won last round (difference)', fs.lastWin]] : [])], after: r => {
      const out = $('#rf-out', m.el); const box = document.createElement('div'); box.className = 'row wrap';
      box.innerHTML = `<label class="inline">Opponent's total <input type="number" class="short" id="df-opp"></label><button type="button" class="ghost" id="df-go">Compare</button><span id="df-res" class="small"></span>`;
      out.append(box);
      $('#df-go', m.el).onclick = () => {
        const opp = +$('#df-opp', m.el).value; const d = r.total - opp;
        fs.dogfight = d > 0 ? 2 : d < 0 ? -2 : 0; fs.lastWin = d > 0 ? d : 0;
        const txt = d > 0 ? `Won by ${d}: place the opponent in a fire arc, DM+2 to attacks; next round add +${d}` : d < 0 ? `Lost by ${-d}: DM−2 to attacks this round` : 'Draw: only turrets can fire';
        $('#df-res', m.el).textContent = txt; logRoll({ label: `${v.name} dogfight: ${txt}`, total: d }); rerender();
      };
    } });
  }
}
function fire(v, i, rerender) {
  const x = v.weapons[i]; const st = V.weaponState(v, i); const fs = F(v.id);
  if (x.magMax && !(+x.mag > 0)) { toast(`${x.name} is empty: reload`); return; }
  const band = fs.band ?? V.effects(v).cruise;
  const extra = [];
  if (st === 'dm') extra.push(['Weapon critical hit', -2]);
  if (band !== +fs.target) extra.push([`Speed bands apart (${Math.abs(band - fs.target)})`, -Math.abs(band - fs.target)]);
  if (+fs.dogfight) extra.push(['Dogfight', +fs.dogfight]);
  if (+fs.evasive) extra.push(['Own evasive action', -fs.evasive]);
  const ch = x.gunner ? store.get('chars', x.gunner) : driverOf(v);
  openRoll({ title: `${v.name}: fire ${x.name}`, ch, skill: 'Heavy Weapons', spec: 'Vehicle', charKey: 'DEX', damage: x.damage, extra, after: () => {
    if (x.magMax) { const auto = /Auto\s*(\d+)/i.exec(x.traits || ''); const use = auto ? +auto[1] : 1; const fresh = store.get('vehicles', v.id) || v; const w = fresh.weapons[i]; w.mag = Math.max(0, (+w.mag || 0) - use); save(fresh); rerender(); }
  } });
}
function detect(v) {
  const m = modal(`${v.name}: detect`, `<div class="grid3"><label>Distance (km)<input id="dt-km" type="number" step="0.1" value="1"></label><label>Target Spaces<input id="dt-sp" type="number" placeholder="optional"></label><label class="check"><input type="checkbox" id="dt-h"> Target hidden</label></div>
    <p id="dt-info" class="small"></p><div class="row end"><button class="primary" id="dt-go">Roll</button></div>`);
  const calc = () => V.detectDMs(v, { km: +$('#dt-km', m.el).value || 0, targetSpaces: +$('#dt-sp', m.el).value || null, hidden: $('#dt-h', m.el).checked });
  const show = () => { const d = calc(); $('#dt-info', m.el).innerHTML = d.none ? 'No working sensors: make a Recon check instead (VH p.3).' : `Sensors range ${d.range} km${d.inRange ? '' : ' <b class="neg">: out of range</b>'} · ${d.dms.map(([l, x]) => `${esc(l)} ${sgn(x)}`).join(' · ') || 'no DMs'}${d.losOnly ? ' · TL10 or lower sensors need line of sight to a hidden target' : ''}. Average (8+) Electronics (sensors), 1D seconds, INT.`; };
  m.el.addEventListener('input', show); m.el.addEventListener('change', show); show();
  $('#dt-go', m.el).onclick = () => { const d = calc(); m.close(); if (d.none) openRoll({ title: `${v.name}: Recon`, ch: driverOf(v), skill: 'Recon', charKey: 'INT' }); else openRoll({ title: `${v.name}: detect`, ch: driverOf(v), skill: 'Electronics', spec: 'Sensors', charKey: 'INT', extra: d.dms }); };
}

// ---------- dialogs ----------
function newDialog(rerender, addLedger) {
  const chars = store.all('chars'), ships = store.all('ships');
  const m = modal('New vehicle', `<label>Start from<select id="nv-p"><option value="">Blank</option>${Object.entries(V.VEHICLE_PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.name)} (TL${p.tl}, ${cr(p.cost)}, ${esc(p.page)})</option>`).join('')}</select></label>
    <label>Where<select id="nv-w"><option value="">On a world</option>${ships.map(s => `<option value="${esc(s.id)}">Aboard ${esc(s.name)}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="nv-used"> Bought used: price −1D × 10%, and a quirk on 2D 8+ (VH p.3-4)</label>
    <label>Pay the price from<select id="nv-pay"><option value="">Don't charge anyone</option>${ships.map(s => `<option value="ship:${esc(s.id)}">Ship: ${esc(s.name)}</option>`).join('')}${chars.map(c => `<option value="char:${esc(c.id)}">${esc(c.name)}'s credits</option>`).join('')}</select></label>
    <div class="row end"><button class="primary" id="nv-go">Add</button></div><div id="nv-out"></div>`);
  $('#nv-go', m.el).onclick = () => {
    const v = $('#nv-p', m.el).value ? V.fromPreset($('#nv-p', m.el).value) : V.BLANK();
    const ship = $('#nv-w', m.el).value; v.location = ship ? { shipId: ship } : { hex: store.all('ships')[0]?.location?.hex || '' };
    const log = $('#nv-used', m.el).checked ? V.buyUsed(v) : [];
    const pay = $('#nv-pay', m.el).value;
    if (pay && +v.cost) { v.payer = pay; log.push(`Paid${charge(v, +v.cost, 'purchase', addLedger)}`); }
    store.put('vehicles', v, 0); current = v.id; logAll(v, log); rerender();
    if (log.length) { $('#nv-out', m.el).innerHTML = listHTML(log); $('#nv-go', m.el).disabled = true; } else m.close();
  };
}
function tripDialog(v, rerender) {
  const e = V.effects(v);
  const m = modal(`${v.name}: trip`, `<div class="grid4"><label>Distance (km)<input id="tp-km" type="number" min="0" value="100"></label>
      <label>Band<select id="tp-b">${bandOpts(e.cruise, e.speed)}</select></label>
      <label>Terrain<select id="tp-t"><option value="road">Road or open ground</option><option value="offroad">Off-road</option><option value="rough">Rough (heavy forest, broken ground, steep slopes)</option></select></label>
      <label>Towing (% of Spaces)<input id="tp-tow" type="number" min="0" value="0"></label></div>
    <div id="tp-info"></div>
    <div class="row wrap end"><label class="check"><input type="checkbox" id="tp-clk" checked> Advance the clock</label><button class="ghost" id="tp-chk">Control check</button><button class="primary" id="tp-go">Go</button></div>`);
  const calc = () => V.trip(v, { km: +$('#tp-km', m.el).value || 0, band: +$('#tp-b', m.el).value, terrain: $('#tp-t', m.el).value, towPct: +$('#tp-tow', m.el).value || 0 });
  const show = () => { const p = calc();
    $('#tp-info', m.el).innerHTML = `<p>${p.impassable ? `<b class="neg">${esc(p.impassable)}</b><br>` : ''}At ${V.bandName(p.band)} (${p.kmh} km/h${p.band < +$('#tp-b', m.el).value ? `, the most this terrain allows` : ''}): <b>${p.hours == null ? '–' : fmtHours(p.hours)}</b> · fuel ${p.fuelKm} km${p.cruising ? ' (cruising)' : ' (above cruise: range ÷ cruise range more, V2)'}${p.fuelLeft != null ? ` of ${p.fuelLeft} left${p.enough ? '' : ' <b class="neg">: not enough</b>'}` : ''}</p>
      <p class="small">Control checks on this trip: ${p.dm.map(([l, x]) => `${esc(l)} ${sgn(x)}`).join(' · ') || 'no DMs'}. Time is at the middle of the band (V1).</p>`; return p; };
  m.el.addEventListener('input', show); m.el.addEventListener('change', show); show();
  $('#tp-chk', m.el).onclick = () => { const p = calc(); control(v, { title: `${v.name}: control check (trip)`, extra: p.dm.filter(([l]) => !['Agility', 'Drive System critical hit'].includes(l)) }); };
  $('#tp-go', m.el).onclick = () => {
    const p = calc(); if (p.impassable) { toast(p.impassable); return; }
    const fresh = store.get('vehicles', v.id) || v;
    if (p.fuelLeft != null) fresh.rangeLeft = Math.max(0, p.fuelLeft - p.fuelKm);
    save(fresh);
    if ($('#tp-clk', m.el).checked && p.hours) advance(p.hours, `${v.name}, ${+$('#tp-km', m.el).value} km`);
    logRoll({ label: `${v.name}: ${+$('#tp-km', m.el).value} km at ${V.bandName(p.band)}, ${fmtHours(p.hours || 0)}, ${p.fuelKm} km of fuel${p.enough ? '' : ' (ran dry on the way)'}`, total: p.fuelKm });
    m.close(); rerender();
  };
}
function collisionDialog(v, rerender) {
  const fs = F(v.id);
  const m = modal(`${v.name}: collision`, `<div class="grid4"><label>Our band<select id="cl-a">${bandOpts(fs.band ?? V.effects(v).cruise)}</select></label>
      <label class="check"><input type="checkbox" id="cl-h"> Head-on</label><label>Their band<select id="cl-b">${bandOpts(0)}</select></label>
      <label>Facing hit<select id="cl-f">${V.FACINGS.map(f => `<option>${f}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" id="cl-s" checked> Hit something solid (the vehicle takes the damage too)</label>
    <p class="small muted">Core p.142: 1D per Speed Band Number (head-on: both added). Unsecured occupants take the same, ignoring personal armour${V.hasTrait(v, 'open') ? ', and are thrown 10 m per band (resolve the fall, Core p.80)' : ''}; secured occupants a quarter.</p>
    <div class="row end"><button class="primary" id="cl-go">Roll</button></div><div id="cl-out"></div>`);
  $('#cl-go', m.el).onclick = () => {
    const fresh = store.get('vehicles', v.id) || v;
    const r = V.collide(fresh, { band: +$('#cl-a', m.el).value, other: +$('#cl-b', m.el).value, headOn: $('#cl-h', m.el).checked, solid: $('#cl-s', m.el).checked, facing: $('#cl-f', m.el).value });
    save(fresh); logAll(fresh, r.log); rerender();
    $('#cl-out', m.el).innerHTML = listHTML(r.log); $('#cl-go', m.el).disabled = true;
  };
}
function attackDialog(v, rerender) {
  const fs = F(v.id);
  const m = modal(`Attack ${v.name}`, `
    <p class="small">To hit: DM${sgn(V.sizeDM(v.shipping))} (vehicle, ${v.shipping} shipping tons)${fs.evasive ? `, DM−${fs.evasive} (evasive action)` : ''}; DM−1 per Speed Band between attacker and target (Core p.139).</p>
    <div class="grid4"><label>Weapon damage<input id="at-d" value="3D" placeholder="e.g. 3D, 1DD"></label><label>Rolled damage<input id="at-n" type="number" min="0" placeholder="roll it"></label>
      <label>Facing<select id="at-f">${V.FACINGS.map(f => `<option>${f}</option>`).join('')}</select></label><label>AP<input id="at-ap" type="number" min="0" value="0"></label>
      <label>Attack Effect<input id="at-e" type="number" placeholder="optional"></label>
      <label>Location<select id="at-l"><option value="">Roll 2D (Core p.140)</option>${V.LOCATIONS.map(l => `<option ${V.hasLocation(v, l) ? '' : 'disabled'}>${l}</option>`).join('')}</select></label></div>
    <div class="row wrap"><label class="check"><input type="checkbox" id="at-stun"> Stun weapon</label><label class="check"><input type="checkbox" id="at-c"> Critical hit (Effect 6+ that does damage)</label><button type="button" class="ghost" id="at-roll">Roll the damage</button></div>
    <p class="small" id="at-arm"></p>
    <div class="row end"><button class="primary" id="at-go">Apply</button></div><div id="at-out"></div>`);
  const opts = () => ({ dice: V.damageDice($('#at-d', m.el).value), stun: $('#at-stun', m.el).checked, facing: $('#at-f', m.el).value, ap: +$('#at-ap', m.el).value || 0 });
  const show = () => { const o = opts(); const a = V.armourVs(v, o.facing, o); $('#at-arm', m.el).textContent = `Armour (${o.facing}): ${a.base}${a.loss ? ` − ${a.loss} lost` : ''}${a.extra ? ` + ${a.extra} (TL: weapon under 4D or Stun)` : ''}${o.ap ? ` − AP ${o.ap}` : ''} = ${Math.max(0, a.total - o.ap)}`; };
  m.el.addEventListener('input', e => { if (e.target.id === 'at-e') $('#at-c', m.el).checked = +e.target.value >= 6; show(); }); m.el.addEventListener('change', show); show();
  $('#at-roll', m.el).onclick = () => { const r = V.roll($('#at-d', m.el).value.replace(/(\d*)DD/i, (_, n) => `${(+n || 1) * 10}D`)); $('#at-n', m.el).value = r; logRoll({ label: `Damage ${$('#at-d', m.el).value} against ${v.name}`, total: r }); };
  $('#at-go', m.el).onclick = () => {
    if ($('#at-n', m.el).value === '') $('#at-roll', m.el).click();
    const fresh = store.get('vehicles', v.id) || v;
    const r = V.applyAttack(fresh, { ...opts(), damage: +$('#at-n', m.el).value || 0, effect: $('#at-e', m.el).value, crit: $('#at-c', m.el).checked, loc: $('#at-l', m.el).value || null });
    save(fresh); logAll(fresh, r.log); rerender();
    $('#at-out', m.el).innerHTML = listHTML(r.log); $('#at-go', m.el).disabled = true;
  };
}
// Mechanic, Average 8+, INT or EDU (Core p.142)
function whoBox(v) {
  const chars = store.all('chars'); const d = v.driver;
  return `<div class="grid3"><label>Who<select id="rp-ch">${chars.map(c => `<option value="${esc(c.id)}" ${c.id === d ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="" ${d ? '' : 'selected'}>Nobody (unskilled, R-4)</option></select></label>
    <label>Characteristic<select id="rp-c"><option>INT</option><option>EDU</option></select></label></div><p class="small" id="rp-dm"></p>`;
}
function whoDM(m, extras) {
  const ch = $('#rp-ch', m.el).value ? store.get('chars', $('#rp-ch', m.el).value) : null; const ck = $('#rp-c', m.el).value;
  const sl = skillLevel(ch, 'Mechanic', '');
  const parts = [[`Mechanic ${sgn(sl.level)}${sl.note ? ` (${sl.note})` : ''}`, sl.level], [`${ck} ${cur(ch, ck)}`, charDM(cur(ch, ck))], ...extras];
  $('#rp-dm', m.el).innerHTML = `${parts.map(([l, x]) => `${esc(l)} <b>${sgn(x)}</b>`).join(' · ')} → DM <b>${sgn(parts.reduce((t, [, x]) => t + x, 0))}</b>`;
  return { dm: parts.reduce((t, [, x]) => t + x, 0), name: ch?.name || 'nobody' };
}
const rollLine = r => `<div class="result ${r.success ? 'ok' : 'bad'}"><div class="dice"><span class="die">${r.nat}</span></div><div><div class="big-num">${r.total}</div><div>${esc(r.outcome)} · Effect ${sgn(r.effect)}</div><div class="small muted">2D ${r.nat} ${sgn(r.mod)} vs ${r.target}+</div></div></div>`;
function repairDialog(v, h, rerender, addLedger) {
  const hull = !h; const need = (+v.hull?.max || 0) - (+v.hull?.cur || 0);
  const m = modal(`${v.name}: ${hull ? 'repair hull' : 'repair ' + h.loc}`, `
    <p class="small">${hull ? `Core p.142: needs a facility with suitable maintenance capabilities. Average (8+) Mechanic, INT or EDU; 1D hours + 1 hour per point; Cr${V.PARTS_PER_POINT} of parts a point. A failure spends the time but no money (V4).` : `Core p.142: Average (8+) Mechanic, INT or EDU, 1D hours, DM −Severity (${h.sev}). Success clears the location.`}</p>
    ${hull ? `<label class="inline">Points <input id="rp-n" type="number" class="short" min="1" max="${need}" value="${need}"></label>` : ''}
    ${whoBox(v)}<label class="inline">Other DM <input id="rp-x" type="number" class="short" value="0"></label>
    <div class="row wrap end"><label class="check"><input type="checkbox" id="rp-clk" checked> Advance the clock</label><button class="primary" id="rp-go">Roll</button></div><div id="rp-out"></div>`);
  const calc = () => whoDM(m, [...(h ? [[`Severity ${h.sev}`, -h.sev]] : []), ...(+$('#rp-x', m.el).value ? [['Other', +$('#rp-x', m.el).value]] : [])]);
  m.el.addEventListener('change', calc); m.el.addEventListener('input', calc); calc();
  $('#rp-go', m.el).onclick = () => {
    const c = calc(); const r = V.check(c.dm, 8); const fresh = store.get('vehicles', v.id) || v;
    let res;
    if (hull) { res = V.hullRepair(fresh, r, +$('#rp-n', m.el).value || 0); if (res.cost) res.msg += charge(fresh, res.cost, `hull repair, ${res.points} points`, addLedger); }
    else { const hh = V.hits(fresh).find(x => x.id === h.id); if (!hh) return; res = V.critRepair(fresh, hh, r); }
    save(fresh);
    logRoll({ label: `${fresh.name}: ${c.name} repairs: ${res.msg}`, total: r.total, target: 8, effect: r.effect, outcome: r.outcome, dice: [r.nat] });
    if ($('#rp-clk', m.el).checked && res.hours) advance(res.hours, `${fresh.name} repair`);
    $('#rp-out', m.el).innerHTML = rollLine(r) + `<p>${esc(res.msg)}</p>`; $('#rp-go', m.el).disabled = true; rerender();
  };
}
function juryDialog(v, h, rerender) {
  const m = modal(`${v.name}: jury-rig ${h.loc}`, `<p class="small">The book gives no vehicle jury-rig; this is the ship rule offered as an option (V5): Average (8+) Mechanic, DM −Severity, effects suspended for 1D hours.</p>
    ${whoBox(v)}<div class="row end"><button class="primary" id="rp-go">Roll</button></div><div id="rp-out"></div>`);
  const calc = () => whoDM(m, [[`Severity ${h.sev}`, -h.sev]]);
  m.el.addEventListener('change', calc); calc();
  $('#rp-go', m.el).onclick = () => {
    const c = calc(); const r = V.check(c.dm, 8); const fresh = store.get('vehicles', v.id) || v; const hh = V.hits(fresh).find(x => x.id === h.id); if (!hh) return;
    const msg = V.juryResult(fresh, hh, r); save(fresh);
    logRoll({ label: `${fresh.name}: ${msg}`, total: r.total, target: 8, effect: r.effect, outcome: r.outcome, dice: [r.nat] });
    $('#rp-out', m.el).innerHTML = rollLine(r) + `<p>${esc(msg)}</p>`; $('#rp-go', m.el).disabled = true; rerender();
  };
}
