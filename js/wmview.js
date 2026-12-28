// World map dialog: flat icosahedral hex map (canvas terrain + SVG overlay) and a spinning globe.
import * as W from './wbh.js';
import * as M from './worldmap.js';
import { esc, modal, saveFile } from './ui.js';
import { opts } from './campaign.js';
import { hexHazardLine } from './hazui.js';
import { creaturesFor, encounterDialog } from './creatures.js';

const cache = new Map();
function getMap(P, method) {
  const key = P.seed + '|' + method;
  if (!cache.has(key)) { cache.set(key, M.generate(P, { method })); if (cache.size > 12) cache.delete(cache.keys().next().value); }
  return cache.get(key);
}
const fmtPop = n => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n >= 1e3 ? `${Math.round(n / 1e3)} thousand` : String(n));
const C = k => `${Math.round(k - 273)}°C`;

export function paramsFor(rec, sys, b) {
  const grp = W.groups(sys).find(g => g.label === b.w.group) || W.groups(sys)[0];
  return M.worldParams({ rec, sys, body: b, lum: W.lumAt(sys, b.w.group, b.w.orbit), au: b.w.au, starDiam: grp.star?.diam || 1 });
}

export function openWorld(rec, sys, b) {
  const P = paramsFor(rec, sys, b);
  const st = { method: 1, grid: true, hexFill: false, tab: 'flat', spin: true, lon: 0, raf: 0 };
  const m = modal(`${b.name} · world map`, '<p>Generating…</p>', { wide: true, onClose: () => cancelAnimationFrame(st.raf) });
  m.el.parentElement.classList.add('xwide');
  let map, globe;
  const S = 110; // triangle side in px for the flat map
  function draw() {
    cancelAnimationFrame(st.raf);
    map = getMap(P, st.method);
    const legend = Object.entries(map.stats).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="wm-key"><i style="background:rgb(${M.BIOMES[k].col.join(',')})"></i>${esc(M.BIOMES[k].name)} ${Math.round(n / map.cells.length * 100)}%</span>`).join('');
    const cities = map.cities.map(c => `<li>${c.port ? `<b>Starport ${esc(c.port)}</b> · ` : ''}${esc(c.cls)}${c.domed ? ' (sealed habitat)' : ''}: ${fmtPop(c.pop)} <span class="muted">${Math.round(c.cell.lat)}° lat · ${M.BIOMES[c.cell.biome].name}</span></li>`).join('');
    m.el.innerHTML = `
      <div class="row wrap">
        <div class="seg" role="tablist"><button data-tab="flat" class="${st.tab === 'flat' ? 'on' : ''}">Flat map</button><button data-tab="globe" class="${st.tab === 'globe' ? 'on' : ''}">Globe</button></div>
        <label class="inline">Hexes <select id="wm-method"><option value="1" ${st.method === 1 ? 'selected' : ''}>7 per triangle (WBH method 1)</option><option value="2" ${st.method === 2 ? 'selected' : ''}>Size per triangle, 1,000 km (method 2)</option></select></label>
        <label class="check"><input type="checkbox" id="wm-grid" ${st.grid ? 'checked' : ''}> Hex grid</label>
        <label class="check"><input type="checkbox" id="wm-fill" ${st.hexFill ? 'checked' : ''}> Colour whole hexes</label>
        <button class="ghost" data-dl="png">Download PNG</button><button class="ghost" data-dl="svg">Download SVG</button>
      </div>
      <div id="wm-stage">${st.tab === 'flat' ? '<div class="wm-flat"><canvas id="wm-canvas"></canvas><svg id="wm-svg"></svg></div>' : '<div class="wm-globe"><canvas id="wm-globe" width="420" height="420"></canvas><label class="check"><input type="checkbox" id="wm-spin" ' + (st.spin ? 'checked' : '') + '> Spin</label> <span class="small muted">Drag to turn.</span></div>'}</div>
      <div class="wm-hover small" id="wm-hover">${P.locked ? 'Tidally locked: the map is turned so the bright side is at the top and the terminator runs along the middle (WBH p.137).' : 'Hover or tap a hex for details.'}</div>
      <div class="wm-legend small">${legend}</div>
      <div class="grid2">
        <div><h4>World</h4><p class="small">Diameter ${Math.round(P.diamKm).toLocaleString()} km · one hex ≈ ${Math.round(map.hexKm).toLocaleString()} km across · ${map.cells.length} hexes · mean ${P.temp} K (${C(P.temp)}) · axial tilt ${Math.round(P.tilt)}° · ${map.world.nP ? map.world.nP + ' plates' : 'no active plates'} · ${map.rivers.lines.length ? 'rivers shown in blue' : 'no rivers'}</p>
        ${P.estimated.length ? `<p class="small muted">Estimated from the UWP (no WBH detail): ${esc(P.estimated.join(', '))}.</p>` : ''}</div>
        <div><h4>Cities</h4>${map.urb ? `<p class="small">Population ${fmtPop(map.urb.total)} · PCR ${map.urb.pcr} · ${Math.round(map.urb.pct)}% urban · ${map.urb.n} major ${map.urb.n === 1 ? 'city' : 'cities'} holding ${fmtPop(map.urb.majorPop)}${map.urb.n > 10 ? ' (largest 10 shown)' : ''} (WBH p.150-152)</p>` : ''}${cities ? `<ul class="small">${cities}</ul>` : '<p class="small muted">No population.</p>'}</div>
      </div>`;
    if (st.tab === 'flat') drawFlat(); else drawGlobe();
  }
  function drawFlat() {
    const cv = m.el.querySelector('#wm-canvas'), svg = m.el.querySelector('#wm-svg');
    const r = M.rasterFlat(map, S);
    cv.width = r.width; cv.height = r.height; cv.getContext('2d').drawImage(r, 0, 0);
    svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    svg.innerHTML = M.overlaySVG(map, S, { grid: st.grid || st.hexFill, hexFill: st.hexFill });
  }
  function drawGlobe() {
    if (!globe) globe = M.globeTexture(map, 512);
    const cv = m.el.querySelector('#wm-globe'); const ctx = cv.getContext('2d');
    let last = performance.now();
    const tick = now => {
      if (!cv.isConnected) return;
      if (st.spin) st.lon += (now - last) / 1000 * 0.35;
      last = now;
      M.drawGlobe(ctx, globe, cv.width, st.lon, P.locked ? 0.9 : 0.3);
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
    let drag = null;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, lon: st.lon }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (drag) st.lon = drag.lon - (e.clientX - drag.x) / 120; });
    cv.addEventListener('pointerup', () => { drag = null; });
  }
  function hover(key) {
    const c = map.cells.find(x => x.key === key); if (!c) return;
    const el = m.el.querySelector('#wm-hover');
    el.innerHTML = `<b>${esc(M.BIOMES[c.biome].name)}</b> · latitude ${Math.round(c.lat)}° · ${c.km >= 0 ? `${W.fmt(c.km, 1)} km above` : `${W.fmt(-c.km, 1)} km below`} ${P.liquid ? 'sea level' : 'datum'} · mean ${Math.round(c.T)} K (${C(c.T)}), summer ${Math.round(c.Thi)} K, winter ${Math.round(c.Tlo)} K · moisture ${Math.round(c.moist * 100)}%${c.river ? ' · river' : ''}${c.coast ? ' · coast' : ''}${c.city ? ` · <b>${esc(c.city.cls)} of ${fmtPop(c.city.pop)}</b>${c.city.port ? `, starport ${esc(c.city.port)}` : ''}` : ''}`;
    if (opts().hazards) el.innerHTML += hexHazardLine(c, c.biome);
    if (opts().animals) { const body = encBody(c.biome); const n = creaturesFor(body).length; el.innerHTML += `<br><button class="ghost" data-enc="${esc(c.biome)}">Animal encounter here${n ? ` (${n} fit)` : ' (none fit)'}</button>`; }
  }
  const encBody = biome => { const ph = (b.m || b.w)?.phys || {}; return { name: b.name, hex: rec.id, atm: ph.atm ?? P.atm ?? 6, hyd: ph.hyd ?? P.hyd ?? 5, gg: false, biomass: ph.biomass ?? null, biomes: [biome] }; };
  m.el.addEventListener('mouseover', e => { const h = e.target.closest('[data-cell]'); if (h) hover(h.dataset.cell); });
  m.el.addEventListener('click', e => {
    const h = e.target.closest('[data-cell]'); if (h) { hover(h.dataset.cell); return; }
    const bt = e.target.closest('button'); if (!bt) return;
    if (bt.dataset.tab) { st.tab = bt.dataset.tab; draw(); }
    if (bt.dataset.dl) download(bt.dataset.dl);
    if (bt.dataset.enc) encounterDialog({ body: encBody(bt.dataset.enc), biome: bt.dataset.enc });
  });
  m.el.addEventListener('change', e => {
    if (e.target.id === 'wm-method') { st.method = +e.target.value; globe = null; draw(); }
    if (e.target.id === 'wm-grid') { st.grid = e.target.checked; draw(); }
    if (e.target.id === 'wm-fill') { st.hexFill = e.target.checked; draw(); }
    if (e.target.id === 'wm-spin') st.spin = e.target.checked;
  });
  function download(kind) {
    const name = `${b.name.replace(/\W+/g, '_')}_${rec.id}_map`;
    const r = M.rasterFlat(map, 220);
    const overlay = M.overlaySVG(map, 220, { grid: st.grid || st.hexFill, hexFill: st.hexFill });
    const css = `.wm-hex{fill-opacity:${st.hexFill ? 1 : 0};stroke:#0004;stroke-width:.6}.wm-tri{fill:none;stroke:#0008;stroke-width:1.2}.wm-river{stroke:#3a6fb0;stroke-linecap:round}.wm-mtn{fill:none;stroke:#3b2f25;stroke-width:1.4}.wm-city{fill:#fff;stroke:#111;stroke-width:1.5}.wm-city.dome{fill:#cfe3ff}.wm-port{fill:#d71920;stroke:#fff;stroke-width:1}.wm-port-t{fill:#fff;font:bold 10px sans-serif;text-anchor:middle}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.width} ${r.height}" width="${r.width}" height="${r.height}"><style>${css}</style><image href="${r.toDataURL('image/png')}" width="${r.width}" height="${r.height}"/>${overlay}</svg>`;
    const save = (blob, ext) => saveFile(`${name}.${ext}`, blob);
    if (kind === 'svg') return save(new Blob([svg], { type: 'image/svg+xml' }), 'svg');
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = r.width; c.height = r.height; c.getContext('2d').drawImage(img, 0, 0); c.toBlob(bl => save(bl, 'png')); };
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  }
  setTimeout(draw, 20);
}
