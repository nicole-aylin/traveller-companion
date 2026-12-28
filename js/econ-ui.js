// Trade economics in the system panel and on the map (spec 11 §1, §2, §4, §5.1, §9).
import * as store from './store.js';
import { parseUWP, GOODS } from './rules.js';
import { $, esc, sgn, cr, toast, logRoll, askClaude, claudeHTML } from './ui.js';
import { withSeed } from './rng.js';
import * as E from './econ.js';
import * as R from './econ-rules.js';
import { tradeOpts } from './tradeopts.js';
import { routeInfo, routesFor, routeOpts, hexDist } from './routes.js';

const f2 = x => String(+(+x).toFixed(2));
export const big = n => (n >= 1e12 ? `${+(n / 1e12).toPrecision(3)} trillion` : n >= 1e9 ? `${+(n / 1e9).toPrecision(3)} billion` : n >= 1e6 ? `${+(n / 1e6).toPrecision(3)} million` : Math.round(n).toLocaleString());
export const bandText = ([lo, hi], money = false) => { const f = money ? (x => 'Cr' + big(x)) : big; return hi <= 0 ? '0' : lo ? `${f(lo)}-${f(hi)}` : `under ${f(hi)}`; };
export const goodName = d => GOODS.find(g => g.d === +d)?.name || String(d);

// Currency key for a world (spec 11 §8.1)
export function currencyOf(s, o = tradeOpts()) {
  if (o.currency !== 'local' || !s) return null;
  if (o.perWorld || !(s.allegiance || '').trim()) return { key: s.id, name: `${s.name} credits`, hex: s.id };
  const a = s.allegiance.trim();
  if (/^(Im|CsIm)/.test(a)) return null; // Imperial worlds pay in Imperial credits unless perWorld is on (interpretation E30)
  const members = store.all('systems').filter(x => (x.allegiance || '').trim() === a && parseUWP(x.uwp));
  const cap = members.find(x => E.isCapital(x, 'sector')) || members.find(x => E.isCapital(x, 'sub')) || members.sort((x, y) => E.popCount(y) - E.popCount(x))[0] || s;
  return { key: 'alleg:' + a, name: `${a} credits`, hex: cap.id };
}
export const rateOf = cur => (cur ? E.exchange(store.get('systems', cur.hex)) : { localPerImp: 1, impPerLocal: 1 });

// Trade tag suggestions from the UWP (house, spec 11 §9)
export function suggestTags(s) {
  const u = parseUWP(s.uwp) || {}; const c = E.codesOf(s); const out = [];
  withSeed(`tags:${s.id}:${s.uwp}`, () => {
    const pick = (...k) => out.push(k[Math.floor(Math.random() * k.length)]);
    if (u.gov === 1) out.push('megacorps');
    if (u.gov === 6) out.push('usurped');
    if (u.gov === 13 || u.gov === 14) out.push('theocratic');
    if (u.gov === 15) out.push('tyrannical');
    if (u.law <= 1 && u.pop) pick('laissez', 'disorganized');
    if (u.law >= 10) pick('panopticon', 'restricted');
    if (s.zone === 'R') pick('closed', 'xenophobic');
    if (c.includes('Lt')) out.push('primitive');
    if (c.includes('Ht') && c.includes('Ri')) out.push('sophisticated');
  });
  const near = store.all('systems').filter(x => x.id !== s.id && parseUWP(x.uwp) && hexDist(x.id, s.id) <= 4);
  const nearCodes = new Set(near.flatMap(E.codesOf));
  const unique = E.tradeTable(s).slice(0, 5).map(d => GOODS.find(g => g.d === d)).filter(g => g && g.avail !== 'All' && !g.avail.some(cc => nearCodes.has(cc)));
  if (unique.length) out.push('vendor');
  return [...new Set(out)].slice(0, 2);
}

