// System panel additions for the Companion rules: starport detail (spec §2), law (§3), hazards (§10), UWP notes (§11), animals (§12).
import * as store from './store.js';
import * as C from './companion.js';
import * as H from './hazards.js';
import { parseUWP, charDM } from './rules.js';
import { nd, sum, rollExpr } from './dice.js';
import { $, esc, sgn, cr, modal, toast, logRoll, quickCheck, resultHTML, skillLevel } from './ui.js';
import { opts, now } from './campaign.js';
import { hazardsCard } from './hazui.js';
import { wantedHexes } from './crewx.js';
import { creaturesFor, encounterDialog } from './creatures.js';
import { systemModel, travelBodies } from './travel.js';
import * as P from './ports.js';
import * as EU from './econ-ui.js';
import * as WT from './worldtags.js';

const hexDist = (a, b) => { const cube = h => { const [c, r] = C.hexCR(h); const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; }; const [x1, y1, z1] = cube(a), [x2, y2, z2] = cube(b); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); };
const mainBody = s => { const md = systemModel(s); return md && !md.sketch ? travelBodies(md.sys).find(b => b.isMain) : null; };

export function lawLine(s, u) {
  const o = opts(); const p = s.port;
  const bits = [];
  if (o.portDetail && p?.law != null) bits.push(`<br><span class="small">Starport law ${p.law}: ${p.law >= 9 ? 'all weapons banned' : p.law >= 1 ? 'restrictions apply' : 'no law'}. The highport often follows interstellar norms; the downport follows local law.</span>`);
  if (o.law) bits.push('<br><span class="small">Category 2 is the polite limit; heavier draws attention. Category 4-5 kit may need paperwork when boarded.</span>');
  return bits.join('');
}

// The map panel's extras as parts (Option B puts each in its own drawer): uwp, hazards, animals; '' when off
export function extraParts(hex, s, u) {
  const o = opts(); const out = { uwp: '', hazards: '', animals: '' };
  if (o.uwpFlavour && u) {
    const mb = mainBody(s); const temp = mb ? (mb.m || mb.w).phys?.temp : null;
    const notes = H.uwpNotes(u, { codes: s.codes || [], zone: s.zone === 'R' ? 'R' : s.zone, temp });
    out.uwp = `<ul class="small uwpnotes">${notes.map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join('')}</ul><p class="small muted">Companion p.112-116</p>`;
  }
  if (o.hazards && u) {
    const mb = mainBody(s); const ph = mb ? (mb.m || mb.w).phys : null;
    out.hazards = hazardsCard({ name: s.name, size: u.size, atm: u.atm, hyd: u.hyd, phys: ph }, { title: 'Hazards (mainworld)' }).replace('<details class="hazards">', '<details class="hazards" open>');
  }
  if (o.animals && u) {
    const bodies = encounterBodies(s);
    const withC = bodies.map(b => ({ b, n: creaturesFor(b).length })).filter(x => x.n);
    if (withC.length) out.animals = `<div class="row wrap small"><b>Animal encounter:</b> ${withC.map(x => `<button class="ghost" data-mx="encounter" data-i="${bodies.indexOf(x.b)}">${esc(x.b.name)} (${x.n})</button>`).join('')}</div>`;
  }
  return out;
}
export function extraPanelHTML(hex, s, u) {
  const p = extraParts(hex, s, u);
  return (p.uwp ? `<details class="uwpnotes"><summary>What the UWP means <span class="muted small">(Companion p.112-116)</span></summary>${p.uwp}</details>` : '') + p.hazards.replace(' open>', '>') + p.animals;
}
// bodies of a system for encounters: the mainworld from the UWP, plus WBH bodies when detailed
export function encounterBodies(s) {
  const u = parseUWP(s.uwp); const out = [];
  const md = s.wbh ? systemModel(s) : null;
  if (md && !md.sketch) {
    for (const b of travelBodies(md.sys)) { const o = b.m || b.w; const p = o.phys || {}; if (b.kind === 'belt') continue; out.push({ name: b.name, hex: s.id, atm: b.kind.includes('gas giant') ? null : p.atm ?? (b.isMain ? u?.atm : 0), hyd: p.hyd ?? 0, gg: b.kind === 'gas giant', biomass: p.biomass ?? 0, biomes: null }); }
  } else if (u) out.push({ name: s.name, hex: s.id, atm: u.atm, hyd: u.hyd, gg: false, biomass: null, biomes: null });
  return out;
}

