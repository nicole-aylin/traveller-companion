import * as store from './store.js';
import { parseUWP, makeUWP, tradeCodes, TRADE_CODE_NAMES, SIZE_DESC, ATM_DESC, ATM_GEAR, HYD_DESC, POP_DESC, GOV_DESC, GOV_CONTRABAND, PORT_DESC, tlDMs, BASE_TARGETS, ehex } from './rules.js';
import { nd, sum, d6 } from './dice.js';
import { $, esc, renderInto, modal, toast, confirmBox } from './ui.js';
import { currentShipId } from './ship.js';
import { starName, fmt } from './wbh.js';
import { openSystem } from './sysmap.js';
import { openWorld } from './wmview.js';
import { systemModel, travelBodies } from './travel.js';
import * as MX from './mapx.js';
import * as P from './ports.js';
import * as EU from './econ-ui.js';
import * as SX from './shipx.js';
import { opts } from './campaign.js';
import { wantedHexes } from './crewx.js';
import { nameBtn } from './names-ui.js';
import * as LG from './log.js';
import * as TF from './traffic.js';
import * as XB from './xboat.js';
import * as XU from './xboat-ui.js';
import * as F from './food.js';
import * as WT from './worldtags.js';
import * as WTU from './worldtags-ui.js';
import * as SU from './sheet-ui.js';

const COLS = 32, ROWS = 40, SUB = 'ABCDEFGHIJKLMNOP';
let view = 'A';          // subsector letter or 'all'
let selected = null;     // hex string
const ui = { drawer: null, legend: false };   // Option B: the open drawer or menu, and the legend box (spec 27)
const isPhone = () => matchMedia('(max-width: 860px)').matches;
let zoom = 1;
let linking = null;       // hex at the first end of a hand-made route
let news = null;          // news tool state { hex, from, to, res }; its path is highlighted
let proposal = null;      // a generated Xboat network shown before it is kept
export const selectHex = h => { selected = h; if (h) view = subOf(h); };

export const hexId = (c, r) => String(c).padStart(2, '0') + String(r).padStart(2, '0');
export const hexCR = h => [+String(h).slice(0, 2), +String(h).slice(2, 4)];
export const subOf = h => { const [c, r] = hexCR(h); return SUB[Math.floor((r - 1) / 10) * 4 + Math.floor((c - 1) / 8)] || 'A'; };
// Hex distance for Traveller's layout (odd columns up, even columns shifted down)
export function hexDist(a, b) {
  const cube = h => { const [c, r] = hexCR(h); const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; };
  const [x1, y1, z1] = cube(a), [x2, y2, z2] = cube(b);
  return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
}
export const sectorMeta = () => store.get('meta', 'sector') || { id: 'sector', name: 'Home Sector', subsectors: {} };

function bounds() {
  if (view === 'all') return [1, 1, COLS, ROWS];
  const i = SUB.indexOf(view); const c0 = (i % 4) * 8 + 1, r0 = Math.floor(i / 4) * 10 + 1;
  return [c0, r0, c0 + 7, r0 + 9];
}

const R = 40, H = Math.sqrt(3) * R;
const center = (c, r) => [(c - 1) * 1.5 * R + R, (r - 1) * H + ((c - 1) % 2 ? H : H / 2)];
const hexPts = (x, y) => [0, 60, 120, 180, 240, 300].map(a => { const t = a * Math.PI / 180; return `${(x + R * Math.cos(t)).toFixed(1)},${(y + R * Math.sin(t)).toFixed(1)}`; }).join(' ');

