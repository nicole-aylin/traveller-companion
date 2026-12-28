// The passenger list (`ship.manifest`, app/docs/20-captains-log.md §7): everyone aboard who isn't crew.
// It is the only passenger record. Staterooms (shipdesign.js) say who sleeps where by pointing at a
// manifest row ({ paxId }) or a character ({ charId }); they hold no passenger details of their own.
// It holds the record, room placement, space used, baggage and stewards, booking with fares, disembarking,
// revival and the low lottery (§7.3-7.6). Each booking, set-down and revival writes one `pax` log entry.
import * as store from './store.js';
import { now } from './campaign.js';
import { PASSAGE } from './rules.js';
import { chronicle } from './log.js';
import * as D from './damage.js';

// Passage classes (Core p.238-239, p.158) and where each sleeps by default (§7.3). Guest is a house
// addition (P12): someone aboard without a fare or a crew job, such as a patron or a prisoner.
export const CLASSES = {
  high: { name: 'High', berth: 'stateroom' },
  middle: { name: 'Middle', berth: 'stateroom' },
  basic: { name: 'Basic', berth: 'shared' },
  working: { name: 'Working', berth: 'stateroom' },
  guest: { name: 'Guest', berth: 'stateroom' },
  low: { name: 'Low', berth: 'low' },
};

export const list = s => (Array.isArray(s.manifest) ? s.manifest : (s.manifest = []));
export const byId = (s, id) => list(s).find(p => p.id === id);
export const isFrozen = p => p.state === 'frozen';
export const awake = s => list(s).filter(p => !isFrozen(p));
export const frozen = s => list(s).filter(isFrozen);

const newId = () => 'px' + Math.random().toString(36).slice(2, 9);

export function addPassenger(s, { name = '', cls = 'middle', dest = '', fare = 0, paid = false, note = '', charId = null, group = '', berth = null, lottery = 0 } = {}) {
  const c = CLASSES[cls] || CLASSES.middle;
  const p = { id: newId(), name, cls, berth: berth || c.berth, from: s.location?.hex || '', dest, fare, paid, boarded: now(), charId, species: '', end: null,
    state: cls === 'low' ? 'frozen' : 'aboard', group, note };
  if (lottery) p.lottery = lottery;
  list(s).push(p);
  return p;
}

// Changing class moves the passenger between a bed and a low berth
export function setClass(s, id, cls) {
  const p = byId(s, id); const c = CLASSES[cls]; if (!p || !c) return;
  p.cls = cls; p.berth = c.berth; p.state = cls === 'low' ? 'frozen' : 'aboard';
  if (cls === 'low') unplace(s, { paxId: id });
}

export function removePassenger(s, id) {
  s.manifest = list(s).filter(p => p.id !== id);
  unplace(s, { paxId: id });
}

// ---------- room placement ----------
const same = (a, b) => !!a && !!b && ((a.charId && a.charId === b.charId) || (a.paxId && a.paxId === b.paxId));
export const beds = r => (r.double ? 2 : 1);
// An occupant counts if its character exists, or its manifest row exists and is awake
export const validOcc = (s, o) => !!o && (o.charId ? !!store.get('chars', o.charId) : o.paxId ? !!byId(s, o.paxId) && !isFrozen(byId(s, o.paxId)) : false);
export const occupants = (s, r) => (r.occ || []).slice(0, beds(r)).filter(o => validOcc(s, o));
export const roomOf = (s, who) => (s.rooms || []).findIndex(r => (r.occ || []).slice(0, beds(r)).some(o => same(o, who)));
export function unplace(s, who) { for (const r of s.rooms || []) r.occ = (r.occ || []).map(o => (same(o, who) ? null : o)); }
// Put someone in room i (first free bed, or bed j); they leave any other room
export function place(s, who, i, j = null) {
  if (i == null || i < 0) { unplace(s, who); return true; }
  const r = s.rooms?.[i]; if (!r) return false;
  r.occ = r.occ || [];
  if (j == null && (r.occ.slice(0, beds(r)).some(o => same(o, who)))) return true;   // already there
  const bed = j != null ? j : [...Array(beds(r)).keys()].find(k => !validOcc(s, r.occ[k]));
  if (bed == null) return false;   // full: they stay where they were
  unplace(s, who); r.occ[bed] = who; return true;
}

// ---------- who is aboard ----------
export const crewIds = s => [...new Set((s.crew || []).map(c => c.charId).filter(id => id && store.get('chars', id)))];
// Characters aboard: in a crew station or placed in a room; plus awake manifest rows that aren't one of them
export function people(s) {
  const chars = new Set(crewIds(s));
  for (const r of s.rooms || []) for (const o of occupants(s, r)) if (o.charId) chars.add(o.charId);
  const pax = awake(s).filter(p => !(p.charId && chars.has(p.charId)));
  return { chars: [...chars], pax, total: chars.size + pax.length };
}

