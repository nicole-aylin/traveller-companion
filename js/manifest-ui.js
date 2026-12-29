// The passenger list's dialogs and extra row controls on the Staterooms, berths and passengers card
// (app/docs/20-captains-log.md §7.2-7.6): booking, disembarking, revival, and making a
// passenger into a character. Rules are in manifest.js.
import * as store from './store.js';
import * as M from './manifest.js';
import * as D from './damage.js';
import { $, esc, sgn, cr, modal, toast, logRoll, skillLevel, confirmBox } from './ui.js';
import { charDM, trafficDMs, trafficDice } from './rules.js';
import { rollExpr } from './dice.js';
import { hexDist } from './routes.js';
import { npcName } from './names.js';
import { now } from './campaign.js';
import { stampStr } from './travel.js';
import { tradeOpts } from './tradeopts.js';
import * as TF from './traffic.js';

const sysName = hex => store.get('systems', hex)?.name || hex || '';
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const crewChars = s => M.crewIds(s).map(id => store.get('chars', id)).filter(Boolean);
const PAX = ['high', 'middle', 'basic', 'low'];

// ---------- pieces for the card (shipdesign.js) ----------
export function headerHTML(s, freeCargo) {
  const need = M.stewardNeed(s), have = M.stewardHave(s); const bag = M.baggage(s); const hold = M.list(s).filter(p => p.berth === 'cargo').length;
  const w = M.warnings(s);
  return `<p class="small">Steward levels ${have} / ${need} needed (one per 10 High, one per 100 Middle; P5) · baggage ${bag} t${hold ? ` · ${hold} Basic in the hold (${hold * 2} t)` : ''} (counted as cargo)${freeCargo != null && freeCargo < 0 ? ' · <b class="neg">more cargo than the hold</b>' : ''}</p>
    ${w.length && w.some(x => x.startsWith('Steward')) ? `<p class="small warn-box">${esc(w.filter(x => x.startsWith('Steward')).join('. '))}: the referee decides what it costs (P6).</p>` : ''}`;
}
export function arrivedHTML(s) {
  const here = s.location?.hex; if (!here) return '';
  const arr = M.arrived(s); if (!arr.length) return '';
  const frozen = arr.filter(M.isFrozen);
  return `<div class="card-inset"><p class="small"><b>Arrived at ${esc(sysName(here))}:</b> ${arr.map(p => esc(p.name || M.CLASSES[p.cls].name + ' passenger')).join(', ')}.</p>
    <div class="row wrap">${frozen.length ? `<button class="primary" data-pl="revive" data-ids="${esc(frozen.map(p => p.id).join(','))}">Revive ${frozen.length} low passenger${frozen.length > 1 ? 's' : ''}…</button>` : ''}<button data-pl="dis" data-ids="${esc(arr.filter(p => !M.isFrozen(p)).map(p => p.id).join(','))}" ${arr.length === frozen.length ? 'disabled title="Revive the low passengers first"' : ''}>Disembark all…</button></div></div>`;
}
const destSel = (s, p) => `<select data-pl-dest="${esc(p.id)}" aria-label="Destination of ${esc(p.name || 'passenger')}">${opt('', p.dest, 'No destination')}${store.all('systems').filter(x => x.id !== s.location?.hex || x.id === p.dest).sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(x => opt(x.id, p.dest, `${x.name} (${x.id})`)).join('')}</select>`;
// Extra controls on each passenger row: destination, fare, boarded, disembark, make a character
export function rowExtras(s, p) {
  const away = p.dest && p.dest !== s.location?.hex;
  return `${destSel(s, p)}<span class="small muted">${p.fare ? cr(p.fare) + ' · ' : ''}${p.boarded ? 'aboard since ' + esc(stampStr(p.boarded)) : ''}${p.dest && !away ? ' · <b>at destination</b>' : ''}</span>
    ${M.isFrozen(p) ? `<button class="ghost" data-pl="revive" data-ids="${esc(p.id)}">Revive…</button>` : `<button class="ghost" data-pl="dis" data-ids="${esc(p.id)}">Disembark…</button>`}
    ${p.charId && store.get('chars', p.charId) ? '<span class="tag">character</span>' : `<button class="ghost" data-pl="mkchar" data-id="${esc(p.id)}" title="Create a character record for this passenger">Make a character</button>`}`;
}

