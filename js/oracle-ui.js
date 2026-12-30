// The Oracle view (house rule HR-17; app/docs/26-play-aids.md §3). Rules are in oracle.js.
import * as OR from './oracle.js';
import * as MS from './missions.js';
import * as LG from './log.js';
import { $, esc, sgn, logRoll, toast, confirmBox, renderInto } from './ui.js';
import { d6 } from './dice.js';
import { stampStr } from './travel.js';
import * as SH from './sheet-ui.js';

let odds = 4, toLog = true, question = '', scene = '';
const last = { fate: null, scene: null, who: null };
const ui = { drawer: null };      // Option B: the phone's Recent answers drawer (spec 27)
const dms = new Set();             // the NPC Reaction DMs ticked   // the last result of each section, shown until the next
const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;

function eventHTML(ev) {
  return `<div class="or-event"><b>Random event: ${esc(ev.focus)}</b>${ev.who ? ` · <b>${esc(ev.who)}</b>` : ''}${ev.thread ? ` · thread <b>${esc(ev.thread)}</b>` : ''}
    <div class="small muted">${esc(ev.hint)}${ev.whoNote ? ' ' + esc(ev.whoNote) : ''} (focus ${ev.focusRoll})</div>
    <div>Meaning: <b>${esc(ev.action)}</b> / <b>${esc(ev.subject)}</b> <span class="small muted">(${ev.actionRoll}, ${ev.subjectRoll})${ev.note ? ', ' + esc(ev.note) : ''}</span></div></div>`;
}
const answer = (word, good, roll, lines) => `<div class="b-blk b-ans"><b class="b-answord ${good == null ? '' : good ? 'pos' : 'neg'}">${esc(word)}</b><div>${lines}</div><span class="b-sub b-ansroll">rolled ${roll}</span></div>`;
function resultHTML(x) {
  if (!x) return '';
  if (x.type === 'fate') {
    const f = x.fate;
    return answer(f.answer, f.yes, String(f.roll).padStart(2, '0'), `${x.q ? `<div>${esc(x.q)}</div>` : ''}<div class="b-sub">${esc(f.oddsName)} at Chaos ${f.chaos} · ${x.event ? 'random event' : 'no random event'}</div>`) + (x.event ? eventHTML(x.event) : '');
  }
  if (x.type === 'event') return eventHTML(x.event);
  if (x.type === 'scene') return answer(x.s.kind === 'expected' ? 'As expected' : x.s.kind === 'altered' ? 'Altered' : 'Interrupt', x.s.kind === 'expected', x.s.roll, `${x.q ? `<div>${esc(x.q)}</div>` : ''}<div class="b-sub">1D10 ${x.s.roll} vs Chaos ${x.s.chaos}. ${esc(x.s.text)}</div>`) + (x.event ? eventHTML(x.event) : '');
  if (x.type === 'reaction') return answer(x.r[1], null, x.total, `<div class="b-sub">2D ${x.dice[0] + x.dice[1]}${x.dm ? ` ${sgn(x.dm)}` : ''} = ${x.total}. ${esc(x.r[2])} (Solo p.38)</div>`);
  if (x.type === 'locals') return answer(x.text, null, x.roll, '<div class="b-sub">Colourful Locals, D66 (Solo p.38)</div>');
  return '';
}
const histLine = h => `<li><span class="muted small">${esc(stampStr(h.stamp))}</span> ${esc(h.text)}</li>`;