function svgMap() {
  const [c0, r0, c1, r1] = bounds();
  const [ox, oy] = center(c0, r0);
  const minx = ox - R - 2, miny = oy - H / 2 - 2;
  const [ex] = center(c1, r1);
  const w = ex + R + 2 - minx, h = (r1 - r0 + 1) * H + H / 2 + 4;
  const ship = store.get('ships', currentShipId());
  const here = ship?.location?.hex; const J = +ship?.jump || 0;
  const small = view === 'all';
  const wanted = opts().law ? wantedHexes() : null;
  // Two passes: hex cells (the click targets), then routes, then world symbols that let clicks through
  let base = '', out = '';
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
    const id = hexId(c, r); const [x, y] = center(c, r); const s = store.get('systems', id);
    const inJump = here && J && id !== here && hexDist(id, here) <= J;
    const cls = ['hex', id === selected ? 'sel' : '', inJump ? 'jump' : '', id === here ? 'here' : '', id === linking ? 'linking' : ''].join(' ');
    base += `<g class="${cls}" data-hex="${id}" tabindex="-1"><polygon points="${hexPts(x, y)}"/>`;
    if (!small) base += `<text class="hexnum" x="${x}" y="${y - H / 2 + 11}">${id}</text>`;
    base += '</g>';
    out += '<g class="hexc">';
    if (s) {
      const u = parseUWP(s.uwp) || {};
      const water = u.hyd >= 4; const belt = u.size === 0;
      if (s.zone === 'A' || s.zone === 'R') out += `<circle class="zone ${s.zone === 'R' ? 'red' : 'amber'}" cx="${x}" cy="${y}" r="${R * 0.62}"/>`;
      out += belt ? `<g class="belt">${[[-6, -2], [4, -5], [6, 4], [-3, 5], [0, 0]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="2.2"/>`).join('')}</g>`
        : `<circle class="world ${water ? 'wet' : 'dry'}" cx="${x}" cy="${y}" r="${small ? 9 : 8}"/>`;
      if (+String(s.pbg || '').charAt(2) > 0) out += `<circle class="gg" cx="${x + 18}" cy="${y - 14}" r="3.5"/>`;
      if (/N|K/.test(s.bases || '')) out += `<path class="base" d="M${x - 22} ${y - 10} l4 -8 l4 8 z"/>`;
      if (/S|W/.test(s.bases || '')) out += `<path class="base scout" d="M${x - 22} ${y + 2} l4 8 l4 -8 z"/>`;
      if (!small) {
        out += `<text class="port" x="${x}" y="${y - 13}">${esc(u.port || '?')}</text>`;
        out += `<text class="wname ${(u.pop >= 9) ? 'hi' : ''}" x="${x}" y="${y + 23}">${esc((s.name || '').slice(0, 14))}</text>`;
      } else out += `<text class="wname tiny" x="${x}" y="${y + 24}">${esc((s.name || '').slice(0, 10))}</text>`;
    }
    if (wanted?.has(id)) out += `<g class="wanted" data-hex="${id}"><title>Wanted: ${esc(wanted.get(id).map(w => w.who).join(', '))}</title><circle cx="${x - 16}" cy="${y + 14}" r="5"/><text x="${x - 16}" y="${y + 17}">!</text></g>`;
    if (id === here) out += `<path class="shipmark" d="M${x + 12} ${y + 6} l10 4 l-10 4 z"/>`;
    out += '</g>';
  }
  const vis = (c, r) => c >= c0 && c <= c1 && r >= r0 && r <= r1;
  const routes = EU.routeLayer(h => center(...hexCR(h)), h => vis(...hexCR(h))) + (proposal ? XB.layer(center, vis, { routes: store.all('routes').filter(r => r.source !== 'generated'), R }) + XB.layer(center, vis, { routes: proposal.routes, R, extra: ' preview' })
    : XB.layer(center, vis, { path: news?.res?.connected ? news.res.path : null, R }));
  return `<svg class="hexmap ${small ? 'small' : ''}" viewBox="${minx.toFixed(0)} ${miny.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" style="width:${small ? 100 * zoom * 2.4 : 100 * zoom}%" role="img" aria-label="Sector hex map">${base}${routes}<g class="hexcs" pointer-events="none">${out}</g></svg>`;
}

export function render(root) {
  const meta = sectorMeta();
  const count = store.all('systems').length;
  const s = selected ? store.get('systems', selected) : null;
  const ship = store.get('ships', currentShipId());
  const phone = isPhone();
  const subSel = `<select id="map-view" class="b-mapsel" aria-label="Subsector">${[...SUB].map(l => `<option value="${l}" ${view === l ? 'selected' : ''}>${esc(meta.name || 'Sector')} · ${phone ? l : 'Subsector ' + l}${meta.subsectors?.[l] ? ': ' + esc(meta.subsectors[l]) : ''}</option>`).join('')}<option value="all" ${view === 'all' ? 'selected' : ''}>${esc(meta.name || 'Sector')} · whole sector</option></select>`;
  const seg = `<div class="b-mapseg"><a href="#map" data-view="map" class="on">Sector map</a><a href="#create" data-view="create">Create system</a></div>`;
  const zoomBtns = `<button class="b-mapbtn" data-zoom="1" aria-label="Zoom in">+</button><button class="b-mapbtn" data-zoom="-1" aria-label="Zoom out">−</button>`;
  const shipBtn = ship?.location?.hex ? `<button class="b-mapbtn ship" data-goto="${esc(ship.location.hex)}" aria-label="Go to ${esc(ship.name)}">SHIP</button>` : '';
  const top = phone ? `<div class="b-maptop">${seg}<div class="b-maprow">${subSel}<button class="b-mapbtn wide" data-drawer="menu:tools">Tools ▾</button></div></div><div class="b-mapside">${zoomBtns}${shipBtn}</div>`
    : `<div class="b-maptop"><div class="b-maprow">${seg}${subSel}<button class="b-mapbtn" data-zoom="-1" aria-label="Zoom out">−</button><button class="b-mapbtn" data-zoom="1" aria-label="Zoom in">+</button>${shipBtn}<button class="b-mapbtn wide ${ui.legend ? 'on' : ''}" data-legend="1" aria-pressed="${ui.legend}">Legend</button><button class="b-mapbtn wide" data-drawer="menu:tools">Tools ▾</button></div></div>`;
  const card = selected ? (phone ? phoneCard(selected, s) : panel(selected, s)) : `<div class="b-mapcard-in"><h2 class="b-title" style="font-size:20px">Select a hex</h2><p class="b-sub">${count} systems in the sector. Tap a hex to see its system. Shaded hexes are within your ship's jump range.</p></div>`;
  renderInto(root, `
  <div class="b-map">
    <div class="b-mapstage">
      <div class="map-scroll">${svgMap()}</div>
      ${top}
      ${ui.legend || (phone && ui.drawer === 'legend') ? `<div class="b-legend">${XU.legendHTML()}</div>` : ''}
      ${proposal ? `<div class="b-mapnote">${XU.proposalHTML(proposal)}</div>` : ''}
      ${phone ? `<div class="b-mapcard" id="sys-panel">${card}</div>` : ''}
    </div>
    ${phone ? '' : `<aside class="b-mapcard side" id="sys-panel">${card}</aside>`}
  </div>${overlay(meta, s)}`);
}

function overlay(meta, s) {
  const d = ui.drawer; if (!d || d === 'legend') return '';
  if (d === 'menu:tools') return SU.menu('Map tools', [
    'Sector', ['Import sector data', 'Paste from travellermap.com or a SEC file', 'data-act="import"'], ['Fill empty hexes', `Roll for systems in ${view === 'all' ? 'the whole sector' : 'subsector ' + view}`, 'data-act="populate"'],
    ['Generate Xboat routes', 'Propose links, then keep or drop them', 'data-act="xgen"'], ['Sector and subsector names', esc(meta.name || ''), 'data-drawer="names"'],
    ...(isPhone() ? [['Legend', 'What the colours and marks mean', 'data-legend="1"', { on: ui.legend }]] : [])]);
  if (d === 'names') return SU.drawer('Sector and subsector names', `<label>Sector name<input id="sec-name" value="${esc(meta.name)}"></label>
    ${view !== 'all' ? `<label>Subsector ${view} name<input id="sub-name" value="${esc(meta.subsectors?.[view] || '')}"></label>` : '<p class="small muted">Pick a subsector on the map to name it.</p>'}`);
  if (!selected) { ui.drawer = null; return ''; }
  if (d === 'edit') return SU.drawer(s ? `Edit ${s.name || 'system'}` : `Hex ${selected}`, s ? `<div class="name-row"><label style="flex:1">System name<input id="sys-name" value="${esc(s.name)}"></label>${nameBtn('system', 'sys-name', { uwp: s.uwp, zone: s.zone })}</div>
    ${editHTML(selected, s, s.codes || (parseUWP(s.uwp) ? tradeCodes(parseUWP(s.uwp)) : [])).replace('<details>', '<details open>')}
    <div class="row end"><button class="danger ghost" data-delsys="${selected}">Delete system</button></div>` : '<p class="muted">No system recorded here.</p>');
  if (s && d === 'tags') return SU.drawer('World tags', WTU.panelHTML(s).replace('<details class="wtags" ', '<details class="wtags" open '), { wide: true });
  if (s && (d === 'uwp' || d === 'hazards')) { const u = parseUWP(s.uwp); const p = MX.extraParts(selected, s, u); return SU.drawer(d === 'uwp' ? 'What the UWP means here' : 'Hazards and animal encounter', d === 'uwp' ? p.uwp : p.hazards + p.animals); }
  if (s && d === 'notes') return SU.drawer(`Notes · ${s.name}`, `<label>Notes<textarea id="sys-notes" rows="10">${esc(s.notes)}</textarea></label>`);
  if (d === 'details' && !isPhone()) { ui.drawer = null; return ''; }   // the desktop shows the card beside the map
  if (d === 'details') return SU.drawer(s ? s.name || selected : `Hex ${selected}`, panel(selected, s), { wide: true });
  ui.drawer = null; return '';
}

