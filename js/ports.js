// Starports (spec 12, from GURPS Traveller: Starports; a GURPS book used for structure and numbers only,
// every roll stays Mongoose): port size and trade volume (§1), port traffic (§2), ship certification (§3),
// arrest and detention (§4), and relations with the Imperium (§5). Options live in meta/trade.
import * as store from './store.js';
import { parseUWP, charDM } from './rules.js';
import { $, esc, sgn, cr, modal, toast, logRoll, quickCheck, resultHTML, skillLevel } from './ui.js';
import { now, advance, addCondition } from './campaign.js';
import { addHours, stampStr, stampCmp } from './travel.js';
import { wtn, GURPS_CLASS } from './econ.js';
import { CRIMES } from './companion.js';

// ---------- options (meta/trade, shared with the trade economy rules) ----------
export { TRADE_OPTIONS, PORT_OPTIONS, tradeOpts, setTradeOpt } from './tradeopts.js';
import { tradeOpts } from './tradeopts.js';
import { routeInfo } from './routes.js';
import { unrepaired } from './damage.js';
import { onXboat } from './xboat.js';

// ---------- hex helpers ----------
const cube = h => { const c = +String(h).slice(0, 2), r = +String(h).slice(2, 4); const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; };
export const hexDist = (a, b) => { const [x1, y1, z1] = cube(a), [x2, y2, z2] = cube(b); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); };
const withUWP = list => list.filter(x => /^\d{4}$/.test(x.id) && parseUWP(x.uwp));

// ---------- §5 relations ----------
export const RELATIONS = {
  imperial: { name: 'Imperial', text: 'Loyal member. Locals leave the port alone and help when asked; the port helps local authorities in return.' },
  friendly: { name: 'Friendly', text: 'Client state or independent ally. Cooperates for mutual benefit but argues about money, and asks to be paid for emergency help.' },
  neutral: { name: 'Neutral', text: 'Tolerates the port for its trade. No help and no interference past the extraterritorial line; help comes only when forced.' },
  opposed: { name: 'Opposed', text: 'Wants the Imperium gone but stops short of war. No cooperation; insults, vandalism and sabotage are possible.' },
  war: { name: 'At war', text: 'Open hostility. A marine garrison and economic sanctions; the port may face a siege of two weeks or more before help arrives.' },
};
// Suggested relation from the allegiance code (interpretation S12)
export const suggestRelation = alleg => { const a = (alleg || '').trim(); if (!a) return null; if (/^Im/.test(a)) return 'imperial'; if (/^CsIm/.test(a)) return 'friendly'; return 'neutral'; };
// Counts as Imperial for the allegiance modifier (§1.1, interpretation S1)
export function isImperial(s) {
  if (s.relation) return s.relation === 'imperial' || s.relation === 'friendly';
  const a = (s.allegiance || '').trim();
  return !a || /^Im/.test(a) || /^CsIm/.test(a);
}

