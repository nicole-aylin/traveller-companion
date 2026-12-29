// The personal weapon and armour catalogue. It lives only in the campaign database (meta/gear), never in this code:
// the referee imports it from a file kept outside the repository (Campaign settings, "Import data file").
import * as store from './store.js';
import { charDM } from './rules.js';

const EMPTY = { weapons: [], armour: [], items: [], traits: {}, armourRules: '', groupOrder: [] };
const valid = d => d && Array.isArray(d.weapons) && Array.isArray(d.armour);
export const catalogue = () => { const d = store.get('meta', 'gear'); return valid(d) ? d : EMPTY; };
export const hasCatalogue = () => catalogue().weapons.length + catalogue().armour.length + (catalogue().items || []).length > 0;
export const armourRules = () => catalogue().armourRules || '';
// The groups of a list, in the catalogue's dropdown order
export function groupsOf(list) {
  const order = catalogue().groupOrder || [];
  const gs = [...new Set(list.map(x => x.group || 'Other'))]; const at = g => { const i = order.indexOf(g); return i < 0 ? 99 : i; };
  return gs.sort((a, b) => at(a) - at(b));
}
export const findWeapon = name => catalogue().weapons.find(w => w.name === name);
export const findArmour = name => catalogue().armour.find(a => a.name === name);

// Import a catalogue file into the database. Items with the same name are replaced by the file's version,
// except ones added in play; items only in the database are kept. Returns counts for the report.
export function importCatalogue(file) {
  if (!file || !valid(file)) throw new Error('This file is not a gear catalogue (it needs "weapons" and "armour" lists).');
  const d = store.thaw(catalogue()); d.id = 'gear';
  const n = { added: 0, updated: 0, kept: 0 };
  for (const kind of ['weapons', 'armour']) {
    d[kind] = d[kind] || [];
    for (const x of file[kind]) {
      if (!x || !x.name) continue;
      const i = d[kind].findIndex(y => y.name === x.name);
      if (i < 0) { d[kind].push(x); n.added++; } else if (d[kind][i].src === 'Added in play') n.kept++; else { d[kind][i] = x; n.updated++; }
    }
  }
  // The CSC's other equipment (catalogue v3+, for the Shopping tab): replaced as a whole, keyed by name and TL
  if (Array.isArray(file.items)) { const before = (d.items || []).length; d.items = file.items.filter(x => x && x.name); n.items = d.items.length; n.added += Math.max(0, n.items - before); }
  for (const k of ['traits', 'armourRules', 'groupOrder']) if (file[k] != null) d[k] = file[k];
  d.v = file.v ?? d.v; d.importedAt = new Date().toISOString();
  store.put('meta', d, 0);
  return n;
}
// Add or replace an item in the shared catalogue
export function saveToCatalogue(kind, item) {
  const d = store.thaw(catalogue()); d.id = 'gear';
  const list = d[kind] = d[kind] || []; const i = list.findIndex(x => x.name === item.name);
  if (i >= 0) list[i] = { ...list[i], ...item }; else list.push(item);
  store.put('meta', d, 0);
}

// The weapon fields a sheet row takes from a catalogue entry
export const weaponRow = w => ({ name: w.name, skill: w.skill, spec: w.spec || '', damage: w.damage || '', range: w.range || '', traits: w.traits || '', mag: w.mag ?? '', src: w.src || '' });
export const armourRow = a => ({ name: a.name, prot: a.prot, rad: a.rad, src: a.src || '', reqSkill: a.skill || '', note: a.note || '' });

// Rules reference for a weapon: each trait explained (from the catalogue), and any STR penalty this Traveller takes
export function traitNotes(traits, ch) {
  const T = catalogue().traits || {}; const out = [];
  for (const part of String(traits || '').split(',').map(s => s.trim()).filter(Boolean)) {
    const key = part.replace(/\s+[\d∞(].*$/, '').trim();
    const k = Object.keys(T).find(t => t.toLowerCase() === key.toLowerCase());
    let note = k ? T[k] : '';
    const str = +ch?.chars?.STR; const kl = key.toLowerCase();
    if (kl === 'bulky' && str) note += str >= 9 ? ' You have STR 9+: no penalty.' : ` Your STR ${str}: DM${charDM(str) - 1}.`;
    if (kl === 'very bulky' && str) note += str >= 12 ? ' You have STR 12+: no penalty.' : ` Your STR ${str}: DM${charDM(str) - 2}.`;
    out.push([part, note.trim()]);
  }
  return out;
}
