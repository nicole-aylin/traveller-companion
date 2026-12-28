// Hazards card for world panels and the hazard tools dialog (Companion p.55-86; spec §10).
import * as store from './store.js';
import * as H from './hazards.js';
import { ATM_GEAR, ehex, charDM } from './rules.js';
import { rollExpr, nd, sum, d3, d6 } from './dice.js';
import { $, esc, sgn, modal, toast, logRoll, quickCheck, resultHTML, skillLevel } from './ui.js';
import { addCondition, advance } from './campaign.js';

const C = K => `${Math.round(K - 273)} °C`;
// body: { name, size, atm, hyd, phys? } (phys from WBH when present)
export function hazardsCard(body, { title = 'Hazards' } = {}) {
  const p = body.phys || {};
  const g = p.gravity ?? null;
  const gEst = g ?? H.sizeG(body.size);
  const gt = H.gravityType({ g, size: body.size });
  const gdm = H.gravityDM(gEst, 1);
  const fall = H.fallDamage(gEst);
  const pc = H.pressureClass(body.atm, p.pressure);
  const lines = [];
  lines.push(`<li><b>Gravity: ${esc(gt)}</b> ${g != null ? `${(+g).toFixed(2)} G` : `about ${gEst.toFixed(2)} G from Size ${ehex(body.size)} <span class="muted">(estimated)</span>`} · physical tasks for someone used to 1 G: DM ${sgn(gdm.dm)} <span class="muted small">${esc(gdm.note)}</span>
    <br><span class="small">Falling: ${esc(fall.per)} (replaces Core). ${gEst < 0.7 ? 'Low gravity: an attack without the Zero-G trait, or any melee attack, needs Athletics (dexterity) 8+ or it misses and the attacker spins.' : gEst > 1.4 ? `High gravity: projectile ranges halved per G above 1; lasers unaffected. Any check with Effect −6 or worse does ${gEst > 2.5 ? '2D' : '1D'} damage, ignoring armour. Intense activity costs 2 END a round.` : ''}</span></li>`);
  if (pc) lines.push(`<li><b>Atmosphere: ${esc(pc)}</b> ${esc(H.PRESSURE_TEXT[pc])}${ATM_GEAR[body.atm] ? ` · needs ${esc(ATM_GEAR[body.atm])}` : ''}${pc === 'Very thin' || pc === 'Thin' ? ' · altitude sickness until acclimatised' : ''}${pc === 'Extremely dense' || pc === 'Superdense' ? ' · unsurvivable without pressure equipment; decompression takes hours' : ''}</li>`);
  const temps = [['mean', p.temp], ['high', p.high], ['low', p.low]].filter(([, k]) => k != null);
  if (temps.length) lines.push(`<li><b>Temperature</b> ${temps.map(([n, k]) => { const b0 = H.tempBand(k), b1 = H.tempBand(k, 1); return `${n} ${C(k)}: ${esc(b0.text)}${b0.kind !== 'none' ? ` <span class="muted">(basic protection: ${esc(b1.text)})</span>` : ''}`; }).join('<br>')}</li>`);
  else lines.push('<li><b>Temperature</b> <span class="muted">no figures without WBH detail (estimated from the UWP only)</span></li>');
  if ((body.hyd || 0) >= 1 && body.atm >= 2) lines.push('<li><b>Under water</b> <span class="small">+1 atm per 10 m. A typical starship is safe to 10 atm (about 100 m) and risks failure at 30; a modified ship to about 300 m. Firearms and lasers 1/10 range (1/5 for underwater weapons), close combat DM−4, plasma weapons do half damage to the user.</span></li>');
  if (p.taint || [2, 4, 7, 9].includes(body.atm)) lines.push(`<li><b>Taint</b> <span class="small">${esc(p.taint ? (typeof p.taint === 'string' ? p.taint : JSON.stringify(p.taint)) : 'tainted air')}: use the Exposure tool for an agent (WBH taints map to the resist difficulty, interpretation 17)</span></li>`);
  return `<details class="hazards"><summary>${esc(title)}</summary><ul class="small">${lines.join('')}</ul></details>`;
}
// World-map hex tooltip extras
export function hexHazardLine(cell, biomeKey) {
  const t = H.BIOME_TERRAIN[biomeKey];
  const b = [['mean', cell.T], ['summer', cell.Thi], ['winter', cell.Tlo]].map(([n, k]) => `${n} ${H.tempBand(k)?.text || '–'}`).join('; ');
  return `${t ? `<br>Terrain: <b>${esc(t.t)}</b> · on foot ${esc(t.foot)}, off-road ${esc(t.veh)}${t.hazard ? ' · ' + esc(t.hazard) : ''}${(cell.river || cell.coast) && !['sea', 'deep', 'exotic'].includes(biomeKey) ? ' · wetland possible: 75% on tracks or by boat, 25% wild' : ''}` : ''}<br><span class="small">${esc(b)}</span>`;
}

