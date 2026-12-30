// The Missions tab of the Log view and its dialogs (house rules HR-17 to HR-19; app/docs/25-missions.md §3).
// Rules and records are in missions.js.
import * as store from './store.js';
import * as MS from './missions.js';
import { $, esc, cr, modal, toast, confirmBox, openRoll } from './ui.js';
import { now, on } from './campaign.js';
import { stampStr } from './travel.js';
import { effective } from './crew.js';
import { currentShipId, addLedger } from './ship.js';
import * as SB from './sheet-ui.js';

export const enabled = () => on('missions');
// Option B: the open menu or drawer. It uses data-ms attributes (not data-drawer), because the Log tab shows this beside the log, which has drawers of its own.
const ui = { drawer: null };
const own = h => h.replace(/data-drawer-close(="")?/g, 'data-ms="close"');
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

const bar = c => `<div class="b-clockbar" role="img" aria-label="Clock ${c.filled} of ${c.size}">${Array.from({ length: c.size }, (_, i) => `<span class="${i < c.filled ? 'on' : ''}"></span>`).join('')}</div>`;
function threadSub(t) {
  return [`${MS.KIND_NAMES[t.kind] || t.kind}${t.kind === 'mission' ? ` · job size ${t.jobSize}` : ''}`, patronLabel(t) && `for ${patronLabel(t)}`,
    t.pay?.agreed ? `${cr(t.pay.agreed)} agreed${t.pay.paid ? `, ${cr(t.pay.paid)} received` : ''}` : t.pay?.paid ? `${cr(t.pay.paid)} received` : '',
    t.deadline && `due ${stampStr(t.deadline)}`, !t.clock && 'no clock'].filter(Boolean).map(esc).join(' · ');
}
function threadHTML(t) {
  const c = t.clock, band = c ? MS.finishBand(c) : null, open = t.status === 'open';
  const late = MS.overdue(t);
  return `<section class="b-blk ms-thread" data-thread="${esc(t.id)}">
    <div class="b-bh" style="align-items:flex-start"><div><b style="font-size:16px">${esc(t.title)}</b>${open ? '' : ` <span class="tag ${t.status === 'achieved' ? 'ok' : 'red'}">${esc(MS.STATUS_NAMES[t.status])}</span>`}${late ? ' <span class="tag warn">Overdue</span>' : ''}
      <div class="b-sub">${threadSub(t)}</div>${t.notes ? `<div class="b-sub" style="font-size:12px">${esc(t.notes)}</div>` : ''}</div>
      <button class="b-pen" data-ms="open" data-k="thread:${esc(t.id)}" aria-label="Thread actions" style="font-size:20px">⋯</button></div>
    ${c ? `<div class="b-clockrow">${bar(c)}<span class="b-sub">${c.filled} of ${c.size}</span></div>
      <div class="b-sub" style="font-size:12px">Finishing roll: <b class="ms-band">${band ? esc(band.label) : 'not yet (under half full)'}</b>${c.size > t.jobSize ? ' · the job is bigger than described: the crew may reopen the pay (HR-19)' : ''}</div>` : ''}
    ${open ? `<div class="b-orrow">${c ? `<button data-ms="bump" data-d="1" title="An obstacle overcome">+1</button><button data-ms="bump" data-d="2" title="Overcome with an Exceptional Success">+2</button>
        <button class="${band?.due ? 'primary' : ''}" data-ms="finish" ${band ? '' : 'disabled'}>Finishing roll…</button><button data-ms="pay">Pay…</button>`
      : '<button data-ms="addclock">Add a clock</button><button data-ms="achieve">Achieved</button><button data-ms="fail">Failed</button>'}</div>`
      : '<div class="b-orrow"><button data-ms="reopen">Reopen</button><button data-ms="pay">Pay…</button></div>'}
  </section>`;
}

