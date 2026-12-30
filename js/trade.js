import * as store from './store.js';
import { GOODS, purchasePct, salePct, PASSAGE, freightDice, trafficDice, trafficDMs, parseUWP, tradeCodes, TRADE_CODE_NAMES, charDM } from './rules.js';
import { distribution, rollExpr, nd, sum, d66, d6, d10 } from './dice.js';
import { $, esc, sgn, cr, renderInto, modal, toast, diceHTML, logRoll, skillLevel, quickCheck, resultHTML, askClaude, claudeHTML, confirmBox } from './ui.js';
import { currentShipId, setCurrentShip, cargoUsed, addLedger } from './ship.js';
import { hexDist } from './map.js';
import * as C from './companion.js';
import { opts, now, advance } from './campaign.js';
import { stampStr, hoursBetween, addHours, stampCmp } from './travel.js';
import { withSeed } from './rng.js';
import * as E from './econ.js';
import * as R from './econ-rules.js';
import { tradeOpts } from './tradeopts.js';
import { routeInfo, routeOpts } from './routes.js';
import { bandText, big, goodName, currencyOf } from './econ-ui.js';
import * as B from './biz.js';
import * as LG from './log.js';
import * as MU from './manifest-ui.js';
import * as F from './food.js';
import * as TF from './traffic.js';
import * as SU from './shop-ui.js';
import * as SH from './sheet-ui.js';

// A cargo deal's money is logged once, as a `cargo` entry (L6)
const ledgerL = (s, d, a) => addLedger(s, d, a, { logged: true });
export function cargoMoney(ship, here, amt, desc) {
  const ok = B.money(ship, here, amt, desc, ledgerL);
  if (ok !== false) LG.chronicle('cargo', `${desc}, ${amt < 0 ? 'paid' : 'received'} ${cr(Math.abs(amt))}.`, { shipId: ship.id, hex: here?.id || null, data: { amount: Math.round(amt) } });
  return ok;
}

// Starport trade effects (Companion p.129-130), only with portDetail and portTrade on and port detail rolled
const portEff = TF.portEff;
const isCommon = g => g.avail === 'All';
const portBuyDM = (g, s, market) => { const e = portEff(s); if (!e) return 0; return (isCommon(g) ? e.buyDM.common : e.buyDM.trade) + (e.indep ? +(market?.indep?.[g.d] || 0) : 0); };
const portSaleDM = s => portEff(s)?.saleDM || 0;

let hereHex = null, range = 2, brokerChar = '', localBroker = false, supplierBroker = 2, showIllegal = false, sortBy = 'profit';
let showAll = false, special = '', leadWeeks = 0, express = false, forceRoll = false;
export const setHere = h => { hereHex = h; };
let tradeTab = 'trade';   // 'trade' or 'shop' (26 §5)
let tradeSub = 'buy';      // Option B on a phone: 'buy', 'freight' or 'sell' (spec 27)
const ui = { drawer: null };
const tabsHTML = () => `<div class="b-segwrap">${SH.seg([['trade', 'Trade', 'data-tradetab="trade"'], ['shop', 'Shopping', 'data-tradetab="shop"']], tradeTab)}</div>`;

const D3 = [...distribution(3)];
const codesOf = s => { if (!s) return []; const u = parseUWP(s.uwp); const c = [...(s.codes?.length ? s.codes : u ? tradeCodes(u) : [])]; if (s.zone === 'A') c.push('Amber'); if (s.zone === 'R') c.push('Red'); return c; };
const bestDM = (table, codes) => { const v = codes.filter(c => c in table).map(c => table[c]); return v.length ? Math.max(...v) : 0; };
const expPct = (mod, fn) => D3.reduce((s, [t, p]) => s + fn(t + mod) * p, 0);
const tonsAvg = expr => { const m = String(expr).match(/^(\d)D(?:x(\d+))?$/); return m ? +m[1] * 3.5 * (+m[2] || 1) : 0; };
const T = () => tradeOpts();
const month = () => E.monthIndex(now());

// Negotiator: a character, a local broker, or (remote trading) the factor on that world
function remoteFactor(here, ship) { return T().business && here && ship && ship.location?.hex !== here.id ? B.factorOf(here.id) : null; }
function brokerSkill() {
  if (localBroker) return 2; // local brokers have 2D/3 ≈ 2 (Core p.242)
  const here = store.get('systems', hereHex); const f = remoteFactor(here, store.get('ships', currentShipId())); if (f) return f.broker;
  const ch = brokerChar && store.get('chars', brokerChar);
  return ch ? skillLevel(ch, 'Broker').level : 0;
}
const negotiationDM = () => brokerSkill() + (localBroker ? 2 : 0);
const fee = () => (localBroker ? 0.1 : 0);
// Friction (spec 11 §4.2): the world's score as a DM on both price rolls
const frictionDMOf = sys => (T().friction && sys ? E.frictionDM(E.friction(sys).score, T()) : 0);
// The food score's DM on Common Consumables (HR-10 point 7)
const foodDM = (good, sys, k) => (opts().foodScore && sys ? F.tradeDM(sys, good)[k] : 0);
const badNameDM = sys => +store.get('ships', currentShipId())?.badName?.[sys?.id] || 0;

// Legality (Core p.243, p.255): goods illegal throughout the Imperium, plus goods a world bans by its Law Level.
// Core's Law Level table covers only weapons and armour, so only weapon goods get a ban level (interpretation E42).
const BAN_LAW = { 24: 3, 65: 1 }; // Advanced Weapons: military weapons, banned from Law 3 (Core p.243's example); Illegal Weapons: from Law 1
export function legality(g, sys) {
  const law = parseUWP(sys?.uwp)?.law ?? 0; const at = BAN_LAW[g.d];
  const local = at != null && law >= at ? law - at : null;
  if (g.illegal) return { cls: 'red', text: 'Illegal everywhere', title: 'Illegal throughout the Imperium (Core p.243)', banned: true, dm: local };
  if (local != null) return { cls: 'warn', text: `Banned here (Law ${law})`, title: `Banned from Law ${at}; smuggled in, it sells at DM+${local} (Core p.243)`, banned: true, dm: local };
  return { cls: 'ok', text: 'Legal here', title: at != null ? `Banned from Law ${at}; this world is Law ${law}` : 'Not banned anywhere by the Core rules', banned: false, dm: null };
}
const legalTag = (g, sys) => { const l = legality(g, sys); return `<span class="tag ${l.cls === 'ok' ? '' : l.cls}" title="${esc(l.title)}">${esc(l.text)}</span>`; };
// The sale DM from the table, or for a good banned on the buyer's world the Law Level difference if higher (Core p.243)
const saleDM = (good, codes, sys) => { const t = bestDM(good.sell, codes); const l = sys ? legality(good, sys).dm : null; return l != null ? Math.max(t, l) : t; };
export function buyMod(good, codes, sys = null, market = null) { return negotiationDM() + bestDM(good.buy, codes) - bestDM(good.sell, codes) - supplierBroker + portBuyDM(good, sys, market) + frictionDMOf(sys) + foodDM(good, sys, 'buy'); }
export function sellMod(good, codes, sys = null) { return negotiationDM() + saleDM(good, codes, sys) - bestDM(good.buy, codes) - supplierBroker + portSaleDM(sys) + frictionDMOf(sys) + foodDM(good, sys, 'sell'); }
const expBuy = (g, codes, sys, market) => g.price * expPct(buyMod(g, codes, sys, market), purchasePct) / 100;
const expSell = (g, codes, sys) => g.price * expPct(sellMod(g, codes, sys), salePct) / 100 * (1 - fee());

// SoG market (spec 11 §5): this month's best deals
const sogOn = () => T().sogMarket && !showAll;
const marketMonth = m => m && m.month === month();
function bestDeals(sys, market) {
  const tb = E.tradeTable(sys);
  if (!marketMonth(market) || !market.best) return [];
  return [...new Set(market.best.map(i => tb[i]))];
}
// Goods a supplier offers (Core p.242): all common goods, trade-code goods, plus rolled extras
function available(sys, market) {
  if (sogOn()) { const l = bestDeals(sys, market); if (special && !l.includes(+special)) l.push(+special); return l.map(d => GOODS.find(g => g.d === d)).filter(Boolean); }
  const codes = codesOf(sys);
  const list = GOODS.filter(g => (g.avail === 'All' || g.avail.some(c => codes.includes(c))) && (showIllegal || !g.illegal)).map(g => g.d);
  for (const d of market?.extra || []) if (!list.includes(d)) list.push(d);
  return list.map(d => GOODS.find(g => g.d === d)).filter(Boolean);
}

// Freight and passenger expectations (Core p.239-241)
const freightEstimate = TF.freightEstimate;

