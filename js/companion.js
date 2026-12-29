// Traveller Companion optional rules (app/docs/10-companion-rules.md): tables and pure functions.
// Page references are printed pages of the Companion unless marked Core.
// Outcome text is paraphrased. Interpretations are marked; their log lines say "interpretation".
import { nd, sum, d6, d3, rollExpr } from './dice.js';

// Total of a dice expression ("2D", "3D+2", "D3", "2Dx10"). Replace in tests to force dice.
export let rx = expr => rollExpr(expr)?.total ?? 0;
export const setRoller = f => { rx = f || (expr => rollExpr(expr)?.total ?? 0); };

// ---------- options ----------
export const OPTIONS = [
  { key: 'charDM', def: true, label: 'Characteristic DMs above 15', sec: '6.1', page: 'p.3' },
  { key: 'jumpVariance', def: false, label: 'Jump variance, bad jumps and misjumps', sec: '1', page: 'p.140-143' },
  { key: 'jumpSickness', def: true, label: 'Jump sickness on every jump (house rule HR-1)', sec: '1.7', page: 'house rule' },
  { key: 'lsStores', def: true, label: 'Life support stores counted by the week (house rule HR-8)', sec: 'HR-8', page: 'house rule' },
  { key: 'foodScore', def: true, label: 'Food availability score: food prices, supply and variety by world (house rule HR-10)', sec: 'HR-10', page: 'house rule' },
  { key: 'forage', def: true, label: 'Foraging for food, water and air (house rule HR-9)', sec: 'HR-9', page: 'house rule' },
  { key: 'locker', def: true, label: 'Ship’s locker: General and Utility stores as points (house rule HR-11)', sec: 'HR-11', page: 'house rule' },
  { key: 'missions', def: true, label: 'Mission tracker: threads, progress clocks, Chaos Factor (house rules HR-17 to HR-19)', sec: 'HR-18', page: 'house rule' },
  { key: 'upkeep', def: true, label: 'Upkeep: personal incidentals each month and nights ashore (house rule HR-13)', sec: 'HR-13', page: 'house rule' },
  { key: 'portDetail', def: false, label: 'Starport detail: features, events, law, security', sec: '2', page: 'p.125-133' },
  { key: 'portTrade', def: false, label: 'Starport features and events change Trade figures', sec: '2.6', page: 'p.129-130' },
  { key: 'law', def: false, label: 'Law and crime: wanted records, weapon categories, arms dealers', sec: '3', page: 'p.134-138' },
  { key: 'transponder', def: false, label: 'Transponders, short logs and mortgage escrow', sec: '4', page: 'p.158-159' },
  { key: 'automation', def: false, label: 'Starship automation levels', sec: '5', page: 'p.162' },
  { key: 'wlt', def: false, label: 'Wealth (WLT)', sec: '6.2', page: 'p.3-4' },
  { key: 'lck', def: false, label: 'Luck (LCK)', sec: '6.3', page: 'p.4-5' },
  { key: 'mrl', def: false, label: 'Morale (MRL)', sec: '6.4', page: 'p.5-6' },
  { key: 'sty', def: false, label: 'Sanity (STY)', sec: '6.5', page: 'p.7-8' },
  { key: 'effSoc', def: false, label: 'Effective SOC', sec: '6.6', page: 'p.9-10' },
  { key: 'contacts', def: false, label: 'Structured allies, contacts, rivals and enemies', sec: '7', page: 'p.24-29' },
  { key: 'xp', def: false, label: 'Training and experience points', sec: '8', page: 'p.38-39' },
  { key: 'ammo', def: false, label: 'Ammunition: Reload Threshold', sec: '9', page: 'p.46-47' },
  { key: 'hazards', def: true, label: 'Environmental hazards card and tools (display only)', sec: '10', page: 'p.55-86' },
  { key: 'uwpFlavour', def: true, label: 'UWP interpretation notes (display only)', sec: '11', page: 'p.112-116' },
  { key: 'animals', def: false, label: 'Creatures, bestiary and animal encounters', sec: '12', page: 'p.87-103; Core p.83-90' },
];
export const defaultOptions = () => Object.fromEntries(OPTIONS.map(o => [o.key, o.def]));

// ---------- 6.1 Characteristic DMs above 15 (p.3) ----------
export function charDMExt(score) {
  score = +score || 0;
  if (score <= 0) return -3;
  if (score <= 2) return -2;
  if (score <= 5) return -1;
  if (score <= 8) return 0;
  if (score <= 11) return 1;
  if (score <= 14) return 2;
  return 3 + Math.floor((score - 15) / 3);
}

