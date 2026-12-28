import * as store from './store.js';
import { GOODS, purchasePct, salePct, PASSAGE, freightDice, trafficDice, parseUWP, tradeCodes, TRADE_CODE_NAMES } from './rules.js';
import { distribution, rollExpr, nd, sum, d66 } from './dice.js';
import { $, esc, sgn, cr, renderInto, modal, toast, diceHTML, logRoll, skillLevel } from './ui.js';
import { currentShipId, setCurrentShip, cargoUsed, addLedger } from './ship.js';
import { hexDist } from './map.js';
import * as C from './companion.js';
import { opts } from './campaign.js';

// Starport trade effects (Companion p.129-130), only with portDetail and portTrade on and port detail rolled
const portEff = s => { const o = opts(); return o.portDetail && o.portTrade && s?.port ? C.portTradeEffects(s.port) : null; };
const isCommon = g => g.avail === 'All';
const portBuyDM = (g, s, market) => { const e = portEff(s); if (!e) return 0; return (isCommon(g) ? e.buyDM.common : e.buyDM.trade) + (e.indep ? +(market?.indep?.[g.d] || 0) : 0); };
const portSaleDM = s => portEff(s)?.saleDM || 0;

let hereHex = null, range = 2, brokerChar = '', localBroker = false, supplierBroker = 2, showIllegal = false, sortBy = 'profit';
export const setHere = h => { hereHex = h; };

const D3 = [...distribution(3)];
const codesOf = s => { if (!s) return []; const u = parseUWP(s.uwp); const c = [...(s.codes?.length ? s.codes : u ? tradeCodes(u) : [])]; if (s.zone === 'A') c.push('Amber'); if (s.zone === 'R') c.push('Red'); return c; };
const bestDM = (table, codes) => { const v = codes.filter(c => c in table).map(c => table[c]); return v.length ? Math.max(...v) : 0; };
const expPct = (mod, fn) => D3.reduce((s, [t, p]) => s + fn(t + mod) * p, 0);
const tonsAvg = expr => { const m = String(expr).match(/^(\d)D(?:x(\d+))?$/); return m ? +m[1] * 3.5 * (+m[2] || 1) : 0; };

function brokerSkill() {
  if (localBroker) return 2; // local brokers have 2D/3 ≈ 2 (Core p.242)
  const ch = brokerChar && store.get('chars', brokerChar);
  return ch ? skillLevel(ch, 'Broker').level : 0;
}
const negotiationDM = () => brokerSkill() + (localBroker ? 2 : 0);
const fee = () => (localBroker ? 0.1 : 0);

export function buyMod(good, codes, sys = null, market = null) { return negotiationDM() + bestDM(good.buy, codes) - bestDM(good.sell, codes) - supplierBroker + portBuyDM(good, sys, market); }
export function sellMod(good, codes, sys = null) { return negotiationDM() + bestDM(good.sell, codes) - bestDM(good.buy, codes) - supplierBroker + portSaleDM(sys); }
const expBuy = (g, codes, sys, market) => g.price * expPct(buyMod(g, codes, sys, market), purchasePct) / 100;
const expSell = (g, codes, sys) => g.price * expPct(sellMod(g, codes, sys), salePct) / 100 * (1 - fee());

// Goods a supplier offers (Core p.242): all common goods, trade-code goods, plus rolled extras
function available(sys, market) {
  const codes = codesOf(sys);
  const list = GOODS.filter(g => (g.avail === 'All' || g.avail.some(c => codes.includes(c))) && (showIllegal || !g.illegal)).map(g => g.d);
  for (const d of market?.extra || []) if (!list.includes(d)) list.push(d);
  return list.map(d => GOODS.find(g => g.d === d)).filter(Boolean);
}