// ---------- tools ----------
const TOOLS = {
  fall: 'Falling', objects: 'Falling objects', collision: 'Collision', pong: 'Grav pong', breath: 'Holding breath',
  vacuum: 'Vacuum exposure', decomp: 'Decompression', temp: 'Heat and cold exposure', burn: 'Burns and cryogenics', agent: 'Disease, toxin or agent',
  mishap: 'Vehicle mishap', air: 'Cluttered airspace',
};
export function hazardToolsDialog(ch) {
  const chars = store.all('chars');
  let tool = 'fall';
  const m = modal('Hazard tools', '<div id="hz-body"></div>', { wide: true });
  const who = () => store.get('chars', $('#hz-who', m.el)?.value) || null;
  const draw = () => {
    m.el.querySelector('#hz-body').innerHTML = `<div class="row wrap"><label class="inline">Tool <select id="hz-tool">${Object.entries(TOOLS).map(([k, v]) => `<option value="${k}" ${k === tool ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="inline">Traveller <select id="hz-who"><option value="">No one</option>${chars.map(c => `<option value="${esc(c.id)}" ${c.id === ch?.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
      <div id="hz-form">${form(tool)}</div><div class="row"><button class="primary" id="hz-go">Roll</button></div><div id="hz-out" aria-live="polite"></div>`;
  };
  draw();
  m.el.addEventListener('change', e => { if (e.target.id === 'hz-tool') { tool = e.target.value; const w = $('#hz-who', m.el).value; draw(); $('#hz-who', m.el).value = w; } });
  m.el.addEventListener('click', e => {
    if (e.target.id !== 'hz-go') return;
    const v = id => $('#' + id, m.el)?.value; const n = id => +v(id) || 0; const chk = id => !!$('#' + id, m.el)?.checked;
    const c = who(); const out = $('#hz-out', m.el);
    out.innerHTML = run(tool, { v, n, chk, c }) || '';
    if (c) store.put('chars', c, 0);
  });
}
const sel = (id, opts, def) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${k}" ${k === def ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
function form(t) {
  if (t === 'fall') return `<div class="grid4"><label>Gravity (G)<input id="f-g" type="number" step="0.1" value="1"></label><label>Distance (m)<input id="f-m" type="number" value="6"></label><label>Surface${sel('f-s', [['normal', 'Normal'], ['yielding', 'Yielding (−20%)'], ['very', 'Very yielding (−40%)'], ['rough', 'Rough (+1D)'], ['sharp', 'Sharp (+2D)'], ['spikes', 'Spikes (+4D)']], 'normal')}</label><label>Armour<input id="f-a" type="number" value="0"></label></div><p class="small muted">Companion p.58. Armour counts only against the hazardous-surface dice.</p>`;
  if (t === 'objects') return `<div class="grid4"><label>Object${sel('o-w', [['light', 'Light (1D/m)'], ['medium', 'Medium (2D/m)'], ['heavy', 'Heavy (3D/m)'], ['veryHeavy', 'Very heavy (4D/m)']], 'medium')}</label><label>Metres fallen<input id="o-m" type="number" value="2"></label><label>Gravity (G)<input id="o-g" type="number" step="0.1" value="1"></label><label>Scale${sel('o-s', [['1', 'Personal'], ['10', 'Vehicle-sized ×10'], ['100', 'Starship-sized ×100']], '1')}</label></div><label class="check"><input type="checkbox" id="o-roll"> Rolled with the hit (Athletics (dexterity) succeeded: −1 per die)</label><p class="small muted">Companion p.59-60. Dodge: Athletics (dexterity) 8+, DM−4 vehicle-sized, DM−12 starship-sized.</p>`;
  if (t === 'collision') return `<div class="grid4"><label>Speed Band<input id="cl-b" type="number" value="3"></label><label>Protection${sel('cl-p', [['0', 'On foot'], ['1', 'Normal vehicle (−1D)'], ['2', 'Crash protection (−2D)']], '1')}</label></div><label class="check"><input type="checkbox" id="cl-h"> Harness (−1D)</label> <label class="check"><input type="checkbox" id="cl-c"> Survival cocoon (−2D)</label>`;
  if (t === 'pong') return '<p class="small">Artificial gravity cut, then restored: Athletics (dexterity) 8+ to land well. A failure takes 1D, or D3 if a Difficult 10+ Athletics (dexterity) or Vacc Suit check succeeds.</p>';
  if (t === 'breath') return `<div class="grid4"><label>Activity${sel('b-a', [['still', 'Keeping still (×2)'], ['moderate', 'Moderate'], ['heavy', 'Heavy (D3 a round)']], 'moderate')}</label><label>Rounds<input id="b-r" type="number" value="10"></label></div><label class="check"><input type="checkbox" id="b-bad"> Unbreathable gas or water (1D a round after breathing in)</label><p class="small muted">Companion p.62. Breath lasts END rounds; after that an Athletics (endurance) check each round, starting Simple and one level harder every other round, to Formidable.</p>`;
  if (t === 'vacuum') return `<div class="grid4"><label>Exposure${sel('v-k', [['hard', 'Hard vacuum'], ['partial', 'Partial vacuum'], ['minimal', 'Minimal pressure']], 'hard')}</label><label>Protection${sel('v-p', [['none', 'None'], ['major', 'Major suit breach'], ['minor', 'Minor suit breach']], 'none')}</label><label>Rounds<input id="v-r" type="number" value="3"></label></div><p class="small muted">Companion p.64-65. Hard vacuum is cumulative, 1D the first round, 2D the second… (ruling R-1). Minimal pressure: −1 END a minute after END minutes (×2 / ×3 for breaches).</p>`;
  if (t === 'decomp') return `<div class="grid4"><label>Kind${sel('d-k', [['explosive', 'Explosive'], ['rapid', 'Rapid']], 'explosive')}</label></div><label class="check"><input type="checkbox" id="d-hide" checked> Hide the timeline from players (show only "rolled")</label><p class="small muted">Companion p.63.</p>`;
  if (t === 'temp') return `<div class="grid4"><label>Temperature (°C)<input id="t-c" type="number" value="-15"></label><label>Protection${sel('t-p', [['0', 'None'], ['1', 'Basic clothing (one band milder)'], ['2', 'Excellent gear (two bands)'], ['9', 'Sealed climate suit (immune)']], '0')}</label><label>Intervals<input id="t-n" type="number" value="4"></label></div><label class="check"><input type="checkbox" id="t-clock"> Advance the clock</label><p class="small muted">Companion p.77-78. Each failed END check: −1 END as a condition.</p>`;
  if (t === 'burn') return `<div class="grid4"><label>Source${sel('bu-s', H.TEMP_DAMAGE.map((x, i) => [String(i), `${x[0]}: ${x[1]} ${x[2]}`]), '1')}</label><label>Rounds<input id="bu-r" type="number" value="1"></label><label>Armour<input id="bu-a" type="number" value="0"></label></div><label class="check"><input type="checkbox" id="bu-i"> Immersed (dice ×3)</label> <label class="check"><input type="checkbox" id="bu-half" checked> Ordinary body armour (counts half)</label>`;
  if (t === 'agent') return `<div class="grid4"><label>Agent<input id="ag-n" value="Toxin"></label><label>Resist (END)${sel('ag-d', [[6, 'Routine 6+'], [8, 'Average 8+'], [10, 'Difficult 10+'], [12, 'Very Difficult 12+'], [14, 'Formidable 14+']].map(([a, b]) => [String(a), b]), '8')}</label><label>Damage<input id="ag-dmg" value="1D"></label><label>Interval (hours)<input id="ag-i" type="number" value="1"></label></div><div class="grid4"><label>Characteristic loss<select id="ag-st"><option value="">None</option><option>STR</option><option>DEX</option><option>END</option><option>INT</option></select></label><label>Points<input id="ag-sp" value="1"></label></div><label class="check"><input type="checkbox" id="ag-pers"> Persistent</label> <label class="check"><input type="checkbox" id="ag-prot"> Protected (sealed suit): not exposed</label><p class="small muted">Companion p.67-74. Type in the book's sample agents by hand. Positive Effect: unaffected; 0: carrier or delayed onset; negative: affected.</p>`;
  if (t === 'mishap') return `<div class="grid4"><label>Speed Band<input id="mi-b" type="number" value="3"></label><label>Driver skill<input id="mi-s" type="number" value="1"></label></div><p class="small muted">Companion p.80: 2D + Speed Band − driver skill.</p>`;
  if (t === 'air') return `<div class="grid4"><label>Airspace${sel('ai-k', [['light', 'Lightly cluttered (Routine 6+)'], ['clut', 'Cluttered (Average 8+)']], 'light')}</label><label>Speed Band<input id="ai-b" type="number" value="4"></label><label>Flyer skill<input id="ai-s" type="number" value="1"></label></div>`;
  return '';
}
const roll = (expr, label) => { const r = rollExpr(expr); logRoll({ label, total: r?.total ?? 0, dice: r?.dice }); return r; };
function run(t, { v, n, chk, c }) {
  const name = c?.name ? c.name + ': ' : '';
  const endDM = charDM(c ? Math.max(0, (+c.chars?.END || 7) - (+c.dmg?.END || 0)) : 7);
  if (t === 'fall') {
    const fd = H.fallDamage(n('f-g')); if (!fd.expr) return '<p>No damage in microgravity.</p>';
    const [mult, extra] = H.FALL_SURFACES[v('f-s')]; const m = n('f-m') * mult;
    const units = fd.perMetre ? Math.round(m) : Math.floor(m / 2); if (units <= 0) return '<p>Too short a fall to hurt.</p>';
    let tot = 0; for (let i = 0; i < units; i++) tot += Math.max(0, rollExpr(fd.expr).total);
    let ex = 0; if (extra) ex = Math.max(0, rollExpr(extra + 'D').total - n('f-a'));
    logRoll({ label: `${name}fall ${n('f-m')} m at ${n('f-g')} G: ${units} × ${fd.expr}${extra ? ` + ${extra}D surface` : ''}`, total: tot + ex });
    return `<p>Damage <b>${tot + ex}</b> (${units} × ${esc(fd.expr)}${extra ? `, plus ${ex} from the surface after armour` : ''}).</p>`;
  }
  if (t === 'objects') {
    const per = H.FALL_OBJECTS[v('o-w')]; const g = n('o-g'); const mod = g < 0.7 ? -1 : g <= 2 ? (g > 1.4 ? 1 : 0) : 1 + Math.floor((g - 2) / 2);
    const dice = per * Math.max(1, Math.round(n('o-m'))); const r = rollExpr(`${dice}D`);
    let tot = r.total + mod * dice - (chk('o-roll') ? dice : 0); tot = Math.max(0, tot) * +v('o-s');
    logRoll({ label: `${name}falling object ${dice}D${mod ? ` ${sgn(mod)}/die` : ''}${+v('o-s') > 1 ? ' ×' + v('o-s') : ''}`, total: tot, dice: r.dice });
    return `<p>Damage <b>${tot}</b>.</p>`;
  }
  if (t === 'collision') { const d = Math.max(0, n('cl-b') - +v('cl-p') - (chk('cl-h') ? 1 : 0) - (chk('cl-c') ? 2 : 0)); const r = roll(`${d}D`, `${name}collision ${d}D`); return `<p>${d}D: <b>${r?.total ?? 0}</b> damage.</p>`; }
  if (t === 'pong') {
    const ath = c ? skillLevel(c, 'Athletics', 'Dexterity').level + charDM(+c.chars?.DEX || 7) : -3;
    const r = quickCheck(`${name}grav pong: Athletics (dexterity) 8+`, ath, 8);
    if (r.success) return resultHTML(r, 'Lands well.');
    const r2 = quickCheck(`${name}grav pong: Difficult 10+ to soften the fall`, ath, 10);
    const d = roll(r2.success ? 'D3' : '1D', `${name}grav pong damage`);
    return resultHTML(r) + resultHTML(r2, `Damage ${d.total}`);
  }
  if (t === 'breath') {
    const end = c ? Math.max(0, (+c.chars?.END || 7) - (+c.dmg?.END || 0)) : 7; const act = v('b-a');
    let air = act === 'still' ? end * 2 : end; let used = 0, round = 0, over = 0, log = [];
    const athl = c ? skillLevel(c, 'Athletics', 'Endurance').level + endDM : endDM - 3;
    for (round = 1; round <= n('b-r'); round++) {
      used += act === 'heavy' ? d3() : 1;
      if (used <= air) continue;
      over++; const diff = Math.min(14, 2 + 2 * Math.floor((over - 1) / 2));
      const r = quickCheck(`${name}holding breath, round ${round} (${diff}+)`, athl, diff);
      log.push(`round ${round}: ${r.total} vs ${diff}+ ${r.success ? 'holds' : '<b>breathes in</b>'}`);
      if (!r.success) { if (chk('b-bad')) { const dmg = rollExpr(`${n('b-r') - round + 1}D`).total; log.push(`1D a round for the remaining ${n('b-r') - round + 1} rounds: ${dmg} damage`); } break; }
    }
    return `<p>Air for ${air} rounds of normal activity.</p><ul class="small">${log.map(x => `<li>${x}</li>`).join('') || '<li>Held out for the whole time.</li>'}</ul>`;
  }
  if (t === 'vacuum') {
    const k = v('v-k'), p = v('v-p');
    if (k === 'minimal') { const end = c ? +c.chars?.END || 7 : 7; const m = { none: [1, 60], major: [2, 90], minor: [3, 120] }[p]; return `<p>After ${end * m[0]} minutes, −1 END every ${m[1]} seconds. At END 0 the Traveller is unconscious and damage alternates between STR and DEX.</p>`; }
    let tot = 0; const parts = [];
    for (let r = 1; r <= n('v-r'); r++) { const e = H.vacuumDamageExpr(k, r, p); const x = Math.max(0, rollExpr(e).total); tot += x; parts.push(`round ${r} ${e}: ${x}`); }
    logRoll({ label: `${name}${k} vacuum ${n('v-r')} rounds (${p})`, total: tot });
    return `<p>Total <b>${tot}</b> damage.</p><p class="small">${parts.join(' · ')}</p>`;
  }
  if (t === 'decomp') {
    const hide = chk('d-hide');
    if (v('d-k') === 'explosive') {
      const sk = c ? Math.max(skillLevel(c, 'Vacc Suit').level, skillLevel(c, 'Athletics', 'Dexterity').level) + charDM(+c.chars?.DEX || 7) : -3;
      const out = []; let dmg = 0;
      const r1 = quickCheck(`${name}explosive decompression: hold on (8+)`, sk, 8); out.push(resultHTML(r1));
      if (!r1.success) { dmg += roll('2D', `${name}decompression strike`).total; const r2 = quickCheck(`${name}second chance (8+)`, sk, 8); out.push(resultHTML(r2));
        if (!r2.success) { dmg += roll('3D', `${name}decompression strike`).total; const r3 = quickCheck(`${name}last chance (8+)`, sk, 8); out.push(resultHTML(r3, r3.success ? '' : 'Out of the breach')); } }
      return out.join('') + `<p>Damage ${dmg}. Round 1 is partial vacuum, round 2 onwards hard vacuum.</p>`;
    }
    const s = [d3(), d3(), d3()];
    logRoll({ label: 'Rapid decompression timeline rolled', total: sum(s) });
    return hide ? '<p>Timeline rolled and logged for the referee.</p>' : `<p>Round 0 noticed; normal pressure for ${s[0]} rounds, minimal pressure for ${s[1]}, partial vacuum for ${s[2]}, then hard vacuum from round ${s[0] + s[1] + s[2] + 1}.</p>`;
  }
  if (t === 'temp') {
    const prot = +v('t-p'); if (prot === 9) return '<p>A sealed climate suit is immune while it works.</p>';
    const b = H.tempBand(n('t-c') + 273, prot);
    if (!b || b.kind === 'none') return '<p>No danger at that temperature with that protection.</p>';
    if (!b.diff) return '<p>Cannot be tolerated: damage is immediate (Referee).</p>';
    const out = []; let lost = 0;
    for (let i = 0; i < n('t-n'); i++) { const r = quickCheck(`${name}${b.kind === 'cold' ? 'hypothermia' : 'heatstroke'} END check (${b.diff}+)`, endDM, b.diff); out.push(`${r.total}${r.success ? '' : ' ✗'}`); if (!r.success) lost++; }
    if (c && lost) addCondition(c, { name: b.kind === 'cold' ? 'Hypothermia' : 'Heatstroke', source: b.kind, stat: 'END', statLoss: lost, applies: 'all', note: 'recover D3 END an hour somewhere tolerable' });
    if (chk('t-clock')) { const per = { '1 hour': 1, '30 minutes': 0.5, '4 hours': 4, '2 hours': 2 }[b.every]; if (per) advance(per * n('t-n'), 'temperature exposure'); }
    return `<p>${esc(b.text)}. Checks: ${out.join(', ')}. <b>${lost}</b> END lost${c ? ' (added as a condition)' : ''}. At END 0: ${b.kind === 'cold' ? 'D3 from the higher of STR and DEX' : '1 from the higher of STR and DEX'} per interval.</p>`;
  }
  if (t === 'burn') {
    const [src, dice] = H.TEMP_DAMAGE[+v('bu-s')]; const mult = chk('bu-i') ? 3 : 1;
    const expr = /D/.test(dice) ? `${parseInt(dice) * mult}D` : String(+dice * mult);
    let tot = 0; for (let r = 0; r < Math.max(1, n('bu-r')); r++) tot += rollExpr(expr).total;
    const arm = chk('bu-half') ? Math.floor(n('bu-a') / 2) : n('bu-a'); const dmg = Math.max(0, tot - arm * Math.max(1, n('bu-r')));
    logRoll({ label: `${name}${src}: ${expr} × ${Math.max(1, n('bu-r'))}`, total: dmg });
    return `<p>${esc(src)}: <b>${dmg}</b> damage after armour ${arm}.</p>`;
  }
  if (t === 'agent') {
    if (chk('ag-prot')) return '<p>Protected: not exposed.</p>';
    const r = quickCheck(`${name}resist ${v('ag-n')} (END ${v('ag-d')}+)`, endDM, +v('ag-d'));
    let note = r.effect > 0 ? 'Unaffected.' : r.effect === 0 ? 'Carrier, or delayed onset: check again at onset.' : 'Affected.';
    if (r.effect < 0) {
      const d = v('ag-dmg') ? rollExpr(v('ag-dmg')) : null; if (d) { note += ` Damage ${d.total}.`; logRoll({ label: `${name}${v('ag-n')} damage`, total: d.total, dice: d.dice }); }
      if (c) { const st = v('ag-st'); const loss = st ? (rollExpr(v('ag-sp'))?.total ?? 1) : 0; addCondition(c, { name: v('ag-n'), source: 'agent', stat: st || null, statLoss: loss, applies: 'all', until: null, agent: { diff: +v('ag-d'), dmg: v('ag-dmg'), interval: n('ag-i'), persistent: chk('ag-pers') }, note: `check again every ${n('ag-i')} h; lost points return 1 a week of rest` }); }
    }
    return resultHTML(r, note);
  }
  if (t === 'mishap') { const d = nd(2); const tot = sum(d) + n('mi-b') - n('mi-s'); const row = H.bandRow(H.VEHICLE_MISHAPS, tot); logRoll({ label: `Vehicle mishap 2D ${sum(d)} + band ${n('mi-b')} − skill ${n('mi-s')}: ${row.text}`, total: tot, dice: d }); return `<p><b>${tot}</b>: ${esc(row.text)}</p>`; }
  if (t === 'air') {
    const light = v('ai-k') === 'light';
    const r = quickCheck(`Cluttered airspace: Flyer ${light ? 6 : 8}+, DM −Speed Band`, n('ai-s') - n('ai-b'), light ? 6 : 8);
    if (r.success) return resultHTML(r, `Through safely. Next check in ${light ? '4D' : '2D'} minutes.`);
    const d = nd(2); const tot = sum(d) + n('ai-b') - n('ai-s') - (light ? 2 : 0); const row = H.bandRow(H.AIRBORNE_HAZARDS, tot);
    logRoll({ label: `Airborne hazard: ${row.text}`, total: tot, dice: d });
    return resultHTML(r) + `<p>Hazard ${tot}: ${esc(row.text)}</p>`;
  }
  return '';
}