function economyLines(s, u, o) {
  const w = E.wtn(u); const pop = E.popCount(s); const codes = E.codesOf(s); if (E.isEx(s)) codes.push('Ex');
  const mults = Object.entries(R.FT_PCI_CLASS).filter(([k]) => codes.includes(k));
  const cls = o.routes ? routeInfo().classes.get(s.id) || 'none' : null;
  const lines = [
    `<b>WTN ${f2(w.wtn)}</b>: UWTN ${f2(w.uwtn)} (TL${u.tl} ${sgn(w.tl)}, Population ${u.pop} ÷ 2) ${sgn(w.port)} port (Class ${u.port} = ${E.GURPS_CLASS[u.port] || '0'}); tariffs ${E.tariff(w.port)} (FT p.11-13)`,
    `Population ${big(pop)} · per-capita income ${cr(E.pci(s))} (TL${u.tl} base ${cr(E.basePci(u.tl))}${mults.map(([k, v]) => ` ${k} ×${v}`).join('')}) · <b>GWP ${cr(E.gwp(s))}</b> a year (FT p.14)`,
  ];
  if (cls) lines.push(`Traffic class: <b>${R.TRAFFIC_CLASS[cls]}</b> (FT p.13)`);
  if (o.localPrices) lines.push(`Local cost of living: lodging, meals, local labour and transport ×${f2(E.localPriceMult(u.tl))} of Core (FT p.48, interpretation E23)`);
  const cur = currencyOf(s, o); if (cur) { const r = rateOf(cur); lines.push(`Currency: ${esc(cur.name)} · ${f2(r.localPerImp)} local per Imperial credit (FT p.48)`); }
  return lines;
}

function partnersHTML(s, o) {
  const ps = E.partners(s.id, store.all('systems'), routeOpts(o)).slice(0, 5);
  const ed = s.trade?.routes || {};
  if (!ps.length) return '<p class="small muted">No partners within the route radius.</p>';
  const row = p => { const cls = E.routeClassOf(p.btn); const removed = ed.remove?.includes(p.s.id); const added = ed.add?.includes(p.s.id);
    return `<tr><td class="name">${esc(p.s.name)} <span class="muted">${esc(p.s.id)}</span></td><td>${p.pc}</td><td title="${esc(`WTN ${f2(p.wa)} + ${f2(p.wb)} ${p.wtcm.steps.join(', ')} − distance ${p.distMod}${p.capped ? `, capped at smaller WTN + 5 = ${f2(p.cap)}` : ''}`)}">${f2(p.btn)}</td><td>${cls ? cls.name : '–'}</td><td>${bandText(E.volBand('credits', p.btn), true)}</td><td>${bandText(E.volBand('tonsWeek', p.btn + E.longHaul(p.pc)))}</td><td>${bandText(E.volBand('paxWeek', p.pbtn))}</td>
      <td><button class="ghost small" data-ea="${removed ? 'routeUnremove' : cls ? 'routeRemove' : added ? 'routeUnadd' : 'routeAdd'}" data-hex="${esc(p.s.id)}">${removed ? 'Restore' : cls ? 'Remove route' : added ? 'Un-add' : 'Add route'}</button></td></tr>`; };
  return `<table class="small"><thead><tr><th class="name">Partner</th><th>pc</th><th>BTN</th><th>Route</th><th>Cr a year</th><th>Tons a week</th><th>Pax a week</th><th></th></tr></thead><tbody>${ps.map(row).join('')}</tbody></table>
    ${networkHTML(s)}
    <p class="small muted">BTN = WTN + WTN + trade-class modifier − distance modifier, never above the smaller WTN + 5 (FT p.14-16). Distance is the shortest jump-${routeOpts(o).jump} path through occupied hexes (interpretation E5). Edits here override the computed routes (interpretation E10).</p>`;
}