export function render(root) {
  const ships = store.all('ships');
  const ship = store.get('ships', currentShipId());
  const systems = store.all('systems').sort((a, b) => a.id.localeCompare(b.id));
  if (!hereHex) hereHex = ship?.location?.hex || systems[0]?.id || null;
  const here = hereHex && store.get('systems', hereHex);
  const chars = store.all('chars');
  const o = T();
  if (!brokerChar) { const best = chars.map(c => [c.id, skillLevel(c, 'Broker').level]).sort((a, b) => b[1] - a[1])[0]; brokerChar = best?.[0] || ''; }
  if (tradeTab === 'shop' && systems.length) { renderInto(root, tabsHTML() + SU.html()); return; }
  if (!systems.length) { renderInto(root, `<div class="empty"><h2>No systems yet</h2><p>Trade needs worlds to trade between. Import sector data or create systems on the map first.</p><a class="btn primary big" href="#map">Open the map</a></div>`); return; }
  const market = here ? store.get('markets', here.id) : null;
  const codes = codesOf(here);
  const dests = here ? systems.filter(s => s.id !== here.id && parseUWP(s.uwp) && hexDist(s.id, here.id) <= range).map(s => ({ s, pc: hexDist(s.id, here.id), codes: codesOf(s) })).sort((a, b) => a.pc - b.pc || a.s.name.localeCompare(b.s.name)) : [];
  const goods = here ? available(here, market) : [];
  const rows = goods.map(g => {
    const buy = market?.prices?.[g.d] ? g.price * market.prices[g.d] / 100 : expBuy(g, codes, here, market);
    const outs = dests.map(d => ({ d, sell: expSell(g, d.codes, d.s) })).map(x => ({ ...x, profit: x.sell - buy }));
    const best = [...outs].sort((a, b) => b.profit - a.profit)[0];
    return { g, buy, rolled: !!market?.prices?.[g.d], tons: market?.tons?.[g.d], outs, best };
  }).sort((a, b) => sortBy === 'profit' ? (b.best?.profit ?? -1e12) - (a.best?.profit ?? -1e12) : a.g.d - b.g.d);
  const free = ship ? Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship)) : 0;
  const rf = remoteFactor(here, ship);
  const held = o.sogMarket && marketMonth(market) && !forceRoll;
  const fr = o.friction && here ? E.friction(here) : null;

  const firstName = n => String(n || '').split(' ')[0];
  const bc = chars.find(c => c.id === brokerChar);
  const funds = +ship?.finance?.funds || 0;
  const fundsTile = SH.tile(ship ? 'Ship funds' : 'Funds', ship ? `<span class="${funds < 0 ? 'neg' : ''}">${cr(funds)}</span>` : '—', { attrs: 'data-drawer="options"' });
  const subLine = here ? `<b>${esc(here.uwp)}</b> · ${codes.map(c => `<span title="${esc(TRADE_CODE_NAMES[c] || '')}">${esc(c)}</span>`).join(' ')} · ${dests.length} world${dests.length === 1 ? '' : 's'} within ${range} pc` : '';
  const sortSel = `<select data-sort="1" aria-label="Sort goods" class="b-inline-sel"><option value="profit" ${sortBy === 'profit' ? 'selected' : ''}>Best profit first</option><option value="d66" ${sortBy === 'd66' ? 'selected' : ''}>Table order</option></select>`;
  const rollBtns = sogOn() ? sogButtons(here, market) : `<button class="primary" data-act="roll" ${held ? 'disabled' : ''}>${market ? 'Re-roll market' : 'Roll market'}</button>${market ? '<button class="ghost" data-act="clear">Estimates</button>' : ''}`;
  const where = r => r.best ? `${esc(r.best.d.s.name)}, ${r.best.d.pc} pc` : `none within ${range} pc`;
  const profit = r => r.best ? `<b class="${r.best.profit > 0 ? 'pos' : 'neg'}">${r.best.profit > 0 ? '+' : r.best.profit < 0 ? '−' : ''}${cr(Math.abs(r.best.profit))}</b>` : '<span class="b-sub">—</span>';
  const tons = r => r.tons != null ? `${r.tons} t` : `~${Math.round(tonsAvg(r.g.tons))} t`;
  const goodTag = r => `${legality(r.g, here).cls === 'ok' ? '' : legalTag(r.g, here)}${+special === r.g.d && sogOn() ? ' <span class="tag">special order</span>' : ''}`;
  const buyBtn = r => ship ? `<button class="${r.best && r.best.profit > 0 ? 'primary' : ''}" data-buy="${r.g.d}">Buy</button>` : '';
  const goodsList = rows.map(r => `<div class="b-trow"><div class="b-tl"><b>${esc(r.g.name)}</b> ${goodTag(r)}<div class="b-sub">${cr(r.g.price)} base · ${tons(r)}</div></div>
    <div class="b-tr"><div class="b-tp">${cr(r.buy)}/t<br>${profit(r)} <span class="b-sub">${r.best ? esc(r.best.d.s.name) : 'none in range'}</span></div><button class="ghost b-where" data-detail="${r.g.d}" aria-label="Where to sell ${esc(r.g.name)}">›</button>${buyBtn(r)}</div></div>`).join('');
  const goodsTable = `<div class="scroll"><table class="b-tb"><thead><tr><th scope="col">Goods</th><th scope="col" class="n">Base</th><th scope="col" class="n">Tons</th><th scope="col" class="n">${market ? 'Price /t' : 'Buy /t'}</th><th scope="col">Best sale</th><th scope="col" class="n">Profit /t</th><th scope="col" class="n"><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${esc(r.g.name)}</b> ${goodTag(r)}</td><td class="n">${cr(r.g.price)}</td><td class="n">${tons(r)}</td><td class="n">${cr(r.buy)}</td><td>${where(r)}</td><td class="n">${profit(r)}</td><td class="n"><span class="b-acts"><button data-detail="${r.g.d}">Where</button>${buyBtn(r)}</span></td></tr>`).join('')}</tbody></table></div>`;
  const empty = sogOn() ? '<p class="muted">Roll this month\'s best deals to see what\'s on offer.</p>' : '';
  const goodsBlk = here ? `<section class="b-blk b-tsec" data-sec="buy">
    <div class="b-bh"><h3 class="b-lbl"><span class="b-dk">${sogOn() ? `Best deals this month on ${esc(here.name)}` : `Goods for sale on ${esc(here.name)}`} · ${market ? 'market rolled' : 'expected prices'}</span><span class="b-ph">${sogOn() ? 'Best deals this month' : market ? 'Market prices · rolled' : 'Expected prices · market not rolled'}</span></h3><span class="b-bh-r">${rollBtns}</span></div>
    <div class="b-bh b-ph"><span class="b-sub">Buy price · best profit per ton</span>${sortSel}</div>
    ${portEffectsHTML(here)}${noSaleHTML(here, market)}
    ${market ? `<p class="small muted" style="margin:0">Rolled ${market.t ? esc(stampStr(market.t)) : esc(new Date(market.at).toLocaleString())}${market.extra?.length && !sogOn() ? ` · random extra goods: ${market.extra.map(d => esc(GOODS.find(g => g.d === d)?.name || d)).join(', ')}` : ''}</p>` : ''}
    <div class="b-ph b-tlist">${goodsList || empty}</div>
    <div class="b-dk">${rows.length ? goodsTable : empty}<div class="b-bh" style="margin-top:6px"><span class="b-sub">Options holds the local broker, the supplier's Broker, black market goods${o.friction ? ', Friction' : ''}${o.sogMarket ? ' and the referee view' : ''}. Buy price = 3D roll + Broker + trade code DMs (Core p.243).</span>${sortSel}</div></div>
  </section>` : '';
  const freight = here ? `<section class="b-blk b-tsec" data-sec="freight"><div class="b-bh"><h3 class="b-lbl">Freight and passengers from ${esc(here.name)}</h3></div>
    ${o.traffic === 'core' ? coreTrafficHTML(here, dests) : ftTrafficHTML(here, ship, market)}${o.portOps && ship ? advertLine(ship, here) : ''}</section>` : '';
  const sell = here && ship ? `<section class="b-blk b-tsec" data-sec="sell"><div class="b-bh"><h3 class="b-lbl">Sell cargo on ${esc(here.name)}</h3></div>
    ${(ship.cargo?.lots || []).map((l, i) => { const g = GOODS.find(x => x.name === l.good); const exp = g ? expSell(g, codes, here) : null; return `<div class="b-trow"><div class="b-tl"><b>${esc(l.good)}</b>${l.type === 'ft' ? ` <span class="tag">FT ${esc(l.risk)} risk</span>` : ''}${l.freight ? ' <span class="tag">freight</span>' : ''}
      <div class="b-sub">${esc(l.tons)} t · ${l.freight ? `to ${esc(store.get('systems', l.dest)?.name || l.dest || '?')}, fee ${cr(l.fee || 0)}${TF.isWaiting(l) ? ` · booked: loads ${esc(stampStr(l.departs))}` : ''}` : `paid ${cr(l.paid)}/t${l.fromName ? ' at ' + esc(l.fromName) : ''}`}</div></div>
      <div class="b-tr"><div class="b-tp">${exp != null ? `${cr(exp)}/t<br><b class="${exp - l.paid >= 0 ? 'pos' : 'neg'}">${cr((exp - l.paid) * l.tons)}</b> <span class="b-sub">expected</span>` : l.type === 'ft' ? `${cr(l.origin)} × reaction` : '<span class="b-sub">deliver for the fee</span>'}</div>
      ${g || l.type === 'ft' ? `<button class="primary" data-sell="${i}">Find buyer</button>` : `<button data-deliver="${i}">Delivered</button>`}</div></div>`; }).join('') || '<p class="b-sub" style="font-size:14px;margin:0">The hold is empty.</p>'}
    ${rf ? warehouseSellHTML(here) : ''}</section>` : '';
  const spec = here && o.ftSpec ? `<div class="b-tsec" data-sec="buy">${specLotsHTML(here, market, ship)}</div>` : '';
  const phoneHead = `<div class="b-ph b-sheet" style="margin-bottom:8px">
    ${SH.switcher(here ? here.name : 'Choose a world', { tools: '<button class="b-sq" data-drawer="options">Options</button>' })}
    <div class="b-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${here ? `${esc(here.id)} · ` : ''}${subLine}</div>
    <div class="b-tiles" style="--n:4">${SH.tile('Range', `${range} pc ▾`, { attrs: 'data-drawer="menu:range"' })}${SH.tile('Negotiator', `${bc ? esc(firstName(bc.name)) : 'No one'} ${sgn(negotiationDM())}`, { attrs: 'data-drawer="menu:broker"' })}${SH.tile('Free hold', ship ? `${free} t` : '—', { attrs: 'data-drawer="menu:ship"' })}${fundsTile}</div>
    ${here ? SH.seg([['buy', 'Buy', 'data-tsub="buy"'], ['freight', 'Freight, passengers', 'data-tsub="freight"'], ...(ship ? [['sell', 'Sell', 'data-tsub="sell"']] : [])], tradeSub) : ''}</div>`;
  const deskHead = `<div class="b-dk b-desk-sheet" style="margin-bottom:10px">
    <div class="b-head" style="align-items:center"><div class="b-row-l">${SH.seg([['trade', 'Trade', 'data-tradetab="trade"'], ['shop', 'Shopping', 'data-tradetab="shop"']], tradeTab)}<span class="b-sub" style="font-size:14px">${subLine}</span></div>${SH.pen('options', 'Options', true)}</div>
    <div class="b-tiles" style="--n:6;grid-template-columns:1fr 1.3fr 1fr 1.5fr .8fr 1fr">${SH.tile('Ship', ship ? `${esc(ship.name)} ▾` : 'None ▾', { attrs: 'data-drawer="menu:ship"' })}${SH.tile('Trading at', here ? `${esc(here.id)} ${esc(here.name)} ▾` : '▾', { attrs: 'data-drawer="menu:world"' })}${SH.tile('Compare within', `${range} parsec${range > 1 ? 's' : ''} ▾`, { attrs: 'data-drawer="menu:range"' })}${SH.tile('Negotiator', `${bc ? esc(bc.name) : 'No one'} · Broker ${sgn(negotiationDM())} ▾`, { attrs: 'data-drawer="menu:broker"' })}${SH.tile('Free hold', ship ? `${free} t` : '—')}${fundsTile}</div></div>`;
  const notes = [fr ? `<span>Friction <b>${fr.score}</b>: DM ${sgn(E.frictionDM(fr.score, o))}</span>` : '', rf ? `<span>Trading remotely through ${esc(rf.name)}</span>` : ''].filter(Boolean).join(' · ');
  renderInto(root, `<div class="b-ph">${tabsHTML()}</div>${phoneHead}${deskHead}
    ${notes ? `<div class="b-sub" style="margin:-2px 0 8px">${notes} · <button class="b-pen word" data-drawer="options">details</button></div>` : ''}
    <div class="b-trade" data-sub="${tradeSub}"><div class="b-col">${goodsBlk}${spec}</div><div class="b-col">${freight}${sell}</div></div>
    ${overlay(ships, systems, chars, ship, here, market, o, fr, rf)}`);
}

function overlay(ships, systems, chars, ship, here, market, o, fr, rf) {
  const d = ui.drawer; if (!d) return '';
  const pick = (k, v, on) => [`data-tset="${k}"`, `data-v="${esc(v)}"`].join(' ');
  if (d === 'menu:switch' || d === 'menu:world') return SH.menu('Trading at', systems.filter(x => parseUWP(x.uwp)).map(x => [`${esc(x.id)} ${esc(x.name)}`, esc([x.uwp, codesOf(x).join(' '), ship?.location?.hex === x.id ? `${ship.name} is here` : ''].filter(Boolean).join(' · ')), pick('here', x.id), { on: x.id === hereHex }]), 'Prices and goods are worked out for this world.');
  if (d === 'menu:range') return SH.menu('Compare worlds within', [1, 2, 3, 4, 5, 6].map(n => [`${n} parsec${n > 1 ? 's' : ''}`, '', pick('range', n), { on: n === range }]));
  if (d === 'menu:broker') return SH.menu('Negotiator', [['No one', 'Broker −3', pick('broker', ''), { on: !brokerChar }], ...chars.map(c => [esc(c.name), `Broker ${sgn(skillLevel(c, 'Broker').level)}`, pick('broker', c.id), { on: c.id === brokerChar }])]);
  if (d === 'menu:ship') return SH.menu('Ship', ships.length ? ships.map(x => [esc(x.name), `${Math.max(0, (+x.cargo?.cap || 0) - cargoUsed(x))} t free · ${cr(x.finance?.funds)}`, pick('ship', x.id), { on: x.id === ship?.id }]) : [['No ship yet', 'Add one in Ship', 'data-tset="none"']]);
  if (d === 'options') return SH.drawer('Trade options', `
    <label>Ship<select id="t-ship">${ships.length ? ships.map(s => `<option value="${esc(s.id)}" ${s.id === ship?.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('') : '<option value="">No ship (add one in Ship)</option>'}</select></label>
    <label>Trading at<select id="t-here">${systems.map(s => `<option value="${esc(s.id)}" ${s.id === hereHex ? 'selected' : ''}>${esc(s.id)} ${esc(s.name)}</option>`).join('')}</select></label>
    <label>Compare worlds within<select id="t-range">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === range ? 'selected' : ''}>${n} parsec${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
    <label>Negotiator<select id="t-broker"><option value="">No one (Broker −3)</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === brokerChar ? 'selected' : ''}>${esc(c.name)} (Broker ${sgn(skillLevel(c, 'Broker').level)})</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="t-local" ${localBroker ? 'checked' : ''}> Hire a local broker (skill 2, DM+2, 10% fee)</label>
    <label class="inline">Supplier's Broker <input id="t-supp" type="number" class="short" value="${supplierBroker}"></label>
    <label class="check"><input type="checkbox" id="t-illegal" ${showIllegal ? 'checked' : ''}> Include black market goods</label>
    ${o.sogMarket ? `<label class="check"><input type="checkbox" id="t-all" ${showAll ? 'checked' : ''}> Show all goods (referee view)</label>${o.sogMarket && marketMonth(market) ? `<label class="check"><input type="checkbox" id="t-force" ${forceRoll ? 'checked' : ''}> Force a re-roll this month (referee)</label>` : ''}<p class="small muted">Prices hold for a month (Suns of Gold p.18).</p>` : ''}
    ${fr ? `<p class="small">Friction <b>${fr.score}</b> here: DM ${sgn(E.frictionDM(fr.score, o))} on purchase and sale rolls (Suns of Gold p.13; ${fr.terms.map(([k, v]) => `${esc(k)} ${sgn(v)}`).join(', ')})${market?.rerollF && marketMonth(market) ? ` · +${market.rerollF} on the next deal from rerolls` : ''}${here?.trade?.schemeCredit === 'waive' ? ' · <b>waived for the next deal</b> (scheme)' : ''}</p>` : ''}
    ${rf ? `<p class="small">${esc(ship.name)} isn't here: trading remotely through your factor ${esc(rf.name)} (Broker ${rf.broker}). Purchases go to the warehouse; trouble can't be argued down (Suns of Gold p.30).</p>` : ''}
    ${B.inPortHTML(ship, here, ['mortgage', 'maintenance', 'crewPay', 'life', 'other'].reduce((t, k) => t + (+ship?.finance?.[k] || 0), 0))}
    <p class="small muted">Prices are expectations over the 3D price roll (Core p.243): purchase DM = Broker + best Purchase DM − best Sale DM − supplier's Broker${o.friction ? ' + Friction DM' : ''}. Roll the market to fix this world's real prices and tonnage.</p>`);
  ui.drawer = null; return '';
}

