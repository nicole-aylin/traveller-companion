// The food availability score (house rule HR-10; app/docs/23-food-and-foraging.md): a score from the
// UWP, starport and zone sets each world's food band, which scales the provisions half of life support
// prices, limits supply, sets variety, and adds a DM to Common Consumables. Pure rules, no ship imports.
import { parseUWP } from './rules.js';

// HR-10 point 1, by code 0-12 (C+ uses the last entry; Size R and S count as 0). * marks gap-fills (point 2)
const SIZE = [-8, -6, -2, 0, 1, 2, 4, 4, 4, 4, 4, 4, 4];
const ATM = [-6, -5, -4, -3, 0, 1, 2, 4, 4, 4, -6, -6, -6];
const HYD = [-8, -4, -2, -1, 0, 2, 4, 6, 6, -4, -4, -4, -4];
const POP = [-5, -5, -3, -1, 0, 2, 4, 6, 2, -4, -6, -6, -6];      // A+ −6*
const GOV = [-4, -4, 4, 0, 2, 1, -4, 0, -4, -8, -2, -6, -2];       // C −2; D, E, F −6; G+ 0* (below)
const TL = [-8, -8, -6, -2, -1, 0, 0, 1, 3, 5, 7, 9, 11];         // capped at +11 (TL C)*
const PORT = { A: 5, B: 3, C: 1, D: 0, E: -1, X: -4 };
const ZONE = { A: -1, R: -4 };
const at = (t, v) => t[Math.max(0, Math.min(t.length - 1, v))];
const govDM = g => (g <= 12 ? at(GOV, g) : g <= 15 ? -6 : 0);

// Bands (point 3): price factor, variety, supply, and the trade DMs (point 7)
export const BANDS = [
  { key: 'starvation', name: 'Starvation', min: -Infinity, factor: 8, variety: 'Minimal', supply: 'Short', buy: -3, sell: 3 },
  { key: 'scarce', name: 'Scarce', min: -15, factor: 4, variety: 'Minimal', supply: 'Limited', buy: -2, sell: 2 },
  { key: 'below', name: 'Below Average', min: -9, factor: 2, variety: 'Poor', supply: 'Normal', buy: -1, sell: 1 },
  { key: 'average', name: 'Average', min: 0, factor: 1, variety: 'Average', supply: 'Normal', buy: 0, sell: 0 },
  { key: 'above', name: 'Above Average', min: 10, factor: 0.75, variety: 'Good', supply: 'Normal', buy: 1, sell: -1 },
  { key: 'plentiful', name: 'Plentiful', min: 16, factor: 0.5, variety: 'Very Good', supply: 'Normal', buy: 2, sell: -2 },
  { key: 'abundant', name: 'Abundant', min: 21, factor: 0.5, variety: 'Excellent', supply: 'Normal', buy: 2, sell: -2 },
];
export const VARIETY = ['Minimal', 'Poor', 'Average', 'Good', 'Very Good', 'Excellent'];
// Steward DM for high passengers' contentment from the variety of the provisions aboard (point 5)
export const VARIETY_DM = { Minimal: -2, Poor: -1, Average: 0, Good: 0, 'Very Good': 1, Excellent: 1 };

export const bandOf = score => [...BANDS].reverse().find(b => score >= b.min) || BANDS[0];

// The score with its terms, or null without a UWP. A secondary spaceport (F, G, H, Y) uses `mainPort`.
export function score(sys, { mainPort = null } = {}) {
  const raw = String(sys?.uwp || '').trim().toUpperCase(); const u = parseUWP(raw); if (!u) return null;
  const sizeCode = raw[1]; const size = sizeCode === 'R' || sizeCode === 'S' ? 0 : u.size;
  const port = PORT[u.port] != null ? u.port : mainPort && PORT[mainPort] != null ? mainPort : null;
  const terms = [
    ['Size', at(SIZE, size)], ['Atmosphere', at(ATM, u.atm)], ['Hydrographics', at(HYD, u.hyd)], ['Population', at(POP, u.pop)],
    ['Government', govDM(u.gov)], ['Tech Level', at(TL, u.tl)], ['Starport', port ? PORT[port] : 0],
  ];
  if (ZONE[sys.zone]) terms.push([sys.zone === 'R' ? 'Red zone' : 'Amber zone', ZONE[sys.zone]]);
  const total = terms.reduce((t, [, v]) => t + v, 0);
  const b = bandOf(total);
  // Law 9+ drops variety one step (point 3)
  const vi = Math.max(0, VARIETY.indexOf(b.variety) - (u.law >= 9 ? 1 : 0));
  return { score: total, terms, band: b, variety: VARIETY[vi], lawDrop: u.law >= 9, pop: u.pop, law: u.law, gov: u.gov, port: u.port };
}

// LSU prices by band and port (point 4's table). E and X are provisions per person-week.
const LSU_PRICE = {
  starvation: { A: 1125, B: 1125, C: 1350, D: 1800, E: null, X: null },
  scarce: { A: 625, B: 625, C: 750, D: 1000, E: 500, X: 500 },
  below: { A: 375, B: 375, C: 450, D: 600, E: 250, X: 250 },
  average: { A: 250, B: 250, C: 300, D: 400, E: 125, X: 125 },
  above: { A: 220, B: 220, C: 260, D: 350, E: 95, X: 95 },
  plentiful: { A: 190, B: 190, C: 225, D: 300, E: 65, X: 65 },
};
LSU_PRICE.abundant = LSU_PRICE.plentiful;
export const price = (band, port) => LSU_PRICE[band.key]?.[port] ?? null;
// Plant stores alone: half the HR-8 port price, at Class D or better, whatever the band (point 4)
export const PLANT_ONLY = { A: 125, B: 125, C: 150, D: 200 };

// Supply this visit (point 4): the dice for a limit, or null for any amount; 'none' when nothing is sold
export function supply(band, port, kind) {
  if (band.supply === 'Short') {
    if (kind === 'provisions') return 'none';
    return port === 'D' ? '1D' : '2D';
  }
  if (band.supply === 'Limited') return port === 'D' || kind === 'provisions' ? '1D' : null;
  return port === 'D' ? '2D' : null;   // HR-8's own Class D limit
}

// Common Consumables (D66 15) purchase and sale DMs (point 7)
export const tradeDM = (sys, good) => {
  if (!sys || +good?.d !== 15) return { buy: 0, sell: 0 };
  const s = score(sys); return s ? { buy: s.band.buy, sell: s.band.sell } : { buy: 0, sell: 0 };
};
