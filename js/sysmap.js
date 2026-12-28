// System map and in-system travel dialog: orbits drawn on an Orbit# scale, bodies at their positions
// on the campaign date, star jump shadows, distances and transit times, jump points and refuelling.
import * as store from './store.js';
import * as W from './wbh.js';
import * as T from './travel.js';
import { esc, modal, toast, saveFile } from './ui.js';
import { currentShipId } from './ship.js';
import { openWorld } from './wmview.js';
import { opts, advance } from './campaign.js';
import { jumpDialog } from './shipx.js';
import { JUMP_FROM } from './companion.js';
import * as LG from './log.js';

const STAR_COL = { O: '#9bb0ff', B: '#aabfff', A: '#cad7ff', F: '#f8f7ff', G: '#fff1c9', K: '#ffd2a1', M: '#ffb46b' };
const SPECIAL_COL = { 'Brown Dwarf': '#a0522d', 'White Dwarf': '#e8eef8', 'Neutron Star': '#9cf', Pulsar: '#9cf', 'Black Hole': '#111' };
const starCol = s => SPECIAL_COL[s.special] || STAR_COL[s.type] || '#fff';
const THRUSTS = [1, 2, 3, 4, 5, 6];
// Core p.163 common distances (km)
const COMMON = [['Surface to orbit', 1e4], ['Planet to its satellite', 4e5], ['Close neighbour world', 45e6], ['Far neighbour world', 255e6], ['Close gas giant', 600e6], ['Far gas giant', 900e6]];

export function settings() { return { ...T.defaultSettings(), ...(store.get('meta', 'travel') || {}) }; }
function saveSettings(s) { store.put('meta', { ...s, id: 'travel' }, 0); }

function bodyColour(b) {
  if (b.kind === 'gas giant') return b.w.gg === 'GS' ? '#c9a46a' : '#d9b27c';
  if (b.kind === 'belt') return '#8c8378';
  const p = (b.m || b.w).phys || {};
  if (p.magma || p.molten || p.temp > 700) return '#d0603a';
  if (p.hyd >= 3 && p.liquid === 'H2O' && p.temp >= 273) return p.biomass > 0 ? '#3f8f5a' : '#3b78c9';
  if (p.temp != null && p.temp < 230) return '#c9d6e3';
  return '#a8957f';
}