// Alert when nothing can be bought here: the Suns of Gold supply cap (SoG p.14) or a market whose tonnage all rolled 0
function noSaleHTML(here, market) {
  const o = T(); const u = parseUWP(here.uwp) || {};
  if (o.sogMarket && E.supplyCap(here, B.marketMult(here.id)) === 0) return `<p class="warn-box"><b>Nothing can be bought here.</b> ${esc(here.name)} has too few people to sell cargo: Suns of Gold allows 1 ton of any good a month for every 5,000 inhabitants (p.14), and about ${E.popCount(here).toLocaleString()} people gives 0 tons. You can still sell cargo and take freight and passengers. The referee can allow a purchase anyway in the Buy dialog.</p>`;
  const t = Object.values(market?.tons || {});
  if (t.length && t.every(x => !x)) return `<p class="warn-box"><b>Nothing for sale this time.</b> Every tonnage roll came to 0${u.pop <= 3 ? ` (Population ${u.pop}: DM−3 on tonnage, Core p.243)` : ''}. The referee can allow a purchase anyway in the Buy dialog.</p>`;
  return '';
}
function sogButtons(here, market) {
  const tb = E.tradeTable(here); const has = marketMonth(market) && market.best;
  return `${has ? '' : '<button class="primary" data-act="best">Find this month\'s best deals (1D10 twice)</button>'}
    ${has ? `<button data-act="reroll">Reroll both (+1 Friction on the next deal)</button>` : ''}
    <select id="t-special" aria-label="Special order"><option value="">Special order (+4 Friction)…</option>${GOODS.filter(g => !g.illegal || showIllegal).map(g => `<option value="${g.d}" ${+special === g.d ? 'selected' : ''}>${esc(g.name)}${tb.includes(g.d) ? ' (on the table)' : ''}</option>`).join('')}</select>
    ${has ? `<button class="ghost" data-act="roll" ${!forceRoll ? 'disabled title="Prices hold for a month"' : ''}>Roll prices and tonnage</button>` : ''}`;
}