const histRow = h => `<div class="b-lr" style="cursor:default"><span>${esc(h.text)}</span><span class="b-sub" style="white-space:nowrap">${esc(stampStr(h.stamp))}</span></div>`;
export function html() {
  const a = MS.adventure(); const has = OR.hasTables(); const c = has ? OR.cell(odds, a.chaos) : null;
  const hist = OR.history();
  const chaos = `<div class="b-blk b-chaos"><span class="b-lbl">Chaos</span><button data-or="chaos" data-d="-1" ${a.chaos <= MS.CHAOS_MIN ? 'disabled' : ''} aria-label="Chaos Factor down">−</button><b>${a.chaos}</b><button data-or="chaos" data-d="1" ${a.chaos >= MS.CHAOS_MAX ? 'disabled' : ''} aria-label="Chaos Factor up">+</button></div>`;
  const missing = has ? '' : SH.blk('Oracle tables not imported', `<p class="small" style="margin:0">The Fate Chart, random events, NPC Reactions and Colourful Locals are tables from Mythic GM Emulator (p.49–50) and TCE Solo (p.38). They are kept out of the public app and live only in the campaign database. Import <code>campaign/data/oracle-tables.json</code> through Campaign settings (gear button) → <b>Import data file</b>. The scene check works without them.</p>`, { cls: 'b-warn' });
  const fateBlk = has ? SH.blk('Ask the Fate Chart', `
    <input id="or-q" value="${esc(question)}" placeholder="Is the office empty?" aria-label="Yes/no question">
    <div class="b-chips" role="radiogroup" aria-label="Odds">${OR.tables().odds.map((n, i) => `<button class="b-chip ${i === odds ? 'on' : ''}" data-orodds="${i}" role="radio" aria-checked="${i === odds}">${esc(n)}</button>`).join('')}</div>
    <div class="b-orrow"><button class="primary" data-or="ask">Ask (d100)</button><span class="b-sub">Yes on <b>${c.chance <= 0 ? 'none' : c.chance >= 100 ? 'any roll' : `01–${c.chance}`}</b>${c.exYes ? ` · exceptional yes 01–${String(c.exYes).padStart(2, '0')}` : ''}${c.exNo ? ` · exceptional no ${c.exNo}+` : ''}</span>
      <label class="check b-sub b-dk" style="margin-left:auto"><input type="checkbox" id="or-log" ${toLog ? 'checked' : ''}> Write answers to the log</label><button class="b-chip b-ph ${toLog ? 'on' : ''}" data-orlog="1" aria-pressed="${toLog}">Log ${toLog ? '✓' : 'off'}</button></div>
    <div id="or-out" aria-live="polite">${resultHTML(last.fate)}</div>
    <div class="b-sub b-dk">A double no higher than the Chaos Factor also brings a random event (Mythic p.13). Ask one or two questions on a point, then decide by logic.</div>`) : '';
  const sceneBlk = SH.blk('Scenes and events', `
    <div class="b-orrow"><input id="or-scene" value="${esc(scene)}" placeholder="We meet the broker at the bar" aria-label="The scene you expect" style="flex:1 1 220px"><button data-or="scene">Check the scene (1D10)</button>${has ? '<button data-or="event">Random event</button>' : ''}</div>
    <div id="or-out2" aria-live="polite">${resultHTML(last.scene)}</div>
    <div class="b-sub b-dk">1D10 no more than the Chaos Factor changes the scene: odd, altered; even, interrupted (Mythic p.25–29). At the end of each scene, move the Chaos Factor: +1 if it was out of the Travellers' control, −1 if they were in control.</div>`);
  const dmList = has ? OR.reactionDMs() : [];
  const dmOn = dmList.filter(([k]) => dms.has(k));
  const whoBlk = has ? SH.blk('Who is it? · TCE Solo p.38', `
    <div class="b-grid" style="--n:2"><button data-or="locals">Colourful Locals (D66)</button><button data-or="react">NPC Reaction (2D)</button></div>
    <div><span class="b-lbl">Reaction DMs${dmOn.length ? ` · ${sgn(dmOn.reduce((t, [, , d]) => t + +d, 0))}` : ''}</span><div class="b-chips" style="padding-top:4px">${dmList.map(([k, n, dm]) => `<button class="b-chip ${dms.has(k) ? 'on' : ''}" data-ordm="${esc(k)}" data-dm="${dm}" aria-pressed="${dms.has(k)}">${esc(n)} ${sgn(dm)}</button>`).join('')}</div></div>
    <div id="or-out3" aria-live="polite">${resultHTML(last.who)}</div>
    <div class="b-sub b-dk">Solo's Tell Me D6 is not used (HR-17). Solo calls 12 "Alien starship crew"; with humans only (HR-20) it is an ordinary starship crew.</div>`) : '';
  const recent = `<section class="b-blk b-dk"><div class="b-bh"><h3 class="b-lbl">Recent answers</h3>${hist.length ? '<button class="b-pen word" data-or="forget">Clear</button>' : ''}</div>
      <div>${hist.slice(0, 12).map(histRow).join('') || '<span class="b-sub">Nothing asked yet.</span>'}</div></section>
    <div class="b-list b-ph">${SH.row('Recent answers', `${hist.length}${hist.length ? ' · clear' : ''}`, 'data-drawer="history"')}</div>`;
  const drawer = ui.drawer === 'history' ? SH.drawer('Recent answers', `<div>${hist.map(histRow).join('') || '<p class="muted">Nothing asked yet.</p>'}</div>${hist.length ? '<div class="row end" style="margin-top:10px"><button class="danger ghost" data-or="forget">Clear</button></div>' : ''}`) : '';
  return `<div class="b-desk-sheet b-oracle">
    <div class="b-head"><div><h1 class="b-h1">Oracle</h1><div class="b-sub"><span class="b-ph">Mythic GM Emulator · HR-17</span><span class="b-dk">Mythic GM Emulator, house rule HR-17 · for questions no rule or table answers; it never replaces a task check</span></div></div>${chaos}</div>
    ${missing}
    <div class="b-cols2"><div class="b-col">${fateBlk}${sceneBlk}</div><div class="b-col">${whoBlk}${recent}</div></div>
  </div>${drawer}`;
}

