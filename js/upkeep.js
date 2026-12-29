// Upkeep (house rule HR-13; app/docs/25-missions.md §4): personal incidentals of Cr10 × SOC² per Traveller
// with the month's costs, and nights ashore by lifestyle. Paid from the ship's funds (UK1).
import * as store from './store.js';
import { on, advance } from './campaign.js';
import { chronicle } from './log.js';
import { $, esc, cr, modal, toast } from './ui.js';

export const enabled = () => on('upkeep');
export const LIFESTYLES = { cheap: { name: 'Cheap', day: 25 }, standard: { name: 'Standard', day: 100 }, luxury: { name: 'Luxury', day: 500 } };

// The different characters in the ship's crew roles (§4.1)
export const travellers = s => [...new Set((s?.crew || []).map(c => c.charId).filter(Boolean))].map(id => store.get('chars', id)).filter(Boolean);
// SOC score, never Effective SOC (HR-13 point 2)
export const incidental = ch => 10 * (+ch?.chars?.SOC || 0) ** 2;
export const monthly = s => (enabled() ? travellers(s).reduce((t, ch) => t + incidental(ch), 0) : 0);

// Charge the month's incidentals (called by Pay one month). skip: the crew live below their station (point 3).
export function payIncidentals(s, addLedger, { skip = false } = {}) {
  if (!enabled()) return 0;
  const tr = travellers(s); if (!tr.length) return 0;
  if (skip) { chronicle('maint', `Personal incidentals not paid this month: ${tr.map(c => c.name).join(', ')} live below their station (HR-13 point 3).`, { shipId: s.id }); return 0; }
  const total = tr.reduce((t, ch) => t + incidental(ch), 0);
  const parts = tr.map(ch => `${ch.name} ${cr(incidental(ch))}`).join(', ');
  addLedger(s, `Personal incidentals (HR-13): ${parts}`, -total, { logged: true });
  chronicle('maint', `Paid personal incidentals, ${cr(total)}: ${parts}.`, { shipId: s.id, data: { amount: total } });
  return total;
}

// rows: [{ charId, life: 'cheap' | 'standard' | 'luxury', rate? }]; days ≥ 1. Returns { total, desc } or null.
export function nightsCost(rows, days) {
  const n = Math.max(0, Math.round(+days || 0)); if (!n || !rows?.length) return null;
  const items = rows.map(r => { const L = LIFESTYLES[r.life] || LIFESTYLES.standard; const rate = Math.max(L.day, Math.round(+r.rate || L.day));
    return { name: store.get('chars', r.charId)?.name || 'Someone', life: L.name, rate, cost: rate * n }; });
  const total = items.reduce((t, x) => t + x.cost, 0);
  return { total, items, desc: `Nights ashore, ${n} day${n === 1 ? '' : 's'}: ${items.map(x => `${x.name} ${x.life}${x.rate !== (LIFESTYLES[x.life.toLowerCase()]?.day) ? ` (${cr(x.rate)}/day)` : ''}`).join(', ')}` };
}
// moveClock: the clock goes forward by the days ashore (§4.3), after the charge is logged at the start
export function chargeNights(s, rows, days, addLedger, { moveClock = true } = {}) {
  const c = nightsCost(rows, days); if (!c) return null;
  addLedger(s, c.desc, -c.total, { logged: true });
  chronicle('money', `${c.desc}, ${cr(-c.total)} (HR-13).`, { shipId: s.id, hex: s.location?.hex || null, data: { amount: -c.total } });
  const n = Math.round(+days);
  if (moveClock) advance(n * 24, `${s.name}: ${n} day${n === 1 ? '' : 's'} ashore`);
  return c;
}

export function nightsDialog(s, { save, rerender, addLedger }) {
  const tr = travellers(s);
  if (!tr.length) { toast('No Travellers in crew roles'); return null; }
  const m = modal('Nights ashore', `
    <p class="small">Hotel and meals for each Traveller off the ship, per day (HR-13 point 1; Core p.98 prices). Nights aboard cost nothing extra; camping uses stores or foraging.</p>
    <table class="stack"><thead><tr><th>Traveller</th><th>Lifestyle</th><th>Cr a day</th></tr></thead><tbody>
    ${tr.map(ch => `<tr data-nc="${esc(ch.id)}"><td><label class="check"><input type="checkbox" class="na-on" checked> ${esc(ch.name)}</label></td>
      <td><select class="na-life" aria-label="Lifestyle for ${esc(ch.name)}">${Object.entries(LIFESTYLES).map(([k, L]) => `<option value="${k}" ${k === 'standard' ? 'selected' : ''}>${L.name} (${cr(L.day)})</option>`).join('')}</select></td>
      <td><input class="na-rate short" type="number" min="25" value="100" aria-label="Cr a day for ${esc(ch.name)}"></td></tr>`).join('')}
    </tbody></table>
    <label class="inline">Days <input id="na-days" type="number" min="1" class="short" value="1"></label>
    <label class="check"><input type="checkbox" id="na-clock" checked> Move the clock forward by the days ashore</label>
    <p>Total <b id="na-total"></b></p>
    <div class="row end"><button class="primary" id="na-ok">Charge to the ledger</button></div>`, { wide: true });
  const f = m.el;
  const rows = () => [...f.querySelectorAll('[data-nc]')].filter(r => $('.na-on', r).checked).map(r => ({ charId: r.dataset.nc, life: $('.na-life', r).value, rate: +$('.na-rate', r).value }));
  const draw = () => { const c = nightsCost(rows(), $('#na-days', f).value); $('#na-total', f).textContent = c ? cr(c.total) : '–'; };
  f.addEventListener('change', e => { if (e.target.classList.contains('na-life')) { const r = e.target.closest('[data-nc]'); $('.na-rate', r).value = LIFESTYLES[e.target.value].day; } draw(); });
  f.addEventListener('input', draw); draw();
  $('#na-ok', f).onclick = () => { const c = chargeNights(s, rows(), $('#na-days', f).value, addLedger, { moveClock: $('#na-clock', f).checked }); if (!c) { toast('Tick someone and give the days'); return; } save(s, 0); m.close(); rerender(); };
  return m;
}
