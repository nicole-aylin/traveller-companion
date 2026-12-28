// Ship sheet card and dialogs for damage, repair and maintenance (rules in damage.js).
// Documented in app/docs/02-crew-ship-dice.md, "Damage, repair and maintenance".
import * as store from './store.js';
import * as D from './damage.js';
import { charDM } from './rules.js';
import { $, esc, sgn, cr, modal, toast, logRoll, skillLevel, confirmBox } from './ui.js';
import { now, advance, rollKinds, conditionDMs, fmtHours } from './campaign.js';
import { stampStr } from './travel.js';
import * as LG from './log.js';
import { randomOccupant } from './manifest.js';

const crewChars = s => [...new Set((s.crew || []).map(c => c.charId).filter(Boolean))].map(id => store.get('chars', id)).filter(Boolean);
const crewFor = (s, role) => { const c = (s.crew || []).find(x => x.role === role && x.charId); return c ? store.get('chars', c.charId) : null; };
const cur = (ch, k) => (ch ? Math.max(0, (+ch.chars?.[k] || 0) - (+ch.dmg?.[k] || 0)) : 7);
const ENG_SPEC = { 'M-Drive': 'M-drive', 'J-Drive': 'J-drive', 'Power Plant': 'Power', Crew: 'Life Support' };
const clockBox = (id, on = true) => `<label class="check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> Advance the clock</label>`;

