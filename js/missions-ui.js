// The Missions tab of the Log view and its dialogs (house rules HR-17 to HR-19; app/docs/25-missions.md §3).
// Rules and records are in missions.js.
import * as store from './store.js';
import * as MS from './missions.js';
import { $, esc, cr, modal, toast, confirmBox, openRoll } from './ui.js';
import { now, on } from './campaign.js';
import { stampStr } from './travel.js';
import { effective } from './crew.js';
import { currentShipId, addLedger } from './ship.js';

export const enabled = () => on('missions');
const ship = () => store.thaw(store.get('ships', currentShipId())) || null;
const saveShip = s => store.put('ships', s, 0);
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const patronLabel = t => { const c = MS.contactOf(t.patron); return c ? `${c.name} (${c.owner}’s ${c.kind || 'contact'})` : t.patronName || ''; };

// A ring of segments: filled ones dark (§3.2)
export function clockSVG(c, px = 64) {
  const n = c.size, r = 26, cx = 32, cy = 32, gap = n > 8 ? 4 : 6;
  const seg = i => { const a0 = (i / n) * 360 + gap / 2 - 90, a1 = ((i + 1) / n) * 360 - gap / 2 - 90; const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1); return `<path d="M${cx} ${cy} L${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${i < c.filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5"/>`; };
  return `<svg class="ms-clock" viewBox="0 0 64 64" width="${px}" height="${px}" role="img" aria-label="Clock ${c.filled} of ${c.size}">${Array.from({ length: n }, (_, i) => seg(i)).join('')}</svg>`;
}

function threadHTML(t) {
  const c = t.clock, band = c ? MS.finishBand(c) : null, open = t.status === 'open';
  const late = MS.overdue(t);
  return `<article class="card ms-thread" data-thread="${esc(t.id)}">
    <h3>${esc(t.title)} <span class="hint">${esc(MS.KIND_NAMES[t.kind] || t.kind)}${t.kind === 'mission' ? `, job size ${t.jobSize}` : ''}</span>
      ${open ? '' : `<span class="tag ${t.status === 'achieved' ? 'ok' : 'red'}">${esc(MS.STATUS_NAMES[t.status])}</span>`}${late ? ' <span class="tag warn">Overdue</span>' : ''}</h3>
    <p class="small">${patronLabel(t) ? `Patron: <b>${esc(patronLabel(t))}</b> · ` : ''}${t.deadline ? `Deadline ${esc(stampStr(t.deadline))} · ` : ''}${t.pay?.agreed || t.pay?.paid ? `Pay ${cr(t.pay.agreed)}, received ${cr(t.pay.paid)}` : 'No pay agreed'}${t.notes ? `<br><span class="muted">${esc(t.notes)}</span>` : ''}</p>
    ${c ? `<div class="row wrap" style="align-items:center">${clockSVG(c)}<div><div class="big-num">${c.filled} / ${c.size}</div>
        <div class="small">Finishing roll: <b class="ms-band">${band ? esc(band.label) : 'Not yet (under half full)'}</b></div>
        ${(t.resizes || []).length ? `<div class="small muted">Resized: ${t.resizes.map(x => `${x.from} → ${x.to} (${esc(x.why)})`).join('; ')}</div>` : ''}
        ${c.size > t.jobSize ? '<div class="small muted">The job is bigger than the patron described: the crew may reopen the pay (one HR-19 haggling check).</div>' : ''}</div></div>
      ${open ? `<div class="row wrap"><button data-ms="bump" data-d="1" title="An obstacle overcome">+1</button><button data-ms="bump" data-d="2" title="Overcome with an Exceptional Success">+2</button><button data-ms="bump" data-d="-1" title="A setback">−1</button>
        <button class="ghost" data-ms="resize">Resize…</button><button class="${band?.due ? 'primary' : ''}" data-ms="finish" ${band ? '' : 'disabled'}>Finishing roll…</button></div>` : ''}`
      : open ? '<div class="row wrap"><button class="ghost" data-ms="addclock">Add a clock</button></div>' : ''}
    <div class="row wrap"><button class="ghost" data-ms="pay">Pay received…</button>${open ? '<button class="ghost" data-ms="achieve">Achieved</button><button class="ghost" data-ms="fail">Failed</button>' : '<button class="ghost" data-ms="reopen">Reopen</button>'}
      <button class="ghost" data-ms="edit">Edit…</button><button class="ghost" data-ms="del">Remove</button></div>
  </article>`;
}

