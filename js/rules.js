// Core Rulebook (Mongoose Traveller 2e, 2022 update) data used by the app.
// Page references are printed page numbers.

export const CHARS = ['STR', 'DEX', 'END', 'INT', 'EDU', 'SOC'];
export const CHAR_NAMES = { STR: 'Strength', DEX: 'Dexterity', END: 'Endurance', INT: 'Intellect', EDU: 'Education', SOC: 'Social Standing', PSI: 'Psionics' };

// Core p.9; above 15 the Companion table (p.3) when that option is on
let extendedDM = true;
export const setExtendedDM = on => { extendedDM = !!on; };
export function charDM(score) {
  score = +score || 0;
  if (extendedDM && score >= 15) return 3 + Math.floor((score - 15) / 3);
  if (score <= 0) return -3;
  if (score <= 2) return -2;
  if (score <= 5) return -1;
  if (score <= 8) return 0;
  if (score <= 11) return 1;
  if (score <= 14) return 2;
  return 3;
}

// Core p.60
export const DIFFICULTIES = [
  ['Simple', 2], ['Easy', 4], ['Routine', 6], ['Average', 8],
  ['Difficult', 10], ['Very Difficult', 12], ['Formidable', 14], ['Impossible', 16]
];

// Core p.64-73. char = the usual characteristic (players may choose another).
export const SKILLS = [
  { name: 'Admin', char: 'EDU' },
  { name: 'Advocate', char: 'EDU' },
  { name: 'Animals', char: 'INT', specs: ['Handling', 'Veterinary', 'Training'] },
  { name: 'Art', char: 'INT', specs: ['Performer', 'Holography', 'Instrument', 'Visual Media', 'Write'] },
  { name: 'Astrogation', char: 'EDU' },
  { name: 'Athletics', char: 'DEX', specs: ['Dexterity', 'Endurance', 'Strength'] },
  { name: 'Broker', char: 'INT' },
  { name: 'Carouse', char: 'SOC' },
  { name: 'Deception', char: 'INT' },
  { name: 'Diplomat', char: 'SOC' },
  { name: 'Drive', char: 'DEX', specs: ['Hovercraft', 'Mole', 'Track', 'Walker', 'Wheel'] },
  { name: 'Electronics', char: 'EDU', specs: ['Comms', 'Computers', 'Remote Ops', 'Sensors'] },
  { name: 'Engineer', char: 'EDU', specs: ['M-drive', 'J-drive', 'Life Support', 'Power'] },
  { name: 'Explosives', char: 'EDU' },
  { name: 'Flyer', char: 'DEX', specs: ['Airship', 'Grav', 'Ornithopter', 'Rotor', 'Wing'] },
  { name: 'Gambler', char: 'INT' },
  { name: 'Gunner', char: 'DEX', specs: ['Turret', 'Ortillery', 'Screen', 'Capital'] },
  { name: 'Gun Combat', char: 'DEX', specs: ['Archaic', 'Energy', 'Slug'] },
  { name: 'Heavy Weapons', char: 'DEX', specs: ['Artillery', 'Man Portable', 'Vehicle'] },
  { name: 'Investigate', char: 'INT' },
  { name: 'Jack-of-All-Trades', char: null },
  { name: 'Language', char: 'EDU', specs: ['Galanglic', 'Vilani', 'Zdetl', 'Oynprith', 'Trokh', 'Gvegh', 'Other'] },
  { name: 'Leadership', char: 'SOC' },
  { name: 'Mechanic', char: 'EDU' },
  { name: 'Medic', char: 'EDU' },
  { name: 'Melee', char: 'STR', specs: ['Unarmed', 'Blade', 'Bludgeon', 'Natural'] },
  { name: 'Navigation', char: 'INT' },
  { name: 'Persuade', char: 'INT' },
  { name: 'Pilot', char: 'DEX', specs: ['Small Craft', 'Spacecraft', 'Capital Ships'] },
  { name: 'Profession', char: 'INT', specs: ['Belter', 'Biologicals', 'Civil Engineering', 'Construction', 'Hydroponics', 'Polymers', 'Other'] },
  { name: 'Recon', char: 'INT' },
  { name: 'Science', char: 'EDU', specs: ['Archaeology', 'Astronomy', 'Biology', 'Chemistry', 'Cosmology', 'Cybernetics', 'Economics', 'Genetics', 'History', 'Linguistics', 'Philosophy', 'Physics', 'Planetology', 'Psionicology', 'Psychology', 'Robotics', 'Sophontology', 'Xenology'] },
  { name: 'Seafarer', char: 'DEX', specs: ['Ocean Ships', 'Personal', 'Sail', 'Submarine'] },
  { name: 'Stealth', char: 'DEX' },
  { name: 'Steward', char: 'SOC' },
  { name: 'Streetwise', char: 'INT' },
  { name: 'Survival', char: 'EDU' },
  { name: 'Tactics', char: 'INT', specs: ['Military', 'Naval'] },
  { name: 'Vacc Suit', char: 'DEX' },
];
export const skillDef = name => SKILLS.find(s => s.name === name);

