// Xboat routes on the sector map (spec 14): system panel section, news tool, legend, import tab, type picker.
import * as store from './store.js';
import { $, esc, modal, toast } from './ui.js';
import { now } from './campaign.js';
import { addHours, stampStr } from './travel.js';
import * as XB from './xboat.js';
import * as XG from './xboat-gen.js';

const sysName = k => { const hex = k.split('@')[0]; const s = !k.includes('@') && store.get('systems', hex); return s ? `${esc(s.name)} (${hex})` : esc(k.replace('@', ' at offset ')); };
const farLabel = l => (l.otherOff[0] || l.otherOff[1] ? `${l.other} (sector offset ${l.otherOff[0]}, ${l.otherOff[1]})` : l.other);

// Legend toggles for the three route types (meta/routesView); shown once any route exists
export function legendHTML() {
  const routes = store.all('routes'); if (!routes.length) return '';
  const v = XB.routesView(); const n = t => routes.filter(r => r.type === t).length;
  return `<div class="row wrap small xr-legend">Routes: ${XB.TYPES.filter(t => n(t)).map(t => `<label class="check"><input type="checkbox" data-xrv="${t}" ${v[t] ? 'checked' : ''}><span class="xr-key ${t}"></span>${XB.TYPE_NAME[t]} (${n(t)})</label>`).join('')}</div>`;
}

// One line for the PBG row of the panel
export const flagNote = s => (XB.onXboat(s) ? ' · Xboat route' + (XB.xboatSetting(s) === 'yes' ? ' (set by hand)' : '') : XB.xboatSetting(s) === 'no' && XB.xboatHexes().has(s.id) ? ' · off the Xboat network (set by hand)' : '');

// Route list with remove buttons, the hand-editing button and the news tool.
// st.part 'routes' or 'news' returns only that piece (the Map panel's System tab places them apart).
export function panelHTML(hex, s, st) {
  const links = XB.linksAt(hex);
  const byType = XB.TYPES.map(t => [t, links.filter(l => l.r.type === t)]).filter(([, l]) => l.length);
  const list = byType.map(([t, ls]) => `<p class="small"><b>${XB.TYPE_NAME[t]} route:</b> links to ${ls.map(l => `<span class="xr-link">${esc(farLabel(l))} (${l.len} pc)${t === 'xboat' && l.len > XB.XBOAT_JUMP ? ' <span class="neg" title="HG p.158">longer than an Xboat can jump</span>' : ''}${l.r.source === 'manual' ? ' <span class="muted">by hand</span>' : l.r.source === 'generated' ? ' <span class="muted">generated</span>' : ''} <button class="icon small" data-xrdel="${esc(l.r.id)}" aria-label="Remove the ${XB.TYPE_NAME[t]} route to ${esc(l.other)}" title="Remove this route">✕</button></span>`).join(', ')}</p>`).join('');
  const linking = st.linking === hex;
  const add = s ? (linking ? `<p class="small"><b>Tap the hex at the other end.</b> <button class="ghost" data-xrcancel="1">Cancel</button></p>` : `<button class="ghost" data-xradd="${hex}">Add route to…</button>`) : '';
  const news = s && st.part !== 'routes' ? newsHTML(hex, st) : '';
  if (st.part === 'news') return news ? `<div class="xr-panel">${news}</div>` : '';
  if (!list && !add && !news) return '';
  return `<div class="xr-panel">${list}${add}${news}</div>`;
}