export function html() {
  if (!enabled()) return '<section class="card"><p class="small muted">The mission tracker is off (Campaign settings, house rules HR-17 to HR-19).</p></section>';
  const a = MS.adventure(); const ts = MS.threads();
  const open = ts.filter(t => t.status === 'open'), closed = ts.filter(t => t.status !== 'open');
  return `<section class="card">
    <h2>Adventure <span class="hint">Mythic GM Emulator, house rule HR-17</span></h2>
    <div class="row wrap"><input id="ms-adv-name" class="name-input small-title" value="${esc(a.name)}" placeholder="Name of the adventure (optional)" aria-label="Adventure name"></div>
    <div class="row wrap" style="align-items:center"><span>Chaos Factor</span><button class="ghost" data-ms="chaos" data-d="-1" ${a.chaos <= MS.CHAOS_MIN ? 'disabled' : ''} aria-label="Chaos Factor down">−1</button><span class="big-num" id="ms-chaos">${a.chaos}</span><button class="ghost" data-ms="chaos" data-d="1" ${a.chaos >= MS.CHAOS_MAX ? 'disabled' : ''} aria-label="Chaos Factor up">+1</button>
      <button class="ghost" data-ms="newadv">New adventure…</button></div>
    <p class="small muted">At the end of each scene: +1 if it was out of the Travellers’ control, −1 if they were in control (1-9, start 5).${a.started ? ` Started ${esc(stampStr(a.started))}.` : ''} Ask the Fate Chart, check scenes and roll random events on the Oracle view; the referee’s hidden rolls and twists stay in the referee’s roll log (roll.py).</p>
  </section>
  <section class="card">
    <h2>Threads <span class="hint">${open.length} open</span></h2>
    <div class="row wrap"><button class="primary" data-ms="new">New thread…</button></div>
  </section>
  ${open.map(threadHTML).join('') || '<section class="card"><p class="small muted">No open threads.</p></section>'}
  ${closed.length ? `<details class="card"><summary>${closed.length} closed thread${closed.length === 1 ? '' : 's'}</summary>${closed.map(threadHTML).join('')}</details>` : ''}
  <section class="card">
    <h2>Characters <span class="hint">NPCs and groups in this adventure</span></h2>
    <ul class="ms-chars">${(a.characters || []).map(c => `<li data-char="${esc(c.id)}"><b>${esc(c.name)}</b> <span class="muted small">${c.kind === 'group' ? 'group' : 'NPC'}${MS.contactOf(c.patron) ? `, ${esc(MS.contactOf(c.patron).owner)}’s contact` : ''}</span>${c.note ? ` · ${esc(c.note)}` : ''} <button class="icon" data-ms="editchar" aria-label="Edit ${esc(c.name)}">✎</button><button class="icon" data-ms="delchar" aria-label="Remove ${esc(c.name)}">×</button></li>`).join('') || '<li class="muted small">Nobody yet.</li>'}</ul>
    <div class="row wrap"><button class="ghost" data-ms="addchar">Add a character…</button></div>
  </section>`;
}

export function change(e) {
  if (e.target.id === 'ms-adv-name') { MS.setAdventureName(e.target.value); return true; }
  return false;
}

