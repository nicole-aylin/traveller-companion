// Ship view additions for the Companion rules: the jump sequence (spec §1), jump sickness (§1.7, house rule HR-1),
// transponders and escrow (§4), automation (§5), landing and wind (§10.7-10.8).
import * as store from './store.js';
import * as C from './companion.js';
import * as H from './hazards.js';
import * as T from './travel.js';
import { parseUWP, charDM, skillDef } from './rules.js';
import { nd, sum, rollExpr } from './dice.js';
import { $, esc, sgn, cr, modal, toast, logRoll, quickCheck, resultHTML, skillLevel, confirmBox, taskRoll, diceHTML } from './ui.js';
import { opts, now, advance, addCondition, rollKinds, conditionDMs } from './campaign.js';
import { stampStr, addHours } from './travel.js';
import * as D from './damage.js';
import * as SD from './shipdesign.js';
import * as LG from './log.js';
import * as TF from './traffic.js';
import { tickStudyWeeks } from './crewx.js';

const hexDist = (a, b) => { const cube = h => { const [c, r] = C.hexCR(h); const q = c - 1, rr = (r - 1) - (q - (q & 1)) / 2; return [q, rr, -q - rr]; }; const [x1, y1, z1] = cube(a), [x2, y2, z2] = cube(b); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); };
const crewChars = s => [...new Set((s.crew || []).map(c => c.charId).filter(Boolean))].map(id => store.get('chars', id)).filter(Boolean);
const crewFor = (s, role) => { const c = (s.crew || []).find(x => x.role === role && x.charId); return c ? store.get('chars', c.charId) : null; };
const cur = (ch, k) => { if (!ch) return 7; let v = Math.max(0, (+ch.chars?.[k] || 0) - (+ch.dmg?.[k] || 0)); return v; };
// task DM for a crew member: skill + characteristic + active conditions that apply by default
function taskDM(ch, skill, spec, charKey, ship = true) {
  const sl = ch ? skillLevel(ch, skill, spec).level : -3;
  const cd = charDM(ch ? cur(ch, charKey) : 7);
  const cond = ch ? conditionDMs(ch, rollKinds({ charKey, skill, ship })).filter(x => x.tick).reduce((s, x) => s + x.c.dm, 0) : 0;
  return { dm: sl + cd + cond, parts: `${skill}${spec ? ' (' + spec + ')' : ''} ${sgn(sl)}, ${charKey} ${sgn(cd)}${cond ? `, conditions ${sgn(cond)}` : ''}` };
}
export const autoDM = s => (opts().automation ? C.automationDM(s.automation, s.daysInSpace) : 0);
export const autoExtra = s => { const d = autoDM(s); return d ? [[`Automation (${C.AUTOMATION[s.automation || 'standard'].name})`, d]] : []; };
const mainworldDiam = rec => { const md = rec && T.systemModel(rec); const mb = md && T.travelBodies(md.sys).find(b => b.isMain); return mb?.diamKm || (parseUWP(rec?.uwp)?.size || 1) * 1600; };

// ---------- jump sickness (§1.7, §1.4) ----------
function ensureTN(ch, log) {
  if (ch.jumpTN?.tn != null) return ch.jumpTN.tn;
  const d = nd(2); const r = C.jumpTN(sum(d), ch.chars?.END ?? 7, ch.chars?.PSI ?? null, charDM);
  ch.jumpTN = { ...r, at: now() };
  logRoll({ label: `${ch.name}: jump sickness number rolled first: TN ${r.tn}`, total: r.tn, dice: d });
  log.push(`${ch.name}: no jump sickness number yet, rolled TN ${r.tn}`);
  return r.tn;
}
// Roll the checks for one jump. moments: which normal checks to make; pair: null | 'bad' | 'verybad'.
// stamps: { entry, emergence } (emergence may be null when unknown: then INT entry effects wait for the Emergence button).
export function rollSickness(ship, { moments = ['entry', 'emergence'], pair = null, stamps, jumpId, passengers = 0 }) {
  const hr = opts().jumpSickness; const log = []; const changed = [];
  const toStamp = (spec) => {
    const base = spec.from === 'emergence' ? stamps.emergence : stamps.entry;
    if (!base) return { start: null, until: null, pendingEmergence: true };
    if (spec.until === 'emergence') return stamps.emergence ? { start: base, until: addHours(stamps.emergence, (spec.plusDays || 0) * 24) } : { start: base, until: null, waitEmergence: spec.plusDays || 0 };
    if (spec.days) return { start: base, until: addHours(base, spec.days * 24) };
    return { start: base, until: addHours(base, spec.hours || 0) };
  };
  for (const ch of crewChars(ship)) {
    const endDM = charDM(cur(ch, 'END')), intDM = charDM(cur(ch, 'INT'));
    const checks = [];
    if (hr) { const tn = ensureTN(ch, log); for (const mo of moments) for (const st of ['END', 'INT']) checks.push({ mo, st, target: tn, dm: st === 'END' ? endDM : intDM }); }
    if (pair) {
      const dmP = pair === 'verybad' ? -2 : 0;
      const tgt = hr ? { END: ch.jumpTN.tn, INT: ch.jumpTN.tn } : C.badPairTargets(endDM, intDM);
      for (const st of ['END', 'INT']) checks.push({ mo: 'pair', st, target: tgt[st], dm: (st === 'END' ? endDM : intDM) + dmP });
    }
    for (const k of checks) {
      const r = quickCheck(`${ch.name}: jump sickness ${k.mo === 'pair' ? 'Bad Jump pair' : k.mo} ${k.st} vs ${hr ? 'TN ' : ''}${k.target}+`, k.dm, k.target);
      log.push(`${ch.name} ${k.mo === 'pair' ? 'Bad Jump' : k.mo} ${k.st}: ${r.total} vs ${k.target}+ (Effect ${sgn(r.effect)})`);
      for (const spec of C.sickConditions(k.mo, k.st, r.effect)) {
        const t = toStamp(spec);
        addCondition(ch, { name: spec.name, dm: spec.dm, applies: spec.applies, source: 'jump sickness', jumpId, serious: !!spec.serious, start: t.start, until: t.until, waitEmergence: t.waitEmergence ?? null, pendingEmergence: !!t.pendingEmergence, spec: t.pendingEmergence ? spec : undefined });
      }
    }
    changed.push(ch);
  }
  for (const ch of changed) store.put('chars', ch, 0);
  // passengers: average people; with the house rule a fresh 2D TN each
  if (passengers > 0) {
    let hit = 0;
    for (let i = 0; i < passengers; i++) {
      let sick = false;
      const tn = hr ? sum(nd(2)) : null;
      if (hr) for (const mo of moments) for (let j = 0; j < 2; j++) if (sum(nd(2)) < tn) sick = true;
      if (pair) { const dmP = pair === 'verybad' ? -2 : 0; const tg = hr ? [tn, tn] : [6, 10]; for (const t of tg) if (sum(nd(2)) + dmP < t) sick = true; }
      if (sick) hit++;
    }
    log.push(`Passengers: ${hit} of ${passengers} affected`);
    logRoll({ label: `${ship.name}: jump sickness among ${passengers} passengers: ${hit} affected`, total: hit });
  }
  return log;
}
// Emergence for a jump without jump variance (the inJump record)
export function emergence(ship) {
  const j = ship.inJump; if (!j) return [];
  const t = now();
  const log = rollSickness(ship, { moments: ['emergence'], pair: j.pair || null, stamps: { entry: j.at, emergence: t }, jumpId: j.id, passengers: j.passengers || 0 });
  // conditions that ran "until emergence"
  for (const ch of crewChars(ship)) {
    let touched = false;
    for (const c of ch.conditions || []) {
      if (c.jumpId !== j.id) continue;
      if (c.waitEmergence != null) { c.until = addHours(t, c.waitEmergence * 24); c.waitEmergence = null; touched = true; }
      if (c.pendingEmergence && c.spec) { c.start = t; c.until = addHours(t, c.spec.days ? c.spec.days * 24 : c.spec.hours || 0); c.pendingEmergence = false; delete c.spec; touched = true; }
    }
    if (touched) store.put('chars', ch, 0);
  }
  ship.inJump = null;
  return log;
}