// eHex digits used in UWPs
const EH = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const ehex = n => (n == null || isNaN(n) ? '?' : EH[Math.max(0, Math.min(EH.length - 1, Math.round(n)))]);
export const unhex = c => { const i = EH.indexOf(String(c || '').toUpperCase()); return i < 0 ? null : i; };

// Parse a UWP like "A788899-C" into fields
export function parseUWP(uwp) {
  const s = String(uwp || '').trim().toUpperCase();
  const m = s.match(/^([A-EXFGHY?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])([0-9A-Z?])-?([0-9A-Z?])$/);
  if (!m) return null;
  return { port: m[1], size: unhex(m[2]), atm: unhex(m[3]), hyd: unhex(m[4]), pop: unhex(m[5]), gov: unhex(m[6]), law: unhex(m[7]), tl: unhex(m[8]) };
}
export const makeUWP = w => `${w.port || '?'}${ehex(w.size)}${ehex(w.atm)}${ehex(w.hyd)}${ehex(w.pop)}${ehex(w.gov)}${ehex(w.law)}-${ehex(w.tl)}`;

// Core p.249-252 descriptions
export const SIZE_DESC = ['Asteroid / planetoid belt', '1,600 km', '3,200 km', '4,800 km', '6,400 km', '8,000 km', '9,600 km', '11,200 km', '12,800 km', '14,400 km', '16,000 km'];
export const ATM_DESC = ['None', 'Trace', 'Very thin, tainted', 'Very thin', 'Thin, tainted', 'Thin', 'Standard', 'Standard, tainted', 'Dense', 'Dense, tainted', 'Exotic', 'Corrosive', 'Insidious', 'Very dense', 'Low', 'Unusual'];
export const ATM_GEAR = ['Vacc suit', 'Vacc suit', 'Respirator, filter', 'Respirator', 'Filter', '', '', 'Filter', '', 'Filter', 'Air supply', 'Vacc suit', 'Vacc suit', 'Varies by altitude', 'Varies by altitude', 'Varies'];
export const HYD_DESC = ['Desert world (0-5%)', 'Dry world (6-15%)', 'A few small seas (16-25%)', 'Small seas and oceans (26-35%)', 'Wet world (36-45%)', 'A large ocean (46-55%)', 'Large oceans (56-65%)', 'Earth-like (66-75%)', 'Only a few islands (76-85%)', 'Almost entirely water (86-95%)', 'Waterworld (96-100%)'];
export const POP_DESC = ['None', 'Few (1+)', 'Hundreds', 'Thousands', 'Tens of thousands', 'Hundreds of thousands', 'Millions', 'Tens of millions', 'Hundreds of millions', 'Billions', 'Tens of billions', 'Hundreds of billions', 'Trillions'];
export const GOV_DESC = ['None', 'Company/Corporation', 'Participating Democracy', 'Self-Perpetuating Oligarchy', 'Representative Democracy', 'Feudal Technocracy', 'Captive Government', 'Balkanisation', 'Civil Service Bureaucracy', 'Impersonal Bureaucracy', 'Charismatic Dictator', 'Non-Charismatic Leader', 'Charismatic Oligarchy', 'Religious Dictatorship', 'Religious Autocracy', 'Totalitarian Oligarchy'];
export const GOV_CONTRABAND = ['None', 'Weapons, drugs, Travellers', 'Drugs', 'Technology, weapons, Travellers', 'Drugs, weapons, psionics', 'Technology, weapons, computers', 'Weapons, technology, Travellers', 'Varies', 'Drugs, weapons', 'Technology, weapons, drugs, Travellers, psionics', 'None', 'Weapons, technology, computers', 'Weapons', 'Varies', 'Varies', 'Varies'];
export const PORT_DESC = {
  A: 'Excellent: refined fuel, shipyard (all), repair. Berthing 1D×Cr1000',
  B: 'Good: refined fuel, shipyard (spacecraft), repair. Berthing 1D×Cr500',
  C: 'Routine: unrefined fuel, shipyard (small craft), repair. Berthing 1D×Cr100',
  D: 'Poor: unrefined fuel, limited repair. Berthing 1D×Cr10',
  E: 'Frontier: no fuel or facilities',
  X: 'No starport'
};