function networkHTML(s) {
  const ri = routeInfo(); const out = []; const nm = h => esc(store.get('systems', h)?.name || h);
  const cn = c => R.FT_ROUTE.find(x => x.key === c)?.name || c;
  for (const r of ri.routes.filter(r => r.promoted && (r.a === s.id || r.b === s.id))) {
    const other = r.a === s.id ? r.b : r.a;
    out.push(`<p class="small">Promoted Minor route ${nm(r.from)} – ${nm(r.from === r.a ? r.b : r.a)}: ${nm(r.from)} has no routes of its own, but its trade through ${nm(r.from === r.a ? r.b : r.a)} adds up to BTN ${f2(r.btn)} (FT p.19, interpretation E34). <button class="link" data-ea="routeRemove" data-hex="${esc(other)}">remove</button></p>`);
  }
  for (const g of [...ri.segs.values()].filter(g => g.merge && (g.a === s.id || g.b === s.id))) {
    const other = g.a === s.id ? g.b : g.a; const what = Object.entries(g.count).filter(([, n]) => n).map(([c, n]) => `${n} ${cn(c)}`).join(', ');
    out.push(g.merged
      ? `<p class="small">Merged: the ${what} routes between ${nm(g.a)} and ${nm(g.b)} are drawn as one <b>${cn(g.merge)}</b> route (FT p.18). <button class="link" data-ea="mergeUndo" data-hex="${esc(other)}">undo</button></p>`
      : `<p class="small"><b>Merge suggested</b>: ${what} routes run between ${nm(g.a)} and ${nm(g.b)}. Far Trader p.18 replaces three or more of one size with one route of the next size up: <button class="ghost small" data-ea="merge" data-hex="${esc(other)}">Make it one ${cn(g.merge)} route</button></p>`);
  }
  const n = ri.suggest.length;
  if (n) out.push(`<p class="small muted">${n} merge${n === 1 ? '' : 's'} suggested across the map. <button class="link" data-ea="mergeAll">Accept them all</button></p>`);
  return out.join('');
}

