// Trade and starport rule options (meta/trade): spec 11 (Far Trader and Suns of Gold) and the Starports rules.
import * as store from './store.js';

// type: bool (default), or a list of [value, label] choices, or 'number' with min/max
export const ECON_OPTIONS = [
  { key: 'economy', def: true, label: 'World economy in the system panel: WTN, GWP, per-capita income, tariffs, traffic class (Far Trader p.11-14)' },
  { key: 'routes', def: false, label: 'Trade routes: BTN between worlds, Main, Feeder and Minor routes, map layer (Far Trader p.14-19)' },
  { key: 'routeJump', def: 2, type: 'number', min: 1, max: 6, label: 'Route jump length (parsecs)' },
  { key: 'routeJump3', def: true, label: 'Jump-3 hops where a Feeder or Main route saves a jump by them (Far Trader p.18)' },
  { key: 'routeRange', def: 6, type: 'number', min: 1, max: 12, label: 'Route search radius (parsecs)' },
  { key: 'traffic', def: 'core', type: [['core', 'Core (Core p.239-241)'], ['ftBasic', 'Far Trader basic (FT p.19)'], ['ftAdvanced', 'Far Trader advanced: weekly rates, contracts, forecasts (FT p.19-36)']], label: 'Freight and passengers' },
  { key: 'friction', def: false, label: 'Friction: taxes and payoffs as a DM on price rolls (Suns of Gold p.13-14)' },
  { key: 'frictionBaseline', def: 2, type: 'number', min: 0, max: 3, label: 'Friction that plays like Core' },
  { key: 'frictionScale', def: 1, type: [[1, '×1 (one Core price step a point)'], [2, '×2 harsh (Suns of Gold strength)']], label: 'Friction strength' },
  { key: 'trouble', def: false, label: 'Trouble check on every deal (Suns of Gold p.14, p.19-23)' },
  { key: 'sogMarket', def: false, label: 'Suns of Gold market: two best deals a month, special orders, supply cap, prices held a month (SoG p.13-14)' },
  { key: 'ftSpec', def: false, label: 'Far Trader speculative lots (FT p.36-40)' },
  { key: 'portOps', def: false, label: 'Port operations: loading time, handling fees, terms of shipping, crew shares, advertising (FT p.53-75)' },
  { key: 'business', def: false, label: 'Business: headquarters, factors, holdings, warehouses (Suns of Gold p.24-30)' },
  { key: 'businessCost', def: 10, type: 'number', min: 1, max: 100, label: 'Holding cost multiplier' },
  { key: 'currency', def: 'imperial', type: [['imperial', 'Imperial credits everywhere'], ['local', 'Local currencies']], label: 'Currency (Far Trader p.46-48)' },
  { key: 'perWorld', def: false, label: 'Local currency per world, not per allegiance' },
  { key: 'localPrices', def: false, label: 'Local cost of living by TL (FT p.48)' },
  { key: 'finance', def: false, label: 'Loans, loan sharks and business organisation (Far Trader p.41-46)' },
  { key: 'stocks', def: false, label: 'Corporations and the stock market (FT p.46-52; needs loans)' },
  { key: 'tradeTags', def: false, label: 'Trade tags, schemes and rivals (Suns of Gold p.32-56, p.76)' },
];
export const PORT_OPTIONS = [
  { key: 'portSize', def: true, label: 'Port size, trade volume and port traffic (Starports p.58-63)' },
  { key: 'certification', def: false, label: 'Ship certification: certificate, Recertify, spot inspections (Starports p.29)' },
  { key: 'detention', def: false, label: 'Arrest and detention tool (Starports p.47; needs Companion law)' },
  { key: 'imperialRelation', def: true, label: 'Relations with the Imperium in the system panel (Starports p.40-42)' },
];
export const TRADE_OPTIONS = [...ECON_OPTIONS, ...PORT_OPTIONS];
const DEFS = () => Object.fromEntries(TRADE_OPTIONS.map(x => [x.key, x.def]));
export const tradeOpts = () => ({ ...DEFS(), ...(store.get('meta', 'trade') || {}) });
export function setTradeOpt(k, v) {
  const d = TRADE_OPTIONS.find(x => x.key === k); if (!d) return;
  const val = !d.type ? !!v : d.type === 'number' ? (v === '' || !Number.isFinite(+v) ? d.def : Math.max(d.min, Math.min(d.max, +v))) : d.type.find(c => String(c[0]) === String(v))?.[0] ?? d.def;
  store.put('meta', { ...(store.get('meta', 'trade') || {}), id: 'trade', [k]: val }, 0);
}
export function setTradeOpts(obj) { store.put('meta', { ...(store.get('meta', 'trade') || {}), id: 'trade', ...obj }, 0); }
// Presets (spec 11 §12.1); they leave the starport options alone
const OFF = { routes: false, traffic: 'core', friction: false, trouble: false, sogMarket: false, ftSpec: false, portOps: false, business: false, currency: 'imperial', localPrices: false, finance: false, stocks: false, tradeTags: false };
export const ECON_PRESETS = {
  core: { name: 'Core', set: { ...OFF, economy: true } },
  living: { name: 'Living economy', set: { ...OFF, economy: true, routes: true, traffic: 'ftAdvanced' } },
  merchant: { name: 'Merchant campaign', set: { ...OFF, economy: true, routes: true, traffic: 'ftAdvanced', friction: true, trouble: true, sogMarket: true, tradeTags: true, portOps: true } },
  princes: { name: 'Merchant princes', set: { economy: true, routes: true, traffic: 'ftAdvanced', friction: true, trouble: true, sogMarket: true, ftSpec: true, portOps: true, business: true, finance: true, stocks: true, tradeTags: true, localPrices: false } },
};
export function presetOf(o = tradeOpts()) {
  for (const [k, p] of Object.entries(ECON_PRESETS)) if (Object.entries(p.set).every(([a, b]) => o[a] === b)) return k;
  return 'custom';
}