// Staterooms used (§7.3, merged with the room list): rooms with someone in them, plus everyone who needs a
// room and hasn't been placed: each crew member one (P4), High, Middle, Working and Guest one, Basic half.
export function spaceUsed(s) {
  const rooms = s.rooms || [];
  const occupied = rooms.filter(r => occupants(s, r).length).length;
  const unplacedCrew = crewIds(s).filter(id => roomOf(s, { charId: id }) < 0);
  const unplacedPax = awake(s).filter(p => roomOf(s, { paxId: p.id }) < 0 && !(p.charId && crewIds(s).includes(p.charId)));
  const whole = unplacedPax.filter(p => p.berth === 'stateroom').length, half = unplacedPax.filter(p => p.berth === 'shared').length;
  return { rooms: occupied + unplacedCrew.length + whole + Math.ceil(half / 2), have: rooms.length,
    unplacedCrew, unplacedPax, inCargo: unplacedPax.filter(p => p.berth === 'cargo').length,
    low: frozen(s).length, lowHave: +s.lowBerths || 0 };
}

// Jump sickness: passengers awake (frozen ones can't get it, P7)
export const passengerCount = s => awake(s).length;
export const countByClass = s => Object.fromEntries(Object.keys(CLASSES).map(k => [k, list(s).filter(p => p.cls === k).length]));


// ---------- baggage, cargo and stewards (Core p.238, §7.3) ----------
export const BAGGAGE = { high: 1, middle: 0.1, basic: 0.01, low: 0.01, working: 0, guest: 0 };
export const baggage = s => Math.round(list(s).reduce((t, p) => t + (BAGGAGE[p.cls] || 0), 0) * 100) / 100;
// Cargo space the passengers take: baggage, and 2 t for each Basic passenger travelling in the hold
export const cargoTons = s => Math.round((baggage(s) + 2 * list(s).filter(p => p.berth === 'cargo').length) * 100) / 100;
export const stewardNeed = s => { const c = countByClass(s); return Math.ceil(c.high / 10) + Math.ceil(c.middle / 100); };
const stewardOf = id => { const ch = store.get('chars', id); const e = (ch?.skills || []).filter(x => x.name === 'Steward'); return e.length ? Math.max(...e.map(x => +x.level || 0)) : 0; };
// P5: the crew's Steward levels add up; the chief steward's DM is the single highest
export const stewardHave = s => crewIds(s).reduce((t, id) => t + stewardOf(id), 0);
export const chiefSteward = s => crewIds(s).reduce((t, id) => Math.max(t, stewardOf(id)), 0);
export function warnings(s, extra = {}) {
  const sp = spaceUsed(s); const out = [];
  if (sp.rooms + (extra.rooms || 0) > sp.have) out.push(`Staterooms ${sp.rooms + (extra.rooms || 0)} needed, ${sp.have} aboard`);
  if (sp.low + (extra.low || 0) > sp.lowHave) out.push(`Low berths ${sp.low + (extra.low || 0)} needed, ${sp.lowHave} aboard`);
  const need = stewardNeed(s) + (extra.steward || 0), have = stewardHave(s);
  if (need > have) out.push(`Steward levels ${need} needed, the crew has ${have}`);
  if (extra.cargo && extra.freeCargo != null && extra.cargo > extra.freeCargo) out.push(`Baggage and hold passengers need ${extra.cargo} t, ${extra.freeCargo} t free`);
  return out;
}

// ---------- booking (§7.4) ----------
export const fare = (cls, pc) => (PASSAGE[cls] ? PASSAGE[cls][Math.min(6, Math.max(1, pc || 1)) - 1] : 0);
const CLS_ORDER = ['high', 'middle', 'basic', 'low'];
export const classLine = counts => CLS_ORDER.filter(k => counts[k]).map(k => `${counts[k]} ${CLASSES[k].name}`).join(', ');
// counts { high, middle, basic, low }, fares per class, names(cls, i) -> name, basicInCargo, lottery.
// One ledger line for the fares (P3), one for the lottery stake, one `pax` log entry.
export function book(s, { dest = '', destName = '', counts = {}, fares = {}, names = null, basicInCargo = false, lottery = false, addLedger = null } = {}) {
  const group = 'bk' + Math.random().toString(36).slice(2, 8); const rows = []; let total = 0;
  const nLow = +counts.low || 0;
  for (const cls of CLS_ORDER) for (let i = 0; i < (+counts[cls] || 0); i++) {
    const f = Math.round(+fares[cls] || 0); total += f;
    rows.push(addPassenger(s, { cls, dest, fare: f, paid: true, group, name: names ? names(cls, i) : `${CLASSES[cls].name} passenger ${i + 1}`,
      berth: cls === 'basic' && basicInCargo ? 'cargo' : null, lottery: cls === 'low' && lottery ? nLow : 0 }));
  }
  if (!rows.length) return { rows, total: 0 };
  const where = destName || dest || 'no destination';
  const line = classLine(counts);
  if (addLedger && total) addLedger(s, `Fares to ${where}: ${line}`, total, { logged: true });
  const stake = lottery && nLow ? 10 * nLow : 0;
  if (addLedger && stake) addLedger(s, `Low lottery: captain's stake for ${nLow} low passenger${nLow > 1 ? 's' : ''}`, -stake, { logged: true });
  chronicle('pax', `Took on ${rows.length} passenger${rows.length > 1 ? 's' : ''} for ${where}: ${line}. Fares Cr${total.toLocaleString()}.${stake ? ` Low lottery on (stake Cr${stake}).` : ''}`,
    { shipId: s.id, hex: s.location?.hex || null, data: { ...Object.fromEntries(CLS_ORDER.map(k => [k, +counts[k] || 0])), dest, fares: total, ids: rows.map(r => r.id) } });
  return { rows, total, group };
}