const quickLine = (s, u, codes) => u ? [`Starport ${u.port}`, ATM_DESC[u.atm] ? `${String(ATM_DESC[u.atm]).split(/[ (,]/)[0]} atmosphere` : '', `Pop ${ehex(u.pop)}`, `Law ${ehex(u.law)}`, `TL${u.tl}`, codes.join(' ')].filter(Boolean).join(' · ') : 'No UWP recorded';
function phoneCard(hex, s) {
  if (!s) return `<div class="b-mapcard-in"><div class="b-maphead"><h2 class="b-title" style="font-size:22px">Hex ${hex}</h2><span class="b-sub">No system recorded</span></div>
    <div class="b-grid" style="--n:3"><a class="btn primary" href="#create" data-wizard="${hex}">WBH wizard</a><button data-quick="${hex}">Quick roll</button><button data-blank="${hex}">By hand</button></div></div>`;
  const u = parseUWP(s.uwp); const codes = s.codes || (u ? tradeCodes(u) : []);
  return `<div class="b-mapcard-in"><div class="b-maphead"><h2 class="b-title" style="font-size:22px">${esc(s.name)}</h2><b class="b-hexno">${hex}</b><span class="b-mapuwp" style="margin-left:auto;font-size:16px">${esc(s.uwp)}</span></div>
    <div style="font-size:13px">${esc(quickLine(s, u, codes))}${s.zone ? ` · <b style="color:${s.zone === 'R' ? 'var(--bad)' : 'var(--amber)'}">${s.zone === 'R' ? 'Red' : 'Amber'} zone</b>` : ''}</div>
    <div class="b-maprow-btns"><button class="primary" style="flex:1" data-sysmap="${hex}">System</button><button style="flex:1" data-drawer="details">Details</button><a class="btn" href="#trade" data-tradefrom="${hex}">Trade here</a><button data-here="${hex}">Ship here</button></div></div>`;
}

// Option B overview: world tags as chips, and rows that open the UWP meaning, hazards and notes drawers
function tagsBlock(s) {
  const f = WT.systemFacts(s); if (!f) return '';
  const tags = s.worldTags || [];
  const bad = WT.clashes(tags, f).length;
  const missing = ['A', 'B'].some(tb => !tags.some(x => x.key[0] === tb) && WT.allowed(tb, f).length);
  return `<div><span class="b-lbl">World tags${bad ? ' · <b style="color:var(--bad)">clash</b>' : ''}</span><div class="b-chips" style="padding-top:4px">
    ${tags.map(x => WT.TAG[x.key]).filter(Boolean).map(t => `<button class="b-chip" data-drawer="tags">${esc(t.name)} ›</button>`).join('')}
    ${missing ? `<button class="b-chip dash" data-drawer="tags">${tags.length ? '+ Roll a tag' : 'None · roll tags'}</button>` : ''}</div></div>`;
}
function extraRows(hex, s, u) {
  const p = MX.extraParts(hex, s, u);
  const haz = [p.hazards && 'Hazards', p.animals && 'animal encounter'].filter(Boolean).join(' and ');
  const note = String(s.notes || '').split('\n').map(x => x.trim()).filter(Boolean)[0] || '';
  return `<div class="b-rows">${p.uwp ? SU.row('What the UWP means here', '', 'data-drawer="uwp"') : ''}${haz ? SU.row(haz.replace(/^./, c => c.toUpperCase()), '', 'data-drawer="hazards"') : ''}${SU.row('Notes', note ? esc(note.slice(0, 26)) + (note.length > 26 ? '…' : '') : 'none', 'data-drawer="notes"')}</div>`;
}

// Which tab of the world panel is open (kept across hexes)
let panelTab = 'overview';