// Core p.260 trade codes
export function tradeCodes(w) {
  const { size: S, atm: A, hyd: H, pop: P, gov: G, law: L, tl: T } = w;
  const inr = (v, lo, hi) => v != null && v >= lo && v <= hi;
  const isIn = (v, arr) => v != null && arr.includes(v);
  const c = [];
  if (inr(A, 4, 9) && inr(H, 4, 8) && inr(P, 5, 7)) c.push('Ag');
  if (S === 0 && A === 0 && H === 0) c.push('As');
  if (P === 0 && G === 0 && L === 0) c.push('Ba');
  if (inr(A, 2, 9) && H === 0) c.push('De');
  if (A >= 10 && H >= 1) c.push('Fl');
  if (inr(S, 6, 8) && isIn(A, [5, 6, 8]) && inr(H, 5, 7)) c.push('Ga');
  if (P >= 9) c.push('Hi');
  if (T >= 12) c.push('Ht');
  if (inr(A, 0, 1) && H >= 1) c.push('Ic');
  if (isIn(A, [0, 1, 2, 4, 7, 9, 10, 11, 12]) && P >= 9) c.push('In');
  if (inr(P, 1, 3)) c.push('Lo');
  if (P >= 1 && T != null && T <= 5) c.push('Lt');
  if (inr(A, 0, 3) && inr(H, 0, 3) && P >= 6) c.push('Na');
  if (inr(P, 4, 6)) c.push('Ni');
  if (inr(A, 2, 5) && inr(H, 0, 3)) c.push('Po');
  if (isIn(A, [6, 8]) && inr(P, 6, 8) && inr(G, 4, 9)) c.push('Ri');
  if (A === 0) c.push('Va');
  if ((inr(A, 3, 9) || A >= 13) && H >= 10) c.push('Wa');
  return c;
}
export const TRADE_CODE_NAMES = { Ag: 'Agricultural', As: 'Asteroid', Ba: 'Barren', De: 'Desert', Fl: 'Fluid Oceans', Ga: 'Garden', Hi: 'High Population', Ht: 'High Tech', Ic: 'Ice-Capped', In: 'Industrial', Lo: 'Low Population', Lt: 'Low Tech', Na: 'Non-Agricultural', Ni: 'Non-Industrial', Po: 'Poor', Ri: 'Rich', Va: 'Vacuum', Wa: 'Waterworld', Amber: 'Amber Zone', Red: 'Red Zone' };

// Core p.259 Tech Level DMs
export function tlDMs(w) {
  const dm = [];
  const port = { A: 6, B: 4, C: 2, X: -4 }[w.port];
  if (port) dm.push(['Starport ' + w.port, port]);
  const size = [2, 2, 1, 1, 1][w.size];
  if (size) dm.push(['Size ' + ehex(w.size), size]);
  if (w.atm <= 3 || w.atm >= 10) dm.push(['Atmosphere ' + ehex(w.atm), 1]);
  const hyd = { 0: 1, 9: 1, 10: 2 }[w.hyd];
  if (hyd) dm.push(['Hydrographics ' + ehex(w.hyd), hyd]);
  let pop = 0;
  if (w.pop >= 1 && w.pop <= 5) pop = 1; else if (w.pop === 8) pop = 1; else if (w.pop === 9) pop = 2; else if (w.pop >= 10) pop = 4;
  if (pop) dm.push(['Population ' + ehex(w.pop), pop]);
  const gov = { 0: 1, 5: 1, 7: 2, 13: -2, 14: -2 }[w.gov];
  if (gov) dm.push(['Government ' + ehex(w.gov), gov]);
  return dm;
}
// Core p.259 environmental minimum TL
export function minTL(atm) {
  if (atm <= 1) return 8;
  if (atm <= 3) return 5;
  if ([4, 7, 9].includes(atm)) return 3;
  return { 10: 8, 11: 9, 12: 10, 13: 5, 14: 5, 15: 8 }[atm] || 0;
}