export async function click(e, rerender) {
  const b = e.target.closest('[data-ms]'); if (!b) return false;
  const a = b.dataset.ms; const tid = b.closest('[data-thread]')?.dataset.thread; const cid = b.closest('[data-char]')?.dataset.char;
  if (a === 'chaos') MS.bumpChaos(+b.dataset.d, 'end of scene');
  if (a === 'newadv') { if (await confirmBox('Start a new adventure? The Chaos Factor goes back to 5 and the Characters list is emptied. Threads are kept.', 'New adventure')) MS.newAdventure(''); }
  if (a === 'new') { threadDialog(null, rerender); return true; }
  if (a === 'edit') { threadDialog(tid, rerender); return true; }
  if (a === 'del') { if (await confirmBox('Remove this thread? Its log entries stay.', 'Remove')) MS.removeThread(tid); }
  if (a === 'bump') MS.bump(tid, +b.dataset.d);
  if (a === 'addclock') MS.addClock(tid);
  if (a === 'resize') { resizeDialog(tid, rerender); return true; }
  if (a === 'finish') { finishDialog(tid, rerender); return true; }
  if (a === 'achieve') MS.setStatus(tid, 'achieved');
  if (a === 'fail') MS.setStatus(tid, 'failed');
  if (a === 'reopen') MS.setStatus(tid, 'open');
  if (a === 'pay') { payDialog(tid, rerender); return true; }
  if (a === 'addchar') { charDialog(null, rerender); return true; }
  if (a === 'editchar') { charDialog(cid, rerender); return true; }
  if (a === 'delchar') MS.removeCharacter(cid);
  rerender(); return true;
}

const contactOptions = cur => `<option value="">Not a contact (type the name)</option>${MS.allContacts().map(c => opt(`${c.charId}|${c.contactId}`, cur ? `${cur.charId}|${cur.contactId}` : '', `${c.name} (${c.owner}’s ${c.kind || 'contact'})`)).join('')}`;
const readContact = v => { if (!v) return null; const [charId, contactId] = v.split('|'); return { charId, contactId }; };

export function threadDialog(id, rerender) {
  const t = id ? MS.getThread(id) : MS.blankThread();
  const m = modal(id ? `Edit thread: ${t.title}` : 'New thread', `
    <div class="grid2">
      <label>Title<input id="th-title" value="${esc(id ? t.title : '')}" placeholder="What the job or goal is"></label>
      <label>Kind<select id="th-kind">${Object.entries(MS.KIND_NAMES).map(([k, n]) => opt(k, t.kind, n)).join('')}</select></label>
      <label>Patron (a contact)<select id="th-contact">${contactOptions(t.patron)}</select></label>
      <label>Patron's name<input id="th-patron" value="${esc(t.patronName)}" placeholder="Optional"></label>
      <label>Job size (HR-19)<select id="th-size">${MS.SIZES.map(s => opt(s, t.jobSize, `${s}: ${MS.SIZE_NAMES[s]}`)).join('')}</select></label>
      <label>Agreed pay (Cr)<input id="th-pay" type="number" min="0" value="${esc(+t.pay?.agreed || 0)}"></label>
      <label>Deadline year<input id="th-dy" type="number" value="${esc(t.deadline?.year ?? '')}" placeholder="None"></label>
      <label>Deadline day<input id="th-dd" type="number" min="1" max="365" value="${esc(t.deadline?.day ?? '')}" placeholder="None"></label>
    </div>
    <fieldset><legend>HR-19 offer</legend>
      <label class="check"><input type="checkbox" id="th-ill"> Illegal where it happens, or plainly lethal (×2)</label>
      <label class="check"><input type="checkbox" id="th-wea"> Wealthy or powerful patron (×2)</label>
      <label class="check"><input type="checkbox" id="th-dir"> Patron in dire need (×½)</label>
      <div class="row wrap"><span>Offer <b id="th-offer"></b> for the crew (Cr500 × size)</span><button type="button" class="ghost" id="th-use">Use this</button></div>
      <p class="small muted">760 Patrons’ figure, the haggling check and favours are the referee’s; the agreed pay stays editable.</p></fieldset>
    <label>Notes<textarea id="th-notes" rows="3" placeholder="What the Travellers know (the hidden twist stays in the referee’s roll log)">${esc(t.notes)}</textarea></label>
    <p class="small neg" id="th-err"></p>
    <div class="row end"><button class="primary" id="th-ok">${id ? 'Save' : 'Add'}</button></div>`, { wide: true });
  const f = m.el;
  const offer = () => MS.offer(+$('#th-size', f).value, { illegal: $('#th-ill', f).checked, wealthy: $('#th-wea', f).checked, dire: $('#th-dir', f).checked });
  const draw = () => { $('#th-offer', f).textContent = cr(offer()); };
  f.addEventListener('change', draw); draw();
  $('#th-use', f).onclick = () => { $('#th-pay', f).value = offer(); };
  $('#th-ok', f).onclick = () => {
    const title = $('#th-title', f).value.trim(); if (!title) { $('#th-err', f).textContent = 'Give the thread a title.'; return; }
    const y = $('#th-dy', f).value, d = $('#th-dd', f).value;
    const deadline = y !== '' && d !== '' ? { year: +y, day: Math.max(1, Math.min(365, +d)), hour: 23 } : null;
    const patron = readContact($('#th-contact', f).value);
    const patronName = $('#th-patron', f).value.trim() || MS.contactOf(patron)?.name || '';
    const fields = { title, kind: $('#th-kind', f).value, patron, patronName, jobSize: +$('#th-size', f).value, deadline, notes: $('#th-notes', f).value };
    if (id) MS.editThread(id, { ...fields, agreed: +$('#th-pay', f).value || 0 });
    else MS.addThread({ ...fields, clock: fields.kind === 'mission' ? { size: fields.jobSize, filled: 0 } : null, pay: { agreed: Math.max(0, Math.round(+$('#th-pay', f).value || 0)), paid: 0 } });
    m.close(); rerender();
  };
  return m;
}