function coreTrafficHTML(here, dests) {
  return `<div class="scroll"><table><thead><tr><th class="name">Destination</th><th>pc</th><th>UWP</th><th>Freight ~tons</th><th>Freight Cr/t</th><th>Pax H/M/B/L ~</th><th>High fare</th><th></th></tr></thead><tbody>
    ${dests.map(d => { const f = freightEstimate(here, d.s, d.pc); return `<tr><td class="name"><button class="link" data-dest="${esc(d.s.id)}">${esc(d.s.name)}</button></td><td>${d.pc}</td><td>${esc(d.s.uwp)}</td><td>${Math.round(f.tons)}${f.newMarket ? ' <span class="tag" title="New market: ×3 at a higher rate">new</span>' : ''}</td><td>${cr(f.rate)}</td><td>${['high', 'middle', 'basic', 'low'].map(k => Math.round(f.pax[k])).join(' / ')}</td><td>${cr(f.fares.high)}</td><td><button class="ghost" data-bookpax="${esc(d.s.id)}">Book passengers…</button></td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">No worlds within range.</td></tr>'}
    </tbody></table></div>
    <p class="small muted">Expected values from the traffic tables with world DMs and −1 per parsec past the first (Core p.239-241), before the Effect of a Broker or Streetwise check.</p>`;
}

// ---------- Far Trader traffic (spec 11 §3) ----------
const ftDests = here => TF.ftDests(here, range);
const seriesFor = (here, p, market) => TF.seriesFor(here, p, market);
function ftTrafficHTML(here, ship, market) {
  const o = T(); const ps = ftDests(here);
  const front = frontierHTML(here, ship);
  const fr = p => TF.frontierPair(here.id, p);
  const frCell = n => `<td colspan="${n}" class="muted small">Frontier link: no scheduled traffic (FT p.37). See the frontier search above.</td>`;
  const paxBtn = id => ship ? `<button class="ghost" data-bookpax="${esc(id)}">Book passengers…</button>` : '';
  if (o.traffic === 'ftBasic') {
    const day = Math.floor(E.daysOf(now())); const fd = market?.ftDay?.day === day ? market.ftDay : null;
    return `${front}<div class="row wrap"><button data-act="ftDay">${fd ? 'Re-roll' : 'Roll'} today's traffic</button><span class="small muted">Freight 2D × BTN tons, passengers (1D−1) × passenger BTN of each class (FT p.19, interpretation E11 keeps Core rates)</span></div>
      <div class="scroll"><table><thead><tr><th class="name">Destination</th><th>pc</th><th>BTN</th><th>Pax BTN</th><th>Freight today</th><th>Core Cr/t</th><th>Pax H / M / B+L today</th><th>FT reference Cr/t</th><th></th></tr></thead><tbody>
      ${ps.map(p => { const d = fd?.dest?.[p.s.id]; const head = `<tr><td class="name">${esc(p.s.name)}</td><td>${p.pc}</td><td>${p.btn.toFixed(1)}</td><td>${p.pbtn.toFixed(1)}</td>`; return fr(p) ? `${head}${frCell(5)}</tr>` : `${head}<td>${d ? d.tons + ' t' : '–'}</td><td>${cr(E.coreFreight(p.pc))}</td><td>${d ? d.pax.join(' / ') : '–'}</td><td class="muted">${cr(R.FT_FREIGHT_RATE.at(-1)[p.pc >= 2 ? 2 : 1] * p.pc)}</td><td>${paxBtn(p.s.id)}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No partners in range.</td></tr>'}
      </tbody></table></div>${columnsHelp()}`;
  }
  const mult = E.freightRateMult(leadWeeks, 1, express);
  return `${front}<div class="row wrap small"><label class="inline">Booked ahead <select id="t-lead">${[0, 2, 4, 8, 12, 16].map(w => `<option value="${w}" ${w === leadWeeks ? 'selected' : ''}>${w ? w + ' weeks' : 'under a week (tramp)'}</option>`).join('')}</select></label><label class="check"><input type="checkbox" id="t-express" ${express ? 'checked' : ''}> Express</label>
      <span class="muted">Applies to contracts you take. Rates and volumes drift each campaign week (FT p.24, p.36). Week ${E.weekIndex(now())}.</span></div>
    <div class="scroll"><table><thead><tr><th class="name">Destination</th><th>pc</th><th>BTN</th><th>Route</th><th>Freight Cr/t</th><th>Tons this week</th><th>High fare</th><th>Passengers this week</th><th></th></tr></thead><tbody>
    ${ps.map(p => { const head = `<tr><td class="name">${esc(p.s.name)}</td><td>${p.pc}</td><td>${p.btn.toFixed(1)}</td><td>${p.cls ? R.FT_ROUTE.find(r => r.key === p.cls).name : 'off-route'}</td>`;
      if (fr(p)) return `${head}<td>${cr(E.coreFreight(p.pc))}</td>${frCell(3)}<td></td></tr>`;
      const st = seriesFor(here, p, market); const ratePc = st.rate * E.freightRateMult(leadWeeks, p.pc, express) * (shipJ3(p) ? E.j3Premium(p.pc) : 1); return `${head}<td>${cr(ratePc)}${shipJ3(p) ? ' <span class="tag" title="Jump-3 premium (FT p.23)">J3</span>' : ''}</td><td>${Math.round(st.freight)}</td><td>${cr(st.pax)}</td><td>${Math.round(st.paxVol)}</td><td><button class="ghost" data-contracts="${esc(p.s.id)}">Contracts</button>${paxBtn(p.s.id)}<button class="ghost" data-forecast="${esc(p.s.id)}">Forecast</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No partners in range.</td></tr>'}
    </tbody></table></div>${forecastsHTML(market)}
    <p class="small muted">Free traders get ${Math.round(E.freeShare('feeder') * 100)}% of Feeder and Minor route freight, almost none on Main routes, all of it off-route (FT p.24, interpretation E9). Middle, basic and low fares move with the high fare. ×${mult.toFixed(2)} for the booking chosen at 1 parsec.</p>${columnsHelp(true)}`;
}
const columnsHelp = (adv = false) => `<details class="small"><summary>What the columns and buttons mean</summary><ul>
  <li><b>pc</b>: parsecs from here. Freight rates and fares rise with distance.</li>
  <li><b>BTN</b>: Bilateral Trade Number (FT p.17), how much trade flows between the two worlds. Each point is about ten times more. A link with BTN 6.5 or less to or from a frontier world (one on no route) has no scheduled traffic.</li>
  ${adv ? `<li><b>Route</b>: Main, Feeder or Minor trade route, or off-route. Big lines carry almost all Main-route freight; off-route freight is all yours.</li>
  <li><b>Freight Cr/t</b>: what a shipper pays per ton delivered. <b>Tons this week</b>: freight waiting for that world.</li>
  <li><b>High fare</b>: what one High passenger pays. Middle, Basic and Low move with it. <b>Passengers this week</b>: how many want to go.</li>
  <li><b>Contracts</b>: this week's freight lots; <b>Take</b> loads one. You're paid on delivery (Sell cargo, Delivered).</li>
  <li><b>Book passengers</b>: the same booking as on the Ship tab, capped at the passengers on offer here.</li>
  <li><b>Forecast</b>: your negotiator's hidden Broker or Streetwise (INT) roll predicting next week's freight rate. A failed roll gives a wrong range. The truth shows next week.</li>
  <li><b>Booked ahead</b>: a contract booked weeks ahead pays less a ton (to 62% at 16 weeks) and loads on its departure date. Leaving before then breaks it. <b>Express</b> pays about 1.7×.</li>` : `<li><b>Pax BTN</b>: the same for passengers. <b>Roll today's traffic</b> sets today's freight and passengers.</li>`}
</ul></details>`;
const shipJ3 = p => { const sh = store.get('ships', currentShipId()); return (+sh?.jump || 0) >= 3 && p.pc >= 3 && p.cls !== 'main'; };
function forecastsHTML(market) {
  const fs = market?.forecasts || []; if (!fs.length) return '';
  const wk = E.weekIndex(now());
  return `<div class="small"><b>Forecasts</b>: ${fs.map(f => `${esc(store.get('systems', f.dest)?.name || f.dest)} week ${f.week}: ${cr(f.low)}${f.high !== f.low ? '-' + cr(f.high) : ''}${wk >= f.week ? ` <span class="muted">(revealed: rolled ${f.total}, Effect ${sgn(f.effect)}; actual ${cr(f.actual)})</span>` : ''}`).join(' · ')}</div>`;
}
function frontierHTML(here, ship) {
  const links = TF.frontierLinks(here); if (!links.length) return '';
  const atHere = ship?.location?.hex === here.id;
  return links.map(l => {
    const adv = !l.inbound && ship ? Math.min(R.ADVERT_FRONTIER_CAP, E.advertDM(ship.adverts, here.id, now(), R.ADVERT_FRONTIER_CAP)) : 0;
    const w = E.wtn(parseUWP(l.wtnOf.uwp)).wtn; const f = TF.frontierFind(here.id, l.dest.id); const rate = E.coreFreight(l.pc);
    const intro = l.inbound
      ? `<b>Waiting for ${esc(l.dest.name)}</b>, a frontier world (no routes) whose nearest world with routes is here: freight and passengers for it are found by rolling 1D under its WTN ${w.toFixed(1)} (FT p.37).`
      : `<b>Frontier world</b> (no routes): links of BTN 6.5 or less have no scheduled traffic. Roll 1D under WTN ${w.toFixed(1)}${adv ? ` +${adv} advance notice` : ''} until a roll fails: each success is a freight lot (freight) or 1D passengers (passengers). All of it is bound for <b>${esc(l.dest.name)}</b> (${l.pc} pc), ${l.routed ? 'the nearest world with routes (FT p.37)' : 'the nearest world, as no world nearby has routes (interpretation E38)'}.`;
    const finds = f ? `<div class="small">Found this week (rolls ${f.fRolls.join(', ')} for freight, ${f.pRolls.join(', ')} for passengers; target under ${(+f.target).toFixed(1)}):
        <table class="small"><tbody>${f.lots.map((x, i) => `<tr><td>Freight lot ${x.tons} t</td><td>${cr(x.tons * rate)} on delivery (${cr(rate)}/t, Core rate)</td><td>${(f.taken || []).includes(i) ? 'taken' : ship && atHere ? `<button data-frtake="${esc(l.dest.id)}:${i}">Take</button>` : ''}</td></tr>`).join('') || '<tr><td>No freight.</td></tr>'}
        <tr><td>Passengers: ${f.pax}${f.paxDice?.length ? ` (1D each: ${f.paxDice.join(', ')})` : ''}</td><td>${f.pax ? 'any class, booked at Core fares' : ''}</td><td>${f.pax && ship && atHere ? `<button data-bookpax="${esc(l.dest.id)}">Book passengers…</button>` : ''}</td></tr></tbody></table>
        <button class="ghost" data-frlook="${esc(l.dest.id)}" data-frforce="1">Search again (referee)</button></div>`
      : `<button data-frlook="${esc(l.dest.id)}">Look for freight and passengers</button> <span class="small muted">Once a week (interpretation E39).</span>`;
    return `<div class="frontier card-inset"><p class="small">${intro}</p>${finds}${ship && !atHere ? `<p class="small muted">${esc(ship.name)} isn't here, so nothing can be taken on.</p>` : ''}</div>`;
  }).join('');
}
function advertLine(ship, here) {
  const dm = E.advertDM(ship.adverts, here.id, now()) + badNameDM(here);
  return dm ? `<p class="small">Advertising and reputation here: <b>DM ${sgn(dm)}</b> on Broker, Carouse or Streetwise checks to find freight and passengers (FT p.74, interpretation E29).</p>` : '';
}

// ---------- Far Trader speculative lots (spec 11 §6) ----------
function specLotsHTML(here, market, ship) {
  const lots = marketMonth(market) ? market.ftLots || [] : [];
  return `<section class="card"><div class="row between wrap"><h3>Speculative lots (Far Trader)</h3><button data-act="ftLook">Look for lots: Broker (INT)</button></div>
    ${lots.map((l, i) => `<div class="good"><div class="good-main"><div class="good-name">${esc(l.code)} ${esc(l.name)} <span class="tag">${esc(l.risk)} risk</span></div><div class="small muted">${l.tons} tons · sells well on ${l.affinity.length ? l.affinity.map(esc).join(', ') : 'nothing special'} worlds</div></div>
      <div class="good-buy"><div class="small muted">Origin price</div><b>${cr(l.origin)}</b>/t</div><div class="row tight"><button class="ghost" data-ftask="${i}">Ask Claude what it is</button>${ship ? `<button class="primary" data-ftbuy="${i}">Buy</button>` : ''}</div>${l.desc ? `<div class="small claude-out">${claudeHTML(l.desc)}</div>` : `<div class="small claude-out" id="ftask-${i}"></div>`}</div>`).join('') || '<p class="small muted">Named one-off lots instead of the Core goods table. Finding them takes 30 minutes for a lead and a day for the deal (FT p.36-37).</p>'}</section>`;
}
function warehouseSellHTML(here) {
  const w = B.bizAt(here.id)?.warehouse || []; if (!w.length) return '';
  return `<p class="small"><b>Warehouse on ${esc(here.name)}</b>: ${w.map(x => `${esc(x.good)} ${x.tons} t`).join(' · ')}. Collect it with the ship (Ship screen) or sell through the factor: <button class="ghost" data-act="whSell">Sell from the warehouse…</button></p>`;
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
    <p class="small muted">Purchase DMs: ${Object.entries(g.buy).map(([k, v]) => `${k} ${sgn(v)}`).join(', ')} · Sale DMs: ${Object.entries(g.sell).map(([k, v]) => `${k} ${sgn(v)}`).join(', ')}${R.GOOD_TYPES[g.d] ? ` · Suns of Gold types: ${R.GOOD_TYPES[g.d].join(', ')}` : ''}</p>
    <div class="scroll"><table><thead><tr><th class="name">World</th><th>pc</th><th>Codes</th><th>Legality</th><th>Sale DM</th><th>Expected sale</th><th>Profit / ton</th></tr></thead><tbody>
    ${dests.map(x => `<tr><td class="name">${esc(x.s.name)}</td><td>${x.pc}</td><td>${esc(x.c.join(' '))}</td><td>${legalTag(g, x.s)}</td><td>${sgn(x.mod)}</td><td>${cr(x.sell)}</td><td class="${x.sell - buy >= 0 ? 'pos' : 'neg'}">${cr(x.sell - buy)}</td></tr>`).join('') || '<tr><td colspan="7">No worlds in range.</td></tr>'}
    </tbody></table></div>`, { wide: true });
}

function rollMarket(sys) {
  const u = parseUWP(sys.uwp) || {}; const codes = codesOf(sys);
  const old = store.get('markets', sys.id);
  const extra = [];
  if (!sogOn()) for (let i = 0; i < (u.pop || 0); i++) { let r; do { r = d66().value; } while ((r >= 61 && r <= 65 && !showIllegal) || r === 66); extra.push(r); }
  const goods = sogOn() ? available(sys, old) : available(sys, { extra });
  const dm = u.pop <= 3 ? -3 : u.pop >= 9 ? 3 : 0;
  const tons = {}, prices = {};
  const e = portEff(sys); const indep = {};
  const cap = T().sogMarket ? E.supplyCap(sys, B.marketMult(sys.id)) : Infinity; // interpretation E18
  const rollTons = (expr, xdm = 0) => { const m = expr.match(/^(\d)D(?:x(\d+))?$/); return Math.max(0, (sum(nd(+m[1])) + dm + xdm) * (+m[2] || 1)); };
  for (const g of goods) {
    if (e?.indep) indep[g.d] = rollExpr('D3').total;
    const xdm = e ? e.tonsDM - (indep[g.d] || 0) : 0;
    let t = rollTons(g.tons, xdm); for (const x of extra) if (x === g.d && (g.avail === 'All' || g.avail.some(c => codes.includes(c)))) t += rollTons(g.tons, xdm);
    if (e?.nexusDouble) t = (t + rollTons(g.tons, xdm)) * rollExpr('1D').total;
    if (e) t = Math.round(t * (isCommon(g) ? e.tonsMult.common : e.tonsMult.trade));
    tons[g.d] = Math.min(t, cap);
    prices[g.d] = purchasePct(sum(nd(3)) + buyMod(g, codes, sys, { indep }));
  }
  const keep = T().sogMarket && marketMonth(old) ? { best: old.best, rerollF: old.rerollF, ftLots: old.ftLots } : {};
  const ftKeep = old ? { series: old.series, forecasts: old.forecasts, ftDay: old.ftDay, taken: old.taken } : {};
  store.put('markets', { id: sys.id, at: Date.now(), t: now(), month: month(), extra, tons, prices, ...(e?.indep ? { indep } : {}), ...ftKeep, ...keep }, 0);
  forceRoll = false;
}
const mk = sys => { const m = store.get('markets', sys.id) || { id: sys.id, at: Date.now(), t: now(), extra: [], tons: {}, prices: {} }; if (T().sogMarket && m.month !== month()) { m.month = month(); m.best = null; m.rerollF = 0; m.ftLots = []; m.tons = {}; m.prices = {}; } return m; };

export function bind(root, rerender) {
  root.addEventListener('input', e => { if (tradeTab === 'shop' && SU.input(e)) rerender(); });
  root.addEventListener('change', e => {
    if (tradeTab === 'shop') { if (SU.change(e)) rerender(); return; }
    const id = e.target.id;
    if (id === 't-ship') { setCurrentShip(e.target.value); const s = store.get('ships', e.target.value); if (s?.location?.hex) hereHex = s.location.hex; }
    if (id === 't-here') hereHex = e.target.value;
    if (id === 't-range') range = +e.target.value;
    if (id === 't-broker') brokerChar = e.target.value;
    if (id === 't-local') localBroker = e.target.checked;
    if (id === 't-supp') supplierBroker = +e.target.value || 0;
    if (id === 't-illegal') showIllegal = e.target.checked;
    if (id === 't-sort' || e.target.dataset.sort) sortBy = e.target.value;
    if (id === 't-all') showAll = e.target.checked;
    if (id === 't-force') forceRoll = e.target.checked;
    if (id === 't-special') special = e.target.value;
    if (id === 't-lead') leadWeeks = +e.target.value;
    if (id === 't-express') express = e.target.checked;
    rerender();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tradetab) { tradeTab = b.dataset.tradetab; ui.drawer = null; rerender(); return; }
    if (tradeTab === 'shop') { SU.click(e, rerender); return; }
    if (SH.drawerClick(e, ui, rerender)) return;
    if (b.dataset.tsub) { tradeSub = b.dataset.tsub; rerender(); return; }
    if (b.dataset.tset) { const k = b.dataset.tset, v = b.dataset.v; ui.drawer = null;
      if (k === 'here') hereHex = v; if (k === 'range') range = +v; if (k === 'broker') brokerChar = v;
      if (k === 'ship') { setCurrentShip(v); const sh = store.get('ships', v); if (sh?.location?.hex) hereHex = sh.location.hex; }
      rerender(); return; }
    const here = store.get('systems', hereHex); const ship = store.get('ships', currentShipId());
    const act = b.dataset.act;
    if (act === 'roll' && here) { rollMarket(here); rerender(); toast('Market rolled: real prices and tonnage for this visit'); }
    if (act === 'clear' && here) { store.del('markets', here.id); rerender(); }
    if (act === 'best' && here) { const m = mk(here); const r = [d10(), d10()]; m.best = r.map(x => x - 1); logRoll({ label: `${here.name}: best deals this month, 1D10 twice: ${r.join(', ')} (${r.map(x => goodName(E.tradeTable(here)[x - 1])).join(', ')})`, total: r[0] }); store.put('markets', m, 0); rollMarket(here); rerender(); }
    if (act === 'reroll' && here) { const m = mk(here); const r = [d10(), d10()]; m.best = r.map(x => x - 1); m.rerollF = (+m.rerollF || 0) + 1; logRoll({ label: `${here.name}: reroll best deals (+1 Friction on the next deal, now +${m.rerollF})`, total: r[0] }); store.put('markets', m, 0); forceRoll = true; rollMarket(here); rerender(); }
    if (act === 'ftDay' && here) ftDayRoll(here, rerender);
    if (b.dataset.frlook && here) frontierRoll(here, ship, b.dataset.frlook, !!b.dataset.frforce, rerender);
    if (b.dataset.frtake && here && ship) { const [d, i] = b.dataset.frtake.split(':'); frontierTake(here, ship, d, +i, rerender); }
    if (act === 'ftLook' && here) ftLook(here, rerender);
    if (act === 'whSell' && here) warehouseSell(here, ship, rerender);
    if (b.dataset.contracts && here) contractsDialog(here, ship, b.dataset.contracts, rerender);
    if (b.dataset.bookpax && ship) { if (ship.location?.hex !== here?.id) toast(`${ship.name} is not at ${here?.name}: fares are booked from where the ship is`); MU.bookDialog(ship, { save: (x, d) => store.put('ships', x, d), rerender, addLedger, dest: b.dataset.bookpax }); }
    if (b.dataset.forecast && here) forecast(here, b.dataset.forecast, rerender);
    if (b.dataset.ftbuy && here && ship) ftBuy(here, ship, +b.dataset.ftbuy, rerender);
    if (b.dataset.ftask && here) ftAsk(here, +b.dataset.ftask, root, rerender);
    if (b.dataset.detail) destDetail(+b.dataset.detail);
    if (b.dataset.dest) { const s = store.get('systems', b.dataset.dest); toast(`${s.name}: ${s.uwp} ${codesOf(s).join(' ')}`); }
    if (b.dataset.buy && ship && here) buyDialog(GOODS.find(g => g.d === +b.dataset.buy), here, ship, rerender);
    if (b.dataset.sell && ship && here) sellDialog(+b.dataset.sell, here, ship, rerender);
    if (b.dataset.deliver && ship) { const l = ship.cargo.lots[+b.dataset.deliver]; ship.cargo.lots.splice(+b.dataset.deliver, 1); if (l?.freight) { if (l.fee) addLedger(ship, `Freight delivered: ${l.tons} t`, l.fee, { logged: true }); LG.chronicle('freight', `Delivered ${l.tons} t of freight${l.fromName ? ` from ${l.fromName}` : ''}${l.fee ? `, paid ${cr(l.fee)}` : ''}.`, { shipId: ship.id, hex: ship.location?.hex || null, data: { tons: l.tons, pay: l.fee || 0 } }); } store.put('ships', ship, 0); rerender(); }
    if (b.dataset.bz && ship) B.shipAction(b, ship, (x, d) => store.put('ships', x, d), rerender, addLedger);
  });
}

