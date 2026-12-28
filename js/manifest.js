// The passenger list (`ship.manifest`, app/docs/18-captains-log.md §7): everyone aboard who isn't crew.
// It is the only passenger record. Staterooms (shipdesign.js) say who sleeps where by pointing at a
// manifest row ({ paxId }) or a character ({ charId }); they hold no passenger details of their own.
// Built so far: the record, adding and removing rows, room placement, space used, life support and the
// jump sickness count. Booking, fares, baggage, disembarking and revival are still to come (spec 18 §7.2-7.6).
import * as store from './store.js';
import { now } from './campaign.js';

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

export function addPassenger(s, { name = '', cls = 'middle', dest = '', fare = 0, paid = false, note = '', charId = null, group = '' } = {}) {
  const c = CLASSES[cls] || CLASSES.middle;
  const p = { id: newId(), name, cls, berth: c.berth, from: s.location?.hex || '', dest, fare, paid, boarded: now(), charId, species: '', end: null,
    state: cls === 'low' ? 'frozen' : 'aboard', group, note };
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
