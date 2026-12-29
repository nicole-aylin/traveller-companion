// The character creation wizard's screens (app/docs/21-character-creation.md), shown on the Crew tab in
// place of the sheet while a character is a draft (`creation.status === 'draft'`, state in `wiz`).
// Rules are chargen.js; tables careers.js.
import * as store from './store.js';
import * as G from './chargen.js';
import * as K from './careers.js';
import { SKILLS, parseUWP, tradeCodes } from './rules.js';
import { esc, sgn, cr, logRoll, toast, confirmBox } from './ui.js';
import { nameBtn } from './names-ui.js';
import { opts as campOpts } from './campaign.js';
import * as C from './companion.js';
import { charDM } from './rules.js';
import * as LF from './looks-family.js';

export const isDraft = ch => ch?.creation?.status === 'draft';
export function newDraftRecord() {
  const g = G.newDraft();
  return { name: 'New Traveller (wizard)', species: 'Human', ancestry: '', age: 18, chars: { ...g.ch.chars }, skills: [], creation: { status: 'draft', startedAt: Date.now() }, wiz: g };
}
const ALL_STEPS = [['identity', 'Identity'], ['chars', 'Characteristics'], ['family', 'Family'], ['home', 'Homeworld'], ['looks', 'Appearance'], ['terms', 'Careers'], ['muster', 'Mustering out'], ['finish', 'Finish']];
// Family (SPICA CB3) comes before the homeworld so its skills count against the background allowance; appearance after it, so the homeworld Size is known
const steps = g => ALL_STEPS.filter(([k]) => !(k === 'family' && g.opts.spicaFamily === false) && !(k === 'looks' && g.opts.spicaPhysical === false));
const num = g => steps(g).findIndex(x => x[0] === g.step) + 1;
const nextName = g => { const st = steps(g); const i = st.findIndex(x => x[0] === g.step); return (st[i + 1]?.[1] || '').toLowerCase(); };
const opt = (v, cur, l) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`;
const btn = (attrs, label, cls = '') => `<button class="${cls}" ${attrs}>${label}</button>`;
const lastLog = (g, n = 1) => g.log.slice(-n).map(l => esc(l.label)).join('<br>');

// ---------- the page ----------
export function html(rec) {
  const g = rec.wiz; const STEPS = steps(g); const i = STEPS.findIndex(s => s[0] === g.step);
  return `<section class="card wz">
    <div class="row wrap between"><h2>Character creation wizard</h2><span class="small muted">Core Rulebook p.8–57${g.opts.spicaPhysical !== false || g.opts.spicaFamily !== false ? ', SPICA Career Book 3 p.11–17' : ''} · draft saved as you go</span></div>
    <ol class="wz-steps">${STEPS.map(([k, n], j) => `<li class="${j === i ? 'on' : j < i ? 'done' : ''}">${n}</li>`).join('')}</ol>
    <div class="wz-grid"><div class="wz-main">${screen(g)}</div><aside class="wz-side">${side(g)}</aside></div>
    <div class="row end"><button class="danger ghost" data-wz="discard">Discard draft</button></div>
  </section>`;
}
function side(g) {
  const ch = g.ch; const upp = K.CHAR_KEYS.map(k => `<span title="${k} DM ${sgn(charDM(ch.chars[k]))}">${k} <b>${ch.chars[k]}</b></span>`).join(' ');
  const sk = ch.skills.filter(s => !(s.level === 0 && ch.skills.some(x => x.name === s.name && x.spec && x.level > 0)));
  return `<h3>${esc(ch.name || 'Unnamed')}</h3><p class="small">${upp}</p>
    <p class="small">Age ${g.age} · terms ${G.totalTerms(g)}${g.cur ? ` · ${esc(G.career(g.cur).name)} rank ${G.rec(g, g.cur).rank}${G.rec(g, g.cur).officer ? ' (officer)' : ''}` : ''}</p>
    <p class="small"><b>Skills</b> (${G.totalLevels(ch)} levels of ${G.levelCap(ch)}): ${sk.map(s => esc(G.label(s.name, s.spec)) + ' ' + s.level).join(', ') || '–'}</p>
    <p class="small"><b>Connections:</b> ${['ally', 'contact', 'rival', 'enemy', 'rivalOrEnemy'].map(k => [k, g.conns.filter(c => c.kind === k).length]).filter(x => x[1]).map(([k, n]) => `${n} ${k === 'rivalOrEnemy' ? 'rival or enemy' : k}`).join(', ') || '–'}</p>
    ${g.cash || g.shares || g.gear.length ? `<p class="small"><b>Benefits:</b> ${[g.cash ? cr(g.cash) : '', g.shares ? `${g.shares} Ship Shares` : '', ...g.gear].filter(Boolean).map(esc).join(', ')}</p>` : ''}
    ${g.debt ? `<p class="small neg">Debt ${cr(g.debt)}</p>` : ''}
    ${g.phys?.height ? `<p class="small"><b>Looks:</b> ${esc(LF.looksLine(g.phys))}</p>` : ''}
    ${g.family?.structure ? `<p class="small"><b>Family:</b> ${esc(LF.familyLine(g))}</p>` : ''}
    <details class="small"><summary>Roll log (${g.log.length})</summary><ol class="wz-log">${g.log.slice(-40).reverse().map(l => `<li>${esc(l.label)}</li>`).join('')}</ol></details>`;
}
function screen(g) {
  switch (g.step) {
    case 'identity': return identity(g);
    case 'chars': return charsScreen(g);
    case 'family': return familyScreen(g);
    case 'home': return home(g);
    case 'looks': return looksScreen(g);
    case 'terms': return terms(g);
    case 'muster': return muster(g);
    case 'finish': return finish(g);
  }
  return '';
}

// ---------- step 1 ----------
function identity(g) {
  const ch = g.ch;
  return `<h3>${num(g)}. Who is this Traveller?</h3>
    <div class="grid2">
      <label>Name<div class="name-row"><input id="wz-name" data-wz-k="ch.name" value="${esc(ch.name)}">${nameBtn('npc', 'wz-name')}</div></label>
      <label>Species<select data-wz-k="ch.species">${opt('Human', ch.species, 'Human')}</select></label>
      <label>Ancestry<input data-wz-k="ch.ancestry" value="${esc(ch.ancestry)}" placeholder="e.g. Solomani, Vilani, mixed"></label>
      <label>Gender<input data-wz-k="ch.gender" value="${esc(ch.gender)}"></label>
      <label class="span2">Concept<input data-wz-k="ch.concept" value="${esc(ch.concept)}" placeholder="One line: what you want this Traveller to be"></label>
      <label>Player or NPC<select data-wz-k="ch.npc">${opt('false', String(!!ch.npc), 'Player character')}${opt('true', String(!!ch.npc), 'NPC')}</select></label>
    </div>
    <div class="row wrap"><label class="check"><input type="checkbox" data-wz-opt="spicaFamily" ${g.opts.spicaFamily !== false ? 'checked' : ''}> Family background (SPICA CB3 p.15–17)</label>
      <label class="check"><input type="checkbox" data-wz-opt="spicaPhysical" ${g.opts.spicaPhysical !== false ? 'checked' : ''}> Appearance and ageing looks (SPICA CB3 p.11–14)</label>
      <label class="check"><input type="checkbox" data-wz-opt="spicaLifeEvents" ${g.opts.spicaLifeEvents !== false ? 'checked' : ''}> SPICA Life Events (HR-12)</label>
      <label class="check"><input type="checkbox" data-wz-opt="spicaEvents" ${g.opts.spicaEvents !== false ? 'checked' : ''}> SPICA mishaps and events in linked assignments (HR-12)</label>
      <label class="check"><input type="checkbox" data-wz-opt="spicaInjury" ${g.opts.spicaInjury ? 'checked' : ''}> SPICA 2D Injury table (CB2 p.5)</label>
      <label class="check"><input type="checkbox" data-wz-opt="spicaAltBenefits" ${g.opts.spicaAltBenefits ? 'checked' : ''}> SPICA 2D mustering-out tables (CB3 p.4–10; don't mix with 1D in one crew)</label></div>
    <label class="inline">Dice <select data-wz-k="opts.rollMode">${opt('roll', g.opts.rollMode || 'roll', 'Roll: the app rolls')}${opt('enter', g.opts.rollMode || 'roll', 'Enter: I roll real dice and type the results')}${opt('choose', g.opts.rollMode || 'roll', 'Choose: pick appearance and family by hand')}</select></label>
    <div class="row end">${btn('data-wz="next"', 'Next: characteristics', 'primary')}</div>`;
}
// ---------- step 2 ----------
function charsScreen(g) {
  const ch = g.ch; const assign = g.opts.order === 'assign';
  const pool = g.rolled ? [...g.rolled] : null;
  return `<h3>${num(g)}. Characteristics (Core p.9)</h3>
    <div class="row wrap"><label class="inline">Order <select data-wz-k="opts.order">${opt('inOrder', g.opts.order, 'Roll in order, STR first')}${opt('assign', g.opts.order, 'Roll six, then assign')}</select></label>
      <label class="check"><input type="checkbox" data-wz-opt="seven" ${g.opts.seven ? 'checked' : ''}> Roll seven times, drop the lowest (HR-21)</label>
      ${btn('data-wz="rollchars"', g.rolled ? 'Roll again' : `Roll 2D ${g.opts.seven ? 'seven' : 'six'} times`, 'primary')}</div>
    ${g.rolled ? `<p class="small">Rolled: <b>${g.rolledAll ? g.rolledAll.all.map((n, i) => i === g.rolledAll.dropped ? `<s class="muted">${n}</s>` : n).join(', ') : g.rolled.join(', ')}</b>${g.rolledAll ? ' (lowest dropped)' : ''}${assign ? ' — assign each to a characteristic below.' : ''}</p>` : ''}
    <div class="wz-chars">${K.CHAR_KEYS.map(k => `<label>${k}<input type="number" min="1" max="15" data-wz-char="${k}" value="${esc(ch.chars[k])}"><span class="small muted">DM ${sgn(charDM(ch.chars[k]))}</span></label>`).join('')}</div>
    ${assign && pool ? `<p class="small muted">Assign by typing the rolled numbers into the boxes; the wizard checks they match the rolls.</p>` : ''}
    <p class="small muted">${G.socTitle(+ch.chars.SOC) ? `SOC ${ch.chars.SOC}: a possible title is ${G.socTitle(+ch.chars.SOC)} (Core p.11).` : ''} You can type scores by hand if you rolled real dice.</p>
    <div class="row end">${btn('data-wz="back"', 'Back', 'ghost')}${btn('data-wz="next"', `Next: ${nextName(g)}`, 'primary')}</div>`;
}
// ---------- step 5 (homeworld and background skills) ----------
function home(g) {
  const ch = g.ch; const systems = store.all('systems').filter(s => s.uwp).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const hw = ch.homeworld || {}; const u = parseUWP(hw.uwp); const codes = u ? tradeCodes(u) : [];
  const n = G.bgFree(g); const fs = g.famSkills || []; const over = fs.length > G.bgCount(g);
  return `<h3>${num(g)}. Homeworld and background skills (Core p.9–10)</h3>
    <div class="grid2">
      <label>From the map<select data-wz="pickworld">${opt('', hw.hex || '', '(type one below)')}${systems.map(s => opt(s.id, hw.hex || '', `${s.name || s.id} ${s.uwp}`)).join('')}</select></label>
      <label>Name<input data-wz-k="ch.homeworld.name" value="${esc(hw.name || '')}"></label>
      <label>UWP<input data-wz-k="ch.homeworld.uwp" value="${esc(hw.uwp || '')}" placeholder="e.g. C544754-8"></label>
      <div class="small muted">${codes.length ? 'Trade codes: ' + codes.join(' ') + '. Pick skills that fit the world (Core p.10).' : ''}</div>
    </div>
    <p>Background skills at level 0: <b>${G.bgCount(g)}</b> (3 + EDU DM ${sgn(G.dmOf(g, 'EDU'))})${fs.length ? `, ${fs.length} already from family events (SPICA CB3 p.17), so <b>${n}</b> to choose` : ''}.</p>
    ${fs.length ? `<p class="small">From family: ${fs.map((f, i) => `${esc(G.label(f.name, f.spec))} 0${over ? ' ' + btn(`data-wz="famdrop" data-i="${i}"`, 'Drop', 'ghost') : ''}`).join(', ')}${over ? ' <span class="neg">More than the allowance: drop some.</span>' : ''}</p>` : ''}
    <div class="chips wrap">${K.BACKGROUND.map(s => { const fam = fs.some(f => f.name === s); return `<label class="check"><input type="checkbox" data-wz-bg="${esc(s)}" ${g.bg.includes(s) || fam ? 'checked' : ''} ${fam ? 'disabled' : ''}> ${esc(s)}${fam ? ' (family)' : ''}</label>`; }).join('')}</div>
    <p class="small ${g.bg.length > n ? 'neg' : 'muted'}">${g.bg.length} of ${n} chosen.</p>
    <div class="row end">${btn('data-wz="back"', 'Back', 'ghost')}${btn('data-wz="next"', `Next: ${nextName(g)}`, 'primary')}</div>`;
}

// ---------- family background (SPICA CB3 p.15-17) ----------
const fam = g => LF.fam(g);
function famBlock(g, e) { const d = LF.EVENTS[e.d66]; return pushBlock(g, `${e.d66} ${d.name}`, { t: LF.eventText(e), fx: d.fx || [] }, { host: fam(g), family: true }); }
function rollFamEvents(g) { const F = fam(g); const n = LF.rollEventCount(g); F.rolledEvents = true; for (let i = 0; i < n; i++) { const e = LF.rollEvent(g); F.events.push(e); e.blockId = famBlock(g, e).id; } }
const chooseNote = g => g.opts.rollMode === 'choose' ? '<p class="small"><b>Choose mode:</b> set these by hand; rolling is optional (CB3 p.11).</p>' : '';
function familyScreen(g) {
  const F = fam(g); const v = LF.view(g);
  const parents = F.parents.length ? F.parents.map((p, i) => `${p.role}${p.away ? ' (did not raise you)' : ''}${v.parents[i].alive ? '' : ' <span class="muted">(dead by 18)</span>'}`).join(', ') : '';
  const gp = (F.grandparents || []).map(x => `${esc(F.parents[x.parent]?.role || '?')}'s side: ${v.grandAlive ? esc(LF.GRANDPARENTS[x.n]) : 'dead'}`).join('; ');
  const ev = F.events.map((e, i) => { const bk = F.blocks.find(x => x.id === e.blockId); const used = bk && Object.keys(bk.used).length; const cf = LF.conflict(g, e.d66, i);
    return `${bk ? blockHTML(g, bk) : ''}${cf ? `<p class="small neg">${esc(cf)}</p>` : ''}${used ? '' : `<div class="row wrap small">${btn(`data-wz="famreroll" data-i="${i}"`, 'Re-roll', 'ghost')}<select id="wz-famc-${i}">${LF.D66.map(d => opt(d, e.d66, `${d} ${LF.EVENTS[d].name}`)).join('')}</select>${btn(`data-wz="famchoose" data-i="${i}"`, 'Choose this instead', 'ghost')}</div>`}`; }).join('');
  return `<h3>${num(g)}. Family background (SPICA CB3 p.15–17)</h3>${chooseNote(g)}
    <p class="small muted">The family as it stands when you turn 18. Roll each part in order, or roll it all at once; you can pick the structure by hand.</p>
    <div class="row wrap">${btn('data-wz="famall"', 'Roll the whole family', 'primary')}</div>
    <ol class="wz-check">
      <li><b>Structure</b> (2D) ${btn('data-wz="famstruct"', F.structure ? 'Roll again' : 'Roll')} <select data-wz-fam="structure">${opt('', F.structure || '', '(choose)')}${Object.entries(LF.STRUCTURES).map(([k, n]) => opt(k, F.structure || '', n)).join('')}</select>
        ${F.structure ? `<div class="small">${esc(LF.STRUCTURES[F.structure])}${F.years ? `, together ${F.years} years` : ''}${F.partners ? `: your ${F.serialParent} has had ${F.partners} partners` : ''}. ${parents ? 'Parents: ' + parents + '.' : F.structure === 'orphan' ? 'You fended for yourself, or went through foster homes.' : ''}${v.step ? ' A step-parent.' : ''}</div>` : ''}</li>
      <li><b>Grandparents</b> (1D for each parent) ${F.parents.length ? btn('data-wz="famgp"', gp ? 'Roll again' : 'Roll') : '<span class="small muted">no parents to roll for</span>'}${gp ? `<div class="small">${gp}</div>` : ''}</li>
      <li><b>Siblings</b> (1D, then 1D for your place) ${btn('data-wz="famsib"', F.children ? 'Roll again' : 'Roll')}${F.children ? `<div class="small">${F.children === 1 ? 'An only child' : `${F.children} children; you are number ${F.position} by age`}${v.siblingsDead.length ? `; a ${v.siblingsDead.join(' and a ')} died${F.children === 1 ? ' (in infancy, or hidden from you)' : ''}` : ''}${v.twin ? '; and a twin you do not know about' : ''}.</div>` : ''}</li>
      <li><b>Extended family</b> (optional: 2D aunts and uncles, 1D cousins each, 1D nieces and nephews per sibling) ${btn('data-wz="famext"', F.aunts != null ? 'Roll again' : 'Roll')}${F.aunts != null ? `<div class="small">${F.aunts} aunts and uncles, ${F.cousins} cousins${F.children > 1 ? `, ${F.nieces} nieces and nephews` : ''}.</div>` : ''}</li>
      <li><b>Family events</b> (1D events, each d66) ${F.rolledEvents ? '' : btn('data-wz="famevents"', 'Roll')}
        <div class="small muted">Skills from these count against your background skills. If an event contradicts the family, re-roll it or choose another.</div>
        <div class="wz-blocks">${ev}</div></li>
    </ol>
    <div class="row end">${btn('data-wz="back"', 'Back', 'ghost')}${btn('data-wz="next"', `Next: ${nextName(g)}`, 'primary')}</div>`;
}
// ---------- appearance (SPICA CB3 p.11-14) ----------
function looksScreen(g) {
  const p = g.phys || {}; const size = LF.worldSize(g); const c = g.ch.chars;
  const inp = (k, v, type = 'text', cls = '') => `<input class="${cls}" type="${type}" data-wz-ph="${k}" value="${esc(v ?? '')}">`;
  const sel = (k, list, v) => `<select data-wz-ph="${k}">${opt('', v || '', '–')}${list.map(x => opt(x, v || '', x)).join('')}</select>`;
  const colours = ['Brown', 'Blue', 'Green', 'Hazel', 'Grey', 'Red', 'Violet'];
  return `<h3>${num(g)}. Appearance (SPICA CB3 p.11–14)</h3>${chooseNote(g)}
    <p class="small muted">As at 18. Roll, then change anything you like: the book allows choosing. Height ${LF.H_BASE(+c.STR)} cm from STR ${c.STR}; mass ${LF.M_BASE(+c.END)} kg from END ${c.END}, ${sgn(LF.M_DEX[Math.max(0, Math.min(15, +c.DEX))])} kg for DEX ${c.DEX}.
      ${size == null ? 'No homeworld Size known, so no world modifier.' : size <= 1 ? `Homeworld Size ${size}: +0, artificial gravity assumed (the referee may use Size 2's +10 cm for a low-tech world, R-8 Q5).` : `Homeworld Size ${size}: ${sgn(LF.sizeMod(size))} cm.`}</p>
    <div class="row wrap">${btn('data-wz="rolllooks"', p.height ? 'Roll again' : 'Roll appearance', 'primary')}</div>
    <div class="grid2">
      <label>Height (cm)${inp('height', p.height, 'number')}</label>
      <label>Mass (kg)${inp('mass', p.mass, 'number')}</label>
      <label>Skin tone${sel('skin', LF.SKIN, p.skin)}</label>
      <label>Hair${sel('hair', ['Black', 'Brown', 'Blonde', 'White'], p.hair)}</label>
      <label>Hair shade${inp('hairShade', p.hairShade)}</label>
      <label>Eye intensity${inp('eyeIntensity', p.eyeIntensity)}</label>
      <label>Left eye<input list="wz-eyes" data-wz-ph="eyeL" value="${esc(p.eyes?.[0] || '')}"></label>
      <label>Right eye<input list="wz-eyes" data-wz-ph="eyeR" value="${esc(p.eyes?.[1] || '')}"></label>
      <label class="span2">Distinguishing marks${inp('distinguishing', p.distinguishing)}</label>
    </div>
    <datalist id="wz-eyes">${colours.map(x => `<option value="${x}">`).join('')}</datalist>
    <div class="row wrap"><label class="check"><input type="checkbox" data-wz-ph="albinism" ${p.albinism ? 'checked' : ''}> Albinism</label>
      <label class="check"><input type="checkbox" data-wz-ph="genderOffset" ${p.genderOffset ? 'checked' : ''} ${p.height ? '' : 'disabled'}> Female height and mass (−10 cm, −4 kg; optional, CB3 p.12)</label></div>
    ${p.height ? `<p class="small">${esc(LF.looksLine(p))}.${p.heterochromia ? ' Heterochromia: each eye a different colour.' : ''} Blonde includes red and ginger; pick the shade.</p>` : ''}
    ${g.opts.spicaPhysical !== false ? '<p class="small muted">Through your careers, height and mass change with age (CB3 p.13–14): −5 cm at the end of terms 6, 8, 10…; +4 kg a term to term 8 (none in an active career to term 5), −4 kg from term 10; each physical skill at 1+ takes 1 kg off.</p>' : ''}
    <div class="row end">${btn('data-wz="back"', 'Back', 'ghost')}${btn('data-wz="next"', `Next: ${nextName(g)}`, 'primary')}</div>`;
}

// ---------- step 7-8: terms ----------
function terms(g) {
  const past = g.terms.map(t => `<li>Term ${t.n} (age ${t.ageAtEnd - 4}–${t.ageAtEnd}): ${t.kind === 'career' ? `${esc(G.career(t.career).name)}, ${esc(G.career(t.career).assign[t.assign]?.name || '')}${t.survived === false ? ' · mishap' : ''}${t.advanced ? ' · promoted' : ''}${t.commissioned ? ' · commissioned' : ''}` : (t.kind === 'uni' ? 'University' : 'Military academy') + (t.graduated ? (t.honours ? ' · graduated with honours' : ' · graduated') : ' · did not graduate')}</li>`).join('');
  return `<h3>${num(g)}. Careers (Core p.16–20)</h3>
    ${past ? `<ol class="small">${past}</ol>` : ''}
    ${g.term ? termScreen(g) : startScreen(g)}`;
}
function startScreen(g) {
  const n = G.totalTerms(g) + 1; const cur = g.cur ? G.rec(g, g.cur) : null; const out = [];
  if (g.forced?.career) {
    const c = G.career(g.forced.career);
    out.push(`<p class="warn-box small">This term you must enter the <b>${esc(c.name)}</b> career${g.forced.auto ? ' (no qualification roll)' : ''}.</p>
      <div class="row wrap"><label class="inline">Assignment <select id="wz-fa">${Object.entries(c.assign).map(([id, a]) => opt(id, g.forced.aid || '', a.name)).join('')}</select></label>${btn('data-wz="forced"', `Begin term ${n}`, 'primary')}</div>`);
    return out.join('');
  }
  if (g.forced?.draft) return `<p class="warn-box small">You are drafted this term (Core p.19).</p>${btn('data-wz="draft"', 'Roll the Draft', 'primary')}`;
  if (g.pendingFail) {
    return `<p class="warn-box small">You failed to qualify. Submit to the Draft${g.drafted ? ' (you have already been drafted once, Core p.19)' : ''} or spend the term as a Drifter.</p>
      <div class="row wrap">${g.drafted ? '' : btn('data-wz="draft"', 'The Draft', 'primary')}${btn('data-wz="todrifter"', 'Drifter')}</div>`;
  }
  if (cur && !cur.left) {
    const c = G.career(g.cur);
    const canChange = !c.newCareerPerAssign && Object.keys(c.assign).length > 1 && !c.prison;
    out.push(`<p>Continuing as <b>${esc(c.name)}</b>, ${esc(c.assign[cur.assign].name)}, rank ${cur.rank}${cur.parole ? ` · Parole Threshold ${cur.parole}` : ''}.</p>
      <div class="row wrap">${btn('data-wz="continue"', `Begin term ${n}`, 'primary')}
      ${canChange ? `<select id="wz-chg">${Object.entries(c.assign).filter(([id]) => id !== cur.assign).map(([id, a]) => opt(id, '', a.name)).join('')}</select>${btn('data-wz="chgassign"', 'Change assignment (qualification roll; Core p.20)')}` : ''}
      ${c.prison ? '' : btn('data-wz="quit"', 'Leave the career', 'ghost')}</div>`);
    return out.join('');
  }
  // a new career, or education
  const left = cur?.left; const lastCid = g.cur;
  const list = K.careerList().filter(c => !(left && c.id === lastCid && !c.qual.auto)).map(c => {
    const opts = Object.entries(c.assign).map(([id, a]) => {
      const q = G.qualInfo(g, c.id, id);
      const p = q.auto ? 100 : q.impossible ? 0 : G.chance(q.target, q.dm);
      return `<option value="${c.id}:${id}">${esc(c.name)}: ${esc(a.name)}${c.house || a.house ? ' (house)' : ''} — ${q.auto ? 'automatic' : q.impossible ? 'cannot qualify' : `${q.stat} ${q.target}+ DM ${sgn(q.dm)}, ${p}%`}</option>`;
    }).join('');
    return opts;
  }).join('');
  const eduOK = n <= 3 && !g.edu && !G.careerTerms(g);
  return `${left || G.totalTerms(g) ? '' : '<p class="small">Choose a career, or pre-career education first.</p>'}
    <div class="row wrap"><select id="wz-career">${list}</select>${btn('data-wz="qualify"', `Try to qualify (term ${n})`, 'primary')}</div>
    ${eduOK ? `<details class="small"><summary>Pre-career education instead (Core p.16–17)</summary>
      <div class="row wrap">${btn('data-wz="uni"', 'University: EDU 6+' + (n === 2 ? ' DM−1' : n === 3 ? ' DM−2' : '') + (+g.ch.chars.SOC >= 9 ? ', DM+1 for SOC 9+' : ''))}
      ${Object.entries(K.ACADEMY).map(([b, a]) => btn(`data-wz="academy" data-b="${b}"`, `${G.career(b).name} academy: ${a.c} ${a.t}+`)).join('')}</div></details>` : ''}
    ${G.totalTerms(g) ? `<hr><div class="row end">${btn('data-wz="tomuster"', 'Stop here: muster out', 'primary')}</div>` : ''}`;
}
function termScreen(g) {
  const t = g.term;
  if (t.kind !== 'career') return eduScreen(g);
  const c = G.career(t.career), a = c.assign[t.assign], r = G.rec(g, t.career);
  const shown = new Set();   // a step shows the rolls and results made at it, once
  const res = k => { if (shown.has(k)) return ''; shown.add(k); const rl = t.rolls?.[k] || []; const bl = (t.blocks || []).filter(b => b.at === k);
    return `${rl.length ? `<div class="small muted wz-roll">${rl.map(esc).join('<br>')}</div>` : ''}${bl.length ? `<div class="wz-blocks">${bl.map(b => blockHTML(g, b)).join('')}</div>` : ''}`; };
  const step = (k, name, body) => { const r2 = res(k); return `<li class="${t.phase === k ? 'on' : ''}"><b>${name}</b>${body ? `<div>${body}</div>` : ''}${r2}</li>`; };
  const ph = t.phase;
  let basic = '';
  if (ph === 'basic') {
    const rows = G.basicList(g);
    if (t.firstCareer) basic = `<p class="small">First career: every ${c.basicFromAssign ? 'assignment' : 'Service'} skill at 0.</p>${rows.map((cell, i) => { const o = G.options(cell, { level0: true }); return o.length > 1 ? `<label class="inline">${esc(cell)} <select id="wz-basic-${i}">${o.map((x, j) => opt(j, 0, x.label)).join('')}</select></label>` : `<span class="tag">${esc(o[0].label)}</span>`; }).join(' ')}`;
    else basic = `<p class="small">A later career: one ${c.basicFromAssign ? 'assignment' : 'Service'} skill at 0.</p><select id="wz-basic-one">${rows.flatMap(cell => G.options(cell, { level0: true })).map((x, j) => opt(j, 0, x.label)).join('')}</select>`;
    basic += `<div>${btn('data-wz="basic"', 'Apply basic training', 'primary')}</div>`;
  }
  const skills = t.skillRolls > 0 && ph !== 'basic' ? `<p class="small">${t.skillRolls} skill roll${t.skillRolls > 1 ? 's' : ''} to make. Pick a table:</p><div class="row wrap">${G.tables(g).map(x => btn(`data-wz="skillroll" data-skilltab="${x.key}"`, esc(x.name))).join('')}</div>` : '';
  // results not shown under a step (older drafts, or a step not on this term's list), after the list
  const after = () => { const rest = (t.blocks || []).filter(b => !shown.has(b.at)); return rest.length ? `<div class="wz-blocks">${rest.map(b => blockHTML(g, b)).join('')}</div>` : ''; };
  const ageDue = G.totalTerms(g) + 1 >= 4;
  const links = g.opts.spicaEvents === false ? [] : G.assignLinks(t.career, t.assign);
  const linkHTML = links.length ? `<div class="small">${links.map(([k, cond]) => { const T = G.TABLES[k]; return cond
    ? `<label class="inline"><input type="checkbox" data-wz-link="${G.linkId(t.career, t.assign, k)}"${g.linkOn?.[G.linkId(t.career, t.assign, k)] ? ' checked' : ''}> Tick if you are ${esc(cond)}: your mishaps and events can then also come from the SPICA ${esc(T.name)} tables (${esc(T.src)}, HR-12)</label>`
    : `<span class="muted">Mishaps and events can also come from the SPICA ${esc(T.name)} tables (${esc(T.src)}).</span>`; }).join('<br>')}</div>` : '';
  return `<h4>Term ${t.n}: ${esc(c.name)}, ${esc(a.name)} <span class="hint">${esc(a.src || c.src || `Core p.${c.page}`)}</span></h4>
    <p class="small muted">Survival ${a.surv[0]} ${a.surv[1]}+ · Advancement ${a.adv[0]} ${a.adv[1]}+${c.commission ? ` · Commission ${c.commission[0]} ${c.commission[1]}+` : ''} · rank ${r.rank}${r.officer ? ' (officer)' : ''}${r.parole ? ` · Parole Threshold ${r.parole}` : ''}${g.dm.adv ? ` · next advancement DM ${sgn(g.dm.adv)}` : ''}${g.dm.surv ? ` · next survival DM ${sgn(g.dm.surv)}` : ''}</p>
    ${linkHTML}
    <ol class="wz-check">
      ${anaHTML(g)}
      ${t.firstInCareer ? step('basic', 'Basic training', basic) : ''}
      ${t.preComm && !t.preCommDone ? step('basic', 'Commission before the first term', btn('data-wz="precomm"', 'Roll for a commission', 'primary') + btn('data-wz="noprecomm"', 'Skip', 'ghost')) : ''}
      ${step('skills', 'Skills and training', skills || (ph === 'skills' ? btn('data-wz="tosurv"', 'Next: survival', 'primary') : ''))}
      ${step('survival', 'Survival', ph === 'survival' ? btn('data-wz="survival"', `Roll ${a.surv[0]} ${a.surv[1]}+`, 'primary') : t.survived != null ? (t.survived ? 'Survived.' : '<span class="neg">Failed: a mishap.</span>') : '')}
      ${step('mishap', 'Mishap', ph === 'mishap' && !t.rolledEM ? btn('data-wz="mishap"', 'Roll on the Mishap table', 'primary') : '')}
      ${step('event', 'Event', ph === 'event' && !t.rolledEM ? btn('data-wz="event"', 'Roll on the Events table', 'primary') : '')}
      ${(ph === 'mishap' || ph === 'event') && t.rolledEM ? `<li>${btn('data-wz="afterem"', 'Next', 'primary')}</li>` : ''}
      ${G.isPhysician(g) && g.opts.spicaEvents !== false ? step('licence', 'Medical licence, in place of advancement if passed (SPICA CB3 p.18)', ph === 'licence' ? btn('data-wz="licence"', g.dm.autoAdv ? 'Licence (automatic)' : `Roll Medic 10+ DM ${sgn((G.levelOf(g.ch, 'Medic') < 0 ? -3 : G.levelOf(g.ch, 'Medic')) + G.dmOf(g, 'EDU') + g.dm.adv)}`, 'primary') + btn('data-wz="nolic"', 'Skip', 'ghost') : g.licensed ? `Licensed: ${G.licTitle(g)}.` : t.licTried ? 'Exam failed this term.' : '') : ''}
      ${c.commission ? step('commission', 'Commission', ph === 'commission' ? btn('data-wz="commission"', `Roll ${c.commission[0]} ${c.commission[1]}+ DM ${sgn(-r.terms + g.dm.adv)}`, 'primary') + btn('data-wz="nocomm"', 'Skip', 'ghost') : t.commissioned ? 'Commissioned.' : '') : ''}
      ${step('advance', c.prison ? 'Advancement and parole' : 'Advancement', ph === 'advance' ? btn('data-wz="advance"', `Roll ${a.adv[0]} ${a.adv[1]}+${g.dm.autoAdv ? ' (automatic)' : ''}`, 'primary') : t.advanced ? `Promoted to rank ${r.rank}.` : '')}
      ${ageDue ? step('ageing', 'Ageing (Core p.49)', ph === 'ageing' && !t.aged ? btn('data-wz="ageing"', `Roll 2D − ${G.totalTerms(g) + 1}`, 'primary') : ph === 'ageing' ? btn('data-wz="toend"', 'Next', 'primary') : '') : ''}
      ${step('end', 'End of term', ph === 'end' ? endChoices(g) : '')}
    </ol>
    ${after()}`;
}
// Anagathics (Core p.49): offered at the start of a career term
function anaHTML(g) {
  const t = g.term; const on = g.ana ? `On anagathics, term ${g.ana.terms + 1}${g.ana.free ? ` (free for ${g.ana.free} more)` : ''}: two Survival rolls, ageing DM+${g.ana.terms + 1}${g.ana.free ? '' : ', 1D × Cr25,000 this term'}. ` : '';
  const b = G.canStartAna(g) ? btn('data-wz="anastart"', 'Start anagathics (SOC 10+)', 'ghost') : G.canStopAna(g) ? btn('data-wz="anastop"', 'Stop anagathics (an ageing roll now)', 'ghost') : '';
  return on || b ? `<li><b>Anagathics</b> <span class="hint">Core p.49</span><div class="small">${on}${b}</div></li>` : '';
}
function endChoices(g) {
  const t = g.term; const c = G.career(t.career);
  const mustLeave = t.eject && !t.stay && !t.mustStay;
  const why = t.released ? 'Released on parole.' : t.outgrown ? 'Your advancement roll was no higher than your terms in this career: you must leave (Core p.18).' : mustLeave ? 'This term ends your career.' : t.mustStay ? 'A natural 12: you must stay (Core p.18).' : '';
  return `${why ? `<p class="small">${why}</p>` : ''}
    <div class="row wrap">${mustLeave ? '' : btn('data-wz="endterm" data-how="stay"', 'Stay in the career', 'primary')}
    ${t.mustStay || c.prison && !t.released ? '' : btn('data-wz="endterm" data-how="leave"', 'Leave the career', mustLeave ? 'primary' : '')}</div>`;
}
function eduScreen(g) {
  const t = g.term, e = g.edu;
  let body = '';
  if (t.phase === 'eduSkills') {
    if (e.kind === 'uni') {
      const all = K.UNI_SKILLS.flatMap(s => G.options(s.replace(/ \(training or veterinary\)/, ''))).filter((x, i, a) => a.findIndex(y => y.label === x.label) === i);
      const zero = K.UNI_SKILLS.map(s => s.split(' (')[0]);
      body = `<p class="small">Choose a skill at level 0 and another at level 1 (Core p.16). EDU +1 already added.</p>
        <label class="inline">Level 0 <select id="wz-u0">${zero.map(s => opt(s, '', s)).join('')}</select></label>
        <label class="inline">Level 1 <select id="wz-u1">${all.map((x, j) => opt(j, '', x.label)).join('')}</select></label>${btn('data-wz="uniskills"', 'Apply', 'primary')}`;
    } else body = `<p class="small">Every ${esc(G.career(e.branch).name)} Service skill at 0, as basic training.</p>${btn('data-wz="acadskills"', 'Apply', 'primary')}`;
  } else if (t.phase === 'eduEvent') body = t.rolledEM ? btn('data-wz="edugrad"', 'Next: graduation', 'primary') : btn('data-wz="eduevent"', 'Roll on the Pre-career Events table', 'primary');
  else if (t.phase === 'eduGrad') body = btn('data-wz="graduate"', e.kind === 'uni' ? 'Graduation: INT 6+ (honours 10+)' : `Graduation: INT 7+ (honours 11+)${(+g.ch.chars.END >= 8 ? 1 : 0) + (+g.ch.chars.SOC >= 8 ? 1 : 0) ? ` DM+${(+g.ch.chars.END >= 8 ? 1 : 0) + (+g.ch.chars.SOC >= 8 ? 1 : 0)}` : ''}`, 'primary');
  else if (t.phase === 'eduDone') body = `<p>${e.graduated ? (e.honours ? 'Graduated with honours.' : 'Graduated.') : 'Did not graduate.'}</p>${btn('data-wz="edufinish"', 'Finish the term', 'primary')}`;
  return `<h4>Term ${t.n}: ${e.kind === 'uni' ? 'University' : esc(G.career(e.branch).name) + ' academy'} <span class="hint">Core p.16–17</span></h4>${body}
    ${t.blocks?.length ? `<div class="wz-blocks">${t.blocks.map(b => blockHTML(g, b)).join('')}</div>` : ''}`;
}

// ---------- effect blocks ----------
let bid = 0;
// Start a term; a licensed physician entering a career with officers is commissioned at once (SPICA CB3 p.18)
function beginTerm(g, ...a) {
  const t = G.beginTerm(g, ...a);
  if (t.licComm) pushBlock(g, 'Licensed Physician: commissioned, rank 1 officer', { fx: t.licComm === true ? [] : [{ skill: t.licComm }] });
  return t;
}
// `at`: the term step the result is shown under (a block's own effects inherit their parent's step)
let blockAt = null;
export function pushBlock(g, title, entry, extra = {}) {
  const { host: h, ...rest } = extra; const host = h || g.term || g; host.blocks = host.blocks || [];
  const at = rest.at || blockAt || (host === g.term ? g.term.phase : undefined);
  const b = { id: 'b' + Date.now().toString(36) + (bid++), title, t: entry?.t || '', fx: entry?.fx || [], used: {}, ...rest, ...(at ? { at } : {}) };
  host.blocks.push(b); return b;
}
const allSkillOpts = (noJack = false) => SKILLS.filter(s => !(noJack && s.name === 'Jack-of-All-Trades')).flatMap(s => (s.specs ? s.specs.map(sp => ({ name: s.name, spec: sp })) : [{ name: s.name, spec: '' }]));
const haveOpts = ch => ch.skills.filter(s => s.level >= 0).flatMap(s => { const sp = SKILLS.find(x => x.name === s.name)?.specs; return sp && !s.spec ? sp.filter(x => !ch.skills.some(y => y.name === s.name && y.spec === x)).map(x => ({ name: s.name, spec: x })).concat([]) : [{ name: s.name, spec: s.spec || '' }]; });
function fxControl(g, b, f, i) {
  const used = b.used[i]; const id = `${b.id}-${i}`; const go = (label, extra = '') => used ? `<span class="tag ok">✓ ${esc(used === true ? label : used)}</span>` : btn(`data-wz="fx" data-b="${b.id}" data-i="${i}" ${extra}`, label);
  const sel = list => `<select id="fx-${id}">${list.map((o, j) => opt(j, 0, o.label || G.label(o.name, o.spec))).join('')}</select>`;
  if (f.note && Object.keys(f).every(k => k === 'note')) return `<span class="small">${esc(f.note)}</span>`;   // a note alone; with another effect it labels that effect
  if (f.skill) { const o = G.options(f.skill); return o.length > 1 && !used ? sel(o) + go('Gain') : go(`Gain ${o[0]?.label || f.skill}`); }
  if (f.one) { const o = f.one.flatMap(x => G.options(x)); return used ? go('') : sel(o) + go('Gain'); }
  if (f.anyInc) { const o = f.any ? allSkillOpts() : haveOpts(g.ch); return used ? go('') : sel(o) + go(f.any ? 'Raise any skill +1' : 'Raise a skill you have +1'); }
  if (f.anySkill != null) { const o = allSkillOpts(f.noJack); return used ? go('') : sel(o) + go(f.anySkill === 'inc' ? 'Raise +1' : `Gain at level ${f.anySkill}`); }
  if (f.conn) {
    if (f.conn === 'rivalOrEnemy') return used ? go('') : go('A Rival', 'data-v="rival"') + go('An Enemy', 'data-v="enemy"');
    return go(`${f.n ? f.n + ' ' : /^[ae]/.test(f.conn) ? 'An ' : 'A '}${f.conn === 'ally' ? 'Ally' : f.conn[0].toUpperCase() + f.conn.slice(1)}${f.n ? '(s)' : ''}${f.note ? ` (${f.note})` : ''}`);
  }
  if (f.betray) return used ? go('') : go('They become a Rival', 'data-v="rival"') + go('They become an Enemy', 'data-v="enemy"');
  if (f.advDM) return go(`DM${sgn(f.advDM)} to the next advancement roll`);
  if (f.benDM) return go(`DM${sgn(f.benDM)} to one Benefit roll`);
  if (f.qualDM) return go(`DM${sgn(f.qualDM)} to the next qualification roll`);
  if (f.survDM) return go(`DM${sgn(f.survDM)} to ${f.career ? 'survival rolls in this career' : 'the next survival roll'}`);
  if (f.char) { if (Array.isArray(f.char) || f.char === 'phys') { const ks = f.char === 'phys' ? K.PHYS : f.char; return used ? go('') : `<select id="fx-${id}">${ks.map((k, j) => opt(j, 0, k)).join('')}</select>` + go(`${sgn(f.d)}`); } return go(`${f.char} ${sgn(f.d)}`); }
  if (f.soc10) return go('SOC 10 or +1');
  if (f.famSoc) return go(+g.ch.chars.SOC >= 11 ? 'SOC +1' : +g.ch.chars.SOC <= 9 ? 'SOC becomes 10' : 'SOC 10: no change');
  if (f.benefit) return go(f.benefit === 'all' ? 'Lose all Benefit rolls from this career' : f.benefit === 'double' ? 'Double your Benefit rolls from this career' : f.benefit === 'half' ? 'Give up half your Benefit rolls from this career' : typeof f.benefit === 'string' ? (f.benefit[0] === '-' ? `Lose ${f.benefit.slice(1)} Benefit rolls` : `${f.benefit} extra Benefit rolls`) : f.benefit > 0 ? `${f.benefit} extra Benefit roll` : f.benefit === -1 ? 'Lose one Benefit roll' : `Lose ${-f.benefit} Benefit rolls`);
  if (f.rank) return go(`Lose ${-f.rank} rank`);
  if (f.convert && f.all) return go(`Every ${f.convert[0][0]} becomes an ${f.convert[0][1]}`);
  if (f.tableEvent) return go(`Roll a ${G.TABLES[f.tableEvent].name} event`);
  if (f.convert) return used ? go('') : f.convert.map(([a, b], j) => go(`A${a === 'ally' ? 'n' : ''} ${a[0].toUpperCase() + a.slice(1)} becomes a${b === 'ally' || b === 'enemy' ? 'n' : ''} ${b[0].toUpperCase() + b.slice(1)}`, `data-v="${j}"`)).join(' ');
  if (f.loseConn) return go('Lose a Contact or Ally');
  if (f.shares) return go(`${f.shares} Ship Share${f.shares === 1 ? '' : 's'}`);
  if (f.bonusTable) return go('Roll on the Personal Development table');
  if (f.raise0) { const o = g.ch.skills.filter(x => x.level === 0); return used ? go('') : sel(o) + go('Raise to 1'); }
  if (f.rads) return go(f.rads.startsWith('-') ? `Radiation ${f.rads.slice(1)} × ${f.mult || 10} rads removed` : `Radiation: ${f.rads} × ${f.mult || 10} rads`);
  if (f.gamble) return used ? go('') : `<label class="inline">Wager <input id="fx-${id}-n" type="number" min="1" class="short" value="1"> Benefit rolls on</label> <select id="fx-${id}">${f.gamble.map((s, j) => opt(j, 0, s + ' 8+')).join('')}</select>` + go('Gamble');
  if (f.check) {
    let what = f.check; if (what[0] === 'term' || what[0] === 'chosen' || what[0] === 'branch') what = [...new Set(g.ch.skills.map(s => G.label(s.name, s.spec)))];
    const name = f.label || `${what.length > 3 ? 'a skill' : what.join(' or ')} ${f.t}+`;
    return used ? go('') : (what.length > 1 ? `<select id="fx-${id}">${what.map((s, j) => opt(j, 0, s)).join('')}</select>` : '') + go(`Roll ${name}`) + (f.optional ? go('Do not', 'data-v="skip"') : '');
  }
  if (f.opts) return used ? go('') : f.opts.map(([l], j) => go(l, `data-v="${j}"`)).join(' ');
  if (f.injury) return go(f.injury === 'severe' ? 'Severely injured' : f.injury === 'roll' ? 'Roll on the Injury table' : `Roll twice on the Injury table, take the ${f.injury === 'twiceLow' ? 'lower' : 'higher'}`);
  if (f.mishap) return go('Roll on the Mishap table' + (f.eject ? '' : ' (not ejected)'));
  if (f.life) return go('Roll on the Life Events table');
  if (f.unusual) return go('Roll an Unusual Event');
  if (f.table) return go('Roll 1D');
  if (f.promote || f.autoAdv) return go('Automatic promotion (or commission) this term');
  if (f.anagathics) return go('Free anagathics for 1D terms');
  if (f.license) return go(g.licensed ? 'Already licensed: automatic promotion this term' : 'Become a Licensed Physician');
  if (f.unlicense) return go(g.licensed ? 'Lose your medical licence' : 'Not licensed: nothing more');
  if (f.prisoner) return go('Prisoner career next term');
  if (f.draft) return go('The Draft next term');
  if (f.drifter) return go('Drifter career next term');
  if (f.preDraft) return go('Roll the draft: 1D');
  if (f.failGrad) return go('You do not graduate');
  if (f.stay) return go('You stay in the career');
  if (f.keepBenefit) return go('Keep this term\u2019s Benefit roll');
  if (f.skillRoll) return go('A free skill roll');
  if (f.parole != null) return go(`Parole Threshold ${f.parole === 'reroll' ? 'rerolled' : sgn(f.parole)}`);
  if (f.leave) return go('You leave this career');
  if (f.noReenlist) return go('You may not re-enlist');
  if (f.noReturn) return go('You leave and can never return to this career');
  if (f.nextCareer) return go(`${G.career(f.nextCareer).name} next term, no qualification roll`);
  if (f.hook) return go('Note it as a hook for the referee');
  if (f.gear) return go(`Gain: ${f.gear}`);
  if (f.otherEvent) return used ? go('') : f.otherEvent.map(cid => go(`${G.career(cid).name} event`, `data-v="${cid}"`)).join(' ');
  if (f.otherMishap) return used ? go('') : f.otherMishap.map(cid => go(`${G.career(cid).name} mishap`, `data-v="${cid}"`)).join(' ');
  if (f.incTerm) { const o = haveOpts(g.ch); return used ? go('') : sel(o) + go('Raise +1'); }
  if (f.loss) return lossControl(g, b, f, i);
  if (f.benefitApply) return go('Take it');
  if (f.assignPick) { const a = G.career(g.term?.career)?.assign[g.term.assign]; const o = a ? a.skills.flatMap(x => G.options(x)) : []; return used || !o.length ? go('') : sel(o) + go('Gain +1'); }
  if (f.otherAssign) { const c = G.career(g.term?.career); return used || !c ? go('') : `<select id="fx-${id}">${Object.entries(c.assign).filter(([aid]) => aid !== g.term.assign).map(([aid, a]) => opt(aid, '', a.name)).join('')}</select>` + go('Roll on that assignment table'); }
  if (f.bonusRoll) return used ? go('') : `<select id="fx-${id}">${Object.entries(G.career(f.bonusRoll).assign).map(([aid, a], j) => opt(aid, '', a.name)).join('')}</select>` + go('Roll on that assignment table');
  return '';
}
function lossControl(g, b, f, i) {
  if (b.used[i]) return `<span class="tag ok">✓ ${esc(b.used[i])}</span>`;
  let j = 0;
  const rows = f.loss.flatMap(([amt, count, set]) => Array.from({ length: count }, () => {
    const ks = Array.isArray(set) ? set : set === 'mental' ? ['INT', 'EDU', 'SOC'] : K.PHYS;
    const k = j++; return `<label class="inline">−<input id="fx-${b.id}-${i}-a${k}" class="short" type="number" min="0" value="${typeof amt === 'number' ? amt : f.rolled?.[k] ?? ''}"> <select id="fx-${b.id}-${i}-k${k}">${ks.map(x => opt(x, ks[k % ks.length], x)).join('')}</select></label>`;
  })).join(' ');
  return rows ? `${rows} ${btn(`data-wz="fx" data-b="${b.id}" data-i="${i}"`, 'Apply')}` : '<span class="small">No effect.</span>';
}
function blockHTML(g, b) {
  return `<div class="wz-block"><b>${esc(b.title)}</b>${b.t ? ` <span>${esc(b.t)}</span>` : ''}${b.fx.length ? `<div class="row wrap">${b.fx.map((f, i) => fxControl(g, b, f, i)).join(' ')}</div>` : ''}</div>`;
}
function findBlock(g, id) { return (g.term?.blocks || []).find(b => b.id === id) || (g.blocks || []).find(b => b.id === id) || (g.family?.blocks || []).find(b => b.id === id); }
// Apply effect i of block b. el: the clicked button; root: the page
function applyFx(g, b, i, el, root) { const prev = blockAt; blockAt = b.at || null; try { return applyFxInner(g, b, i, el, root); } finally { blockAt = prev; } }
function applyFxInner(g, b, i, el, root) {
  const f = b.fx[i]; const id = `${b.id}-${i}`; const val = el.dataset.v; const pick = () => +(root.querySelector(`#fx-${id}`)?.value || 0);
  const cid = g.term?.career && g.term.kind === 'career' ? g.term.career : g.cur; const r = cid && G.career(cid) ? G.rec(g, cid) : null; const why = b.title;
  let done = true;
  if (f.skill) { const o = G.options(f.skill); const x = o[o.length > 1 ? pick() : 0]; G.applyOption(g, x, why); done = x.label;
    if (b.family && x.kind === 'skill') { (g.famSkills = g.famSkills || []).push({ name: x.name, spec: x.spec }); G.setBackground(g, g.bg); } }
  else if (f.famSoc) { const v = +g.ch.chars.SOC; if (v >= 11) G.addChar(g, 'SOC', 1, why); else if (v <= 9) G.addChar(g, 'SOC', 10 - v, why); done = `SOC ${g.ch.chars.SOC}`; }
  else if (f.one) { const o = f.one.flatMap(x => G.options(x)); const x = o[pick()]; G.applyOption(g, x, why); done = x.label; if (f.one.some(s => /\d$/.test(s))) b.chosen = x; else b.chosen = x; }
  else if (f.anyInc || f.incTerm) { const o = f.any ? allSkillOpts() : haveOpts(g.ch); const x = o[pick()]; if (!x) { toast('No skill to raise'); return; } G.gainSkill(g, x.name, x.spec, null, why); done = `${G.label(x.name, x.spec)} +1`; }
  else if (f.anySkill != null) { const x = allSkillOpts(f.noJack)[pick()]; G.gainSkill(g, x.name, x.spec, f.anySkill === 'inc' ? null : f.anySkill, why); done = G.label(x.name, x.spec); }
  else if (f.conn && f.ifNone && g.conns.some(c => c.kind === f.conn)) done = `you already have an ${f.conn}`;
  else if (f.conn) { const kind = f.conn === 'rivalOrEnemy' ? val : f.conn; G.addConn(g, kind, { n: f.n || 1, note: f.note || '', source: why }); done = kind; }
  else if (f.betray) { G.betray(g, val); done = val; }
  else if (f.advDM) g.dm.adv += f.advDM;
  else if (f.benDM) { if (r) r.benDMs.push(f.benDM); else done = 'no career'; }
  else if (f.qualDM) g.dm.qual += f.qualDM;
  else if (f.survDM) { if (f.career && r) r.survDM = (r.survDM || 0) + f.survDM; else g.dm.surv += f.survDM; }
  else if (f.char) { const k = Array.isArray(f.char) ? f.char[pick()] : f.char === 'phys' ? K.PHYS[pick()] : f.char; G.addChar(g, k, f.d, why); done = `${k} ${sgn(f.d)}`; }
  else if (f.benefit) { if (!r) { toast('No career yet: no effect'); done = 'no career'; } else if (f.benefit === 'all') r.lostAll = true; else { const n = f.benefit === 'double' ? G.benefitRolls(g, cid) : f.benefit === 'half' ? -Math.ceil(G.benefitRolls(g, cid) / 2) : typeof f.benefit === 'string' ? (f.benefit[0] === '-' ? -G.roll(f.benefit.slice(1)) : G.roll(f.benefit)) : f.benefit; r.benefit += n; done = `${n > 0 ? '+' : ''}${n} Benefit rolls`; } }
  else if (f.gamble) {
    const n = Math.max(1, +root.querySelector(`#fx-${id}-n`).value || 1); const sk = f.gamble[pick()];
    const res = G.check(g, sk, 8, 0, 'Gamble Benefit rolls'); r.benefit += res.ok ? Math.ceil(n / 2) : -n; if (!f.plain) G.gainSkill(g, sk, '', null, why);
    done = res.ok ? `won: +${Math.ceil(n / 2)} Benefit rolls` : `lost ${n} Benefit rolls`;
  }
  else if (f.check) {
    if (val === 'skip') { done = 'not taken'; }
    else {
      let what = f.check; if (['term', 'chosen', 'branch'].includes(what[0])) what = [...new Set(g.ch.skills.map(s => G.label(s.name, s.spec)))];
      const w = what.length > 1 ? what[pick()] : what[0];
      let res;
      if (w === '1D') { const n = G.rollDie(g, '1D', why); res = { ok: n >= f.t, total: n, low: f.low && n <= f.low }; }
      else res = G.check(g, w, f.t, 0, why);
      const fx = res.two && f.two ? f.two : res.low ? f.lowFx : res.ok ? f.pass : f.fail;
      if (fx?.length) pushBlock(g, `${w} ${f.t}+: ${res.ok ? 'success' : 'failure'}${res.two ? ' (natural 2)' : ''}`, { t: '', fx });
      done = `${res.total}: ${res.ok ? 'success' : 'failure'}`;
    }
  }
  else if (f.opts) { const [l, fx] = f.opts[+val]; if (fx.length === 1 && fx[0].benefitApply) G.applyBenefit(g, fx[0].benefitApply, why); else if (fx.length) pushBlock(g, l, { fx }); done = l; }
  else if (f.injury) { const x = G.rollInjury(g, f.injury); const loss = x.row.loss; const rolled = loss.map(([a]) => (a === '1D' ? G.roll('1D') : a)); pushBlock(g, `Injury ${x.n}`, { t: x.row.t, fx: loss.length ? [{ loss, rolled, injury_: true }] : [] }); done = `Injury ${x.n}`; }
  else if (f.mishap) { const x = G.rollMishap(g, cid, f.from || 'core'); if (f.eject) g.term.eject = true; pushBlock(g, `${x.label}${f.eject ? '' : ' (not ejected)'}`, { t: x.e.t, fx: x.e.fx.filter(z => !z.stay) }); done = x.label; }
  else if (f.life) { const x = G.rollLife(g); pushBlock(g, x.label, x.e); done = x.label; }
  else if (f.unusual) { const x = G.rollUnusual(g, f.unusual === true ? null : f.unusual); pushBlock(g, x.label, x.e); done = x.label; }
  else if (f.rank) { if (!r) { toast('No career: no effect'); return; } r.rank = Math.max(0, r.rank + f.rank); done = `rank ${r.rank}`; }
  else if (f.convert && f.all) { const [from, to] = f.convert[0]; const cs = g.conns.filter(x => x.kind === from); cs.forEach(c => { c.note = `${c.note ? c.note + '; ' : ''}was an ${from}`; c.kind = to; }); done = `${cs.length} ${from} → ${to}`; }
  else if (f.convert) { const [from, to] = f.convert[+val || 0]; const c = [...g.conns].reverse().find(x => x.kind === from); if (c) { c.note = `${c.note ? c.note + '; ' : ''}was a${from === 'ally' ? 'n' : ''} ${from}`; c.kind = to; done = `${from} → ${to}`; } else if (f.orGain) { G.addConn(g, f.orGain, { source: why }); done = `no ${from}: gained an ${f.orGain}`; } else done = `no ${from} to change`; }
  else if (f.shares) { g.shares += f.shares; G.say(g, `${f.shares} Ship Share${f.shares === 1 ? "" : "s"} (${why})`, f.shares); done = `${f.shares} Ship Shares`; }
  else if (f.bonusTable) { const c = G.career(cid); const n = G.rollDie(g, '1D', 'Personal Development'); const cell = c[f.bonusTable][n - 1]; pushBlock(g, `Personal Development ${n}: ${cell}`, { fx: [{ skill: cell }] }); done = cell; }
  else if (f.assignPick) { const a = G.career(cid).assign[g.term.assign]; const x = a.skills.flatMap(y => G.options(y))[pick()]; G.applyOption(g, x, why); done = x.label; }
  else if (f.otherAssign) { const c = G.career(cid); const aid = root.querySelector(`#fx-${id}`).value; const a = c.assign[aid]; const n = G.rollDie(g, '1D', `${a.name} table`); pushBlock(g, `${a.name} ${n}: ${a.skills[n - 1]}`, { t: `You may take the ${a.name} assignment next term.`, fx: [{ skill: a.skills[n - 1] }] }); done = a.name; }
  else if (f.tableEvent) { const x = G.rollEvent(g, cid, f.tableEvent); pushBlock(g, x.label, x.e); done = x.label; }
  else if (f.loseConn) { const c = [...g.conns].reverse().find(x => x.kind === 'contact' || x.kind === 'ally'); if (c) { g.conns.splice(g.conns.indexOf(c), 1); done = `lost a${c.kind === 'ally' ? 'n' : ''} ${c.kind}`; } else done = 'none to lose'; }
  else if (f.raise0) { const o = g.ch.skills.filter(x => x.level === 0); const x = o[pick()]; if (!x) { toast('No level-0 skill'); return; } G.gainSkill(g, x.name, x.spec, 1, why); done = `${G.label(x.name, x.spec)} 1`; }
  else if (f.rads) { const n = G.addRads(g, f.rads, why, f.mult); done = `${f.rads.startsWith('-') ? '−' : '+'}${n} rads`; }
  else if (f.table) { const x = G.rollSub(g, f.table); pushBlock(g, `${x.n}`, x.e); done = `rolled ${x.n}`; }
  else if (f.promote || f.autoAdv) g.dm.autoAdv = true;
  else if (f.anagathics) { const n = G.freeAna(g, why); done = `free for ${n} term${n === 1 ? '' : 's'}`; }
  else if (f.license) { if (g.licensed) { g.dm.autoAdv = true; done = 'automatic promotion'; } else { G.license(g); done = 'licensed'; } }
  else if (f.unlicense) { done = G.unlicense(g) ? 'licence revoked' : 'not licensed'; }
  else if (f.prisoner) { g.forced = { career: 'prisoner', auto: true }; if (g.term?.kind === 'career') g.term.eject = true; }
  else if (f.draft) { g.forced = { draft: true }; if (g.term) g.term.eject = true; }
  else if (f.drifter) { g.forced = { career: 'drifter', auto: true }; }
  else if (f.preDraft) { const n = G.rollDie(g, '1D', 'Draft (1-3 Army, 4-5 Marine, 6 Navy)'); const c = n <= 3 ? 'army' : n <= 5 ? 'marine' : 'navy'; g.forced = { career: c, auto: true }; g.drafted = true; done = G.career(c).name; }
  else if (f.failGrad) g.edu.failed = true;
  else if (f.stay) g.term.stay = true;
  else if (f.keepBenefit) g.term.keepBenefit = true;
  else if (f.skillRoll) g.term.skillRolls += f.skillRoll;
  else if (f.parole != null) { if (f.parole === 'reroll') r.parole = Math.min(12, G.rollDie(g, '1D', 'Parole Threshold') + 2); else r.parole = Math.max(0, Math.min(12, r.parole + f.parole)); done = `Parole Threshold ${r.parole}`; }
  else if (f.leave) { g.term.released = true; g.term.eject = true; }
  else if (f.noReenlist) g.term.eject = true;
  else if (f.noReturn) { g.term.eject = true; (g.barred = g.barred || []).push(g.term.career); }
  else if (f.nextCareer) g.forced = { career: f.nextCareer, auto: !!f.auto };
  else if (f.hook) g.hooks.push({ text: f.hook, source: why });
  else if (f.gear) g.gear.push(f.gear);
  else if (f.otherEvent) { const x = G.rollEvent(g, val); pushBlock(g, `${G.career(val).name} Event ${x.n}`, x.e); pushBlock(g, `One roll on a ${G.career(val).name} assignment table`, { fx: [{ bonusRoll: val }] }); done = G.career(val).name; }
  else if (f.otherMishap) { const x = G.rollMishap(g, val); pushBlock(g, `${G.career(val).name} Mishap ${x.n}`, { t: x.e.t, fx: x.e.fx.filter(z => !z.stay) }); done = G.career(val).name; }
  else if (f.bonusRoll) { const aid = root.querySelector(`#fx-${id}`).value; const n = G.rollDie(g, '1D', `${G.career(f.bonusRoll).assign[aid].name} table`); const cell = G.career(f.bonusRoll).assign[aid].skills[n - 1]; pushBlock(g, `${G.career(f.bonusRoll).assign[aid].name} ${n}: ${cell}`, { fx: [{ skill: cell }] }); done = cell; }
  else if (f.benefitApply) G.applyBenefit(g, f.benefitApply, why);
  else if (f.loss) {
    let j = 0; const picks = [];
    for (const [, count] of f.loss) for (let c2 = 0; c2 < count; c2++) { const k = root.querySelector(`#fx-${b.id}-${i}-k${j}`).value; const a = +root.querySelector(`#fx-${b.id}-${i}-a${j}`).value || 0; j++; if (a) picks.push({ k, d: -a }); }
    if (new Set(picks.map(p => p.k)).size < picks.length && f.loss.reduce((t, x) => t + x[1], 0) > 1) { toast('Choose a different characteristic for each loss'); return; }
    if (f.injury_) G.injure(g, picks); else { const res = G.applyLosses(g, picks, 'ageing'); if (res.crisis) toast('Ageing crisis: see the log'); }
    done = picks.map(p => `${p.k} ${p.d}`).join(', ') || 'none';
  }
  b.used[i] = done;
}

// ---------- step 11 ----------
function muster(g) {
  const rows = Object.entries(g.careers).filter(([, r]) => r.terms > 0).map(([cid, r]) => {
    const c = G.career(cid); const left = G.benefitRolls(g, cid);
    return `<tr><td>${esc(c.name)}</td><td>${r.terms}</td><td>${r.rank}${r.officer ? ' (officer)' : ''}</td><td>${r.lostAll ? 'all lost' : left}</td>
      <td>${left > 0 ? `${r.benDMs.length ? `<select id="wz-bdm-${cid}">${opt('', '', 'no event DM')}${r.benDMs.map((d, j) => opt(j, '', `use DM${sgn(d)}`)).join('')}</select>` : ''}${g.cashRolls < 3 || g.cashExtra > 0 ? btn(`data-wz="ben" data-c="${cid}" data-k="cash"`, 'Cash') : ''}${btn(`data-wz="ben" data-c="${cid}" data-k="benefit"`, 'Benefits', 'primary')}` : ''}</td></tr>`;
  }).join('');
  const meds = g.injuries.map((inj, i) => `<li>${inj.points} point${inj.points > 1 ? 's' : ''} lost (${esc(inj.picks.map(p => p.k + ' ' + p.d).join(', '))}) in ${esc(G.career(inj.career)?.name || '?')}: ${inj.bill ? `employer pays ${Math.round(inj.bill.share * 100)}%; restoring costs you ${cr(inj.bill.cost)} ${inj.restored ? '<span class="tag ok">restored</span>' : inj.declined ? '<span class="tag">left as is</span>' : btn(`data-wz="restore" data-i="${i}"`, 'Restore') + btn(`data-wz="norestore" data-i="${i}"`, 'Leave it', 'ghost')}` : btn(`data-wz="medbill" data-i="${i}"`, 'Roll medical bills')}</li>`).join('');
  const blocks = g.blocks?.length ? `<div class="wz-blocks">${g.blocks.map(b => blockHTML(g, b)).join('')}</div>` : '';
  return `<h3>${num(g)}. Mustering out (Core p.46–49)</h3>
    <table class="small"><tr><th>Career</th><th>Terms</th><th>Rank</th><th>Rolls left</th><th></th></tr>${rows}</table>
    <p class="small muted">${g.opts.spicaAltBenefits ? 'SPICA 2D tables (CB3 p.4–10): 2− nothing, 13+ Roll Twice · ' : ''}Cash rolls used ${g.cashRolls} of 3${g.cashExtra > 0 ? ` (+${g.cashExtra} from Roll Twice)` : ''} · DM+1 on Cash with Gambler 1+ · DM+1 on all rolls from a career where you reached rank 5+.</p>
    ${g.anaCost ? `<p class="small">Anagathics cost ${cr(g.anaCost)}, paid from your Cash benefits; any shortfall is debt (Core p.49).</p>` : ''}
    ${g.musterRolls?.length ? `<h4>What you rolled</h4><ol class="small">${g.musterRolls.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}
    ${blocks}
    ${g.cash || g.shares || g.gear.length ? `<p class="small"><b>Benefits so far:</b> ${[g.cash ? cr(g.cash) + ' cash' : '', g.shares ? `${g.shares} Ship Shares` : '', ...g.gear].filter(Boolean).map(esc).join(', ')}</p>` : ''}
    ${meds ? `<h4>Medical care</h4><p class="small">Cr5,000 a point restored; your old employer pays a share on 2D + rank (Core p.49).</p><ul class="small">${meds}</ul>` : ''}
    <p>Pension: ${G.pension(g) ? cr(G.pension(g)) + ' a year' : 'none'} (Core p.48: five terms or more, not Scout, Rogue, Prisoner or Drifter).</p>
    <div class="row end">${btn('data-wz="back"', 'Back to careers', 'ghost')}${btn('data-wz="next"', 'Next: finish', 'primary')}</div>`;
}
// The Connections rule (Core p.19): up to two links with other finished Travellers
function linksHTML(g) {
  const others = store.all('chars').filter(c => !isDraft(c));
  const head = '<h4>Connections with other Travellers <span class="hint">Core p.19</span></h4>';
  if (!others.length) return `${head}<p class="small muted">Tie up to two events to other Travellers in the crew; this needs another finished Traveller.</p>`;
  const L = g.links || {}; const sk = allSkillOpts(true);
  const skillSel = (k, v, ch) => `<select data-wz-k="${k}">${opt('', v || '', '–')}${sk.filter(s => G.levelOf(ch, s.name, s.spec) < 3).map(s => opt(`${s.name}|${s.spec}`, v || '', G.label(s.name, s.spec))).join('')}</select>`;
  return head + '<p class="small muted">Each link is with a different Traveller; both gain one skill of their choice (not Jack-of-All-Trades, not above 3). Their record gets its skill and a note when you create this one.</p>' + [0, 1].map(i => {
    const l = L[i] || {}; const used = Object.entries(L).filter(([j]) => +j !== i).map(([, x]) => x.other); const o = others.find(x => x.id === l.other);
    return `<div class="grid2"><label>Link ${i + 1} with<select data-wz-k="links.${i}.other">${opt('', l.other || '', '(none)')}${others.filter(x => !used.includes(x.id)).map(x => opt(x.id, l.other || '', x.name)).join('')}</select></label>
      ${o ? `<label>The event<input data-wz-k="links.${i}.event" value="${esc(l.event || '')}" placeholder="e.g. Term 2: the undercover mission"></label>
      <label>Your skill${skillSel(`links.${i}.skill`, l.skill, g.ch)}</label><label>${esc(o.name)}'s skill${skillSel(`links.${i}.oskill`, l.oskill, o)}</label>` : ''}</div>`;
  }).join('');
}
// ---------- step 12 ----------
function finish(g) {
  const o = campOpts();
  return `<h3>${num(g)}. Finish (Core p.50–52)</h3>
    <p class="small muted">Skills package (Core p.50): shared out among the whole crew once everyone is created, from the <b>Skills package</b> button on the Crew page (HR-21).</p>
    ${linksHTML(g)}
    <h4>People you know</h4>
    ${g.conns.length ? `<div class="grid2">${g.conns.map((c, j) => `<label>${esc(c.kind === 'rivalOrEnemy' ? 'Rival or Enemy' : c.kind[0].toUpperCase() + c.kind.slice(1))}${c.note ? ` <span class="muted">(${esc(c.note)})</span>` : ''}<div class="name-row"><input id="wz-cn-${j}" data-wz-conn="${j}" value="${esc(c.name)}" placeholder="Name">${nameBtn('npc', `wz-cn-${j}`)}</div></label>`).join('')}</div>` : '<p class="small muted">None.</p>'}
    <label>Why are you travelling? (Core p.52)<input data-wz-k="why" value="${esc(g.why)}"></label>
    ${o.jumpSickness ? '<p class="small muted">The jump sickness number (HR-1) is rolled when you create the character.</p>' : ''}
    ${extraHTML(g, o)}
    ${g.hooks.length ? `<p class="small"><b>Hooks for the referee:</b> ${g.hooks.map(h => esc(h.text)).join('; ')}</p>` : ''}
    <div class="row end">${btn('data-wz="back"', 'Back', 'ghost')}${btn('data-wz="create"', 'Create character', 'primary')}</div>`;
}

// Companion characteristics (Companion p.3–8): LCK, MRL and STY are rolled here where you can see them; WLT is worked out
const EXTRA_ROLLS = [['lck', 'LCK', 'Luck 2D'], ['mrl', 'MRL', 'Morale 2D + 1 per military term'], ['sty', 'STY', 'Sanity 2D']];
const militaryTerms = g => g.terms.filter(t => t.kind === 'career' && G.career(t.career).military).length;
function rollExtras(g, o = campOpts()) {
  g.extra = g.extra || {};
  for (const [k, K2] of EXTRA_ROLLS) if (o[k] && g.extra[K2] == null) { const n = G.rollDie(g, '2D', `${K2} (Companion p.3–8)`); g.extra[K2] = K2 === 'MRL' ? n + militaryTerms(g) : n; if (K2 === 'MRL' && militaryTerms(g)) G.say(g, `MRL ${n} + ${militaryTerms(g)} military terms = ${g.extra.MRL}`, g.extra.MRL); }
}
function extraHTML(g, o) {
  const want = EXTRA_ROLLS.filter(([k]) => o[k]); if (!want.length && !o.wlt) return '';
  const ex = g.extra || {}; const todo = want.some(([, K2]) => ex[K2] == null);
  return `<h4>Companion characteristics <span class="hint">Companion p.3–8</span></h4>
    <p class="small">${[...want.map(([, K2, how]) => `${K2} (${how}): ${ex[K2] != null ? `<b>${ex[K2]}</b>` : 'not rolled yet'}`), o.wlt ? 'WLT: SOC + Cash rolls, −1 if injured, −3 after anagathics (set when you create)' : ''].filter(Boolean).join(' · ')}</p>
    ${todo ? btn('data-wz="rollextra"', `Roll ${want.filter(([, K2]) => ex[K2] == null).map(([, K2]) => K2).join(', ')}`, 'primary') : ''}`;
}

// ---------- events ----------
const setPath = (o, path, v) => { const ks = path.split('.'); let x = o; for (const k of ks.slice(0, -1)) x = x[k] = x[k] || {}; x[ks.at(-1)] = v; };
export function input(el, rec, save) {
  const g = rec.wiz; if (!g) return false;
  if (el.dataset.wzK) { let v = el.value; if (el.dataset.wzK === 'ch.npc') v = v === 'true'; setPath(g, el.dataset.wzK, v); if (el.dataset.wzK === 'ch.name') rec.name = (v || 'New Traveller') + ' (wizard)'; save(rec, 600); return el.tagName === 'SELECT' ? 'rerender' : true; }
  if (el.dataset.wzOpt) { g.opts[el.dataset.wzOpt] = el.checked; save(rec, 0); return 'rerender'; }
  if (el.dataset.wzLink) { (g.linkOn = g.linkOn || {})[el.dataset.wzLink] = el.checked; save(rec, 0); return true; }
  if (el.dataset.wzPh) { const k = el.dataset.wzPh; const p = g.phys = g.phys || {};
    if (k === 'genderOffset') LF.setGenderOffset(g, el.checked); else if (k === 'albinism') p.albinism = el.checked;
    else if (k === 'height' || k === 'mass') p[k] = +el.value || 0; else if (k === 'eyeL' || k === 'eyeR') { p.eyes = p.eyes || ['', '']; p.eyes[k === 'eyeL' ? 0 : 1] = el.value; } else p[k] = el.value;
    save(rec, 600); return el.type === 'checkbox' || el.tagName === 'SELECT' ? 'rerender' : true; }
  if (el.dataset.wzFam === 'structure') { if (el.value && el.value !== fam(g).structure) { LF.setStructure(g, el.value); fam(g).grandparents = []; } save(rec, 0); return 'rerender'; }
  if (el.dataset.wzChar) { g.ch.chars[el.dataset.wzChar] = Math.max(0, Math.min(15, +el.value || 0)); save(rec, 600); return true; }
  if (el.dataset.wzBg != null) { const s = el.dataset.wzBg; const bg = new Set(g.bg); if (el.checked) bg.add(s); else bg.delete(s); if (bg.size > G.bgFree(g)) { el.checked = false; toast(`Only ${G.bgFree(g)} background skills to choose`); return true; } G.setBackground(g, [...bg]); save(rec, 0); return 'rerender'; }
  if (el.dataset.wzPk != null) { const j = +el.dataset.wzPk; const s = new Set(g.pkPicks || []); if (el.checked) s.add(j); else s.delete(j); g.pkPicks = [...s]; save(rec, 0); return true; }
  if (el.dataset.wzPks != null) { (g.pkSpec = g.pkSpec || {})[el.dataset.wzPks] = +el.value; save(rec, 0); return true; }
  if (el.dataset.wzConn != null) { g.conns[+el.dataset.wzConn].name = el.value; save(rec, 600); return true; }
  return false;
}
// Enter mode: the player rolls real dice and types each result; Cancel lets the app roll that one
function enterRoller(fallback) {
  return expr => {
    const m = String(expr).replace(/\s/g, '').match(/^(.*?)([+-]\d+)?$/); const base = m[1], mod = +(m[2] || 0);
    const range = G.exprRange(base); if (!range) return fallback(expr);
    const why = G.rollContext();
    for (;;) {
      const v = window.prompt(`Roll ${base}${why ? ' for ' + why : ''} and type the dice (${range[0]}–${range[1]})${mod ? `; the app adds ${mod > 0 ? '+' : ''}${mod}` : ''}. Cancel lets the app roll.`);
      if (v === null) return fallback(expr);
      const n = parseInt(v, 10); const ok = base === 'D66' ? /^[1-6][1-6]$/.test(String(n)) : n >= range[0] && n <= range[1];
      if (ok) return n + mod;
    }
  };
}
export async function click(b, rec, ctx) {
  const g = rec.wiz; if (!g || g.opts.rollMode !== 'enter') return clickInner(b, rec, ctx);
  const prev = G.getRoller(), prevC = C.rx; G.setRoller(enterRoller(prev)); C.setRoller(enterRoller(prevC));
  try { return await clickInner(b, rec, ctx); } finally { G.setRoller(prev); C.setRoller(prevC); G.setRollContext(''); }
}
async function clickInner(b, rec, { save, rerender, root, onDone }) {
  const g = rec.wiz; const a = b.dataset.wz; if (!a || !g) return false;
  const done = () => { rec.chars = { ...g.ch.chars }; save(rec, 0); rerender(); };
  const val = id => root.querySelector('#' + id)?.value;
  const STEPS = steps(g); const idx = STEPS.findIndex(s => s[0] === g.step);
  if (a === 'discard') { if (await confirmBox('Discard this wizard draft? This cannot be undone.', 'Discard')) { store.del('chars', rec.id); onDone?.(null); rerender(); } return true; }
  if (a === 'next') {
    if (g.step === 'chars' && g.opts.order === 'assign' && g.rolled) { const have = K.CHAR_KEYS.map(k => +g.ch.chars[k]).sort((x, y) => x - y).join(); if (have !== [...g.rolled].sort((x, y) => x - y).join()) { toast('The scores don\u2019t match the six rolls'); return true; } }
    if (g.step === 'home' && (g.famSkills || []).length > G.bgCount(g)) { toast('Drop family skills down to the background allowance first'); return true; }
    if (g.step === 'home' && g.bg.length < G.bgFree(g) && !(await confirmBox(`Only ${g.bg.length} of ${G.bgFree(g)} background skills chosen. Go on anyway?`, 'Go on'))) return true;
    if (g.step === 'terms') { g.step = 'muster'; return done(), true; }
    g.step = STEPS[Math.min(STEPS.length - 1, idx + 1)][0]; done(); return true;
  }
  if (a === 'back') { g.step = STEPS[Math.max(0, idx - 1)][0]; done(); return true; }
  if (a === 'rollchars') { G.rollChars(g); logRoll({ label: `${g.ch.name || 'New Traveller'}: ${lastLog(g)}`, total: g.rolled.reduce((x, y) => x + y, 0) }); done(); return true; }
  if (a === 'pickworld') return true;
  // family (SPICA CB3 p.15-17)
  const F = fam(g); const famEv = i => { const e = F.events[i]; const bk = F.blocks.find(x => x.id === e.blockId); return { e, bk }; };
  if (a === 'famall') { if (!F.structure) LF.rollStructure(g); if (!F.grandparents.length) LF.rollGrandparents(g); if (!F.children) LF.rollSiblings(g); if (!F.events.length && !F.rolledEvents) rollFamEvents(g); report(g); done(); return true; }
  if (a === 'famstruct') { LF.rollStructure(g); report(g); done(); return true; }
  if (a === 'famgp') { LF.rollGrandparents(g); report(g); done(); return true; }
  if (a === 'famsib') { LF.rollSiblings(g); report(g); done(); return true; }
  if (a === 'famext') { LF.rollExtended(g); report(g); done(); return true; }
  if (a === 'famevents') { rollFamEvents(g); report(g); done(); return true; }
  if (a === 'famreroll' || a === 'famchoose') {
    const i = +b.dataset.i; const { bk } = famEv(i); if (bk && Object.keys(bk.used).length) { toast('Its effects are already taken'); return true; }
    let d66; if (a === 'famchoose') d66 = +val(`wz-famc-${i}`); else { d66 = G.roll('1D') * 10 + G.roll('1D'); g.log.push({ label: `Family event re-rolled: ${d66} ${LF.EVENTS[d66].name}`, total: d66, term: 0 }); }
    const e = LF.makeEvent(g, d66, i); const nb = famBlock(g, e); e.blockId = nb.id; F.blocks.splice(F.blocks.indexOf(nb), 1); F.blocks.splice(F.blocks.indexOf(bk), 1, nb); F.events[i] = e; report(g); done(); return true;
  }
  if (a === 'famdrop') { const i = +b.dataset.i; const f = g.famSkills[i]; const sk = g.ch.skills.find(x => x.name === f.name && x.spec === (f.spec || '') && x.level === 0); if (sk) g.ch.skills.splice(g.ch.skills.indexOf(sk), 1); g.famSkills.splice(i, 1); done(); return true; }
  if (a === 'rolllooks') { LF.rollLooks(g); report(g); done(); return true; }
  // careers
  if (a === 'qualify') {
    const [cid, aid] = val('wz-career').split(':'); const r = G.qualify(g, cid, aid); report(g);
    if (r.ok) { beginTerm(g, cid, aid); g.pendingFail = false; } else g.pendingFail = true;
    done(); return true;
  }
  if (a === 'draft') { const d = G.draft(g); g.forced = { career: d.cid, aid: d.aid, auto: true, drafted: true }; g.pendingFail = false; report(g); done(); return true; }
  if (a === 'todrifter') { g.forced = { career: 'drifter', auto: true }; g.pendingFail = false; done(); return true; }
  if (a === 'forced') { const cid = g.forced.career; const aid = val('wz-fa'); beginTerm(g, cid, aid, { how: g.forced.drafted ? 'drafted' : g.forced.auto ? 'without a qualification roll' : 'forced' }); done(); return true; }
  if (a === 'continue') { const r = G.rec(g, g.cur); beginTerm(g, g.cur, r.assign, { how: 'continuing' }); done(); return true; }
  if (a === 'chgassign') {
    const aid = val('wz-chg'); const cid = g.cur; const r = G.qualify(g, cid, aid);
    beginTerm(g, cid, r.ok ? aid : G.rec(g, cid).assign, { how: r.ok ? 'new assignment' : 'assignment change failed, same assignment' }); report(g); done(); return true;
  }
  if (a === 'quit') { G.rec(g, g.cur).left = true; done(); return true; }
  if (a === 'tomuster') { g.step = 'muster'; done(); return true; }
  if (a === 'uni' || a === 'academy') {
    const kind = a === 'uni' ? 'uni' : 'academy'; const br = b.dataset.b || null; const r = G.eduEntry(g, kind, br); report(g);
    if (r.ok) G.eduBegin(g, kind, br); else { g.edu = { kind, failedEntry: true }; toast('Entry failed: try a career this term (Core p.16)'); }
    done(); return true;
  }
  if (a === 'uniskills') { const z = val('wz-u0'); const all = K.UNI_SKILLS.flatMap(s => G.options(s.replace(/ \(training or veterinary\)/, ''))).filter((x, i, ar) => ar.findIndex(y => y.label === x.label) === i); const one = all[+val('wz-u1')];
    if (z === one.name) { toast('Choose two different skills'); return true; }
    G.gainSkill(g, z, '', 0, 'university'); G.gainSkill(g, one.name, one.spec, 1, 'university'); g.edu.uniSkills = [{ name: z, spec: '' }, { name: one.name, spec: one.spec }]; g.term.phase = 'eduEvent'; done(); return true; }
  if (a === 'acadskills') { for (const cell of G.career(g.edu.branch).service) { const o = G.options(cell, { level0: true }); for (const x of o.filter((y, i, ar) => ar.findIndex(z => z.name === y.name) === i)) G.applyOption(g, { ...x, level: 0 }, 'academy'); } g.term.phase = 'eduEvent'; done(); return true; }
  if (a === 'eduevent') { const n = G.rollDie(g, '2D', 'Pre-career Event'); pushBlock(g, `Pre-career Event ${n}`, K.PRE_EVENTS[n]); g.term.rolledEM = true; done(); return true; }
  if (a === 'edugrad') { g.term.phase = 'eduGrad'; done(); return true; }
  if (a === 'graduate') { G.eduGraduate(g); report(g); g.term.phase = 'eduDone'; done(); return true; }
  if (a === 'edufinish') { G.eduFinish(g); done(); return true; }
  // the term
  const t = g.term;
  const n0 = g.log.length; const noted = k => { if (!t) return; t.rolls = t.rolls || {}; t.rolls[k] = [...(t.rolls[k] || []), ...g.log.slice(n0).map(l => l.label)]; };   // the dice rolled at a step, shown under it
  if (a === 'basic') {
    const rows = G.basicList(g); let picks;
    if (t.firstCareer) picks = rows.map((cell, i) => { const o = G.options(cell, { level0: true }); return o[o.length > 1 ? +val(`wz-basic-${i}`) : 0]; });
    else picks = [rows.flatMap(cell => G.options(cell, { level0: true }))[+val('wz-basic-one')]];
    G.basicTraining(g, picks); if (!t.skillRolls) t.phase = 'skills'; done(); return true;
  }
  if (a === 'precomm' || a === 'noprecomm') { t.preCommDone = true; if (a === 'precomm') { const r = G.commission(g, { pre: true }); noted('basic'); report(g); if (r.ok && r.bonus) pushBlock(g, 'Commissioned: rank 1 officer', { fx: [{ skill: r.bonus }] }); } done(); return true; }
  if (a === 'skillroll') { const r = G.skillRoll(g, b.dataset.skilltab); report(g); pushBlock(g, `${G.tables(g).find(x => x.key === b.dataset.skilltab)?.name || 'Skill'} ${r.n}: ${r.cell}`, { fx: [{ skill: r.cell }] }, { at: 'skills' }); done(); return true; }
  if (a === 'tosurv') { t.phase = 'survival'; done(); return true; }
  if (a === 'survival') { G.survival(g); noted('survival'); report(g); done(); return true; }
  if (a === 'mishap') { const x = G.rollMishap(g); t.rolledEM = true; t.mishapN = x.n; t.mishapFrom = x.from; pushBlock(g, x.label, x.e); report(g); done(); return true; }
  if (a === 'event') { const x = G.rollEvent(g); t.rolledEM = true; t.eventN = x.n; t.eventFrom = x.from; pushBlock(g, x.label, x.e); report(g); done(); return true; }
  if (a === 'afterem') {
    const c = G.career(t.career);
    if (t.phase === 'mishap' && !t.stay) t.phase = G.needsAgeingNow(g) ? 'ageing' : 'end';
    else t.phase = G.canLicense(g) ? 'licence' : c.commission && G.canCommission(g) && !G.rec(g, t.career).officer ? 'commission' : 'advance';
    done(); return true;
  }
  if (a === 'anastart') { const r = G.startAna(g); report(g); toast(r.prison ? 'Caught: Prisoner this term' : r.ok ? 'Anagathics obtained' : 'No reliable supply this term'); done(); return true; }
  if (a === 'anastop') { const x = G.stopAna(g); pushBlock(g, `Ageing (anagathics stopped): ${x.total}`, { t: x.row.t, fx: x.row.loss.length ? [{ loss: x.row.loss }] : [] }); report(g); done(); return true; }
  if (a === 'licence' || a === 'nolic') {
    if (a === 'licence') { const r = G.licenseExam(g); noted('licence'); report(g); if (r.ok) { t.phase = G.needsAgeingNow(g) ? 'ageing' : 'end'; return done(), true; } }
    t.phase = 'advance'; done(); return true;
  }
  if (a === 'commission' || a === 'nocomm') {
    if (a === 'commission') { const r = G.commission(g); noted('commission'); report(g); if (r.ok) { if (r.bonus) pushBlock(g, 'Commissioned: rank 1 officer', { fx: [{ skill: r.bonus }] }); t.phase = G.needsAgeingNow(g) ? 'ageing' : 'end'; return done(), true; } }
    t.phase = 'advance'; done(); return true;
  }
  if (a === 'advance') {
    const r = G.advance(g); noted('advance'); report(g);
    const title = K.rankTitle(t.career, t.assign, r.rank, G.rec(g, t.career).officer);
    if (r.ok && r.bonus) pushBlock(g, `Rank ${r.rank}${title ? ' ' + title : ''}: bonus`, { fx: [{ skill: r.bonus }] });
    if (r.lic) pushBlock(g, `Licensed rank ${g.licensed.lrank} ${G.licTitle(g)}: bonus`, { fx: [{ skill: r.lic }] });
    t.phase = G.needsAgeingNow(g) ? 'ageing' : 'end'; done(); return true;
  }
  if (a === 'ageing') { const x = G.ageing(g); t.aged = true; pushBlock(g, `Ageing: ${x.total}`, { t: x.row.t, fx: x.row.loss.length ? [{ loss: x.row.loss }] : [] }); report(g); done(); return true; }
  if (a === 'toend') { t.phase = 'end'; done(); return true; }
  if (a === 'endterm') {
    if (t.skillRolls > 0 && !(await confirmBox(`${t.skillRolls} skill roll${t.skillRolls > 1 ? 's' : ''} not taken. End the term anyway?`, 'End the term'))) return true;
    const how = b.dataset.how; const cid = t.career; const closed = G.closeTerm(g);
    if (how === 'leave') G.rec(g, cid).left = true;
    if (closed.released) g.forced = null;
    done(); return true;
  }
  if (a === 'fx') { const blk = findBlock(g, b.dataset.b); if (blk) { applyFx(g, blk, +b.dataset.i, b, root); report(g); if (g.step === 'muster') (g.musterRolls = g.musterRolls || []).push(...g.log.slice(n0).map(l => l.label)); done(); } return true; }
  // muster
  if (a === 'ben') {
    const cid = b.dataset.c; const r = G.rec(g, cid); const sel = val(`wz-bdm-${cid}`); let dm = 0; if (sel !== undefined && sel !== '') { dm = r.benDMs[+sel]; r.benDMs.splice(+sel, 1); }
    const res = G.rollBenefit(g, cid, b.dataset.k, dm); if (res.refused) { toast(res.refused); return true; } report(g);
    if (res.twice) toast('13+: Roll Twice. Two more rolls on this career (CB3 p.4)');
    if (res.opts) { if (res.opts.length === 1) G.applyBenefit(g, res.opts[0], `${G.career(cid).name} benefit`); else pushBlock(g, `${G.career(cid).name} benefit ${res.row}: ${res.cell}`, { fx: [{ opts: res.opts.map(o => [o.map(x => x.label).join(' and '), [{ benefitApply: o }]]) }] }); }
    (g.musterRolls = g.musterRolls || []).push(...g.log.slice(n0).map(l => l.label));
    done(); return true;
  }
  if (a === 'medbill') { const inj = g.injuries[+b.dataset.i]; inj.bill = G.medicalBill(g, inj); report(g); (g.musterRolls = g.musterRolls || []).push(...g.log.slice(n0).map(l => l.label)); done(); return true; }
  if (a === 'restore') { const inj = g.injuries[+b.dataset.i]; for (const p of inj.picks) G.addChar(g, p.k, -p.d, 'medical care'); g.debt += inj.bill.cost; inj.restored = true; done(); return true; }
  if (a === 'norestore') { g.injuries[+b.dataset.i].declined = true; done(); return true; }
  if (a === 'rollextra') { rollExtras(g); for (const l of g.log.slice(n0)) logRoll({ label: `${g.ch.name || 'New Traveller'}: ${l.label}`, total: l.total }); done(); return true; }
  if (a === 'create') { const out = finishRecord(g, rec); store.put('chars', out, 0); onDone?.(out.id); rerender(); toast(`${out.name} created`); return true; }
  return false;
}
function report(g) { const l = g.log.at(-1); if (l) logRoll({ label: `${g.ch.name || 'New Traveller'}: ${l.label}`, total: l.total }); }
// The benefit choice blocks use a special effect
const _apply = applyFx;
export { _apply as applyFx, finishRecord };

function finishRecord(g, rec, o = campOpts()) {
  // the skills package is no longer given per Traveller: the crew shares it out afterwards (skillpkg.js, HR-21)
  g.hooks.push(...LF.familyHooks(g));
  for (const l of Object.values(g.links || {})) { if (!l.other) continue; const other = store.get('chars', l.other); const upd = G.applyLink(g, l, other); if (upd) { store.put('chars', upd, 0); (g.linkNotes = g.linkNotes || []).push(`Connection (Core p.19) with ${other.name}${l.event ? ': ' + l.event : ''}`); } }
  const out = { ...G.toRecord(g), id: rec.id };
  if (g.linkNotes?.length) out.notes = [out.notes, ...g.linkNotes].join('\n');
  if (g.phys?.height) out.physical = { ...g.phys };
  const fr = LF.familyRecord(g); if (fr) out.family = fr;
  out.notes = [g.phys?.height && `Appearance: ${LF.looksLine(g.phys)}`, fr && `Family: ${LF.familyLine(g)}`, out.notes].filter(Boolean).join('\n');
  if (!o.contacts) out.contacts = out.contactsText;
  else out.contacts = out.contacts.flatMap(c => { G.setRollContext(`${c.kind} ${c.name || ''}: Affinity, Enmity, Power, Influence (Companion p.24-29)`); const r = C.generateContact(c.kind, c.name); return [{ ...r.contact, id: c.id, name: c.name, notes: [c.notes, ...(r.log || [])].filter(Boolean).join(' · ') }, ...r.spawned]; });   // Companion p.24-29
  if (o.wlt) out.chars.WLT = Math.max(0, Math.min(15, (+out.chars.SOC || 0) + g.cashRolls - (g.injured ? 1 : 0) - (g.anaUsed ? 3 : 0)));
  rollExtras(g, o);   // anything not rolled on the Finish screen is rolled now, and logged
  for (const [k, K2] of EXTRA_ROLLS) if (o[k]) out.chars[K2] = g.extra[K2];
  if (o.effSoc) out.effSoc = out.chars.SOC;
  if (o.jumpSickness) { const n = G.roll('2D'); const r = C.jumpTN(n, out.chars.END, null, charDM); out.jumpTN = { ...r, at: null }; }
  delete out.wiz;
  return out;
}