// ---------- Deal pieces shared by the buy and sell dialogs ----------
// Friction for this deal: the world's score, plus rerolls and special orders, less holdings (never below 1), or waived
function dealFrictionHTML(here, base) {
  const o = T(); if (!o.friction) return '';
  return `<div class="small deal-friction"><b>Friction this deal</b>: <span id="df-line">${base}</span>
    <label class="check"><input type="checkbox" id="df-waive" ${here.trade?.schemeCredit === 'waive' ? 'checked' : ''}> Friction waived (a scheme pulled off; referee decision, SoG p.15)</label>
    ${o.business && B.holdingsAt(here.id).length ? '<button class="ghost" id="df-hold">Use holdings on this deal</button>' : ''}</div>`;
}
function portOpsHTML(kind, good, tons, here, ship) {
  if (!T().portOps) return '';
  const pk = good ? E.packingOf(good) : 'breakbulk';
  return `<div class="small port-ops"><b>Port operations</b> (FT p.54-66):
    <label class="inline">Packing <select id="po-pack">${Object.entries(R.FT_LOAD_RATE).map(([k, v]) => `<option value="${k}" ${k === pk ? 'selected' : ''}>${v.name} (${v.tph} t/h)</option>`).join('')}</select></label>
    <label class="inline">Terms <select id="po-terms">${R.TERMS.map(([k, t]) => `<option value="${k}" title="${esc(t)}" ${k === (kind === 'buy' ? 'FOB' : 'DEQ') ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" id="po-extra"> Extra stevedores (⅓ faster, fees ×1.5)</label><label class="check"><input type="checkbox" id="po-haz"> Hazardous</label>
    <label class="check"><input type="checkbox" id="po-clock" checked> Advance the clock by the loading time</label>
    <div id="po-line" class="muted"></div></div>`;
}
function portOpsCalc(m, kind, tons, value, here, ship) {
  if (!T().portOps) return { fees: 0, hours: 0, dm: 0, lines: [] };
  const pk = $('#po-pack', m.el).value, terms = $('#po-terms', m.el).value, extra = $('#po-extra', m.el).checked, haz = $('#po-haz', m.el).checked;
  const hours = E.loadHours(tons, pk, { hazard: haz, extra });
  const ti = E.termsIndex(terms); const def = E.termsIndex(kind === 'buy' ? 'FOB' : 'DEQ');
  const dm = kind === 'buy' ? def - ti : ti - def; // a step more favourable to the other side: DM+1 (interpretation E28)
  const payer = R.TERMS_HANDLING[terms][kind === 'buy' ? 0 : 1]; const iPay = kind === 'buy' ? payer === 'buyer' : payer === 'seller';
  const lines = []; let fees = 0;
  if (iPay && !ship.ownHandling) { const f = E.handlingFee(tons, pk, { extra }); if (f) { fees += f; lines.push(`handling ${cr(f)}`); } }
  const u = parseUWP(here.uwp) || {};
  if (ship.streamlined === false && !B.hasHighport(u.port, u.tl, here.portTraffic?.highport)) { const f = tons * R.FT_PORT_FEES.lighterage; fees += f; lines.push(`lighterage ${cr(f)} (unstreamlined, no highport)`); }
  lines.unshift(`${hours.toFixed(1)} h to ${kind === 'buy' ? 'load' : 'discharge'}`);
  if (dm) lines.push(`terms DM ${sgn(dm)}`);
  $('#po-line', m.el).textContent = lines.join(' · ');
  return { fees, hours, dm, lines, terms, pk };
}
// Trouble (SoG p.14): 1D10 against the threshold, then 1D on the world type's table
function troubleRoll(here) {
  const th = E.troubleThreshold(here, { security: B.hasHolding(here.id, 'security') ? 1 : 0 });
  const r = d10(); logRoll({ label: `${here.name}: trouble check 1D10 ≤ ${th.t}`, total: r });
  if (r > th.t) return { hit: false, r, th };
  const ty = E.sogType(here); const n = d6(); const [kind, dice, text, extra] = R.SOG_TYPES[ty].table[n - 1];
  const v = E.rollDice(dice); logRoll({ label: `${here.name}: trouble (${R.SOG_TYPES[ty].name}, 1D = ${n}): ${text}`, total: v });
  return { hit: true, r, th, n, kind, v, text, extra: extra || 0, type: ty };
}
const troubleHTML = t => !t ? '' : !t.hit ? `<p class="small pos">Trouble check: 1D10 = ${t.r}, over ${t.th.t}: no trouble.</p>`
  : `<p class="small neg"><b>Trouble</b> (1D10 = ${t.r} ≤ ${t.th.t}; ${R.SOG_TYPES[t.type].name} table, 1D = ${t.n}): ${esc(t.text)}: ${t.kind === 'delay' ? `delayed ${t.v} week${t.v === 1 ? '' : 's'}${t.extra ? `, +${t.extra} Friction` : ''}` : t.kind === 'loss' ? `${Math.min(100, t.v * 10)}% of the goods lost` : `+${t.v} Friction on this deal`}. The deal can't be backed out of now.</p>`;
function applyDelay(ship, here, weeks) {
  if (!weeks) return; ship.finance = ship.finance || {}; const ip = ship.finance.inPort = ship.finance.inPort?.hex === here.id ? ship.finance.inPort : { hex: here.id, since: now(), delayWeeks: 0, loadHours: 0, ledgerFrom: (ship.ledger || []).length };
  ip.delayWeeks = (+ip.delayWeeks || 0) + weeks;
}

function buyDialog(g, here, ship, rerender) {
  const codes = codesOf(here); const market = store.get('markets', here.id); const o = T();
  const rf = remoteFactor(here, ship);
  const free = rf ? Infinity : Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship));
  const avail = market?.tons?.[g.d];
  const baseF = o.friction ? E.friction(here).score : 0;
  const specialOrder = o.sogMarket && special !== '' && +special === g.d && !bestDeals(here, market).includes(g.d);
  const extraF = (o.sogMarket && marketMonth(market) ? +market.rerollF || 0 : 0) + (specialOrder ? 4 : 0);
  let cut = 0, shadow = false, trouble = null, total3 = null, exposed = [];
  const big = portEff(here)?.bigLotBuyDM || 0;
  let pct = market?.prices?.[g.d] || null;
  const m = modal(`Buy ${g.name}`, `
    <p>${legalTag(g, here)} ${legality(g, here).banned ? '<span class="small neg">Getting caught means fines or prison (Core p.255).</span>' : ''}</p>
    <p>Purchase roll: 3D <span id="b-mod"></span> on the Purchase column (Core p.243). ${avail != null ? `<b>${avail}</b> tons available.` : 'Tonnage not rolled yet.'} ${rf ? 'Goes to the warehouse.' : `${free} tons free in the hold.`}${big ? ` Trade nexus: DM${big} on the purchase roll for lots over 100 tons; set Tons before rolling.` : ''}</p>
    ${dealFrictionHTML(here, '')}
    <div id="b-price">${pct ? `<p>Price offered: <b>${pct}%</b> = ${cr(g.price * pct / 100)}/t</p>` : `<button class="primary" id="b-roll">Roll purchase price</button>`}</div>
    <div class="grid2"><label>Tons<input id="b-tons" type="number" inputmode="numeric" min="1" value="${Math.min(free, avail ?? free) || 0}"></label>
    <label>Price per ton (Cr)<input id="b-ppt" type="number" inputmode="numeric" value="${pct ? Math.round(g.price * pct / 100) : ''}"></label></div>
    ${portOpsHTML('buy', g, 0, here, ship)}
    <div id="b-trouble"></div>
    ${avail != null ? `<label class="check"><input type="checkbox" id="b-over"> Referee: allow more than the supplier has (${avail} t)</label>` : ''}
    <p id="b-total"></p>
    <div class="row end">${o.trouble ? '<button id="b-agree">Agree, then check for trouble</button>' : ''}<button class="primary" id="b-ok" ${o.trouble ? 'hidden' : ''}>Buy and load</button></div>`, { onClose: () => { if (trouble && !done) { toast('The deal went ahead: trouble was already rolled'); finish(true); } } });
  let done = false;
  const fScore = () => { if (!o.friction) return 0; if ($('#df-waive', m.el)?.checked) return 0; if (shadow) return 1; const raw = baseF + extraF + (trouble?.kind === 'friction' ? trouble.v : 0) + (trouble?.extra || 0); return Math.max(Math.min(raw, 1), raw - cut); };
  const fDelta = () => o.friction ? E.frictionDM(fScore(), o) - E.frictionDM(baseF, o) : 0;
  const curMod = () => buyMod(g, codes, here, market) + fDelta() + (po?.dm || 0) + badNameDM(here);
  let po = null;
  const total = () => {
    const t = +$('#b-tons', m.el).value || 0, p = +$('#b-ppt', m.el).value || 0;
    po = portOpsCalc(m, 'buy', t, t * p, here, ship);
    if (o.friction) $('#df-line', m.el).textContent = `${fScore()}${extraF ? ` (world ${baseF} + ${extraF} from rerolls and special orders)` : ''}${cut ? `, holdings −${cut}` : ''} → DM ${sgn(E.frictionDM(fScore(), o))}`;
    $('#b-mod', m.el).textContent = sgn(curMod());
    if (total3 != null) { pct = purchasePct(total3 + curMod()); $('#b-ppt', m.el).value = Math.round(g.price * pct / 100); }
    const p2 = +$('#b-ppt', m.el).value || 0;
    const f = localBroker ? t * p2 * 0.1 : 0;
    $('#b-total', m.el).innerHTML = `Total ${B.fmtMoney(t * p2 + f + po.fees, here)}${f ? ` including broker fee ${cr(f)}` : ''}${po.fees ? ` and port fees ${cr(po.fees)}` : ''} · funds after: ${cr((+ship.finance?.funds || 0) - t * p2 - f - po.fees)}`;
    return [t, p2, f];
  };
  m.el.addEventListener('input', total); m.el.addEventListener('change', total); total();
  const finish = (forced = false) => {
    const [t0, p, f] = total(); let t = t0;
    if (!t || !p) { if (!forced) toast('Enter tons and a price'); return; }
    if (!rf && t > free) { toast(`Only ${free} tons free in the hold`); return; }
    if (avail != null && t > avail && !$('#b-over', m.el)?.checked) { toast(`The supplier only has ${avail} tons (tick the referee box to allow more)`); return; }
    const cost = t * p + f + po.fees;
    if (!cargoMoney(ship, here, -cost, `Bought ${t}t ${g.name} on ${here.name}`)) { toast(currencyOf(here) ? `Not enough ${currencyOf(here).name}: change money on the Ship tab first` : `Not enough ship funds (${cr(ship.finance?.funds)}). Update funds on the Ship tab.`); return; }
    if (trouble?.kind === 'loss') t = Math.max(0, Math.round(t * (1 - Math.min(100, trouble.v * 10) / 100)));
    if (trouble?.kind === 'delay') applyDelay(ship, here, trouble.v);
    if (po.hours) { const ip = ship.finance.inPort; if (ip?.hex === here.id) ip.loadHours = (+ip.loadHours || 0) + po.hours; if ($('#po-clock', m.el)?.checked) advance(po.hours, `Loading ${g.name}`); }
    const lot = { good: g.name, tons: t, paid: Math.round(p + (f + po.fees) / Math.max(1, t0)), from: here.id, fromName: here.name, at: Date.now(), ...(po.terms ? { terms: po.terms, packing: po.pk } : {}) };
    if (rf) { const bz = B.bizAt(here.id); (bz.warehouse = bz.warehouse || []).push({ good: g.name, tons: t, paid: lot.paid, at: now() }); store.put('business', bz, 0); }
    else if (t) { ship.cargo = ship.cargo || { cap: 0, lots: [] }; ship.cargo.lots.push(lot); }
    const mk2 = store.get('markets', here.id); if (mk2?.tons?.[g.d] != null) { mk2.tons[g.d] = Math.max(0, mk2.tons[g.d] - t0); } if (mk2) { mk2.rerollF = 0; store.put('markets', mk2, 0); }
    if (here.trade?.schemeCredit === 'waive' && $('#df-waive', m.el)?.checked) { delete here.trade.schemeCredit; store.put('systems', here, 0); }
    B.applyExposures(here, exposed);
    if (+special === g.d) special = '';
    store.put('ships', ship, 0); done = true; m.close(); rerender(); toast(`${t} tons of ${g.name} ${rf ? 'in the warehouse' : 'loaded'}`);
  };
  m.el.addEventListener('click', e => {
    if (e.target.id === 'b-roll') {
      const md = curMod() + (big && (+$('#b-tons', m.el).value || 0) > 100 ? big : 0);
      const d = nd(3); total3 = sum(d) + (md - curMod()); pct = purchasePct(sum(d) + md);
      $('#b-price', m.el).innerHTML = `<div class="result"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${pct}%</div><div class="small muted">3D ${sum(d)} ${sgn(md)} = ${sum(d) + md}</div></div></div>`;
      $('#b-ppt', m.el).value = Math.round(g.price * pct / 100); total();
      logRoll({ label: `Purchase ${g.name}`, total: sum(d) + md, dice: d });
      const mk2 = store.get('markets', here.id); if (mk2) { mk2.prices[g.d] = pct; store.put('markets', mk2, 0); }
    }
    if (e.target.id === 'df-hold') { const h = B.holdingsForDeal(here); cut = h.cut; shadow = !!h.shadow; exposed = h.exposed; e.target.disabled = true; toast(h.lines.join('; ') || 'No holdings apply'); if (h.collapsed) { B.applyExposures(here, exposed); toast('The deal collapses'); m.close(); rerender(); return; } total(); }
    if (e.target.id === 'b-agree') {
      if (!(+$('#b-ppt', m.el).value)) { toast('Roll or enter a price first'); return; }
      trouble = troubleRoll(here);
      if (trouble.hit && here.trade?.schemeCredit === 'trouble') { $('#b-trouble', m.el).innerHTML = troubleHTML(trouble) + '<button class="ghost" id="b-cancelT">Use the scheme credit to cancel it</button>'; }
      else $('#b-trouble', m.el).innerHTML = troubleHTML(trouble);
      e.target.hidden = true; $('#b-ok', m.el).hidden = false; total();
    }
    if (e.target.id === 'b-cancelT') { trouble = { hit: false, r: trouble.r, th: trouble.th }; delete here.trade.schemeCredit; store.put('systems', here, 0); $('#b-trouble', m.el).innerHTML = '<p class="small pos">Trouble cancelled by the scheme.</p>'; total(); }
    if (e.target.id === 'b-ok') finish();
  });
}