// SVG for one star group: centre star(s), HZ band, shadow discs, orbits and bodies
function groupSVG(sys, gi, bodies, st, size, sel, hexKey) {
  const label = gi.label;
  const inGroup = bodies.filter(b => b.w.group === label && !b.m);
  const g = W.groups(sys).find(x => x.label === label) || W.groups(sys)[0];
  const maxO = Math.max(2, ...inGroup.map(b => b.w.orbit + 0.6), ...(g.idx === 0 ? sys.stars.filter(s => s.role !== 'companion' && s.role !== 'primary').map(s => Math.min(20, s.orbit) + 0.3) : [0]));
  const cx = size / 2, cy = size / 2, r0 = 18, k = (size / 2 - 26 - r0) / Math.sqrt(maxO);
  // radius grows with √Orbit#: Orbit# is already roughly logarithmic in AU, and the root keeps inner worlds apart
  const R = o => r0 + Math.sqrt(Math.max(0, o)) * k;
  let s = '';
  // HZ (WBH p.48: HZCO ±1 Orbit#; below Orbit# 1 the steps are tenths)
  const hz = gi.hzco ?? 1; const hzIn = hz >= 1 ? Math.max(0, hz - 1) : Math.max(0, hz - 0.1), hzOut = hz >= 1 ? hz + 1 : hz + 0.1;
  s += `<circle cx="${cx}" cy="${cy}" r="${((R(hzIn) + R(hzOut)) / 2).toFixed(1)}" fill="none" stroke="var(--hz-band)" stroke-width="${Math.max(2, R(hzOut) - R(hzIn)).toFixed(1)}"><title>Habitable zone: Orbit# ${W.fmt(hzIn, 2)}–${W.fmt(hzOut, 2)}</title></circle>`;
  // jump shadows of the group's stars, drawn on the Orbit# scale
  for (const star of [g.star, g.comp].filter(Boolean)) {
    const km = T.starShadowKm(star, st.shadow); const o = W.auToOrbit(km / T.AU_KM);
    if (o > 0) s += `<circle class="sm-shadow" cx="${cx}" cy="${cy}" r="${R(o).toFixed(1)}"><title>${esc(star.desig)} jump shadow: ${T.fmtKm(km)} (Orbit# ${W.fmt(o, 2)})</title></circle>`;
  }
  for (const b of inGroup) {
    const r = R(b.w.orbit);
    s += b.kind === 'belt' ? `<circle class="sm-belt" cx="${cx}" cy="${cy}" r="${r.toFixed(1)}"/>` : `<circle class="sm-orbit" cx="${cx}" cy="${cy}" r="${r.toFixed(1)}"/>`;
  }
  // companion stars and, for the primary chart, the other star groups
  const stars = [g.star, g.comp].filter(Boolean);
  stars.forEach((star, i) => {
    const off = stars.length > 1 ? (i ? 7 : -7) : 0;
    const rad = star.special === 'Black Hole' ? 6 : Math.max(5, Math.min(12, 6 + Math.log10(Math.max(0.01, star.diam || 1)) * 4));
    s += `<circle cx="${cx + off}" cy="${cy}" r="${rad.toFixed(1)}" fill="${starCol(star)}" stroke="${star.special === 'Black Hole' ? '#f60' : '#0006'}"><title>${esc(star.desig)} ${esc(W.starName(star))}</title></circle>`;
  });
  if (g.idx === 0) {
    sys.stars.forEach((star, i) => {
      if (!i || star.role === 'companion') return;
      const a = T.angleAt(`${hexKey}:star:${i}`, Math.sqrt((star.au ?? W.orbitToAU(star.orbit)) ** 3 / Math.max(0.01, (sys.stars[0].mass || 1) + (star.mass || 0))), T.tYears(st));
      const r = R(Math.min(star.orbit, maxO - 0.3));
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      s += `<circle class="sm-orbit faint" cx="${cx}" cy="${cy}" r="${r.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${starCol(star)}" stroke="#0006"><title>Star ${esc(star.desig)} ${esc(W.starName(star))}, Orbit# ${star.orbit} (${W.fmt(star.au ?? W.orbitToAU(star.orbit), 2)} AU)</title></circle><text class="sm-lbl" x="${(x + 9).toFixed(1)}" y="${(y + 4).toFixed(1)}">${esc(star.desig)}</text>`;
    });
  }
  const t = T.tYears(st);
  for (const b of inGroup) {
    if (b.kind === 'belt') { s += `<text class="sm-lbl muted" x="${cx + 3}" y="${(cy - R(b.w.orbit) - 3).toFixed(1)}">${esc(b.name)}</text><circle class="sm-hit" data-body="${esc(b.key)}" cx="${cx}" cy="${(cy - R(b.w.orbit)).toFixed(1)}" r="8"><title>${esc(b.name)}</title></circle>`; continue; }
    const a = T.angleAt(`${hexKey}:${b.w.id}`, b.w.period, t);
    const x = cx + R(b.w.orbit) * Math.cos(a), y = cy + R(b.w.orbit) * Math.sin(a);
    const rad = b.kind === 'gas giant' ? 6.5 : b.kind === 'station' ? 3 : 4.2;
    const moons = bodies.filter(m => m.m && m.w === b.w);
    moons.forEach((m, j) => {
      const ma = T.moonAngle(b.w, m.m, m.mi, t, hexKey); const mr = rad + 4 + j * 2.6;
      s += `<circle class="sm-moon ${sel === m.key ? 'sel' : ''}" data-body="${esc(m.key)}" cx="${(x + mr * Math.cos(ma)).toFixed(1)}" cy="${(y + mr * Math.sin(ma)).toFixed(1)}" r="${sel === m.key ? 2.6 : 1.6}" fill="${bodyColour(m)}"><title>${esc(m.name)}</title></circle>`;
    });
    if (b.w.rings || b.w.ringList?.length) s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rad + 3}" ry="${(rad + 3) / 2.6}" fill="none" stroke="#c9b48a" stroke-width="1"/>`;
    s += `<circle class="sm-body ${sel === b.key ? 'sel' : ''} ${b.isMain ? 'main' : ''}" data-body="${esc(b.key)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad}" fill="${bodyColour(b)}"><title>${esc(b.name)}</title></circle>`;
    s += `<text class="sm-lbl ${b.isMain ? 'main' : ''}" x="${(x + rad + 3).toFixed(1)}" y="${(y - rad).toFixed(1)}">${esc(b.isMain ? b.name + ' ★' : b.name.replace(/^[A-Z][a-z]* /, ''))}</text>`;
  }
  return `<svg viewBox="0 0 ${size} ${size}" class="sysmap" role="img" aria-label="Orbits of star group ${esc(label)}"><text class="sm-title" x="8" y="18">${esc(label === 'A' || label === 'Aab' ? 'Primary ' + label : 'Group ' + label)}</text>${s}</svg>`;
}