function newsHTML(hex, st) {
  const ship = st.ship;
  const q = st.news?.hex === hex ? st.news : { hex, from: hex, to: ship?.location?.hex || hex };
  let res = '';
  if (q.res) {
    const r = q.res, from = sysName(q.from), to = sysName(q.to);
    const range = r.lo !== r.hi ? ` (${r.lo}-${r.hi} days)` : '';
    const left = r.days ? ` It left on ${esc(stampStr(addHours(now(), -r.days * 24)).slice(0, 8))}.` : '';
    if (q.from === q.to) res = `<p>Same hex: the news is current.</p>`;
    else if (!r.connected) res = `<p><b>No Xboat connection: news travels only by ship.</b> News from ${from} at ${to} is about ${r.days} days old (${r.pc} pc at ${XB.SHIP_DAYS} days a parsec, house).${left}</p>`;
    else {
      const p = r.path.length > 8 ? [...r.path.slice(0, 3), '…', ...r.path.slice(-3)] : r.path;
      const legs = [r.fromShip && `${r.fromShip} pc by ordinary ship to the route at ${r.path[0]}`, r.toShip && `${r.toShip} pc by ordinary ship from ${r.path[r.path.length - 1]}`].filter(Boolean);
      res = `<p>News from ${from} at ${to} is about <b>${r.days} days</b> old${range}: ${r.hops} Xboat hop${r.hops === 1 ? '' : 's'}, ${p.map(esc).join(' → ')}${legs.length ? `, plus ${legs.join(' and ')}` : ''}.${left}</p>
        <p class="small muted">${XB.HOP_DAYS} days a hop (${XB.HOP_LO}-${XB.HOP_HI}), ${XB.SHIP_DAYS} days a parsec off the network: house values (HG p.66, ruling R-6). The path is highlighted on the map.</p>`;
    }
  }
  return `<details class="xr-news" ${q.res || st.newsOpen ? 'open' : ''}><summary>How old is the news?</summary>
    <div class="row wrap"><label class="inline small">From hex <input id="xr-from" value="${esc(q.from)}" size="5" inputmode="numeric" pattern="\\d{4}"></label>
    <label class="inline small">At hex <input id="xr-to" value="${esc(q.to)}" size="5" inputmode="numeric" pattern="\\d{4}"></label>
    <button data-xrnews="${hex}">Work it out</button></div>${res}</details>`;
}
// Read the tool's inputs and work out the delay; returns the new news state or null
export function runNews(root, hex) {
  const from = $('#xr-from', root)?.value.trim(), to = $('#xr-to', root)?.value.trim();
  if (!/^\d{4}$/.test(from || '') || !/^\d{4}$/.test(to || '')) { toast('Give two hexes like 1910'); return null; }
  return { hex, from, to, res: XB.newsDelay(from, to) };
}

// Type picker after the second hex of a hand-made link is tapped
export function pickType(a, b, done) {
  const len = XB.posDist(XB.absPos(a), XB.absPos(b));
  const m = modal('Add a route', `<p>Route from ${sysName(a)} to ${sysName(b)}: ${len} pc${len > XB.XBOAT_JUMP ? ', longer than an Xboat can jump (HG p.158)' : ''}.</p>
    <div class="row wrap">${XB.TYPES.map(t => `<button class="${t === 'xboat' ? 'primary' : ''}" data-xrtype="${t}">${XB.TYPE_NAME[t]}</button>`).join('')}</div>`);
  m.el.addEventListener('click', e => { const t = e.target.closest('[data-xrtype]')?.dataset.xrtype; if (!t) return; XB.addManual(a, b, t); m.close(); toast(`${XB.TYPE_NAME[t]} route added`); done(); });
}

// The Routes tab of the sector import dialog
export const importTabHTML = () => `
  <p>Paste routes in any of these forms. The app doesn't fetch anything itself.</p>
  <ul class="small">
    <li><b>TravellerMap sector metadata</b>: open <code>https://travellermap.com/api/metadata?sector=Spinward%20Marches</code> (put your sector's name in) and copy the whole page. Routes with no type are Xboat routes; untyped routes of a non-Imperial allegiance are stored as Other.</li>
    <li><b>MSEC route lines</b>: <code>route 1910 2109</code>, or <code>route -1 0 3205 0101</code> where the two numbers before a hex are its sector offset.</li>
    <li><b>Pairs of hexes</b>, one link a line, optionally followed by <code>xboat</code>, <code>trade</code> or <code>other</code> (Xboat if left out).</li>
  </ul>
  <textarea id="rt-text" rows="10" placeholder="route 1910 2109"></textarea>
  <div class="row wrap"><label class="check"><input type="checkbox" id="rt-replace"> Replace: delete every imported route first (routes added by hand are kept)</label><button class="primary" id="rt-go">Preview</button></div>
  <div id="rt-out"></div>`;