function sellDialog(i, here, ship, rerender) {
  const lot = ship.cargo.lots[i]; const o = T();
  if (lot.type === 'ft') return ftSell(i, here, ship, rerender);
  const g = GOODS.find(x => x.name === lot.good); const codes = codesOf(here);
  if (lot.from === here.id) toast('Selling on the world you bought from usually loses money');
  const baseF = o.friction ? E.friction(here).score : 0;
  let cut = 0, shadow = false, trouble = null, total3 = null, exposed = [], done = false, po = null;
  const dutyPct = o.portOps && !o.friction ? d6() : 0; // customs 1D% when Friction is off (FT p.65, interpretation E27)
  const m = modal(`Sell ${lot.tons}t of ${g.name}`, `
    <p>Sale roll: 3D <span id="s-mod"></span> on the Sale column (Core p.243). You paid ${cr(lot.paid)}/t. If you refuse the offer, find another buyer or wait a month.</p>
    ${dealFrictionHTML(here, '')}
    <div id="s-price"><button class="primary" id="s-roll">Roll sale price</button></div>
    <label>Price per ton (Cr)<input id="s-ppt" type="number" inputmode="numeric"></label>
    ${portOpsHTML('sell', g, lot.tons, here, ship)}
    <div id="s-trouble"></div>
    <p id="s-total"></p><div class="row end">${o.trouble ? '<button id="s-agree">Agree, then check for trouble</button>' : ''}<button class="primary" id="s-ok" ${o.trouble ? 'hidden' : ''}>Sell</button></div>`, { onClose: () => { if (trouble && !done) { toast('The deal went ahead: trouble was already rolled'); finish(true); } } });
  const fScore = () => { if (!o.friction) return 0; if ($('#df-waive', m.el)?.checked) return 0; if (shadow) return 1; const raw = baseF + (trouble?.kind === 'friction' ? trouble.v : 0) + (trouble?.extra || 0); return Math.max(Math.min(raw, 1), raw - cut); };
  const curMod = () => sellMod(g, codes, here) + (o.friction ? E.frictionDM(fScore(), o) - E.frictionDM(baseF, o) : 0) + (po?.dm || 0) + badNameDM(here);
  const lossPct = () => (trouble?.kind === 'loss' ? Math.min(100, trouble.v * 10) : 0);
  const total = () => {
    po = portOpsCalc(m, 'sell', lot.tons, 0, here, ship);
    if (o.friction) $('#df-line', m.el).textContent = `${fScore()}${cut ? ` (holdings −${cut})` : ''} → DM ${sgn(E.frictionDM(fScore(), o))}`;
    $('#s-mod', m.el).textContent = sgn(curMod());
    if (total3 != null) $('#s-ppt', m.el).value = Math.round(g.price * salePct(total3 + curMod()) / 100);
    const p = +$('#s-ppt', m.el).value || 0; const tons = lot.tons * (1 - lossPct() / 100);
    const gross = p * tons, f = localBroker ? gross * 0.1 : 0;
    const duty = o.portOps && !o.friction ? gross * (dutyPct || 0) / 100 : 0;
    $('#s-total', m.el).innerHTML = p ? `Gross ${B.fmtMoney(gross, here)}${lossPct() ? ` (${lossPct()}% of the goods lost)` : ''}${f ? `, broker fee ${cr(f)}` : ''}${po.fees ? `, port fees ${cr(po.fees)}` : ''}${duty ? `, customs duty ${dutyPct}% ${cr(duty)} (FT p.65)` : ''} · profit ${cr(gross - f - po.fees - duty - lot.paid * lot.tons)}` : '';
    return [p, gross, f, duty];
  };
  m.el.addEventListener('input', total); m.el.addEventListener('change', total); total();
  const finish = () => {
    const [p, gross, f, duty] = total(); if (!p) { toast('Roll or enter a price'); return; }
    const net = gross - f - po.fees - duty;
    if (trouble?.kind === 'delay') applyDelay(ship, here, trouble.v);
    if (po.hours) { const ip = ship.finance.inPort; if (ip?.hex === here.id) ip.loadHours = (+ip.loadHours || 0) + po.hours; if ($('#po-clock', m.el)?.checked) advance(po.hours, `Discharging ${g.name}`); }
    ship.cargo.lots.splice(i, 1);
    cargoMoney(ship, here, net, `Sold ${lot.tons}t ${g.name} on ${here.name}`);
    const shares = B.payShares(ship, net - lot.paid * lot.tons, addLedger);
    if (here.trade?.schemeCredit === 'waive' && $('#df-waive', m.el)?.checked) { delete here.trade.schemeCredit; store.put('systems', here, 0); }
    B.applyExposures(here, exposed);
    store.put('ships', ship, 0); done = true; m.close(); rerender(); toast(`Sold for ${cr(net)}${shares.length ? `; crew shares ${shares.join(', ')}` : ''}`);
  };
  m.el.addEventListener('click', e => {
    if (e.target.id === 's-roll') { const d = nd(3); total3 = sum(d); const mod = curMod(); const pct = salePct(sum(d) + mod); $('#s-price', m.el).innerHTML = `<div class="result"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${pct}%</div><div class="small muted">3D ${sum(d)} ${sgn(mod)} = ${sum(d) + mod}</div></div></div>`; $('#s-ppt', m.el).value = Math.round(g.price * pct / 100); total(); logRoll({ label: `Sell ${g.name}`, total: sum(d) + mod, dice: d }); }
    if (e.target.id === 'df-hold') { const h = B.holdingsForDeal(here); cut = h.cut; shadow = !!h.shadow; exposed = h.exposed; e.target.disabled = true; toast(h.lines.join('; ') || 'No holdings apply'); if (h.collapsed) { B.applyExposures(here, exposed); toast('The deal collapses'); m.close(); rerender(); return; } total(); }
    if (e.target.id === 's-agree') { if (!(+$('#s-ppt', m.el).value)) { toast('Roll or enter a price first'); return; } trouble = troubleRoll(here); $('#s-trouble', m.el).innerHTML = troubleHTML(trouble) + (trouble.hit && here.trade?.schemeCredit === 'trouble' ? '<button class="ghost" id="s-cancelT">Use the scheme credit to cancel it</button>' : ''); e.target.hidden = true; $('#s-ok', m.el).hidden = false; total(); }
    if (e.target.id === 's-cancelT') { trouble = { hit: false, r: trouble.r, th: trouble.th }; delete here.trade.schemeCredit; store.put('systems', here, 0); $('#s-trouble', m.el).innerHTML = '<p class="small pos">Trouble cancelled by the scheme.</p>'; total(); }
    if (e.target.id === 's-ok') finish();
  });
}