function timeRow(km, thrusts, shipG) {
  return thrusts.map(g => `<td class="${g === shipG ? 'hl' : ''}">${T.fmtTime(T.transitSeconds(km, g))}</td>`).join('');
}

function info(state) {
  const { rec, sys, sketch, st, bodies } = state;
  const ship = store.get('ships', currentShipId());
  const shipG = +ship?.thrust || 0;
  const t = T.tYears(st);
  const from = bodies.find(b => b.key === state.from) || bodies[0];
  const sel = bodies.find(b => b.key === state.sel) || from;
  if (!from) return '<p>No bodies in this system.</p>';
  const o = sel.m || sel.w; const p = o.phys || {};
  const jp = T.jumpPoint(sys, sel, t, rec.id, st.shadow);
  const facts = [];
  facts.push(`<b>${esc(sel.name)}</b> · ${esc(sel.kind)}${sel.isMain ? ' · mainworld' : ''}`);
  if (sel.m) facts.push(`Orbits ${esc(sel.w.name)} at ${T.fmtKm(sel.moonKm)}${sel.m.orbit?.period ? `, period ${W.fmt(sel.m.orbit.period / 24, 1)} days` : ''}`);
  else facts.push(`Orbit# ${W.fmt(sel.w.orbit, 2)} · ${W.fmt(sel.w.au, 3)} AU (${T.fmtKm(sel.w.au * T.AU_KM)}) from ${esc(sel.w.group)} · year ${W.fmt(sel.w.period, 2)} Terran years`);
  if (sel.diamKm) facts.push(`Diameter ${Math.round(sel.diamKm).toLocaleString()} km · 100 diameters = ${T.fmtKm(T.bodyShadowKm(sel.diamKm))}`);
  if (p.temp != null && sel.kind !== 'gas giant') facts.push(`Mean ${p.temp} K${p.atm != null ? ` · Atm ${W.fmt(p.atm)} Hyd ${p.hyd ?? 0}` : ''}${p.gravity ? ` · ${W.fmt(p.gravity, 2)} G` : ''}`);
  if (o.social?.uwp) facts.push(`Settled: <b>${esc(o.social.uwp)}</b>`);
  const canMap = ['world', 'moon'].includes(sel.kind) && (sel.kind !== 'moon' || (sel.m?.size ?? 0) !== 'S');
  const jumpLine = `<p>Safe jump distance: <b>${T.fmtKm(jp.km)}</b> from ${esc(sel.name)}, set by the ${esc(jp.by.what || '100 diameters')}${jp.masked ? ' <span class="tag warn">masked by the star</span>' : ''}</p>`;
  const jumpRows = `<tr><th>Time to jump point</th>${timeRow(jp.km, THRUSTS, shipG)}</tr>`;
  const jh = jp.km > 0 ? T.transitSeconds(jp.km, shipG || 1) / 3600 : 0;
  const jv = opts().jumpVariance;
  const jumpBtns = ship ? `<div class="row wrap">${jh ? `<button class="ghost" data-tojp="${jh.toFixed(2)}">Travel to the jump point (${T.fmtTime(jh * 3600)})</button>` : ''}${jv ? `<span class="small">Jump from ${esc(sel.name)}:</span>${['clear', 'in100', 'in10'].map(k => `<button class="${k === 'clear' ? 'primary' : 'ghost'}" data-jumpfrom="${k}">${esc(JUMP_FROM[k].label)}${JUMP_FROM[k].dm ? ` (DM${JUMP_FROM[k].dm})` : ''}</button>`).join('')}` : ''}</div>` : '';
  const list = bodies.filter(b => b.kind !== 'belt' || true).map(b => {
    const d = T.distance(sys, from, b, t, rec.id);
    return `<tr class="${b.key === sel.key ? 'sel' : ''}"><td><button class="link" data-pick="${esc(b.key)}">${esc(b.name)}</button>${b.isMain ? ' ★' : ''}</td><td>${T.fmtKm(d.now)}</td><td>${T.fmtTime(T.transitSeconds(d.now, shipG || 1))}${b.key !== from.key && d.now > 0 ? ` <button class="ghost tiny" data-travel="${esc(b.key)}" data-h="${(T.transitSeconds(d.now, shipG || 1) / 3600).toFixed(2)}" title="Advance the clock by the trip time and travel from there">Travel</button>` : ''}</td><td class="muted">${T.fmtKm(d.min)} – ${T.fmtKm(d.max)}</td></tr>`;
  }).join('');
  // fuel
  const need = ship ? Math.max(0, (+ship.fuel?.max || 0) - (+ship.fuel?.cur || 0)) : null;
  const jf = ship ? T.jumpFuel(+ship.tons || 0, +ship.jump || 1) : null;
  const fuelTons = need || jf || 0;
  const fuel = T.fuelSources(sys, rec).map(f => {
    const d = T.distance(sys, from, f.body, t, rec.id).now;
    const trip = T.transitSeconds(d, shipG || 1);
    let extra = '';
    if (f.kind === 'starport' || f.kind === 'spaceport') extra = ship ? `${fuelTons} t: Cr${(fuelTons * f.cost).toLocaleString()}, about 3.5 hours (1D)` : '';
    if (f.kind === 'skim') {
      if (ship && ship.streamlined === false) extra = '<span class="bad">Ship is not streamlined: needs fuel scoops</span>';
      else if (ship) extra = `${fuelTons} t: ${Math.ceil(fuelTons / (0.01 * (+ship.tons || 1)))} passes, about ${T.fmtTime(T.skimSeconds(fuelTons, +ship.tons))} in the Deep layer`;
    }
    if ((f.kind === 'water' || f.kind === 'ice') && ship) extra = ship.streamlined === false ? '<span class="bad">Ship cannot land: use small craft</span>' : 'Time to pump or mine: Referee\'s call';
    const refine = f.fuel === 'unrefined' && ship?.fuelProc > 0 ? ` · processor refines it in ${W.fmt(T.refineDays(fuelTons, +ship.fuelProc) * 24, 1)} h` : '';
    return `<li><b>${esc(f.body.name)}</b> <span class="tag ${f.fuel === 'refined' ? 'ok' : f.fuel ? 'warn' : ''}">${esc(f.fuel || 'no fuel')}</span> ${d ? `<span class="muted">${T.fmtKm(d)}, ${T.fmtTime(trip)} away</span>` : ''}<br><span class="small">${esc(f.note)}</span>${extra ? `<br><span class="small">${extra}${refine}</span>` : ''}</li>`;
  }).join('');
  return `
    <div class="sm-facts">${facts.map(f => `<div>${f}</div>`).join('')}
      <div class="row wrap"><button data-setfrom="${esc(sel.key)}" ${sel.key === from.key ? 'disabled' : ''}>Travel from here</button>${canMap ? `<button class="primary" data-worldmap="${esc(sel.key)}">World map</button>` : ''}</div></div>
    <h4>Jump</h4>${jumpLine}
    ${jumpBtns}
    <div class="tscroll"><table class="tt"><thead><tr><th></th>${THRUSTS.map(g => `<th class="${g === shipG ? 'hl' : ''}">${g}G</th>`).join('')}</tr></thead><tbody>${jumpRows}</tbody></table></div>
    <p class="small muted">Jumps need more than 100 diameters from every body and, with the method chosen, clear of each star's shadow (Core p.157, WBH p.18). Jumping inside the limit: Engineer (j-drive) DM−4 inside 100 diameters, DM−8 inside 10 (Companion p.140, optional). ${ship ? `${esc(ship.name)}: Jump-${ship.jump} uses ${jf} tons; the jump lasts ${opts().jumpVariance ? '160 hours ± the time variance roll (Companion p.141)' : '148 + 6D hours (about a week)'}.` : ''}</p>
    <h4>Distances from ${esc(from.name)}</h4>
    <p class="small muted">Times at ${shipG ? `${shipG}G (${esc(ship.name)})` : '1G'}, accelerating to the midpoint and decelerating: time = 2 × √(distance ÷ acceleration) (Core p.163). Positions are for the date above; the range is closest to farthest.</p>
    <div class="tscroll"><table class="tt"><thead><tr><th>To</th><th>Now</th><th>Time</th><th>Range</th></tr></thead><tbody>${list}</tbody></table></div>
    <h4>Refuelling${ship ? ` · ${esc(ship.name)} needs ${fuelTons} t` : ''}</h4>
    <ul class="fuel">${fuel || '<li>No fuel sources found.</li>'}</ul>
    <details><summary>Common distances (Core p.163)</summary><div class="tscroll"><table class="tt"><thead><tr><th></th>${THRUSTS.map(g => `<th>${g}G</th>`).join('')}</tr></thead><tbody>${COMMON.map(([n, km]) => `<tr><th>${n} <span class="muted">${T.fmtKm(km)}</span></th>${timeRow(km, THRUSTS, shipG)}</tr>`).join('')}</tbody></table></div></details>
    ${sketch ? '<p class="small warn-box">This system has only a UWP line, so the stars, orbits and other worlds are a repeatable sketch built with the WBH rules around the known mainworld. Detail it with the WBH wizard to fix them.</p>' : ''}`;
}

