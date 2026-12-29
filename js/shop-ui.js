// The Shopping tab of the Trade view (CSC p.4-6; app/docs/26-play-aids.md §5). Rules are in shop.js.
import * as store from './store.js';
import * as SH from './shop.js';
import * as GEAR from './gear.js';
import * as LG from './log.js';
import { $, esc, sgn, cr, modal, toast, openRoll, logRoll, diceHTML, skillLevel } from './ui.js';
import { nd, sum } from './dice.js';
import { effective } from './crew.js';
import { currentShipId, addLedger } from './ship.js';

let q = '', kind = '', chapter = '', tlOnly = false, worldHex = null, limit = 50;
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const chars = () => store.all('chars').filter(c => c.creation?.status !== 'draft').sort((a, b) => (a.name || '').localeCompare(b.name || ''));

export function html() {
  const systems = store.all('systems').sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id));
  const ship = store.get('ships', currentShipId());
  if (!worldHex || !store.get('systems', worldHex)) worldHex = ship?.location?.hex || systems[0]?.id || null;
  const w = SH.world(store.get('systems', worldHex));
  const list = SH.all();
  if (!list.length) return `<section class="card"><h2>Shopping</h2><p>No gear catalogue in the campaign database yet. Import one in Campaign settings (gear button), <b>Import gear catalogue…</b>: the file is <code>campaign/data/gear-catalogue.json</code>.</p></section>`;
  const hits = SH.search(list, q, { kind, chapter, maxTL: tlOnly && w ? w.tl : null });
  const base = w ? SH.availabilityDMs({ tl: 0 }, w).reduce((t, [, d]) => t + d, 0) : 0;
  return `<section class="card">
    <h2>Shopping <span class="hint">Central Supply Catalogue p.4–6</span></h2>
    <div class="row wrap"><label class="inline">World <select id="sh-w">${systems.map(s => opt(s.id, worldHex, `${s.name || 'Unnamed'} (${s.id}) ${s.uwp || ''}`)).join('')}</select></label>
      ${w ? `<span class="small">Starport ${esc(w.port)}, Population ${w.pop}, Law ${w.law}, TL${w.tl}${w.codes.length ? `, ${esc(w.codes.join(' '))}` : ''} · world DMs <b>${sgn(base)}</b></span>` : '<span class="small neg">This world has no UWP.</span>'}</div>
    ${w && w.pop === 0 ? '<p class="neg small">Population 0: nothing is for sale except in extraordinary circumstances (CSC p.4).</p>' : ''}
    <div class="row wrap"><input id="sh-q" type="search" value="${esc(q)}" placeholder="Search: medikit, vacc suit, TL12 computer…" aria-label="Search equipment" style="flex:1;min-width:14em">
      <select id="sh-k" aria-label="Kind">${opt('', kind, 'Everything')}${opt('item', kind, 'Equipment')}${opt('weapon', kind, 'Weapons')}${opt('armour', kind, 'Armour')}</select>
      <select id="sh-c" aria-label="Chapter">${opt('', chapter, 'All chapters')}${SH.chapters(list).map(c => opt(c, chapter, c)).join('')}</select>
      <label class="check"><input type="checkbox" id="sh-tl" ${tlOnly ? 'checked' : ''}> Only up to the world's TL</label></div>
    <p class="small muted">Most ordinary gear needs no check. For unusual, dangerous or expensive items the referee asks for an Average (8+) Broker or Streetwise check with the Availability DMs; on the black market, Streetwise only, with DMs by Law Level and category. A failure can be tried again a week later, DM−1 per earlier try on that world in the same month.</p>
  </section>
  <section class="card">
    <h3>${hits.length} found${hits.length > limit ? `, first ${limit} shown` : ''}</h3>
    <table class="stack shop"><thead><tr><th>Item</th><th>TL</th><th>Cost</th><th>Kg</th><th>Notes</th><th></th></tr></thead><tbody>
    ${hits.slice(0, limit).map(x => `<tr data-sk="${esc(x.key)}"><td><b>${esc(x.name)}</b><div class="small muted">${esc(x.group)}${x.src ? ' · ' + esc(x.src) : ''}</div></td><td>${x.tl}${w && x.tl > w.tl ? ' <span class="tag warn">above</span>' : ''}</td><td>${esc(x.costText || '–')}</td><td>${esc(x.kg || '')}</td><td class="small">${esc(x.effect).slice(0, 140)}</td>
      <td class="row tight"><button data-sh="find">Find…</button><button class="ghost" data-sh="buy">Buy</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted small">Nothing matches.</td></tr>'}</tbody></table>
    <div class="row wrap">${hits.length > limit ? '<button class="ghost" data-sh="more">Show more</button>' : ''}<button class="ghost" data-sh="custom">Something not in the list…</button></div>
    <p class="small muted">The equipment list was read from the CSC's tables by a script, so a few rows may be odd: check the page cited before relying on a figure.</p>
  </section>`;
}

const findItem = key => SH.all().find(x => x.key === key);

// An item the catalogue doesn't have (a row the extraction missed, or one from another book)
function customDialog(rerender) {
  const m = modal('Something not in the list', `
    <label>Name <input id="cu-n" value="${esc(q)}" placeholder="Medikit"></label>
    <div class="row wrap"><label class="inline">TL <input id="cu-tl" type="number" class="short" min="0" max="20" value="8"></label><label class="inline">Cost (Cr) <input id="cu-c" type="number" class="short" min="0" value="0"></label>
      <label class="inline">Kind <select id="cu-k">${opt('item', 'item', 'Equipment')}${opt('weapon', '', 'Weapon')}${opt('armour', '', 'Armour')}</select></label><label class="inline">Source <input id="cu-s" placeholder="CSC p.91"></label></div>
    <div class="row end"><button class="primary" id="cu-ok">Look for it…</button></div>`);
  $('#cu-ok', m.el).onclick = () => {
    const name = $('#cu-n', m.el).value.trim(); if (!name) { toast('Give it a name'); return; }
    const cost = +$('#cu-c', m.el).value || null; const k = $('#cu-k', m.el).value;
    const item = { key: 'x:' + name.toLowerCase(), kind: k, name, tl: +$('#cu-tl', m.el).value || 0, cost, costText: cost ? cr(cost) : '', kg: '', group: 'Not in the catalogue', chapter: '', src: $('#cu-s', m.el).value.trim(), effect: '',
      raw: k === 'weapon' ? { name, skill: '', damage: '', range: '', traits: '', src: 'Added in play' } : k === 'armour' ? { name, prot: 0, rad: 0, src: 'Added in play' } : { name } };
    m.close(); findDialog(item, rerender);
  };
}

// Buy: who carries it and who pays. Weapons and armour go on the sheet; other gear is added to the gear notes.
function buyDialog(item, { price = item.cost, how = 'bought' } = {}, after) {
  const cs = chars(); const ship = store.get('ships', currentShipId());
  const m = modal(`Buy ${item.name}`, `
    <p>${esc(item.name)} (TL${item.tl}) · ${price == null ? `price ${esc(item.costText || 'not given')}` : `<b>${cr(price)}</b> each`}${how !== 'bought' ? ` <span class="small muted">(${esc(how)})</span>` : ''}</p>
    <div class="row wrap"><label class="inline">How many <input id="bd-n" type="number" class="short" min="1" value="1"></label>
      ${price == null ? '<label class="inline">Price each (Cr) <input id="bd-p" type="number" class="short" min="0" value="0"></label>' : ''}
      <label class="inline">Give to <select id="bd-to">${opt('', '', 'Nobody (just pay)')}${cs.map(c => opt(c.id, cs[0]?.id, c.name)).join('')}</select></label>
      <label class="inline">Pay from <select id="bd-from">${opt('char', 'char', "The character's credits")}${ship ? opt('ship', '', `Ship funds (${ship.name}, ${cr(ship.finance?.funds)})`) : ''}</select></label></div>
    <div class="row end"><button class="primary" id="bd-ok">Buy</button></div>`);
  $('#bd-ok', m.el).onclick = () => {
    const n = Math.max(1, +$('#bd-n', m.el).value || 1); const each = price == null ? +$('#bd-p', m.el).value || 0 : price; const total = each * n;
    const to = $('#bd-to', m.el).value; const from = $('#bd-from', m.el).value;
    const ch = to && store.thaw(store.get('chars', to));
    if (from === 'char') {
      if (!ch) { toast('Pick who pays, or pay from ship funds'); return; }
      if ((+ch.credits || 0) < total) { toast(`${ch.name} has only ${cr(ch.credits)}`); return; }
      ch.credits = (+ch.credits || 0) - total;
    } else {
      const s = store.thaw(store.get('ships', currentShipId())); if (!s) return;
      addLedger(s, `Bought ${n > 1 ? n + ' × ' : ''}${item.name}`, -total, { logged: true }); store.put('ships', s, 0);
    }
    if (ch) {
      for (let i = 0; i < n; i++) {
        if (item.kind === 'weapon') ch.weapons = [...(ch.weapons || []), GEAR.weaponRow(item.raw)];
        else if (item.kind === 'armour') ch.armour = [...(ch.armour || []), GEAR.armourRow(item.raw)];
      }
      if (item.kind === 'item') ch.gear = `${(ch.gear || '').trim()}${(ch.gear || '').trim() ? '\n' : ''}${n > 1 ? n + ' × ' : ''}${item.name} (TL${item.tl}${item.src ? ', ' + item.src : ''})`;
    }
    if (ch) store.put('chars', ch, 0);
    LG.chronicle('money', `${ch ? ch.name + ' ' : ''}bought ${n > 1 ? n + ' × ' : ''}${item.name} for ${cr(total)}${how !== 'bought' ? ` (${how})` : ''}${from === 'ship' ? ', paid from ship funds' : ''}.`, { data: { amount: -total } });
    toast(`Bought ${item.name}`); m.close(); after && after();
  };
}

function findDialog(item, rerender) {
  const sys = store.get('systems', worldHex); const w = SH.world(sys); const cs = chars();
  const best = (skill) => cs.map(c => [c, skillLevel(c, skill).level]).sort((a, b) => b[1] - a[1])[0]?.[0];
  const st = { bm: false, cat: SH.suggestCategory(item), pay: 1, spec: false, mil: SH.suggestCategory(item) >= 4, fiat: 0, who: (best('Broker') || cs[0])?.id || '' };
  const ban = SH.bannedAt(item);
  const m = modal(`Find ${item.name}`, '<div id="fd"></div>', { wide: true });
  const draw = () => {
    const prev = SH.previousThisMonth(item.key, worldHex); const last = SH.lastAttempt(item.key, worldHex); const days = SH.daysSince(last?.at);
    const dms = [...SH.availabilityDMs(item, w, { specialised: st.spec, military: st.mil, pay: st.pay, fiat: st.fiat, previous: prev }), ...(st.bm ? SH.blackMarketDMs(w, st.cat) : [])];
    const tot = dms.reduce((t, [, d]) => t + d, 0); const p = SH.price(item, { blackMarket: st.bm, cat: st.cat, pay: st.pay });
    const illegal = ban != null && w && w.law >= ban;
    $('#fd', m.el).innerHTML = `
      <p><b>${esc(item.name)}</b> TL${item.tl} · list ${esc(item.costText || '–')} · ${esc(item.src)}${w ? ` · on ${esc(w.name)} (Law ${w.law}, TL${w.tl})` : ''}</p>
      ${ban != null ? `<p class="small ${illegal ? 'neg' : 'muted'}">Core p.256 bans this kind of item from Law Level ${ban}${illegal ? `: <b>illegal here</b>, so the black market is the way` : ''} (estimated from its name; the referee decides).</p>` : ''}
      ${w && w.pop === 0 ? '<p class="neg">Population 0: unavailable except in extraordinary circumstances.</p>' : ''}
      ${last && days < 7 ? `<p class="neg small">Last tried ${days < 1 ? 'today' : `${Math.floor(days)} day${Math.floor(days) === 1 ? '' : 's'} ago`}: a new try waits until a week has passed.</p>` : ''}
      <div class="row wrap"><fieldset class="seg"><legend>Where</legend><label><input type="radio" name="fd-bm" value="0" ${st.bm ? '' : 'checked'}> Openly (Broker or Streetwise)</label><label><input type="radio" name="fd-bm" value="1" ${st.bm ? 'checked' : ''}> Black market (Streetwise)</label></fieldset>
        ${st.bm ? `<label class="inline">Category <select id="fd-cat">${Object.entries(SH.CATEGORIES).map(([k, c]) => opt(k, st.cat, `${c[0]} (×${c[2]})`)).join('')}</select></label>` : ''}</div>
      <div class="row wrap"><label class="check"><input type="checkbox" id="fd-spec" ${st.spec ? 'checked' : ''}> Highly specialised</label><label class="check"><input type="checkbox" id="fd-mil" ${st.mil ? 'checked' : ''}> Typically military</label>
        <label class="inline">Pay <select id="fd-pay">${Object.entries(SH.PAY).map(([k, [n]]) => opt(k, st.pay, n)).join('')}</select></label>
        <label class="inline">Referee's fiat <input id="fd-fiat" type="number" class="short" min="-3" max="3" value="${st.fiat}"></label></div>
      <div class="row wrap"><label class="inline">Who looks <select id="fd-who">${cs.map(c => opt(c.id, st.who, `${c.name} (Broker ${skillLevel(c, 'Broker').level}, Streetwise ${skillLevel(c, 'Streetwise').level})`)).join('')}</select></label></div>
      <p class="small">${dms.map(([l, d]) => `${esc(l)} <b>${sgn(d)}</b>`).join(' · ') || 'No DMs'} → <b>${sgn(tot)}</b> · price if found <b>${p == null ? esc(item.costText || '–') : cr(p)}</b></p>
      <div class="row wrap"><button class="primary" id="fd-roll" ${w && w.pop === 0 ? 'disabled' : ''}>Roll ${st.bm ? 'Streetwise' : 'Broker or Streetwise'} (8+)…</button><button class="ghost" id="fd-buy">Buy without a check</button></div>
      <div id="fd-out" aria-live="polite"></div>`;
    $('#fd-roll', m.el).onclick = () => {
      const ch = store.get('chars', st.who); const skill = st.bm ? 'Streetwise' : (skillLevel(ch, 'Broker').level >= skillLevel(ch, 'Streetwise').level ? 'Broker' : 'Streetwise');
      openRoll({ title: `Availability: ${item.name}`, ch: effective(ch), skill, difficulty: 8, extra: dms, after: r => {
        SH.recordAttempt(item.key, worldHex, r.success);
        let law = '';
        if (st.bm && r.effect <= -2) {
          const d = nd(2); const lr = SH.lawResponse(sum(d), r.effect, w?.law ?? 0);
          logRoll({ label: `Law enforcement response: 2D ${sum(d)} ${sgn(r.effect)} − Law ${w?.law ?? 0} = ${lr.v} → ${lr.response}`, total: lr.v, dice: d });
          law = `<div class="result bad"><div class="dice">${diceHTML(d)}</div><div><div class="big-num">${esc(lr.response)}</div><div class="small">2D ${sum(d)} ${sgn(r.effect)} (Effect) − Law ${w?.law ?? 0} = ${lr.v}. ${esc(SH.RESPONSES[lr.response])}</div></div></div>`;
          LG.chronicle('encounter', `Black-market search for ${item.name} on ${w?.name || worldHex} drew the law: ${lr.response}.`, { hex: worldHex });
        }
        $('#fd-out', m.el).innerHTML = `${r.success ? `<p class="pos"><b>Found.</b> ${esc(item.name)} is for sale${p != null ? ` at ${cr(p)}` : ''}.</p><button class="primary" id="fd-take">Buy it…</button>` : `<p class="neg">Not found this time. Try again in a week (DM−1 per earlier try this month).</p>`}${law}`;
        $('#fd-take', m.el)?.addEventListener('click', () => { m.close(); buyDialog(item, { price: p, how: st.bm ? 'black market' : st.pay > 1 ? `paid ×${st.pay}` : 'bought' }, rerender); });
      } });
    };
    $('#fd-buy', m.el).onclick = () => { m.close(); buyDialog(item, { price: SH.price(item, { blackMarket: st.bm, cat: st.cat, pay: st.pay }), how: st.bm ? 'black market' : 'bought' }, rerender); };
  };
  m.el.addEventListener('change', e => {
    const id = e.target.id;
    if (e.target.name === 'fd-bm') { st.bm = e.target.value === '1'; if (st.bm) { const ch = store.get('chars', st.who); if (!ch || skillLevel(ch, 'Streetwise').level < 0) st.who = (best('Streetwise') || cs[0])?.id || st.who; } }
    if (id === 'fd-cat') st.cat = +e.target.value; if (id === 'fd-spec') st.spec = e.target.checked; if (id === 'fd-mil') st.mil = e.target.checked;
    if (id === 'fd-pay') st.pay = +e.target.value; if (id === 'fd-fiat') st.fiat = Math.max(-3, Math.min(3, +e.target.value || 0)); if (id === 'fd-who') st.who = e.target.value;
    draw();
  });
  draw();
}

export function change(e) {
  const id = e.target.id;
  if (id === 'sh-w') { worldHex = e.target.value; return true; }
  if (id === 'sh-k') { kind = e.target.value; limit = 50; return true; }
  if (id === 'sh-c') { chapter = e.target.value; limit = 50; return true; }
  if (id === 'sh-tl') { tlOnly = e.target.checked; return true; }
  return false;
}
export function input(e) { if (e.target.id === 'sh-q') { q = e.target.value; limit = 50; return true; } return false; }
export function click(e, rerender) {
  const b = e.target.closest('[data-sh]'); if (!b) return false;
  const a = b.dataset.sh; const item = findItem(b.closest('[data-sk]')?.dataset.sk);
  if (a === 'more') { limit += 50; rerender(); }
  if (a === 'custom') customDialog(rerender);
  if (a === 'find' && item) findDialog(item, rerender);
  if (a === 'buy' && item) buyDialog(item, {}, rerender);
  return true;
}