// ---------- 1. Jump variance (p.140-143) ----------
// Engineer (j-drive) gravity-well DMs (p.141)
export const JUMP_FROM = {
  clear: { label: 'Clear of all limits', dm: 0 },
  in100: { label: 'Inside 100 diameters', dm: -4 },
  in10: { label: 'Inside 10 diameters', dm: -8 },
  lagrange: { label: 'At a Lagrange point (inside 100 diameters)', dm: -6 },
};
// 1.2 Distance variance: 2D + Ea → emergence in target diameters. dir: +1 adds dice, −1 subtracts.
export const JUMP_DIST_VAR = [
  { max: 2, base: 110, dir: -1, dice: '3D', bad: true },
  { max: 3, base: 110, dir: -1, dice: '2D', bad: true },
  { max: 4, base: 105, dir: -1, dice: '1D', bad: true },
  { max: 5, base: 100, dir: 1, dice: '2D', mult: 10, bad: true },
  { max: 6, base: 100, dir: 1, dice: '2D', mult: 5 },
  { max: 7, base: 100, dir: 1, dice: '4D' },
  { max: 8, base: 100, dir: 1, dice: '3D' },
  { max: 9, base: 100, dir: 1, dice: '2D' },
  { max: 10, base: 100, dir: 1, dice: '1D' },
  { max: 11, base: 100, dir: 1, dice: 'D3' },
  { max: Infinity, base: 100, dir: 0, dice: '' },
];
const band = (table, total) => table.find(r => total <= r.max);
export function distVarRow(total) { return band(JUMP_DIST_VAR, total); }
export function rollDistVar(total) {
  const row = distVarRow(total);
  const dice = row.dice ? rx(row.dice) : 0;
  const diam = row.base + row.dir * dice * (row.mult || 1);
  return { row, dice, diam, bad: !!row.bad, precip: diam < 100, text: row.dice ? `${row.base} ${row.dir < 0 ? '−' : '+'} ${row.dice}${row.mult ? '×' + row.mult : ''}` : '100' };
}
// 1.3 Time variance: 2D + Ee → hours either side of 160
export const JUMP_TIME_VAR = [
  { max: 2, dice: '16D', bad: true }, { max: 3, dice: '10D', bad: true }, { max: 4, dice: '8D', bad: true }, { max: 5, dice: '6D', bad: true },
  { max: 6, dice: '5D' }, { max: 7, dice: '4D' }, { max: 8, dice: '3D' }, { max: 9, dice: '2D' }, { max: 10, dice: '1D' }, { max: 11, dice: 'D3' },
  { max: Infinity, dice: '' },
];
export const JUMP_BASE_HOURS = 160;
export function timeVarRow(total) { return band(JUMP_TIME_VAR, total); }
export function jumpHours(variance, longer) { return Math.max(1, JUMP_BASE_HOURS + (longer ? variance : -variance)); }
export function rollTimeVar(total) {
  const row = timeVarRow(total);
  const variance = row.dice ? rx(row.dice) : 0;
  const odd = rx('1D') % 2 === 1;
  return { row, variance, longer: odd, hours: jumpHours(variance, odd), bad: !!row.bad };
}
// 1.1 steps 4 and 6: what kind of jump this is
export function misjumpTest(ea, ee, aOk, eOk) {
  const misjump = ea + ee <= 0;
  return { misjump, serious: misjump && !aOk && !eOk };
}
export function jumpKind({ ea, ee, aOk, eOk, distBad, timeBad, decayed, precip }) {
  const mj = misjumpTest(ea, ee, aOk, eOk);
  if (mj.serious) return { kind: 'serious', reasons: ['both checks failed: Serious Misjump'] };
  if (mj.misjump) return { kind: 'misjump', reasons: [`Ea + Ee = ${ea + ee}: misjump`] };
  const reasons = [];
  if (distBad && timeBad) return { kind: 'verybad', reasons: ['both variance results Bad'] };
  if (precip) return { kind: 'verybad', reasons: ['precipitated out at 100 diameters'], precip: true };
  if (distBad) reasons.push('distance variance Bad');
  if (timeBad) reasons.push('time variance Bad');
  if (decayed) reasons.push('decayed plot');
  if (!aOk || !eOk) reasons.push(`${!aOk ? 'Astrogation' : 'Engineer'} check failed, misjump averted`);
  return { kind: reasons.length ? 'bad' : 'normal', reasons };
}
// 1.1 A stored plot is fresh for its destination until its decay time (hours compared on the campaign clock)
const absH = t => ((+t.year || 0) * 365 + (+t.day || 1) - 1) * 24 + (+t.hour || 0);
export const plotFresh = (plot, dest, t) => !!plot && plot.dest === dest && absH(t) <= absH(plot.decayAt);
export const JUMP_KIND_NAMES = { normal: 'Normal jump', bad: 'Bad Jump', verybad: 'Very Bad Jump', misjump: 'Misjump', serious: 'Serious Misjump' };
// Crew effects grade: a misjump counts as a Bad Jump; a Serious Misjump as a Very Bad Jump (p.143)
export const crewGrade = kind => (kind === 'verybad' || kind === 'serious' ? 'verybad' : kind === 'bad' || kind === 'misjump' ? 'bad' : 'normal');

// 1.5 Very Bad Jump ship effects: the numerically highest applicable DM (interpretation 2)
export function veryBadDM({ bothBad, precip, misjump, inside100, inside10 }) {
  const c = [];
  if (bothBad) c.push(['both variance tables Bad', -4]);
  if (precip) c.push(['precipitation', -2]);
  if (misjump) c.push(['misjump', 0]);
  if (inside100) c.push(['jumped inside 100 diameters', 2]);
  if (inside10) c.push(['jumped inside 10 diameters', 4]);
  if (!c.length) return { dm: 0, why: 'none' };
  const best = c.reduce((a, x) => (x[1] > a[1] ? x : a));
  return { dm: best[1], why: best[0] };
}
// Bands 6-8 / 7-9 overlap in the book; read as 6-7 and 8-9 (interpretation 1, ruling R-2)
export const VERY_BAD_JUMP = [
  { max: 2, key: 'none', text: 'No damage to the drive', state: 'ok' },
  { max: 5, key: 'recal', text: 'Drive needs recalibration: 2D days after emergence', state: 'recalibrate', days: '2D' },
  { max: 7, key: 'minor', text: 'Drive needs minor repairs', state: 'minor' },
  { max: 9, key: 'major', text: 'Drive needs major repairs', state: 'major' },
  { max: 12, key: 'intrusions', text: 'Jumpspace intrusions; the drive is destroyed on emergence', state: 'destroyed', intrusion: '2D-2' },
  { max: Infinity, key: 'severe', text: 'Severe intrusions; the drive is destroyed on emergence', state: 'destroyed', intrusion: '2D+10' },
];
export const veryBadRow = total => band(VERY_BAD_JUMP, total);
// 1.6 Misjump outcome: 2D + (Ea + Ee)
export const MISJUMP = [
  { max: 2, key: 'lost', text: 'Ship lost in jumpspace or destroyed' },
  { max: 4, key: 'far', text: 'Misjumps 1D × 1D parsecs in a random direction; drive wrecked on emergence; lasting psychological risk', pc: '1Dx1D', state: 'destroyed' },
  { max: 6, key: 'mid', text: 'Misjumps 2D parsecs in a random direction; drive severely damaged', pc: '2D', state: 'major' },
  { max: 8, key: 'near', text: 'Misjumps 1D parsecs in a random direction', pc: '1D' },
  { max: 10, key: 'late', text: 'Arrives at the destination, duration ±1D days; drive needs D3 days of recalibration', state: 'recalibrate', days: 'D3' },
  { max: Infinity, key: 'out', text: 'Arrives at the destination, 100 × 2D diameters out' },
];
export const misjumpRow = total => band(MISJUMP, total);