// Freight and passenger expectations (Core p.239-241)
function trafficDMs(a, b, pc, kind) {
  let dm = 0;
  for (const s of [a, b]) {
    const u = parseUWP(s?.uwp) || {};
    if (kind === 'freight') { dm += u.pop <= 1 ? -4 : u.pop >= 8 ? 4 : u.pop >= 6 ? 2 : 0; dm += u.tl <= 6 ? -1 : u.tl >= 9 ? 2 : 0; dm += s?.zone === 'A' ? -2 : s?.zone === 'R' ? -6 : 0; }
    else { dm += u.pop <= 1 ? -4 : u.pop >= 8 ? 3 : u.pop >= 6 ? 1 : 0; dm += s?.zone === 'A' ? 1 : s?.zone === 'R' ? -4 : 0; }
    dm += { A: 2, B: 1, E: -1, X: -3 }[u.port] || 0;
  }
  return dm - Math.max(0, pc - 1);
}
const D2 = [...distribution(2)];
const expDice = (dm, fn) => D2.reduce((s, [t, p]) => s + fn(t + dm) * 3.5 * p, 0);
function freightEstimate(a, b, pc) {
  const dm = trafficDMs(a, b, pc, 'freight');
  const e = portEff(a); const fd = dm + (e?.freightDM || 0);
  const nm = e && a.port?.event === 'newMarket' && a.port.newMarket?.hexes?.includes(b.id) ? a.port.newMarket : null;
  const tons = (expDice(fd - 4, freightDice) * 35 + expDice(fd, freightDice) * 17.5 + expDice(fd + 2, freightDice) * 3.5) * (e ? e.freightMult * e.freightLotMult : 1) * (nm ? 3 : 1);
  const pd = trafficDMs(a, b, pc, 'pax') + (e?.paxDM || 0), pm = e?.paxMult || 1;
  const pax = { high: expDice(pd - 4, trafficDice) * pm, middle: expDice(pd, trafficDice) * pm, basic: expDice(pd, trafficDice) * pm, low: expDice(pd + 1, trafficDice) * pm };
  const p = Math.min(6, Math.max(1, pc));
  return { tons, rate: PASSAGE.freight[p - 1] * (nm ? 1 + nm.bonus / 100 : 1), newMarket: !!nm, pax, fares: Object.fromEntries(['high', 'middle', 'basic', 'low'].map(k => [k, PASSAGE[k][p - 1]])) };
}

