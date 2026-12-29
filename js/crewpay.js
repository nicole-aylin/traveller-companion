// Hired crew, pay rates, crew morale and the division of the spoils (Pirates of Drinax Book 1 p.10-12;
// house rule HR-22; app/docs/26-play-aids.md §4). Rules only; the UI is crewpay-ui.js.
// Ship fields: hired[] (one per hired crewman) and morale { mor, startedAt, lastDivision, chargedTo, history[] }.
import * as store from './store.js';
import { charDM } from './rules.js';
import { nd, sum, d6 } from './dice.js';
import { now } from './campaign.js';
import { hoursBetween, stampStr } from './travel.js';
import { chronicle } from './log.js';

// Pay Rates (PoD p.10): base salary a month and the key skills of each position
export const RATES = {
  drinax: { name: 'Pirates of Drinax p.10', rows: [
    ['Pilot', 'Pilot, Electronics, Tactics (naval)', 6000], ['Navigator', 'Astrogation, Electronics', 5000], ['Engineer', 'Engineer, Mechanic', 4000],
    ['Medic', 'Medic, Vacc Suit, Science (life), Steward', 4000], ['Gunner', 'Gunner, Mechanic, Electronics', 2000],
    ['Marine', 'Athletics (dexterity), Gun Combat, Melee, Vacc Suit', 2000], ['Steward', 'Steward (Core p.154; not in the Drinax table)', 2000], ['Shiphand', 'Mechanic, Vacc Suit (interpretation CM6)', 1000]] },
  core: { name: 'Core Rulebook p.154', rows: [
    ['Pilot', 'Pilot', 6000], ['Navigator', 'Astrogation (the Core table calls it Astrogator)', 5000], ['Engineer', 'Engineer', 4000], ['Medic', 'Medic', 3000],
    ['Gunner', 'Gunner', 1000], ['Marine', 'Gun Combat, Melee', 1000], ['Steward', 'Steward', 2000], ['Shiphand', 'Mechanic, Vacc Suit (interpretation CM6)', 1000]] },
};
export const rateOf = (table, pos) => (RATES[table] || RATES.drinax).rows.find(r => r[0] === pos) || null;
// Quality of a crewman (PoD p.10-11): DM for key skills and for other skills
export const QUALITY = {
  green: { name: 'Green recruit', key: 0, other: -2, shares: 1, note: '' },
  average: { name: 'Average crewman', key: 1, other: 0, shares: 1, note: '' },
  good: { name: 'Good pirate', key: 2, other: 1, shares: 1, note: 'May demand extra shares of loot.' },
  excellent: { name: 'Excellent crewman', key: 3, other: 2, shares: 2, note: 'Certainly deserves extra shares (interpretation CM5: 2).' },
  legendary: { name: 'Legendary pirate', key: 4, other: 2, shares: 3, note: 'Without extra shares, he will cut your throat and take your ship (interpretation CM5: 3).' },
};

export const hired = s => (s?.hired || []);
export function addHired(s, h) {
  const q = QUALITY[h.quality] ? h.quality : 'average';
  const x = { id: store.uid(), name: h.name || 'Crewman', pos: h.pos || 'Shiphand', quality: q, pay: +h.pay || 0, shares: h.shares == null ? QUALITY[q].shares : +h.shares, note: h.note || '', joined: now(), leaving: false };
  s.hired = [...hired(s), x];
  chronicle('crew', `${x.name} signs on as ${x.pos.toLowerCase()} (${QUALITY[q].name.toLowerCase()}), ${x.pay ? `Cr${x.pay.toLocaleString()} a month` : 'unpaid'}.`, { shipId: s.id });
  return x;
}
export function removeHired(s, id, why = 'leaves the ship') {
  const x = hired(s).find(h => h.id === id); if (!x) return;
  s.hired = hired(s).filter(h => h.id !== id);
  chronicle('crew', `${x.name} (${x.pos.toLowerCase()}) ${why}.`, { shipId: s.id });
}
export const payroll = s => hired(s).reduce((t, h) => t + (+h.pay || 0), 0);

// ---------- morale (PoD p.12) ----------
export const MOR_MAX = 15;   // interpretation CM2
export const DISCONTENT = 3; // interpretation CM3: "too low" read as 3 or less
export const CHECK_TARGET = 8; // interpretation CM1: a MOR check is 2D + MOR DM, Average (8+)
export const CHECK_REASONS = ['The ship is endangered (Hull under 10%)', 'The crew are ordered to risk their lives', 'The crew endure undue hardship', 'The captain and leadership are divided or indecisive'];
export const LOSS_REASONS = ['A failed attempt to capture cargo or a prize', 'A month without a division of the spoils'];
export const GAIN_REASONS = ['Captured a considerable cargo or a prize', 'Shore leave, intoxicants and other pleasures'];

export const morale = s => ({ mor: null, startedAt: null, lastDivision: null, chargedTo: null, history: [], ...(s?.morale || {}) });
export const state = mor => (mor == null ? 'unset' : mor <= 0 ? 'mutiny' : mor <= DISCONTENT ? 'discontent' : 'steady');