// ---------- events ----------
export function change(el, s) {
  if (el.dataset.plDest != null) { const p = M.byId(s, el.dataset.plDest); if (p) p.dest = el.value; return true; }
  return false;
}
export async function click(b, s, { save, rerender, addLedger }) {
  const a = b.dataset.pl; const ids = (b.dataset.ids || '').split(',').filter(Boolean);
  if (a === 'book') return bookDialog(s, { save, rerender, addLedger, dest: b.dataset.dest || '' });
  if (a === 'dis') { if (ids.length) disembarkDialog(s, ids, { save, rerender, addLedger }); return; }
  if (a === 'revive') { if (ids.length) reviveDialog(s, ids, { save, rerender, addLedger }); return; }
  if (a === 'mkchar') {
    const p = M.byId(s, b.dataset.id); if (!p) return;
    const ch = store.put('chars', { name: p.name || 'Passenger', species: p.species || 'Human', ancestry: '', age: 30, homeworld: sysName(p.from), careers: '', rank: '',
      chars: { STR: 7, DEX: 7, END: 7, INT: 7, EDU: 7, SOC: 7 }, dmg: { STR: 0, DEX: 0, END: 0 }, skills: [], weapons: [], armour: [], gear: '', credits: 0, pension: 0, debt: 0,
      notes: `${M.CLASSES[p.cls]?.name || ''} passenger aboard ${s.name}${p.dest ? ', bound for ' + sysName(p.dest) : ''}.`, contacts: '', augments: '' }, 0);
    p.charId = ch.id; save(s, 0); rerender(); toast(`${ch.name} is now a character on the Crew view`);
  }
}