// Hex rings for a random misjump direction (interpretation 3). Traveller layout: odd columns up.
export const hexCR = h => [+String(h).slice(0, 2), +String(h).slice(2, 4)];
const toCube = (c, r) => { const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; };
const fromCube = (x, z) => { const q = x, rr = z; const c = q + 1, r = rr + (q - (q & 1)) / 2 + 1; return [c, r]; };
export function hexRing(hex, n) {
  const [c, r] = hexCR(hex); const [x, y, z] = toCube(c, r);
  if (n <= 0) return [{ c, r }];
  const dirs = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];
  let cx = x + dirs[4][0] * n, cy = y + dirs[4][1] * n, cz = z + dirs[4][2] * n;
  const out = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < n; j++) {
    const [cc, rr] = fromCube(cx, cy);
    out.push({ c: cc, r: rr });
    cx += dirs[i][0]; cy += dirs[i][1]; cz += dirs[i][2];
  }
  return out;
}
export const inSector = ({ c, r }) => c >= 1 && c <= 32 && r >= 1 && r <= 40;
export const cellId = ({ c, r }) => (inSector({ c, r }) ? String(c).padStart(2, '0') + String(r).padStart(2, '0') : `${c},${r}`);

// 1.7 Jump sickness number (house rule HR-1): TN = 2D − DM(END) + DM(PSI); no PSI = DM 0 (interpretation 29)
export function jumpTN(roll2D, endScore, psiScore, dmFn = charDMExt) {
  const endDM = dmFn(endScore), psiDM = psiScore == null || psiScore === '' ? 0 : dmFn(psiScore);
  return { tn: roll2D - endDM + psiDM, roll: roll2D, endDM, psiDM };
}
// Jump sickness conditions from one failed check. moment: 'entry'|'emergence'|'pair' (the Bad Jump pair, §1.4).
// Returns specs; times are relative: { from: 'entry'|'emergence', hours } or { from: 'entry', until: 'emergence', plusDays }.
export function sickConditions(moment, stat, effect) {
  if (effect >= 0) return [];
  const serious = effect <= -6;
  if (stat === 'END') {
    if (serious) {
      const out = rx('2D') * 30, after = rx('4D');
      const h = Math.ceil(out / 60 + after);
      const from = moment === 'emergence' ? 'emergence' : 'entry';
      return [{ name: `Jump sickness: incapacitated ${out} min, then DM−6 for ${after} h`, dm: -6, applies: 'all', from, hours: h, serious: true }];
    }
    if (moment === 'pair') return [
      { name: 'Jump sickness (physical, after entry)', dm: effect, applies: 'physical', from: 'entry', hours: rx('2D') },
      { name: 'Jump sickness (physical, after emergence)', dm: effect, applies: 'physical', from: 'emergence', hours: rx('2D') },
    ];
    return [{ name: `Jump sickness (physical, ${moment})`, dm: effect, applies: 'physical', from: moment, hours: rx('2D') }];
  }
  // INT
  const name = serious ? 'Jump sickness: serious mental effects (blackouts, hallucinations; the referee plays it)' : 'Jump sickness: irritable, paranoid';
  if (moment === 'entry') return [{ name, dm: -2, applies: 'mental', from: 'entry', until: 'emergence', plusDays: 0, serious }];
  if (moment === 'emergence') return [{ name, dm: -2, applies: 'mental', from: 'emergence', days: rx('1D'), serious }];
  return [{ name, dm: -2, applies: 'mental', from: 'entry', until: 'emergence', plusDays: rx('1D'), serious }];
}
// Which check gets which target in the Bad Jump pair without the house rule (§1.4, interpretation 4)
export function badPairTargets(endDM, intDM, swap = false) {
  let hardEnd = endDM >= intDM; if (swap) hardEnd = !hardEnd;
  return hardEnd ? { END: 10, INT: 6 } : { END: 6, INT: 10 };
}