function setMor(s, v, why, data = {}) {
  const m = morale(s); const from = m.mor; m.mor = Math.max(0, Math.min(MOR_MAX, Math.round(v)));
  m.history = [{ at: now(), from, to: m.mor, why }, ...(m.history || [])].slice(0, 30);
  s.morale = m;
  chronicle('crew', `Crew morale ${from == null ? 'set at' : from < m.mor ? 'rises to' : from > m.mor ? 'falls to' : 'stays at'} ${m.mor}${from != null && from !== m.mor ? ` (was ${from})` : ''}: ${why}.${m.mor === 0 ? ' The crew mutiny!' : m.mor <= DISCONTENT ? ' The crew are discontented.' : ''}`, { shipId: s.id, data: { from, to: m.mor, ...data } });
  return m.mor;
}
// Starting morale: 1D+6 (PoD p.12)
export function rollStart(s) { const d = d6(); const m = morale(s); m.startedAt = now(); s.morale = m; setMor(s, d + 6, `starting morale, 1D+6 (${d}+6)`); return d; }
export const setValue = (s, v, why = 'set by hand') => setMor(s, v, why);
export const adjust = (s, d, why) => setMor(s, (morale(s).mor ?? 0) + d, why);
// MOR check: 2D + DM(MOR) ≥ 8; a failure costs 1D (PoD p.12)
export function check(s, why) {
  const m = morale(s); const dice = nd(2); const dm = charDM(m.mor ?? 0); const total = sum(dice) + dm; const ok = total >= CHECK_TARGET;
  let loss = 0; if (!ok) { loss = d6(); setMor(s, (m.mor ?? 0) - loss, `failed a morale check (${why}), 1D ${loss}`); }
  else chronicle('crew', `The crew hold firm: morale check passed (${why}).`, { shipId: s.id });
  return { dice, dm, total, ok, loss };
}
// Months that went by without a division of the spoils and haven't been charged yet (28-day months, as the trade rules)
export function monthsDue(s, t = now()) {
  const m = morale(s); const from = [m.chargedTo, m.lastDivision, m.startedAt].filter(Boolean).sort((a, b) => hoursBetween(a, b))[0];   // the latest
  if (!from || m.mor == null) return 0;
  return Math.max(0, Math.floor(hoursBetween(from, t) / (24 * 28)));
}
export function chargeMonths(s, t = now()) {
  const n = monthsDue(s, t); if (!n) return 0;
  const m = morale(s); m.chargedTo = t; s.morale = m;
  setMor(s, (m.mor ?? 0) - n, `${n} month${n === 1 ? '' : 's'} without a division of the spoils`);
  return n;
}

// ---------- the division of the spoils (PoD p.12) ----------
// Travellers: the different characters in the ship's crew roles; the captain takes 5 shares, other Travellers 2,
// ordinary crewmen 1 (or what their record says). The tithe comes off the top first.
export function travellers(s) {
  const ids = [...new Set((s?.crew || []).filter(c => c.charId).map(c => c.charId))];
  const cap = (s?.crew || []).find(c => c.role === 'Captain' && c.charId)?.charId;
  return ids.map(id => ({ charId: id, name: store.get('chars', id)?.name || 'Traveller', captain: id === cap, shares: id === cap ? 5 : 2 }));
}
export function division(proceeds, { tithe = 10, people = [] } = {}) {
  const p = Math.max(0, +proceeds || 0); const t = Math.round(p * (+tithe || 0) / 100); const rest = p - t;
  const shares = people.reduce((n, x) => n + Math.max(0, +x.shares || 0), 0);
  const per = shares ? rest / shares : 0;
  return { proceeds: p, tithe: t, rest, shares, per, pay: people.map(x => ({ ...x, amount: Math.floor(per * Math.max(0, +x.shares || 0)) })) };
}
// Retaining crew: each crewman rolls 2D + MOR (the score itself, not its DM), 6+ to stay (PoD p.12)
export function retention(s) {
  const mor = morale(s).mor ?? 0;
  return hired(s).filter(h => !h.leaving).map(h => { const dice = nd(2); const total = sum(dice) + mor; const stays = total >= 6; if (!stays) h.leaving = true; return { id: h.id, name: h.name, dice, total, stays }; });
}
export function markDivision(s, d) {
  const m = morale(s); m.lastDivision = now(); m.chargedTo = null; s.morale = m;
  chronicle('crew', `Division of the spoils: Cr${d.proceeds.toLocaleString()}${d.tithe ? `, tithe Cr${d.tithe.toLocaleString()}` : ''}, ${d.shares} shares of Cr${Math.floor(d.per).toLocaleString()}.`, { shipId: s.id, data: { proceeds: d.proceeds, tithe: d.tithe, per: Math.floor(d.per) } });
}
export const since = st => (st ? stampStr(st) : 'never');