// ---------- §1 port size ----------
export const PORT_ROUTE_MIN = { xboat: 6, main: 6, feeder: 5, minor: 4, j1main: 4 };
const ROUTE_NAME = { xboat: 'Xboat route', main: 'Main route', feeder: 'Feeder route', minor: 'Minor route', j1main: 'jump-1 main (interpretation S2)' };
// systems in a chain of 3+ linked by 1-parsec steps (GT p.48; interpretation S2)
export function jump1Chain(hex, systems) {
  const list = withUWP(systems); if (!list.some(x => x.id === hex)) return false;
  const seen = new Set([hex]); const q = [hex];
  while (q.length) { const h = q.pop(); for (const o of list) if (!seen.has(o.id) && hexDist(h, o.id) === 1) { seen.add(o.id); q.push(o.id); } }
  return seen.size >= 3;
}
export function nearestDist(hex, systems) {
  let best = Infinity; for (const o of withUWP(systems)) if (o.id !== hex) best = Math.min(best, hexDist(hex, o.id));
  return best;
}
export function routeKind(s, systems) {
  if (onXboat(s)) return 'xboat';   // derived from the route records unless set by hand (spec 14 §4)
  // Main, Feeder and Minor from the computed trade routes (spec 11 §2.4), when the routes option is on
  const cls = tradeOpts().routes ? routeInfo().classes.get(s.id) : null;
  if (cls === 'main') return 'main';
  if (jump1Chain(s.id, systems)) return 'j1main';
  return cls || null;
}
export function portSize(s, systems = store.all('systems')) {
  const u = parseUWP(s.uwp); if (!u) return null;
  const w = wtn(u);
  const d = nearestDist(s.id, systems);
  const distMod = d === 1 ? 1.5 : d === 2 ? 1 : 0;
  const imp = isImperial(s); const allegMod = imp ? 0 : -0.5;
  const raw = w.wtn + distMod + allegMod;
  const sysSize = Math.ceil(raw - 1e-9);
  const rk = routeKind(s, systems); const rmin = rk ? PORT_ROUTE_MIN[rk] : null;
  const size = Math.max(0, sysSize, rmin ?? -Infinity);
  const steps = [
    `UWTN ${fmt(w.uwtn)} (TL${u.tl} ${sgn(w.tl)}, Population ${u.pop} ÷ 2 = ${fmt(w.pop)}; Far Trader p.11)`,
    `port modifier ${sgn(w.port)} (Class ${u.port} = ${GURPS_CLASS[u.port] ?? '0'}; FT p.12) → WTN ${fmt(w.wtn)}`,
    `nearest system ${isFinite(d) ? d + ' pc' : 'none'} ${sgn(distMod)}`,
    `allegiance ${imp ? 'Imperial' : 'not Imperial −0.5'}${!s.relation && !(s.allegiance || '').trim() ? ' (none set: counts as Imperial, interpretation S1)' : ''}`,
    `= ${fmt(raw)}, rounded up → system size ${sysSize}`,
    rk ? `${ROUTE_NAME[rk]}: minimum ${rmin}` : 'no route minimum',
    `port size ${size} (Starports p.58-59)`,
  ];
  return { u, w, dist: d, distMod, allegMod, raw, sysSize, route: rk, routeMin: rmin, size, steps };
}
const fmt = x => String(+(+x).toFixed(2));

// ---------- §1.2 trade volume ----------
// Yearly bands by port size (Starports p.59); above 9 continue at ×10 (interpretation S3)
export function volumeBand(kind, n) {
  n = Math.max(0, Math.floor(n));
  if (kind === 'freight') return n === 0 ? [0, 10] : [10 ** n, 10 ** (n + 1)];
  if (kind === 'pax') return n === 0 ? [0, 1] : n === 1 ? [1, 5] : [5 * 10 ** (n - 2), 5 * 10 ** (n - 1)];
  return n === 0 ? [0, 2500] : [2500 * 10 ** (n - 1), 2500 * 10 ** n]; // revenue, Cr
}
// figure used for a band: its geometric middle (house, interpretation S4; a band from 0 uses its top ÷ √10, S13)
export const bandMid = ([lo, hi]) => (lo > 0 ? Math.sqrt(lo * hi) : hi / Math.sqrt(10));
export const PORT_CLASS_NUM = { A: 5, B: 4, C: 3, D: 2, E: 1, X: 0 };
export const PORT_SHIP_TONS = 400; // a typical merchant ship (house, interpretation S7)
export const LOCAL_SHARE = 0.13, LOCAL_SHARE_MAX = 0.4;

