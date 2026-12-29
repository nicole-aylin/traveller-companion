// The Oracle view (house rule HR-17; app/docs/26-play-aids.md §3). Rules are in oracle.js.
import * as OR from './oracle.js';
import * as MS from './missions.js';
import * as LG from './log.js';
import { $, esc, sgn, logRoll, toast, confirmBox, renderInto } from './ui.js';
import { d6 } from './dice.js';
import { stampStr } from './travel.js';

let odds = 4, toLog = true, question = '', scene = '';
const last = { fate: null, scene: null, who: null };   // the last result of each section, shown until the next
const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;

function eventHTML(ev) {
  return `<div class="or-event"><b>Random event: ${esc(ev.focus)}</b>${ev.who ? ` · <b>${esc(ev.who)}</b>` : ''}${ev.thread ? ` · thread <b>${esc(ev.thread)}</b>` : ''}
    <div class="small muted">${esc(ev.hint)}${ev.whoNote ? ' ' + esc(ev.whoNote) : ''} (focus ${ev.focusRoll})</div>
    <div>Meaning: <b>${esc(ev.action)}</b> / <b>${esc(ev.subject)}</b> <span class="small muted">(${ev.actionRoll}, ${ev.subjectRoll})${ev.note ? ', ' + esc(ev.note) : ''}</span></div></div>`;
}
function resultHTML(x) {
  if (!x) return '';
  if (x.type === 'fate') {
    const f = x.fate; const cls = f.yes ? 'ok' : 'bad';
    return `<div class="result ${cls}"><div class="dice"><span class="die">${f.roll}</span></div><div><div class="big-num">${esc(f.answer)}</div>
      <div class="small muted">${x.q ? `“${esc(x.q)}” · ` : ''}${esc(f.oddsName)}, Chaos ${f.chaos}: yes on ${f.chance <= 0 ? 'nothing (only an exceptional result could change it)' : `01–${Math.min(100, f.chance)}`}${f.exYes ? `, exceptional yes 01–${String(f.exYes).padStart(2, '0')}` : ''}${f.exNo ? `, exceptional no ${f.exNo}+` : ''}</div></div></div>${x.event ? eventHTML(x.event) : ''}`;
  }
  if (x.type === 'event') return eventHTML(x.event);
  if (x.type === 'scene') return `<div class="result ${x.s.kind === 'expected' ? 'ok' : 'bad'}"><div class="dice"><span class="die">${x.s.roll}</span></div><div><div class="big-num">${x.s.kind === 'expected' ? 'As expected' : x.s.kind === 'altered' ? 'Altered' : 'Interrupt'}</div><div class="small muted">${x.q ? `Expected: ${esc(x.q)} · ` : ''}1D10 ${x.s.roll} vs Chaos ${x.s.chaos}. ${esc(x.s.text)}</div></div></div>${x.event ? eventHTML(x.event) : ''}`;
  if (x.type === 'reaction') return `<div class="result"><div class="dice">${x.dice.map(d => `<span class="die">${d}</span>`).join('')}</div><div><div class="big-num">${esc(x.r[1])}</div><div class="small muted">2D ${x.dice[0] + x.dice[1]}${x.dm ? ` ${sgn(x.dm)}` : ''} = ${x.total}. ${esc(x.r[2])} (Solo p.38)</div></div></div>`;
  if (x.type === 'locals') return `<div class="result"><div class="dice"><span class="die">${x.roll}</span></div><div><div class="big-num">${esc(x.text)}</div><div class="small muted">Colourful Locals, D66 (Solo p.38)</div></div></div>`;
  return '';
}
const histLine = h => `<li><span class="muted small">${esc(stampStr(h.stamp))}</span> ${esc(h.text)}</li>`;