function overlay(a, open, closed) {
  const d = ui.drawer; if (!d) return '';
  if (d.startsWith('thread:')) {
    const t = MS.getThread(d.slice(7)); if (!t) { ui.drawer = null; return ''; }
    const at = k => `data-ms="${k}" data-thread="${esc(t.id)}"`; const o = t.status === 'open';
    return own(SB.menu(t.title, [
      ...(o && t.clock ? ['Clock', ['−1', 'A setback', `${at('bump')} data-d="-1"`], ['Resize…', `Now ${t.clock.size} segments`, at('resize')]] : []),
      'Thread', ['Pay received…', '', at('pay')], ...(o ? [['Achieved', '', at('achieve')], ['Failed', '', at('fail')]] : [['Reopen', '', at('reopen')]]),
      ['Edit…', 'Title, kind, patron, job size, pay, deadline, notes', at('edit')], ['Remove', 'Its log entries stay', at('del'), { danger: true }]]));
  }
  if (d.startsWith('char:')) {
    const c = (a.characters || []).find(x => x.id === d.slice(5)); if (!c) { ui.drawer = null; return ''; }
    const at = k => `data-ms="${k}" data-char="${esc(c.id)}"`;
    return own(SB.menu(c.name, [['Edit…', '', at('editchar')], ['Remove', '', at('delchar'), { danger: true }]], c.note ? esc(c.note) : ''));
  }
  if (d === 'closed') return own(SB.drawer(`Closed threads · ${closed.length}`, closed.map(threadHTML).join('') || '<p class="muted">None.</p>', { wide: true }));
  if (d === 'adv') return own(SB.drawer('Adventure', `<label>Name of the adventure<input id="ms-adv-name" value="${esc(a.name)}" placeholder="Optional"></label>
    <p class="small muted">${a.started ? `Started ${esc(stampStr(a.started))}. ` : ''}At the end of each scene: +1 Chaos if it was out of the Travellers’ control, −1 if they were in control (1-9, start 5). Ask the Fate Chart, check scenes and roll random events on the Oracle view; the referee’s hidden rolls and twists stay in the referee’s roll log (roll.py).</p>
    <button data-ms="newadv">New adventure…</button>`));
  ui.drawer = null; return '';
}

export function html() {
  if (!enabled()) return SB.blk('', '<p class="small muted" style="margin:0">The mission tracker is off (Campaign settings, house rules HR-17 to HR-19).</p>');
  const a = MS.adventure(); const ts = MS.threads();
  const open = ts.filter(t => t.status === 'open'), closed = ts.filter(t => t.status !== 'open');
  const chars = a.characters || [];
  return `<div class="b-sheet b-missions">
    <div class="b-head" style="align-items:flex-start"><div><span class="b-lbl"><span class="b-ph">Adventure</span><span class="b-dk">Missions · adventure</span></span>
      <h1 class="b-title b-advname ${a.name ? '' : 'none'}">${esc(a.name || 'Name the adventure')} <button class="b-pen" data-ms="open" data-k="adv" aria-label="Edit the adventure">${SB.PEN}</button></h1>
      <div class="b-sub">${a.started ? `started ${esc(stampStr(a.started))}` : 'Mythic GM Emulator, HR-17'}</div></div>
      <div class="b-blk b-chaos"><span class="b-lbl">Chaos</span><button data-ms="chaos" data-d="-1" ${a.chaos <= MS.CHAOS_MIN ? 'disabled' : ''} aria-label="Chaos Factor down">−</button><b id="ms-chaos">${a.chaos}</b><button data-ms="chaos" data-d="1" ${a.chaos >= MS.CHAOS_MAX ? 'disabled' : ''} aria-label="Chaos Factor up">+</button></div></div>
    <div class="b-bh"><h3 class="b-lbl">Threads · ${open.length} open${closed.length ? ` · ${closed.length} closed` : ''}</h3><button class="primary" data-ms="new">New thread…</button></div>
    ${open.map(threadHTML).join('') || SB.blk('', '<p class="b-sub" style="margin:0">No open threads.</p>')}
    <section class="b-blk" style="gap:0"><div class="b-bh" style="border-bottom:1px solid var(--line);min-height:40px"><h3 class="b-lbl">Characters · NPCs and groups</h3><button class="b-pen word" data-ms="addchar">+ Add</button></div>
      ${chars.map(c => `<button class="b-lr" style="padding:0" data-ms="open" data-k="char:${esc(c.id)}"><span><b>${esc(c.name)}</b> <span class="b-sub">${c.kind === 'group' ? 'group' : 'NPC'}${MS.contactOf(c.patron) ? ` · ${esc(MS.contactOf(c.patron).owner)}’s contact` : ''}${c.note ? ` · ${esc(c.note)}` : ''}</span></span><span class="b-sub">›</span></button>`).join('') || '<p class="b-sub" style="margin:8px 0 0">Nobody yet.</p>'}</section>
    <div class="b-list">${SB.row('Closed threads', String(closed.length), 'data-ms="open" data-k="closed"')}${SB.row('New adventure…', '', 'data-ms="newadv"')}</div>
  </div>${overlay(a, open, closed)}`;
}

export function change(e) {
  if (e.target.id === 'ms-adv-name') { MS.setAdventureName(e.target.value); return true; }
  return false;
}

export async function click(e, rerender) {
  const b = e.target.closest('[data-ms]'); if (!b) return false;
  const a = b.dataset.ms; const tid = b.closest('[data-thread]')?.dataset.thread; const cid = b.closest('[data-char]')?.dataset.char;
  if (a === 'open') { ui.drawer = b.dataset.k; rerender(); SB.focusDrawer(); return true; }
  if (a === 'close') { ui.drawer = null; rerender(); return true; }
  if (b.closest('.b-menu')) ui.drawer = null;
  if (a === 'del' || a === 'delchar' || a === 'newadv') ui.drawer = null;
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
