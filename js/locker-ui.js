// The Ship's locker card on the Ship sheet and its dialogs (house rule HR-11, General and Utility only;
// app/docs/24-ships-locker.md). Rules are in locker.js.
import * as store from './store.js';
import * as K from './locker.js';
import * as M from './manifest.js';
import * as SD from './shipdesign.js';
import * as LS from './lifesupport.js';
import { $, esc, sgn, cr, modal, toast, logRoll, skillLevel } from './ui.js';
import { charDM } from './rules.js';
import { on, advance } from './campaign.js';
import { chronicle } from './log.js';

export const enabled = () => on('locker');
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const crewChars = s => M.crewIds(s).map(id => store.get('chars', id)).filter(Boolean);
const STATS = ['STR', 'DEX', 'END', 'INT', 'EDU', 'SOC'];
export const commonArea = s => { try { return SD.fitCount(s, 'commonArea') > 0; } catch { return false; } };
// Cargo tons the locker takes (point 3)
export const cargoTons = s => (enabled() && K.has(s) ? K.space(s, { commonArea: commonArea(s) }).cargo : 0);

export function cardHTML(s) {
  if (!enabled()) return '';
  const head = `<h3>Ship’s locker <span class="hint">house rule HR-11: General and Utility</span></h3>`;
  if (!K.has(s)) {
    const n = K.newPoints(s);
    return `<section class="card" id="lk-card">${head}
      <p class="small">Medical supplies, vacc suits, ammunition and bulk items (General); cleaning, office supplies and sundries (Utility), as points. Repairs use spare parts by the ton instead.</p>
      ${+s.cost > 0 ? `<div class="row wrap"><button class="primary" data-lk="new">New ship (General ${n.general}, Utility ${n.utility})</button><button data-lk="old">Older ship: roll</button></div>`
        : '<p class="small muted">Enter the ship’s purchase price (MCr) in Damage and repair first: the points come from it (HR-11 point 2).</p>'}</section>`;
  }
  const L = s.locker, c = K.cap(s), sp = K.space(s, { commonArea: commonArea(s) });
  const bar = (k, name) => { const v = +L[k] || 0, mx = c[k] || 0; const pct = mx ? Math.max(0, Math.min(100, v / mx * 100)) : 0; return `<div><div class="barlabel">${name} ${v} / ${mx}</div><div class="bar"><span style="width:${pct}%" class="${pct < 25 ? 'low' : ''}"></span></div></div>`; };
  const extra = L.extra || [];
  return `<section class="card" id="lk-card">${head}
    <div class="bars">${bar('general', 'General')}${bar('utility', 'Utility')}${c.chest ? bar('chest', 'Hope chest') : ''}</div>
    <p class="small muted">Space: ${sp.base} t for the locker${sp.inCommon ? ' in the common area' : ' from cargo'}${sp.extra ? `, ${sp.extra} t of extra lockers from cargo` : ''}. Caps are 125% of a new ship’s points (point 8).</p>
    <div class="row wrap"><button class="primary" data-lk="use">Use the locker…</button><button data-lk="restock">Restock…</button><button class="ghost" data-lk="extras">Extra lockers…</button></div>
    <details class="small"><summary>Correct the points by hand</summary><div class="row wrap">
      ${['general', 'utility'].concat(c.chest ? ['chest'] : []).map(k => `<label class="inline">${k === 'chest' ? 'Hope chest' : K.SECTIONS[k]} <input id="lk-${k}" data-lk-k="${k}" type="number" min="0" class="short" value="${esc(+L[k] || 0)}"></label>`).join('')}
      ${extra.length ? `<span class="muted">Extra: ${extra.map(x => esc(K.EXTRA[x.kind]?.name + (x.kind === 'chest' ? '' : ` (${K.SECTIONS[x.section] || 'General'})`))).join(', ')}</span>` : ''}</div></details>
  </section>`;
}

export function change(el, s) {
  if (!el.dataset.lkK || !K.has(s)) return false;
  s.locker[el.dataset.lkK] = Math.max(0, Math.round(+el.value || 0)); return true;
}

export async function click(b, s, { save, rerender, addLedger }) {
  const a = b.dataset.lk;
  if (a === 'new' || a === 'old') {
    const L = K.setup(s, a);
    logRoll({ label: `${s.name}: ship’s locker set up${a === 'old' ? ' (older ship: 1D−3 a MCr10 for General, 1D for Utility)' : ''}: General ${L.general}, Utility ${L.utility}`, total: L.general + L.utility });
    save(s, 0); rerender(); return;
  }
  if (a === 'use') useDialog(s, { save, rerender });
  if (a === 'restock') restockDialog(s, { save, rerender, addLedger });
  if (a === 'extras') extrasDialog(s, { save, rerender, addLedger });
}