// ---------- 2. Starport detail (p.125-133) ----------
export const PORT_FEATURES = {
  2: { key: 'ruins', text: 'Built on ruins, or largely ruined' },
  3: { key: 'alienQuarter', text: 'Large alien quarter' },
  4: { key: 'lacks', text: 'Lacks a capability normal for its class' },
  5: { key: 'noDownport', text: 'No dedicated downport; the highport serves several competing spaceports' },
  6: { key: 'specialist', text: 'Specialist port' },
  7: { key: 'installation', text: 'An extra installation is present' },
  8: { key: 'freeportIndependent', text: 'Independent freeport' },
  9: { key: 'corporate', text: 'Run by a shipping line or political body that favours its own clients (corporate freeport)' },
  10: { key: 'nexus', text: 'Trade nexus' },
  11: { key: 'offworld', text: 'The main port orbits another body in the system, not the mainworld' },
  12: { key: 'unusual', text: 'Unusual construction' },
};
export const SPECIALIST = { 1: 'Industrial', 2: 'Launch facility', 3: 'Makeshift', 4: 'Military', 5: 'Passenger', 6: 'Private' }; // interpretation 6
export const PORT_EVENTS = {
  2: { key: 'embargo', text: 'Embargo or boycott by a major body; harassment but no violence' },
  3: { key: 'neglect', text: 'Long neglect or recent damage; traffic far down' },
  4: { key: 'security', text: 'Flooded with military or law personnel; tight security' },
  5: { key: 'rundown', text: 'Run-down; many businesses closed' },
  6: { key: 'slowdown', text: 'Traffic slowdown' },
  7: { key: 'boom', text: 'Boom: entrepreneurs and small ships converging' },
  8: { key: 'surge', text: 'Traffic surge' },
  9: { key: 'investment', text: 'Heavy investment; expanding' },
  10: { key: 'newMarket', text: 'A new market has opened to nearby worlds' },
  11: { key: 'piracy', text: 'Piracy and conflict in the region push up repair costs' },
  12: { key: 'rebuild', text: 'Major expansion or reconstruction under way' },
};
export const PORT_INSTALLATIONS = {
  army: { name: 'Army base', text: 'Home to ground forces, usually with its own military port; may be an occupying or interstellar force' },
  defence: { name: 'Defence base', text: 'Assets defending the world: missile sites, orbital defence control or a flotilla of fighters and patrol craft' },
  maint: { name: 'Maintenance facility', text: 'Supports large numbers of ships or small craft; often with recreation for crews during annual maintenance' },
  naval: { name: 'Naval base', text: 'Houses naval assets, from a refuelling post for patrol ships to a fleet anchorage; usually restricted space' },
  depot: { name: 'Naval depot', text: 'A major fleet support and supply installation, heavily defended' },
  research: { name: 'Research installation', text: 'A scientific or development facility; access may be restricted' },
  scout: { name: 'Scout base', text: 'Supports exploration and communications ships; a source of news and survey data' },
  yard: { name: 'Shipyard', text: 'Builds and refits ships beyond the usual for the port class' },
  way: { name: 'Way station', text: 'A communications and maintenance stop for express boats and couriers' },
};
const INSTALL_KEYS = Object.keys(PORT_INSTALLATIONS);
const CLASS_LAW = { A: 7, B: 5, F: 5, C: 3, G: 3, D: 1, H: 1, E: 0, X: 0, Y: 0 };
const CLASS_ENF = { A: 6, B: 3, F: 3, C: 0, G: 0, D: -3, H: -3, E: -6, X: -6, Y: -6 };
const CLASS_DEF = { A: 4, B: 2, F: 2, C: 0, G: 0, D: -3, H: -3, E: -6, X: -6, Y: -6 };
export const portLaw = (hostLaw, roll2D, cls) => Math.max(0, (+hostLaw || 0) - roll2D + (CLASS_LAW[cls] ?? 0));
export const PORT_ENFORCEMENT = [
  { max: 0, text: 'Lawless and violent' }, { max: 2, text: 'Lawless but cooperative' }, { max: 4, text: 'Minimal: sheriff and deputies, civilian arms' },
  { max: 6, text: 'Small professional force with civilian arms' }, { max: 8, text: 'Average force: paramilitary kit and automatic weapons' },
  { max: 10, text: 'Well equipped, with support weapons' }, { max: 12, text: 'Large paramilitary service, some heavy weapons' },
  { max: 14, text: 'Military-style service with heavy weapons' }, { max: Infinity, text: 'Private army with armed vehicles' },
];
export const PORT_DEFENCE = [
  { max: 2, text: 'None' }, { max: 5, text: 'Minimal: a few missiles or a laser turret' }, { max: 8, text: 'Light: civilian turrets' },
  { max: 11, text: 'Standard: many civilian turrets and a few fighters' }, { max: 15, text: 'Heavy: a few small bays and a fighter flotilla' },
  { max: 19, text: 'Very heavy: some armour, bays and system defence boats' }, { max: Infinity, text: 'Fortress' },
];
export const enforcementRow = t => band(PORT_ENFORCEMENT, t);
export const defenceRow = t => band(PORT_DEFENCE, t);
export const enfDM = cls => CLASS_ENF[cls] ?? -6;
// Base DM for defences: larger only (interpretation 7)
export function defBaseDM(installs) { return installs.includes('depot') ? 8 : installs.some(k => k === 'naval' || k === 'army') ? 4 : 0; }
export const defDM = (cls, installs) => (CLASS_DEF[cls] ?? -6) + defBaseDM(installs);

export function rollPort(cls, bases = '', hostLaw = 0) {
  cls = String(cls || 'X').toUpperCase();
  const p = { cls, feature: null, specialist: null, event: null, installations: [], rolls: {} };
  const fr = rx('2D'); p.rolls.featureCheck = fr;
  if (fr >= 8) {
    let f;
    do { f = rx('2D'); } while (['E', 'X', 'Y'].includes(cls) && (f === 9 || f === 10)); // interpretation 5
    p.feature = PORT_FEATURES[f].key; p.rolls.feature = f;
    if (p.feature === 'specialist') { const s = rx('1D'); p.specialist = SPECIALIST[s]; }
  }
  const er = rx('2D'); p.rolls.eventCheck = er;
  if (er >= 6) { const e = rx('2D'); p.event = PORT_EVENTS[e].key; p.rolls.event = e; }
  const b = String(bases || '').toUpperCase();
  if (b.includes('N')) p.installations.push('naval');
  if (b.includes('S')) p.installations.push('scout');
  if (b.includes('M')) p.installations.push('army');
  if (b.includes('W')) p.installations.push('way');
  if (p.feature === 'installation') {
    let k, guard = 0;
    do { k = INSTALL_KEYS[Math.floor(Math.random() * INSTALL_KEYS.length)]; } while (p.installations.includes(k) && ++guard < 50); // d9, interpretation 6
    if (!p.installations.includes(k)) p.installations.push(k);
  }
  const lr = rx('2D'); p.law = portLaw(hostLaw, lr, cls); p.rolls.law = lr;
  const en = rx('2D') + enfDM(cls); p.enforcement = { roll: en, text: enforcementRow(en).text };
  const de = rx('2D') + defDM(cls, p.installations); p.defence = { roll: de, text: defenceRow(de).text };
  if (p.feature === 'corporate') p.corpMarkup = 10 + rx('2D') - 2; // interpretation 8
  if (p.event === 'piracy') p.piracyMarkup = rx('2D3') * 10;
  return p;
}
export const featureText = p => { if (!p?.feature) return 'None'; const f = Object.values(PORT_FEATURES).find(x => x.key === p.feature); return f.text + (p.specialist ? `: ${p.specialist}` : ''); };
export const eventText = p => (p?.event ? Object.values(PORT_EVENTS).find(x => x.key === p.event).text : 'None');