export function hasHighport(port, tl, override) {
  if (override === true || override === false) return override;
  return port === 'A' || port === 'B' || (port === 'C' && tl >= 8); // interpretation S5
}
// Yearly system and transient traffic, from the bands unless typed in portTraffic
export function yearlyTraffic(s, ps) {
  const t = s.portTraffic || {};
  const set = k => t[k] != null && t[k] !== '' && isFinite(+t[k]);
  const sysB = n => bandMid(volumeBand('freight', n)), paxB = n => bandMid(volumeBand('pax', n));
  const r = {
    sysFreight: set('sysFreight') ? +t.sysFreight : sysB(ps.sysSize),
    transFreight: set('transFreight') ? +t.transFreight : ps.routeMin != null ? sysB(ps.routeMin) : 0,
    sysPax: set('sysPax') ? +t.sysPax : paxB(ps.sysSize),
    transPax: set('transPax') ? +t.transPax : ps.routeMin != null ? paxB(ps.routeMin) : 0,
  };
  r.byHand = ['sysFreight', 'transFreight', 'sysPax', 'transPax'].filter(set);
  if (ps.sysSize < 0) { if (!set('sysFreight')) r.sysFreight = 0; if (!set('sysPax')) r.sysPax = 0; }
  return r;
}
// Weekly split between highport, downport and local spaceports (Starports p.60-63). Inputs are weekly figures.
export function splitTraffic({ sysFreight, transFreight, sysPax, transPax, highport = true, locals = 0, localShare = null }) {
  const ls = locals > 0 ? Math.max(0, Math.min(LOCAL_SHARE_MAX, localShare ?? LOCAL_SHARE)) : 0;
  const tons = (f, p) => 1.5 * f + 5 * p;
  if (highport) {
    const hp = { freight: transFreight + 0.6 * sysFreight, pax: transPax + 0.9 * sysPax, lighter: 0.6 * sysFreight };
    hp.ships = tons(hp.freight, hp.pax);
    const dp = { freight: (1 - ls) * sysFreight, pax: sysPax + 0.2 * transPax, lighter: 0.6 * sysFreight };
    dp.ships = tons((0.4 - ls) * sysFreight, 0.1 * sysPax);
    const lc = { freight: locals ? ls * sysFreight / locals : 0, pax: 0 }; lc.ships = tons(lc.freight, 0);
    return { highport: hp, downport: dp, local: lc, locals, localShare: ls, total: hp.ships + dp.ships + lc.ships * locals };
  }
  const dp = { freight: transFreight + (1 - ls) * sysFreight, pax: sysPax + transPax, lighter: 0 };
  dp.ships = tons(transFreight + (1 - ls) * sysFreight, transPax + sysPax);
  const lc = { freight: locals ? ls * sysFreight / locals : 0, pax: 0 }; lc.ships = tons(lc.freight, 0);
  return { highport: null, downport: dp, local: lc, locals, localShare: ls, total: dp.ships + lc.ships * locals };
}

const big = n => (n >= 1e6 ? `${+(n / 1e6).toPrecision(3)} million` : Math.round(n).toLocaleString());
const bandText = (k, n) => { const [lo, hi] = volumeBand(k, n); const f = k === 'rev' ? (x => (x >= 1e6 ? `MCr${+(x / 1e6).toPrecision(3)}` : cr(x))) : big; return lo ? `${f(lo)}-${f(hi)}` : `under ${f(hi)}`; };