// Core p.257 base presence targets by starport
export const BASE_TARGETS = {
  A: { Highport: 6, Military: 8, Naval: 8, Scout: 10 },
  B: { Highport: 8, Military: 8, Naval: 8, Scout: 9 },
  C: { Highport: 10, Military: 10, Scout: 9 },
  D: { Highport: 12, Scout: 8, Corsair: 12 },
  E: { Corsair: 10 },
  X: { Corsair: 10 }
};

// ---------- Trade (Core p.238-245) ----------
// avail: trade codes where the good is available ('All' = common goods).
// buy / sell: purchase and sale DMs by trade code (largest applicable is used).
export const GOODS = [
  { d: 11, name: 'Common Electronics', avail: 'All', tons: '2Dx10', price: 20000, buy: { In: 2, Ht: 3, Ri: 1 }, sell: { Ni: 2, Lt: 1, Po: 1 } },
  { d: 12, name: 'Common Industrial Goods', avail: 'All', tons: '2Dx10', price: 10000, buy: { Na: 2, In: 5 }, sell: { Ni: 3, Ag: 2 } },
  { d: 13, name: 'Common Manufactured Goods', avail: 'All', tons: '2Dx10', price: 20000, buy: { Na: 2, In: 5 }, sell: { Ni: 3, Hi: 2 } },
  { d: 14, name: 'Common Raw Materials', avail: 'All', tons: '2Dx20', price: 5000, buy: { Ag: 3, Ga: 2 }, sell: { In: 2, Po: 2 } },
  { d: 15, name: 'Common Consumables', avail: 'All', tons: '2Dx20', price: 500, buy: { Ag: 3, Wa: 2, Ga: 1, As: -4 }, sell: { As: 1, Fl: 1, Ic: 1, Hi: 1 } },
  { d: 16, name: 'Common Ore', avail: 'All', tons: '2Dx20', price: 1000, buy: { As: 4 }, sell: { In: 3, Ni: 1 } },
  { d: 21, name: 'Advanced Electronics', avail: ['In', 'Ht'], tons: '1Dx5', price: 100000, buy: { In: 2, Ht: 3 }, sell: { Ni: 1, Ri: 2, As: 3 } },
  { d: 22, name: 'Advanced Machine Parts', avail: ['In', 'Ht'], tons: '1Dx5', price: 75000, buy: { In: 2, Ht: 1 }, sell: { As: 2, Ni: 1 } },
  { d: 23, name: 'Advanced Manufactured Goods', avail: ['In', 'Ht'], tons: '1Dx5', price: 100000, buy: { In: 1 }, sell: { Hi: 1, Ri: 2 } },
  { d: 24, name: 'Advanced Weapons', avail: ['In', 'Ht'], tons: '1Dx5', price: 150000, buy: { Ht: 2 }, sell: { Po: 1, Amber: 2, Red: 4 } },
  { d: 25, name: 'Advanced Vehicles', avail: ['In', 'Ht'], tons: '1Dx5', price: 180000, buy: { Ht: 2 }, sell: { As: 2, Ri: 2 } },
  { d: 26, name: 'Biochemicals', avail: ['Ag', 'Wa'], tons: '1Dx5', price: 50000, buy: { Ag: 1, Wa: 2 }, sell: { In: 2 } },
  { d: 31, name: 'Crystals & Gems', avail: ['As', 'De', 'Ic'], tons: '1Dx5', price: 20000, buy: { As: 2, De: 1, Ic: 1 }, sell: { In: 3, Ri: 2 } },
  { d: 32, name: 'Cybernetics', avail: ['Ht'], tons: '1D', price: 250000, buy: { Ht: 1 }, sell: { As: 1, Ic: 1, Ri: 2 } },
  { d: 33, name: 'Live Animals', avail: ['Ag', 'Ga'], tons: '1Dx10', price: 10000, buy: { Ag: 2 }, sell: { Lo: 3 } },
  { d: 34, name: 'Luxury Consumables', avail: ['Ag', 'Ga', 'Wa'], tons: '1Dx10', price: 20000, buy: { Ag: 2, Wa: 1 }, sell: { Ri: 2, Hi: 2 } },
  { d: 35, name: 'Luxury Goods', avail: ['Hi'], tons: '1D', price: 200000, buy: { Hi: 1 }, sell: { Ri: 4 } },
  { d: 36, name: 'Medical Supplies', avail: ['Ht', 'Hi'], tons: '1Dx5', price: 50000, buy: { Ht: 2 }, sell: { In: 2, Po: 1, Ri: 1 } },
  { d: 41, name: 'Petrochemicals', avail: ['De', 'Fl', 'Ic', 'Wa'], tons: '1Dx10', price: 10000, buy: { De: 2 }, sell: { In: 2, Ag: 1, Lt: 2 } },
  { d: 42, name: 'Pharmaceuticals', avail: ['As', 'De', 'Hi', 'Wa'], tons: '1D', price: 100000, buy: { As: 2, Hi: 1 }, sell: { Ri: 2, Lt: 1 } },
  { d: 43, name: 'Polymers', avail: ['In'], tons: '1Dx10', price: 7000, buy: { In: 1 }, sell: { Ri: 2, Ni: 1 } },
  { d: 44, name: 'Precious Metals', avail: ['As', 'De', 'Ic', 'Fl'], tons: '1D', price: 50000, buy: { As: 3, De: 1, Ic: 2 }, sell: { Ri: 3, In: 2, Ht: 1 } },
  { d: 45, name: 'Radioactives', avail: ['As', 'De', 'Lo'], tons: '1D', price: 1000000, buy: { As: 2, Lo: 2 }, sell: { In: 3, Ht: 1, Ni: -2, Ag: -3 } },
  { d: 46, name: 'Robots', avail: ['In'], tons: '1Dx5', price: 400000, buy: { In: 1 }, sell: { Ag: 2, Ht: 1 } },
  { d: 51, name: 'Spices', avail: ['Ga', 'De', 'Wa'], tons: '1Dx10', price: 6000, buy: { De: 2 }, sell: { Hi: 2, Ri: 3, Po: 3 } },
  { d: 52, name: 'Textiles', avail: ['Ag', 'Ni'], tons: '1Dx20', price: 3000, buy: { Ag: 7 }, sell: { Hi: 3, Na: 2 } },
  { d: 53, name: 'Uncommon Ore', avail: ['As', 'Ic'], tons: '1Dx20', price: 5000, buy: { As: 4 }, sell: { In: 3, Ni: 1 } },
  { d: 54, name: 'Uncommon Raw Materials', avail: ['Ag', 'De', 'Wa'], tons: '1Dx10', price: 20000, buy: { Ag: 2, Wa: 1 }, sell: { In: 2, Ht: 1 } },
  { d: 55, name: 'Wood', avail: ['Ag', 'Ga'], tons: '1Dx20', price: 1000, buy: { Ag: 6 }, sell: { Ri: 2, In: 1 } },
  { d: 56, name: 'Vehicles', avail: ['In', 'Ht'], tons: '1Dx10', price: 15000, buy: { In: 2, Ht: 1 }, sell: { Ni: 2, Hi: 1 } },
  { d: 61, name: 'Illegal Biochemicals', avail: ['Ag', 'Wa'], tons: '1Dx5', price: 50000, buy: { Wa: 2 }, sell: { In: 6 }, illegal: true },
  { d: 62, name: 'Illegal Cybernetics', avail: ['Ht'], tons: '1D', price: 250000, buy: { Ht: 1 }, sell: { As: 4, Ic: 4, Ri: 8, Amber: 6, Red: 6 }, illegal: true },
  { d: 63, name: 'Illegal Drugs', avail: ['As', 'De', 'Hi', 'Wa'], tons: '1D', price: 100000, buy: { As: 1, De: 1, Ga: 1, Wa: 1 }, sell: { Ri: 6, Hi: 6 }, illegal: true },
  { d: 64, name: 'Illegal Luxuries', avail: ['Ag', 'Ga', 'Wa'], tons: '1D', price: 50000, buy: { Ag: 2, Wa: 1 }, sell: { Ri: 6, Hi: 4 }, illegal: true },
  { d: 65, name: 'Illegal Weapons', avail: ['In', 'Ht'], tons: '1Dx5', price: 150000, buy: { Ht: 2 }, sell: { Po: 6, Amber: 8, Red: 10 }, illegal: true },
];