// 2.6 Trade effects of port detail. Returns modifiers the Trade view applies, each listed with its source.
// tonsDM: on goods tonnage rolls. tonsMult {common, trade}. buyDM {common, trade, all}; bigLotBuyDM (lots > 100 t).
export function portTradeEffects(p) {
  const e = { tonsDM: 0, tonsMult: { common: 1, trade: 1 }, buyDM: { common: 0, trade: 0 }, saleDM: 0, bigLotBuyDM: 0, nexusDouble: false,
    paxDM: 0, paxMult: 1, freightDM: 0, freightMult: 1, freightLotMult: 1, indep: false, list: [], warn: [] };
  if (!p) return e;
  const add = (src, text) => e.list.push([src, text]);
  const f = p.feature, s = p.specialist;
  if (f === 'corporate') add('Corporate freeport', `Fuel, life support and personal purchases +${p.corpMarkup ?? 15}%`);
  if (f === 'freeportIndependent') { e.indep = true; add('Independent freeport', 'Each good: + its own D3 on the purchase roll and − D3 on its tonnage DM'); }
  if (f === 'nexus') { e.tonsDM += 2; e.paxDM += 2; e.nexusDouble = true; e.bigLotBuyDM = -2; add('Trade nexus', 'DM+2 goods tonnage and passengers; tonnage rolled twice then ×1D; DM−2 purchase roll on lots over 100 t'); }
  if (f === 'specialist') {
    if (s === 'Industrial') { e.tonsDM -= 4; e.paxDM -= 4; e.freightLotMult = 5; add('Industrial port', 'DM−4 goods tonnage and passengers; freight lot sizes ×5'); }
    if (s === 'Launch facility') { e.tonsDM -= 3; e.freightDM -= 3; e.paxDM -= 3; e.tonsMult.common *= 0.5; e.tonsMult.trade *= 0.5; e.paxMult *= 0.5; add('Launch facility', 'DM−3 goods, freight and passengers; goods tonnage and passengers halved'); }
    if (s === 'Makeshift') { e.tonsDM -= 1; e.freightDM -= 1; e.paxDM -= 1; e.tonsMult.common *= 0.5; e.tonsMult.trade *= 0.5; add('Makeshift port', 'DM−1 goods, freight and passengers; goods tonnage halved'); }
    if (s === 'Passenger') { e.paxMult *= 3; e.freightDM -= 3; e.tonsDM -= 3; add('Passenger port', 'Passengers ×3; DM−3 freight and goods tonnage'); }
    if (s === 'Military') e.warn.push('Military port: civilian ships heavily restricted, extra security checks');
    if (s === 'Private') e.warn.push('Private port: outsiders may be refused; fees or higher prices for those allowed in');
  }
  const ev = p.event;
  if (ev === 'neglect') { e.tonsMult.common *= 0.25; e.tonsMult.trade *= 2; e.buyDM.common += 3; e.buyDM.trade -= 3; add('Event: neglect', 'Common goods tonnage ×0.25, trade goods ×2; purchase roll +3 common, −3 trade goods'); }
  if (ev === 'rundown') { e.tonsMult.common *= 0.5; e.tonsMult.trade *= 0.5; add('Event: run-down', 'All goods tonnage halved'); }
  if (ev === 'slowdown') { e.tonsMult.common *= 0.5; add('Event: slowdown', 'Common goods tonnage halved; personal purchases 10% cheaper'); }
  if (ev === 'boom') { e.paxMult *= 2; e.freightMult *= 2; e.tonsMult.common *= 2; e.tonsMult.trade *= 2; add('Event: boom', 'Passengers, freight and goods tonnage ×2'); }
  if (ev === 'surge') { e.buyDM.common -= 2; e.buyDM.trade -= 2; e.saleDM -= 2; add('Event: surge', 'DM−2 on purchase and sale rolls; personal purchases 20% worse'); }
  if (ev === 'investment') { e.tonsMult.common *= 2; e.tonsMult.trade *= 2; add('Event: investment', 'All goods tonnage ×2'); }
  if (ev === 'newMarket' && p.newMarket) add('Event: new market', `Freight to ${p.newMarket.hexes.join(', ')} ×3 at +${p.newMarket.bonus}%`);
  if (ev === 'piracy') add('Event: piracy', `Repairs, maintenance and refits +${p.piracyMarkup ?? 0}%`);
  return e;
}