export function portCardHTML(s, u) {
  const o = tradeOpts(); if (!u || (!o.portSize && !o.economy)) return '';
  const ps = portSize(s); if (!ps) return '';
  const out = [];
  if (o.economy) out.push(`<p class="small">World Trade Number <b>${fmt(ps.w.wtn)}</b> <span class="muted">(UWTN ${fmt(ps.w.uwtn)}, port ${sgn(ps.w.port)}; Far Trader p.11-12)</span></p>`);
  if (o.portSize) {
    const y = yearlyTraffic(s, ps); const t = s.portTraffic || {};
    const hp = hasHighport(u.port, u.tl, t.highport);
    const locals = t.locals != null && t.locals !== '' ? Math.max(0, +t.locals || 0) : PORT_CLASS_NUM[u.port] ?? 0;
    const wk = splitTraffic({ sysFreight: y.sysFreight / 50, transFreight: y.transFreight / 50, sysPax: y.sysPax / 50, transPax: y.transPax / 50, highport: hp, locals, localShare: t.localShare != null && t.localShare !== '' ? +t.localShare / 100 : null });
    const n = PORT_CLASS_NUM[u.port] ?? 0;
    const row = (name, x, count = 1) => `<tr><td>${name}</td><td>${big(x.freight)}</td><td>${big(x.pax)}</td><td>${big(x.ships * count)} t · about ${Math.max(0, Math.round(x.ships * count / PORT_SHIP_TONS))} ships</td></tr>`;
    const num = (k, label, v, unit = '') => `<label class="inline small">${label} <input class="short" type="number" min="0" data-pt="${k}" value="${esc(v ?? '')}">${unit}</label>`;
    out.push(`<details class="port-size"><summary>Port size <b>${esc(u.port)}-${ps.size}</b> <span class="muted small">(Starports p.58-63)</span></summary>
      <p class="small">${ps.steps.map(esc).join(' · ')}</p>
      ${o.routes ? (() => { const mine = routeInfo().routes.filter(r => r.a === s.id || r.b === s.id); if (!mine.length) return ''; const bt = Math.max(...mine.map(r => r.btn)), pb = Math.max(...mine.map(r => r.pbtn)); return `<p class="small">Far Trader shortcut (Starports p.60): largest freight BTN ${fmt(bt)} and passenger BTN ${fmt(pb)} + 0.5 → port size about <b>${fmt(Math.max(bt, pb) + 0.5)}</b>, for comparison only.</p>`; })() : ''}
      <p class="small">Yearly at size ${ps.size}: freight ${bandText('freight', ps.size)} tons, passengers ${bandText('pax', ps.size)}, revenue ${bandText('rev', ps.size)}.
        Used: system freight ${big(y.sysFreight)} t and ${big(y.sysPax)} passengers (system size ${ps.sysSize}); transient ${big(y.transFreight)} t and ${big(y.transPax)} passengers${ps.routeMin != null ? ` (route minimum ${ps.routeMin})` : ' (off-route)'}. Each is the middle of its band (interpretation S4)${y.byHand.length ? '; ' + y.byHand.length + ' set by hand' : ''}.</p>
      <table class="small"><thead><tr><th>Each week</th><th>Freight t</th><th>Passengers</th><th>Shipping served</th></tr></thead><tbody>
        ${wk.highport ? row('Highport', wk.highport) : ''}${row('SPA downport', wk.downport)}${locals ? row(`Local spaceports (${locals}, each)`, wk.local) : ''}
      </tbody></table>
      <p class="small muted">${wk.highport ? `Freight transferred by lighter between highport and downport: ${big(wk.highport.lighter)} t a week (counted at both ends). ` : 'No highport: unstreamlined ships are served by shuttles, lighters and tankers. '}Local spaceports: ${Math.ceil(n * 0.5)}-${n * 2} is typical for this class; ${Math.round(wk.localShare * 100)}% of system freight (house). Ships a week assume ${PORT_SHIP_TONS} tons each (house).</p>
      <details class="small"><summary>Set figures by hand</summary><div class="row wrap">
        ${num('sysFreight', 'System freight', t.sysFreight, ' t/yr')}${num('transFreight', 'Transient freight', t.transFreight, ' t/yr')}
        ${num('sysPax', 'System passengers', t.sysPax, '/yr')}${num('transPax', 'Transient passengers', t.transPax, '/yr')}
        <label class="inline small">Highport <select data-pt="highport"><option value="" ${t.highport == null ? 'selected' : ''}>by class (${hasHighport(u.port, u.tl) ? 'yes' : 'no'})</option><option value="1" ${t.highport === true ? 'selected' : ''}>yes</option><option value="0" ${t.highport === false ? 'selected' : ''}>no</option></select></label>
        ${num('locals', 'Local spaceports', t.locals)}${num('localShare', 'Their share', t.localShare, '% (0-40)')}</div>
        <p class="muted">Empty fields use the computed figures.</p></details>
    </details>`);
  }
  return out.join('');
}