export function resizeDialog(id, rerender) {
  const t = MS.getThread(id); if (!t?.clock) return null;
  const c = t.clock;
  const m = modal(`Resize the clock: ${t.title}`, `
    <p class="small">Now ${c.filled} / ${c.size}. One step is 2 segments; filled segments stay filled (HR-18 point 7).</p>
    <label>Why<input id="rz-why" placeholder="The twist, revelation or random event that changed the job"></label>
    <p class="small neg" id="rz-err"></p>
    <div class="row wrap"><button id="rz-down" ${MS.canResize(c, -1) ? '' : 'disabled'}>Smaller (${c.size} → ${c.size - 2})</button>
      <button id="rz-up" ${MS.canResize(c, 1) ? '' : 'disabled'}>Bigger (${c.size} → ${c.size + 2})</button></div>
    ${MS.canResize(c, 1) ? '' : '<p class="small muted">A clock can’t grow past 12: a job that outgrows it splits off a new thread with a clock of its own.</p>'}`);
  const go = dir => { const r = MS.resize(id, dir, $('#rz-why', m.el).value); if (!r.ok) { $('#rz-err', m.el).textContent = r.error; return; } if (r.repay) toast('The job grew: the crew may reopen the pay'); m.close(); rerender(); };
  $('#rz-up', m.el).onclick = () => go(1); $('#rz-down', m.el).onclick = () => go(-1);
  return m;
}

