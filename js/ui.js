import { nd, sum, rollExpr, d6 } from './dice.js';
import { CHARS, CHAR_NAMES, DIFFICULTIES, SKILLS, skillDef, charDM } from './rules.js';
import * as store from './store.js';
import { opts as campOpts, rollKinds, conditionDMs } from './campaign.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sgn = n => (n >= 0 ? '+' + n : '' + n);
export const cr = n => (n == null || n === '' || isNaN(n) ? '–' : (Math.round(n) < 0 ? '−' : '') + 'Cr' + Math.abs(Math.round(n)).toLocaleString());

// Re-render a container while keeping keyboard focus and caret
export function renderInto(el, html) {
  const a = document.activeElement;
  const id = a && el.contains(a) ? a.id : null;
  const sel = id && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  el.innerHTML = html;
  if (id) { const n = document.getElementById(id); if (n) { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) try { n.setSelectionRange(...sel); } catch {} } }
}

// Set obj[path] from "a.b.0.c"
export function setPath(obj, path, val) {
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; }
  o[ks.at(-1)] = val;
}
export const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

// ---------- Toast ----------
export function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 3200);
}

// ---------- Modal sheet ----------
export function modal(title, bodyHTML, { wide = false, onClose, cls = '', kicker = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap' + (cls ? ' ' + cls : '');
  // cls: an Option B panel (spec 27): a kicker over the title and a worded Close button
  const head = cls ? `<header><div>${kicker ? `<span class="b-lbl">${esc(kicker)}</span>` : ''}<h2>${esc(title)}</h2></div><button class="close b-close">Close</button></header>`
    : `<header><h2>${esc(title)}</h2><button class="icon close" aria-label="Close">✕</button></header>`;
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    ${head}
    <div class="modal-body">${bodyHTML}</div></div>`;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
  const key = e => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('.close')) close(); });
  document.addEventListener('keydown', key);
  document.body.append(wrap);
  const f = wrap.querySelector('input,select,textarea,button:not(.close)'); f && f.focus({ preventScroll: true });
  return { el: wrap.querySelector('.modal-body'), close };
}
export function confirmBox(msg, okLabel = 'Delete') {
  return new Promise(res => {
    const m = modal('Please confirm', `<p>${esc(msg)}</p><div class="row end"><button class="ghost" data-a="no">Cancel</button><button class="danger" data-a="yes">${esc(okLabel)}</button></div>`, { onClose: () => res(false) });
    m.el.addEventListener('click', e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) { res(a === 'yes'); m.close(); } });
  });
}

// ---------- Skills ----------
export function skillLevel(ch, name, spec) {
  if (!name) return { level: 0, note: '' };
  const entries = (ch?.skills || []).filter(s => s.name === name);
  const def = skillDef(name);
  if (entries.length) {
    if (spec) {
      const e = entries.find(s => (s.spec || '') === spec);
      if (e) return { level: +e.level || 0, note: '' };
      return { level: 0, note: `${name} 0 (no ${spec} speciality)` };
    }
    return { level: Math.max(...entries.map(e => +e.level || 0)), note: '' };
  }
  const jack = (ch?.skills || []).find(s => s.name === 'Jack-of-All-Trades');
  const j = jack ? +jack.level || 0 : 0;
  return { level: Math.min(0, -3 + j), note: j ? `unskilled −3, Jack-of-All-Trades ${j}` : 'unskilled −3', unskilled: true, def };
}
export const skillLabel = s => s.name + (s.spec ? ` (${s.spec})` : '');

// ---------- Roll log ----------
const LOG_KEY = 'trav-app:rolls';
let rollLog = [];
try { rollLog = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch {}
export const rolls = () => rollLog;
export function logRoll(entry) {
  rollLog.unshift({ ...entry, at: Date.now() }); rollLog = rollLog.slice(0, 60);
  try { localStorage.setItem(LOG_KEY, JSON.stringify(rollLog)); } catch {}
  document.dispatchEvent(new CustomEvent('rolled'));
}

export function clearRolls() {
  rollLog = [];
  try { localStorage.removeItem(LOG_KEY); } catch {}
  document.dispatchEvent(new CustomEvent('rolled'));
}

// 2D task check with Boon / Bane (Core p.59-62)
export function taskRoll(mod, target, boonBane = 0) {
  let dice = nd(boonBane ? 3 : 2), kept = [...dice];
  if (boonBane > 0) kept = [...dice].sort((a, b) => b - a).slice(0, 2);
  if (boonBane < 0) kept = [...dice].sort((a, b) => a - b).slice(0, 2);
  const nat = sum(kept), total = nat + mod, effect = total - target;
  const outcome = effect <= -6 ? 'Exceptional failure' : effect <= -2 ? 'Failure' : effect === -1 ? 'Marginal failure' : effect === 0 ? 'Marginal success' : effect <= 5 ? 'Success' : 'Exceptional success';
  return { dice, kept, nat, total, effect, success: effect >= 0, outcome };
}
export const diceHTML = (dice, kept) => {
  const k = [...(kept || dice)];
  return dice.map(d => { const i = k.indexOf(d); const on = i >= 0; if (on) k.splice(i, 1); return `<span class="die ${on ? '' : 'drop'}">${d}</span>`; }).join('');
};

/* Open the task check dialog.
   opts: { title, ch, skill, spec, charKey, difficulty, extra:[[label, dm]], damage, after(result), ship (a shipboard task),
           extraDie: { label, rt } (ammunition: one more die, empty if ≤ rt), against (a roll made against the character),
           boonBane (−1 Bane, 0, +1 Boon: the choice it opens with) } */
export const EXTRA_CHARS = ['WLT', 'LCK', 'MRL', 'STY'];
Object.assign(CHAR_NAMES, { WLT: 'Wealth', LCK: 'Luck', MRL: 'Morale', STY: 'Sanity' });
export function openRoll(opts = {}) {
  const ch = opts.ch || null;
  const rec = ch?.id ? store.get('chars', ch.id) : null;
  const co = campOpts();
  const def = opts.skill ? skillDef(opts.skill) : null;
  const ck = opts.charKey ?? def?.char ?? (opts.skill ? 'INT' : 'DEX');
  const charOpts = ['', ...CHARS, ...(ch?.chars?.PSI != null ? ['PSI'] : []), ...EXTRA_CHARS.filter(k => ch?.chars?.[k] != null)];
  const skillOpts = ['', ...SKILLS.map(s => s.name)];
  const diff = opts.difficulty ?? 8;
  const lckLeft = co.lck && ch?.chars?.LCK != null ? Math.max(0, (+ch.chars.LCK || 0) - (+rec?.lckSpent || 0)) : null;
  const m = modal(opts.title || 'Task check', `
    <form class="roll-form b-rf" id="rf">
      <div class="b-rfrow" style="--n:2">
        <label class="b-rft"><span class="b-lbl">Skill</span><select id="rf-skill">${skillOpts.map(s => `<option ${s === (opts.skill || '') ? 'selected' : ''} value="${esc(s)}">${esc(s || 'None (characteristic only)')}</option>`).join('')}</select></label>
        <label class="b-rft"><span class="b-lbl">Speciality</span><select id="rf-spec"></select></label></div>
      <div class="b-rfrow" style="--n:3">
        <label class="b-rft"><span class="b-lbl">Characteristic</span><select id="rf-char">${charOpts.map(c => `<option ${c === ck ? 'selected' : ''} value="${c}" title="${c ? esc(CHAR_NAMES[c]) : ''}">${c || 'None'}</option>`).join('')}</select></label>
        <label class="b-rft"><span class="b-lbl">Difficulty</span><select id="rf-diff">${DIFFICULTIES.map(([n, t]) => `<option value="${t}" ${t === diff ? 'selected' : ''}>${n} ${t}+</option>`).join('')}</select></label>
        <label class="b-rft"><span class="b-lbl">Other DM</span><input id="rf-dm" type="number" inputmode="numeric" value="${(opts.extra || []).reduce((s, [, v]) => s + v, 0)}"></label></div>
      <fieldset class="b-rfseg"><legend class="sr-only">Boon or Bane</legend>
        <label><input type="radio" name="bb" value="1" ${opts.boonBane > 0 ? 'checked' : ''}> Boon</label><label><input type="radio" name="bb" value="0" ${!opts.boonBane ? 'checked' : ''}> None</label><label><input type="radio" name="bb" value="-1" ${opts.boonBane < 0 ? 'checked' : ''}> Bane</label></fieldset>
      ${(opts.extra || []).length ? `<p class="b-sub" style="margin:0;font-size:12px">Other DM includes: ${opts.extra.map(([l, v]) => `${esc(l)} ${sgn(v)}`).join(', ')}</p>` : ''}
      <div id="rf-conds"></div>
      ${lckLeft != null ? `<div class="b-rfline"><label class="b-rfin">Spend Luck <input id="rf-luck" type="number" min="0" max="${lckLeft}" value="0"> <span class="b-sub">of ${lckLeft} left</span></label><label class="check"><input type="checkbox" id="rf-luckag" ${opts.against ? 'checked' : ''}> Against the character (−1 each)</label></div>` : ''}
      ${co.effSoc && ch?.effSoc != null && ch.effSoc !== '' ? `<fieldset class="b-rfseg" id="rf-socsw"><legend class="b-lbl">SOC to use</legend><label><input type="radio" name="soc" value="soc" checked> SOC</label><label><input type="radio" name="soc" value="eff"> Effective SOC ${esc(ch.effSoc)}</label></fieldset><p class="b-sub" style="margin:0;font-size:12px">SOC for etiquette and knowledge; effective SOC for reactions and persuasion.</p>` : ''}
      <div class="b-rftotal"><span>Total DM</span><b id="rf-total">+0</b></div>
      <p class="mods b-sub" id="rf-mods"></p>
      <button class="primary b-rfgo" type="submit">Roll 2D</button>
      <div id="rf-out" aria-live="polite"></div>
      ${opts.damage ? `<button type="button" id="rf-dmg">Roll damage ${esc(opts.damage)}</button><p class="b-sub" style="margin:0;font-size:12px">Add the attack's Effect to damage (Core p.77).</p>` : ''}
    </form>`, { cls: 'b-rollw', kicker: (opts.title || 'Task check') === 'Task check' && !ch?.name ? '' : `Task check${ch?.name ? ' · ' + ch.name : ''}` });
  const f = m.el;
  const specSel = $('#rf-spec', f);
  const fillSpecs = keep => {
    const d = skillDef($('#rf-skill', f).value);
    const specs = d?.specs || [];
    specSel.innerHTML = `<option value="">${specs.length ? 'Any / best' : '—'}</option>` + specs.map(s => `<option ${s === keep ? 'selected' : ''}>${esc(s)}</option>`).join('');
    specSel.disabled = !specs.length;
  };
  fillSpecs(opts.spec);
  // conditions on the character: listed with tick boxes, ticked where they apply to this kind of roll
  let condKeyLast = null;
  const drawConds = () => {
    const kinds = rollKinds({ charKey: $('#rf-char', f).value, skill: $('#rf-skill', f).value, ship: opts.ship });
    const key = [...kinds].join();
    if (key === condKeyLast) return; condKeyLast = key;
    const list = conditionDMs(rec || ch, kinds);
    $('#rf-conds', f).innerHTML = list.length ? `<fieldset class="conds"><legend>Conditions</legend>${list.map(({ c, tick, stackNote }) => `<label class="check"><input type="checkbox" data-cond="${esc(c.id)}" data-dm="${c.dm}" ${tick ? 'checked' : ''}> ${esc(c.name)} <b>${sgn(c.dm)}</b> <span class="muted small">${esc(c.applies)}${stackNote ? ' · ' + esc(stackNote) : ''}</span></label>`).join('')}</fieldset>` : '';
  };
  const calc = () => {
    drawConds();
    const sk = $('#rf-skill', f).value, sp = specSel.value, c = $('#rf-char', f).value;
    const sl = sk ? skillLevel(ch, sk, sp) : { level: 0, note: '' };
    const useEff = c === 'SOC' && f.querySelector('input[name=soc]:checked')?.value === 'eff';
    const score = useEff ? +ch.effSoc : ch?.chars?.[c] ?? 7;
    const cdm = c ? charDM(score) : 0;
    const other = +$('#rf-dm', f).value || 0;
    const cond = [...f.querySelectorAll('[data-cond]:checked')].reduce((s, x) => s + (+x.dataset.dm || 0), 0);
    const luckN = Math.max(0, Math.min(lckLeft ?? 0, +$('#rf-luck', f)?.value || 0));
    const luck = luckN * ($('#rf-luckag', f)?.checked ? -1 : 1);
    const mod = sl.level + cdm + other + cond + luck;
    $('#rf-mods', f).innerHTML = `${!ch ? '<span class="warn">No character assigned: rolling as an unskilled average person.</span><br>' : ''}${sk ? `${esc(sk)}${sp ? ' (' + esc(sp) + ')' : ''} <b>${sgn(sl.level)}</b>${sl.note ? ' <span class="muted">(' + esc(sl.note) + ')</span>' : ''}` : ''}${c ? ` · ${useEff ? 'Effective SOC' : c} ${score} <b>${sgn(cdm)}</b>` : ''}${other ? ` · other <b>${sgn(other)}</b>` : ''}${cond ? ` · conditions <b>${sgn(cond)}</b>` : ''}${luck ? ` · Luck <b>${sgn(luck)}</b>` : ''} → total DM <b>${sgn(mod)}</b>`;
    $('#rf-total', f).textContent = sgn(mod);
    return { sk, sp, c, mod, luckN, useEff };
  };
  f.addEventListener('change', e => { if (e.target.id === 'rf-skill') { fillSpecs(); const d = skillDef(e.target.value); if (d?.char) $('#rf-char', f).value = d.char; } calc(); });
  f.addEventListener('input', calc);
  calc();
  $('#rf', f).addEventListener('submit', e => {
    e.preventDefault();
    const { sk, sp, c, mod, luckN, useEff } = calc();
    const target = +$('#rf-diff', f).value;
    const bb = +f.querySelector('input[name=bb]:checked').value;
    const r = taskRoll(mod, target, bb);
    if (luckN && rec) { rec.lckSpent = (+rec.lckSpent || 0) + luckN; store.put('chars', rec, 0); }
    let ammo = '';
    if (opts.extraDie) { r.ammoDie = d6(); r.empty = r.ammoDie <= opts.extraDie.rt; ammo = `<div class="small">${esc(opts.extraDie.label || 'Reload die')}: <span class="die alt">${r.ammoDie}</span> vs RT ${opts.extraDie.rt}: ${r.empty ? '<b class="neg">empty after this attack</b>' : 'rounds left'}</div>`; }
    const label = `${ch?.name ? ch.name + ': ' : ''}${sk ? sk + (sp ? ' (' + sp + ')' : '') : (useEff ? 'Effective SOC' : c)}${sk && c ? ' + ' + (useEff ? 'Effective SOC' : c) : ''}${luckN ? ` (Luck ${luckN})` : ''}`;
    $('#rf-out', f).innerHTML = `<div class="result ${r.success ? 'ok' : 'bad'}">
      <div class="dice">${diceHTML(r.dice, r.kept)}</div>
      <div><div class="big-num">${r.total}</div><div>${esc(r.outcome)} · Effect ${sgn(r.effect)}</div>
      <div class="small muted">2D ${r.nat} ${sgn(mod)} vs ${target}+${bb ? (bb > 0 ? ' · Boon' : ' · Bane') : ''}${r.nat === 12 ? ' · natural 12' : r.nat === 2 ? ' · natural 2' : ''}</div>${ammo}</div></div>`;
    logRoll({ label, total: r.total, target, effect: r.effect, outcome: r.outcome, dice: r.dice });
    opts.after && opts.after(r, { mod, target });
  });
  $('#rf-dmg', f)?.addEventListener('click', () => {
    const r = rollExpr(opts.damage);
    if (!r) { $('#rf-out', f).innerHTML = `<p>Can't read damage "${esc(opts.damage)}". Use forms like 3D, 2D+2 or 1DD.</p>`; return; }
    $('#rf-out', f).innerHTML = `<div class="result"><div class="dice">${diceHTML(r.dice)}</div><div><div class="big-num">${r.total}</div><div>Damage ${esc(opts.damage)}</div><div class="small muted">Add the attack's Effect to damage (Core p.77)</div></div></div>`;
    logRoll({ label: `${ch?.name ? ch.name + ': ' : ''}damage ${opts.damage}`, total: r.total, dice: r.dice });
  });
  return m;
}