// Law at the port (the Map panel's Starport tab): customs and arms dealer buttons, and who is wanted here
export function lawPanelHTML(hex, s, u) {
  const o = opts(); if (!o.law) return '';
  const out = [];
  if (u) out.push(`<div class="row wrap"><button class="ghost" data-mx="customs">Customs check</button><button class="ghost" data-mx="arms">Find an arms dealer</button></div>`);
  const wanted = (wantedHexes().get(hex) || []);
  if (wanted.length) out.push(`<div class="warn-box small"><b>Wanted here:</b> ${wanted.map(x => `${esc(x.who)} (${esc(x.w.crime)}, ${esc(x.w.severity)}${x.w.hex !== hex ? ', by extradition from ' + esc(x.w.world) : ''})`).join('; ')}</div>`);
  return out.join('');
}
// Starport detail card (the Map panel's Starport tab); empty when the option is off
export function portPanelHTML(s, u) { return opts().portDetail && u ? portHTML(s, u) : ''; }
function portHTML(s, u) {
  const p = s.port;
  if (!p) return `<div class="row"><button class="ghost" data-mx="port">Port detail (Companion p.125-133)</button></div>`;
  const inst = (p.installations || []).map(k => C.PORT_INSTALLATIONS[k]).filter(Boolean);
  const eff = C.portTradeEffects(p);
  return `<details open class="port"><summary>Starport detail <span class="muted small">class ${esc(p.cls)}</span></summary>
    <div class="grid2 small">
      <label>Feature<select data-mxk="feature"><option value="">None</option>${Object.values(C.PORT_FEATURES).map(f => `<option value="${f.key}" ${f.key === p.feature ? 'selected' : ''}>${esc(f.text)}</option>`).join('')}</select></label>
      ${p.feature === 'specialist' ? `<label>Specialist type<select data-mxk="specialist">${Object.values(C.SPECIALIST).map(x => `<option ${x === p.specialist ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` : ''}
      <label>Event<select data-mxk="event"><option value="">None</option>${Object.values(C.PORT_EVENTS).map(f => `<option value="${f.key}" ${f.key === p.event ? 'selected' : ''}>${esc(f.text)}</option>`).join('')}</select></label>
      <label>Starport law<input type="number" min="0" data-mxk="law" value="${esc(p.law)}"></label></div>
    <ul class="small">${inst.map(x => `<li><b>${esc(x.name)}:</b> ${esc(x.text)}</li>`).join('') || '<li class="muted">No installations beyond the port.</li>'}
      <li><b>Security:</b> ${esc(p.enforcement?.text)} <span class="muted">(${p.enforcement?.roll})</span></li><li><b>Defences:</b> ${esc(p.defence?.text)} <span class="muted">(${p.defence?.roll})</span></li>
      ${p.corpMarkup ? `<li>Corporate markup +${p.corpMarkup}% (interpretation 8)</li>` : ''}${p.piracyMarkup ? `<li>Repairs and maintenance +${p.piracyMarkup}%</li>` : ''}
      ${p.newMarket ? `<li>New market: freight to ${esc(p.newMarket.hexes.map(h => store.get('systems', h)?.name || h).join(', '))} ×3, +${p.newMarket.bonus}%</li>` : ''}
      ${eff.warn.map(w => `<li class="neg">${esc(w)}</li>`).join('')}</ul>
    ${opts().portTrade ? `<p class="small muted">Trade effects apply in the Trade view: ${esc(eff.list.map(([a]) => a).join(', ') || 'none')}.</p>` : ''}
    <button class="ghost" data-mx="port">Reroll</button></details>`;
}

export function action(b, s, rerender) {
  const a = b.dataset.mx; const u = parseUWP(s.uwp);
  if (a === 'port') {
    const p = C.rollPort(u.port, s.bases, u.law);
    if (p.event === 'newMarket') {
      const near = store.all('systems').filter(x => x.id !== s.id && hexDist(x.id, s.id) <= 2);
      const n = rollExpr('D3').total; const hexes = [];
      while (hexes.length < Math.min(n, near.length)) { const x = near[Math.floor(Math.random() * near.length)].id; if (!hexes.includes(x)) hexes.push(x); }
      p.newMarket = { hexes, bonus: sum(nd(2)) * 5 };
    }
    p.rolledAt = now(); s.port = p;
    logRoll({ label: `${s.name}: starport detail: ${C.featureText(p)}; event ${C.eventText(p)}; law ${p.law}; ${p.enforcement.text}; ${p.defence.text}`, total: p.law });
    store.put('systems', s, 0); rerender(); return;
  }
  if (a === 'customs') {
    const chars = store.all('chars');
    const m = modal('Customs check', `<p class="small">Carrying Category 4-5 kit anywhere may mean showing paperwork when boarded (Companion p.136). Deception or Persuade against the referee's difficulty.</p>
      <div class="grid2"><label>Who<select id="cu-w">${chars.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label><label>Skill<select id="cu-s"><option>Deception</option><option>Persuade</option></select></label>
      <label>Difficulty<select id="cu-d">${[6, 8, 10, 12, 14].map(d => `<option value="${d}" ${d === 8 ? 'selected' : ''}>${d}+</option>`).join('')}</select></label></div><button class="primary" id="cu-go">Roll</button><div id="cu-out"></div>`);
    $('#cu-go', m.el).onclick = () => { const c = store.get('chars', $('#cu-w', m.el).value); const sk = $('#cu-s', m.el).value; const r = quickCheck(`${c?.name}: customs (${sk}) at ${s.name}`, (c ? skillLevel(c, sk).level : -3) + charDM(c?.chars?.INT ?? 7), +$('#cu-d', m.el).value); $('#cu-out', m.el).innerHTML = resultHTML(r); };
    return;
  }
  if (a === 'arms') {
    const chars = store.all('chars');
    const m = modal(`Arms dealers on ${s.name}`, `<p class="small">Streetwise (INT) − Law Level ${u.law}. The total gives the highest category on offer (Companion p.137). Under-the-counter price = list × (1 + 0.1 × (2D + Law)).</p>
      <label>Who<select id="ad-w">${chars.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label><button class="primary" id="ad-go">Roll</button><div id="ad-out"></div>`);
    $('#ad-go', m.el).onclick = () => {
      const c = store.get('chars', $('#ad-w', m.el).value);
      const dm = (c ? skillLevel(c, 'Streetwise').level : -3) + charDM(c?.chars?.INT ?? 7) - u.law;
      const d = nd(2); const tot = sum(d) + dm; const row = C.armsRow(tot);
      const hot = C.hotRow(sum(nd(2))).text; const mult = C.underCounterMult(sum(nd(2)), u.law);
      logRoll({ label: `${c?.name}: arms dealers on ${s.name} 2D ${sum(d)} ${sgn(dm)} = ${tot}: clean up to ${row.clean || 'none'}, hot up to ${row.hot === 6 ? 'almost anything' : row.hot}`, total: tot, dice: d });
      $('#ad-out', m.el).innerHTML = `<p><b>${tot}</b>: clean weapons up to Category ${row.clean || 'none'}; hot weapons up to ${row.hot === 6 ? 'almost anything' : 'Category ' + row.hot}.</p><p class="small">A hot weapon's story: ${esc(hot)}. Under-the-counter price ×${mult.toFixed(1)}. Weapons carried as documented cargo can be resold legally at a starport (p.138).</p>`;
    };
    return;
  }
  if (a === 'encounter') { const body = encounterBodies(s)[+b.dataset.i]; if (body) encounterDialog({ body }); }
}
export function change(el, s) {
  const k = el.dataset.mxk; if (!k || !s.port) return false;
  s.port[k] = k === 'law' ? Math.max(0, +el.value || 0) : el.value || null;
  if (k === 'feature' && el.value === 'specialist' && !s.port.specialist) s.port.specialist = 'Industrial';
  if (k === 'feature' && el.value === 'corporate' && s.port.corpMarkup == null) s.port.corpMarkup = 10 + sum(nd(2)) - 2;
  if (k === 'event' && el.value === 'piracy' && s.port.piracyMarkup == null) s.port.piracyMarkup = rollExpr('2D3')?.total * 10 || 40;
  store.put('systems', s, 0); return true;
}
// Warnings when moving the ship to a hex (wanted records)
export function arrivalWarnings(hex) {
  if (!opts().law) return [];
  return (wantedHexes().get(hex) || []).map(x => `${x.who} is wanted here (${x.w.crime})`);
}

// Extra context for the Ask Claude world prompt (spec 10, effects on other features)
export function claudeContext(s) {
  if (!s) return '';
  const o = opts(); const u = parseUWP(s.uwp); const out = [];
  if (o.uwpFlavour && u) out.push('Traveller Companion UWP notes: ' + H.uwpNotes(u, { codes: s.codes || [], zone: s.zone }).map(([k, v]) => `${k}: ${v}`).join('; '));
  if (o.portDetail && s.port) out.push(`Starport detail: feature ${C.featureText(s.port)}; event ${C.eventText(s.port)}; starport law ${s.port.law}; security ${s.port.enforcement?.text}; defences ${s.port.defence?.text}`);
  if (o.animals) { const names = store.all('creatures').filter(c => c.homeworlds?.includes(s.id)).map(c => c.name); if (names.length) out.push('Creatures placed on this world: ' + names.join(', ')); }
  const pc = P.claudeContext(s); if (pc) out.push(pc.trim());
  const ec = EU.claudeContext(s); if (ec) out.push(ec.trim());
  const wt = WT.claudeContext(s); if (wt) out.push(wt);
  return out.length ? '\n\n' + out.join('\n') : '';
}
