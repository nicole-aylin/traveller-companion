// Business, money and port time (spec 11 §7, §8, §10, §11): payments in local currency, factors and warehouses,
// holdings in deals, crew shares, loans, transfers, stocks, adverts. Used by the Trade view and the Ship screen.
import * as store from './store.js';
import { parseUWP, charDM } from './rules.js';
import { nd, sum, d6 } from './dice.js';
import { $, esc, sgn, cr, modal, toast, logRoll, quickCheck, resultHTML, skillLevel, confirmBox } from './ui.js';
import { now, advance } from './campaign.js';
import { stampStr, addHours, hoursBetween, stampCmp } from './travel.js';
import { withSeed } from './rng.js';
import * as E from './econ.js';
import * as R from './econ-rules.js';
import { tradeOpts } from './tradeopts.js';
import { currencyOf, rateOf } from './econ-ui.js';
import { routeInfo, routeOpts, hexDist } from './routes.js';
import { hasHighport } from './ports.js';

const sys = h => store.get('systems', h);
const chDM = (ch, k) => charDM(Math.max(0, (+ch?.chars?.[k] || 0) - (+ch?.dmg?.[k] || 0)));

// ---------- §8 Money in local currency ----------
export const balanceKey = s => currencyOf(s)?.key || null;
export function fmtMoney(imp, s) {
  const cur = currencyOf(s); if (!cur) return cr(imp);
  return `${cr(imp)} <span class="muted">(${esc(cur.name)} ${Math.round(imp * rateOf(cur).localPerImp).toLocaleString()})</span>`;
}
// Pay (amount < 0) or receive (amount > 0) Imperial-equivalent money on world s. Returns false if the balance is short.
export function money(ship, s, impAmount, desc, addLedger) {
  const cur = currencyOf(s);
  if (!cur) { if (impAmount < 0 && -impAmount > (+ship.finance?.funds || 0) + 1e-6) return false; addLedger(ship, desc, impAmount); return true; }
  const local = Math.round(impAmount * rateOf(cur).localPerImp);
  const b = ship.finance.balances = ship.finance.balances || {};
  if (local < 0 && -local > (+b[cur.key] || 0)) return false;
  b[cur.key] = (+b[cur.key] || 0) + local;
  (ship.ledger = ship.ledger || []).push({ at: Date.now(), t: now(), desc: `${desc} (${cur.name} ${local.toLocaleString()})`, amount: 0, cur: cur.key, local });
  return true;
}
export function balancesHTML(ship) {
  const o = tradeOpts(); if (o.currency !== 'local') return '';
  const b = ship.finance?.balances || {}; const here = sys(ship.location?.hex || '');
  const cur = here ? currencyOf(here) : null;
  return `<div class="balances small"><b>Local balances</b> (Far Trader p.46-48): ${Object.entries(b).map(([k, v]) => `${esc(k.replace('alleg:', ''))} ${Math.round(v).toLocaleString()}`).join(' · ') || 'none'}
    ${cur ? `<div class="row wrap"><label class="inline">Change <input id="fx-amt" class="short" type="number" min="0"> Imperial credits</label>
      <button data-bz="fxIn">into ${esc(cur.name)}</button><button data-bz="fxOut">back to Imperial</button>
      <label class="inline"><select id="fx-where"><option value="bank">at a bank (1D% fee)</option><option value="changer">with a money-changer (2D × 5%)</option></select></label></div>
      <p class="muted">${esc(cur.name)}: ${(+rateOf(cur).localPerImp).toFixed(2)} local per Imperial credit. Money-changers handle a few thousand credits a visit unless the world is on a Main or Feeder route (interpretation E21).</p>` : ''}</div>`;
}

// ---------- §7 Business records ----------
export const bizAt = hex => store.get('business', hex);
export function factorOf(hex) {
  const b = bizAt(hex); if (!b?.factor) return null;
  if (typeof b.factor === 'string') { const ch = store.get('chars', b.factor); return ch ? { name: ch.name, broker: skillLevel(ch, 'Broker').level, ch } : null; }
  return { name: b.factor.name || 'Factor', broker: +b.factor.broker || 0 };
}
export const holdingsAt = hex => bizAt(hex)?.holdings || [];
export const hasHolding = (hex, key) => holdingsAt(hex).find(h => h.key === key);
export const marketMult = hex => { const h = hasHolding(hex, 'market'); return h ? (h.level === 'major' ? 4 : 2) : 1; };
// Friction reductions holdings give a deal; rolls go to the log. Returns {cut, lines, collapsed}.
export function holdingsForDeal(s) {
  const out = { cut: 0, lines: [], collapsed: false, exposed: [] };
  if (!tradeOpts().business) return out;
  const hs = holdingsAt(s.id); const f = factorOf(s.id); const fch = f?.ch;
  for (const h of hs) {
    const n = h.level === 'major' ? 2 : 1;
    if (h.key === 'bribery') {
      const r = quickCheck(`${s.name}: bribery ring, factor's Streetwise (INT) 8+`, (fch ? skillLevel(fch, 'Streetwise').level + chDM(fch, 'INT') : (f?.broker || 0)), 8);
      if (r.dice?.length === 2 && sum(r.dice) === 2) { out.lines.push('Bribery ring discovered and destroyed: Friction +1 on this world'); out.exposed.push({ key: 'bribery', adj: 1 }); }
      else if (r.success) { out.cut += n; out.lines.push(`Bribery ring −${n}`); } else out.lines.push('Bribery ring: no help this time');
    }
    if (h.key === 'friendship') { const r = quickCheck(`${s.name}: friendship society, Diplomat (SOC) 9+`, fch ? skillLevel(fch, 'Diplomat').level + chDM(fch, 'SOC') : 0, 9); if (r.success) { out.cut += n; out.lines.push(`Friendship society −${n}`); } else out.lines.push('Friendship society: no help'); }
    if (h.key === 'special') { out.cut += n; out.lines.push(`Special services −${n}`); }
    if (h.key === 'medical' && h.level === 'major') { out.cut += 1; out.lines.push('Medical service −1'); }
    if (h.key === 'disavowed') {
      const d = nd(2); logRoll({ label: `${s.name}: disavowed ops exposure, 2D (a 2 exposes it)`, total: sum(d), dice: d });
      if (sum(d) === 2) { out.collapsed = true; out.lines.push('Disavowed ops exposed: the deal collapses and the holding is lost'); out.exposed.push({ key: 'disavowed', adj: n }); }
      else { out.cut += n; out.lines.push(`Disavowed ops −${n}`); }
    }
    if (h.key === 'shadow') { out.shadow = true; out.lines.push('Shadow government: Friction 1'); }
  }
  return out;
}
export function applyExposures(s, exposed) {
  if (!exposed.length) return;
  const b = bizAt(s.id); if (b) { b.holdings = b.holdings.filter(h => !exposed.some(x => x.key === h.key)); store.put('business', b, 0); }
  s.trade = s.trade || {}; s.trade.frictionAdj = (+s.trade.frictionAdj || 0) + exposed.reduce((t, x) => t + x.adj, 0); store.put('systems', s, 0);
}

