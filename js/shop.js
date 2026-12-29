// Finding equipment to buy (Central Supply Catalogue p.4-6; app/docs/26-play-aids.md §5). Rules only; the UI is shop-ui.js.
// The items come from the gear catalogue in the campaign database (meta/gear: weapons, armour and, from catalogue
// version 3, the CSC's other equipment as `items`), never from this code.
import * as store from './store.js';
import * as GEAR from './gear.js';
import { parseUWP, tradeCodes } from './rules.js';
import { catHint } from './companion.js';
import { now } from './campaign.js';
import { hoursBetween } from './travel.js';

// Every item that can be bought, in one list: { key, kind, name, tl, cost, costText, kg, group, chapter, src, effect, raw }
export function all() {
  const c = GEAR.catalogue();
  const it = (c.items || []).map(x => ({ key: 'i:' + x.name + ':' + x.tl, kind: 'item', name: x.name, tl: +x.tl || 0, cost: x.cost, costText: x.costText || (x.cost != null ? 'Cr' + x.cost : ''), kg: x.kg || '', group: x.group || '', chapter: x.chapter || '', src: `CSC p.${x.page}`, effect: x.effect || '', raw: x }));
  const w = (c.weapons || []).map(x => ({ key: 'w:' + x.name, kind: 'weapon', name: x.name, tl: +x.tl || 0, cost: +x.cost || null, costText: x.cost != null && x.cost !== '' ? 'Cr' + (+x.cost).toLocaleString() : '', kg: String(x.kg ?? ''), group: x.group || 'Weapons', chapter: 'Weaponry', src: x.src || '', effect: [x.damage && `Damage ${x.damage}`, x.range && `Range ${x.range}`, x.traits].filter(Boolean).join(', '), raw: x }));
  const a = (c.armour || []).map(x => ({ key: 'a:' + x.name, kind: 'armour', name: x.name, tl: +x.tl || 0, cost: +x.cost || null, costText: x.cost != null && x.cost !== '' ? 'Cr' + (+x.cost).toLocaleString() : '', kg: String(x.kg ?? ''), group: x.group || 'Armour', chapter: 'Armour', src: x.src || '', effect: [`Protection +${x.prot}`, x.rad ? `Rad ${x.rad}` : '', x.skill ? `needs ${x.skill}` : '', x.note].filter(Boolean).join(', '), raw: x }));
  return [...it, ...w, ...a];
}
export const chapters = list => [...new Set(list.map(x => x.chapter).filter(Boolean))].sort();
// Text search: every word must appear in the name, group, chapter or effect
export function search(list, q, { kind = '', chapter = '', maxTL = null } = {}) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter(x => (!kind || x.kind === kind) && (!chapter || x.chapter === chapter) && (maxTL == null || x.tl <= maxTL)
    && words.every(w => `${x.name} ${x.group} ${x.chapter} ${x.effect}`.toLowerCase().includes(w)))
    .sort((a, b) => { const q0 = words[0] || ''; const s = x => (x.name.toLowerCase().startsWith(q0) ? 0 : x.name.toLowerCase().includes(q0) ? 1 : 2); return s(a) - s(b) || a.name.localeCompare(b.name) || a.tl - b.tl; });
}

// The world's figures the tables use
export function world(sys) {
  const u = parseUWP(sys?.uwp); if (!u) return null;
  const codes = sys.codes?.length ? sys.codes : tradeCodes(u);
  return { ...u, codes, name: sys.name || sys.id, hex: sys.id };
}

// The Availability table (CSC p.4). TL bands read as cumulative (interpretation SH1).
export const PAY = { 1: ['List price', 0], 2: ['Willing to pay double', 1], 3: ['Willing to pay triple', 2] };
export function availabilityDMs(item, w, { specialised = false, military = false, pay = 1, fiat = 0, previous = 0 } = {}) {
  const dms = [];
  if (specialised) dms.push(['Highly specialised item', -1]);
  if (military) dms.push(['Reserved for military use', -2]);
  const over = item.tl - (w?.tl ?? item.tl);
  if (over > 0) dms.push([`TL${item.tl} above the world's TL${w.tl}`, -1]);
  if (over >= 3) dms.push([over >= 10 ? '10+ TLs above' : over >= 5 ? '5–9 TLs above' : '3–4 TLs above', over >= 10 ? -4 : over >= 5 ? -2 : -1]);
  if (PAY[pay]?.[1]) dms.push([PAY[pay][0], PAY[pay][1]]);
  if (w) {
    if ('AB'.includes(w.port)) dms.push([`Starport ${w.port}`, 1]);
    if (w.port === 'X') dms.push(['Starport X', -4]);
    const has = list => list.filter(c => w.codes.includes(c));
    if (has(['Hi', 'Ht', 'In', 'Ri']).length) dms.push([`Trade codes ${has(['Hi', 'Ht', 'In', 'Ri']).join(', ')}`, 2]);
    if (has(['Lt', 'Na', 'Ni', 'Po']).length) dms.push([`Trade codes ${has(['Lt', 'Na', 'Ni', 'Po']).join(', ')}`, -2]);
    const p = w.pop;
    if (p >= 1 && p <= 2) dms.push([`Population ${p}`, -2]); else if (p >= 3 && p <= 5) dms.push([`Population ${p}`, -1]); else if (p === 9) dms.push(['Population 9', 1]); else if (p >= 10) dms.push([`Population ${p}`, 2]);
  }
  if (previous) dms.push([`${previous} earlier attempt${previous === 1 ? '' : 's'} on this world this month`, -previous]);
  if (fiat) dms.push(["Referee's fiat", fiat]);
  return dms;
}