function body(state) {
  const { sys, st, bodies, rec } = state;
  const gis = sys.groupInfo?.length ? sys.groupInfo : [{ label: sys.worlds?.[0]?.group || 'A', hzco: 1 }];
  const used = gis.filter((g, i) => i === 0 || bodies.some(b => b.w.group === g.label));
  const charts = used.map((g, i) => groupSVG(sys, g, bodies, st, i === 0 ? 560 : 300, state.sel, rec.id)).join('');
  return `
    <div class="row wrap sm-controls">
      <label class="inline">Year <input id="sm-year" class="short" type="number" value="${st.year}"></label>
      <label class="inline">Day <input id="sm-day" class="short" type="number" min="1" max="365" value="${st.day}"></label>
      <label class="inline">Hour <input id="sm-hour" class="short" type="number" min="0" max="23" value="${st.hour || 0}"></label>
      <button class="ghost" data-step="1">+1 h</button><button class="ghost" data-step="6">+6 h</button><button class="ghost" data-step="24">+1 day</button><button class="ghost" data-step="168">+1 week</button><button class="ghost" data-step="720">+30 days</button>
      <label class="inline">Star shadows <select id="sm-shadow">${Object.entries(T.SHADOW_METHODS).map(([k, v]) => `<option value="${k}" ${st.shadow === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <button class="ghost" data-dl="svg">Download SVG</button>
    </div>
    <div class="sm-layout"><div class="sm-charts">${charts}
      <p class="small muted">Radius grows with the square root of Orbit#, so inner orbits are spread out. Green ring: habitable zone. Red disc: star jump shadow. Click a body for its details.</p></div>
      <div class="sm-info">${info(state)}</div></div>`;
}

export function openSystem(rec) {
  const model = T.systemModel(rec);
  if (!model) return;
  const { sys, sketch } = model;
  const bodies = T.travelBodies(sys);
  const main = bodies.find(b => b.isMain) || bodies[0];
  const state = { rec, sys, sketch, bodies, st: settings(), sel: main?.key, from: main?.key };
  const m = modal(`${rec.name || 'System'} ${rec.id} · system map and travel`, body(state), { wide: true });
  m.el.parentElement.classList.add('xwide');
  const redraw = () => { m.el.innerHTML = body(state); };
  // Travel inside the system: the ship (if it is in this hex) is now at that body
  const moveShip = to => { const sh = store.get('ships', currentShipId()); if (sh && to && sh.location?.hex === rec.id) { sh.location = { ...sh.location, body: to.name }; store.put('ships', sh, 0); } };
  m.el.addEventListener('click', e => {
    const hit = e.target.closest('[data-body]'); if (hit) { state.sel = hit.dataset.body; redraw(); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pick) { state.sel = b.dataset.pick; redraw(); }
    if (b.dataset.setfrom) { state.from = b.dataset.setfrom; redraw(); }
    if (b.dataset.step) { state.st = { ...state.st, ...T.addHours(state.st, +b.dataset.step) }; saveSettings(state.st); redraw(); }
    if (b.dataset.travel) { const to = bodies.find(x => x.key === b.dataset.travel); const fr = bodies.find(x => x.key === state.from); const sh = store.get('ships', currentShipId());
      if (sh && sh.location?.hex === rec.id) LG.chronicle('move', `Travelled from ${fr?.name || 'here'} to ${to?.name || 'there'} in ${rec.name || rec.id}, ${T.fmtTime(+b.dataset.h * 3600)}.`, { shipId: sh.id, hex: rec.id, data: { from: fr?.name, to: to?.name, hours: +b.dataset.h } });
      advance(+b.dataset.h, `${rec.name}: ${bodies.find(x => x.key === state.from)?.name} to ${to?.name}`); state.st = settings(); state.from = b.dataset.travel; state.sel = b.dataset.travel; moveShip(to); redraw(); }
    if (b.dataset.tojp) { advance(+b.dataset.tojp, `${rec.name}: to the jump point`); state.st = settings(); redraw(); toast('At the jump point'); }
    if (b.dataset.jumpfrom) { const ship = store.get('ships', currentShipId()); if (ship) { m.close(); jumpDialog(ship, { from: b.dataset.jumpfrom }); } }
    if (b.dataset.worldmap) { const bb = bodies.find(x => x.key === b.dataset.worldmap); if (bb) openWorld(rec, sys, bb); }
    if (b.dataset.dl === 'svg') {
      const svgs = [...m.el.querySelectorAll('svg.sysmap')];
      const css = `text{font:11px sans-serif;fill:#ddd}.sm-orbit{fill:none;stroke:#6668}.sm-orbit.faint{stroke-dasharray:3 4}.sm-belt{fill:none;stroke:#8c8378;stroke-width:5;stroke-dasharray:1 2}.sm-shadow{fill:#d7192022;stroke:#d7192066}`;
      const W0 = svgs.reduce((a, s) => a + s.viewBox.baseVal.width, 0), H0 = Math.max(...svgs.map(s => s.viewBox.baseVal.height));
      let x = 0; const inner = svgs.map(s => { const g = `<g transform="translate(${x},0)">${s.innerHTML.replace(/var\(--hz-band\)/g, '#2f7d4a66')}</g>`; x += s.viewBox.baseVal.width; return g; }).join('');
      const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}"><style>${css}</style><rect width="100%" height="100%" fill="#0b0b0c"/>${inner}</svg>`;
      saveFile(`${(rec.name || 'system').replace(/\W+/g, '_')}_${rec.id}_system.svg`, new Blob([out], { type: 'image/svg+xml' }));
    }
  });
  m.el.addEventListener('change', e => {
    if (e.target.id === 'sm-year') state.st.year = +e.target.value || 1105;
    else if (e.target.id === 'sm-day') state.st.day = Math.max(1, Math.min(365, +e.target.value || 1));
    else if (e.target.id === 'sm-hour') state.st.hour = Math.max(0, Math.min(23, +e.target.value || 0));
    else if (e.target.id === 'sm-shadow') state.st.shadow = e.target.value;
    else return;
    saveSettings(state.st); redraw();
  });
  if (sketch) toast('No WBH detail for this system: showing a repeatable sketch');
}