// ---------- §11 Port time ----------
export function inPortHTML(ship, here, monthly) {
  if (!tradeOpts().portOps || !ship || ship.location?.hex !== here?.id) return '';
  const ip = ship.finance?.inPort; if (!ip || ip.hex !== here.id) return '<p class="small muted">Port time starts counting when the ship arrives (set its location on the map or jump).</p>';
  const days = Math.max(0, hoursBetween(ip.since, now()) / 24);
  const led = (ship.ledger || []).slice(ip.ledgerFrom || 0); const net = led.reduce((t, l) => t + (+l.amount || 0), 0);
  const weeks = Math.max(1, days / 7);
  const cost = monthly * (ip.delayWeeks || 0) / 4;
  return `<p class="small in-port">In port at ${esc(here.name)} since ${esc(stampStr(ip.since))}: <b>${days.toFixed(1)} days</b>${ip.delayWeeks ? `, ${ip.delayWeeks} week${ip.delayWeeks === 1 ? '' : 's'} of trouble delays (costs ${cr(cost)} at the monthly rate; <button class="link" data-bz="delayCharge">charge to the ledger</button>)` : ''}${ip.loadHours ? ` · ${(+ip.loadHours).toFixed(1)} h loading` : ''} · net ${cr(net)} since arrival, ${cr(net / weeks)} a week (FT p.53-54)</p>`;
}

// ---------- §11.6 Crew shares ----------
export function payShares(ship, profit, addLedger) {
  if (!tradeOpts().portOps || profit <= 0) return [];
  const out = [];
  for (const c of ship.crew || []) {
    const sh = +c.share || 0; if (!sh || !c.charId) continue; const ch = store.get('chars', c.charId); if (!ch) continue;
    const amt = Math.round(profit * sh); ch.credits = (+ch.credits || 0) + amt; store.put('chars', ch, 0);
    addLedger(ship, `Crew share to ${ch.name} (${Math.round(sh * 100)}%)`, -amt); out.push(`${ch.name} ${cr(amt)}`);
  }
  return out;
}

// ---------- Ship screen card: business, loans, transfers, stocks, adverts ----------
export function shipCardHTML(ship) {
  const o = tradeOpts(); const parts = [];
  if (o.portOps) parts.push(portOpsHTML(ship));
  if (o.business) parts.push(businessHTML(ship, o));
  if (o.finance) parts.push(financeHTML(ship, o));
  if (o.business || o.finance || o.currency === 'local') parts.push(transfersHTML(ship));
  if (o.currency === 'local') parts.push(balancesHTML(ship));
  return parts.filter(Boolean).length ? `<section class="card business"><h3>Business <span class="hint">Far Trader and Suns of Gold options (Campaign settings)</span></h3>${parts.join('')}</section>` : '';
}

function portOpsHTML(ship) {
  const systems = store.all('systems').filter(s => parseUWP(s.uwp)).sort((a, b) => a.id.localeCompare(b.id));
  const ads = (ship.adverts || []).filter(a => !a.cancelled);
  return `<div class="small"><h4>Port operations (Far Trader p.53-75)</h4>
    <div class="row wrap"><label class="check"><input type="checkbox" data-k="ownHandling" ${ship.ownHandling ? 'checked' : ''}> Own freight-handling gear (no handling fees)</label>
    ${(ship.crew || []).map((c, i) => c.charId ? `<label class="inline">${esc(store.get('chars', c.charId)?.name || c.role)} share of profits <input class="short" type="number" min="0" max="100" data-share="${i}" value="${Math.round((+c.share || 0) * 100)}">%</label>` : '').join('')}</div>
    <p class="muted">Crew shares are paid from each sale's profit before it reaches ship funds (FT p.70). Someone working a passage may do so for three jumps; after that they're owed backdated pay.</p>
    <div class="row wrap"><label class="inline">Advertise at <select id="ad-hex">${systems.map(s => `<option value="${esc(s.id)}">${esc(s.id)} ${esc(s.name)}</option>`).join('')}</select></label>
      <label class="inline">spending Cr <input id="ad-spend" class="short" type="number" min="30" value="30"></label><button data-bz="advert">Post the schedule</button></div>
    ${ads.map((a, i) => `<p>Posted at ${esc(sys(a.hex)?.name || a.hex)} on ${esc(stampStr(a.posted))} for ${cr(a.spend)}: DM+${E.advertDM([a], a.hex, now())} now <button class="link" data-bz="adCancel" data-i="${(ship.adverts || []).indexOf(a)}">change route (cancel)</button></p>`).join('')}
    <p class="muted">Each week a posting is up before arrival gives +1 on the Broker, Carouse or Streetwise checks to find freight and passengers there, +1 more a week per tenfold spend (Cr300, Cr3,000), up to +4 (FT p.74, interpretation E29). Cancelling twice at one port gives the ship a bad name there (DM−1).</p>
    ${(ship.cargo?.lots || []).length ? '<button class="ghost" data-bz="average">General average: share a loss across the cargo (FT p.71)</button>' : ''}</div>`;
}