// ---------- using the locker (points 4-5) ----------
function useDialog(s, { save, rerender }) {
  const chars = crewChars(s);
  const L = s.locker;
  const m = modal(`${s.name}: use the locker`, `
    <p class="small">A General task: issuing medical supplies or ammunition, gear for a job, anything that draws on stores. The difficulty sets the target and the parts cost; the cost is rolled first and spent whatever the result, doubled on Effect −4 or worse (HR-11 points 4-5). General pays first, then Utility.</p>
    <div class="grid2">
      <label>What for<input id="lu-what" placeholder="e.g. patch up Ana's arm"></label>
      <label>Difficulty<select id="lu-diff">${K.TASKS.map(t => opt(t.key, 'average', `${t.name} (${t.target}+), costs ${t.cost}`)).join('')}</select></label>
      <label>Who<select id="lu-who">${opt('', '', 'No check (just issue the stores)')}${chars.map(c => opt(c.id, '', c.name || 'Unnamed')).join('')}</select></label>
      <label>Skill<input id="lu-skill" placeholder="e.g. Medic" list="lu-skills"></label>
      <label>Characteristic<select id="lu-stat">${STATS.map(k => opt(k, 'EDU', k)).join('')}</select></label>
      <label>Other DM<input id="lu-dm" type="number" value="0"></label>
    </div>
    <datalist id="lu-skills"></datalist>
    <div class="row wrap">
      <label class="check"><input type="checkbox" id="lu-wild"> Wilderness DM−2</label><label class="check"><input type="checkbox" id="lu-space"> In free space, outside the hull DM−4</label>
      ${(+L.chest || 0) > 0 ? '<label class="check"><input type="checkbox" id="lu-chest"> Draw on the hope chest (Jack-of-All-Trades 1+; one step harder)</label>' : ''}
      <label class="check"><input type="checkbox" id="lu-impro"> Improvised parts: no points, one step harder, lasts 1D days</label>
    </div>
    <div class="row end"><button class="primary" id="lu-cost">Roll the cost</button></div><div id="lu-out"></div>`, { wide: true });
  const skillsOf = () => { const ch = chars.find(c => c.id === $('#lu-who', m.el).value); $('#lu-skills', m.el).innerHTML = (ch?.skills || []).map(x => `<option value="${esc(x.name)}">`).join(''); };
  $('#lu-who', m.el).addEventListener('change', skillsOf);
  let cost = null, key = null;
  $('#lu-cost', m.el).onclick = () => {
    const chest = !!$('#lu-chest', m.el)?.checked, impro = $('#lu-impro', m.el).checked;
    key = $('#lu-diff', m.el).value; if (chest || impro) key = K.harder(key);
    const t = K.task(key); const who = chars.find(c => c.id === $('#lu-who', m.el).value);
    if (chest && !(who && skillLevel(who, 'Jack-of-All-Trades').level >= 1)) { toast('Only a Traveller with Jack-of-All-Trades 1+ can draw on the hope chest'); return; }
    cost = impro ? 0 : K.rollCost(key);
    const can = impro || K.canPay(s, cost, { chest });
    $('#lu-out', m.el).innerHTML = `<p>${esc(t.name)} (${t.target}+)${chest ? ' from the hope chest' : impro ? ' with improvised parts' : ''}: costs <b>${cost}</b> point${cost === 1 ? '' : 's'}${cost ? ` (${esc(t.cost)})` : ''}; ${cost * 2} on Effect −4 or worse.</p>
      ${can ? `<div class="row end">${who ? '<button class="primary" id="lu-roll">Roll the check</button>' : ''}<button ${who ? 'class="ghost"' : 'class="primary"'} id="lu-ok">${who ? 'Succeeded without a roll' : 'Issue the stores'}</button></div>`
        : `<p class="small warn-box">Not enough points: ${chest ? `${+L.chest || 0} in the hope chest` : `${K.total(s)} in General and Utility`}. Try improvised parts, or restock (HR-11 point 5).</p>`}`;
    logRoll({ label: `${s.name}: locker cost for ${t.name}${chest ? ' (hope chest)' : ''}: ${cost} points`, total: cost });
    const finish = effect => {
      const fresh = store.get('ships', s.id) || s;
      const p = impro ? { spent: 0, fromGeneral: 0, fromUtility: 0, fromChest: 0, short: 0, doubled: false } : K.pay(fresh, cost, effect, { chest });
      const what = $('#lu-what', m.el).value.trim() || 'a task';
      const line = `${fresh.name}: ${what} (${t.name}${effect == null ? '' : `, Effect ${sgn(effect)}`}): ${impro ? 'improvised parts, lasting 1D days' : `${p.spent} locker point${p.spent === 1 ? '' : 's'}${p.doubled ? ' (doubled)' : ''}${p.fromGeneral && p.fromUtility ? ` (General ${p.fromGeneral}, Utility ${p.fromUtility})` : p.fromUtility ? ' from Utility' : p.fromChest ? ' from the hope chest' : ''}`}${p.short ? `; ${p.short} short` : ''}.`;
      chronicle('stores', line, { shipId: fresh.id });
      save(fresh, 0); rerender();
      $('#lu-out', m.el).insertAdjacentHTML('beforeend', `<p class="small">${esc(line)}${chest ? ' A hope-chest fix breaks again on 2 or less on 2D each week until it is mended properly.' : ''}</p>`);
      for (const id of ['lu-roll', 'lu-ok', 'lu-cost']) { const x = $('#' + id, m.el); if (x) x.disabled = true; }
    };
    $('#lu-ok', m.el)?.addEventListener('click', () => finish(null));
    $('#lu-roll', m.el)?.addEventListener('click', () => {
      const skill = $('#lu-skill', m.el).value.trim(); const st = $('#lu-stat', m.el).value;
      const lv = skill ? skillLevel(who, skill).level : -3; const cdm = charDM(+who.chars?.[st] || 0);
      const dm = lv + cdm + (+$('#lu-dm', m.el).value || 0) + ($('#lu-wild', m.el).checked ? -2 : 0) + ($('#lu-space', m.el).checked ? -4 : 0);
      const nat = K.roll('2D'); const effect = nat + dm - t.target;
      logRoll({ label: `${who.name}: ${skill || 'unskilled'} (${st}) for ${$('#lu-what', m.el).value.trim() || 'a locker task'}, ${t.name} ${t.target}+ (DM ${sgn(dm)})`, total: nat + dm, effect, target: t.target });
      $('#lu-out', m.el).insertAdjacentHTML('beforeend', `<p>2D ${nat} ${sgn(dm)} = ${nat + dm}: <b>${effect >= 0 ? 'success' : 'failure'}</b>, Effect ${sgn(effect)}.</p>`);
      finish(effect);
    });
  };
}