function panel(hex, s) {
  const ship = store.get('ships', currentShipId());
  if (!s) return `<div class="b-mapcard-in"><h2 class="b-title">Hex ${hex}</h2><p class="muted">No system recorded here.</p>${XU.panelHTML(hex, s, { linking })}
    <div class="col"><a class="btn primary" href="#create" data-wizard="${hex}">Create with the WBH wizard</a><button data-quick="${hex}">Quick roll mainworld (Core)</button><button class="ghost" data-blank="${hex}">Add system by hand</button></div></div>`;
  const u = parseUWP(s.uwp);
  const codes = s.codes || (u ? tradeCodes(u) : []);
  const near = store.all('systems').filter(x => x.id !== hex && hexDist(x.id, hex) <= Math.max(1, +ship?.jump || 2)).sort((a, b) => hexDist(a.id, hex) - hexDist(b.id, hex));
  const wb = s.wbh;
  const head = `<div class="b-maphead"><h2 class="b-title">${esc(s.name)}</h2><b class="b-hexno">${hex}</b>${SU.pen('edit', 'Edit system', true).replace('class="b-pen word"', 'class="b-pen word" style="margin-left:auto"')}</div>
    <div class="b-maphead"><span class="b-mapuwp">${esc(s.uwp)}</span><span class="b-sub">${[codes.map(c => `<span title="${esc(TRADE_CODE_NAMES[c] || '')}">${esc(c)}</span>`).join(' '), s.allegiance && esc(s.allegiance), s.zone ? `<b style="color:${s.zone === 'R' ? 'var(--bad)' : 'var(--amber)'}">${s.zone === 'R' ? 'Red' : 'Amber'} zone</b>` : 'Green zone', s.bases && `Bases ${esc(s.bases)}`, s.pbg && `PBG ${esc(s.pbg)}`].filter(Boolean).join(' · ')}</span></div>
    <div class="b-maprow-btns"><button class="primary" style="flex:1" data-sysmap="${hex}">System map</button><a class="btn" href="#trade" data-tradefrom="${hex}">Trade here</a><button data-here="${hex}">${ship?.location?.hex === hex ? 'Ship is here' : 'Ship here'}</button></div>`;
  const overview = `
    ${u ? `<div class="b-kv" style="font-size:13px">
      <span>Starport ${esc(u.port)}${P.tradeOpts().portSize ? '-' + (P.portSize(s)?.size ?? '') : ''}</span><b style="font-weight:600">${esc(PORT_DESC[u.port] || '')}</b>
      <span>Size ${ehex(u.size)}</span><b style="font-weight:600">${esc(SIZE_DESC[u.size] || 'Large')}</b>
      <span>Atmosphere ${ehex(u.atm)}</span><b style="font-weight:600">${esc(ATM_DESC[u.atm] || '')}${ATM_GEAR[u.atm] ? ' · needs ' + esc(ATM_GEAR[u.atm]) : ''}</b>
      <span>Hydrographics ${ehex(u.hyd)}</span><b style="font-weight:600">${esc(HYD_DESC[u.hyd] || '')}</b>
      <span>Population ${ehex(u.pop)}</span><b style="font-weight:600">${esc(POP_DESC[u.pop] || '')}</b>
      <span>Government ${ehex(u.gov)}</span><b style="font-weight:600">${esc(GOV_DESC[u.gov] || '')}${GOV_CONTRABAND[u.gov] && u.pop ? ' · contraband: ' + esc(GOV_CONTRABAND[u.gov]) : ''}</b>
      <span>Law ${ehex(u.law)}</span><b style="font-weight:600">${u.law >= 9 ? 'All weapons banned' : u.law >= 1 ? 'Restrictions apply (Core p.255)' : 'No law'}${MX.lawLine(s, u)}</b>
      <span>Tech ${ehex(u.tl)}</span><b style="font-weight:600">TL${u.tl}</b>${foodRow(s)}</div>` : ''}
    <p class="small">PBG ${esc(s.pbg || '–')} · ${esc(s.stars || 'stars unknown')}${s.allegiance ? ' · ' + esc(s.allegiance) : ''}${XU.flagNote(s)}</p>
    ${tagsBlock(s)}
    ${extraRows(hex, s, u)}
    <div class="b-grid" style="--n:2"><button data-wmap="${hex}">Mainworld map</button><button data-drawer="edit">Edit system</button></div>`;
  const port = `${u ? `<p class="small"><b>Class ${esc(u.port)}:</b> ${esc(PORT_DESC[u.port] || '')}</p>` : '<p class="muted">No UWP recorded.</p>'}
    ${MX.lawPanelHTML(hex, s, u)}${P.portCardHTML(s, u)}${P.relationHTML(s)}${MX.portPanelHTML(s, u)}`;
  const trade = `${EU.panelHTML(s, u) || '<p class="small muted">The economy options are off (Campaign settings).</p>'}
    <div class="col"><a class="btn primary" href="#trade" data-tradefrom="${hex}">Trade from here</a></div>`;
  const system = `${wb ? wbhSummary(wb) : '<p class="small muted">No World Builder\'s Handbook detail for this system yet.</p>'}
    ${XU.panelHTML(hex, s, { linking, news, ship, part: 'news' })}
    <div class="col">
      <button class="primary" data-sysmap="${hex}">System map and travel</button>
      <a class="btn ghost" href="#create" data-wizard="${hex}">${wb ? 'Reopen in WBH wizard' : 'Detail with WBH wizard'}</a>
    </div>
    ${XU.panelHTML(hex, s, { linking, news, ship, part: 'routes' })}
    ${near.length ? `<h4>Nearby systems</h4><ul class="near">${near.slice(0, 12).map(x => `<li><button class="link" data-goto="${x.id}">${esc(x.name)} <span class="muted">${x.id} · ${hexDist(x.id, hex)} pc · ${esc(x.uwp)}</span></button></li>`).join('')}</ul>` : ''}`;
  const tabs = [['overview', 'Overview', overview], ['port', 'Starport', port], ['trade', 'Trade', trade], ['system', 'System', system]];
  if (linking) panelTab = 'system'; // the Xboat route picker lives on the System tab
  const cur = tabs.find(t => t[0] === panelTab) || tabs[0];
  return `<div class="b-mapcard-in">${head}</div>
    <div style="padding:0 14px">${SU.seg(tabs.map(([k, n]) => [k, n, `data-ptab="${k}"`]), cur[0])}</div>
    <div class="ptab-body b-mapbody" role="tabpanel">${cur[2]}</div>`;
}