function businessHTML(ship, o) {
  const list = store.all('business');
  const systems = store.all('systems').filter(s => parseUWP(s.uwp)).sort((a, b) => a.id.localeCompare(b.id));
  const chars = store.all('chars');
  const card = b => {
    const s = sys(b.id); if (!s) return '';
    const cap = E.hqPoints(b.hq || 0), used = E.pointsUsed(b); const f = factorOf(b.id);
    const mult = E.holdingCostMult(s, o);
    const nextCost = (b.hq || 0) < 10 ? E.hqCost((b.hq || 0) + 1, s, o) : null;
    const cls = o.routes ? routeInfo().classes.get(s.id) || 'none' : 'none'; const fr = E.friction(s).score; const lim = E.hqLimit(fr, cls);
    return `<div class="biz-world"><h5>${esc(s.name)} <span class="muted">${esc(s.id)}</span> · HQ level ${b.hq || 0}${b.hq ? ` (${esc(R.HQ_LEVELS[b.hq][2])})` : ''} · holding points ${used} / ${cap}</h5>
      <div class="row wrap">
        <label class="inline">Factor <select data-bzk="factor" data-hex="${esc(b.id)}"><option value="">none</option>${chars.map(c => `<option value="${esc(c.id)}" ${b.factor === c.id ? 'selected' : ''}>${esc(c.name)} (Broker ${skillLevel(c, 'Broker').level})</option>`).join('')}<option value="npc" ${b.factor && typeof b.factor === 'object' ? 'selected' : ''}>a named NPC…</option></select></label>
        ${b.factor && typeof b.factor === 'object' ? `<input class="short" data-bzk="fname" data-hex="${esc(b.id)}" value="${esc(b.factor.name || '')}" placeholder="Name"> Broker <input class="short" type="number" data-bzk="fbroker" data-hex="${esc(b.id)}" value="${esc(b.factor.broker || 0)}">` : ''}
        ${nextCost != null ? `<button data-bz="hqUp" data-hex="${esc(b.id)}">Upgrade HQ to ${(b.hq || 0) + 1} (${cr(nextCost)})</button>` : ''}
        <select data-bzk="holdAdd" data-hex="${esc(b.id)}"><option value="">Build a holding…</option>${R.HOLDINGS.flatMap(h => (h.single ? [['single', h]] : [['minor', h], ['major', h]])).map(([lvl, h]) => { const sp = E.holdingSpec(h.key, lvl); return `<option value="${h.key}:${lvl}">${esc(h.name)}${lvl !== 'single' ? ' (' + lvl + ')' : ''}: ${cr(sp.cost * mult.mult)}, ${sp.points} pts</option>`; }).join('')}</select>
        <button class="ghost" data-bz="bizDel" data-hex="${esc(b.id)}">Close down</button></div>
      <p class="muted">Costs: Suns of Gold price × ${f2(mult.scale)} (×${o.businessCost} and per-capita income vs TL 9${mult.worst ? `; ${esc(mult.worst[0])} ×${mult.worst[1]}` : ''}; interpretation E20). Free upgrades to level ${lim}${lim < 10 ? '; beyond that the locals want a scheme first' : ''}. One build or upgrade a month (SoG p.24).${f ? ` Factor ${esc(f.name)} trades here when the ship is away (SoG p.30).` : ''}</p>
      ${(b.holdings || []).map((h, i) => { const sp = E.holdingSpec(h.key, h.level); return `<p>· <b>${esc(sp?.h.name || h.key)}</b>${h.level !== 'single' ? ' (' + h.level + ')' : ''}: ${esc(sp?.h.effect || '')}${h.key === 'production' ? ` <button class="link" data-bz="produce" data-hex="${esc(b.id)}" data-i="${i}">collect this month's output</button>` : ''} <button class="link" data-bz="holdDel" data-hex="${esc(b.id)}" data-i="${i}">remove</button></p>`; }).join('')}
      ${(b.warehouse || []).length ? `<p><b>Warehouse</b>: ${(b.warehouse || []).map((w, i) => `${esc(w.good)} ${w.tons} t (paid ${cr(w.paid)}/t) <button class="link" data-bz="collect" data-hex="${esc(b.id)}" data-i="${i}">${ship.location?.hex === b.id ? 'load onto ' + esc(ship.name) : ''}</button>`).join(' · ')}</p>` : ''}
      ${o.finance ? `<label class="inline">Organisation <select data-bzk="org" data-hex="${esc(b.id)}">${R.ORGS.map(([k, n]) => `<option value="${k}" ${(b.org || 'sole') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label> <span class="muted">${b.org === 'corporation' ? 'Losses are limited to what was invested.' : 'Proprietors and partners are personally liable for debts (FT p.41).'}</span>` : ''}
      ${o.stocks && b.org === 'corporation' ? stockHTML(b) : ''}
    </div>`;
  };
  return `<div class="small"><h4>Headquarters and holdings (Suns of Gold p.24-30)</h4>
    ${list.map(card).join('') || '<p class="muted">No business presence yet.</p>'}
    <div class="row wrap"><select id="bz-new">${systems.filter(s => !bizAt(s.id)).map(s => `<option value="${esc(s.id)}" ${s.id === ship.location?.hex ? 'selected' : ''}>${esc(s.id)} ${esc(s.name)}</option>`).join('')}</select><button data-bz="bizNew">Set up an HQ (level 1)</button></div></div>`;
}
const f2 = x => String(+(+x).toFixed(2));

function stockHTML(b) {
  const st = b.stock || {}; const ex = st.exchange || b.id;
  const lvl = exchangeLevel(ex, now().year);
  return `<div class="stock"><b>Stock</b>: ${st.shares ? `${(+st.shares).toLocaleString()} shares at ${cr(st.price || 0)}` : 'not floated'} on the ${esc(sys(ex)?.name || ex)} exchange (${lvl.name} this year, FT p.51)
    <div class="row wrap"><label class="inline">Shares <input class="short" type="number" data-bzk="shares" data-hex="${esc(b.id)}" value="${esc(st.shares || '')}"></label><label class="inline">Price Cr <input class="short" type="number" data-bzk="price" data-hex="${esc(b.id)}" value="${esc(st.price || '')}"></label>
      <label class="inline">Risk <select data-bzk="risk" data-hex="${esc(b.id)}">${R.VENTURE_RISK.map(([k, n]) => `<option value="${k}" ${(st.risk || 'moderate') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="inline">This month <select id="stk-mod-${esc(b.id)}"><option value="0">nothing special</option><option value="2">net profit (+2)</option><option value="-2">net loss (−2)</option><option value="-2b">executive investigated (−2)</option><option value="-6">executive convicted (−6)</option><option value="-4">bankrupt (−4)</option></select></label>
      <button data-bz="stockStep" data-hex="${esc(b.id)}">Step the price one month</button></div>
    <p class="muted">Dividends about ${R.DIVIDEND[st.risk || 'moderate']}% a year. Brokers take a commission equal to the exchange world's Law level in percent; a trading licence costs ${cr(10000 * E.wtn(parseUWP(sys(ex)?.uwp)).wtn)} a year and removes it (FT p.49-52). The monthly step is the yearly chart change ÷ 12 (FT p.51, seeded).</p></div>`;
}
export function exchangeLevel(hex, year) {
  const r = withSeed(`stock:${hex}:${year}`, () => sum(nd(3)));
  const row = R.STOCK_LEVELS.find(x => r <= x[0]); return { key: row[1], name: row[2], roll: r };
}
export function stockStep(companyId, level, month, dm) {
  return withSeed(`stock:${companyId}:${month}`, () => {
    const r = sum(nd(3)) + dm; const [dn, nc, down, up] = R.STOCK_CHART[level];
    if (r <= dn) return { r, pct: -sum(nd(down[0])) * down[1] };
    if (r <= nc) return { r, pct: 0 };
    return { r, pct: sum(nd(up[0])) * up[1] };
  });
}

function financeHTML(ship, o) {
  const loans = ship.finance?.loans || [];
  return `<div class="small"><h4>Loans (Far Trader p.43-46)</h4>
    ${loans.map((l, i) => `<p>${esc({ bank: 'Bank loan', short: 'Short-term loan', shark: 'Loan shark' }[l.lender])}: ${cr(l.principal)} at ${l.rate}% for ${l.months} months · ${cr(loanPayment(l))} a month · ${l.paid || 0} paid <button class="link" data-bz="loanPay" data-i="${i}">pay a month</button></p>`).join('') || '<p class="muted">No loans.</p>'}
    <div class="row wrap"><button data-bz="loanBank">Apply for a bank loan…</button><button data-bz="loanShort">Short-term loan…</button><button data-bz="loanShark">Find a loan shark…</button></div>
    <p class="muted">Mongoose checks stand in for GURPS reaction rolls, with FT's modifiers halved (house, interpretation E24).</p></div>`;
}
export const loanPayment = l => Math.round((l.principal + l.principal * (l.rate / 100) * (l.months / 12)) / l.months);
export const loansMonthly = ship => (ship.finance?.loans || []).filter(l => (l.paid || 0) < l.months).reduce((t, l) => t + loanPayment(l), 0);

function transfersHTML(ship) {
  const tr = ship.finance?.transfers || []; const t0 = now();
  const systems = store.all('systems').filter(s => parseUWP(s.uwp)).sort((a, b) => a.id.localeCompare(b.id));
  return `<div class="small"><h4>Moving money between worlds (Far Trader p.46-47)</h4>
    ${tr.map((x, i) => `<p>${cr(x.amount)} from ${esc(sys(x.from)?.name || x.from)} to ${esc(sys(x.to)?.name || x.to)} by ${esc(x.kind)} (fee ${cr(x.fee)}): ${stampCmp(t0, x.arrives) >= 0 ? `arrived <button class="link" data-bz="trCollect" data-i="${i}">credit it</button>` : 'arrives ' + esc(stampStr(x.arrives))}</p>`).join('')}
    <div class="row wrap"><label class="inline">Send Cr <input id="tr-amt" class="short" type="number" min="1"></label><label class="inline">to <select id="tr-to">${systems.map(s => `<option value="${esc(s.id)}">${esc(s.id)} ${esc(s.name)}</option>`).join('')}</select></label><button data-bz="transfer">Work out the terms…</button></div>
    <p class="muted">Money moves at the speed of ships. A branch bank (BTN over 10) charges nothing, a correspondent bank (over 8) 1%; otherwise mail or courier. Your own commercial banks move their monthly limit for free (SoG p.26). Sent money lands in the business balance there, or the local balance with local currencies.</p></div>`;
}

export async function shipAction(b, ship, save, rerender, addLedger) {
  const a = b.dataset.bz; if (!a) return false;
  const o = tradeOpts(); const t0 = now(); const here = sys(ship.location?.hex || '');
  const done = () => { save(ship, 0); rerender(); };
  if (a === 'advert') {
    const hex = $('#ad-hex').value, spend = Math.max(30, +$('#ad-spend').value || 30);
    if (!money(ship, here, -spend, `Advert at ${sys(hex)?.name}`, addLedger)) { toast('Not enough funds'); return true; }
    (ship.adverts = ship.adverts || []).push({ hex, posted: t0, spend }); done(); return true;
  }
  if (a === 'adCancel') {
    const ad = ship.adverts[+b.dataset.i]; ad.cancelled = true;
    const n = ship.adverts.filter(x => x.hex === ad.hex && x.cancelled).length;
    if (n >= 2) { ship.badName = { ...(ship.badName || {}), [ad.hex]: -1 }; toast(`${ship.name} now has a bad name at ${sys(ad.hex)?.name}: DM−1 there (house)`); }
    done(); return true;
  }
  if (a === 'delayCharge') {
    const ip = ship.finance.inPort; const m = ['mortgage', 'maintenance', 'crewPay', 'life', 'other'].reduce((t, k) => t + (+ship.finance?.[k] || 0), 0);
    addLedger(ship, `Costs for ${ip.delayWeeks} weeks of delays`, -Math.round(m * ip.delayWeeks / 4)); ip.delayWeeks = 0; done(); return true;
  }
  if (a === 'average') { averageDialog(ship, save, rerender, addLedger); return true; }
  if (a === 'fxIn' || a === 'fxOut') {
    const amt = +$('#fx-amt').value || 0; if (!amt || !here) return true; const cur = currencyOf(here); const rate = rateOf(cur).localPerImp;
    const where = $('#fx-where').value; const cls = o.routes ? routeInfo().classes.get(here.id) : null;
    if (where === 'changer' && amt > 5000 && !['main', 'feeder'].includes(cls)) { toast('A money-changer here handles only a few thousand credits a visit'); return true; }
    const feePct = where === 'bank' ? d6() : sum(nd(2)) * 5; logRoll({ label: `Currency exchange fee (${where === 'bank' ? '1D%' : '2D × 5%'})`, total: feePct });
    const bal = ship.finance.balances = ship.finance.balances || {};
    if (a === 'fxIn') { if (amt > (+ship.finance.funds || 0)) { toast('Not enough Imperial funds'); return true; } addLedger(ship, `Changed into ${cur.name} (fee ${feePct}%)`, -amt); bal[cur.key] = (+bal[cur.key] || 0) + Math.round(amt * (1 - feePct / 100) * rate); }
    else { const need = Math.round(amt * rate); if (need > (+bal[cur.key] || 0)) { toast(`Not enough ${cur.name}`); return true; } bal[cur.key] -= need; addLedger(ship, `Changed ${cur.name} back (fee ${feePct}%)`, Math.round(amt * (1 - feePct / 100))); }
    done(); return true;
  }
  if (a === 'bizNew') { const hex = $('#bz-new').value; if (!hex) return true; const s = sys(hex); const cost = E.hqCost(1, s, o); if (!(await confirmBox(`Set up a level 1 headquarters on ${s.name} for ${cr(cost)}?`, 'Set up'))) return true; if (!money(ship, s, -cost, `HQ level 1 on ${s.name}`, addLedger)) { toast('Not enough funds'); return true; } store.put('business', { id: hex, hq: 1, holdings: [], warehouse: [], lastBuild: E.monthIndex(t0), org: 'sole' }, 0); done(); return true; }
  const bz = b.dataset.hex ? bizAt(b.dataset.hex) : null; const bs = bz ? sys(bz.id) : null;
  const monthOK = () => { if (bz.lastBuild === E.monthIndex(t0)) { toast('One build or upgrade a month on each world (SoG p.24)'); return false; } return true; };
  if (a === 'bizDel' && bz) { if (await confirmBox(`Close down the business on ${bs?.name}? Its holdings and warehouse are lost.`, 'Close down')) { store.del('business', bz.id); rerender(); } return true; }
  if (a === 'hqUp' && bz) {
    if (!monthOK()) return true;
    const lvl = (bz.hq || 0) + 1; const cls = o.routes ? routeInfo().classes.get(bs.id) || 'none' : 'none'; const lim = E.hqLimit(E.friction(bs).score, cls);
    if (lvl > lim && bs.trade?.schemeCredit !== 'hq' && !(await confirmBox(`Above level ${lim} the locals want a favour first (SoG p.24). Has the crew done one (an adventure, or the referee allows it)?`, 'Yes, upgrade'))) return true;
    const cost = E.hqCost(lvl, bs, o); if (!money(ship, bs, -cost, `HQ level ${lvl} on ${bs.name}`, addLedger)) { toast('Not enough funds'); return true; }
    if (bs.trade?.schemeCredit === 'hq') { delete bs.trade.schemeCredit; store.put('systems', bs, 0); }
    bz.hq = lvl; bz.lastBuild = E.monthIndex(t0); store.put('business', bz, 0); done(); return true;
  }
  if (a === 'holdDel' && bz) { bz.holdings.splice(+b.dataset.i, 1); store.put('business', bz, 0); rerender(); return true; }
  if (a === 'produce' && bz) {
    const h = bz.holdings[+b.dataset.i]; const m = E.monthIndex(t0); if (h.month === m) { toast('Already collected this month'); return true; }
    const good = (await import('./rules.js')).GOODS.find(g => g.d === E.tradeTable(bs)[h.good ?? 0]);
    const tons = h.level === 'major' ? d6() * 100 : d6() * 10; const ppt = Math.round(good.price * 0.5);
    if (!money(ship, bs, -tons * ppt, `Production centre on ${bs.name}: ${tons} t ${good.name}`, addLedger)) { toast('Not enough funds'); return true; }
    h.month = m; (bz.warehouse = bz.warehouse || []).push({ good: good.name, tons, paid: ppt, at: t0 }); store.put('business', bz, 0); done(); return true;
  }
  if (a === 'collect' && bz) {
    if (ship.location?.hex !== bz.id) { toast(`${ship.name} must be at ${bs.name}`); return true; }
    const w = bz.warehouse[+b.dataset.i]; const free = (+ship.cargo?.cap || 0) - (ship.cargo?.lots || []).reduce((t, l) => t + (+l.tons || 0), 0);
    const t = Math.min(free, w.tons); if (t <= 0) { toast('No room in the hold'); return true; }
    ship.cargo.lots.push({ good: w.good, tons: t, paid: w.paid, from: bz.id, fromName: bs.name, at: Date.now() });
    w.tons -= t; if (w.tons <= 0) bz.warehouse.splice(+b.dataset.i, 1); store.put('business', bz, 0); done(); return true;
  }
  if (a === 'stockStep' && bz) {
    const st = bz.stock = bz.stock || {}; const m = E.monthIndex(t0); if (st.month === m) { toast('Already stepped this month'); return true; }
    const v = $(`#stk-mod-${bz.id}`).value; const dm = parseInt(v, 10) || 0; const lvl = exchangeLevel(st.exchange || bz.id, t0.year);
    const r = stockStep(bz.id, lvl.key, m, dm); const pct = r.pct / 12; st.price = Math.round((+st.price || 0) * (1 + pct / 100) * 100) / 100; st.month = m;
    logRoll({ label: `${bs.name} stock: 3D ${sgn(dm)} = ${r.r} on the ${lvl.name} column, ${r.pct >= 0 ? '+' : ''}${r.pct}% a year → ${pct.toFixed(2)}% this month`, total: r.r });
    store.put('business', bz, 0); rerender(); return true;
  }
  if (a === 'loanPay') { const l = ship.finance.loans[+b.dataset.i]; addLedger(ship, `Loan payment`, -loanPayment(l)); l.paid = (l.paid || 0) + 1; if (l.paid >= l.months) ship.finance.loans.splice(+b.dataset.i, 1); done(); return true; }
  if (a === 'loanBank' || a === 'loanShort' || a === 'loanShark') { loanDialog(a, ship, save, rerender, addLedger); return true; }
  if (a === 'transfer') { transferDialog(ship, save, rerender, addLedger); return true; }
  if (a === 'trCollect') {
    const x = ship.finance.transfers[+b.dataset.i]; const dest = sys(x.to);
    const tb = bizAt(x.to); if (tb && o.business) { tb.balance = (+tb.balance || 0) + x.amount; store.put('business', tb, 0); toast(`${cr(x.amount)} credited to the business on ${dest.name}`); }
    else if (o.currency === 'local' && currencyOf(dest)) { const cur = currencyOf(dest); const bal = ship.finance.balances = ship.finance.balances || {}; bal[cur.key] = (+bal[cur.key] || 0) + Math.round(x.amount * rateOf(cur).localPerImp); }
    else addLedger(ship, `Transfer arrived at ${dest.name}`, x.amount);
    ship.finance.transfers.splice(+b.dataset.i, 1); done(); return true;
  }
  return false;
}
export function shipChange(el, ship) {
  const k = el.dataset.bzk;
  if (el.dataset.share != null) { const c = ship.crew[+el.dataset.share]; c.share = Math.max(0, Math.min(100, +el.value || 0)) / 100; if (!c.share) delete c.share; return 'ship'; }
  if (!k) return false;
  const bz = bizAt(el.dataset.hex); if (!bz) return false;
  if (k === 'factor') bz.factor = el.value === 'npc' ? { name: 'Factor', broker: 1 } : el.value || null;
  if (k === 'fname') bz.factor = { ...bz.factor, name: el.value };
  if (k === 'fbroker') bz.factor = { ...bz.factor, broker: +el.value || 0 };
  if (k === 'org') bz.org = el.value;
  if (k === 'shares' || k === 'price' || k === 'risk') bz.stock = { ...(bz.stock || {}), [k]: k === 'risk' ? el.value : +el.value || 0 };
  if (k === 'holdAdd' && el.value) {
    const [key, lvl] = el.value.split(':'); const s = sys(bz.id); const sp = E.holdingSpec(key, lvl); const o = tradeOpts();
    const u = parseUWP(s.uwp) || {}; const t0 = now();
    const why = [];
    if (bz.lastBuild === E.monthIndex(t0)) why.push('one build or upgrade a month');
    if (E.pointsUsed(bz) + sp.points > E.hqPoints(bz.hq || 0)) why.push(`needs ${sp.points} holding points (${E.hqPoints(bz.hq || 0) - E.pointsUsed(bz)} free)`);
    if (E.popCount(s) < sp.minPop) why.push(`needs a population of ${sp.minPop.toLocaleString()}`);
    if ((u.tl || 0) < sp.tl) why.push(`needs TL${sp.tl} (house reading of SoG TLs)`);
    if (!sp.h.multiple && (bz.holdings || []).some(h => h.key === key && h.level === lvl)) why.push('already built');
    if (why.length) { toast(`Can't build: ${why.join('; ')}`); el.value = ''; return 'redraw'; }
    const prev = (bz.holdings || []).find(h => h.key === key && h.level === 'minor' && lvl === 'major');
    const cost = Math.round((sp.cost - (prev ? E.holdingSpec(key, 'minor').cost : 0)) * E.holdingCostMult(s, o).mult);
    return { hex: bz.id, cost, desc: `${sp.h.name} (${lvl}) on ${s.name}`, then: () => { if (prev) bz.holdings = bz.holdings.filter(h => h !== prev); (bz.holdings = bz.holdings || []).push({ key, level: lvl, built: t0 }); bz.lastBuild = E.monthIndex(t0); store.put('business', bz, 0); } };
  }
  store.put('business', bz, 0); return 'redraw';
}

// ---------- Dialogs ----------
function averageDialog(ship, save, rerender, addLedger) {
  const lots = ship.cargo?.lots || []; const val = l => (+l.tons || 0) * (+l.paid || +l.value || 0);
  const tot = lots.reduce((t, l) => t + val(l), 0);
  const m = modal(`${ship.name}: general average`, `<p>Cargo lost to save the ship (jettisoned, or flooded to fight a fire) is shared by every owner with cargo aboard, in proportion to value. Cargo damaged directly by an emergency is its own owner's loss (particular average). Routine transit damage can be claimed against the ship only if the captain was negligent (FT p.71).</p>
    <label>Value lost (Cr)<input id="ga-v" type="number" min="0"></label><div id="ga-out"></div>`);
  $('#ga-v', m.el).oninput = () => { const v = +$('#ga-v', m.el).value || 0; $('#ga-out', m.el).innerHTML = `<table class="small"><tbody>${lots.map(l => `<tr><td>${esc(l.good)}${l.freight ? ' (freight)' : ''}</td><td>${tot ? Math.round(val(l) / tot * 100) : 0}%</td><td>${cr(tot ? v * val(l) / tot : 0)}</td></tr>`).join('')}</tbody></table><p class="muted">The ship's own share applies to the crew's speculative cargo; freight owners pay theirs.</p>`; };
}
function loanDialog(kind, ship, save, rerender, addLedger) {
  const chars = store.all('chars'); const here = sys(ship.location?.hex || ''); const u = parseUWP(here?.uwp) || {};
  const o = tradeOpts(); const cls = o.routes && here ? routeInfo().classes.get(here.id) || 'none' : 'feeder';
  const who = `<label>Who applies<select id="ln-ch">${chars.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (Broker ${skillLevel(c, 'Broker').level}, Admin ${skillLevel(c, 'Admin').level}, Streetwise ${skillLevel(c, 'Streetwise').level})</option>`).join('')}</select></label>`;
  const body = kind === 'loanBank' ? `${who}<div class="grid2"><label>Amount Cr<input id="ln-amt" type="number" value="1000000"></label><label>Collateral Cr<input id="ln-col" type="number" value="0"></label>
      <label>Interest % a year offered<input id="ln-rate" type="number" value="6"></label><label>Term (years)<input id="ln-yrs" type="number" value="5"></label>
      <label>Venture risk<select id="ln-risk">${R.VENTURE_RISK.map(([k, n, d]) => `<option value="${d}" ${k === 'moderate' ? 'selected' : ''}>${n} (${sgn(d)})</option>`).join('')}</select></label></div>
      <p class="small">Bank location: ${esc(R.TRAFFIC_CLASS[cls] || '')} ${sgn(R.BANK_LOCATION_DM[cls] ?? 0)}</p>
      <div class="row wrap"><button data-ln="plan">1. Business plan: Admin (EDU) 8+</button><button data-ln="apply" class="primary">2. Apply: Broker or Admin (SOC) 8+</button></div>`
    : kind === 'loanShort' ? `${who}<label>Collateral (share of ships owned plus cash), Cr<input id="ln-col" type="number" value="0"></label><label>Other loans outstanding<input id="ln-n" type="number" value="${(ship.finance?.loans || []).length}"></label><button class="primary" data-ln="short">Broker (SOC) 8+</button>`
      : `${who}<label>Annual income or collateral, Cr<input id="ln-col" type="number" value="0"></label><button class="primary" data-ln="shark">Find one: Streetwise (INT) 8+, DM−${Math.floor((u.law || 0) / 3)} for Law ${u.law || 0}</button>`;
  const m = modal({ loanBank: 'Bank loan (FT p.43-44)', loanShort: 'Short-term loan (FT p.44-45)', loanShark: 'Loan shark (FT p.45-46)' }[kind], body + '<div id="ln-out"></div>');
  let planBonus = 0;
  const ch = () => store.get('chars', $('#ln-ch', m.el).value);
  const v = id => +$(id, m.el)?.value || 0;
  const take = (lender, principal, rate, months) => { (ship.finance.loans = ship.finance.loans || []).push({ lender, principal, rate, months, paid: 0, at: now() }); addLedger(ship, `${lender === 'bank' ? 'Bank loan' : lender === 'short' ? 'Short-term loan' : 'Loan shark'} received`, principal); save(ship, 0); rerender(); };
  m.el.addEventListener('click', e => {
    const a = e.target.closest('[data-ln]')?.dataset.ln; if (!a) return; const c = ch(); if (!c) { toast('Pick a character'); return; }
    if (a === 'plan') { const amt = v('#ln-amt'); const dm = R.BANK_PLAN_DM.find(([x]) => amt < x)[1]; const r = quickCheck(`${c.name}: business plan, Admin (EDU) 8+ (house DM ${sgn(dm)})`, skillLevel(c, 'Admin').level + chDM(c, 'EDU') + dm, 8); planBonus = r.effect >= 6 ? 1 : 0; $('#ln-out', m.el).innerHTML = resultHTML(r, planBonus ? 'An excellent plan: DM+1 on the application.' : 'One attempt a week.'); }
    if (a === 'apply') {
      const amt = v('#ln-amt'), col = v('#ln-col'), rate = v('#ln-rate'), yrs = v('#ln-yrs'), risk = +$('#ln-risk', m.el).value;
      const dm = Math.floor(Math.min(1, col / Math.max(1, amt)) * 5) + (R.BANK_LOCATION_DM[cls] ?? 0) + Math.max(0, Math.floor((rate - 4) / 2)) - Math.floor(amt / 20e6) - Math.floor(yrs / 20) + risk + planBonus;
      const sk = Math.max(skillLevel(c, 'Broker').level, skillLevel(c, 'Admin').level);
      const r = quickCheck(`${c.name}: bank loan application, Broker or Admin (SOC) 8+ (house DMs ${sgn(dm)})`, sk + chDM(c, 'SOC') + dm, 8);
      $('#ln-out', m.el).innerHTML = resultHTML(r, r.success ? `Approved: ${cr(amt)} at ${rate}% for ${yrs} years.` : 'Refused.') + (r.success ? '<button class="primary" data-ln="takeBank">Take the loan</button>' : '');
    }
    if (a === 'takeBank') { take('bank', v('#ln-amt'), v('#ln-rate'), v('#ln-yrs') * 12); m.close(); }
    if (a === 'short') {
      const dm = (skillLevel(c, 'Admin').level >= 1 ? 1 : 0) - v('#ln-n');
      const r = quickCheck(`${c.name}: short-term loan, Broker (SOC) 8+`, skillLevel(c, 'Broker').level + chDM(c, 'SOC') + dm, 8);
      const pct = r.success ? R.SHORT_LOAN_BANDS.find(([x]) => r.effect <= x)[1] : 0; const amt = Math.round(v('#ln-col') * pct);
      $('#ln-out', m.el).innerHTML = resultHTML(r, r.success ? `Offered ${Math.round(pct * 100)}% of the collateral: ${cr(amt)} at 10% a year, monthly payments.` : 'Refused.') + (amt ? `<button class="primary" data-ln="takeShort" data-amt="${amt}">Take it (12 months)</button>` : '');
    }
    if (a === 'takeShort') { take('short', +e.target.dataset.amt, 10, 12); m.close(); }
    if (a === 'shark') {
      const r = quickCheck(`${c.name}: find a loan shark, Streetwise (INT) 8+`, skillLevel(c, 'Streetwise').level + chDM(c, 'INT') - Math.floor((u.law || 0) / 3), 8);
      if (r.effect <= -6) { $('#ln-out', m.el).innerHTML = resultHTML(r, 'Trouble: the law, or the wrong sort of criminal, takes an interest.'); return; }
      const pct = r.success ? R.SHARK_BANDS.find(([x]) => r.effect <= x)[1] : 0; const amt = Math.round(v('#ln-col') * pct);
      $('#ln-out', m.el).innerHTML = resultHTML(r, r.success ? `A shark offers ${Math.round(pct * 100)}%: ${cr(amt)} at 20% for a year. Default means an Enemy (the collectors), or an offer to work it off.` : 'Nobody bites. One attempt a day.') + (amt ? `<button class="primary" data-ln="takeShark" data-amt="${amt}">Take it</button>` : '');
    }
    if (a === 'takeShark') { take('shark', +e.target.dataset.amt, 20, 12); m.close(); }
  });
}
function transferDialog(ship, save, rerender, addLedger) {
  const from = sys(ship.location?.hex || ''); const to = sys($('#tr-to').value); const amt = +$('#tr-amt').value || 0;
  if (!from || !to || !amt) { toast('The ship needs a location, and enter an amount'); return; }
  const systems = store.all('systems'); const tree = E.paths(from.id, systems.filter(s => parseUWP(s.uwp)), { ...routeOpts(), range: 60 });
  const pc = tree.get(to.id)?.d ?? hexDist(from.id, to.id); const bt = E.btn(from, to, pc)?.btn || 0;
  const banks = tradeOpts().business && hasHolding(from.id, 'bank') && hasHolding(to.id, 'bank');
  const lim = banks ? Math.min(...[from.id, to.id].map(h => hasHolding(h, 'bank').level === 'major' ? 1e6 : 1e5)) : 0;
  const t = banks && amt <= lim ? { kind: 'Own commercial bank', fee: 0, note: `your banks move up to ${cr(lim)} a month free` } : E.transferTerms(bt, amt, E.distMod(pc));
  const jumps = Math.ceil(pc / routeOpts().jump); const weeks = t.weeksPerPc ? t.weeksPerPc * pc : 2 * jumps;
  const fee = Math.round(amt * t.fee);
  const m = modal('Move money', `<p>${cr(amt)} from ${esc(from.name)} to ${esc(to.name)}: ${pc} parsecs, BTN ${(+bt).toFixed(1)}.</p><p><b>${esc(t.kind)}</b>: ${esc(t.note)}. Fee ${cr(fee)}; arrives in about ${weeks} weeks (house: a week a jump each way).</p><button class="primary" id="tr-go">Send</button>`);
  $('#tr-go', m.el).onclick = () => {
    if (!money(ship, from, -(amt + fee), `Transfer to ${to.name} (${t.kind})`, addLedger)) { toast('Not enough funds'); return; }
    (ship.finance.transfers = ship.finance.transfers || []).push({ from: from.id, to: to.id, amount: amt, fee, kind: t.kind, arrives: addHours(now(), weeks * 168) });
    save(ship, 0); m.close(); rerender();
  };
}
export { hasHighport };