// ---------- Far Trader traffic actions ----------
function ftDayRoll(here, rerender) {
  const m = mk(here); const day = Math.floor(E.daysOf(now())); const dest = {};
  for (const p of ftDests(here)) dest[p.s.id] = { tons: sum(nd(2)) * Math.max(0, Math.round(p.btn)), pax: [0, 1, 2].map(() => Math.max(0, d6() - 1) * Math.max(0, Math.round(p.pbtn))) };
  m.ftDay = { day, dest }; store.put('markets', m, 0);
  logRoll({ label: `${here.name}: today's traffic (FT p.19)`, total: Object.values(dest).reduce((t, x) => t + x.tons, 0) }); rerender();
}
async function frontierRoll(here, ship, destHex, force, rerender) {
  const l = TF.frontierLinks(here).find(x => x.dest.id === destHex); if (!l) return;
  if (TF.frontierFind(here.id, destHex) && !force) { toast('Already searched this week'); return; }
  if (force && !(await confirmBox(`Search again for freight and passengers bound for ${l.dest.name}? This replaces this week's finds (referee decision).`, 'Search again'))) return;
  const adv = !l.inbound && ship ? Math.min(R.ADVERT_FRONTIER_CAP, E.advertDM(ship.adverts, here.id, now(), R.ADVERT_FRONTIER_CAP)) : 0;
  const res = TF.rollFrontier(l.wtnOf, adv);
  TF.saveFrontier(here.id, destHex, res);
  logRoll({ label: `${here.name}: frontier traffic for ${l.dest.name}, 1D < ${res.target.toFixed(1)}: freight ${res.fRolls.join(', ')} → ${res.lots.length} lot${res.lots.length === 1 ? '' : 's'}; passengers ${res.pRolls.join(', ')} → ${res.pax} (FT p.37)`, total: res.lots.length });
  LG.chronicle('freight', `Frontier search on ${here.name} for ${l.dest.name}: ${res.lots.length ? res.lots.map(x => x.tons + ' t').join(', ') + ' of freight' : 'no freight'}, ${res.pax} passenger${res.pax === 1 ? '' : 's'}.`, { shipId: ship?.id || null, hex: here.id, data: { dest: destHex, lots: res.lots.map(x => x.tons), pax: res.pax } });
  rerender(); toast(`${res.lots.length} freight lot${res.lots.length === 1 ? '' : 's'} and ${res.pax} passenger${res.pax === 1 ? '' : 's'} found`);
}
function frontierTake(here, ship, destHex, i, rerender) {
  const l = TF.frontierLinks(here).find(x => x.dest.id === destHex); const f = TF.frontierFind(here.id, destHex); const lot = f?.lots?.[i];
  if (!l || !lot || (f.taken || []).includes(i)) return;
  const free = Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship)); if (lot.tons > free) { toast(`Only ${free} tons free`); return; }
  const fee = Math.round(lot.tons * E.coreFreight(l.pc));
  ship.cargo = ship.cargo || { cap: 0, lots: [] };
  ship.cargo.lots.push({ good: `Freight for ${l.dest.name}`, tons: lot.tons, paid: 0, freight: true, dest: destHex, fee, from: here.id, fromName: here.name, at: Date.now(), frontier: true, ...(T().portOps ? { terms: 'CIF', packing: 'container' } : {}) });
  TF.takeFrontierLot(here.id, destHex, i); store.put('ships', ship, 0);
  LG.chronicle('freight', `Loaded ${lot.tons} t of frontier freight for ${l.dest.name}, ${cr(fee)} on delivery.`, { shipId: ship.id, hex: here.id, data: { tons: lot.tons, dest: destHex, pay: fee } });
  rerender(); toast(`${lot.tons} t loaded for ${l.dest.name}`);
}
function contractsDialog(here, ship, destHex, rerender) {
  const p = ftDests(here).find(x => x.s.id === destHex); if (!p) return;
  const market = mk(here); const st = seriesFor(here, p, market); const wk = E.weekIndex(now());
  market.series = { ...(market.series || {}), [destHex]: st }; store.put('markets', market, 0);
  const lots = E.weeklyLots(st.freight, `lots:${here.id}:${destHex}:${wk}`);
  const taken = market.taken?.[`${destHex}:${wk}`] || [];
  const rate = st.rate * E.freightRateMult(leadWeeks, p.pc, express) * (shipJ3(p) ? E.j3Premium(p.pc) : 1);
  const m = modal(`Freight to ${p.s.name} this week`, `<p>${lots.length} lots, ${Math.round(st.freight)} tons, at ${cr(rate)} a ton (${leadWeeks ? `booked ${leadWeeks} weeks ahead` : 'tramp'}${express ? ', express' : ''}). Lots are 4D−4 tons (FT p.25).${leadWeeks ? ` Booked ${leadWeeks} weeks ahead: a lot you take is held for ${esc(ship?.name || 'the ship')} and loads on ${stampStr(addHours(now(), leadWeeks * 168))}. The space is kept free for it, and leaving this port before then breaks the contract.` : ''}</p>
    <table class="small"><tbody>${lots.slice(0, 40).map((l, i) => `<tr><td>${l.tons} t</td><td>${l.special ? `<span class="tag warn">${esc(R.SPECIAL_HANDLING.find(x => x[0] === l.special)[1])}: DM${R.SPECIAL_HANDLING.find(x => x[0] === l.special)[2]} on handling checks (house)</span>` : ''}</td><td>${cr(l.tons * rate)}</td><td>${taken.includes(i) ? 'taken' : ship ? `<button data-take="${i}">Take</button>` : ''}</td></tr>`).join('') || '<tr><td>No freight this week.</td></tr>'}</tbody></table>${lots.length > 40 ? `<p class="small muted">…and ${lots.length - 40} more lots (${lots.slice(40).reduce((t, l) => t + l.tons, 0)} tons). Volume swings widely week to week (FT p.35).</p>` : ''}`);
  m.el.addEventListener('click', e => {
    const i = e.target.dataset.take; if (i == null) return; const l = lots[+i];
    const free = Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship)); if (l.tons > free) { toast(`Only ${free} tons free`); return; }
    const due = leadWeeks ? addHours(now(), leadWeeks * 168) : null;
    LG.chronicle('freight', due ? `Booked ${l.tons} t of freight for ${p.s.name} ${leadWeeks} weeks ahead: it loads on ${stampStr(due)}, ${cr(Math.round(l.tons * rate))} on delivery. Leaving before then breaks the contract.` : `Loaded ${l.tons} t of freight for ${p.s.name}, ${cr(Math.round(l.tons * rate))} on delivery.`, { shipId: ship.id, hex: here.id, data: { tons: l.tons, dest: destHex, pay: Math.round(l.tons * rate) } });
    ship.cargo.lots.push({ good: `Freight for ${p.s.name}`, tons: l.tons, paid: 0, freight: true, dest: destHex, fee: Math.round(l.tons * rate), special: l.special || undefined, from: here.id, fromName: here.name, at: Date.now(), ...(due ? { departs: due } : {}), ...(T().portOps ? { terms: 'CIF', packing: 'container' } : {}) });
    const mk2 = mk(here); mk2.taken = { ...(mk2.taken || {}), [`${destHex}:${wk}`]: [...taken, +i] }; taken.push(+i); store.put('markets', mk2, 0); store.put('ships', ship, 0);
    e.target.replaceWith('taken'); rerender();
  });
}
function forecast(here, destHex, rerender) {
  const p = ftDests(here).find(x => x.s.id === destHex); if (!p) return;
  const ch = brokerChar && store.get('chars', brokerChar); if (!ch) { toast('Choose a negotiator to make the forecast'); return; }
  const main = T().routes && routeInfo().classes.get(here.id) === 'main';
  const sk = main ? 'Broker' : 'Streetwise', tgt = main ? 8 : 10; // interpretation E13
  const market = mk(here); const st = seriesFor(here, p, market); const avg = TF.avgFor(p); const wk = E.weekIndex(now());
  const next = E.seriesAt(st, avg, wk + 1, `${here.id}:${destHex}`);
  const dm = skillLevel(ch, sk).level + charDM(+ch.chars?.INT || 0);
  const d = nd(2); const total = sum(d) + dm; const effect = total - tgt; // rolled out of sight (FT p.31)
  const vol = R.SERIES.rate.vol * avg.rate; let low, high;
  if (effect >= 0) { const err = Math.max(0, 4 - effect) * vol; low = next.rate - err; high = next.rate + err; }
  else if (effect > -6) { const fake = next.rate + (sum(nd(4)) - 14) * vol * 2; low = fake - vol * 2; high = fake + vol * 2; }
  else { low = high = next.rate * (Math.random() < 0.5 ? 0.8 : 1.2); }
  market.forecasts = [...(market.forecasts || []).filter(f => f.week >= wk - 4), { dest: destHex, week: wk + 1, low: Math.max(0, Math.round(low)), high: Math.round(high), total, effect, actual: Math.round(next.rate), by: ch.name, check: `${sk} (INT) ${tgt}+` }];
  store.put('markets', market, 0);
  toast(`${ch.name} forecasts the freight rate to ${p.s.name} for next week. The roll stays hidden until then (FT p.31).`); rerender();
}