// Core p.243 Modified Price table: index 0 = result -3 or less ... index 28 = 25+
const PURCHASE_PCT = [300, 250, 200, 175, 150, 135, 125, 120, 115, 110, 105, 100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30, 25, 20, 15];
const SALE_PCT = [10, 20, 30, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 100, 105, 110, 115, 120, 125, 130, 140, 150, 160, 175, 200, 250, 300, 400];
const idx = r => Math.max(0, Math.min(28, r + 3));
export const purchasePct = r => PURCHASE_PCT[idx(r)];
export const salePct = r => SALE_PCT[idx(r)];

// Core p.239 Passage and Freight by parsecs (1-6)
export const PASSAGE = {
  high: [9000, 14000, 21000, 34000, 60000, 210000],
  middle: [6500, 10000, 14000, 23000, 40000, 130000],
  basic: [2000, 3000, 5000, 8000, 14000, 55000],
  low: [700, 1300, 2200, 3900, 7200, 27000],
  freight: [1000, 1600, 2600, 4400, 8500, 32000],
};
// World DMs for the freight and passenger traffic tables (Core p.239-241), both ends, −1 per parsec past the first
export function trafficDMs(a, b, pc, kind) {
  let dm = 0;
  for (const s of [a, b]) {
    const u = parseUWP(s?.uwp) || {};
    if (kind === 'freight') { dm += u.pop <= 1 ? -4 : u.pop >= 8 ? 4 : u.pop >= 6 ? 2 : 0; dm += u.tl <= 6 ? -1 : u.tl >= 9 ? 2 : 0; dm += s?.zone === 'A' ? -2 : s?.zone === 'R' ? -6 : 0; }
    else { dm += u.pop <= 1 ? -4 : u.pop >= 8 ? 3 : u.pop >= 6 ? 1 : 0; dm += s?.zone === 'A' ? 1 : s?.zone === 'R' ? -4 : 0; }
    dm += { A: 2, B: 1, E: -1, X: -3 }[u.port] || 0;
  }
  return dm - Math.max(0, pc - 1);
}