// ---------- booking (§7.4) ----------
export function bookDialog(s, { save, rerender, addLedger, dest = '' } = {}) {
  const here = s.location?.hex ? store.get('systems', s.location.hex) : null;
  const systems = store.all('systems').filter(x => x.id !== here?.id).sort((a, b) => (here ? hexDist(here.id, a.id) - hexDist(here.id, b.id) : 0) || (a.name || '').localeCompare(b.name || ''));
  const core = (tradeOpts().traffic || 'core') === 'core';
  const crew = crewChars(s);
  const st = { dest: dest || systems[0]?.id || '', offer: null };
  const m = modal(`${s.name}: book passengers${here ? ` at ${esc(here.name)}` : ''}`, `
    <div class="grid3"><label>Destination<select id="bk-dest">${systems.map(x => opt(x.id, st.dest, `${x.name} (${x.id})${here ? ' · ' + hexDist(here.id, x.id) + ' pc' : ''}`)).join('')}${opt('', st.dest, 'No destination')}</select></label>
      <label>Parsecs<input id="bk-pc" type="number" min="1" max="6" value="1"></label>
      <label class="check"><input type="checkbox" id="bk-names" checked> Generated names</label></div>
    <div id="bk-offer" class="small"></div>
    ${core ? `<fieldset id="bk-findset"><legend>Find passengers</legend>
      <p class="small muted">One Broker, Carouse or Streetwise check, Average 8+ (Core p.239), once a day for each destination. Its Effect, the chief steward's DM (+${M.chiefSteward(s)}) and the world DMs of both ends go on the four Passenger Traffic rolls: High DM−4, Low DM+1.</p>
      <div class="row wrap"><select id="bk-who">${crew.map(c => opt(c.id, '', c.name)).join('')}${opt('', '', 'Someone unskilled')}</select>
        <select id="bk-skill">${['Broker', 'Carouse', 'Streetwise'].map(k => opt(k, 'Broker', k)).join('')}</select>
        <button id="bk-find">Roll</button></div><div id="bk-found" class="small"></div></fieldset>` : ''}
    <table class="stack"><thead><tr><th>Class</th><th>Take</th><th>Fare each</th></tr></thead><tbody>
      ${PAX.map(k => `<tr><td>${M.CLASSES[k].name}</td><td><input id="bk-n-${k}" type="number" min="0" value="0" class="short"></td><td><input id="bk-f-${k}" type="number" min="0" class="short"></td></tr>`).join('')}
    </tbody></table>
    <label class="check"><input type="checkbox" id="bk-hold"> Basic passengers travel in the hold (2 t of cargo each, instead of half a stateroom)</label>
    <label class="check"><input type="checkbox" id="bk-over"> Referee: allow more passengers than are on offer here</label>
    <div id="bk-warn" class="small"></div>
    <div class="row end"><button class="primary" id="bk-go">Book</button></div><div id="bk-out"></div>`, { wide: true });
  const pc = () => Math.min(6, Math.max(1, +$('#bk-pc', m.el).value || 1));
  const setFares = () => { for (const k of PAX) $(`#bk-f-${k}`, m.el).value = st.offer?.fares ? st.offer.fares[k] : M.fare(k, pc()); };
  const counts = () => Object.fromEntries(PAX.map(k => [k, Math.max(0, +$(`#bk-n-${k}`, m.el).value || 0)]));
  const offerHTML = o => {
    if (!o.groups) return `<p class="muted">${esc(o.source || '')}${o.need ? ` · <b>${esc(o.need)}</b>` : ''}</p>`;
    return `<p><b>On offer here</b> (${esc(o.source)}): ${o.groups.map(g => `${g.keys.map(k => M.CLASSES[k].name).join(' + ')} <b>${g.left}</b>${g.left !== g.n ? ` of ${g.n}` : ''}`).join(' · ')}</p>`;
  };
  const refresh = () => {
    st.offer = TF.paxOffer(s, st.dest);
    $('#bk-offer', m.el).innerHTML = offerHTML(st.offer);
    const f = core && st.offer.key ? store.get('markets', here?.id)?.paxFind?.[st.offer.key] : null;
    if ($('#bk-find', m.el)) { $('#bk-find', m.el).disabled = !!f || !st.dest || !here; if (!f) $('#bk-found', m.el).innerHTML = ''; else if (!$('#bk-found', m.el).innerHTML) $('#bk-found', m.el).innerHTML = '<p class="muted">Already searched today for this destination.</p>'; }
  };
  const setDest = () => { st.dest = $('#bk-dest', m.el).value; if (here && st.dest) $('#bk-pc', m.el).value = Math.min(6, Math.max(1, hexDist(here.id, st.dest))); refresh(); setFares(); warn(); };
  const blocked = () => {
    const c = counts(); if ($('#bk-over', m.el).checked) return '';
    if (st.offer?.need && !st.offer.groups && PAX.some(k => c[k])) return st.offer.need;
    const over = TF.paxOver(st.offer, c); return over.length ? `More than are on offer (${over.join('; ')}).` : '';
  };
  const warn = () => {
    const c = counts(); const hold = $('#bk-hold', m.el).checked;
    const rooms = c.high + c.middle + (hold ? 0 : Math.ceil(c.basic / 2));
    const cargo = Math.round((c.high * 1 + c.middle * 0.1 + c.basic * 0.01 + c.low * 0.01 + (hold ? 2 * c.basic : 0)) * 100) / 100;
    const ws = M.warnings(s, { rooms, low: c.low, steward: Math.ceil((M.countByClass(s).high + c.high) / 10) + Math.ceil((M.countByClass(s).middle + c.middle) / 100) - M.stewardNeed(s) });
    const total = PAX.reduce((t, k) => t + c[k] * (+$(`#bk-f-${k}`, m.el).value || 0), 0);
    const b = blocked(); const over = TF.paxOver(st.offer, c);
    $('#bk-warn', m.el).innerHTML = `<p>Fares ${cr(total)} · baggage and hold ${cargo} t of cargo</p>${ws.length ? `<p class="warn-box">${esc(ws.join('. '))}. Booking is still allowed (P6).</p>` : ''}${b ? `<p class="neg">${esc(b)} Tick the referee box to allow it.</p>` : over.length ? `<p class="warn">Over the passengers on offer, allowed by the referee.</p>` : ''}`;
    $('#bk-go', m.el).disabled = !!b || !!m.el.dataset.done;
  };
  m.el.addEventListener('input', warn);
  m.el.addEventListener('change', e => { if (e.target.id === 'bk-dest') setDest(); if (e.target.id === 'bk-pc') { setFares(); warn(); } if (e.target.id === 'bk-hold' || e.target.id === 'bk-over') warn(); });
  if ($('#bk-find', m.el)) $('#bk-find', m.el).onclick = () => {
    const ch = store.get('chars', $('#bk-who', m.el).value); const sk = $('#bk-skill', m.el).value;
    const lv = ch ? skillLevel(ch, sk).level : -3; const cdm = ch ? charDM(+ch.chars?.[sk === 'Carouse' ? 'SOC' : 'INT'] || 0) : 0; // Broker and Streetwise INT, Carouse SOC (Core p.239 names no characteristic: interpretation P13)
    const r = D.check(lv + cdm, 8);
    logRoll({ label: `${s.name}: find passengers (${ch?.name || 'unskilled'}, ${sk} ${lv}, ${sgn(cdm)})`, total: r.total, effect: r.effect, target: 8 });
    const dest = store.get('systems', st.dest);
    const base = r.effect + M.chiefSteward(s) + (here && dest ? trafficDMs(here, dest, pc(), 'pax') + (TF.portEff(here)?.paxDM || 0) : 0);
    const dms = { high: base - 4, middle: base, basic: base, low: base + 1 }; const pm = TF.portEff(here)?.paxMult || 1;
    const found = {}; const parts = [];
    for (const k of PAX) { const t = D.roll('2D') + dms[k]; const nd = trafficDice(t); found[k] = nd ? Math.round(rollExpr(`${nd}D`).total * pm) : 0; parts.push(`${M.CLASSES[k].name} 2D${sgn(dms[k])} = ${t}: ${nd}D${pm !== 1 ? ` ×${pm}` : ''} = ${found[k]}`);
      logRoll({ label: `${s.name}: ${M.CLASSES[k].name} passengers to ${dest?.name || 'the destination'} (${nd}D)`, total: found[k] }); }
    if (here && st.offer?.key) TF.saveCoreFind(here.id, st.offer.key, found);
    for (const k of PAX) $(`#bk-n-${k}`, m.el).value = found[k];
    $('#bk-found', m.el).innerHTML = `<p>${esc(r.outcome)}, Effect ${sgn(r.effect)} (2D ${r.nat} ${sgn(lv + cdm)}). ${esc(parts.join('; '))}.</p>`;
    refresh(); warn();
  };
  $('#bk-go', m.el).onclick = () => {
    const c = counts(); if (!PAX.some(k => c[k])) { toast('Enter how many passengers to take'); return; }
    const b = blocked(); if (b) { toast(b); return; }
    const over = TF.paxOver(st.offer, c);
    const fresh = store.get('ships', s.id) || s; const gen = $('#bk-names', m.el).checked;
    const names = gen ? (cls, i) => { try { return npcName()?.text || `${M.CLASSES[cls].name} passenger ${i + 1}`; } catch { return `${M.CLASSES[cls].name} passenger ${i + 1}`; } } : null;
    const res = M.book(fresh, { dest: st.dest, destName: sysName(st.dest), counts: c, fares: Object.fromEntries(PAX.map(k => [k, +$(`#bk-f-${k}`, m.el).value || 0])), names,
      basicInCargo: $('#bk-hold', m.el).checked, addLedger, note: over.length ? 'over the passengers on offer, by referee decision' : '' });
    if (here && st.offer?.key) TF.recordPaxTaken(here.id, st.offer.key, c);
    save(fresh, 0); rerender();
    $('#bk-out', m.el).innerHTML = `<p>Booked ${res.rows.length}: ${esc(res.rows.map(p => p.name).join(', '))}. Fares ${cr(res.total)} in the ledger.</p>`;
    m.el.dataset.done = '1'; $('#bk-go', m.el).disabled = true; refresh();
  };
  setDest();
}