// ---------- 3. Law, crime and weapons (p.134-138) ----------
export const CRIMES = [
  { key: 'insignificant', name: 'Insignificant', eg: 'Harmless technicality', dm: -10 },
  { key: 'trivial', name: 'Trivial', eg: 'Littering, minor traffic offence', dm: -8 },
  { key: 'veryMinor', name: 'Very minor', eg: 'Assault, petty theft', dm: -5 },
  { key: 'minor', name: 'Minor', eg: 'Property damage, larger theft', dm: -3 },
  { key: 'moderate', name: 'Moderate', eg: 'False identity, armed robbery', dm: -2 },
  { key: 'serious', name: 'Serious', eg: 'Manslaughter, major fraud', dm: -1 },
  { key: 'verySerious', name: 'Very serious', eg: 'Murder, crippling a starport', dm: 0 },
  { key: 'appalling', name: 'Appalling', eg: 'Mass murder', dm: 2 },
  { key: 'horrific', name: 'Horrific', eg: 'Atrocity', dm: 5 },
];
export const crimeDM = (law, idx) => (+law || 0) + CRIMES[Math.max(0, Math.min(CRIMES.length - 1, idx))].dm;
export const GOV_RESPONSE = [
  { max: 6, key: 'none', text: 'No response; the warrant stands if they return' },
  { max: 9, key: 'extradition', text: 'Extradition request to worlds within 2D parsecs', extradition: true },
  { max: 12, key: 'bounty', text: 'Bounty posted', bounty: 1 },
  { max: 15, key: 'large', text: 'Large bounty and D3 agents', bounty: 5, agents: 'D3' },
  { max: 18, key: 'huge', text: 'Huge bounty and D3 agents', bounty: 25, agents: 'D3' },
  { max: Infinity, key: 'task', text: 'Huge bounty and a task force of 2D agents', bounty: 25, agents: '2D' },
];
export const govResponseRow = t => band(GOV_RESPONSE, t);
export const bountyCr = (roll2D, dm, mult) => 1000 * Math.max(1, roll2D + dm) * mult; // interpretation 9
// 3.3 Extradition treaty: 2D + avg(Law) − parsecs (+4 same allegiance) ≥ 8
export function treatyDM(law1, law2, pc, sameAlleg) { return (+law1 + +law2) / 2 - pc + (sameAlleg ? 4 : 0); }
export const treatyKey = (a, b) => [a, b].sort().join('-');
// 3.5 Weapon categories
export const WEAPON_CATS = {
  1: { name: 'Unrestricted', need: 'Nothing, if legal locally or for export', eg: 'Melee, bows, stunners, mesh' },
  2: { name: 'Civilian smallarms', need: 'Proof of safe use (Gun Combat 0+ certificate)', eg: 'Pistols, revolvers, shotguns, semi-auto rifles, cloth, civil explosives' },
  3: { name: 'Paramilitary', need: 'Safe use and a suitable need', eg: 'Assault rifles, SMGs, laser weapons, flak, pulse lasers, missiles' },
  4: { name: 'Military', need: 'Licence; rarely in shops', eg: 'ACRs, gauss, grenades, GPMGs, combat armour, torpedoes, plasma and fusion turrets' },
  5: { name: 'Restricted military', need: 'Accredited buyers only', eg: 'Plasma and fusion guns, heavy support weapons, combat vehicles, battle dress, meson guns' },
};
export const WEAPON_CAT_HINTS = [
  [/battle ?dress|meson|fusion gun|plasma gun|fgmp|pgmp|vrf|heavy support|ground.?attack/i, 5],
  [/\bacr\b|advanced combat rifle|gauss|grenade|gpmg|machine ?gun|combat armou?r|rocket|launcher|torpedo|particle/i, 4],
  [/assault rifle|smg|sub.?machine|laser (rifle|pistol|carbine)|flak|autorifle|auto.?rifle|pulse laser|missile/i, 3],
  [/pistol|revolver|shotgun|rifle|carbine|cloth|explosive|beam laser|body pistol|snub/i, 2],
  [/knife|blade|sword|cutlass|club|bow|stunner|mesh|dagger|spear|staff|unarmed|baton|axe|whip/i, 1],
];
export function catHint(name) { for (const [re, c] of WEAPON_CAT_HINTS) if (re.test(name || '')) return c; return null; }
export function shipWeaponCat(name) {
  const n = String(name || '').toLowerCase();
  if (/meson|ground/.test(n)) return 5;
  if (/torpedo|fusion|plasma|particle/.test(n)) return 4;
  if (/pulse laser|missile/.test(n)) return 3;
  if (/beam laser/.test(n)) return 2;
  if (/sand/.test(n)) return 1;
  return null;
}
export const ARMS_DEALERS = [
  { max: 0, clean: 0, hot: 1 }, { max: 4, clean: 1, hot: 2 }, { max: 8, clean: 2, hot: 3 },
  { max: 12, clean: 3, hot: 4 }, { max: 16, clean: 4, hot: 5 }, { max: Infinity, clean: 5, hot: 6 },
];
export const armsRow = t => band(ARMS_DEALERS, t);
export const HOT_WEAPONS = [
  { max: 3, text: 'Defective or missing parts (not obvious)' }, { max: 5, text: 'Used in a serious crime' },
  { max: 7, text: 'Worn but working' }, { max: 9, text: 'Stolen from a notable owner, who wants it back' },
  { max: 11, text: 'Taken from the dead, whose friends want revenge' }, { max: Infinity, text: 'Fine, but the price is ×3' },
];
export const hotRow = t => band(HOT_WEAPONS, t);
export const underCounterMult = (roll2D, law) => 1 + 0.1 * (roll2D + (+law || 0));

// ---------- 4. Transponders (p.158-159) ----------
export const TRANSPONDER_MODES = {
  active: 'Active: broadcasts identity pings',
  passive: 'Passive: answers when pinged',
  iff: 'IFF: military sets only; answers correct codes',
  covert: 'Covert: silent. Covert running is logged, and most civilian sets still answer an override pulse',
};
// Does a port supply a short-log code? (interpretation 11)
export function portGivesCode(cls, roll2D) {
  if (cls === 'A' || cls === 'B') return true;
  if (cls === 'C') return roll2D >= 5;
  if (cls === 'D') return roll2D >= 10;
  return false;
}

// ---------- 5. Automation (p.162) ----------
export const AUTOMATION = {
  crew: { name: 'Crew-intensive', cost: '−40%', crew: 100, dm: -4 },
  low: { name: 'Low', cost: '−20%', crew: 40, dm: -1, afterWeek: true },
  standard: { name: 'Standard', cost: '±0', crew: 0, dm: 0 },
  enhanced: { name: 'Enhanced', cost: '+25%', crew: -10, dm: 0 },
  advanced: { name: 'Advanced', cost: '+50%', crew: -25, dm: 1 },
  high: { name: 'High', cost: '+100%', crew: -40, dm: 2 },
};
export function automationDM(level, daysInSpace) {
  const a = AUTOMATION[level || 'standard'] || AUTOMATION.standard;
  if (a.afterWeek) return (+daysInSpace || 0) > 7 ? a.dm : 0;
  return a.dm;
}

// ---------- 6. Characteristics (p.3-10) ----------
export const WEALTH_CASH = [0, 100, 200, 400, 800, 1200, 1500, 2000, 3000, 5000, 7500, 10000, 12500, 15000, 17500, 20000];
export const wealthCash = w => WEALTH_CASH[Math.max(0, Math.min(15, +w || 0))];
export const MORALE_CHECKS = [
  { text: 'First injury in a fight', diff: 6 }, { text: 'Significant injury, or casualties taken', diff: 8 },
  { text: 'Serious casualties (30%)', diff: 10 }, { text: 'Massive casualties (60%)', diff: 12 },
];
export const MORALE_MODS = [
  { text: 'Unusual danger, or excessive tedium', shift: 1 }, { text: 'Incredible danger, or unbelievable tedium', shift: 2 },
  { text: 'Good odds or a big reward', shift: -1 }, { text: 'Very good odds or a huge reward', shift: -2 },
  { text: 'Trusted leader present', shift: -1 }, { text: 'Inspiring leader present', shift: -2 },
];
export const TITLES = { Knight: 11, Baron: 12, Marquis: 13, Count: 14, Duke: 15 };
export const SOC_BANDS = [
  [0, 0, 'Outcast or pariah: reviled and persecuted'], [1, 2, 'Very low status: the fringes of society'],
  [3, 5, 'Poor; lacks the social graces of higher classes'], [6, 8, 'Skilled workers and lower professionals'],
  [9, 10, 'Upper professionals and minor gentry'], [11, 11, 'Knight, or leader of a country, or a multi-world celebrity'],
  [12, 12, 'Baron, or leader of a minor planetary polity'], [13, 13, 'Marquis, or leader of an important planetary government'],
  [14, 14, 'Count, or leader of a small multi-world government'], [15, 99, 'Duke, or leader of a subsector-wide polity'],
];
export const socBand = s => (SOC_BANDS.find(([a, b]) => s >= a && s <= b) || SOC_BANDS[0])[2];