// ---------- restocking (point 6) ----------
function restockDialog(s, { save, rerender, addLedger }) {
  const sys = s.location?.hex ? store.get('systems', s.location.hex) : null;
  const r = K.restockAt(sys); const c = K.cap(s), L = s.locker; const rooms = LS.rooms(s);
  const room = k => Math.max(0, c[k] - (+L[k] || 0));
  const chars = crewChars(s);
  const found = s.locker.found === sys?.id;
  const m = modal(`${s.name}: restock the locker${sys ? ' at ' + (sys.name || sys.id) : ''}`, !sys || r.none
    ? `<p>Nowhere to restock: ${sys ? 'no starport class recorded' : 'the ship is not at a system'}.</p>`
    : `<p class="small">Class ${esc(r.port)}: ${r.check ? `finding stores takes a ${r.check === 10 ? 'Difficult (10+)' : 'Formidable (14+)'} Broker or Streetwise check, 1D days, INT or SOC; a failure finds nothing this visit and costs nothing.` : 'restock without a roll.'} Cr400 a point plus Cr${K.RESTOCK_ROOM} a stateroom (${rooms}) each restock (HR-11 point 6).</p>
      ${r.check && !found ? `<div class="row wrap"><label class="inline">Who<select id="lr-who">${chars.map(x => opt(x.id, '', x.name || 'Unnamed')).join('')}</select></label>
        <label class="inline">Skill<select id="lr-skill">${['Broker', 'Streetwise'].map(k => opt(k, 'Broker', k)).join('')}</select></label>
        <label class="inline">With<select id="lr-stat">${opt('INT', 'INT', 'INT')}${opt('SOC', 'INT', 'SOC')}</select></label>
        <label class="check"><input type="checkbox" id="lr-clock" checked> Advance the clock 1D days</label>
        <button class="primary" id="lr-find">Look for stores</button></div><div id="lr-found"></div>` : ''}
      <div id="lr-buy" ${r.check && !found ? 'hidden' : ''}>
        <div class="row wrap">${['general', 'utility'].concat(c.chest ? ['chest'] : []).map(k => `<label class="inline">${k === 'chest' ? 'Hope chest' : K.SECTIONS[k]} +<input id="lr-${k}" type="number" min="0" max="${room(k)}" class="short" value="${room(k)}"> <span class="muted">(${+L[k] || 0} / ${c[k]})</span></label>`).join('')}</div>
        <p id="lr-cost" class="small"></p><div class="row end"><button class="primary" id="lr-go">Restock</button></div></div>`);
  if (!sys || r.none) return;
  const want = () => Object.fromEntries(['general', 'utility', 'chest'].map(k => [k, Math.min(room(k), Math.max(0, +($('#lr-' + k, m.el)?.value || 0)))]));
  const show = () => { const w = want(); const n = w.general + w.utility + w.chest; $('#lr-cost', m.el).innerHTML = `${n} points: <b>${cr(K.restockCost(n, rooms))}</b>. Ship funds ${cr(+s.finance?.funds || 0)}.`; };
  m.el.addEventListener('input', show); show();
  $('#lr-find', m.el)?.addEventListener('click', e => {
    const who = chars.find(x => x.id === $('#lr-who', m.el).value); const skill = $('#lr-skill', m.el).value, st = $('#lr-stat', m.el).value;
    const dm = (who ? skillLevel(who, skill).level + charDM(+who.chars?.[st] || 0) : -3); const nat = K.roll('2D'); const days = K.roll('1D'); const ok = nat + dm >= r.check;
    logRoll({ label: `${sys.name}: look for locker stores (${who?.name || 'nobody'}, ${skill} ${st}) ${r.check}+, ${days} days`, total: nat + dm, effect: nat + dm - r.check, target: r.check });
    if ($('#lr-clock', m.el).checked) advance(days * 24, `${s.name}: looking for locker stores on ${sys.name}`);
    const fresh = store.get('ships', s.id) || s;
    e.target.disabled = true;
    if (ok) { fresh.locker.found = sys.id; $('#lr-buy', m.el).hidden = false; $('#lr-found', m.el).innerHTML = `<p>Found after ${days} days.</p>`; }
    else { fresh.locker.tried = sys.id; $('#lr-found', m.el).innerHTML = `<p>Nothing found after ${days} days; none to be had this visit.</p>`; }
    save(fresh, 0);
  });
  $('#lr-go', m.el)?.addEventListener('click', () => {
    const fresh = store.get('ships', s.id) || s; const got = K.restock(fresh, want()); if (!got.total) { toast('Nothing to restock'); return; }
    const cost = K.restockCost(got.total, rooms);
    addLedger(fresh, `Ship’s locker restocked at ${sys.name}: ${got.total} points`, -cost, { logged: true });
    chronicle('stores', `${fresh.name}: locker restocked at ${sys.name}: ${[got.general && `General +${got.general}`, got.utility && `Utility +${got.utility}`, got.chest && `hope chest +${got.chest}`].filter(Boolean).join(', ')}, ${cr(cost)}.`, { shipId: fresh.id, hex: sys.id });
    delete fresh.locker.found; save(fresh, 0); rerender(); m.close(); toast(`Locker restocked for ${cr(cost)}`);
  });
}