function editHTML(hex, s, codes) {
  return `<details><summary>Edit system</summary>
      <div class="grid2">
        <label>UWP<input id="sys-uwp" value="${esc(s.uwp)}"></label>
        <label>Bases<input id="sys-bases" value="${esc(s.bases)}"></label>
        <label>Zone<select id="sys-zone"><option value="" ${!s.zone ? 'selected' : ''}>Green</option><option value="A" ${s.zone === 'A' ? 'selected' : ''}>Amber</option><option value="R" ${s.zone === 'R' ? 'selected' : ''}>Red</option></select></label>
        <label>PBG<input id="sys-pbg" value="${esc(s.pbg)}"></label>
        <label>Stars<input id="sys-stars" value="${esc(s.stars)}"></label>
        <label>Allegiance<input id="sys-alleg" value="${esc(s.allegiance)}"></label>
      </div>
      <label>On an Xboat route (port size at least 6, Starports p.59)<select data-xboat="1">${[['auto', `From the routes (${XB.xboatHexes().has(hex) ? 'on a route' : 'not on a route'})`], ['yes', 'Always'], ['no', 'Never']].map(([k, t]) => `<option value="${k}" ${XB.xboatSetting(s) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Remarks / trade codes<input id="sys-remarks" value="${esc(s.remarks ?? codes.join(' '))}"></label>
    </details>`;
}

// What deleting a system takes with it: its market, any wizard draft for the hex and a business there.
// Routes, ships' locations and log entries that name the hex are kept.
export function systemLinks(hex) {
  return { market: store.get('markets', hex) || null, drafts: store.all('drafts').filter(d => d.hex === hex), business: store.get('business', hex) || null };
}
export function deleteSystem(hex) {
  const l = systemLinks(hex);
  if (l.market) store.del('markets', hex);
  for (const d of l.drafts) store.del('drafts', d.id);
  if (l.business) store.del('business', hex);
  store.del('systems', hex);
  return l;
}

// The food availability score (HR-10): band, price factor, supply and variety, with its terms on hover
function foodRow(s) {
  if (!opts().foodScore) return '';
  const f = F.score(s); if (!f) return '';
  return `<span>Food</span><b style="font-weight:600" title="${esc(f.terms.map(([k, v]) => `${k} ${v >= 0 ? '+' : ''}${v}`).join(', '))}"><b>${esc(f.band.name)}</b> (score ${f.score}): prices ×${f.band.factor}, supply ${esc(f.band.supply.toLowerCase())}, variety ${esc(f.variety)}${f.lawDrop ? ' (Law 9+)' : ''}${f.band.buy ? ` · Common Consumables DM ${f.band.buy > 0 ? '+' : ''}${f.band.buy} to buy, ${f.band.sell > 0 ? '+' : ''}${f.band.sell} to sell` : ''} (HR-10)</b>`;
}

function wbhSummary(wb) {
  const mw = wb.mw || {};
  const so = wb.social || {};
  const body = (o, name, main) => {
    const p = o.phys || {}; const s2 = o.social;
    const bits = [];
    if (o.gg) bits.push(o.code);
    else if (o.type === 'Planetoid Belt' && !o.moons?.length && p.profile) bits.push('Belt ' + p.profile);
    else if (o.code != null) bits.push(o.type === 'Planetoid Belt' ? 'Belt' : 'Size ' + o.code);
    if (p.atm != null && !o.gg && o.type !== 'Planetoid Belt') bits.push('Atm ' + ehex(p.atm) + (p.hyd ? ' Hyd ' + ehex(p.hyd) : ''));
    if (p.temp != null) bits.push(p.temp + ' K');
    if (p.biomass) bits.push('life ' + (p.lifeProfile || p.biomass));
    if (s2) bits.push('<b>' + esc(s2.uwp) + '</b>' + (s2.codes?.length ? ' ' + esc(s2.codes.join(' ')) : ''));
    return `${esc(name)} <span class="muted">${bits.join(' · ')}</span>${main ? ' <b>mainworld</b>' : ''}`;
  };
  const worlds = (wb.worlds || []).map(w => {
    const moons = (w.moons || []).map((m, i) => `<li>${body(m, m.name || w.name + ' ' + String.fromCharCode(97 + i), wb.main?.world === w.id && wb.main.moon === i)}</li>`).join('');
    return `<li>${body(w, w.name, wb.main?.world === w.id && wb.main.moon == null)} <span class="muted">Orbit# ${fmt(w.orbit)}</span>${moons ? `<ul>${moons}</ul>` : ''}</li>`;
  }).join('');
  const fl = wb.flags || {};
  const notes = [fl.protostar && 'protostar system', fl.primordial && 'primordial system', fl.nebula, fl.cluster && 'star cluster', wb.stars?.some(s => s.special === 'Pulsar' || s.special === 'Black Hole') && 'jump DM−4 near the pulsar or black hole'].filter(Boolean);
  return `<details open><summary>System detail (WBH)</summary>
    <p class="small">Stars: ${(wb.stars || []).map(st => esc(st.desig + ' ' + starName(st))).join(', ')} · age ${esc(wb.age)} Gyr${notes.length ? ' · ' + esc(notes.join(', ')) : ''}</p>
    ${mw.diameter ? `<p class="small">Mainworld: ${mw.diameter} km, ${mw.gravity} G, atmosphere ${esc(mw.atmProfile || mw.pressure + ' bar')}, ${mw.temp} K (${mw.temp - 273}°C; ${mw.low}-${mw.high} K), day ${mw.solarDay == null ? 'locked' : mw.day + ' h'}, tilt ${mw.tilt}°, life ${esc(mw.lifeProfile || mw.biomass)}, habitability ${mw.habitability}, resources ${ehex(mw.resources)}${so.culture ? ', culture ' + esc(so.culture) : ''}${so.pcr != null ? ', PCR ' + so.pcr : ''}</p>` : ''}
    <ol class="worlds">${worlds}</ol></details>`;
}