// ---------- Far Trader speculative lots ----------
function ftLook(here, rerender) {
  const ch = brokerChar && store.get('chars', brokerChar); const u = parseUWP(here.uwp);
  const market = mk(here); const first = !market.ftLooked || market.ftLooked !== month();
  const w = E.wtn(u).wtn; const capital = E.isCapital(here, 'sub') || E.isCapital(here, 'sector');
  const dm = (ch ? skillLevel(ch, 'Broker').level + charDM(+ch.chars?.INT || 0) : -3) - Math.floor(w) + (first ? 1 : 0) + (capital ? 2 : 0);
  const r = quickCheck(`${here.name}: locate speculative lots, Broker (INT) 8+ (−WTN ${Math.floor(w)}${first ? ', first try +1' : ''}${capital ? ', capital +2' : ''}; FT p.36, halved, interpretation E13)`, dm, 8);
  market.ftLooked = month();
  let n = 0, odm = 0; const out = [];
  if (r.effect <= -6) out.push('Swindled: a lot that looks good but will sell disastrously');
  else if (r.effect >= 8) { n = 2; odm = -2; } else if (r.effect >= 6) { n = 1; odm = -1; } else if (r.effect >= 0) n = 1;
  const make = (dmO, swindle) => { const op = E.originPrice(sum(nd(3)) + dmO); const risk = E.riskOf(sum(nd(3))); const [, name, dice] = E.lotSizeOf(sum(nd(3))); const tons = Math.max(1, sum(nd(dice)) - dice); const k = E.FT_GOOD_KEYS[Math.floor(Math.random() * E.FT_GOOD_KEYS.length)]; return { code: String(k).padStart(3, '0'), name: R.FT_GOODS[k], origin: op, risk, size: name, tons, affinity: E.affinityOf(sum(nd(3))), ...(swindle ? { swindle: true } : {}) }; };
  if (r.effect <= -6) market.ftLots = [...(market.ftLots || []), make(0, true)];
  for (let i = 0; i < n; i++) market.ftLots = [...(market.ftLots || []), make(odm)];
  store.put('markets', market, 0);
  modal('Speculative lots', resultHTML(r, r.effect <= -6 ? 'Swindled (the lot is listed, but will fail on sale)' : n ? `${n} lot${n > 1 ? 's' : ''} found${odm ? `, DM${odm} on the origin price roll` : ''}` : 'No lots found.') + '<p class="small muted">30 minutes for a lead, a day for the deal (FT p.36).</p>');
  rerender();
}
async function ftAsk(here, i, root, rerender) {
  const market = mk(here); const l = market.ftLots?.[i]; if (!l) return; const out = root.querySelector(`#ftask-${i}`); if (out) out.innerHTML = '<p class="muted">Asking Claude…</p>';
  try {
    const txt = await askClaude(`In two or three sentences, describe a specific speculative cargo lot a Mongoose Traveller 2nd edition trading crew is offered on ${here.name} (UWP ${here.uwp}). Far Trader category ${l.code} "${l.name}", ${l.tons} tons at Cr${l.origin} a ton, ${l.risk} risk, sells best on ${l.affinity.join(', ') || 'any'} worlds. Say what exactly it is, who is selling it and one detail that makes it memorable. Third Imperium terms.`, x => { if (out) out.innerHTML = claudeHTML(x); });
    l.desc = txt; store.put('markets', market, 0);
  } catch (err) { if (out) out.innerHTML = `<p class="muted">${esc(err?.message || 'Ask Claude is not available here.')}</p>`; }
}
function ftBuy(here, ship, i, rerender) {
  const market = mk(here); const l = market.ftLots[i]; const free = Math.max(0, (+ship.cargo?.cap || 0) - cargoUsed(ship));
  if (l.tons > free) { toast(`Only ${free} tons free`); return; }
  if (!cargoMoney(ship, here, -l.origin * l.tons, `Bought ${l.tons}t ${l.name} on ${here.name} (FT lot)`)) { toast('Not enough funds'); return; }
  ship.cargo.lots.push({ good: l.name, code: l.code, tons: l.tons, paid: l.origin, origin: l.origin, risk: l.risk, affinity: l.affinity, type: 'ft', swindle: l.swindle || undefined, desc: l.desc || undefined, from: here.id, fromName: here.name, at: Date.now() });
  market.ftLots.splice(i, 1); store.put('markets', market, 0); store.put('ships', ship, 0); rerender();
}
function ftSell(i, here, ship, rerender) {
  const lot = ship.cargo.lots[i]; const origin = store.get('systems', lot.from); const o = T();
  const ch = brokerChar && store.get('chars', brokerChar); const bl = ch ? skillLevel(ch, 'Broker').level : -3;
  const w = E.wtn(parseUWP(here.uwp)).wtn; const pc = origin ? (E.paths(origin.id, store.all('systems').filter(s => parseUWP(s.uwp)), { ...routeOpts(), range: 60 }).get(here.id)?.d ?? hexDist(origin.id, here.id)) : 1;
  const bt = origin ? E.btn(origin, here, pc)?.btn || 0 : 0; const codes = codesOf(here);
  const parts = [[bl >= 3 ? 2 : bl >= 1 ? 1 : 0, 'Broker'], [w > 5 ? 2 : w > 4 ? 1 : 0, 'destination WTN'], [bt >= 8 ? -4 : 0, 'BTN 8+'], [Math.floor(E.distMod(pc)), 'distance'], [lot.affinity?.some(c => codes.includes(c)) ? 1 : 0, 'affinity'], [frictionDMOf(here), 'Friction']].filter(x => x[0]);
  const dm = parts.reduce((t, x) => t + x[0], 0);
  const d = nd(3); const r = lot.swindle ? -99 : sum(d) + dm; const re = E.reaction(r, lot.risk);
  logRoll({ label: `Sell ${lot.name || lot.good} (FT reaction, ${lot.risk} risk): 3D ${sum(d)} ${sgn(dm)}${lot.swindle ? ' (swindled)' : ''}`, total: r, dice: d });
  const price = Math.round(lot.origin * re.pct / 100);
  const m = modal(`Sell ${lot.tons}t of ${lot.good}`, `<div class="result"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${re.pct}%</div><div>${esc(re.name)}${lot.swindle ? ' (swindled)' : ''}</div><div class="small muted">3D ${sum(d)} ${parts.map(([v, k]) => `${k} ${sgn(v)}`).join(', ')} (FT p.39; Broker 1+ +1, 3+ +2, house)</div></div></div>
    <p>Offer ${cr(price)} a ton, ${cr(price * lot.tons)} in all (paid ${cr(lot.paid * lot.tons)}). Refusing means waiting at least a month for a better buyer.</p><div class="row end"><button class="primary" id="fs-ok">Accept</button></div>`);
  $('#fs-ok', m.el).onclick = () => { ship.cargo.lots.splice(i, 1); cargoMoney(ship, here, price * lot.tons, `Sold ${lot.tons}t ${lot.good} on ${here.name} (FT lot)`); B.payShares(ship, (price - lot.paid) * lot.tons, addLedger); store.put('ships', ship, 0); m.close(); rerender(); };
}
function warehouseSell(here, ship, rerender) {
  const bz = B.bizAt(here.id); const w = bz?.warehouse || []; if (!w.length) return;
  const m = modal(`Sell from the warehouse on ${here.name}`, `<p>The factor sells at a Core sale roll with their Broker (Suns of Gold p.30).</p>${w.map((x, i) => `<p>${esc(x.good)} ${x.tons} t <button data-wh="${i}">Roll a sale</button></p>`).join('')}<div id="wh-out"></div>`);
  m.el.addEventListener('click', e => {
    const i = e.target.dataset.wh; if (i == null) return; const x = w[+i]; const g = GOODS.find(y => y.name === x.good); if (!g) return;
    const d = nd(3); const mod = sellMod(g, codesOf(here), here); const pct = salePct(sum(d) + mod); const gross = Math.round(g.price * pct / 100 * x.tons);
    logRoll({ label: `Factor sells ${x.good} on ${here.name}`, total: sum(d) + mod, dice: d });
    cargoMoney(ship, here, gross, `Factor sold ${x.tons}t ${x.good} on ${here.name}`); w.splice(+i, 1); store.put('business', bz, 0); store.put('ships', ship, 0);
    $('#wh-out', m.el).innerHTML = `<p>Sold at ${pct}% for ${cr(gross)}.</p>`; rerender();
  });
}