export function html() {
  const a = MS.adventure(); const has = OR.hasTables(); const c = has ? OR.cell(odds, a.chaos) : null;
  return `<section class="card">
    <h2>Oracle <span class="hint">Mythic GM Emulator, house rule HR-17</span></h2>
    <p class="small muted">For questions about the world that no rule or table answers. It never replaces a task check: when a Traveller acts and could fail, roll the skill. State the odds before rolling; argue for different odds before the roll, never after (HR-17 point 2).</p>
    <div class="row wrap" style="align-items:center"><span>Chaos Factor</span><button class="ghost" data-or="chaos" data-d="-1" ${a.chaos <= MS.CHAOS_MIN ? 'disabled' : ''} aria-label="Chaos Factor down">−1</button><span class="big-num">${a.chaos}</span><button class="ghost" data-or="chaos" data-d="1" ${a.chaos >= MS.CHAOS_MAX ? 'disabled' : ''} aria-label="Chaos Factor up">+1</button><span class="small muted">Shared with the Missions tab.</span></div>
  </section>
  ${has ? '' : `<section class="card warn"><h3>Oracle tables not imported</h3><p>The Fate Chart, random events, NPC Reactions and Colourful Locals are tables from Mythic GM Emulator (p.49–50) and TCE Solo (p.38). They are kept out of the public app and live only in the campaign database. Import <code>campaign/data/oracle-tables.json</code> through Campaign settings (gear button) → <b>Import data file</b>. The scene check below works without them.</p></section>`}
  ${has ? `<section class="card">
    <h3>Ask the Fate Chart</h3>
    <label>Yes/no question <input id="or-q" value="${esc(question)}" placeholder="Is the office empty?"></label>
    <div class="row wrap"><label class="inline">Odds <select id="or-odds">${OR.tables().odds.map((n, i) => opt(i, odds, n)).join('')}</select></label>
      <span class="small">Yes on <b>${c.chance <= 0 ? 'none' : c.chance >= 100 ? 'any roll' : `01–${c.chance}`}</b>${c.exYes ? ` · exceptional yes 01–${String(c.exYes).padStart(2, '0')}` : ''}${c.exNo ? ` · exceptional no ${c.exNo}+` : ''}</span></div>
    <div class="row wrap"><button class="primary" data-or="ask">Ask (d100)</button><label class="check"><input type="checkbox" id="or-log" ${toLog ? 'checked' : ''}> Write answers to the captain's log</label></div>
    <div id="or-out" aria-live="polite">${resultHTML(last.fate)}</div>
    <p class="small muted">A double (11, 22 … 99) whose digit is no more than the Chaos Factor also brings a random event (Mythic p.13). Ask one or two questions on a point, then decide by logic.</p>
  </section>` : ''}
  <section class="card">
    <h3>Scenes and events</h3>
    <label>The scene you expect <input id="or-scene" value="${esc(scene)}" placeholder="We meet the broker at the bar"></label>
    <div class="row wrap"><button data-or="scene">Check the scene (1D10)</button>${has ? '<button class="ghost" data-or="event">Random event</button>' : ''}</div>
    <div id="or-out2" aria-live="polite">${resultHTML(last.scene)}</div>
    <p class="small muted">1D10 no more than the Chaos Factor changes the scene: odd, an altered scene (the next most likely version); even, an interrupt (a random event replaces it) (Mythic p.25–29). At the end of each scene, move the Chaos Factor: +1 if it was out of the Travellers' control, −1 if they were in control.</p>
  </section>
  ${has ? `<section class="card">
    <h3>Who is it? <span class="hint">TCE Solo p.38</span></h3>
    <div class="row wrap"><button class="ghost" data-or="locals">Colourful Locals (D66)</button></div>
    <fieldset class="conds"><legend>NPC Reaction DMs</legend>${OR.reactionDMs().map(([k, n, dm]) => `<label class="check"><input type="checkbox" data-ordm="${k}" data-dm="${dm}"> ${esc(n)} <b>${sgn(dm)}</b></label>`).join('')}</fieldset>
    <div class="row wrap"><button class="ghost" data-or="react">NPC Reaction (2D)</button></div>
    <div id="or-out3" aria-live="polite">${resultHTML(last.who)}</div>
    <p class="small muted">Solo's Tell Me D6 is not used (HR-17). Solo calls 12 "Alien starship crew"; with humans only (HR-20) it is an ordinary starship crew.</p>
  </section>` : ''}
  <section class="card">
    <div class="row between"><h3>Recent answers</h3><button class="ghost small danger" data-or="forget" ${OR.history().length ? '' : 'disabled'}>Clear</button></div>
    <ol class="rolllog">${OR.history().map(histLine).join('') || '<li class="muted small">Nothing asked yet.</li>'}</ol>
  </section>`;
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
    const dm = [...root.querySelectorAll('[data-ordm]:checked')].reduce((t, x) => t + +x.dataset.dm, 0);
    const dice = [d6(), d6()]; const total = dice[0] + dice[1] + dm; const r = OR.reactionOf(total);
    last.who = { type: 'reaction', dice, dm, total, r }; record(`NPC Reaction: 2D ${dice[0] + dice[1]}${dm ? ` ${sgn(dm)}` : ''} = ${total} → ${r[1]}`, total);
  }
  if (a === 'locals') { const r = d6() * 10 + d6(); last.who = { type: 'locals', roll: r, text: OR.localOf(r) }; record(`Colourful Locals: D66 ${r} → ${OR.localOf(r)}`, r); }
  if (a === 'forget') { if (await confirmBox('Clear the recent oracle answers? The captain\'s log keeps its entries.', 'Clear')) { OR.forget(); toast('Cleared'); } }
  rerender(); return true;
}