// ---------- Core quick mainworld (Core p.248-261) ----------
export function quickWorld(hex) {
  const r2 = () => sum(nd(2));
  const w = {};
  w.size = r2() - 2;
  w.atm = w.size <= 1 ? 0 : Math.max(0, Math.min(15, r2() - 7 + w.size));
  const tdm = w.atm <= 1 ? 0 : w.atm <= 3 ? -2 : [4, 5, 14].includes(w.atm) ? -1 : w.atm <= 7 ? 0 : w.atm <= 9 ? 1 : [10, 13, 15].includes(w.atm) ? 2 : 6;
  const temp = r2() + tdm;
  let hdm = 0; if (w.atm <= 1 || w.atm >= 10) hdm -= 4; if (w.atm !== 13 && w.atm !== 15) { if (temp >= 12) hdm -= 6; else if (temp >= 10) hdm -= 2; }
  w.hyd = w.size <= 1 ? 0 : Math.max(0, Math.min(10, r2() - 7 + w.atm + hdm));
  w.pop = r2() - 2;
  w.gov = w.pop ? Math.max(0, Math.min(15, r2() - 7 + w.pop)) : 0;
  w.law = w.pop ? Math.max(0, r2() - 7 + w.gov) : 0;
  const sdm = w.pop >= 10 ? 2 : w.pop >= 8 ? 1 : w.pop <= 2 ? -2 : w.pop <= 4 ? -1 : 0;
  const sp = r2() + sdm; w.port = sp <= 2 ? 'X' : sp <= 4 ? 'E' : sp <= 6 ? 'D' : sp <= 8 ? 'C' : sp <= 10 ? 'B' : 'A';
  w.tl = w.pop ? Math.max(0, d6() + tlDMs(w).reduce((s, [, v]) => s + v, 0)) : 0;
  const bases = [];
  for (const [b, t] of Object.entries(BASE_TARGETS[w.port] || {})) { if (b === 'Highport') continue; let dm = 0; if (b === 'Corsair') dm = w.law === 0 ? 2 : w.law >= 2 ? -2 : 0; if (w.pop && r2() + dm >= t) bases.push({ Naval: 'N', Scout: 'S', Military: 'M', Corsair: 'C' }[b]); }
  const gg = r2() <= 9 ? 1 + Math.floor(Math.random() * 3) : 0, belts = r2() >= 8 ? 1 : 0;
  const types = ['M', 'M', 'M', 'K', 'K', 'G', 'G', 'F'];
  const rec = { id: hex, hex, name: 'World ' + hex, uwp: makeUWP(w), bases: bases.join(''), codes: tradeCodes(w), zone: '', pbg: `${w.pop ? 1 + Math.floor(Math.random() * 9) : 0}${belts}${gg}`, stars: `${types[Math.floor(Math.random() * types.length)]}${Math.floor(Math.random() * 10)} V`, source: 'quick', notes: '' };
  rec.worldTags = WT.rollTags(WT.systemFacts(rec)); // ruling R-10: two world tags that fit the UWP
  return rec;
}