// ---------- 7. Contacts (p.24-29) ----------
export const AFFINITY_NAMES = ['None', 'Vaguely well inclined', 'Positively inclined', 'Very positively inclined', 'Loyal friend', 'Love', 'Fanatical'];
export const ENMITY_NAMES = ['None', 'Mistrustful', 'Negatively inclined', 'Very negatively inclined', 'Hatred', 'Bitter hatred', 'Blinded by hate'];
export const POWER_NAMES = ['Powerless', 'Weak', 'Useful', 'Moderately powerful', 'Powerful', 'Very powerful', 'Major player'];
export const INFLUENCE_NAMES = ['No influence', 'Little influence', 'Some influence', 'Influential', 'Highly influential', 'Extremely influential', 'Kingmaker'];
export const RELATIONSHIP_DICE = { ally: ['2D', null], contact: ['1D+1', '1D-1'], rival: ['1D-1', '1D+1'], enemy: [null, '2D'] };
export const affEnm = t => (t <= 2 ? 0 : t <= 4 ? 1 : t <= 6 ? 2 : t <= 8 ? 3 : t <= 10 ? 4 : t === 11 ? 5 : 6);
export const powInf = t => (t <= 5 ? 0 : t <= 7 ? 1 : t === 8 ? 2 : t === 9 ? 3 : t === 10 ? 4 : t === 11 ? 5 : 6);
export const CONTACT_SPECIALS = {
  11: 'Has reason to forgive or like the Traveller more: Affinity +1', 12: 'Relations soured: Enmity +1, Affinity −1',
  13: 'Something changed the relationship: Affinity +1, Enmity −1', 14: 'An incident: Enmity +1',
  15: 'Relationship moderates (Enemy → Rival, Ally → Contact)', 16: 'Relationship intensifies (Rival → Enemy, Contact → Ally)',
  21: 'Gains power: Power +1', 22: 'Loses power: Power −1', 23: 'Gains influence: Influence +1', 24: 'Influence diminished: Influence −1',
  25: 'Gains power and influence', 26: 'Loses power and influence',
  31: 'Belongs to an unusual cultural or religious group', 32: 'Belongs to an unusual human culture: a minor human race or isolated society (HR-20; the book says an uncommon alien species)', 33: 'Very unusual: an AI, or from a very strange human culture (HR-20; the book says a very alien being)',
  34: 'Actually an organisation such as a movement or business', 35: 'Member of an organisation opposed to the Traveller', 36: 'A questionable figure: criminal, pirate, disgraced noble',
  41: 'A bad falling out: Enmity rerolled, higher kept', 42: 'A reconciliation: Affinity rerolled, higher kept',
  43: 'Fell on hard times: Power −1', 44: 'Ruined by the Traveller: Power 0, Enmity +1', 45: 'Gained influence with the Traveller\'s help: Influence +1, Affinity +1',
  46: 'Gained power at a third party\'s expense: Power +1, and a new Enemy', 51: 'Missing under suspicious circumstances',
  52: 'Out of contact on something interesting', 53: 'In desperate trouble and could use help', 54: 'A run of good fortune lately',
  55: 'In prison or trapped somewhere', 56: 'Found or reported dead (maybe not the whole story)',
  61: 'Married, or another life-changing event bringing new responsibilities', 62: 'Disowned, divorced or another negative life change',
  63: 'Their relationships begin to affect the Traveller: a new Contact or Rival', 64: 'Relationship redefined: kind flips and Affinity and Enmity swap',
  65: 'Roll two more special characteristics', 66: 'Roll three more special characteristics',
};
const clampA = v => Math.max(0, Math.min(6, v)), clampE = v => Math.max(-6, Math.min(0, v));
function rollAE(c) {
  const [a, e] = RELATIONSHIP_DICE[c.kind];
  c.affinity = a ? affEnm(rx(a)) : 0; c.enmity = e ? -affEnm(rx(e)) : 0;
}
// Generate details for a contact; returns { contact, spawned: [new contacts], log: [] }
export function generateContact(kind = 'contact', name = '') {
  const c = { id: Math.random().toString(36).slice(2, 9), name, kind, affinity: 0, enmity: 0, power: 0, influence: 0, specials: [], notes: '' };
  rollAE(c);
  c.power = powInf(rx('2D')); c.influence = powInf(rx('2D'));
  const spawned = [], log = [];
  if (rx('2D') >= 8) applySpecials(c, 1, spawned, log);
  return { contact: c, spawned, log };
}
function applySpecials(c, n, spawned, log, depth = 0) {
  for (let i = 0; i < n; i++) {
    const v = rx('1D') * 10 + rx('1D');
    c.specials.push(v); log.push(`${v}: ${CONTACT_SPECIALS[v]}`);
    const lockA = c.affinity >= 6, lockE = c.enmity <= -6;
    const A = d => { if (!lockA) c.affinity = clampA(c.affinity + d); };
    const E = d => { if (!lockE) c.enmity = clampE(c.enmity - d); }; // d > 0 means more enmity
    const P = d => { c.power = clampA(c.power + d); }, I = d => { c.influence = clampA(c.influence + d); };
    switch (v) {
      case 11: A(1); break;
      case 12: E(1); if (c.affinity >= 1) A(-1); break;
      case 13: A(1); E(-1); break;
      case 14: E(1); break;
      case 15: { const k = { enemy: 'rival', ally: 'contact' }[c.kind]; if (k) c.kind = k; if (!lockA && !lockE) rollAE(c); break; }
      case 16: { const k = { rival: 'enemy', contact: 'ally' }[c.kind]; if (k) c.kind = k; if (!lockA && !lockE) rollAE(c); break; }
      case 21: P(1); break; case 22: P(-1); break; case 23: I(1); break; case 24: I(-1); break;
      case 25: P(1); I(1); break; case 26: P(-1); I(-1); break;
      case 41: if (!lockE) { const r = -affEnm(rx('2D')); if (r < c.enmity) c.enmity = r; } break;
      case 42: if (!lockA) { const r = affEnm(rx('2D')); if (r > c.affinity) c.affinity = r; } break;
      case 43: P(-1); break;
      case 44: c.power = 0; E(1); break;
      case 45: I(1); A(1); break;
      case 46: P(1); if (depth < 2) { const g = generateContact('enemy', `Enemy (from ${c.name || 'this contact'})`); g.contact.from = c.name || c.id; spawned.push(g.contact, ...g.spawned); } break;
      case 63: if (depth < 2) { const k = c.affinity > Math.abs(c.enmity) ? 'contact' : 'rival'; const g = generateContact(k, `${k === 'contact' ? 'Contact' : 'Rival'} (from ${c.name || 'this contact'})`); g.contact.from = c.name || c.id; spawned.push(g.contact, ...g.spawned); } break;
      case 64: { const k = { ally: 'enemy', enemy: 'ally', rival: 'contact' }[c.kind]; if (k) c.kind = k; if (!lockA && !lockE) { const a = c.affinity; c.affinity = clampA(-c.enmity); c.enmity = clampE(-a); } break; }
      case 65: if (depth < 3) applySpecials(c, 2, spawned, log, depth + 1); break;
      case 66: if (depth < 3) applySpecials(c, 3, spawned, log, depth + 1); break;
      default: break; // text only
    }
  }
}