// A plain 2D check against a target with a known DM, logged (used by the jump and hazard tools)
export function quickCheck(label, mod, target) {
  const r = taskRoll(mod, target, 0);
  logRoll({ label, total: r.total, target, effect: r.effect, outcome: r.outcome, dice: r.dice });
  return r;
}
export const resultHTML = (r, note = '') => `<div class="result ${r.success ? 'ok' : 'bad'}"><div class="dice">${diceHTML(r.dice, r.kept)}</div><div><div class="big-num">${r.total}</div><div>${esc(r.outcome)} · Effect ${sgn(r.effect)}</div>${note ? `<div class="small muted">${note}</div>` : ''}</div></div>`;

// Quick dice roller for arbitrary expressions
export function quickRoll(expr, label) {
  const r = rollExpr(expr);
  if (!r) return null;
  logRoll({ label: label || expr, total: r.total, dice: r.dice });
  return r;
}

// ---------- Ask Claude (artifact "sample" capability) ----------
let samplePromise = null;
export function getSample() {
  if (!samplePromise) samplePromise = (window.claude?.use ? window.claude.use('sample') : Promise.resolve(null)).catch(() => null);
  return samplePromise;
}
export async function askClaude(prompt, onText, signal) {
  const sample = await getSample();
  if (!sample) throw { code: 'unavailable', message: 'Ask Claude is not available here (open the app on claude.ai while signed in).' };
  const res = await sample(prompt, { onText: ({ text }) => onText && onText(text), signal, modelTier: 'default', cache: false });
  return res.text;
}
// Render Claude's plain text safely, with simple paragraphs and bullets
export function claudeHTML(text) {
  return esc(text).split(/\n{2,}/).map(p => /^\s*[-*•] /m.test(p) ? '<ul>' + p.split('\n').map(l => `<li>${l.replace(/^\s*[-*•]\s*/, '')}</li>`).join('') + '</ul>' : `<p>${p.replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`).join('');
}

// ---------- File downloads ----------
// In the artifact viewer, page-started downloads are blocked: use the "downloads" capability there
// (the viewer confirms each save). Outside it, fall back to an ordinary link download.
const dlCap = window.claude?.use ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
export async function saveFile(filename, blob) {
  const dl = await dlCap;
  if (dl) {
    try { await dl.save({ filename, data: blob }); return true; }
    catch (e) { if (e?.code !== 'declined') toast(`Could not save the file (${e?.code || e?.message || 'unavailable'})`); return false; }
  }
  if (window.claude?.use) { toast('Downloads are not available in this view'); return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
}