// ---------- Import (travellermap tab-delimited, T5 column and legacy SEC) ----------
export function parseSector(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out = []; const subs = {}; let sector = null;
  const UWP = /[A-HXY?][0-9A-Z?]{6}-[0-9A-Z?]/;
  const codesFrom = rem => (rem || '').split(/\s+/).filter(t => TRADE_CODE_NAMES[t] && t.length === 2);
  for (const l of lines) {
    let m = l.match(/^#\s*Subsector\s+([A-P])\s*:\s*(.+)$/i); if (m) { subs[m[1].toUpperCase()] = m[2].trim(); continue; }
    m = l.match(/^#\s*(?:Sector|Name)\s*:\s*(.+)$/i); if (m) sector = m[1].trim();
  }
  const rows = lines.filter(l => l.trim() && !l.startsWith('#'));
  const header = rows[0] || '';
  if (header.includes('\t') && /hex/i.test(header)) {
    const cols = header.split('\t').map(h => h.trim().toLowerCase());
    const ix = n => cols.indexOf(n);
    for (const l of rows.slice(1)) {
      const f = l.split('\t'); const hex = (f[ix('hex')] || '').trim();
      if (!/^\d{4}$/.test(hex)) continue;
      const rem = f[ix('remarks')] || '';
      out.push({ id: hex, hex, name: (f[ix('name')] || '').trim() || 'Unnamed', uwp: (f[ix('uwp')] || '').trim(), bases: (f[ix('bases')] || '').trim().replace('-', ''), remarks: rem.trim(), codes: codesFrom(rem), zone: (f[ix('zone')] || '').trim().replace('-', ''), pbg: (f[ix('pbg')] || '').trim(), allegiance: (f[ix('allegiance')] || '').trim(), stars: (f[ix('stars')] || '').trim(), source: 'import', notes: '' });
    }
    return { systems: out, subs, sector };
  }
  const dashIdx = rows.findIndex(l => /^-{4}\s+-+/.test(l));
  if (dashIdx > 0) {
    const hdr = rows[dashIdx - 1], dash = rows[dashIdx];
    const spans = []; const re = /-+/g; let mm;
    while ((mm = re.exec(dash))) spans.push([mm.index, mm.index + mm[0].length]);
    const names = spans.map(([a, b]) => hdr.slice(a, b + 1).trim().toLowerCase());
    const get = (l, n) => { const i = names.findIndex(x => x.startsWith(n)); return i < 0 ? '' : l.slice(spans[i][0], spans[i][1] + 1).trim(); };
    for (const l of rows.slice(dashIdx + 1)) {
      const hex = get(l, 'hex'); if (!/^\d{4}$/.test(hex)) continue;
      const rem = get(l, 'remarks');
      out.push({ id: hex, hex, name: get(l, 'name') || 'Unnamed', uwp: get(l, 'uwp'), bases: get(l, 'b').replace('-', ''), remarks: rem, codes: codesFrom(rem), zone: get(l, 'z').replace('-', ''), pbg: get(l, 'pbg'), allegiance: get(l, 'a'), stars: get(l, 'stellar') || get(l, 'stars'), source: 'import', notes: '' });
    }
    return { systems: out, subs, sector };
  }
  // legacy / loose lines: Name Hex UWP ...
  for (const l of rows) {
    const u = l.match(UWP); if (!u) continue;
    const before = l.slice(0, u.index); const hm = before.match(/(\d{4})\s*$/) || l.match(/\b(\d{4})\b/);
    if (!hm) continue;
    const hex = hm[1];
    const name = before.replace(hex, '').trim() || 'Unnamed';
    const after = l.slice(u.index + u[0].length);
    const pbg = (after.match(/\b(\d{3})\b/) || [])[1] || '';
    const codes = codesFrom(after);
    const zm = after.match(/\s([AR])\s+\d{3}/);
    const stars = (after.match(/([OBAFGKM]\d\s?(?:Ia|Ib|II|III|IV|V|VI|D)(?:\s+[OBAFGKM]\d\s?(?:Ia|Ib|II|III|IV|V|VI|D))*)\s*$/) || [])[1] || '';
    const bm = after.match(/^\s+([A-Z])\s/);
    out.push({ id: hex, hex, name, uwp: u[0], bases: bm && !TRADE_CODE_NAMES[bm[1]] ? bm[1] : '', remarks: codes.join(' '), codes, zone: zm ? zm[1] : '', pbg, allegiance: '', stars, source: 'import', notes: '' });
  }
  return { systems: out, subs, sector };
}

export function bind(root, rerender, go) {
  matchMedia('(max-width: 860px)').addEventListener('change', () => { if (!root.hidden) rerender(); });
  const sysSave = (s, d = 600) => store.put('systems', s, d);
  root.addEventListener('click', async e => {
    const g = e.target.closest('g[data-hex]');
    if (g && linking) { const a = linking, bh = g.dataset.hex; if (bh === a) { toast('Tap a different hex'); return; } linking = null; XU.pickType(a, bh, rerender); rerender(); return; }
    if (g) { if (g.dataset.hex !== selected) news = null; selected = g.dataset.hex; rerender(); return; }
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.matches('button') && SU.drawerClick(e, ui, rerender)) return;
    if (b.closest('.b-menu')) { ui.drawer = null; rerender(); }
    if (b.dataset.legend) { ui.legend = !ui.legend; rerender(); return; }
    if (b.dataset.ptab) { panelTab = b.dataset.ptab; rerender(); return; }
    if (b.dataset.zoom) { zoom = Math.max(0.6, Math.min(3, zoom + (+b.dataset.zoom) * 0.25)); rerender(); }
    if (b.dataset.goto) { if (b.dataset.goto !== selected) news = null; selected = b.dataset.goto; view = subOf(selected); rerender(); }
    if (b.dataset.xradd) { linking = b.dataset.xradd; rerender(); toast('Tap the hex at the other end of the route'); return; }
    if (b.dataset.xrcancel) { linking = null; rerender(); return; }
    if (b.dataset.xrdel) { if (await confirmBox('Remove this route?', 'Remove')) { await store.del('routes', b.dataset.xrdel); rerender(); } return; }
    if (b.dataset.xrnews) { const q = XU.runNews(root, b.dataset.xrnews); if (q) { news = q; rerender(); } return; }
    if (b.dataset.quick) { sysSave(quickWorld(b.dataset.quick), 0); rerender(); toast('Mainworld rolled with the Core Rulebook method'); }
    if (b.dataset.blank) { sysSave({ id: b.dataset.blank, hex: b.dataset.blank, name: 'New system', uwp: 'X000000-0', bases: '', zone: '', pbg: '000', stars: '', notes: '' }, 0); rerender(); }
    if (b.dataset.delsys) {
      const hex = b.dataset.delsys, sy = store.get('systems', hex), l = systemLinks(hex);
      const also = [l.market && 'its trade market', l.drafts.length && `${l.drafts.length === 1 ? 'its' : l.drafts.length} WBH wizard draft${l.drafts.length === 1 ? '' : 's'}`, l.business && 'your business there (headquarters, holdings and warehouse)'].filter(Boolean);
      const here = store.all('ships').filter(x => x.location?.hex === hex).map(x => x.name);
      const msg = `Delete ${sy?.name || 'the system'} (${hex}) and everything recorded for it (UWP, WBH details, world tags, notes)${also.length ? ', and ' + also.join(', ') : ''}? This cannot be undone.${here.length ? ` ${here.join(', ')} stay${here.length === 1 ? 's' : ''} at hex ${hex}.` : ''} Xboat routes and log entries are kept.`;
      if (await confirmBox(msg)) { deleteSystem(hex); ui.drawer = null; toast(`${sy?.name || hex} deleted`); rerender(); }
    }
    if (b.dataset.here) { const sh = store.get('ships', currentShipId()); if (!sh) { toast('Add a ship first (Ship tab)'); return; } const to = b.dataset.here; if (sh.location?.hex === to) { toast(`${sh.name} is already here`); return; }
      const due = TF.brokenByLeaving(sh); const warn = [...(due.length ? [TF.dueText(due).replace(/\.$/, '') + ' Moving the ship breaks ' + (due.length > 1 ? 'them' : 'it')] : []), ...MX.arrivalWarnings(to), ...P.arrivalWarnings(to, sh)]; if (warn.length && !(await confirmBox(warn.join('. ') + '. Move the ship here anyway?', 'Move'))) return;
      TF.breakContracts(sh, LG.chronicle);
      if (sh.location?.hex) SX.transponderLog(sh, sh.location.hex, 'out');
      const was = sh.location?.hex; sh.location = { hex: to }; const sys = store.get('systems', to); if (sys) SX.arrive(sh, sys); store.put('ships', sh, 0);
      LG.chronicle('move', `${sh.name} placed at ${sys?.name || to} (${to}) by hand${was ? `, from ${store.get('systems', was)?.name || was}` : ''}.`, { shipId: sh.id, hex: to, data: { from: was || null, to } }); rerender(); toast(`${sh.name} is now at ${sys?.name}`); }
    if (b.dataset.mx) { const s = store.get('systems', selected); if (s) MX.action(b, s, rerender); return; }
    if (b.dataset.wt) { const s = store.get('systems', selected); if (s && WTU.action(b, s)) { sysSave(s, 0); rerender(); } return; }
    if (b.dataset.ea) { const s = store.get('systems', selected); if (s) EU.action(b, s, sysSave, rerender); return; }
    if (b.dataset.sysmap) { openSystem(store.get('systems', b.dataset.sysmap)); return; }
    if (b.dataset.wmap) { const rec = store.get('systems', b.dataset.wmap); const md = systemModel(rec); const mb = md && travelBodies(md.sys).find(x => x.isMain); if (mb && mb.kind !== 'belt') openWorld(rec, md.sys, mb); else toast('The mainworld is a planetoid belt or station: no world map'); return; }
    if (b.dataset.wizard) { e.preventDefault(); go('create', { hex: b.dataset.wizard }); }
    if (b.dataset.tradefrom) { e.preventDefault(); go('trade', { hex: b.dataset.tradefrom }); }
    const act = b.dataset.act;
    if (act === 'import') importDialog(rerender);
    if (act === 'xgen') XU.generateDialog(p => { proposal = p; news = null; rerender(); });
    if (b.dataset.xgkeep && proposal) { b.disabled = true; const n = await XU.applyProposal(proposal); proposal = null; rerender(); toast(`${n} Xboat links saved`); return; }
    if (b.dataset.xgdrop) { proposal = null; rerender(); return; }
    if (act === 'populate') {
      const [c0, r0, c1, r1] = bounds();
      if (!(await confirmBox(`Roll for a system in every empty hex of ${view === 'all' ? 'the whole sector' : 'subsector ' + view} (1D 4+ per hex, Core p.247), with quick Core mainworlds?`, 'Fill hexes'))) return;
      const add = [];
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) { const id = hexId(c, r); if (!store.get('systems', id) && d6() >= 4) add.push(quickWorld(id)); }
      await store.putMany('systems', add); rerender(); toast(`${add.length} systems added`);
    }
  });
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('g[data-hex]')) { e.preventDefault(); e.target.closest('g[data-hex]').dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  root.addEventListener('change', e => {
    const id = e.target.id;
    if (id === 'map-view') { view = e.target.value; rerender(); return; }
    if (e.target.dataset.xrv) { XB.setRoutesView(e.target.dataset.xrv, e.target.checked); rerender(); return; }
    if (id === 'sec-name' || id === 'sub-name') { const m = sectorMeta(); if (id === 'sec-name') m.name = e.target.value; else { m.subsectors = m.subsectors || {}; m.subsectors[view] = e.target.value; } store.put('meta', m, 0); rerender(); return; }
    const s = selected && store.get('systems', selected); if (!s) return;
    const map = { 'sys-name': 'name', 'sys-uwp': 'uwp', 'sys-bases': 'bases', 'sys-zone': 'zone', 'sys-pbg': 'pbg', 'sys-stars': 'stars', 'sys-alleg': 'allegiance', 'sys-notes': 'notes', 'sys-remarks': 'remarks' };
    if (e.target.dataset.mxk) { if (MX.change(e.target, s)) rerender(); return; }
    if (e.target.dataset.wtk) { if (WTU.change(e.target, s)) { sysSave(s, 0); rerender(); } return; }
    if (e.target.dataset.ek) { if (EU.change(e.target, s)) { sysSave(s, 0); rerender(); } return; }
    if (e.target.dataset.pt || e.target.dataset.rel || e.target.dataset.xboat) { if (P.change(e.target, s)) { sysSave(s, 0); rerender(); } return; }
    if (!map[id]) return;
    s[map[id]] = e.target.value;
    if (id === 'sys-uwp') { const u = parseUWP(s.uwp); if (u) s.codes = tradeCodes(u); if (u && s.worldTags?.length) { const r = WT.repair(s.worldTags, WT.systemFacts(s)); if (r.changed.length) { s.worldTags = r.tags; toast(`World tags changed to fit the new UWP: ${r.changed.map(c => `${WT.TAG[c.from]?.name || 'none'} → ${WT.TAG[c.to]?.name || 'none'}`).join(', ')}`); } } }
    if (id === 'sys-remarks') s.codes = s.remarks.split(/\s+/).filter(t => TRADE_CODE_NAMES[t]);
    sysSave(s, 0); rerender();
  });
  root.addEventListener('input', e => { if (e.target.id === 'sys-notes') { const s = store.get('systems', selected); if (s) { s.notes = e.target.value; sysSave(s, 800); } } });
}