// ---------- the sheet card ----------
export function cardHTML(s) {
  const t = now(); const e = D.effects(s, t);
  const list = [...D.hits(s)]; const cd = D.companionDrive(s); if (cd) list.push(cd);
  const yard = D.yardState(s, t);
  const eff = [];
  if (e.thrust !== (+s.thrust || 0)) eff.push(`Thrust ${e.thrust}`);
  if (e.power !== (+s.power || 0)) eff.push(`Power ${e.power}`);
  if (e.armour !== (+s.armour || 0)) eff.push(`Armour ${e.armour}`);
  if (e.fuelCap !== (+s.fuel?.max || 0)) eff.push('Fuel capacity 0 (tank destroyed)');
  if (e.sensorsOff) eff.push('Sensors disabled'); else if (e.sensorsMax) eff.push(`Sensors out beyond ${e.sensorsMax}`); else if (e.sensorsDM) eff.push(`Sensors DM${sgn(e.sensorsDM)}`);
  if (e.controlDM) eff.push(`Control DM${sgn(e.controlDM)}`);
  if (e.jumpBlocked) eff.push(`No jump: ${e.jumpBlocked}`); else if (e.jumpDM) eff.push(`Jump DM${sgn(e.jumpDM)}`);
  eff.push(...e.notes);
  const row = h => {
    const jr = D.juryOn(h, t);
    const status = [h.destroyed?.length ? `<b class="neg">destroyed: ${esc(h.destroyed.join(', '))}</b>` : '', jr ? `<span class="tag ok">jury-rigged until ${esc(stampStr(h.jury.until))}</span>` : '', h.tries ? `${h.tries} jury-rig attempt${h.tries > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
    return `<tr><td><b>${esc(h.loc)}</b><div class="small muted">${esc(h.virtual ? 'Companion drive damage' : h.source)}</div></td><td>${h.sev}</td>
      <td>${esc(h.virtual ? `Jump drive needs ${s.jdrive.state} repairs (repaired as Severity ${h.sev}, interpretation D13)` : D.effectText(s, h))}${(h.weapons || []).length ? `<div class="small">${h.weapons.map(x => `Weapon ${x.i + 1} (${esc(x.name)}): ${x.state === 'dm' ? 'DM−1' : esc(x.state)}`).join('; ')}</div>` : ''}${h.armourLoss ? `<div class="small">Armour lost so far: ${h.armourLoss} in total (effective Armour ${Math.max(0, (+s.armour || 0) - h.armourLoss)})</div>` : ''}${status ? `<div class="small">${status}</div>` : ''}</td>
      <td><div class="row tight wrap">${!h.virtual && D.canJury(h) ? `<button data-dm="jury" data-id="${esc(h.id)}">Jury-rig</button>` : ''}${D.canRepair(h) ? `<button data-dm="repair" data-id="${esc(h.id)}">Repair</button>` : ''}${(h.destroyed || []).map(x => `<button data-dm="replace" data-id="${esc(h.id)}" data-item="${esc(x)}">Replace ${esc(x)}</button>`).join('')}${h.virtual ? '' : `<button class="icon" data-dm="clear" data-id="${esc(h.id)}" aria-label="Remove this record" title="Remove this record (referee correction)">✕</button>`}</div></td></tr>`;
  };
  const yardTxt = yard.state === 'none' ? 'No yard visit recorded' : `Last annual maintenance ${stampStr(s.lastYard)} (${Math.floor(yard.months)} months ago)`;
  return `<section class="card" id="dmg-card">
    <h3>Damage and repair <span class="hint">Core p.154, 159, 168-172; High Guard p.27</span></h3>
    ${D.wrecked(s) ? '<p class="warn-box"><b>Wrecked.</b> Hull 0: the ship is inoperable and beyond economic repair (Core p.168).</p>' : ''}
    <div class="row wrap"><button class="primary" data-dm="damage">Damage</button>${(+s.hull?.cur || 0) < (+s.hull?.max || 0) && !D.wrecked(s) ? '<button data-dm="hull">Repair hull</button>' : ''}<button data-dm="spares">Buy spares</button>
      <span class="small">Sustained-damage hits taken: ${+s.sustained || 0}</span></div>
    ${eff.length ? `<p class="small"><b>In effect:</b> ${eff.map(esc).join(' · ')}</p>` : ''}
    <table class="stack"><thead><tr><th>Location</th><th>Sev.</th><th>Effect</th><th></th></tr></thead><tbody>
      ${list.map(row).join('') || '<tr><td colspan="4" class="muted">No critical hits.</td></tr>'}</tbody></table>
    <div class="grid4">
      <label>Spare parts (tons)<input id="s-spares" data-k="spares" type="number" min="0" step="0.1" value="${esc(s.spares ?? '')}"></label>
      <label>Workshops<input id="s-workshops" data-k="workshops" type="number" min="0" value="${esc(s.workshops ?? '')}"></label>
      <label>Auto-Repair software<select id="s-autoRepair" data-k="autoRepair">${[0, 1, 2].map(n => `<option value="${n}" ${+(s.autoRepair || 0) === n ? 'selected' : ''}>${n ? 'Auto-Repair/' + n : 'None'}</option>`).join('')}</select></label>
      <label>Purchase price (MCr)<input id="s-cost" data-k="cost" type="number" min="0" step="0.0001" value="${esc(s.cost ?? '')}"></label>
    </div>
    <div class="row wrap"><label class="check"><input type="checkbox" id="s-repairDrones" data-k="repairDrones" ${s.repairDrones ? 'checked' : ''}> Repair drones aboard</label>
      <span class="tag ${yard.state === 'red' ? 'red' : yard.state === 'amber' ? 'warn' : ''}">${esc(yardTxt)}${yard.state === 'red' ? ': overdue' : ''}</span>
      <button class="ghost" data-dm="yard">Annual maintenance done</button></div>
    <label>Damage notes<textarea id="s-crits" data-k="crits" rows="2">${esc(s.crits)}</textarea></label>
  </section>`;
}

// ---------- who rolls ----------
// A crew picker with the skills and characteristics the book allows, plus listed DMs; returns helpers
function who(m, s, { skills, chars, spec = '', extras = () => [], drone = false, port = false }) {
  const list = crewChars(s); const E = crewFor(s, 'Engineer');
  const box = $('#who', m.el);
  box.innerHTML = `<div class="grid3">
    <label>Who<select id="w-ch">${port ? '<option value="port">The port\'s mechanics (Mechanic 2)</option>' : ''}${list.map(c => `<option value="${esc(c.id)}" ${!port && c.id === E?.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="">Nobody assigned (unskilled)</option></select></label>
    <label>Skill<select id="w-sk">${skills.map(k => `<option>${esc(k)}</option>`).join('')}${drone ? '<option value="drone">Repair drones (Electronics (remote ops))</option>' : ''}</select></label>
    <label>Characteristic<select id="w-c">${chars.map(k => `<option>${k}</option>`).join('')}</select></label></div>
    <p class="small" id="w-dm"></p>`;
  const calc = () => {
    const id = $('#w-ch', m.el).value; const sk = $('#w-sk', m.el).value; const ck = $('#w-c', m.el).value;
    if (id === 'port') { const parts = [[`Port mechanics (house rule R-3.9)`, D.PORT_MECHANIC], ...extras('Mechanic', true)]; return { dm: parts.reduce((t, [, v]) => t + v, 0), parts, name: 'port mechanics', port: true }; }
    const ch = id ? store.get('chars', id) : null;
    let sl, label;
    if (sk === 'drone') { const ro = ch ? skillLevel(ch, 'Electronics', 'Remote Ops') : { level: -3 }; sl = D.droneLevel(ro.level); label = `Drones: Engineer ${sl} (1 or Electronics (remote ops) ${ro.level}, lower)`; }
    else { const r = skillLevel(ch, sk, sk === 'Engineer' ? spec : ''); sl = r.level; label = `${sk}${sk === 'Engineer' && spec ? ` (${spec})` : ''} ${sgn(sl)}${r.note ? ` (${r.note})` : ''}`; }
    const cdm = charDM(cur(ch, ck));
    const cond = ch ? conditionDMs(ch, rollKinds({ charKey: ck, skill: sk === 'drone' ? 'Electronics' : sk, ship: true })).filter(x => x.tick).reduce((t, x) => t + x.c.dm, 0) : 0;
    const parts = [[label, sl], [`${ck} ${cur(ch, ck)}`, cdm], ...(cond ? [['conditions', cond]] : []), ...extras(sk, false)];
    return { dm: parts.reduce((t, [, v]) => t + v, 0), parts, name: ch?.name || 'nobody', port: false };
  };
  const show = () => { const c = calc(); $('#w-dm', m.el).innerHTML = `${c.parts.map(([l, v]) => `${esc(l)} <b>${sgn(v)}</b>`).join(' · ')} → DM <b>${sgn(c.dm)}</b>`; return c; };
  box.addEventListener('change', show); show();
  return { calc: show };
}
const workshopDM = s => (sk, port) => (!port && sk === 'Mechanic' && +s.workshops >= 1 ? [['Workshop (HG p.63)', 2]] : []);
const rollLine = (r, label) => `<div class="result ${r.success ? 'ok' : 'bad'}"><div class="dice"><span class="die">${r.nat}</span></div><div><div class="big-num">${r.total}</div><div>${esc(r.outcome)} · Effect ${sgn(r.effect)}</div><div class="small muted">${esc(label)}: 2D ${r.nat} ${sgn(r.mod)} vs ${r.target}+</div></div></div>`;
const logCheck = (label, r) => logRoll({ label, total: r.total, target: r.target, effect: r.effect, outcome: r.outcome, dice: [r.nat] });
const listHTML = log => `<ul class="small">${log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;

// Port repair section: class check, berthing, labour, rush job
function portBox(s, kind) {
  const { sys, cls } = D.portOf(s); const can = D.portRepairs(cls);
  const ok = kind === 'hull' ? !!can : can === 'all';
  if (!ok) return { html: `<p class="small muted">Port repairs: ${cls ? `a Class ${esc(cls)} port ${cls === 'D' ? 'has limited repair (Hull only)' : 'has no repair facilities'}` : 'the ship is not at a known port'} (Core p.258).</p>`, ok: false };
  return { ok: true, sys, cls, html: `<fieldset><legend>Port repairs (Class ${esc(cls)}, Core p.258)</legend>
    <label class="check"><input type="checkbox" id="pr-on"> Use the port's mechanics instead of the crew</label>
    <div class="row wrap"><label class="inline">Berthing (Cr a week) <input id="pr-berth" class="short" type="number" min="0" value="${esc(sys?.berthing ?? '')}"></label><button type="button" class="ghost" id="pr-rollb">Roll 1D × Cr${D.BERTHING_BASE[cls]}</button>
      <label class="check"><input type="checkbox" id="pr-rush"> Rush job (labour ×2, time halved)</label>
      <label class="inline">Labour (Cr) <input id="pr-lab" class="short" type="number" min="0" placeholder="auto"></label></div>
    <p class="small muted">House rule R-3.9: parts at Cr100,000 a ton, labour 25% of the parts cost (minimum Cr1,000), berthing for each day taken (the weekly fee ÷ 7, interpretation D21).</p></fieldset>` };
}
function bindPort(m, pb, s) {
  if (!pb.ok) return;
  $('#pr-rollb', m.el).onclick = () => { const v = D.roll('1D') * D.BERTHING_BASE[pb.cls]; $('#pr-berth', m.el).value = v; if (pb.sys) { pb.sys.berthing = v; store.put('systems', pb.sys, 0); } logRoll({ label: `Berthing at ${pb.sys?.name || 'the port'}: Cr${v} a week (Core p.258)`, total: v }); };
  $('#pr-berth', m.el).onchange = e => { if (pb.sys) { pb.sys.berthing = +e.target.value || 0; store.put('systems', pb.sys, 0); } };
}
const portOpts = m => ({ on: !!$('#pr-on', m.el)?.checked, rush: !!$('#pr-rush', m.el)?.checked, weekly: +$('#pr-berth', m.el)?.value || 0, labour: $('#pr-lab', m.el)?.value === '' || !$('#pr-lab', m.el) ? null : +$('#pr-lab', m.el).value });

// ---------- dialogs ----------
// One `damage` log entry for a hit: hull lost and the critical hits it caused
function damageEntry(s, hull0, log) {
  const lost = hull0 - (+s.hull?.cur || 0); const crits = log.filter(l => /Severity|critical/i.test(l));
  if (!lost && !crits.length) return;
  LG.chronicle('damage', `${lost ? `Took ${lost} hull damage (hull ${s.hull.cur}/${s.hull.max}).` : ''}${crits.length ? ' ' + crits.join('. ') + '.' : ''}`.trim(), { shipId: s.id, hex: s.location?.hex || null, data: { hull: s.hull?.cur, lost } });
}
export { damageEntry };
function damageDialog(s, save, rerender) {
  const tons = +s.tons || 0;
  const m = modal(`${s.name}: damage`, `
    <div class="grid3"><label>Damage after armour<input id="dg-n" type="number" min="0" value="0"></label>
      <label>Attack Effect<input id="dg-e" type="number" placeholder="optional"></label>
      <label>Location<select id="dg-loc"><option value="">Roll 2D (Core p.169)</option>${D.LOCATIONS.map(l => `<option ${D.hasLocation(s, l) ? '' : 'disabled'}>${l}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" id="dg-crit"> Critical hit (Effect 6+ and damage past the armour; Severity = Effect − 5)</label>
    ${tons > 2000 ? `<label class="inline">Attacking weapon's mount (HG p.27) <select id="dg-mount"><option value="">Not known</option>${D.MOUNTS.map(k => `<option value="${k}">${D.MOUNT_NAMES[k]}</option>`).join('')}</select></label>` : ''}
    <p class="small muted">Picking a location is a called shot: DM−2 to the attack at Short range or closer (Core p.169). Sustained damage hits are rolled for each new 10% of starting Hull lost.</p>
    <div class="row end"><button class="primary" id="dg-go">Apply</button></div><div id="dg-out"></div>`);
  const eIn = $('#dg-e', m.el), cb = $('#dg-crit', m.el);
  eIn.addEventListener('input', () => { cb.checked = +eIn.value >= 6; });
  $('#dg-go', m.el).onclick = () => {
    s = store.get('ships', s.id) || s;
    const hull0 = +s.hull?.cur || 0;
    const log = D.applyDamage(s, { damage: +$('#dg-n', m.el).value || 0, effect: eIn.value, crit: cb.checked, mount: $('#dg-mount', m.el)?.value || '', loc: $('#dg-loc', m.el).value || null })
      .map(l => /^A random occupant takes/.test(l) && randomOccupant(s) ? `${l} (rolled: ${randomOccupant(s)}, P9)` : l);
    for (const l of log) logRoll({ label: `${s.name}: ${l}`, total: 0 });
    damageEntry(s, hull0, log);
    save(s, 0); rerender();
    $('#dg-out', m.el).innerHTML = listHTML(log.length ? log : ['No damage']); $('#dg-go', m.el).disabled = true;
  };
}
function juryDialog(s, h, save, rerender) {
  const al = s.repairDrones ? +s.autoRepair || 0 : 0;
  const m = modal(`${s.name}: jury-rig ${h.loc}`, `<p>Repair System action (Core p.172): Engineer, Average 8+, INT or EDU, 1 round, DM −Severity, +1 for each earlier attempt on this hit. Success suspends the effects for 1D hours. Hull damage and destroyed items can't be jury-rigged.</p>
    <div id="who"></div>
    ${al ? `<label class="inline">Auto-Repair/${al} (Core p.161) <select id="jr-ar">${Array.from({ length: al + 1 }, (_, n) => `<option value="${n}">DM +${n}${al - n ? `, ${al - n} extra attempt${al - n > 1 ? 's' : ''} this round` : ''}</option>`).join('')}</select></label>` : ''}
    ${s.repairDrones ? '<p class="small muted">Repair drones (Core p.160; HG p.54): a Traveller with Electronics (remote ops) can try as well, as an extra Repair System action.</p>' : ''}
    <div class="row end"><button class="primary" id="jr-go">Roll</button></div><div id="jr-out"></div>`);
  const w = who(m, s, { skills: ['Engineer'], chars: ['INT', 'EDU'], spec: ENG_SPEC[h.loc] || '', drone: !!s.repairDrones, extras: () => [[`Severity ${h.sev}`, -h.sev], ...(h.tries ? [[`Persistence (${h.tries} earlier)`, +h.tries]] : []), ...(al ? [['Auto-Repair', +($('#jr-ar', m.el)?.value || 0)]] : [])] });
  m.el.addEventListener('change', e => { if (e.target.id === 'jr-ar') w.calc(); });
  $('#jr-go', m.el).onclick = () => {
    const fresh = store.get('ships', s.id) || s; const hh = D.hits(fresh).find(x => x.id === h.id); if (!hh) return;
    const c = w.calc(); const r = D.check(c.dm, 8); const log = D.juryResult(fresh, hh, r);
    logCheck(`${fresh.name}: jury-rig ${hh.loc} (${c.name})`, r); for (const l of log) logRoll({ label: `${fresh.name}: ${l}`, total: 0 });
    LG.chronicle('repair', `${r.success ? 'Jury-rigged' : 'Failed to jury-rig'} the ${hh.loc}${r.success ? ' (lasts 1D hours)' : ''}. ${c.name} ${r.total}.`, { shipId: fresh.id, data: { loc: hh.loc, kind: 'jury', ok: r.success } });
    save(fresh, 0); rerender();
    $('#jr-out', m.el).innerHTML = rollLine(r, 'Engineer') + listHTML(log);
    h.tries = hh.tries; w.calc();
    if (r.success) $('#jr-go', m.el).disabled = true;
  };
}
function repairDialog(s, h, save, rerender, addLedger) {
  const pb = portBox(s, 'crit');
  const m = modal(`${s.name}: repair ${h.loc}`, `<p>Proper repair (Core p.159): Engineer or Mechanic, Average 8+ (interpretation D4), EDU or INT, 1D hours. Spare parts by Effect − Severity ${h.sev}: 1 or less 1 ton, 2 0.8, 3 0.6, 4 0.4, 5 0.2, 6+ none. Spares aboard: <b>${+s.spares || 0} tons</b>.</p>
    <div id="who"></div>${pb.html}${clockBox('rp-clock')}
    <div class="row end"><button class="primary" id="rp-go">Roll</button></div><div id="rp-out"></div>`);
  const w = who(m, s, { skills: ['Engineer', 'Mechanic'], chars: ['EDU', 'INT'], spec: ENG_SPEC[h.loc] || '', extras: workshopDM(s) });
  bindPort(m, pb, s);
  m.el.addEventListener('change', e => { if (e.target.id === 'pr-on') { const sel = $('#w-ch', m.el); if (e.target.checked && !sel.querySelector('[value=port]')) sel.insertAdjacentHTML('afterbegin', '<option value="port">The port\'s mechanics (Mechanic 2)</option>'); sel.value = e.target.checked ? 'port' : (crewFor(s, 'Engineer')?.id || ''); w.calc(); } });
  $('#rp-go', m.el).onclick = () => {
    const fresh = store.get('ships', s.id) || s;
    const hh = h.virtual ? D.companionDrive(fresh) : D.hits(fresh).find(x => x.id === h.id); if (!hh) return;
    const c = w.calc(); const po = portOpts(m); const port = c.port && po.on;
    let hours = D.roll('1D');
    const r = D.check(c.dm, 8);
    let res;
    if (hh.virtual) { res = D.repairResult({ ...fresh, critHits: [hh] }, hh, r, { port }); if (res.done) { if (!port) fresh.spares = Math.round(((+fresh.spares || 0) - res.parts) * 10) / 10; fresh.jdrive = { state: 'ok', days: 0, note: '' }; } }
    else res = D.repairResult(fresh, hh, r, { port });
    const lines = [res.msg];
    if (port) {
      const bill = D.portBill({ tons: res.done ? res.parts : 0, hours, rush: po.rush, weekly: po.weekly, labour: po.labour });
      hours = bill.hours;
      if (bill.parts) addLedger(fresh, `Port spare parts: ${res.parts} tons (${hh.loc})`, -bill.parts, { logged: true });
      addLedger(fresh, `Port labour: ${hh.loc}${po.rush ? ' (rush job)' : ''}${res.done ? '' : ' (failed attempt, interpretation D22)'}`, -bill.labour, { logged: true });
      if (bill.berth) addLedger(fresh, `Berthing: ${bill.days} day${bill.days > 1 ? 's' : ''} for repairs`, -bill.berth, { logged: true });
      lines.push(`Port bill: parts ${cr(bill.parts)}, labour ${cr(bill.labour)}, berthing ${cr(bill.berth)} = ${cr(bill.total)}`);
    }
    lines.push(`Time: ${hours} hours`);
    if ($('#rp-clock', m.el).checked) advance(hours, `${fresh.name}: repair ${hh.loc}`);
    logCheck(`${fresh.name}: repair ${hh.loc} (${c.name})`, r); logRoll({ label: `${fresh.name}: ${res.msg}`, total: res.parts || 0 });
    LG.chronicle('repair', `${res.msg} ${c.name} ${r.total}, ${hours} hours.${port ? ' ' + lines.find(l => /^Port bill/.test(l)) + '.' : ''}`, { shipId: fresh.id, data: { loc: hh.loc, kind: 'proper', ok: !!res.done } });
    save(fresh, 0); rerender();
    $('#rp-out', m.el).innerHTML = rollLine(r, c.port ? 'Port mechanics' : 'Repair') + listHTML(lines);
    if (res.done) $('#rp-go', m.el).disabled = true;
  };
}
function hullDialog(s, save, rerender, addLedger) {
  const pb = portBox(s, 'hull');
  const need = (+s.hull.max || 0) - (+s.hull.cur || 0);
  const m = modal(`${s.name}: repair hull`, `<p>Each Hull point (Core p.159): Mechanic, Routine 6+, INT or EDU, 1 hour and 1 ton of spare parts. A failure costs the hour but no parts (interpretation D7). Damage: <b>${need}</b> points. Spares aboard: <b>${+s.spares || 0} tons</b>.</p>
    <div id="who"></div>${pb.html}
    <label class="inline">Points to try <input id="hr-n" class="short" type="number" min="1" max="${need}" value="${need}"></label>${clockBox('hr-clock')}
    <div class="row end"><button id="hr-one">Roll one point</button><button class="primary" id="hr-go">Roll them all</button></div><div id="hr-out"></div>`);
  const w = who(m, s, { skills: ['Mechanic'], chars: ['INT', 'EDU'], extras: workshopDM(s) });
  bindPort(m, pb, s);
  m.el.addEventListener('change', e => { if (e.target.id === 'pr-on') { const sel = $('#w-ch', m.el); if (e.target.checked && !sel.querySelector('[value=port]')) sel.insertAdjacentHTML('afterbegin', '<option value="port">The port\'s mechanics (Mechanic 2)</option>'); sel.value = e.target.checked ? 'port' : (crewFor(s, 'Engineer')?.id || ''); w.calc(); } });
  const go = n => {
    const fresh = store.get('ships', s.id) || s;
    const c = w.calc(); const po = portOpts(m); const port = c.port && po.on;
    const res = D.hullRepair(fresh, { points: n, mod: c.dm, port });
    let hours = res.hours; const lines = [`${res.restored} points restored, ${res.failures} failed, ${res.hours} hours, ${port ? res.tons + ' tons bought from the port' : res.tons + ' tons of spares used'}; stopped: ${res.stop}`];
    if (port && res.hours) {
      const bill = D.portBill({ tons: res.tons, hours: res.hours, rush: po.rush, weekly: po.weekly, labour: po.labour }); hours = bill.hours;
      if (bill.parts) addLedger(fresh, `Port spare parts: ${res.tons} tons (hull)`, -bill.parts, { logged: true });
      addLedger(fresh, `Port labour: hull repair${po.rush ? ' (rush job)' : ''}`, -bill.labour, { logged: true });
      if (bill.berth) addLedger(fresh, `Berthing: ${bill.days} day${bill.days > 1 ? 's' : ''} for repairs`, -bill.berth, { logged: true });
      lines.push(`Port bill: parts ${cr(bill.parts)}, labour ${cr(bill.labour)}, berthing ${cr(bill.berth)} = ${cr(bill.total)}`);
    }
    if (hours && $('#hr-clock', m.el).checked) advance(hours, `${fresh.name}: hull repair`);
    for (const r of res.rolls) logCheck(`${fresh.name}: hull repair point (${c.name})`, r);
    LG.chronicle('repair', `Hull repair: ${res.restored} point${res.restored === 1 ? '' : 's'} restored (hull ${fresh.hull.cur}/${fresh.hull.max}), ${res.hours} hours.${port ? ' ' + (lines.find(l => /^Port bill/.test(l)) || '') : ''}`.trim(), { shipId: fresh.id, data: { loc: 'Hull', kind: 'hull', ok: res.restored > 0 } });
    logRoll({ label: `${fresh.name}: hull repair: ${lines[0]}`, total: res.restored });
    save(fresh, 0); rerender();
    $('#hr-out', m.el).innerHTML = `<div class="row wrap">${res.rolls.map(r => `<span class="die ${r.success ? '' : 'drop'}" title="${r.total} vs 6+">${r.nat}</span>`).join('')}</div>${listHTML(lines)}<p class="small">Hull now ${fresh.hull.cur} / ${fresh.hull.max}.</p>`;
  };
  $('#hr-one', m.el).onclick = () => go(1);
  $('#hr-go', m.el).onclick = () => go(Math.max(1, +$('#hr-n', m.el).value || 1));
}
function sparesDialog(s, save, rerender, addLedger) {
  const { cls } = D.portOf(s); const good = ['A', 'B', 'C'].includes(cls);
  const m = modal(`${s.name}: buy spare parts`, `<p>Spare parts cost Cr100,000 a ton (Core p.159) and take cargo space (interpretation D8). Ports with Repair facilities (Class A-C) have plenty (Core p.258).</p>
    ${good ? '' : `<p class="warn-box">${cls ? `This is a Class ${esc(cls)} port` : 'The ship is not at a known port'}: spare parts may not be available here.</p>`}
    <label class="inline">Tons <input id="sp-t" class="short" type="number" min="0.1" step="0.1" value="1"></label> <span id="sp-c"></span>
    <div class="row end"><button class="primary" id="sp-go">Buy</button></div>`);
  const upd = () => { $('#sp-c', m.el).textContent = cr((+$('#sp-t', m.el).value || 0) * D.SPARES_CR_PER_TON); }; upd();
  $('#sp-t', m.el).oninput = upd;
  $('#sp-go', m.el).onclick = () => { s = store.get('ships', s.id) || s; const t = Math.round((+$('#sp-t', m.el).value || 0) * 10) / 10; if (!(t > 0)) return; s.spares = Math.round(((+s.spares || 0) + t) * 10) / 10; addLedger(s, `Spare parts: ${t} tons`, -t * D.SPARES_CR_PER_TON); save(s, 0); m.close(); rerender(); };
}
function replaceDialog(s, h, item, save, rerender, addLedger) {
  const { cls } = D.portOf(s); const fits = D.shipyardFits(cls, s.tons);
  const m = modal(`${s.name}: replace ${item}`, `<p>A destroyed ${esc(item)} can't be repaired with spare parts: it must be replaced (Core p.159). Shipyards: Class A all ships, Class B spacecraft of 100-5,000 tons, Class C small craft under 100 tons (Core p.258).</p>
    ${fits ? '' : `<p class="warn-box">${cls ? `A Class ${esc(cls)} port has no shipyard for a ${esc(s.tons)}-ton ship` : 'The ship is not at a known port'}.</p>`}
    <label class="inline">Cost (Cr) <input id="rl-c" type="number" min="0" value="0"></label> <span class="small muted">The app doesn't track component prices: enter the referee's figure. Replacing the last destroyed item clears the hit (interpretation D15).</span>
    <div class="row end"><button class="primary" id="rl-go">Replace</button></div>`);
  $('#rl-go', m.el).onclick = () => { s = store.get('ships', s.id) || s; const c = +$('#rl-c', m.el).value || 0; D.replaceItem(s, h.id, item); addLedger(s, `Replaced ${item} (${h.loc})`, -c); logRoll({ label: `${s.name}: replaced ${item}`, total: c }); save(s, 0); m.close(); rerender(); };
}
function chooser(s, save, rerender, addLedger) {
  const list = [...D.hits(s)]; const cd = D.companionDrive(s); if (cd) list.push(cd);
  const m = modal(`${s.name}: repair`, `<p>Choose a repair.</p><div class="actions">
    ${list.map(h => `${!h.virtual && D.canJury(h) ? `<button data-c="jury" data-id="${esc(h.id)}">Jury-rig ${esc(h.loc)}<small>Severity ${h.sev}, Engineer 8+, 1 round</small></button>` : ''}${D.canRepair(h) ? `<button data-c="repair" data-id="${esc(h.id)}">Repair ${esc(h.loc)}<small>Severity ${h.sev}, 1D hours, spare parts</small></button>` : ''}`).join('')}
    ${(+s.hull?.cur || 0) < (+s.hull?.max || 0) && !D.wrecked(s) ? '<button data-c="hull">Repair hull<small>Mechanic 6+, 1 hour and 1 ton a point</small></button>' : ''}
    </div>${!list.length && !((+s.hull?.cur || 0) < (+s.hull?.max || 0)) ? '<p class="muted">Nothing to repair.</p>' : ''}`);
  m.el.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return; m.close();
    const h = b.dataset.id === 'jdrive' ? D.companionDrive(s) : D.hits(s).find(x => x.id === b.dataset.id);
    if (b.dataset.c === 'jury') juryDialog(s, h, save, rerender);
    if (b.dataset.c === 'repair') repairDialog(s, h, save, rerender, addLedger);
    if (b.dataset.c === 'hull') hullDialog(s, save, rerender, addLedger);
  });
}
export const openRepair = chooser;
export const openJury = juryDialog;

// ---------- sheet actions ----------
export async function action(b, s, save, rerender, addLedger) {
  const a = b.dataset.dm; const h = b.dataset.id === 'jdrive' ? D.companionDrive(s) : D.hits(s).find(x => x.id === b.dataset.id);
  if (a === 'damage') return damageDialog(s, save, rerender);
  if (a === 'hull') return hullDialog(s, save, rerender, addLedger);
  if (a === 'spares') return sparesDialog(s, save, rerender, addLedger);
  if (a === 'jury' && h) return juryDialog(s, h, save, rerender);
  if (a === 'repair' && h) return repairDialog(s, h, save, rerender, addLedger);
  if (a === 'replace' && h) return replaceDialog(s, h, b.dataset.item, save, rerender, addLedger);
  if (a === 'clear' && h) { if (await confirmBox(`Remove the ${h.loc} critical hit record without repairing it?`, 'Remove')) { D.clearHit(s, h.id); save(s, 0); rerender(); } return; }
  if (a === 'yard') {
    const { cls } = D.portOf(s);
    if (!['A', 'B', 'C'].includes(cls) && !(await confirmBox(`Annual maintenance must be done at a shipyard (Core p.154), and ${cls ? `this is a Class ${cls} port` : 'the ship is not at a known port'}. Record it anyway?`, 'Record it'))) return;
    s.lastYard = now(); logRoll({ label: `${s.name}: annual shipyard maintenance done ${stampStr(s.lastYard)}`, total: 0 }); save(s, 0); rerender(); return;
  }
  if (a === 'setmaint') {
    if (!(+s.cost > 0)) { toast('Enter the purchase price (MCr) in Damage and repair first'); return; }
    s.finance = s.finance || {}; s.finance.maintenance = D.maintFromCost(s.cost); save(s, 0); rerender(); return;
  }
}
// Pay one month's Poor Maintenance step; returns the log lines (shown as a toast and in the roll log)
export function maintenanceStep(s, skip) {
  const res = D.maintenanceMonth(s, { skip });
  if (res.roll) LG.chronicle('maint', `Maintenance missed: ${res.log.join('. ')}.`, { shipId: s.id, data: { result: res.roll.total } });
  for (const l of res.log) logRoll({ label: `${s.name}: ${l}`, total: res.roll?.total ?? 0 });
  if (res.roll) modal(`${s.name}: poor maintenance`, listHTML(res.log));
  return res;
}
export { fmtHours };