// Core p.239 / p.241 traffic tables: 2D result -> dice of passengers / lots
export function trafficDice(r) {
  if (r <= 1) return 0;
  if (r <= 3) return 1;
  if (r <= 6) return 2;
  if (r <= 10) return 3;
  if (r <= 13) return 4;
  if (r <= 15) return 5;
  if (r >= 20) return 10;
  return r - 10; // 16->6 ... 19->9
}
export function freightDice(r) {
  if (r <= 1) return 0;
  if (r <= 3) return 1;
  if (r <= 5) return 2;
  if (r <= 8) return 3;
  if (r <= 11) return 4;
  if (r <= 14) return 5;
  if (r <= 16) return 6;
  if (r >= 20) return 10;
  return r - 10; // 17->7, 18->8, 19->9
}

// Core p.167-168 ship weapons and ranges
export const SHIP_RANGES = [['Adjacent', 0], ['Close', 0], ['Short', 1], ['Medium', 0], ['Long', -2], ['Very Long', -4], ['Distant', -6]];
export const SHIP_WEAPONS = [
  { name: 'Beam Laser', range: 'Medium', damage: '1D', dm: 4, traits: '' },
  { name: 'Pulse Laser', range: 'Long', damage: '2D', dm: 2, traits: '' },
  { name: 'Missile Rack', range: 'Special', damage: '4D', dm: 0, traits: 'Smart' },
  { name: 'Sandcaster', range: 'Special', damage: '', dm: 0, traits: 'Defensive' },
  { name: 'Particle Barbette', range: 'Very Long', damage: '4D', dm: 0, traits: 'Radiation' },
];
export const CREW_ROLES = ['Captain', 'Pilot', 'Astrogator', 'Engineer', 'Gunner', 'Sensor Operator', 'Steward', 'Medic', 'Marine', 'Other'];