// Who rolls, then the task-check dialog with Boon or Bane set (§3.3)
export function finishDialog(id, rerender) {
  const t = MS.getThread(id); const band = MS.finishBand(t?.clock); if (!band) { toast('The clock is under half full'); return null; }
  const s = ship(); const crewIds = new Set((s?.crew || []).map(c => c.charId).filter(Boolean));
  const chars = store.all('chars').filter(c => c.creation?.status !== 'draft').sort((a, b) => (crewIds.has(b.id) - crewIds.has(a.id)) || String(a.name).localeCompare(String(b.name)));
  const m = modal(`Finishing roll: ${t.title}`, `
    <p class="small">Clock ${t.clock.filled} / ${t.clock.size}: <b>${esc(band.label)}</b>. Roll the skill the final move calls for, at the difficulty the referee names.</p>
    <label>Who makes it<select id="fr-who">${chars.map(c => opt(c.id, '', c.name)).join('')}<option value="">Nobody listed (an average person)</option></select></label>
    <div class="row end"><button class="primary" id="fr-ok">Open the task check</button></div>`);
  $('#fr-ok', m.el).onclick = () => {
    const ch = store.get('chars', $('#fr-who', m.el).value) || null; m.close();
    let done = false, rm = null;
    rm = openRoll({ title: `Finishing roll: ${t.title}`, ch: ch ? effective(store.thaw(ch)) : null, boonBane: band.bb,
      after: r => {
        if (done) return; done = true;
        const res = MS.applyFinish(id, r, ch?.name || '');
        const out = rm && $('#rf-out', rm.el);
        if (out && res) out.insertAdjacentHTML('beforeend', `<p class="small"><b>${res.result === 'achieved' ? 'Achieved.' : res.result === 'cost' ? 'Achieved, at a cost.' : res.result === 'failed' ? 'The mission fails.' : 'Setback.'}</b> ${esc(res.text)}</p>`);
        const btn = rm && rm.el.querySelector('#rf button[type=submit]'); if (btn) { btn.disabled = true; btn.textContent = 'Applied to the clock'; }
        rerender();
      } });
  };
  return m;
}

export function payDialog(id, rerender) {
  const t = MS.getThread(id); if (!t) return null; const s = ship();
  const m = modal(`Pay received: ${t.title}`, `
    <p class="small">Agreed ${cr(t.pay?.agreed)}, received so far ${cr(t.pay?.paid)}. Half on acceptance, half on completion, unless the patron’s terms say otherwise (HR-19 point 6).</p>
    <label>Amount (Cr)<input id="py-amt" type="number" value="${MS.nextPayment(t)}"></label>
    ${s ? `<label class="check"><input type="checkbox" id="py-ship" checked> Into ${esc(s.name)}’s funds</label>` : '<p class="small muted">No ship: the pay is recorded on the thread only.</p>'}
    <div class="row end"><button class="primary" id="py-ok">Record</button></div>`);
  $('#py-ok', m.el).onclick = () => {
    const amt = +$('#py-amt', m.el).value || 0; if (!amt) { toast('Enter an amount'); return; }
    const into = s && $('#py-ship', m.el)?.checked;
    MS.receivePay(id, amt, into ? { ship: s, addLedger } : {}); if (into) saveShip(s);
    m.close(); rerender();
  };
  return m;
}

export function charDialog(id, rerender) {
  const c = id ? (MS.adventure().characters || []).find(x => x.id === id) : { name: '', kind: 'npc', note: '', patron: null };
  if (!c) return null;
  const m = modal(id ? `Edit ${c.name}` : 'Add a character', `
    <div class="grid2"><label>Name<input id="mc-name" value="${esc(c.name)}"></label>
      <label>Kind<select id="mc-kind">${opt('npc', c.kind, 'NPC')}${opt('group', c.kind, 'Group or faction')}</select></label></div>
    <label>Contact<select id="mc-contact">${contactOptions(c.patron)}</select></label>
    <label>Note<input id="mc-note" value="${esc(c.note)}" placeholder="Who they are in this adventure"></label>
    <div class="row end"><button class="primary" id="mc-ok">${id ? 'Save' : 'Add'}</button></div>`);
  $('#mc-ok', m.el).onclick = () => {
    const patron = readContact($('#mc-contact', m.el).value);
    const name = $('#mc-name', m.el).value.trim() || MS.contactOf(patron)?.name || ''; if (!name) { toast('Give a name'); return; }
    const fields = { name, kind: $('#mc-kind', m.el).value, note: $('#mc-note', m.el).value.trim(), patron };
    if (id) MS.editCharacter(id, fields); else MS.addCharacter(fields);
    m.close(); rerender();
  };
  return m;
}