// ---------- disembarking (§7.6) ----------
export function disembarkDialog(s, ids, { save, rerender, addLedger }) {
  const rows = ids.map(id => M.byId(s, id)).filter(Boolean); const here = s.location?.hex || '';
  const short = rows.filter(p => p.dest && p.dest !== here); const paid = short.reduce((t, p) => t + (+p.fare || 0), 0);
  const m = modal(`${s.name}: disembark`, `<p>Set down ${rows.map(p => esc(p.name || 'a passenger')).join(', ')} at <b>${esc(sysName(here) || 'an unknown place')}</b>.</p>
    ${short.length ? `<p class="warn-box">${short.length === rows.length ? 'This is not their destination' : `${short.length} of them are not at their destination`} (${short.map(p => esc(sysName(p.dest))).join(', ')}).</p>
      <label class="inline">Refund <input id="ds-ref" type="number" min="0" value="${paid}" class="short"></label> <span class="small muted">Their fares came to ${cr(paid)} (P3). Set 0 for no refund.</span>` : ''}
    <div class="row end"><button class="primary" id="ds-go">Disembark</button></div>`);
  $('#ds-go', m.el).onclick = () => {
    const fresh = store.get('ships', s.id) || s;
    const r = M.disembark(fresh, ids, { hexName: sysName(here), refund: +$('#ds-ref', m.el)?.value || 0, addLedger });
    save(fresh, 0); m.close(); rerender(); if (r) toast(r.text);
  };
}