export function bindImportTab(el, rerender, close) {
  let parsed = null;
  el.addEventListener('click', async e => {
    if (e.target.id === 'rt-go') {
      parsed = XB.parseRoutes($('#rt-text', el).value);
      const n = t => parsed.routes.filter(r => r.type === t).length;
      const out = parsed.routes.length ? `<p>Found <b>${parsed.routes.length}</b> links: ${XB.TYPES.filter(t => n(t)).map(t => `${n(t)} ${XB.TYPE_NAME[t]}`).join(', ')}${parsed.routes.some(r => !XB.inSector(r)) ? `; ${parsed.routes.filter(r => !XB.inSector(r)).length} leave the sector` : ''}.</p><button class="primary" id="rt-save">Import ${parsed.routes.length} routes</button>` : '<p>No routes found.</p>';
      const sk = parsed.skipped.length ? `<details><summary>${parsed.skipped.length} line${parsed.skipped.length === 1 ? '' : 's'} skipped</summary><pre class="small">${esc(parsed.skipped.slice(0, 50).join('\n'))}${parsed.skipped.length > 50 ? '\n…' : ''}</pre></details>` : '';
      $('#rt-out', el).innerHTML = out + sk;
    }
    if (e.target.id === 'rt-save' && parsed) {
      e.target.disabled = true;
      const failed = await XB.importRoutes(parsed.routes, { replace: $('#rt-replace', el).checked });
      close(); rerender(); toast(`Imported ${parsed.routes.length} routes${failed ? `, ${failed} failed to save` : ''}`);
    }
  });
}

// ---------- Generating a network ----------
// Options dialog; done(proposal) gets the result of generateNetwork
export function generateDialog(done) {
  const o = { ...XG.GEN_DEFAULTS, ...(store.get('meta', 'xboatGen') || {}) };
  const m = modal('Generate Xboat routes', `
    <p>Connects the key worlds by the shortest connections (Core p.247) in jumps of up to 4 parsecs (HG p.158), through other Imperial systems as stops. Red zones are stops only if they are key worlds. You see the result on the map before anything is saved.</p>
    <p class="small">Key worlds: every Class A starport and naval base, and:</p>
    <label class="check"><input type="checkbox" id="xg-w" ${o.wBases ? 'checked' : ''}> Worlds with an Xboat way station (base W)</label>
    <label class="check"><input type="checkbox" id="xg-cap" ${o.capitals ? 'checked' : ''}> Capitals (remarks Cp, Cs or Cx)</label>
    <label class="check"><input type="checkbox" id="xg-sc" ${o.shortcuts ? 'checked' : ''}> Shortcuts: a single jump that closes a loop where the network would otherwise take 4 or more jumps (interpretation X6)</label>
    <div class="row end"><button class="primary" id="xg-go">Generate</button></div>`);
  m.el.addEventListener('click', e => {
    if (e.target.id !== 'xg-go') return;
    const opts = { wBases: $('#xg-w', m.el).checked, capitals: $('#xg-cap', m.el).checked, shortcuts: $('#xg-sc', m.el).checked };
    store.put('meta', { id: 'xboatGen', ...opts }, 0);
    e.target.disabled = true; e.target.textContent = 'Working…';
    setTimeout(() => { const p = XG.generateNetwork(store.all('systems'), opts); m.close(); done(p); }, 20);
  });
}
// Banner above the map while a proposal is shown
export function proposalHTML(p) {
  const name = h => esc(store.get('systems', h)?.name || h);
  const old = store.all('routes').filter(r => r.source === 'generated').length;
  const nets = p.networks.length;
  return `<div class="card xr-proposal"><p><b>Proposed Xboat network:</b> ${p.routes.length} links joining ${p.keys.length - p.isolated.length} of ${p.keys.length} key worlds, through ${p.stops.length} other systems as stops${p.shortcuts ? `, with ${p.shortcuts} shortcut${p.shortcuts === 1 ? '' : 's'}` : ''}. Shown as white dashed lines.</p>
    ${nets > 1 ? `<p class="small">${nets} separate networks: no chain of jump-4 stops joins them. ${p.networks.map(g => `${name(g[0])} and ${g.length - 1} more`).join('; ')}.</p>` : ''}
    ${p.isolated.length ? `<p class="small">Left unconnected (no key world within reach): ${p.isolated.map(h => `${name(h)} (${h})`).join(', ')}.</p>` : ''}
    ${!p.keys.length ? '<p class="small">No key worlds: the sector has no Imperial Class A starports or naval bases' + (p.opts.wBases || p.opts.capitals ? ', way stations or capitals' : '') + '.</p>' : ''}
    ${p.nonImperial ? `<p class="small muted">${p.nonImperial} non-Imperial systems left out.</p>` : ''}
    <div class="row wrap"><button class="primary" data-xgkeep="1" ${p.routes.length ? '' : 'disabled'}>Keep these routes${old ? ` (replaces ${old} generated earlier)` : ''}</button><button class="ghost" data-xgdrop="1">Discard</button></div>
    <p class="small muted">Imported and hand-drawn routes are kept either way.</p></div>`;
}
export const applyProposal = p => XG.applyGenerated(p.routes);