export function render(root) {
  const ships = store.all('ships');
  const ship = store.get('ships', currentShipId());
  const systems = store.all('systems').sort((a, b) => a.id.localeCompare(b.id));
  if (!hereHex) hereHex = ship?.location?.hex || systems[0]?.id || null;
  const here = hereHex && store.get('systems', hereHex);
  const chars = store.all('chars');
  if (!brokerChar) { const best = chars.map(c => [c.id, skillLevel(c, 'Broker').level]).sort((a, b) => b[1] - a[1])[0]; brokerChar = best?.[0] || ''; }
  if (!systems.length) { renderInto(root, `<div class="empty"><h2>No systems yet</h2><p>Trade needs worlds to trade between. Import sector data or create systems on the map first.</p><a class="btn primary big" href="#map">Open the map</a></div>`); return; }
  const market = here ? store.get('markets', here.id) : null;
  const codes = codesOf(here);
  const dests = here ? systems.filter(s => s.id !== here.id && parseUWP(s.uwp) && hexDist(s.id, here.id) <= range).map(s => ({ s, pc: hexDist(s.id, here.id), codes: codesOf(s) })).sort((a, b) => a.pc - b.pc || a.s.name.localeCompare(b.s.name)) : [];
  const goods = here ? available(here, market) : [];
  const rows = goods.map(g => {
    const buy = market?.prices?.[g.d] ? g.price * market.prices[g.d] / 100 : expBuy(g, codes, here, market);
    const outs = dests.map(d => ({ d, sell: expSell(g, d.codes, d.s) })).map(o => ({ ...o, profit: o.sell - buy }));
    const best = [...outs].sort((a, b) => b.profit - a.profit)[0];
    return { g, buy, rolled: !!market?.prices?.[g.d], tons: market?.tons?.[g.d], outs, best };
  }).sort((a, b) => sortBy === 'profit' ? (b.best?.profit ?? -1e12) - (a.best?.profit ?? -1e12) : a.g.d - b.g.d);
  const free = ship ? Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship)) : 0;

  renderInto(root, `
  <section class="card trade-head">
    <div class="grid4">
      <label>Ship<select id="t-ship">${ships.length ? ships.map(s => `<option value="${esc(s.id)}" ${s.id === ship?.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('') : '<option value="">No ship (add one in Ship)</option>'}</select></label>
      <label>Current world<select id="t-here">${systems.map(s => `<option value="${esc(s.id)}" ${s.id === hereHex ? 'selected' : ''}>${esc(s.id)} ${esc(s.name)}</option>`).join('')}</select></label>
      <label>Compare worlds within<select id="t-range">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === range ? 'selected' : ''}>${n} parsec${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
      <label>Negotiator<select id="t-broker"><option value="">No one (Broker −3)</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === brokerChar ? 'selected' : ''}>${esc(c.name)} (Broker ${sgn(skillLevel(c, 'Broker').level)})</option>`).join('')}</select></label>
    </div>
    <div class="row wrap">
      <label class="check"><input type="checkbox" id="t-local" ${localBroker ? 'checked' : ''}> Hire a local broker (skill 2, DM+2, 10% fee)</label>
      <label class="inline">Supplier's Broker <input id="t-supp" type="number" class="short" value="${supplierBroker}"></label>
      <label class="check"><input type="checkbox" id="t-illegal" ${showIllegal ? 'checked' : ''}> Include black market goods</label>
    </div>
    ${here ? `<p class="here-line"><b>${esc(here.name)}</b> <span class="uwp">${esc(here.uwp)}</span> ${codes.map(c => `<span class="tag" title="${esc(TRADE_CODE_NAMES[c] || '')}">${esc(c)}</span>`).join(' ')} · ${dests.length} worlds within ${range} pc${ship ? ` · ${esc(ship.name)} has <b>${free}</b> tons free, funds ${cr(ship.finance?.funds)}` : ''}</p>` : ''}
    <p class="small muted">Prices are expectations over the 3D price roll (Core p.243): purchase DM = Broker + best Purchase DM − best Sale DM − supplier's Broker. Roll the market to fix this world's real prices and tonnage.</p>
  </section>

  ${here ? `<section class="card">
    <div class="row between wrap"><h3>Goods for sale on ${esc(here.name)}</h3>
      <div class="row tight"><button class="primary" data-act="roll">${market ? 'Re-roll market' : 'Roll market'}</button>${market ? '<button class="ghost" data-act="clear">Back to estimates</button>' : ''}
      <select id="t-sort" aria-label="Sort goods"><option value="profit" ${sortBy === 'profit' ? 'selected' : ''}>Best profit first</option><option value="d66" ${sortBy === 'd66' ? 'selected' : ''}>Table order</option></select></div></div>
    ${portEffectsHTML(here)}
    ${market ? `<p class="small">Market rolled ${esc(new Date(market.at).toLocaleString())}${market.extra?.length ? ` · random extra goods: ${market.extra.map(d => esc(GOODS.find(g => g.d === d)?.name || d)).join(', ')}` : ''}</p>` : ''}
    <div class="goods">${rows.map(r => `
      <div class="good ${r.best && r.best.profit > 0 ? 'up' : 'down'}">
        <div class="good-main">
          <div class="good-name">${esc(r.g.name)}${r.g.illegal ? ' <span class="tag red">illegal</span>' : ''}</div>
          <div class="small muted">Base ${cr(r.g.price)} · tons ${r.tons != null ? `<b>${r.tons}</b> available` : `${esc(r.g.tons)} (~${Math.round(tonsAvg(r.g.tons))})`}</div>
        </div>
        <div class="good-buy"><div class="small muted">${r.rolled ? 'Price offered' : 'Expected buy'}</div><b>${cr(r.buy)}</b>/t</div>
        <div class="good-best">${r.best ? `<div class="small muted">Best sale: ${esc(r.best.d.s.name)} (${r.best.d.pc} pc)</div><b class="${r.best.profit > 0 ? 'pos' : 'neg'}">${r.best.profit > 0 ? '+' : ''}${cr(r.best.profit)}</b>/t` : '<span class="muted small">No destinations in range</span>'}</div>
        <div class="row tight"><button data-detail="${r.g.d}" class="ghost">Destinations</button>${ship ? `<button class="primary" data-buy="${r.g.d}">Buy</button>` : ''}</div>
      </div>`).join('')}</div>
  </section>

  <section class="card">
    <h3>Freight and passengers from ${esc(here.name)}</h3>
    <div class="scroll"><table><thead><tr><th class="name">Destination</th><th>pc</th><th>UWP</th><th>Freight ~tons</th><th>Freight Cr/t</th><th>Pax H/M/B/L ~</th><th>High fare</th></tr></thead><tbody>
    ${dests.map(d => { const f = freightEstimate(here, d.s, d.pc); return `<tr><td class="name"><button class="link" data-dest="${esc(d.s.id)}">${esc(d.s.name)}</button></td><td>${d.pc}</td><td>${esc(d.s.uwp)}</td><td>${Math.round(f.tons)}${f.newMarket ? ' <span class="tag" title="New market: ×3 at a higher rate">new</span>' : ''}</td><td>${cr(f.rate)}</td><td>${['high', 'middle', 'basic', 'low'].map(k => Math.round(f.pax[k])).join(' / ')}</td><td>${cr(f.fares.high)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">No worlds within range.</td></tr>'}
    </tbody></table></div>
    <p class="small muted">Expected values from the traffic tables with world DMs and −1 per parsec past the first (Core p.239-241), before the Effect of a Broker or Streetwise check.</p>
  </section>

  ${ship ? `<section class="card">
    <h3>Sell cargo on ${esc(here.name)}</h3>
    ${(ship.cargo?.lots || []).map((l, i) => { const g = GOODS.find(x => x.name === l.good); const exp = g ? expSell(g, codes, here) : null; return `<div class="good">
      <div class="good-main"><div class="good-name">${esc(l.good)}</div><div class="small muted">${esc(l.tons)} tons · paid ${cr(l.paid)}/t at ${esc(l.fromName || l.from || '?')}</div></div>
      <div class="good-buy"><div class="small muted">Expected sale</div><b>${exp != null ? cr(exp) : '—'}</b>/t</div>
      <div class="good-best">${exp != null ? `<div class="small muted">Expected result</div><b class="${exp - l.paid >= 0 ? 'pos' : 'neg'}">${cr((exp - l.paid) * l.tons)}</b>` : '<span class="small muted">Freight: deliver for the agreed fee</span>'}</div>
      <div class="row tight">${g ? `<button class="primary" data-sell="${i}">Find buyer</button>` : `<button data-deliver="${i}">Delivered</button>`}</div></div>`; }).join('') || '<p class="muted">The hold is empty.</p>'}
  </section>` : ''}` : ''}`);
}

function portEffectsHTML(s) {
  const e = portEff(s);
  const illegal = opts().law ? '<p class="small muted">Weapons bought as documented cargo can be resold legally at a starport (Companion p.138).</p>' : '';
  if (!e) return illegal;
  return `<div class="small port-effects"><b>Starport effects</b> (Companion p.129-130): ${e.list.length ? e.list.map(([a, b]) => `<span title="${esc(b)}"><b>${esc(a)}</b>: ${esc(b)}</span>`).join('; ') : 'none'}${e.warn.length ? `<br><span class="neg">${e.warn.map(esc).join('; ')}</span>` : ''}</div>${illegal}`;
}

function destDetail(d) {
  const g = GOODS.find(x => x.d === d); const here = store.get('systems', hereHex); const codes = codesOf(here);
  const market = store.get('markets', hereHex);
  const buy = market?.prices?.[d] ? g.price * market.prices[d] / 100 : expBuy(g, codes, here, market);
  const dests = store.all('systems').filter(s => s.id !== hereHex && parseUWP(s.uwp) && hexDist(s.id, hereHex) <= range).map(s => { const c = codesOf(s); const sell = expSell(g, c, s); return { s, pc: hexDist(s.id, hereHex), c, sell, mod: sellMod(g, c, s) }; }).sort((a, b) => b.sell - a.sell);
  modal(`${g.name}: where to sell`, `
    <p>Buying on ${esc(here.name)} at ${market?.prices?.[d] ? 'the rolled price' : 'an expected'} <b>${cr(buy)}</b> per ton (purchase DM ${sgn(buyMod(g, codes, here, market))}).</p>
    <p class="small muted">Purchase DMs: ${Object.entries(g.buy).map(([k, v]) => `${k} ${sgn(v)}`).join(', ')} · Sale DMs: ${Object.entries(g.sell).map(([k, v]) => `${k} ${sgn(v)}`).join(', ')}</p>
    <div class="scroll"><table><thead><tr><th class="name">World</th><th>pc</th><th>Codes</th><th>Sale DM</th><th>Expected sale</th><th>Profit / ton</th></tr></thead><tbody>
    ${dests.map(x => `<tr><td class="name">${esc(x.s.name)}</td><td>${x.pc}</td><td>${esc(x.c.join(' '))}</td><td>${sgn(x.mod)}</td><td>${cr(x.sell)}</td><td class="${x.sell - buy >= 0 ? 'pos' : 'neg'}">${cr(x.sell - buy)}</td></tr>`).join('') || '<tr><td colspan="6">No worlds in range.</td></tr>'}
    </tbody></table></div>`, { wide: true });
}

function rollMarket(sys) {
  const u = parseUWP(sys.uwp) || {}; const codes = codesOf(sys);
  const extra = [];
  for (let i = 0; i < (u.pop || 0); i++) { let r; do { r = d66().value; } while ((r >= 61 && r <= 65 && !showIllegal) || r === 66); extra.push(r); }
  const goods = available(sys, { extra });
  const dm = u.pop <= 3 ? -3 : u.pop >= 9 ? 3 : 0;
  const tons = {}, prices = {};
  const e = portEff(sys); const indep = {};
  const rollTons = (expr, xdm = 0) => { const m = expr.match(/^(\d)D(?:x(\d+))?$/); return Math.max(0, (sum(nd(+m[1])) + dm + xdm) * (+m[2] || 1)); };
  for (const g of goods) {
    if (e?.indep) indep[g.d] = rollExpr('D3').total;
    const xdm = e ? e.tonsDM - (indep[g.d] || 0) : 0;
    let t = rollTons(g.tons, xdm); for (const x of extra) if (x === g.d && (g.avail === 'All' || g.avail.some(c => codes.includes(c)))) t += rollTons(g.tons, xdm);
    if (e?.nexusDouble) t = (t + rollTons(g.tons, xdm)) * rollExpr('1D').total;
    if (e) t = Math.round(t * (isCommon(g) ? e.tonsMult.common : e.tonsMult.trade));
    tons[g.d] = t;
    prices[g.d] = purchasePct(sum(nd(3)) + buyMod(g, codes, sys, { indep }));
  }
  store.put('markets', { id: sys.id, at: Date.now(), extra, tons, prices, ...(e?.indep ? { indep } : {}) }, 0);
}

export function bind(root, rerender) {
  root.addEventListener('change', e => {
    const id = e.target.id;
    if (id === 't-ship') { setCurrentShip(e.target.value); const s = store.get('ships', e.target.value); if (s?.location?.hex) hereHex = s.location.hex; }
    if (id === 't-here') hereHex = e.target.value;
    if (id === 't-range') range = +e.target.value;
    if (id === 't-broker') brokerChar = e.target.value;
    if (id === 't-local') localBroker = e.target.checked;
    if (id === 't-supp') supplierBroker = +e.target.value || 0;
    if (id === 't-illegal') showIllegal = e.target.checked;
    if (id === 't-sort') sortBy = e.target.value;
    rerender();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const here = store.get('systems', hereHex); const ship = store.get('ships', currentShipId());
    if (b.dataset.act === 'roll' && here) { rollMarket(here); rerender(); toast('Market rolled: real prices and tonnage for this visit'); }
    if (b.dataset.act === 'clear' && here) { store.del('markets', here.id); rerender(); }
    if (b.dataset.detail) destDetail(+b.dataset.detail);
    if (b.dataset.dest) { const s = store.get('systems', b.dataset.dest); toast(`${s.name}: ${s.uwp} ${codesOf(s).join(' ')}`); }
    if (b.dataset.buy && ship && here) buyDialog(GOODS.find(g => g.d === +b.dataset.buy), here, ship, rerender);
    if (b.dataset.sell && ship && here) sellDialog(+b.dataset.sell, here, ship, rerender);
    if (b.dataset.deliver && ship) { ship.cargo.lots.splice(+b.dataset.deliver, 1); store.put('ships', ship, 0); rerender(); }
  });
}

function buyDialog(g, here, ship, rerender) {
  const codes = codesOf(here); const market = store.get('markets', here.id);
  const free = Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship));
  const avail = market?.tons?.[g.d];
  const mod = buyMod(g, codes, here, market);
  const big = portEff(here)?.bigLotBuyDM || 0;
  let pct = market?.prices?.[g.d] || null;
  const m = modal(`Buy ${g.name}`, `
    <p>Purchase roll: 3D ${sgn(mod)} on the Purchase column (Core p.243). ${avail != null ? `<b>${avail}</b> tons available.` : 'Tonnage not rolled yet.'} ${free} tons free in the hold.${big ? ` Trade nexus: DM${big} on the purchase roll for lots over 100 tons; set Tons before rolling.` : ''}</p>
    <div id="b-price">${pct ? `<p>Price offered: <b>${pct}%</b> = ${cr(g.price * pct / 100)}/t</p>` : `<button class="primary" id="b-roll">Roll purchase price</button>`}</div>
    <div class="grid2"><label>Tons<input id="b-tons" type="number" inputmode="numeric" min="1" value="${Math.min(free, avail ?? free) || 0}"></label>
    <label>Price per ton (Cr)<input id="b-ppt" type="number" inputmode="numeric" value="${pct ? Math.round(g.price * pct / 100) : ''}"></label></div>
    <p id="b-total"></p>
    <div class="row end"><button class="primary" id="b-ok">Buy and load</button></div>`);
  const total = () => { const t = +$('#b-tons', m.el).value || 0, p = +$('#b-ppt', m.el).value || 0; const f = localBroker ? t * p * 0.1 : 0; $('#b-total', m.el).textContent = `Total ${cr(t * p + f)}${f ? ` including broker fee ${cr(f)}` : ''} · funds after: ${cr((+ship.finance?.funds || 0) - t * p - f)}`; return [t, p, f]; };
  m.el.addEventListener('input', total); total();
  m.el.addEventListener('click', e => {
    if (e.target.id === 'b-roll') {
      const md = mod + (big && (+$('#b-tons', m.el).value || 0) > 100 ? big : 0);
      const d = nd(3); pct = purchasePct(sum(d) + md);
      $('#b-price', m.el).innerHTML = `<div class="result"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${pct}%</div><div class="small muted">3D ${sum(d)} ${sgn(md)} = ${sum(d) + md}</div></div></div>`;
      $('#b-ppt', m.el).value = Math.round(g.price * pct / 100); total();
      logRoll({ label: `Purchase ${g.name}`, total: sum(d) + md, dice: d });
      const mk = store.get('markets', here.id); if (mk) { mk.prices[g.d] = pct; store.put('markets', mk, 0); }
    }
    if (e.target.id === 'b-ok') {
      const [t, p, f] = total(); if (!t || !p) { toast('Enter tons and a price'); return; }
      if (t > free) { toast(`Only ${free} tons free in the hold`); return; }
      if (avail != null && t > avail) { toast(`The supplier only has ${avail} tons`); return; }
      if (t * p + f > (+ship.finance?.funds || 0)) { toast(`Not enough ship funds (${cr(ship.finance?.funds)}). Update funds on the Ship tab.`); return; }
      ship.cargo = ship.cargo || { cap: 0, lots: [] };
      ship.cargo.lots.push({ good: g.name, tons: t, paid: Math.round(p + f / t), from: here.id, fromName: here.name, at: Date.now() });
      addLedger(ship, `Bought ${t}t ${g.name} on ${here.name}`, -(t * p + f));
      const mk = store.get('markets', here.id); if (mk?.tons?.[g.d] != null) { mk.tons[g.d] = Math.max(0, mk.tons[g.d] - t); store.put('markets', mk, 0); }
      store.put('ships', ship, 0); m.close(); rerender(); toast(`${t} tons of ${g.name} loaded`);
    }
  });
}

function sellDialog(i, here, ship, rerender) {
  const lot = ship.cargo.lots[i]; const g = GOODS.find(x => x.name === lot.good); const codes = codesOf(here);
  if (lot.from === here.id) toast('Selling on the world you bought from usually loses money');
  const mod = sellMod(g, codes, here);
  const m = modal(`Sell ${lot.tons}t of ${g.name}`, `
    <p>Sale roll: 3D ${sgn(mod)} on the Sale column (Core p.243). You paid ${cr(lot.paid)}/t. If you refuse the offer, find another buyer or wait a month.</p>
    <div id="s-price"><button class="primary" id="s-roll">Roll sale price</button></div>
    <label>Price per ton (Cr)<input id="s-ppt" type="number" inputmode="numeric"></label>
    <p id="s-total"></p><div class="row end"><button class="primary" id="s-ok">Sell</button></div>`);
  const total = () => { const p = +$('#s-ppt', m.el).value || 0; const gross = p * lot.tons, f = localBroker ? gross * 0.1 : 0; $('#s-total', m.el).textContent = p ? `Gross ${cr(gross)}${f ? `, broker fee ${cr(f)}` : ''} · profit ${cr(gross - f - lot.paid * lot.tons)}` : ''; return [p, gross, f]; };
  m.el.addEventListener('input', total);
  m.el.addEventListener('click', e => {
    if (e.target.id === 's-roll') { const d = nd(3); const pct = salePct(sum(d) + mod); $('#s-price', m.el).innerHTML = `<div class="result"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${pct}%</div><div class="small muted">3D ${sum(d)} ${sgn(mod)} = ${sum(d) + mod}</div></div></div>`; $('#s-ppt', m.el).value = Math.round(g.price * pct / 100); total(); logRoll({ label: `Sell ${g.name}`, total: sum(d) + mod, dice: d }); }
    if (e.target.id === 's-ok') { const [p, gross, f] = total(); if (!p) { toast('Roll or enter a price'); return; } ship.cargo.lots.splice(i, 1); addLedger(ship, `Sold ${lot.tons}t ${g.name} on ${here.name}`, gross - f); store.put('ships', ship, 0); m.close(); rerender(); toast(`Sold for ${cr(gross - f)}`); }
  });
}