// The black market (CSC p.5-6): Streetwise only, DMs by Law Level and category, higher prices
export const CATEGORIES = { 1: ['Category 1: unrestricted', 4, 2], 2: ['Category 2: civilian use', 2, 3], 3: ['Category 3: paramilitary', 0, 5], 4: ['Category 4: military', -2, 10], 5: ['Category 5: restricted military', -4, 20], 6: ['Prohibited', -6, 20] };
export const lawDM = law => (law <= 0 ? 2 : law <= 3 ? 1 : law <= 6 ? 0 : law <= 9 ? -1 : -2);
export function blackMarketDMs(w, cat) {
  const c = CATEGORIES[cat] || CATEGORIES[1];
  return [[`Law Level ${w?.law ?? '?'}`, lawDM(w?.law ?? 0)], [c[0], c[1]]];
}
// The category the app suggests (the referee decides, CSC p.5): weapons and armour by name, everything else 1
export function suggestCategory(item) {
  if (item.kind === 'weapon' || item.kind === 'armour') return catHint(item.name) || catHint(item.group) || (item.kind === 'armour' ? 1 : 2);
  if (/military|combat|battle|jammer|electronic warfare|sensor/i.test(`${item.name} ${item.group}`)) return 3;
  return 1;
}
// Price: list × the black-market multiple × what the buyer is willing to pay (interpretation SH2: the two multiply)
export function price(item, { blackMarket = false, cat = 1, pay = 1 } = {}) {
  if (item.cost == null) return null;
  return Math.round(item.cost * (blackMarket ? (CATEGORIES[cat] || CATEGORIES[1])[2] : 1) * (+pay || 1));
}
// Law enforcement after a black-market check with Effect −2 or worse (CSC p.6): 2D + Effect − Law Level.
// The printed bands skip −1; it is read as Check (interpretation SH3).
export function lawResponse(roll2D, effect, law) {
  const v = roll2D + effect - law;
  return { v, response: v <= -6 ? 'Apprehend' : v <= -2 ? 'Investigate' : 'Check' };
}
export const RESPONSES = {
  Check: 'Travel documents and identity are checked. An Admin or Streetwise check can allay suspicion; failing it moves on to Investigate.',
  Investigate: 'A detective or bureaucrat probes the Traveller\u2019s background; any ship is searched; they may be followed, tapped and questioned.',
  Apprehend: 'The police arrive ready for a fight, in proportion to the threat. An arrest goes to the Sentencing table (CSC p.7): 1D + the category + (Law Level − the level the item is banned at).',
};

// Law Level at which Core p.256 bans a weapon or armour (a rough reading by name; null when it can't tell)
export function bannedAt(item) {
  const n = `${item.name} ${item.group}`.toLowerCase();
  if (item.kind === 'armour') {
    if (/battle ?dress/.test(n)) return 1; if (/combat armou?r/.test(n)) return 2; if (/flak/.test(n)) return 3;
    if (/cloth/.test(n)) return 4; if (/mesh/.test(n)) return 5; return 8;
  }
  if (item.kind !== 'weapon') return null;
  if (/explosive|grenade|poison|gas|nuclear|plastic/.test(n)) return 1;
  if (/laser|plasma|fusion|energy|particle|gauss/.test(n)) return 2;
  if (/heavy|support|machine|launcher|rocket|military|advanced combat|acr\b/.test(n)) return 3;
  if (/assault|smg|sub.?machine|autorifle|auto.?rifle/.test(n)) return 4;
  if (/body pistol|snub|concealable|holdout|derringer/.test(n)) return 5;
  if (/shotgun/.test(n)) return 7;
  if (/stun|blade|knife|sword|dagger|cutlass|axe|spear|bayonet/.test(n)) return 8;
  if (/pistol|revolver|rifle|carbine|gun|slug/.test(n)) return 6;
  return 9;
}

// Attempts (meta/shop): one try a week; DM−1 per earlier try on the same world in the same 28-day month
const monthOf = st => Math.floor(((+st.year) * 365 + (+st.day - 1)) / 28);
export const attempts = () => store.get('meta', 'shop')?.attempts || [];
export function previousThisMonth(itemKey, hex, t = now()) { return attempts().filter(a => a.key === itemKey && a.hex === hex && monthOf(a.at) === monthOf(t)).length; }
export function lastAttempt(itemKey, hex) { return attempts().filter(a => a.key === itemKey && a.hex === hex).sort((a, b) => hoursBetween(a.at, b.at))[0] || null; }
export const daysSince = (st, t = now()) => (st ? hoursBetween(st, t) / 24 : Infinity);
export function recordAttempt(itemKey, hex, ok) {
  const d = store.thaw(store.get('meta', 'shop')) || { id: 'shop', attempts: [] };
  d.attempts = [{ key: itemKey, hex, at: now(), ok }, ...(d.attempts || [])].slice(0, 200);
  store.put('meta', d, 0);
}