// HR-15: meeting an associate again after 6+ months (26 weeks) of game time: 2D, on 8+ one special characteristic.
// hoursSince null = no date recorded (an associate from before play): the roll is made.
export const MET_AGAIN_HOURS = 26 * 7 * 24;
export function metAgain(c, hoursSince) {
  const res = { due: hoursSince == null || hoursSince >= MET_AGAIN_HOURS, roll: null, changed: false, spawned: [], log: [] };
  if (!Array.isArray(c.specials)) c.specials = [];
  if (res.due) { res.roll = rx('2D'); if (res.roll >= 8) { res.changed = true; applySpecials(c, 1, res.spawned, res.log); } }
  return res;
}
// Nudge Affinity or Enmity by hand (HR-15 point 2). d > 0 means more of it: Enmity +1 makes the stored value 1 lower.
export function nudgeRelation(c, key, d) {
  if (key === 'affinity') c.affinity = clampA((+c.affinity || 0) + d);
  else c.enmity = clampE((+c.enmity || 0) - d);
}

// ---------- 8. Experience (p.38-39) ----------
export const xpSkillCost = level => (level <= 1 ? 1 : 2 ** (level - 1));
export function xpCharCost(stat, newValue) {
  if (stat === 'SOC') return null;
  return ['INT', 'EDU'].includes(stat) ? 2 * newValue : newValue;
}
// HR-14: study is counted in study weeks, not calendar months (26 weeks part-time, 17 full-time or taught).
// The key 'casual' is kept for saved entries; it is part-time study.
export const XP_STUDY = { casual: { weeks: 26, label: 'Part-time study' }, fulltime: { weeks: 17, label: 'Full-time study' }, taught: { weeks: 17, label: 'Being taught' } };
export const studyDue = x => !!(x?.study && XP_STUDY[x.study] && (+x.weeks || 0) >= XP_STUDY[x.study].weeks);
// Count n study weeks on an entry that is being studied; returns true when a point (or the taught check) is due.
export function addStudyWeeks(x, n = 1) { if (!x?.study || !XP_STUDY[x.study]) return false; x.weeks = Math.max(0, (+x.weeks || 0) + n); delete x.nextAt; return studyDue(x); }
// After the point is given or the taught check rolled, the period's weeks are used up (any extra carry over).
export function spendStudyPeriod(x) { x.weeks = Math.max(0, (+x.weeks || 0) - (XP_STUDY[x.study]?.weeks || 0)); }
// Study weeks a jump counts for: every week in jump (HR-14 point 2); a jump of about 7 days is one.
export const jumpStudyWeeks = hours => Math.max(1, Math.round((+hours || 0) / 168));

// ---------- 9. Ammunition (p.46-47) ----------
export const RELOAD_TYPES = {
  manual: { name: 'Manual repeater', cap: 6, mode: 'normal' }, semi: { name: 'Semi-automatic', cap: 12, mode: 'normal' },
  light: { name: 'Light automatic', cap: 30, mode: 'burst' }, support: { name: 'Support', cap: 50, mode: 'auto' },
  rapid: { name: 'Rapid fire', cap: 250, mode: 'rapid' }, vrf: { name: 'Very rapid fire', cap: 1000, mode: 'vrapid' },
  single: { name: 'Single shot', cap: 1, mode: 'normal' }, double: { name: 'Double-barrelled', cap: 2, mode: 'normal' },
};
export const MODES = ['aimed', 'normal', 'burst', 'auto', 'rapid', 'vrapid'];
export const MODE_NAMES = { aimed: 'Aimed', normal: 'Normal', burst: 'Burst', auto: 'Autofire', rapid: 'Rapid fire', vrapid: 'Very rapid fire' };
export function capacityShift(cap, std) {
  // the nearest factor whose ±20% window holds the capacity; a standard magazine (×1) wins ties
  const opts = [[1, 0], [2, -2], [1.5, -1], [2 / 3, 1], [1 / 3, 2]].filter(([f]) => Math.abs(cap - f * std) <= 0.2 * f * std);
  if (!opts.length) return 0;
  return opts.sort((a, b) => Math.abs(cap / std - a[0]) - Math.abs(cap / std - b[0]))[0][1];
}
export function reloadThreshold(wtype, cap, mode, normalMode) {
  const t = RELOAD_TYPES[wtype] || RELOAD_TYPES.semi;
  const base = Math.max(1, 2 + capacityShift(+cap || t.cap, t.cap));
  const shift = MODES.indexOf(mode || normalMode || t.mode) - MODES.indexOf(normalMode || t.mode);
  return Math.max(1, base + shift);
}

// ---------- misc helpers ----------
export const sgnStr = n => (n >= 0 ? '+' + n : '−' + Math.abs(n));
export { nd, sum, d6, d3 };