function profileHTML(s, u, o) {
  const out = [];
  const t = s.trade || {};
  if (o.friction) {
    const fr = E.friction(s);
    out.push(`<div><b>Friction ${fr.score}</b>${fr.override ? ` (set by hand; computed ${fr.calc})` : ''}: ${fr.terms.map(([k, v]) => `${esc(k)} ${sgn(v)}`).join(', ')} <span class="muted">(house formula, interpretation E14)</span>
      <label class="inline small">Set by hand <input class="short" type="number" min="0" max="9" data-ek="friction" value="${esc(t.friction ?? '')}"></label>
      <span class="small muted">Price-roll DM ${sgn(E.frictionDM(fr.score, o))} (baseline ${o.frictionBaseline}, ×${o.frictionScale})</span></div>`);
  }
  if (o.trouble) {
    const ty = E.sogType(s); const th = E.troubleThreshold(s, { security: securityLevel(s.id) });
    out.push(`<div><b>Trouble on ${th.t} or less on 1D10</b> (${esc(th.why)}; interpretation E16) <label class="inline small">Set by hand <input class="short" type="number" min="0" max="10" data-ek="trouble" value="${esc(t.trouble ?? '')}"></label>
      <label class="inline small">World type <select data-ek="troubleType"><option value="">by UWP (${R.SOG_TYPES[E.sogType({ ...s, trade: { ...t, troubleType: '' } })].name})</option>${Object.entries(R.SOG_TYPES).map(([k, v]) => `<option value="${k}" ${t.troubleType === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
      <details class="small"><summary>${R.SOG_TYPES[ty].name} trouble table (1D)</summary><ol>${R.SOG_TYPES[ty].table.map(([k, d, x, extra]) => `<li>${esc(x)}: ${k === 'delay' ? `delayed ${d} week${d === '1' ? '' : 's'}${extra ? ` and +${extra} Friction` : ''}` : k === 'loss' ? `lose ${d} × 10% of the goods` : `+${d} Friction`}</li>`).join('')}</ol><p class="muted">Suns of Gold p.19-23, rewritten for the Imperium.</p></details></div>`);
  }
  if (o.sogMarket) {
    const tb = E.tradeTable(s);
    out.push(`<details class="small"><summary><b>Trade table</b>: ${tb.map(goodName).slice(0, 5).map(esc).join(', ')}…</summary>
      <ol>${tb.map((d, i) => `<li><select data-ek="table" data-i="${i}">${GOODS.filter(g => !g.illegal || g.d === d).map(g => `<option value="${g.d}" ${g.d === d ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></li>`).join('')}</ol>
      <p class="muted">Five goods from the trade codes, then common goods (Suns of Gold p.13, interpretation E17). ${t.table ? '<button class="ghost small" data-ea="tableReset">Back to the generated table</button>' : 'Change any entry to fix the table by hand.'}</p></details>`);
  }
  if (o.tradeTags) {
    const tags = t.tags || []; const sug = suggestTags(s).filter(k => !tags.includes(k));
    const slots = t.slots || {};
    const ex = k => [...new Set(tags.flatMap(tk => R.TRADE_TAGS.find(x => x.key === tk)?.[k] || []))];
    out.push(`<details class="small" ${tags.length ? 'open' : ''}><summary><b>Trade tags</b>: ${tags.length ? tags.map(k => esc(R.TRADE_TAGS.find(x => x.key === k)?.name || k)).join(', ') : 'none'} <span class="muted">(Suns of Gold p.32-44)</span></summary>
      <div class="row wrap">${tags.map(k => `<span class="tag">${esc(R.TRADE_TAGS.find(x => x.key === k)?.name || k)} <button class="link" data-ea="tagDel" data-tag="${k}" aria-label="Remove tag">✕</button></span>`).join('')}
        <select data-ek="tagAdd"><option value="">Add a tag…</option>${R.TRADE_TAGS.filter(x => !tags.includes(x.key)).map(x => `<option value="${x.key}">${esc(x.name)}: ${esc(x.desc)}</option>`).join('')}</select>
        <button class="ghost" data-ea="tagRoll">Roll a tag</button>${sug.length ? `<span class="muted">Suggested: ${sug.map(k => `<button class="link" data-ea="tagSug" data-tag="${k}">${esc(R.TRADE_TAGS.find(x => x.key === k).name)}</button>`).join(', ')}</span>` : ''}</div>
      <div class="grid2">${R.TAG_SLOTS.map(([k, name]) => `<label>${name}<input data-ek="slot" data-slot="${k}" value="${esc(slots[k] || '')}" list="dl-${k}-${esc(s.id)}" placeholder="${k === 'place' ? 'A dangerous place on this world' : esc(ex(k)[0] || '')}"><datalist id="dl-${k}-${esc(s.id)}">${ex(k).map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>`).join('')}</div>
      <div class="row wrap"><select id="sch-${esc(s.id)}">${R.SCHEMES.map(x => `<option value="${x.key}">${esc(x.name)}</option>`).join('')}</select><button data-ea="scheme">Plan a scheme</button><button class="ghost" data-ea="schemeAsk">Ask Claude for a hook</button>
        ${t.schemeCredit ? `<span class="tag">Scheme credit: ${esc({ waive: 'Friction waived on the next deal', trouble: 'next trouble result cancelled', hq: 'HQ upgrade allowed' }[t.schemeCredit])}</span>` : `<select data-ek="schemeDone"><option value="">Scheme finished: reward…</option><option value="waive">Waive Friction for one deal</option><option value="trouble">Cancel the next trouble result</option><option value="hq">Allow an HQ upgrade past the limit</option></select>`}</div>
      <div class="scheme-out">${t.scheme ? `<p><b>${esc(R.SCHEMES.find(x => x.key === t.scheme.key)?.name || '')}</b>: ${esc(t.scheme.text)}</p>` : ''}</div><div class="claude-out"></div>
      <div class="row wrap"><button class="ghost" data-ea="rival">Generate a rival business (SoG p.76)</button></div>
      ${(t.rivals || []).map((r, i) => `<p class="small"><b>${esc(r.business)}</b>: ${esc(r.ceo)}; ${esc(r.strength.toLowerCase())}. Scheme: ${esc(r.scheme.toLowerCase())}. Towards the travellers: ${esc(r.attitude.toLowerCase())}. Problem: ${esc(r.problem.toLowerCase())}. <button class="link" data-ea="rivalDel" data-i="${i}">remove</button></p>`).join('')}
    </details>`);
  }
  return out.length ? `<div class="trade-profile"><h4>Trade profile</h4>${out.join('')}</div>` : '';
}
const securityLevel = hex => { const b = store.get('business', hex); const h = (b?.holdings || []).find(x => x.key === 'security'); return h ? 1 : 0; };

export function panelHTML(s, u) {
  const o = tradeOpts(); if (!u) return '';
  const parts = [];
  if (o.economy) parts.push(`<details class="econ"><summary>Economy: WTN ${f2(E.wtn(u).wtn)} · GWP ${cr(E.gwp(s))}${o.routes ? ' · ' + R.TRAFFIC_CLASS[routeInfo().classes.get(s.id) || 'none'] : ''} <span class="muted small">(Far Trader)</span></summary>
    <p class="small">${economyLines(s, u, o).join('<br>')}</p>${o.routes ? `<h4>Top trade partners</h4>${partnersHTML(s, o)}` : ''}</details>`);
  parts.push(profileHTML(s, u, o));
  return parts.join('');
}
export const claudeContext = s => { const o = tradeOpts(); const u = parseUWP(s.uwp); if (!u || !o.economy) return ''; const out = [`WTN ${f2(E.wtn(u).wtn)}, GWP Cr${big(E.gwp(s))}`]; if (o.routes) out.push(`traffic: ${R.TRAFFIC_CLASS[routeInfo().classes.get(s.id) || 'none']}`); if (o.friction) out.push(`Friction ${E.friction(s).score}`); if (s.trade?.tags?.length) out.push('trade tags: ' + s.trade.tags.join(', ')); return '\n' + out.join('; '); };

// inputs with data-ek; returns true when the system changed
export function change(el, s) {
  const k = el.dataset.ek; if (!k) return false;
  const t = s.trade = s.trade || {};
  if (k === 'friction' || k === 'trouble') { if (el.value === '') delete t[k]; else t[k] = Math.max(0, +el.value); }
  else if (k === 'troubleType') { if (el.value) t.troubleType = el.value; else delete t.troubleType; }
  else if (k === 'table') { const tb = [...E.tradeTable(s)]; tb[+el.dataset.i] = +el.value; t.table = tb; }
  else if (k === 'tagAdd') { if (el.value) t.tags = [...new Set([...(t.tags || []), el.value])]; }
  else if (k === 'slot') { t.slots = { ...(t.slots || {}), [el.dataset.slot]: el.value }; }
  else if (k === 'schemeDone') { if (el.value) { t.schemeCredit = el.value; logRoll({ label: `${s.name}: scheme finished, reward: ${el.options[el.selectedIndex].text} (referee decision, SoG p.15)`, total: 0 }); } }
  else return false;
  if (!Object.keys(t).length) delete s.trade;
  return true;
}
export async function action(b, s, save, rerender) {
  const a = b.dataset.ea; if (!a) return false;
  const t = s.trade = s.trade || {}; const r = t.routes = t.routes || {};
  const tog = (k, h, on) => { r[k] = (r[k] || []).filter(x => x !== h); if (on) r[k].push(h); if (!r[k].length) delete r[k]; };
  if (a === 'routeAdd') tog('add', b.dataset.hex, true);
  else if (a === 'routeUnadd') tog('add', b.dataset.hex, false);
  else if (a === 'routeRemove') tog('remove', b.dataset.hex, true);
  else if (a === 'routeUnremove') tog('remove', b.dataset.hex, false);
  else if (a === 'merge') tog('merge', b.dataset.hex, true);
  else if (a === 'mergeUndo') { tog('merge', b.dataset.hex, false); const o2 = store.get('systems', b.dataset.hex); const r2 = o2?.trade?.routes; if (r2?.merge) { r2.merge = r2.merge.filter(x => x !== s.id); if (!r2.merge.length) delete r2.merge; store.put('systems', o2, 0); } }
  else if (a === 'mergeAll') { for (const g of routeInfo().suggest) { if (g.a === s.id) { r.merge = [...new Set([...(r.merge || []), g.b])]; continue; } const lo = store.get('systems', g.a); if (!lo) continue; const r2 = ((lo.trade = lo.trade || {}).routes = lo.trade.routes || {}); r2.merge = [...new Set([...(r2.merge || []), g.b])]; store.put('systems', lo, 0); } }
  else if (a === 'tableReset') delete t.table;
  else if (a === 'tagDel') t.tags = (t.tags || []).filter(x => x !== b.dataset.tag);
  else if (a === 'tagSug') t.tags = [...new Set([...(t.tags || []), b.dataset.tag])];
  else if (a === 'tagRoll') { const free = R.TRADE_TAGS.filter(x => !(t.tags || []).includes(x.key)); const x = free[Math.floor(Math.random() * free.length)]; t.tags = [...(t.tags || []), x.key]; logRoll({ label: `${s.name}: trade tag ${x.name}`, total: 0 }); }
  else if (a === 'scheme' || a === 'schemeAsk') {
    const key = $(`#sch-${s.id}`, b.closest('.trade-profile'))?.value || 'favor'; const tpl = R.SCHEMES.find(x => x.key === key);
    const tags = t.tags || []; const slots = t.slots || {};
    const fill = k => slots[k] || R.TRADE_TAGS.find(x => x.key === tags[0])?.[k]?.[0] || ({ place: 'the old quarter of the downport' }[k]) || `the ${k}`;
    const text = tpl.text.replace(/\{(\w+)\}/g, (_, k) => fill(k));
    t.scheme = { key, text };
    if (a === 'schemeAsk') {
      save(s, 0);
      const out = b.closest('.trade-profile').querySelector('.claude-out'); out.innerHTML = '<p class="muted">Asking Claude…</p>';
      try { const res = await askClaude(`Write a one-paragraph Mongoose Traveller 2nd edition adventure hook for a trading crew on ${s.name} (UWP ${s.uwp}${s.allegiance ? ', allegiance ' + s.allegiance : ''}). It follows the Suns of Gold template "${tpl.name}": ${text}. Trade tags: ${tags.join(', ') || 'none'}. Keep it to Third Imperium terms.`, x => { out.innerHTML = claudeHTML(x); }); out.innerHTML = claudeHTML(res); }
      catch (err) { out.innerHTML = `<p class="muted">${esc(err?.message || 'Ask Claude is not available here.')}</p>`; }
      return true;
    }
  }
  else if (a === 'rival') { const p = k => R.RIVAL[k][Math.floor(Math.random() * R.RIVAL[k].length)]; t.rivals = [...(t.rivals || []), { scheme: p('scheme'), ceo: p('ceo'), strength: p('strength'), attitude: p('attitude'), problem: p('problem'), business: p('business') }]; }
  else if (a === 'rivalDel') t.rivals.splice(+b.dataset.i, 1);
  else return false;
  if (!Object.keys(r).length) delete t.routes;
  save(s, 0); rerender(); return true;
}

// Map layer: a line along each route's jump path, thicker for busier routes
export function routeLayer(center, visible) {
  const o = tradeOpts(); if (!o.routes) return '';
  const segs = [...routeInfo().segs.values()].filter(g => visible(g.a) || visible(g.b));
  return `<g class="routes" pointer-events="none">${segs.map(({ a, b, cls }) => { const [x1, y1] = center(a), [x2, y2] = center(b); return `<line class="route ${cls}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-width="${R.FT_ROUTE.find(x => x.key === cls).width}"/>`; }).join('')}</g>`;
}