// ---------- arrival and disembarking (§7.6) ----------
export const arrived = s => list(s).filter(p => p.dest && p.dest === s.location?.hex);
export function disembark(s, ids, { hexName = '', refund = 0, addLedger = null } = {}) {
  const rows = ids.map(id => byId(s, id)).filter(Boolean); if (!rows.length) return null;
  const here = s.location?.hex || '';
  const short = rows.filter(p => p.dest && p.dest !== here).length;
  const counts = {}; for (const p of rows) counts[p.cls] = (counts[p.cls] || 0) + 1;
  for (const p of rows) removePassenger(s, p.id);
  if (addLedger && refund) addLedger(s, `Refund to ${rows.length} passenger${rows.length > 1 ? 's' : ''} set down short`, -Math.abs(refund), { logged: true });
  const line = Object.entries(counts).map(([k, n]) => `${n} ${CLASSES[k]?.name || k}`).join(', ');
  const text = `Set down ${rows.length} passenger${rows.length > 1 ? 's' : ''} at ${hexName || here || 'an unknown place'}: ${line}${rows.length === 1 && rows[0].name ? ` (${rows[0].name})` : ''}.${short ? ` (${short === rows.length ? 'not their destination' : short + ' not at their destination'})` : ''}${refund ? ` Refunded Cr${Math.abs(refund).toLocaleString()}.` : ''}`;
  chronicle('pax', text, { shipId: s.id, hex: here || null, data: { ...counts, ids, refund } });
  return { rows, short, text };
}

// ---------- revival (Core p.158) ----------
// Medic, Routine 6+: the passenger's END DM, DM+1 at TL12+, DM−2 non-human, DM−1 emergency low berth
export function reviveDMs(s, p, { medicDM = 0, emergency = false } = {}) {
  const dms = [['Medic', medicDM]];
  if (p.end) dms.push(['END', +p.end]);
  if ((+s.tl || 0) >= 12) dms.push(['TL12+ medical care', 1]);
  if (p.species && !/^human/i.test(p.species)) dms.push(['Non-human', -2]);
  if (emergency) dms.push(['Emergency low berth', -1]);
  return dms;
}
// Rolls each frozen passenger in ids. The survivors are awake aboard; the dead leave the list.
export function revive(s, ids, opts = {}) {
  const out = [];
  for (const id of ids) {
    const p = byId(s, id); if (!p || !isFrozen(p)) continue;
    const dms = reviveDMs(s, p, opts); const dm = dms.reduce((t, [, v]) => t + v, 0);
    const r = D.check(dm, 6);
    if (r.success) { p.state = 'aboard'; p.revived = true; } else removePassenger(s, id);
    out.push({ p, r, dms, ok: r.success });
  }
  if (!out.length) return { out, text: '' };
  const dead = out.filter(x => !x.ok);
  const text = `Revived ${out.length} low passenger${out.length > 1 ? 's' : ''}: ${out.length - dead.length} survived${dead.length ? `, ${dead.map(x => x.p.name || 'a passenger').join(', ')} died on revival` : ''}.`;
  chronicle('pax', text, { shipId: s.id, hex: s.location?.hex || null, data: { ids, dead: dead.map(x => x.p.id) } });
  return { out, text };
}
// The lottery prize (P11): the captain's Cr10 per low passenger, collected if the winner died
export function lotteryPrize(s, rows, addLedger) {
  const pot = Math.max(0, ...rows.map(p => +p.lottery || 0)); if (!pot) return 0;
  const prize = 10 * pot;
  if (addLedger) addLedger(s, 'Low lottery: no surviving winner', prize, { logged: true });
  chronicle('pax', `Low lottery: the winner did not survive; the captain collects Cr${prize}.`, { shipId: s.id, data: { prize } });
  return prize;
}

// P9: a random occupant for a Crew critical hit, from the crew and the passengers awake (never a frozen one)
export function randomOccupant(s, r = Math.random) {
  const p = people(s);
  const names = [...p.chars.map(id => store.get('chars', id)?.name || 'a crew member'), ...p.pax.map(x => x.name || `a ${CLASSES[x.cls]?.name.toLowerCase()} passenger`)];
  return names.length ? names[Math.floor(r() * names.length)] : null;
}