// ---------- extra lockers (point 9) ----------
function extrasDialog(s, { save, rerender, addLedger }) {
  const m = modal(`${s.name}: extra lockers`, `<div id="lx-body"></div>`, { onClose: rerender });
  const draw = () => {
    const ex = s.locker.extra = s.locker.extra || [];
    $('#lx-body', m.el).innerHTML = `<p class="small">Extra lockers take cargo space and raise one section’s cap; a hope chest holds points of any section, drawn on only by a Traveller with Jack-of-All-Trades 1+ (HR-11 point 9). The machine and repair shops and the test stand hold Repair points, which aren’t used.</p>
      ${ex.length ? `<ul>${ex.map((x, i) => `<li>${esc(K.EXTRA[x.kind].name)}${x.kind === 'chest' ? '' : ` for ${K.SECTIONS[x.section] || 'General'}`} (${K.EXTRA[x.kind].tons} t, ${K.EXTRA[x.kind].points} points) <button class="icon" data-lx-del="${i}" aria-label="Remove">✕</button></li>`).join('')}</ul>` : '<p class="small muted">None fitted.</p>'}
      <div class="row wrap"><select id="lx-kind">${Object.entries(K.EXTRA).map(([k, d]) => opt(k, 'standard', `${d.name}: ${d.tons} t, ${d.points} points, ${cr(d.cost)}`)).join('')}</select>
        <select id="lx-sec">${opt('general', 'general', 'General')}${opt('utility', 'general', 'Utility')}</select>
        <label class="check"><input type="checkbox" id="lx-pay" checked> Pay the fitting cost</label><button class="primary" id="lx-add">Fit</button></div>`;
    $('#lx-add', m.el).onclick = () => {
      const kind = $('#lx-kind', m.el).value, d = K.EXTRA[kind];
      ex.push(kind === 'chest' ? { kind } : { kind, section: $('#lx-sec', m.el).value });
      if ($('#lx-pay', m.el).checked) addLedger(s, `Fitted a ${d.name.toLowerCase()} (ship’s locker)`, -d.cost);
      save(s, 0); draw();
    };
    for (const el of m.el.querySelectorAll('[data-lx-del]')) el.onclick = () => { ex.splice(+el.dataset.lxDel, 1); const c = K.cap(s); for (const k of ['general', 'utility', 'chest']) s.locker[k] = Math.min(+s.locker[k] || 0, c[k]); save(s, 0); draw(); };
  };
  draw();
}