// ---------- the jump sequence (§1.1) ----------
export async function jumpDialog(ship, { from = null } = {}) {
  const o = opts();
  const noJump = D.refusal(ship, 'jump'); if (noJump) { toast(noJump); return; }
  if (ship.jdrive && ship.jdrive.state && ship.jdrive.state !== 'ok') { if (!(await confirmBox(`The jump drive state is "${ship.jdrive.state}"${ship.jdrive.note ? ': ' + ship.jdrive.note : ''}. Jump anyway?`, 'Jump anyway'))) return; }
  const due = TF.brokenByLeaving(ship);
  if (due.length && !(await confirmBox(`${TF.dueText(due)} Jumping now breaks ${due.length > 1 ? 'them' : 'it'}. Jump anyway?`, 'Jump anyway'))) return;
  const here = ship.location?.hex;
  const J = +ship.jump || 1;
  const dests = store.all('systems').filter(s => here && s.id !== here && hexDist(s.id, here) <= J).sort((a, b) => hexDist(a.id, here) - hexDist(b.id, here));
  const st = { phase: 'in', res: null };
  const m = modal(`${ship.name}: jump`, '<div id="jq"></div>', { wide: true });
  const A = crewFor(ship, 'Astrogator'), E = crewFor(ship, 'Engineer');
  const t0 = now();
  const plotFresh = d => C.plotFresh(ship.plot, d, t0);
  const draw = () => {
    if (st.phase === 'in') {
      const dest = $('#jq-dest', m.el)?.value || ship.plot?.dest || dests[0]?.id || '';
      m.el.querySelector('#jq').innerHTML = `
        ${!here ? '<p class="warn-box">Set the ship\'s location on the map first.</p>' : ''}
        <div class="grid2"><label>Destination<select id="jq-dest">${dests.map(s => `<option value="${esc(s.id)}" ${s.id === dest ? 'selected' : ''}>${esc(s.id)} ${esc(s.name)} · ${hexDist(s.id, here)} pc</option>`).join('') || '<option value="">No systems in range</option>'}</select></label>
          <label>Jumping from<select id="jq-from">${Object.entries(C.JUMP_FROM).map(([k, v]) => `<option value="${k}" ${k === (from || 'clear') ? 'selected' : ''}>${esc(v.label)} (${sgn(v.dm)})</option>`).join('')}</select></label>
          <label>Passengers aboard<input id="jq-pax" type="number" min="0" value="${SD.passengerCount(ship)}"></label></div>
        <label class="check"><input type="checkbox" id="jq-decay"> Course or speed changed since plotting (plot decayed)</label>
        <p class="small">${ship.plot ? `Stored plot to ${esc(ship.plot.dest)} made ${stampStr(ship.plot.at)}, Effect ${sgn(ship.plot.ea)}${plotFresh(ship.plot.dest) ? ' · fresh: it will be reused' : ' · decayed'}` : 'No stored plot: the Astrogation check is made now.'}</p>
        <p class="small muted">Astrogation ${A ? '(' + esc(A.name) + ')' : '(no astrogator: unskilled)'}, Easy 4+, DM −distance. Engineer (j-drive) ${E ? '(' + esc(E.name) + ')' : '(no engineer)'}, Easy 4+: −2 unrefined fuel, −1 per month of overdue maintenance, gravity-well DMs above${autoDM(ship) ? `, automation ${sgn(autoDM(ship))}` : ''}. Companion p.140-143.</p>
        <div class="row"><button id="jq-plot">Plot only</button><button class="primary" id="jq-go" ${dests.length ? '' : 'disabled'}>Roll the jump</button></div>`;
    } else {
      const r = st.res;
      m.el.querySelector('#jq').innerHTML = `<h3>${esc(C.JUMP_KIND_NAMES[r.kind])}${r.misjump ? ': ' + esc(r.misjump.text) : ''}</h3>
        <ul class="small">${r.lines.map(l => `<li>${l}</li>`).join('')}</ul>
        ${r.emergeKm != null ? `<p>Emergence <b>${Math.round(r.diam)} diameters</b> (${T.fmtKm(r.emergeKm)}) from the mainworld${ship.thrust ? `, ${T.fmtTime(T.transitSeconds(r.emergeKm, +ship.thrust))} at ${ship.thrust}G` : ''}. Jump duration <b>${r.hours} h</b>.</p>` : `<p>Jump duration <b>${r.hours} h</b>.</p>`}
        ${r.lost ? '<p class="warn-box">The ship is lost in jumpspace or destroyed. Apply records the jump; deciding what happens is up to the referee.</p>' : ''}
        <p class="small muted">Apply burns jump fuel, moves the ship, advances the clock by the duration, clears the plot, rolls crew effects and records the drive state. Cancel changes nothing.</p>
        <div class="row end"><button class="ghost" id="jq-cancel">Cancel</button><button class="primary" id="jq-apply">Apply</button></div><div id="jq-out"></div>`;
    }
  };
  draw();
  const doPlot = dest => {
    const dist = hexDist(dest, here);
    const p = taskDM(A, 'Astrogation', '', 'EDU');
    const bx = SD.bridgeExtra(ship, 'plot');
    const r = quickCheck(`${ship.name}: plot jump-${dist} to ${dest} (Astrogation, ${p.parts}, −${dist}${bx.map(([l, v]) => `, ${l} ${sgn(v)}`).join('')})`, p.dm - dist + autoDM(ship) + bx.reduce((a, [, v]) => a + v, 0), 4);
    const decayH = sum(nd(3));
    ship.plot = { dest, at: now(), decayAt: addHours(now(), decayH), ea: r.effect, aOk: r.success };
    store.put('ships', ship, 0);
    return r;
  };
  m.el.addEventListener('click', e => {
    const id = e.target.id;
    if (id === 'jq-plot') { const dest = $('#jq-dest', m.el).value; if (!dest) return; const r = doPlot(dest); toast(`Plot ${r.success ? 'made' : 'flawed'}: Effect ${sgn(r.effect)}`); draw(); }
    if (id === 'jq-go') {
      const dest = $('#jq-dest', m.el).value; const fromK = $('#jq-from', m.el).value; const pax = +$('#jq-pax', m.el).value || 0;
      const dist = hexDist(dest, here);
      let decayed = $('#jq-decay', m.el).checked;
      const lines = [];
      let ea, aOk;
      if (ship.plot && ship.plot.dest === dest && !decayed) {
        if (!plotFresh(dest)) decayed = true;
        ea = ship.plot.ea; aOk = ship.plot.aOk ?? ea >= 0; lines.push(`Stored plot reused: Effect ${sgn(ea)}${decayed ? ' (decayed: it has passed its decay time)' : ''}`);
      } else { const r = doPlot(dest); ea = r.effect; aOk = r.success; lines.push(`Astrogation ${r.total} vs 4+: Effect ${sgn(ea)}`); }
      const extra = D.rollExtra(ship, 'jump'); if (ship.unrefined) extra.push(['unrefined fuel', -2]); if (ship.maintMonths) extra.push(['maintenance overdue', -ship.maintMonths]);
      const gw = C.JUMP_FROM[fromK].dm; if (gw) extra.push([C.JUMP_FROM[fromK].label, gw]);
      const ed = taskDM(E, 'Engineer', 'J-drive', 'EDU');
      const eTot = ed.dm + extra.reduce((s, [, v]) => s + v, 0) + autoDM(ship);
      const er = quickCheck(`${ship.name}: jump (Engineer (j-drive), ${ed.parts}${extra.length ? ', ' + extra.map(([l, v]) => `${l} ${sgn(v)}`).join(', ') : ''})`, eTot, 4);
      const ee = er.effect, eOk = er.success;
      lines.push(`Engineer (j-drive) ${er.total} vs 4+: Effect ${sgn(ee)}`);
      const res = { dest, dist, ea, ee, lines, fromK, pax, kind: 'normal', hours: 160, diam: null, emergeKm: null, drive: null, intrusion: 0, misjump: null, destHex: dest, lost: false, id: Math.random().toString(36).slice(2, 9) };
      const mj = C.misjumpTest(ea, ee, aOk, eOk);
      const rec = store.get('systems', dest); const mwD = mainworldDiam(rec);
      if (!mj.misjump) {
        const d = C.rollDistVar(sum(nd(2)) + ea), t = C.rollTimeVar(sum(nd(2)) + ee);
        lines.push(`Distance variance: ${d.text} = ${d.diam} diameters${d.bad ? ' (Bad)' : ''}`);
        lines.push(`Time variance: ${t.row.dice || 'none'} = ${t.variance} h ${t.longer ? 'longer' : 'shorter'}${t.bad ? ' (Bad)' : ''}`);
        const k = C.jumpKind({ ea, ee, aOk, eOk, distBad: d.bad, timeBad: t.bad, decayed, precip: d.precip });
        res.kind = k.kind; res.hours = t.hours; res.diam = Math.max(100, d.diam); res.emergeKm = res.diam * mwD;
        if (k.reasons.length) lines.push(`${C.JUMP_KIND_NAMES[k.kind]}: ${k.reasons.join('; ')}`);
        res.bothBad = d.bad && t.bad; res.precip = d.precip;
      } else {
        res.kind = mj.serious ? 'serious' : 'misjump';
        const d2 = nd(2); const tot = sum(d2) + ea + ee; const row = C.misjumpRow(tot); res.misjump = row;
        lines.push(`Misjump: 2D ${sum(d2)} ${sgn(ea + ee)} = ${tot}: ${row.text}`);
        logRoll({ label: `${ship.name}: misjump table 2D ${sum(d2)} ${sgn(ea + ee)}: ${row.text}`, total: tot, dice: d2 });
        if (row.key === 'lost') res.lost = true;
        if (row.pc) {
          const pc = row.pc === '1Dx1D' ? rollExpr('1D').total * rollExpr('1D').total : rollExpr(row.pc).total;
          const ring = C.hexRing(here, pc); const cell = ring[Math.floor(Math.random() * ring.length)];
          res.destHex = C.cellId(cell); const known = store.get('systems', res.destHex);
          lines.push(`Misjumps ${pc} parsecs (random direction, interpretation 3) to ${C.inSector(cell) ? res.destHex + (known ? ' ' + esc(known.name) : ' (empty hex)') : `${res.destHex}: outside the mapped sector`}`);
        }
        if (row.key === 'late') { const dd = rollExpr('1D').total; const longer = rollExpr('1D').total % 2 === 1; res.hours = Math.max(1, 160 + (longer ? 1 : -1) * dd * 24); lines.push(`Duration ${longer ? '+' : '−'}${dd} days`); }
        if (row.key === 'out') { res.diam = 100 * sum(nd(2)); res.emergeKm = res.diam * mwD; }
        if (row.key === 'late' || row.key === 'out') res.emergeKm = res.emergeKm ?? 100 * mwD, res.diam = res.diam ?? 100;
        if (row.state) res.drive = { state: row.state, days: row.days ? rollExpr(row.days).total : 0, note: row.text };
      }
      // Very Bad Jump ship effects (and a Serious Misjump's)
      if (res.kind === 'verybad' || res.kind === 'serious') {
        const v = C.veryBadDM({ bothBad: res.bothBad, precip: res.precip, misjump: res.kind === 'serious', inside100: fromK === 'in100' || fromK === 'lagrange', inside10: fromK === 'in10' });
        const d3x = nd(2); const tot = sum(d3x) + v.dm; const row = C.veryBadRow(tot);
        lines.push(`Very Bad Jump ship effects: 2D ${sum(d3x)} ${sgn(v.dm)} (${v.why}; highest DM, interpretation 2) = ${tot}: ${row.text}`);
        logRoll({ label: `${ship.name}: Very Bad Jump effects: ${row.text} (interpretation 1-2)`, total: tot, dice: d3x });
        if (row.state !== 'ok') { const worse = ['ok', 'recalibrate', 'minor', 'major', 'destroyed']; if (!res.drive || worse.indexOf(row.state) > worse.indexOf(res.drive.state)) res.drive = { state: row.state, days: row.days ? rollExpr(row.days).total : 0, note: row.text }; }
        if (row.intrusion) {
          const days = Math.max(1, Math.ceil(res.hours / 24)); let pct = 0;
          for (let i = 0; i < days; i++) pct += Math.max(0, rollExpr(row.intrusion).total);
          res.intrusion = Math.ceil((+ship.hull?.max || 0) * pct / 100);
          lines.push(`Intrusions over ${days} days: ${pct}% of the hull = ${res.intrusion} Hull`);
        }
      }
      st.res = res; st.phase = 'out'; draw();
    }
    if (id === 'jq-cancel') m.close();
    if (id === 'jq-apply') {
      const r = st.res; const start = now();
      TF.breakContracts(ship, LG.chronicle);
      const fuel = T.jumpFuel(+ship.tons || 0, r.dist);
      ship.fuel.cur = Math.max(0, (+ship.fuel.cur || 0) - fuel);
      transponderLog(ship, here, 'out');
      const end = advance(r.hours, `${ship.name} in jump`);
      const grade = C.crewGrade(r.kind);
      const log = (o.jumpSickness || grade !== 'normal') ? rollSickness(ship, { moments: o.jumpSickness ? ['entry', 'emergence'] : [], pair: grade === 'normal' ? null : grade, stamps: { entry: start, emergence: end }, jumpId: r.id, passengers: r.pax }) : [];
      ship.location = { hex: r.destHex };
      ship.plot = null;
      ship.daysInSpace = (+ship.daysInSpace || 0) + r.hours / 24;
      if (r.drive) ship.jdrive = r.drive;
      if (r.intrusion) { ship.hull.cur = Math.max(0, (+ship.hull.cur || 0) - r.intrusion); (ship.ledger = ship.ledger || []).push({ at: Date.now(), desc: `Jumpspace intrusions: ${r.intrusion} Hull lost; major rebuild needed`, amount: 0 }); }
      const known = store.get('systems', r.destHex);
      if (known) arrive(ship, known);
      const fromName = store.get('systems', here)?.name || here, destName = known?.name || r.destHex;
      LG.chronicle('jump', `Jumped from ${fromName} (${here}) for ${store.get('systems', r.dest)?.name || r.dest} (${r.dest}), Jump-${r.dist}, ${fuel} t of fuel. ${r.lines.find(l => /^Astrogation/.test(l)) || ''}`.trim(), { shipId: ship.id, hex: here, stamp: start, data: { from: here, to: r.dest, j: r.dist, fuel, misjump: r.destHex !== r.dest } });
      LG.chronicle('arrive', r.destHex !== r.dest ? `Misjumped: emerged at ${destName} (${r.destHex}), not ${store.get('systems', r.dest)?.name || r.dest}, after ${r.hours} hours.` : `Emerged at ${destName} (${r.destHex}) after ${r.hours} hours.${r.intrusion ? ` Jumpspace intrusions: ${r.intrusion} Hull lost.` : ''}`, { shipId: ship.id, hex: r.destHex, stamp: end, data: { hex: r.destHex, hours: r.hours, misjump: r.destHex !== r.dest } });
      store.put('ships', ship, 0);
      const study = o.xp ? tickStudyWeeks(crewChars(ship), C.jumpStudyWeeks(r.hours), `${ship.name} in jump`) : [];
      log.push(...study);
      logRoll({ label: `${ship.name}: ${C.JUMP_KIND_NAMES[r.kind]} to ${r.destHex}, ${r.hours} h, ${fuel} t fuel`, total: r.hours });
      $('#jq-out', m.el).innerHTML = `<p>Applied. Now ${stampStr(end)} at ${esc(known?.name || r.destHex)}.</p>${log.length ? `<ul class="small">${log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}`;
      $('#jq-apply', m.el).disabled = true; $('#jq-cancel', m.el).textContent = 'Close';
    }
  });
}

// ---------- port arrival: short log, escrow, days in space (§4, §5) ----------
export function arrive(ship, sys) {
  const o = opts(); const port = parseUWP(sys?.uwp)?.port;
  ship.daysInSpace = 0;
  // port time (spec 11 §12.4): days in port, trouble delays and revenue since arrival
  ship.finance = ship.finance || {}; ship.finance.inPort = { hex: sys.id, since: now(), delayWeeks: 0, loadHours: 0, ledgerFrom: (ship.ledger || []).length };
  if (o.transponder) {
    transponderLog(ship, sys.id, 'in');
    const f = ship.finance || {};
    if (['A', 'B'].includes(port) && +f.escrow > 0) { (ship.ledger = ship.ledger || []).push({ at: Date.now(), desc: `Mortgage delivered at ${sys.name}: ${cr(f.escrow)}`, amount: 0 }); f.escrow = 0; }
  }
}
export function transponderLog(ship, hex, dir) {
  if (!opts().transponder || !hex) return;
  const sys = store.get('systems', hex); const port = parseUWP(sys?.uwp)?.port || 'X';
  const t = ship.transponder = ship.transponder || { mode: 'active', identities: [], active: 0, flags: {}, shortLog: [] };
  if (dir === 'in') { const d = sum(nd(2)); t.shortLog.push({ hex, port: `${sys?.name || hex} (${port})`, in: now(), out: null, code: C.portGivesCode(port, d) }); }
  else { const last = [...t.shortLog].reverse().find(x => x.hex === hex && !x.out); if (last) last.out = now(); }
  t.shortLog = t.shortLog.slice(-30);
}

// ---------- sections ----------
export function jumpStateHTML(s) {
  const o = opts(); const bits = [];
  if (s.jdrive && s.jdrive.state !== 'ok') bits.push(`<span class="tag red">J-drive: ${esc(s.jdrive.state)}${s.jdrive.days ? ` (${s.jdrive.days} days)` : ''}</span> <button class="ghost" data-sx="driveok">Mark drive OK</button>`);
  if (s.plot) bits.push(`<span class="small">Plot to ${esc(s.plot.dest)} (Effect ${sgn(s.plot.ea)}), made ${stampStr(s.plot.at)}</span>`);
  if (s.inJump) bits.push(`<span class="tag warn">In jump since ${stampStr(s.inJump.at)}${s.inJump.dest ? ' to ' + esc(s.inJump.dest) : ''}</span> <button class="primary" data-sx="emerge">Emergence</button>`);
  if (o.automation || s.daysInSpace) bits.push(`<label class="inline small">Days in space <input id="s-dis" class="short" data-k="daysInSpace" type="number" min="0" value="${esc(Math.round((+s.daysInSpace || 0) * 10) / 10)}"></label>`);
  if ((s.shipConditions || []).length) bits.push(s.shipConditions.map((c, i) => `<span class="tag warn">${esc(c.note)} DM${sgn(c.dm)}</span><button class="icon" data-sx="delsc" data-i="${i}" aria-label="Clear">✕</button>`).join(''));
  return bits.length ? `<div class="row wrap">${bits.join(' ')}</div>` : '';
}
export function automationHTML(s) {
  if (!opts().automation) return '';
  const a = C.AUTOMATION[s.automation || 'standard'];
  return `<div class="row wrap"><label class="inline">Automation <select id="s-auto" data-k="automation">${Object.entries(C.AUTOMATION).map(([k, v]) => `<option value="${k}" ${k === (s.automation || 'standard') ? 'selected' : ''}>${esc(v.name)} (cost ${v.cost}, crew ${v.crew >= 0 ? '+' : ''}${v.crew}%, DM ${sgn(v.dm)}${v.afterWeek ? ' after a week' : ''})</option>`).join('')}</select></label>
    <span class="small muted">Crew needed ${a.crew >= 0 ? '+' : ''}${a.crew}% (never fewer than one astrogator and the pilots needed). Task DM ${sgn(autoDM(s))} on ship rolls except initiative (interpretation 13). Cost column for reference only (Companion p.162).</span></div>`;
}
export function transponderHTML(s) {
  if (!opts().transponder) return '';
  const t = s.transponder || { mode: 'active', identities: [], active: 0, flags: {}, shortLog: [] };
  const f = s.finance || {};
  const alert = (+f.missed || 0) >= 2 || t.flags?.defaultFlag;
  return `<section class="card"><h3>Transponder and registry <span class="hint">Companion p.158-159</span></h3>
    <div class="row wrap"><label class="inline">Mode <select id="s-tmode" data-k="transponder.mode">${Object.keys(C.TRANSPONDER_MODES).map(k => `<option value="${k}" ${k === t.mode ? 'selected' : ''}>${k.toUpperCase()}</option>`).join('')}</select></label><span class="small muted">${esc(C.TRANSPONDER_MODES[t.mode] || '')}</span></div>
    <div class="row wrap">${['disconnect', 'cracked', 'defaultFlag'].map(k => `<label class="check"><input type="checkbox" data-k="transponder.flags.${k}" ${t.flags?.[k] ? 'checked' : ''}> ${{ disconnect: 'Physical disconnect fitted', cracked: 'Security cracked', defaultFlag: 'Default flag set' }[k]}</label>`).join('')}</div>
    <h4>Identities</h4>
    ${(t.identities || []).map((x, i) => `<div class="row wrap"><label class="check"><input type="radio" name="tid" data-sx-in="activeid" value="${i}" ${+t.active === i ? 'checked' : ''}> active</label><input data-k="transponder.identities.${i}.name" value="${esc(x.name)}" placeholder="Ship name"><input class="short" data-k="transponder.identities.${i}.registry" value="${esc(x.registry)}" placeholder="Registry"><input class="short" data-k="transponder.identities.${i}.cls" value="${esc(x.cls)}" placeholder="Class">${x.real ? '<span class="tag ok">real</span>' : x.plausible === false ? '<span class="tag red">thin</span>' : '<span class="tag">false</span>'}<button class="icon" data-sx="delid" data-i="${i}" aria-label="Remove identity">✕</button></div>`).join('') || '<p class="muted small">No identities recorded.</p>'}
    <div class="row wrap"><button class="ghost" data-sx="addreal">Add the real identity</button><button class="ghost" data-sx="addbought">Add a bought identity package…</button></div>
    <h4>Tampering</h4><div class="row wrap"><button data-sx="tk" data-t="disconnect">Fit a disconnect switch</button><button data-sx="tk" data-t="crack">Crack security</button><button data-sx="tk" data-t="change" ${t.flags?.cracked ? '' : 'disabled'}>Make a change</button><button data-sx="tk" data-t="identity" ${t.flags?.cracked ? '' : 'disabled'}>Add a false identity</button></div>
    <h4>Short log</h4><ol class="small shortlog">${(t.shortLog || []).slice().reverse().map(x => `<li class="${x.code ? '' : 'gap'}">${esc(x.port)} · in ${stampStr(x.in)}${x.out ? ' · out ' + stampStr(x.out) : ''} · ${x.code ? 'port code recorded' : '<b>no port code: a gap</b>'}${x.traced ? ' · <b>tampering traceable</b>' : ''}</li>`).join('') || '<li class="muted">No port visits logged yet.</li>'}</ol>
    <h4>Mortgage escrow</h4><p class="small">In escrow ${cr(f.escrow || 0)} · missed months ${+f.missed || 0}${+f.escrow > 0 ? ' · payments are waiting for delivery at a Class A or B port, so the ship is not flagged' : ''}${alert && !(+f.escrow > 0) ? ' · <b class="neg">skip alert: the ship is flagged as a skip (interpretation 12)</b>' : ''}</p>
    <div class="row wrap">${+f.missed ? `<button data-sx="arrears">Pay arrears (${cr((+f.missed) * (+f.mortgage || 0))})</button>` : ''}${alert ? '<button class="ghost" data-sx="cancelalert">Cancel the alert at a Class A or B port</button>' : ''}</div></section>`;
}
export function landingButtons(s) {
  const o = opts(); const at = s.location?.hex && store.get('systems', s.location.hex);
  if (!o.hazards || !at) return '';
  return `<button data-sx="findsite">Find landing site<small>Electronics (sensors), Difficult</small></button><button data-sx="wild">Wilderness landing<small>Pilot, Difficult</small></button>`;
}
export function windSelect(level) {
  if (!opts().hazards) return '';
  return `<label class="inline">Wind <select id="s-wind">${Object.entries(H.WIND).map(([k, [l, dm]]) => `<option value="${k}" ${k === level ? 'selected' : ''}>${l}${dm ? ' (' + dm + ')' : ''}</option>`).join('')}</select></label>`;
}
export function windExtra(s, level) {
  if (!opts().hazards || !level || level === 'none') return [];
  const u = parseUWP(store.get('systems', s.location?.hex || '')?.uwp);
  const pc = u ? H.pressureClass(u.atm) : null;
  const dm = H.windDM(level, pc);
  return dm ? [[`${H.WIND[level][0]}${pc ? ' in ' + pc.toLowerCase() + ' air' : ''} (interpretation 20)`, dm]] : [];
}

// ---------- actions ----------
export async function action(b, s, save, rerender, wind) {
  const a = b.dataset.sx; const i = +b.dataset.i;
  const done = () => { save(s, 0); rerender(); };
  if (a === 'driveok') { s.jdrive = { state: 'ok', days: 0, note: '' }; return done(); }
  if (a === 'emerge') {
    const dest = s.inJump?.dest; const since = s.inJump?.at; const log = emergence(s);
    const hrs = since ? Math.round(T.hoursBetween(since, now())) : null; let moved = false;
    if (opts().xp) tickStudyWeeks(crewChars(s), C.jumpStudyWeeks(hrs ?? 168), `${s.name} in jump`);
    if (dest && await confirmBox(`Set ${s.name}'s location to ${store.get('systems', dest)?.name || dest}?`, 'Set location')) { s.location = { hex: dest }; const sys = store.get('systems', dest); if (sys) arrive(s, sys); moved = true; }
    LG.chronicle('arrive', `Emerged from jump${moved ? ` at ${store.get('systems', dest)?.name || dest} (${dest})` : ''}${hrs != null ? ` after ${hrs} hours` : ''}.`, { shipId: s.id, hex: moved ? dest : s.location?.hex || null, data: { hex: moved ? dest : null, hours: hrs } });
    toast(log.length ? `${log.length} emergence checks rolled` : 'Emerged'); return done();
  }
  if (a === 'delsc') { s.shipConditions.splice(i, 1); return done(); }
  if (a === 'addreal') { const t = s.transponder = s.transponder || { mode: 'active', identities: [], active: 0, flags: {}, shortLog: [] }; t.identities.push({ name: s.name, registry: '', cls: s.cls, real: true, plausible: true }); return done(); }
  if (a === 'addbought') { const t = s.transponder = s.transponder || { mode: 'active', identities: [], active: 0, flags: {}, shortLog: [] }; const m = modal('Black-market identity package', '<p>Packages cost upwards of MCr1 (Companion p.159).</p><label>Price (Cr)<input id="bp" type="number" value="1000000"></label><button class="primary" id="bp-go">Buy</button>'); $('#bp-go', m.el).onclick = () => { const p = +$('#bp', m.el).value || 0; t.identities.push({ name: 'New identity', registry: '', cls: s.cls, real: false, plausible: true }); (s.ledger = s.ledger || []).push({ at: Date.now(), desc: 'False identity package', amount: -p }); s.finance.funds = (+s.finance.funds || 0) - p; m.close(); done(); }; return; }
  if (a === 'delid') { s.transponder.identities.splice(i, 1); return done(); }
  if (a === 'tk') return tamperDialog(s, b.dataset.t, done);
  if (a === 'arrears') { const f = s.finance; const amt = (+f.missed) * (+f.mortgage || 0); if (amt > (+f.funds || 0)) { toast('Not enough funds'); return; } f.funds -= amt; f.escrow = (+f.escrow || 0) + amt; f.missed = 0; s.ledger.push({ at: Date.now(), desc: `Mortgage arrears into escrow: ${cr(amt)}`, amount: 0 }); return done(); }
  if (a === 'cancelalert') { const port = parseUWP(store.get('systems', s.location?.hex || '')?.uwp)?.port; if (!['A', 'B'].includes(port)) { toast('Only at a Class A or B port'); return; } s.finance.missed = 0; if (s.transponder?.flags) s.transponder.flags.defaultFlag = false; s.ledger.push({ at: Date.now(), desc: 'Skip alert cancelled at the port', amount: 0 }); return done(); }
  if (a === 'findsite') return findSiteDialog(s, done);
  if (a === 'wild') return wildernessDialog(s, done, wind);
}
export function inputAction(el, s, save) {
  if (el.dataset.sxIn === 'activeid') { s.transponder.active = +el.value; save(s, 0); return true; }
  return false;
}
// Pay month with escrow (§4.3)
export function payMonth(s, monthly, addLedger, { skipMaint = false } = {}) {
  const f = s.finance = s.finance || {};
  const mort = +f.mortgage || 0; const others = monthly - mort;
  const markup = skipMaint ? 0 : piracyMarkup(s);
  const maint = (+f.maintenance || 0) * markup / 100;
  addLedger(s, `Monthly costs (not the mortgage)${skipMaint ? ', maintenance skipped' : ''}${maint ? `, maintenance +${markup}% piracy` : ''}`, -(others + maint), { logged: true });
  LG.chronicle('maint', `Paid the month's costs, ${cr(others + maint)}${skipMaint ? ', maintenance skipped' : ', maintenance included'}${mort ? `; mortgage ${cr(mort)} ${(+f.funds || 0) >= mort ? 'into escrow' : 'missed'}` : ''}.`, { shipId: s.id, data: { amount: Math.round(others + maint), skipped: skipMaint } });
  if (mort) {
    if ((+f.funds || 0) >= mort) { f.funds -= mort; f.escrow = (+f.escrow || 0) + mort; s.ledger.push({ at: Date.now(), desc: `Mortgage ${cr(mort)} into escrow`, amount: 0 }); }
    else { f.missed = (+f.missed || 0) + 1; s.ledger.push({ at: Date.now(), desc: `Mortgage missed (funds short); ${f.missed} months behind`, amount: 0 }); }
  }
  const sys = store.get('systems', s.location?.hex || ''); if (sys) arrive(s, sys);
}
export function piracyMarkup(s) {
  const o = opts(); if (!o.portDetail || !o.portTrade) return 0;
  const p = store.get('systems', s.location?.hex || '')?.port; return p?.event === 'piracy' ? +p.piracyMarkup || 0 : 0;
}
export function corpMarkup(s) {
  const o = opts(); if (!o.portDetail || !o.portTrade) return 0;
  const p = store.get('systems', s.location?.hex || '')?.port; return p?.feature === 'corporate' ? +p.corpMarkup || 0 : 0;
}

function pickChar(s, role) { return crewFor(s, role); }
function tamperDialog(s, kind, done) {
  const chars = store.all('chars');
  const D = {
    disconnect: { title: 'Fit a physical disconnect switch', checks: [['Electronics', 'Comms', 'EDU', 10]], time: '2D', unit: 'days', fail: 'Still partly active: garbled replies draw attention' },
    crack: { title: 'Crack transponder security', checks: [['Electronics', 'Computers', 'EDU', 14]], time: '2D3', unit: 'days', fail: 'No access' },
    change: { title: 'Make a change (clear the default flag or edit the short log)', checks: [['Electronics', 'Computers', 'EDU', 10]], time: '', unit: '', fail: 'A close interrogation will show the tampering (traced)' },
    identity: { title: 'Add a false identity', checks: [['Electronics', 'Computers', 'EDU', 12], ['Admin', '', 'EDU', 8]], time: 'D3', unit: 'days', fail: '' },
  }[kind];
  const m = modal(`${s.name}: ${D.title}`, `<label>Who<select id="tk-w">${chars.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
    ${kind === 'change' ? `<label>Change<select id="tk-c"><option value="flag">Clear the default flag</option>${(s.transponder?.shortLog || []).map((x, i) => `<option value="${i}">Add a port code to ${esc(x.port)} ${stampStr(x.in)}</option>`).join('')}</select></label>` : ''}
    ${D.time ? '<label class="check"><input type="checkbox" id="tk-clock" checked> Advance the clock</label>' : ''}
    <p class="small muted">${D.checks.map(([sk, sp, , d]) => `${sk}${sp ? ' (' + sp + ')' : ''} ${d}+`).join(' and ')}${D.time ? `, ${D.time} ${D.unit}` : ''}. Companion p.159.</p><button class="primary" id="tk-go">Roll</button><div id="tk-out"></div>`);
  $('#tk-go', m.el).onclick = () => {
    const ch = store.get('chars', $('#tk-w', m.el).value);
    const rs = D.checks.map(([sk, sp, ck, d]) => { const t = taskDM(ch, sk, sp, ck); return quickCheck(`${ch?.name || 'Crew'}: ${D.title} (${sk}${sp ? ' (' + sp + ')' : ''} ${d}+)`, t.dm, d); });
    const t = s.transponder = s.transponder || { mode: 'active', identities: [], active: 0, flags: {}, shortLog: [] }; t.flags = t.flags || {};
    let note = '';
    if (kind === 'disconnect') { if (rs[0].success) { t.flags.disconnect = true; note = 'Disconnect fitted.'; } else note = D.fail; }
    if (kind === 'crack') { if (rs[0].success) { t.flags.cracked = true; note = 'Security cracked.'; } else note = D.fail; }
    if (kind === 'change') { const c = $('#tk-c', m.el).value; if (c === 'flag') t.flags.defaultFlag = false; else { const e = t.shortLog[+c]; e.code = true; if (!rs[0].success) e.traced = true; } if (!rs[0].success) { t.flags.traced = true; note = D.fail; } else note = 'Changed cleanly.'; }
    if (kind === 'identity') { if (!rs[0].success) note = 'Electronics failed: start again.'; else { t.identities.push({ name: 'False identity', registry: '', cls: s.cls, real: false, plausible: rs[1].success }); note = rs[1].success ? 'A plausible identity added.' : 'Admin failed: the identity is thin.'; } }
    let h = 0; if (D.time) { h = rollExpr(D.time).total * 24; logRoll({ label: `${D.title}: took ${h / 24} days`, total: h / 24 }); if ($('#tk-clock', m.el)?.checked) advance(h, D.title); }
    $('#tk-out', m.el).innerHTML = rs.map(r => resultHTML(r)).join('') + `<p>${esc(note)}${h ? ` Took ${h / 24} days.` : ''}</p>`;
    done();
  };
}
function findSiteDialog(s, done) {
  const sys = store.get('systems', s.location?.hex || ''); const u = parseUWP(sys?.uwp); const size = Math.max(1, u?.size || 1);
  const S = crewFor(s, 'Sensor Operator') || crewFor(s, 'Pilot');
  const m = modal(`${s.name}: find a landing site on ${sys?.name || 'this world'}`, `<div class="row wrap"><label class="inline">Attempt # <input id="ls-n" class="short" type="number" min="1" value="1"></label><label class="check"><input type="checkbox" id="ls-p"> Passive sensors only (Recon or Pilot, Very Difficult 12+)</label><label class="check"><input type="checkbox" id="ls-clock" checked> Advance the clock (2D × 10 minutes)</label></div>
    <p class="small muted">Electronics (sensors), Difficult 10+, DM−2 per attempt after the first. Size ${size} (minimum 1, interpretation 21). Companion p.85.</p><button class="primary" id="ls-go">Search</button><div id="ls-out"></div>`);
  $('#ls-go', m.el).onclick = () => {
    const passive = $('#ls-p', m.el).checked; const n = Math.max(1, +$('#ls-n', m.el).value || 1);
    const t = passive ? (() => { const a = taskDM(S, 'Recon', '', 'INT'), b = taskDM(S, 'Pilot', 'Spacecraft', 'DEX'); return a.dm >= b.dm ? a : b; })() : taskDM(S, 'Electronics', 'Sensors', 'INT');
    const r = quickCheck(`${s.name}: find landing site (attempt ${n})`, t.dm - 2 * (n - 1) + autoDM(s), passive ? 12 : 10);
    const d = nd(2); const tot = sum(d) + r.effect; const row = H.bandRow(H.STARSHIP_LANDING, tot);
    const mins = sum(nd(2)) * 10; if ($('#ls-clock', m.el).checked) advance(mins / 60, 'landing site search');
    logRoll({ label: `${s.name}: landing site 2D ${sum(d)} ${sgn(r.effect)} = ${tot}: ${row.text(size)}`, total: tot, dice: d });
    $('#ls-n', m.el).value = n + 1;
    $('#ls-out', m.el).innerHTML = resultHTML(r) + `<p><b>${tot}</b>: ${esc(row.text(size))}. Took ${mins} minutes.${passive ? ' Passive only: the landing counts as a wilderness landing.' : ' Active sensors give the ship away.'}</p>`;
  };
}
function wildernessDialog(s, done, wind) {
  const P = crewFor(s, 'Pilot'); const chars = crewChars(s);
  const m = modal(`${s.name}: wilderness landing`, `<div class="row wrap"><label class="check"><input type="checkbox" id="wl-h"> Especially hazardous ground (Formidable 14+)</label><label class="inline">Strapped in <input id="wl-s" class="short" type="number" min="0" value="${chars.length}"> of ${chars.length} crew</label></div>
    <p class="small muted">Pilot (DEX), Difficult 10+, wind DMs apply. Then 2D + Effect (Companion p.86).</p><button class="primary" id="wl-go">Land</button><div id="wl-out"></div>`);
  $('#wl-go', m.el).onclick = () => {
    const w = [...windExtra(s, wind), ...SD.bridgeExtra(s, 'pilot')]; const t = taskDM(P, 'Pilot', 'Spacecraft', 'DEX');
    const r = quickCheck(`${s.name}: wilderness landing${w.length ? ' (' + w.map(([l, v]) => l + ' ' + v).join(', ') + ')' : ''}`, t.dm + w.reduce((a, [, v]) => a + v, 0) + autoDM(s), $('#wl-h', m.el).checked ? 14 : 10);
    const d = nd(2); const tot = sum(d) + r.effect; const row = H.bandRow(H.WILDERNESS_LANDING, tot);
    const out = [`<b>${tot}</b>: ${esc(row.text)}`];
    if (row.ship) { const dice = row.ship * Math.ceil((+s.tons || 100) / 100); const dmg = rollExpr(`${dice}D`).total; s.hull.cur = Math.max(0, (+s.hull.cur || 0) - dmg); out.push(`Ship takes ${dice}D = ${dmg} Hull.`); }
    if (row.dm) { (s.shipConditions = s.shipConditions || []).push({ dm: row.dm, note: 'Tilted: take-off', applies: 'takeoff' }); out.push(`Take-off DM${row.dm} stored for the next Manoeuvre roll.`); }
    if (row.strapped) { const ns = Math.max(0, +$('#wl-s', m.el).value || 0); chars.forEach((c, i) => { const e = i < ns ? row.strapped : row.loose; const dm = rollExpr(e).total; out.push(`${esc(c.name)} (${i < ns ? 'strapped' : 'loose'}): ${e} = ${dm} damage`); logRoll({ label: `${c.name}: landing damage ${e}`, total: dm }); }); }
    logRoll({ label: `${s.name}: wilderness landing: ${row.text}`, total: tot, dice: d });
    $('#wl-out', m.el).innerHTML = resultHTML(r) + `<p>${out.join('<br>')}</p>`;
    done();
  };
}