// ---------- revival (Core p.158) ----------
export function reviveDialog(s, ids, { save, rerender, addLedger }) {
  const rows = ids.map(id => M.byId(s, id)).filter(p => p && M.isFrozen(p));
  if (!rows.length) { toast('Nobody frozen to revive'); return; }
  const crew = crewChars(s); const med = (s.crew || []).find(c => c.role === 'Medic' && c.charId)?.charId || crew[0]?.id || '';
  const m = modal(`${s.name}: revive low passengers`, `<p>Medic, Routine 6+, 1D × 10 minutes, INT (Core p.158). DMs: the passenger's END DM, +1 on a TL12+ ship, −2 for a non-human, −1 in an emergency low berth. A failure kills the passenger.</p>
    <div class="row wrap"><label class="inline">Medic <select id="rv-who">${crew.map(c => opt(c.id, med, c.name)).join('')}${opt('', med, 'Nobody trained (unskilled)')}</select></label>
      <label class="check"><input type="checkbox" id="rv-em"> Emergency low berth</label></div>
    <table class="stack"><thead><tr><th>Passenger</th><th>Species</th><th>END DM</th></tr></thead><tbody>
    ${rows.map(p => `<tr><td>${esc(p.name || 'Low passenger')}</td><td><input data-rv-sp="${esc(p.id)}" value="${esc(p.species || '')}" placeholder="Human" class="short"></td><td><input data-rv-end="${esc(p.id)}" type="number" value="${esc(p.end ?? 0)}" class="short"></td></tr>`).join('')}
    </tbody></table>
    <div class="row end"><button class="primary" id="rv-go">Revive ${rows.length}</button></div><div id="rv-out"></div>`, { wide: true });
  $('#rv-go', m.el).onclick = () => {
    const fresh = store.get('ships', s.id) || s;
    for (const el of m.el.querySelectorAll('[data-rv-sp]')) { const p = M.byId(fresh, el.dataset.rvSp); if (p) p.species = el.value.trim(); }
    for (const el of m.el.querySelectorAll('[data-rv-end]')) { const p = M.byId(fresh, el.dataset.rvEnd); if (p) p.end = +el.value || 0; }
    const ch = store.get('chars', $('#rv-who', m.el).value);
    const medicDM = ch ? skillLevel(ch, 'Medic').level + charDM(+ch.chars?.INT || 0) : -3;
    const res = M.revive(fresh, rows.map(p => p.id), { medicDM, emergency: $('#rv-em', m.el).checked });
    for (const x of res.out) logRoll({ label: `${fresh.name}: revive ${x.p.name || 'low passenger'} (${x.dms.map(([k, v]) => `${k} ${sgn(v)}`).join(', ')})`, total: x.r.total, effect: x.r.effect, target: 6 });
    save(fresh, 0); rerender();
    $('#rv-out', m.el).innerHTML = `<ul class="small">${res.out.map(x => `<li>${esc(x.p.name || 'Low passenger')}: 2D ${x.r.nat} ${sgn(x.r.mod)} = ${x.r.total}, ${x.ok ? 'survived' : '<b class="neg">died on revival</b>'}</li>`).join('')}</ul>`;
    $('#rv-go', m.el).disabled = true;
  };
}