const record = (text, total) => {
  OR.remember({ text }); logRoll({ label: 'Oracle: ' + text, total });
  if (toLog) LG.addEntry({ source: 'app', kind: 'oracle', text });
};

// The view interface (app.js): render(root) and bind(root, rerender)
export function render(root) { renderInto(root, html()); }
export function bind(root, rerender) {
  root.addEventListener('input', e => input(e));
  root.addEventListener('change', e => { if (change(e) === 'rerender') rerender(); });
  root.addEventListener('click', e => click(e, root, rerender));
}

export function change(e) {
  if (e.target.id === 'or-odds') { odds = +e.target.value; return 'rerender'; }
  if (e.target.id === 'or-log') { toLog = e.target.checked; return true; }
  if (e.target.id === 'or-q') { question = e.target.value; return true; }
  if (e.target.id === 'or-scene') { scene = e.target.value; return true; }
  return false;
}
export function input(e) {
  if (e.target.id === 'or-q') question = e.target.value;
  if (e.target.id === 'or-scene') scene = e.target.value;
}

export async function click(e, root, rerender) {
  if (SH.drawerClick(e, ui, rerender)) return true;
  if (e.target.closest('[data-orlog]')) { toLog = !toLog; rerender(); return true; }
  const o = e.target.closest('[data-orodds]'); if (o) { odds = +o.dataset.orodds; rerender(); return true; }
  const m = e.target.closest('button[data-ordm]'); if (m) { const k = m.dataset.ordm; if (dms.has(k)) dms.delete(k); else dms.add(k); rerender(); return true; }
  const b = e.target.closest('[data-or]'); if (!b) return false;
  const a = b.dataset.or; const chaos = MS.adventure().chaos;
  if (['ask', 'event', 'react', 'locals'].includes(a) && !OR.hasTables()) { toast('Import the oracle tables first (Campaign settings)'); return true; }
  if (a === 'chaos') { MS.bumpChaos(+b.dataset.d, 'end of scene'); rerender(); return true; }
  if (a === 'ask') {
    question = $('#or-q', root)?.value.trim() || '';
    const f = OR.fate(odds, chaos); const ev = f.event ? OR.randomEvent() : null;
    last.fate = { type: 'fate', fate: f, q: question, event: ev };
    record(`${question ? `“${question}” ` : ''}${f.oddsName}, Chaos ${chaos}: d100 ${f.roll} → ${f.answer}${ev ? `. Random event: ${OR.eventText(ev)}` : ''}`, f.roll);
  }
  if (a === 'event') { const ev = OR.randomEvent(); last.scene = { type: 'event', event: ev }; record(`Random event: ${OR.eventText(ev)}`, ev.focusRoll); }
  if (a === 'scene') {
    scene = $('#or-scene', root)?.value.trim() || '';
    const s = OR.sceneCheck(chaos); const ev = s.kind === 'interrupt' && OR.hasTables() ? OR.randomEvent() : null;
    last.scene = { type: 'scene', s, q: scene, event: ev };
    record(`Scene check${scene ? ` (${scene})` : ''}: 1D10 ${s.roll} vs Chaos ${s.chaos} → ${s.kind}${ev ? `. Random event: ${OR.eventText(ev)}` : ''}`, s.roll);
  }
  if (a === 'react') {
    const dm = OR.reactionDMs().filter(([k]) => dms.has(k)).reduce((t, [, , d]) => t + +d, 0);
    const dice = [d6(), d6()]; const total = dice[0] + dice[1] + dm; const r = OR.reactionOf(total);
    last.who = { type: 'reaction', dice, dm, total, r }; record(`NPC Reaction: 2D ${dice[0] + dice[1]}${dm ? ` ${sgn(dm)}` : ''} = ${total} → ${r[1]}`, total);
  }
  if (a === 'locals') { const r = d6() * 10 + d6(); last.who = { type: 'locals', roll: r, text: OR.localOf(r) }; record(`Colourful Locals: D66 ${r} → ${OR.localOf(r)}`, r); }
  if (a === 'forget') { if (await confirmBox('Clear the recent oracle answers? The captain\'s log keeps its entries.', 'Clear')) { OR.forget(); ui.drawer = null; toast('Cleared'); } }
  rerender(); return true;
}