export function relationHTML(s) {
  if (!tradeOpts().imperialRelation) return '';
  const sug = suggestRelation(s.allegiance);
  const r = RELATIONS[s.relation];
  return `<div class="small relation"><label class="inline">Relations with the Imperium <select data-rel="1"><option value="" ${!s.relation ? 'selected' : ''}>not set${sug ? ` (suggested: ${RELATIONS[sug].name})` : ''}</option>${Object.entries(RELATIONS).map(([k, v]) => `<option value="${k}" ${s.relation === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
    ${r ? `<span>${esc(r.text)}</span>` : sug ? `<span class="muted">Suggested from the allegiance code (interpretation S12): ${RELATIONS[sug].name}. Pick it to confirm.</span>` : ''}
    <br><span class="muted">Inside the starport's extraterritorial (XT) line Imperial law applies, not the world's (Starports p.42).</span></div>`;
}
// Port-card and relation inputs; returns true when the system changed
export function change(el, s) {
  if (el.dataset.rel) { s.relation = el.value || undefined; if (!s.relation) delete s.relation; return true; }
  if (el.dataset.xboat) { const v = el.value; if (v === 'yes' || v === 'no') s.xboat = v; else delete s.xboat; return true; }
  const k = el.dataset.pt; if (!k) return false;
  const t = s.portTraffic = s.portTraffic || {};
  if (k === 'highport') { if (el.value === '') delete t.highport; else t.highport = el.value === '1'; }
  else if (el.value === '') delete t[k];
  else t[k] = k === 'localShare' ? Math.max(0, Math.min(40, +el.value)) : Math.max(0, +el.value);
  if (!Object.keys(t).length) delete s.portTraffic;
  return true;
}
export function claudeContext(s) {
  const o = tradeOpts(); const out = [];
  if (o.imperialRelation && s.relation) out.push(`Relations with the Imperium: ${RELATIONS[s.relation].name} (${RELATIONS[s.relation].text})`);
  if (o.portSize) { const ps = portSize(s); if (ps) out.push(`Port size ${ps.size} (GURPS Starports scale), WTN ${fmt(ps.w.wtn)}`); }
  return out.length ? '\n' + out.join('\n') : '';
}

// ---------- §3 certification ----------
export const CERT_YEARS = 5;
export const certCost = ship => Math.round((+ship.tons || 0) + (+ship.carriedTons || 0));
export const certUntil = at => addHours(at, CERT_YEARS * 365 * 24);
export function certState(ship, t = now()) {
  const c = ship.cert; if (!c?.until) return { state: 'none' };
  if (stampCmp(t, c.until) >= 0) return { state: 'expired' };
  return { state: stampCmp(addHours(t, 90 * 24), c.until) >= 0 ? 'soon' : 'ok' };
}
export function certHTML(ship) {
  if (!tradeOpts().certification) return '';
  const st = certState(ship).state; const c = ship.cert;
  const line = st === 'none' ? '<span class="tag warn">No certificate on record</span>'
    : st === 'expired' ? `<span class="tag red">Certificate expired ${esc(stampStr(c.until))}</span>`
      : `<span class="tag ${st === 'soon' ? 'warn' : ''}">Certificate valid until ${esc(stampStr(c.until))}</span>`;
  return `<div class="row wrap cert">${line}
    <label class="inline small">Small craft carried <input class="short" type="number" min="0" data-k="carriedTons" value="${esc(ship.carriedTons || 0)}"> tons</label>
    <button class="ghost" data-px="recert">Recertify (${cr(certCost(ship))})</button><button class="ghost" data-px="inspect">Spot inspection</button>
    <span class="small muted">Starports p.29</span></div>`;
}
// Compliance list for a spot inspection
export function inspection(ship) {
  const tp = ship.transponder; const id = tp?.identities?.[+tp.active || 0];
  return [
    ['Certificate valid', ['ok', 'soon'].includes(certState(ship).state)],
    ['Maintenance up to date', !(+ship.maintMonths > 0)],
    ['No unrepaired critical hits', !unrepaired(ship)],
    ['Jump drive working', !ship.jdrive || ship.jdrive.state === 'ok'],
    ['Transponder not tampered with', !tp || !(tp.flags?.disconnect || tp.flags?.cracked || (id && id.real === false))],
  ];
}
export async function shipAction(b, ship, save, rerender, addLedger) {
  const a = b.dataset.px;
  if (a === 'recert') {
    const cost = certCost(ship);
    const m = modal(`${ship.name}: recertify`, `<p>Inspection and a new spaceworthiness certificate, valid ${CERT_YEARS} years: Cr1 per ton of the ship and any small craft it carries, ${cr(cost)}. It takes one day (Starports p.29).</p>
      <label class="check"><input type="checkbox" id="pc-maint"> Done during annual maintenance (no extra time)</label>
      <label class="check"><input type="checkbox" id="pc-adv" checked> Advance the clock 1 day</label>
      <button class="primary" id="pc-go">Pay ${cr(cost)} and certify</button>`);
    $('#pc-go', m.el).onclick = () => {
      if (!$('#pc-maint', m.el).checked && $('#pc-adv', m.el).checked) advance(24, `${ship.name} recertified`);
      const at = now(); ship.cert = { at, until: certUntil(at) };
      addLedger(ship, 'Spaceworthiness certificate', -cost);
      logRoll({ label: `${ship.name}: certified until ${stampStr(ship.cert.until)}`, total: cost });
      save(ship, 0); m.close(); rerender();
    };
    return true;
  }
  if (a === 'inspect') {
    const list = inspection(ship); const pass = list.every(x => x[1]);
    if (!pass && ship.cert) ship.cert.until = now();
    logRoll({ label: `${ship.name}: spot inspection ${pass ? 'passed' : 'failed: certificate cancelled'}`, total: list.filter(x => x[1]).length });
    modal(`${ship.name}: spot inspection`, `<ul>${list.map(([k, v]) => `<li class="${v ? 'pos' : 'neg'}">${v ? '✓' : '✗'} ${esc(k)}</li>`).join('')}</ul>
      <p>${pass ? 'Passed: it costs nothing but time.' : 'Failed: the certificate is cancelled. The book gives no fine; set one if the inspectors want one.'}</p>
      <p class="small muted">Inspectors can check any Imperial-registered ship at any time, but rarely do unless something draws their attention (Starports p.29).</p>`);
    save(ship, 0); rerender();
    return true;
  }
  return false;
}
// Warning when the ship arrives at a Class A, B or C port without a valid certificate (interpretation S8)
export function arrivalWarnings(hex, ship) {
  if (!tradeOpts().certification || !ship) return [];
  const port = parseUWP(store.get('systems', hex)?.uwp)?.port;
  if (!['A', 'B', 'C'].includes(port)) return [];
  const st = certState(ship).state;
  return st === 'none' || st === 'expired' ? [`${ship.name} has ${st === 'none' ? 'no' : 'an expired'} spaceworthiness certificate: a Class ${port} port may berth it apart, inspect it at once and refuse departure until it passes (Starports p.29)`] : [];
}

// ---------- §4 arrest and detention ----------
// Companion severities (index into CRIMES) to Starports bands (interpretation S10)
export const DETENTION = [{ key: 'minor', name: 'Minor', mult: 1, upTo: 3 }, { key: 'average', name: 'Average', mult: 3, upTo: 4 }, { key: 'serious', name: 'Serious', mult: 10, upTo: 99 }];
export const detentionBand = sevIdx => DETENTION.find(b => sevIdx <= b.upTo);
export const detentionDays = (law, sevIdx) => ((+law || 0) + 1) * detentionBand(sevIdx).mult;
export const afterAdvocate = (days, effect) => Math.max(0, days - Math.max(0, effect));

export function arrestDialog(ch, done, curOf) {
  const systems = store.all('systems').filter(x => parseUWP(x.uwp)).sort((a, b) => a.id.localeCompare(b.id));
  const ship = store.all('ships').find(s => (s.crew || []).some(c => c.charId === ch.id));
  const here = ship?.location?.hex || systems[0]?.id;
  const chars = store.all('chars');
  const m = modal(`${ch.name}: arrest and detention`, `<div class="grid2">
    <label>World<select id="ar-w">${systems.map(s => `<option value="${esc(s.id)}" ${s.id === here ? 'selected' : ''}>${esc(s.id)} ${esc(s.name)} (Law ${parseUWP(s.uwp).law})</option>`).join('')}</select></label>
    <label>Charge<input id="ar-c" placeholder="e.g. brawling"></label>
    <label>Severity<select id="ar-s">${CRIMES.map((c, i) => `<option value="${i}" ${i === 3 ? 'selected' : ''}>${esc(c.name)}: ${esc(c.eg)} (${detentionBand(i).name}, ×${detentionBand(i).mult})</option>`).join('')}</select></label></div>
    <h4>Before arrest</h4><p class="small muted">Short of arrest, a Traveller can usually talk their way out and pay (Starports p.47).</p>
    <div class="row wrap"><button data-ar="talk" data-sk="Persuade">Persuade (SOC), Average 8+</button><button data-ar="talk" data-sk="Deception">Deception (INT), Average 8+</button>
      <label class="inline small">Payment Cr <input id="ar-pay" class="short" type="number" min="0"></label></div>
    <h4>Detention</h4><p id="ar-days"></p>
    <div class="row wrap"><label class="inline">Advocate <select id="ar-adv"><option value="">none</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === ch.id ? '' : ''}>${esc(c.name)} (Advocate ${skillLevel(c, 'Advocate').level})</option>`).join('')}<option value="npc">hired NPC…</option></select></label>
      <label class="inline small">NPC skill <input id="ar-npc" class="short" type="number" value="1"> EDU DM <input id="ar-npcdm" class="short" type="number" value="0"></label>
      <label class="inline small">Bail and fees Cr <input id="ar-fee" class="short" type="number" min="0"></label>
      <button data-ar="advocate">Advocate (EDU), Average 8+</button></div>
    <div id="ar-out"></div>
    <h4>Settle</h4>
    <div class="row wrap"><label class="check"><input type="checkbox" id="ar-clock"> Advance the clock by the detention</label></div>
    <div class="row wrap" id="ar-settle"></div>`);
  let cut = 0;
  const sys = () => store.get('systems', $('#ar-w', m.el).value);
  const idx = () => +$('#ar-s', m.el).value;
  const days = () => detentionDays(parseUWP(sys()?.uwp)?.law, idx());
  const draw = () => {
    const b = detentionBand(idx()); const d = days(); const left = afterAdvocate(d, cut);
    $('#ar-days', m.el).innerHTML = `Pre-trial detention (Law ${parseUWP(sys()?.uwp)?.law} + 1) × ${b.mult} = <b>${d} day${d === 1 ? '' : 's'}</b>${cut ? `, ${left} after the advocate` : ''} <span class="small muted">(${b.name} charge; Starports p.47, interpretation S10)</span>`;
    $('#ar-settle', m.el).innerHTML = b.key === 'serious'
      ? '<button class="primary" data-ar="trial">Detain and send to trial (Core Sentencing p.225)</button>'
      : '<button data-ar="plea" class="primary">Plea</button><button data-ar="fine">Fine</button><button data-ar="promise">Promise not to return</button>';
  };
  const detain = settle => {
    const s = sys(); const d = afterAdvocate(days(), cut); const crime = $('#ar-c', m.el).value || 'offence';
    if (d > 0) addCondition(ch, { name: 'Detained', source: 'detention', dm: 0, until: addHours(now(), d * 24), note: `${crime} on ${s.name}` });
    if ($('#ar-clock', m.el).checked && d > 0) advance(d * 24, `${ch.name} detained`);
    const fee = +$('#ar-fee', m.el).value || 0;
    if (settle === 'promise' || settle === 'trial') {
      const w = { hex: s.id, world: s.name, crime, severity: CRIMES[idx()].name, dm: 0, response: settle === 'promise' ? 'banned from the world' : 'sent to trial; record reported to the Imperium', start: now(), reach: [], note: '' };
      if (settle === 'trial') w.reported = true;
      (ch.wanted = ch.wanted || []).push(w);
    }
    logRoll({ label: `${ch.name}: ${crime} on ${s.name}, ${d} days' detention, ${settle}${fee ? ', bail and fees ' + cr(fee) : ''}`, total: d });
    toast(`${ch.name}: ${d} days' detention (${settle})`); m.close(); done();
  };
  m.el.addEventListener('change', e => { if (['ar-w', 'ar-s'].includes(e.target.id)) draw(); });
  m.el.addEventListener('click', e => {
    const a = e.target.closest('[data-ar]')?.dataset.ar; if (!a) return;
    if (a === 'talk') {
      const sk = e.target.closest('[data-ar]').dataset.sk; const ch2 = sk === 'Persuade' ? 'SOC' : 'INT';
      const r = quickCheck(`${ch.name}: talk out of trouble, ${sk} (${ch2}) 8+ (interpretation S9)`, charDM(curOf(ch, ch2)) + skillLevel(ch, sk).level, 8);
      const pay = +$('#ar-pay', m.el).value || 0;
      $('#ar-out', m.el).innerHTML = resultHTML(r, r.success ? `The matter ends${pay ? '; paid ' + cr(pay) : ''}.` : 'No luck: the arrest goes ahead.');
      if (r.success) { if (pay) logRoll({ label: `${ch.name}: paid ${cr(pay)} to settle it`, total: pay }); done(); }
    }
    if (a === 'advocate') {
      const v = $('#ar-adv', m.el).value; if (!v) { toast('Choose an advocate'); return; }
      let dm;
      if (v === 'npc') dm = (+$('#ar-npc', m.el).value || 0) + (+$('#ar-npcdm', m.el).value || 0);
      else { const c = store.get('chars', v); dm = charDM(curOf(c, 'EDU')) + skillLevel(c, 'Advocate').level; }
      const r = quickCheck(`${ch.name}: bail and advocate, Advocate (EDU) 8+ (interpretation S11)`, dm, 8);
      cut = r.success ? Math.max(0, r.effect) : 0;
      $('#ar-out', m.el).innerHTML = resultHTML(r, r.success ? `Detention cut by ${cut} day${cut === 1 ? '' : 's'} (one per point of Effect).` : 'No reduction.');
      draw();
    }
    if (['plea', 'fine', 'promise', 'trial'].includes(a)) detain(a);
  });
  draw();
}
// Records reported to Imperial authorities count as known on every Imperial world (§4.4)
export function reportedHexes(w) {
  if (!w.reported) return [];
  return store.all('systems').filter(s => /^\d{4}$/.test(s.id) && isImperial(s)).map(s => s.id);
}