function importDialog(rerender) {
  const m = modal('Import sector data', `
    <div class="tabs" role="tablist"><button class="on" data-imptab="sys" role="tab">Systems</button><button data-imptab="rt" role="tab">Routes</button></div>
    <div data-imppane="rt" hidden>${XU.importTabHTML()}</div>
    <div data-imppane="sys">
    <p>Paste sector data from <a href="https://travellermap.com" target="_blank" rel="noopener">travellermap.com</a> (choose a sector, then Data → Tab Delimited or Column format), or older SEC files. Lines need a 4-digit hex and a UWP.</p>
    <textarea id="imp-text" rows="10" placeholder="Hex&#9;Name&#9;UWP&#9;Bases&#9;Remarks&#9;Zone&#9;PBG&#9;Allegiance&#9;Stars"></textarea>
    <div class="row wrap"><label class="check"><input type="checkbox" id="imp-replace"> Replace systems already in those hexes</label><button class="primary" id="imp-go">Preview</button></div>
    <div id="imp-out"></div></div>`, { wide: true });
  let parsed = null;
  XU.bindImportTab(m.el, rerender, m.close);
  m.el.addEventListener('click', async e => {
    const tab = e.target.closest('[data-imptab]')?.dataset.imptab;
    if (tab) { for (const b of m.el.querySelectorAll('[data-imptab]')) b.classList.toggle('on', b.dataset.imptab === tab); for (const p of m.el.querySelectorAll('[data-imppane]')) p.hidden = p.dataset.imppane !== tab; return; }
    if (e.target.id === 'imp-go') {
      parsed = parseSector($('#imp-text', m.el).value);
      $('#imp-out', m.el).innerHTML = parsed.systems.length ? `<p>Found <b>${parsed.systems.length}</b> systems${Object.keys(parsed.subs).length ? ` and ${Object.keys(parsed.subs).length} subsector names` : ''}. First few: ${parsed.systems.slice(0, 4).map(s => esc(`${s.hex} ${s.name} ${s.uwp}`)).join('; ')}</p><button class="primary" id="imp-save">Import ${parsed.systems.length} systems</button>` : '<p>No systems found. Check that each line has a hex like 0101 and a UWP like A788899-C.</p>';
    }
    if (e.target.id === 'imp-save' && parsed) {
      const replace = $('#imp-replace', m.el).checked;
      const list = parsed.systems.filter(s => replace || !store.get('systems', s.id)).map(s => { const u = parseUWP(s.uwp); if (u && !s.codes.length) s.codes = tradeCodes(u); return s; });
      e.target.disabled = true;
      const out = $('#imp-out', m.el);
      const failed = await store.putMany('systems', list, (d, t) => { out.innerHTML = `<p>Saving ${d} / ${t}…</p><div class="bar"><span style="width:${d / t * 100}%"></span></div>`; });
      const meta = sectorMeta(); meta.subsectors = { ...(meta.subsectors || {}), ...parsed.subs }; if (parsed.sector) meta.name = parsed.sector; store.put('meta', meta, 0);
      m.close(); rerender(); toast(`Imported ${list.length} systems${failed ? `, ${failed} failed to save` : ''}`);
    }
  });
}
