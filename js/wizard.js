// World Builder's Handbook system creation wizard
import * as store from './store.js';
import * as W from './wbh.js';
import * as WW from './wbh-world.js';
import * as WS from './wbh-social.js';
import { ehex, unhex, parseUWP, makeUWP, tradeCodes } from './rules.js';
import { $, esc, renderInto, toast, confirmBox, askClaude, claudeHTML, getSample } from './ui.js';
import { claudeContext } from './mapx.js';
import { nameBtn } from './names-ui.js';
import * as WT from './worldtags.js';
import * as WTU from './worldtags-ui.js';
import { hexCR, hexId, selectHex } from './map.js';
import * as SB from './sheet-ui.js';

const fmt = W.fmt;
let draftId = null;
let sampleOK = null;
const ui = { drawer: null };   // Option B (spec 27): the switch and steps menus, the Options, name and start drawers
getSample().then(s => { sampleOK = !!s; });

const STEPS = [
  { key: 'primary', title: 'Primary star', pages: 'WBH p.14-22, 219-231', intro: 'Roll the primary star\'s type, class and subtype, then its mass, diameter, temperature and luminosity, and the system age. Peculiar results (black holes, pulsars, neutron stars, nebulae, protostars, star clusters and anomalies) follow the Special Circumstances chapter.' },
  { key: 'companions', title: 'Other stars', pages: 'WBH p.23-31', intro: 'Check for a companion to the primary and for Close, Near and Far secondary stars (each 10+ on 2D with DMs). Each non-primary star is rolled on the Non-Primary table. White dwarfs, neutron stars and black holes get progenitor stars and ages.' },
  { key: 'counts', title: 'Number of worlds', pages: 'WBH p.36-38, 227-229', intro: 'Gas giants exist on 9− and planetoid belts on 8+. Terrestrial planets are 2D−2 (minimum D3+2), plus D3−1. Brown dwarfs, dead stars and young systems change these rolls.' },
  { key: 'orbits', title: 'Orbits and placement', pages: 'WBH p.38-52', intro: 'Work out the allowable orbits around each star, the habitable zone centre orbit (HZCO), the baseline number and orbit, the spread between orbits, empty and anomalous orbits, and then place each world.' },
  { key: 'sizes', title: 'Sizes, moons and rings', pages: 'WBH p.54-78', intro: 'Size each terrestrial planet and gas giant and roll significant moons and rings. Then every world and moon gets a diameter, composition, density, gravity and mass, and every moon an orbit.' },
  { key: 'candidates', title: 'Choose the mainworld', pages: 'WBH p.59, 79-100', intro: 'Worlds and moons in the habitable zone are mainworld candidates. Each gets a quick Atmosphere and Hydrographics roll so you can compare them. Pick the one you want.' },
  { key: 'physical', title: 'Physical detail', pages: 'WBH p.79-147', intro: 'For every world and moon: atmosphere (pressure, oxygen, taints, exotic chemistry), hydrographics and liquids, rotation, axial tilt and tidal lock, albedo, greenhouse and temperatures, seismic stress, native life, resources and habitability. Belts get span, composition, bulk and significant bodies.' },
  { key: 'social', title: 'Mainworld society', pages: 'WBH p.148-209, Core p.252-261', intro: 'Population and its P value, government, law level, starport, tech level and bases, then population concentration and culture. This produces the UWP and trade codes.' },
  { key: 'secondary', title: 'Other settled worlds', pages: 'WBH p.155-197', intro: 'Which other worlds and moons have people: their population, government, classification (colony, farm, freeport, military base, mine, penal colony, research base), law, tech level, spaceport and culture.' },
  { key: 'review', title: 'Review and save', pages: '', intro: 'Check the results, add notes, and save the system to the sector map.' },
];
const RULE_DEFAULTS = {
  unusual: false, variance: true, keepUWP: true, peculiar: 'detail', dimStar: true, hill: false, runaway: true, youngO2: false, outerHyd: false,
  // hybrid and realism options (spec 09, house rule HR-5)
  starMix: 'wbh', bdPrimaries: false, fMultDM: 'wbh', giants: 'wbh', giantPlacement: 'random', hzModel: 'wbh',
  fiType: false, popModel: 'wbh', mainworldBy: 'habitability', tlFloor: 'warn', secondaryCap: false, preset: 'wbh',
};
// Presets set the hybrid and realism options in one go; any later change shows "Custom"
export const PRESETS = {
  wbh: { label: 'WBH (book rules)', set: { starMix: 'wbh', bdPrimaries: false, fMultDM: 'wbh', giants: 'wbh', giantPlacement: 'random', hzModel: 'wbh', fiType: false, popModel: 'wbh', mainworldBy: 'habitability', tlFloor: 'warn', secondaryCap: false } },
  hybrid: { label: 'Hybrid (WBH + First In)', set: { starMix: 'wbh', bdPrimaries: false, fMultDM: 'wbh', giants: 'wbh', giantPlacement: 'random', hzModel: 'wbh', fiType: true, popModel: 'mspr', mainworldBy: 'habitability', tlFloor: 'raise', secondaryCap: true } },
  real: { label: 'Hybrid + realism (house rule HR-5)', set: { starMix: 'real', bdPrimaries: true, fMultDM: 'real', giants: 'real', giantPlacement: 'snowline', hzModel: 'optimistic', fiType: true, popModel: 'mspr', mainworldBy: 'habitability', tlFloor: 'raise', secondaryCap: true } },
};
const PRESET_KEYS = Object.keys(PRESETS.wbh.set);
const presetOf = o => Object.keys(PRESETS).find(k => PRESET_KEYS.every(x => o[x] === PRESETS[k].set[x])) || 'custom';
const prefPreset = () => store.get('meta', 'wizard')?.preset || 'wbh';
const blankDraft = hex => { const pr = PRESETS[prefPreset()] ? prefPreset() : 'wbh'; return { id: hex, hex, name: '', step: 0, sys: {}, logs: {}, done: {}, opts: { ...RULE_DEFAULTS, ...PRESETS[pr].set, preset: pr }, claude: {} }; };
export function openFor(hex) {
  if (!hex) return;
  let d = store.get('drafts', hex);
  if (!d) {
    d = blankDraft(hex);
    const existing = store.get('systems', hex);
    if (existing) {
      d.name = existing.name;
      if (existing.wbh) { d.sys = JSON.parse(JSON.stringify(existing.wbh)); d.sys.worldTags = existing.worldTags ? JSON.parse(JSON.stringify(existing.worldTags)) : []; STEPS.forEach(s => (d.done[s.key] = true)); d.step = STEPS.length - 1; }
    }
    store.put('drafts', d, 0);
  }
  draftId = hex;
}

function runStep(d, key) {
  const sys = d.sys;
  sys.name = d.name;
  const existing = store.get('systems', d.hex);
  const ex = existing && d.opts.keepUWP ? parseUWP(existing.uwp) : null;
  sys.existing = ex;
  d.opts = { ...RULE_DEFAULTS, ...d.opts };
  sys.rules = { ...d.opts };
  let log;
  switch (key) {
    case 'primary': log = W.stepPrimary(sys, { unusual: d.opts.unusual, variance: d.opts.variance, peculiar: d.opts.peculiar, starMix: d.opts.starMix, bdPrimaries: d.opts.bdPrimaries }); break;
    case 'companions': log = W.stepCompanions(sys); break;
    case 'counts': log = W.stepWorldCounts(sys); break;
    case 'orbits': log = W.stepOrbits(sys); break;
    case 'sizes': log = [...W.stepSizes(sys), ...WW.stepDims(sys)]; break;
    case 'candidates':
      log = WW.stepCandidates(sys);
      if (ex) {
        // The existing mainworld takes the place of the best-fitting body (WBH p.13: start from the known mainworld)
        const bodies = [];
        (sys.worlds || []).forEach(w => {
          if (w.type === 'Terrestrial' || (w.type === 'Planetoid Belt' && ex.size === 0)) bodies.push({ world: w.id, moon: null, size: w.size, hz: (sys.candidates || []).some(c => c.world === w.id && c.moon == null) });
          w.moons.forEach((m, i) => bodies.push({ world: w.id, moon: i, size: m.size, hz: (sys.candidates || []).some(c => c.world === w.id && c.moon === i) }));
        });
        const best = bodies.sort((a, b) => (b.hz - a.hz) || Math.abs(a.size - ex.size) - Math.abs(b.size - ex.size))[0];
        if (best) { sys.main = { world: best.world, moon: best.moon }; setMainSize(sys, ex.size); }
        log.push(`This hex already has a mainworld (${existing.uwp}). It replaces ${W.mainworldBody(sys)?.name || 'a body'}, which now has Size ${ehex(ex.size)}; its Atmosphere and Hydrographics are kept in the next steps. Choose another body if you prefer.`);
      }
      break;
    case 'physical': {
      const input = ex ? { atm: ex.atm, hyd: ex.hyd } : {};
      if (ex) setMainSize(sys, ex.size);
      if (ex && W.mainworldBody(sys)) log = [`Keeping the existing Atmosphere ${ehex(ex.atm)} and Hydrographics ${ehex(ex.hyd)}.`];
      log = [...(log || []), ...WW.stepPhysical(sys, input)];
      break;
    }
    case 'social':
      if (ex) {
        log = WS.stepSocial(sys);
        Object.assign(sys.social, { port: ex.port, pop: ex.pop, gov: ex.gov, law: ex.law, tl: ex.tl });
        recalcSocial(sys);
        if (sys.social.tlFloor) sys.social.tlFloor.raisedFrom = null;
        log.push(`Existing UWP kept: ${existing.uwp}. Bases and P value were rolled; edit anything below.`);
        if (d.opts.popModel === 'mspr' || d.opts.tlFloor === 'raise') {
          const mw = sys.mw || {}; const f = WS.tlFloors(ex.pop, mw.mspr, mw.minTL ?? 0);
          if (ex.pop > (mw.mspr ?? 0)) log.push(`Population exceeds what the world can feed (MSPR ${mw.mspr ?? 0}): imports, domes or arcologies. The published digits stand (FI p.91).`);
          if (ex.pop > 0 && ex.tl < f.floor) log.push(`The published TL${ex.tl} is below the floor TL${f.floor} (First In ${f.fi}, WBH ${f.wbh}); the published digit stands (FI p.94, WBH p.133).`);
        }
      } else log = WS.stepSocial(sys);
      // world tags (ruling R-10): rolled after the society, so they can be checked against it
      {
        const f = draftFacts(sys); const prev = store.get('systems', d.hex)?.worldTags;
        log.push('World tags (ruling R-10, campaign/WORLD_TAGS.md): d66 on Table A and Table B; a result that clashes with this world is rolled again.');
        if (prev?.length) { const r = WT.repair(prev, f, log); sys.worldTags = r.tags; if (!r.changed.length) log.push(`Kept the saved tags: ${WT.describe(r.tags).map(x => x.split(' (')[0]).join(', ')}`); }
        else sys.worldTags = WT.rollTags(f, log);
      }
      break;
    case 'secondary': log = WS.stepSecondary(sys); break;
    default: log = [];
  }
  d.logs[key] = log;
  d.done[key] = true;
  // later steps are now stale
  const i = STEPS.findIndex(s => s.key === key);
  STEPS.slice(i + 1).forEach(s => { if (d.done[s.key]) d.done[s.key] = 'stale'; });
  d.claude[key] = null;
}

function setMainSize(sys, size) {
  const mb = W.mainworldBody(sys); if (!mb) return;
  const t = mb.m || mb.w;
  if (t.size === size && t.code === ehex(size)) return;
  t.size = size; t.code = ehex(size);
  if (!mb.m && size === 0 && t.type === 'Terrestrial') t.type = 'Planetoid Belt';
  WW.bodyDims(sys, { w: mb.w, m: mb.m, mi: sys.main.moon, obj: t, isMoon: !!mb.m }, null);
}
const draftFacts = sys => WT.factsOf(parseUWP(sys.social?.uwp), { codes: sys.social?.codes, zone: sys.zone, mw: sys.mw });
// After an edit to the society or the mainworld, reroll any world tag that now clashes (ruling R-10)
function fixTags(sys) {
  if (!sys.worldTags?.length || !sys.social?.uwp) return;
  const r = WT.repair(sys.worldTags, draftFacts(sys));
  if (r.changed.length) { sys.worldTags = r.tags; toast(`World tags changed to fit: ${r.changed.map(c => `${WT.TAG[c.from]?.name || 'none'} → ${WT.TAG[c.to]?.name || 'none'}`).join(', ')}`); }
}
const recalcSocial = sys => { WS.recalcMain(sys); fixTags(sys); };
const recalcSlot = (sys, s) => W.recalcSlot(sys, s);

const starStr = s => s ? `${s.type || s.special || '?'}${s.sub ?? ''}${s.cls ? ' ' + s.cls : ''}` : '';
function soFar(d) {
  const sys = d.sys, st = sys.stars || [], c = sys.counts, hz = sys.groupInfo?.[0]?.hzco;
  const kv = [['Primary', st[0] ? `${esc(starStr(st[0]))}${st[0].mass != null ? ` · ${esc(fmt(st[0].mass, 2))} ☉` : ''}` : ''],
    ['Other stars', d.done.companions ? (st.length > 1 ? esc(st.slice(1).map(starStr).join(', ')) : 'none') : ''],
    ['Habitable zone', hz != null ? `Orbit ${esc(fmt(hz, 2))} (HZCO)` : ''],
    ['Gas giants', c ? c.gg ?? 0 : ''], ['Belts', c ? c.pb ?? 0 : ''], ['Terrestrial', c ? c.tp ?? 0 : ''],
    ['Mainworld', sys.mw?.name ? esc(sys.mw.name) : ''], ['UWP', sys.social?.uwp ? `<span class="mono">${esc(sys.social.uwp)}</span>` : '']];
  return `<dl class="b-kv">${kv.map(([k, v], i) => `<dt>${k}</dt><dd>${v === '' ? `<span class="b-sub">step ${[1, 2, 4, 3, 3, 3, 6, 8][i]}</span>` : v}</dd>`).join('')}</dl>`;
}
function draftRows(d) {
  const drafts = store.all('drafts'), built = store.all('systems').filter(x => x.wbh);
  return [['Drafts in progress', drafts.map(x => [`${esc(x.name || 'Unnamed')} · hex ${esc(x.hex)}`, `step ${x.step + 1} of ${STEPS.length}`, `data-open="${esc(x.id)}"`, { on: d && x.id === d.id }])],
    ['Built with the wizard', built.map(x => [`${esc(x.name)} · ${esc(x.id)}`, esc(x.uwp || ''), `data-open="${esc(x.id)}"`])]];
}
function overlay(d) {
  const o = ui.drawer; if (!o) return '';
  if (o === 'menu:switch') { const g = draftRows(d); return SB.menu('Drafts and systems', [...g.flatMap(([t, r]) => r.length ? [t, ...r] : []), 'Draft', ['Start another system…', 'Pick a hex', 'data-drawer="start"'], ...(d ? [['Close this draft', 'It stays in Drafts in progress', 'data-act="close"'], ['Discard this draft…', 'A saved version of the system stays on the map', 'data-act="discard"', { danger: true }]] : [])]); }
  if (o === 'menu:steps' && d) return SB.menu('Steps', STEPS.map((x, i) => [`${i + 1}. ${esc(x.title)}`, `${d.done[x.key] === true ? 'done' : d.done[x.key] === 'stale' ? 'to re-check' : i > 0 && !canReach(d, i) ? 'not reached yet' : 'not rolled'}${x.pages ? ' · ' + esc(x.pages) : ''}`, `data-go="${i}" ${i > 0 && !canReach(d, i) ? 'disabled' : ''}`, { on: i === d.step }]));
  if (o === 'start') return SB.drawer('Start a system', `<div class="row wrap"><label>Hex<input id="wz-hex" value="${firstEmpty()}" inputmode="numeric" maxlength="4" class="short" pattern="[0-9]{4}"></label>${presetHTML(prefPreset(), 'wz-pref')}</div>
    <button class="primary" data-act="start" style="width:100%;margin-top:10px">Start a system</button>
    <p class="small muted">Or tap a hex on the map and choose Create with the WBH wizard. If the hex already has a world (for example, from imported sector data), the wizard keeps its UWP and builds the rest of the system around it.</p>`);
  if (!d) { ui.drawer = null; return ''; }
  if (o === 'name') return SB.drawer('System name', `<label>System name<span class="name-row"><input class="name-input" id="wz-name" value="${esc(d.name)}" placeholder="System name">${nameBtn('system', 'wz-name', { uwp: d.sys.social?.uwp || '', zone: d.sys.zone || '' })}</span></label>${mwNameHTML(d)}`);
  if (o === 'options') return SB.drawer('Options', `${presetHTML(presetOf(d.opts))}
    <p class="small muted">The preset sets the hybrid and realism options. Hybrid adds First In population, tech floors, secondary caps and world types; Hybrid + realism also uses a realistic star mix, a temperature-shifted habitable zone and realistic gas giants beyond the snow line. Roll a step again to apply a change.</p>
    ${STEPS.filter(x => OPTS[x.key]).map(x => `<h3 class="b-lbl" style="margin:14px 0 4px">${STEPS.indexOf(x) + 1}. ${esc(x.title)}</h3>${optionsHTML(d, x.key, false)}`).join('')}
    ${store.get('systems', d.hex)?.uwp ? `<h3 class="b-lbl" style="margin:14px 0 4px">6. Choose the mainworld</h3><label class="check"><input type="checkbox" id="wz-keep" ${d.opts.keepUWP ? 'checked' : ''}> Keep this hex's existing UWP (${esc(store.get('systems', d.hex).uwp)})</label>` : ''}
    <details class="small" style="margin-top:14px"><summary>Optional rules and interpretations</summary>${INTERP}</details>`, { wide: true });
  ui.drawer = null; return '';
}
const firstEmpty = () => { for (let c = 1; c <= 8; c++) for (let r = 1; r <= 10; r++) { const h = hexId(c, r); if (!store.get('systems', h)) return h; } return '0101'; };

export function render(root) {
  const d = draftId && store.get('drafts', draftId);
  if (!d) { renderInto(root, startView() + overlay(null)); return; }
  const cur = STEPS[d.step], last = cur.key === 'review';
  const pr = PRESETS[presetOf(d.opts)]?.label || 'Custom options';
  const bar = `<div class="b-wzbar" aria-hidden="true">${STEPS.map((x, i) => `<span class="${i === d.step ? 'on' : d.done[x.key] === true ? 'done' : d.done[x.key] === 'stale' ? 'stale' : ''}"></span>`).join('')}</div>`;
  const title = d.name ? `${d.name} · hex ${d.hex}` : `Draft · hex ${d.hex}`;
  const rollBtn = !last ? `<button data-act="roll" class="${d.done[cur.key] ? '' : 'primary'}">${d.done[cur.key] ? 'Re-roll<span class="b-dk"> this step</span>' : 'Roll this step'}</button>` : '';
  const nextBtn = last ? `<button class="primary" data-act="save" ${!d.sys.social ? 'disabled' : ''}>Save system to the map</button>`
    : `<button class="${d.done[cur.key] ? 'primary' : ''}" data-go="${d.step + 1}" ${!d.done[cur.key] ? 'disabled' : ''}>Next: ${esc(STEPS[d.step + 1].title.toLowerCase())} ›</button>`;
  const step = `<section class="b-blk b-wzstep">
    <div class="b-bh"><div><span class="b-lbl">Step ${d.step + 1} of ${STEPS.length}${cur.pages ? ` · ${esc(cur.pages.replace(/-/g, '–'))}` : ''}</span><h2 class="b-title">${esc(cur.title)}</h2></div>
      <button class="b-pen word b-ph" data-drawer="menu:steps">Steps ▾</button><div class="b-dk b-wzbtns"><button data-go="${d.step - 1}" ${d.step === 0 ? 'disabled' : ''}>‹ Back</button>${rollBtn}${nextBtn}</div></div>
    <div class="b-ph">${bar}</div>
    <p class="b-sub" style="margin:0">${esc(cur.intro)}</p>
    ${d.done[cur.key] === 'stale' ? '<p class="warn" style="margin:0">An earlier step changed since this one was rolled. Roll it again, or keep these results if they still fit.</p>' : ''}
    ${!d.done[cur.key] && !last ? `<p class="b-sub" style="margin:0">Not rolled yet.${OPTS[cur.key] ? ' This step has options: <button class="b-pen word" data-drawer="options">Options</button>' : ''}</p>` : ''}
    <div class="results">${d.done[cur.key] || last ? results(d, cur.key) : ''}</div>
    ${d.logs[cur.key]?.length ? logHTML(d.logs[cur.key]) : ''}
    ${(cur.key === 'candidates' && d.done[cur.key]) || last ? mwNameHTML(d) : ''}
    ${sampleOK !== false && (d.done[cur.key] || last) ? `<div class="claude-box">
      <div class="row wrap"><button data-act="ask">${last ? 'Ask Claude to describe this system' : 'Ask Claude about this step'}</button><input id="wz-q" placeholder="Optional question, e.g. is this habitable for humans?" aria-label="Question for Claude"></div>
      <div id="wz-claude" class="claude-out" aria-live="polite">${d.claude[cur.key] ? claudeHTML(d.claude[cur.key]) : ''}</div></div>` : ''}
    <p class="b-sub b-dk" style="font-size:12px;margin:0">Each table above can be changed in place. Changing a step marks the later steps to re-check.</p>
  </section>`;
  const rail = `<section class="b-blk b-wzrail" style="padding:0;gap:0">${STEPS.map((x, i) => { const ok = d.done[x.key] === true, st = d.done[x.key] === 'stale';
    return `<button class="b-lr${i === d.step ? ' on' : ''}" data-go="${i}" ${i > 0 && !canReach(d, i) ? 'disabled' : ''}><span><b>${i + 1}</b>${esc(x.title)}</span><span class="${ok ? 'pos' : st ? 'warn' : ''}">${i === d.step ? '●' : ok ? '✓' : st ? '!' : ''}</span></button>`; }).join('')}</section>`;
  const g = draftRows(d);
  const side = `${SB.blk('System so far', soFar(d))}
    ${g.map(([t, r]) => `<section class="b-blk" style="gap:0"><div class="b-bh b-cuph"><h3 class="b-lbl">${t}</h3><span class="b-sub">${r.length}</span></div>${r.map(([a, b2, at, o]) => `<button class="b-lr${o?.on ? ' on' : ''}" ${at}><span>${a}</span><span class="b-sub">${b2} ›</span></button>`).join('') || '<p class="b-sub" style="margin:6px 0 0">None yet.</p>'}</section>`).join('')}
    ${SB.blk('Start another', `<button data-drawer="start">Start a system…</button><p class="b-sub" style="font-size:12px;margin:0">Or tap a hex on the map and choose Create with the wizard.</p>`)}`;
  renderInto(root, `<div class="b-sheet b-wiz">
    <div class="b-ph">${SB.switcher(title, { tools: '<button class="b-sq" data-drawer="options">Options</button>' })}
      <div class="b-sub" style="margin-top:6px">Preset: ${esc(pr)} · every roll shows its page · <button class="b-pen word" data-drawer="name">Name</button></div></div>
    <div class="b-dk b-sub">World Builder's Handbook wizard · rolls every stage, shows each roll with its page, lets you change any result</div>
    <div class="b-wzcols">
      <div class="b-dk b-wzleft">${SB.blk('Draft', `<div class="b-bh"><b class="b-title" style="font-size:20px">${esc(d.name || `Hex ${d.hex}`)}</b>${SB.pen('name', 'Edit the system name')}</div>
        <div class="b-sub">${d.name ? `Hex ${esc(d.hex)} · ` : ''}${esc(pr)} · <button class="b-pen word" data-drawer="options">Options</button></div>
        <div class="b-sub"><button class="b-pen word" data-drawer="menu:switch">Switch draft ▾</button></div>`)}
        ${rail}${!allDone(d) ? '<button data-act="rollall">Roll all remaining steps</button>' : ''}</div>
      <div class="b-wzmid">${step}
        <div class="b-ph b-wzbtns">${d.step > 0 ? `<button data-go="${d.step - 1}" aria-label="Back">‹</button>` : ''}${rollBtn}${nextBtn}</div>
        <div class="b-ph b-sub" style="text-align:center">${!allDone(d) ? '<button class="b-pen word" data-act="rollall">Roll all remaining steps</button> · ' : ''}<button class="b-pen word" data-drawer="menu:switch">Drafts and built systems</button></div></div>
      <div class="b-dk b-wzright">${side}</div>
    </div></div>${overlay(d)}`);
}
const OPTS = {
  primary: [['starMix', 'Primary star mix', [['wbh', 'WBH table (p.15)'], ['real', 'Realistic mix: 70% red dwarfs (realism)']]], ['bdPrimaries', 'Brown dwarf primaries in the realistic mix (weight 250)'], ['unusual', 'Use the Unusual column for Special results (more exotic stars, p.15)'], ['variance', 'Vary mass and diameter by up to 20% (p.19)'], ['peculiar', 'Peculiar primary (black hole, pulsar, nebula and so on, p.16)', [['detail', 'Use it as rolled'], ['reroll', 'Roll again'], ['resolve', 'Resolve with 1D: neutron star or black hole']]]],
  companions: [['fMultDM', 'F primaries and multiplicity', [['wbh', 'DM+1 for F primaries (p.23)'], ['real', 'No DM for F primaries (realism)']]]],
  counts: [['giants', 'Gas giants', [['wbh', 'WBH rolls (p.36)'], ['real', 'Realistic odds by star type (realism)']]]],
  candidates: [['hzModel', 'Habitable zone', [['wbh', 'HZCO ±1 Orbit# (p.41)'], ['optimistic', 'Optimistic, by star temperature (Kopparapu 2014)'], ['conservative', 'Conservative, by star temperature (Kopparapu 2014)']]]],
  social: [['popModel', 'Population', [['wbh', 'WBH 2D−2 (p.148)'], ['mspr', 'Carrying capacity, MSPR (First In p.91)']]], ['tlFloor', 'TL below what the population needs', [['warn', 'Warn only'], ['raise', 'Raise the TL (First In p.94)']]], ['mainworldBy', 'Mainworld', [['habitability', 'Keep the step 6 choice'], ['population', 'Largest population (First In p.92)']]]],
  secondary: [['secondaryCap', 'First In cap on other worlds\' populations (p.92)']],
  orbits: [['hzModel', 'Habitable zone', [['wbh', 'HZCO ±1 Orbit# (p.41)'], ['optimistic', 'Optimistic, by star temperature (Kopparapu 2014)'], ['conservative', 'Conservative, by star temperature (Kopparapu 2014)']]], ['giantPlacement', 'Gas giant slots', [['random', 'Random (p.51)'], ['snowline', 'At or beyond the snow line (realism)']]], ['dimStar', 'Very dim stars in a close pair hold their own planets (optional rule 2, p.38)'], ['hill', 'Use Hill spheres for multi-star orbits (alternate method, p.40-41)']],
  physical: [['fiType', 'First In world type labels (house mapping)'], ['runaway', 'Runaway greenhouse checks (p.97-98)'], ['youngO2', 'Less oxygen on worlds younger than 3.5 Gyr (optional, p.81)'], ['outerHyd', 'Outer-system hydrographics (method 2, p.101)']],
};
function presetHTML(cur, id = 'wz-preset') {
  return `<label>Preset<select id="${id}">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}${cur === 'custom' ? '<option value="custom" selected>Custom</option>' : ''}</select></label>`;
}
function optionsHTML(d, key, preset = true) {
  const o = OPTS[key]; if (!o) return '';
  return `<div class="row wrap opts">${preset && key === 'primary' ? presetHTML(presetOf(d.opts)) : ''}${o.map(([k, label, choices]) => choices
    ? `<label>${esc(label)}<select id="wz-opt-${k}">${choices.map(([v, t]) => `<option value="${v}" ${d.opts[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`
    : `<label class="check"><input type="checkbox" id="wz-opt-${k}" ${d.opts[k] ? 'checked' : ''}> ${esc(label)}</label>`).join('')}</div>`;
}
// Logs: lines starting "§ " open a collapsible section per world
function logHTML(lines) {
  const li = l => `<li class="${/^\s/.test(l) ? 'sub' : ''}">${esc(l.trim())}</li>`;
  const head = []; const secs = [];
  for (const l of lines) { if (l.startsWith('§ ')) secs.push({ t: l.slice(2), l: [] }); else if (secs.length) secs[secs.length - 1].l.push(l); else head.push(l); }
  return `<details class="log" open><summary>Rolls and maths</summary><ol>${head.map(li).join('')}</ol>
    ${secs.map((x, i) => `<details class="log-sec" ${i === 0 && /mainworld/.test(x.t) ? 'open' : ''}><summary>${esc(x.t)}</summary><ol>${x.l.map(li).join('')}</ol></details>`).join('')}</details>`;
}
const canReach = (d, i) => STEPS.slice(0, i).every(s => d.done[s.key]);
const allDone = d => STEPS.slice(0, -1).every(s => d.done[s.key] === true);

const INTERP = `<p>The wizard follows the World Builder's Handbook for every world and moon, including the Special Circumstances chapter. Optional rules can be switched on or off at the step they affect. Where the book leaves a value open, the wizard makes one of these choices and marks it "interpretation" in the log:</p><ul>
      <li>Gas giants use Size F for the tidal lock Size DM.</li>
      <li>Extremely dense corrosive and insidious atmospheres (10+ bar), and Gas atmospheres G (100+) and H (1,000+), are rolled on a log scale up to 1,000 or 10,000 bar.</li>
      <li>Unusual (F) atmospheres other than the dense types take their pressure from a random exotic density.</li>
      <li>Runaway greenhouse worlds and very hot subtypes have their greenhouse factor raised until they reach the stated temperature; magma surfaces are at least 1,500 K.</li>
      <li>A dead companion star's progenitor is made heavy enough to have died within the system's age.</li>
      <li>Life away from the habitable zone: one system-wide roll, and a natural 12 picks one body at random.</li>
      <li>Belt bulk uses 1D+2, following the book's worked examples.</li>
      <li>Secondary worlds answer to the mainworld unless it is balkanised; then each is independent on 1D 4+.</li>
      <li>Bodies smaller than Size 2 have no atmosphere.</li>
    </ul>`;

function startView() {
  const drafts = store.all('drafts');
  const systems = store.all('systems');
  const firstEmpty = (() => { for (let c = 1; c <= 8; c++) for (let r = 1; r <= 10; r++) { const h = hexId(c, r); if (!store.get('systems', h)) return h; } return '0101'; })();
  return `<section class="card">
    <h2>World Builder's Handbook system wizard</h2>
    <p>Build a star system step by step. The wizard rolls the dice and does the maths for each stage, shows every roll with its page reference, and lets you change any result before moving on.</p>
    <div class="row wrap"><label>Hex<input id="wz-hex" value="${firstEmpty}" inputmode="numeric" maxlength="4" class="short" pattern="[0-9]{4}"></label>${presetHTML(prefPreset(), 'wz-pref')}<button class="primary big" data-act="start">Start a system</button></div>
    <p class="small muted">The preset sets the hybrid and realism options for new systems. Hybrid adds First In population, tech floors, secondary caps and world types; Hybrid + realism also uses a realistic star mix, a temperature-shifted habitable zone and realistic gas giants beyond the snow line. Each option can be changed at its step.</p>
    <p class="small muted">Tip: on the Map tab, tap a hex and choose "Create with the WBH wizard". If the hex already has a world (for example, from imported sector data), the wizard keeps its UWP and builds the rest of the system around it.</p>
    <details class="small"><summary>Optional rules and interpretations</summary>${INTERP}</details>
  </section>
  ${drafts.length ? `<section class="card"><h3>Drafts in progress</h3><ul class="near">${drafts.map(x => `<li><button class="link" data-open="${esc(x.id)}">${esc(x.name || 'Unnamed')} <span class="muted">hex ${esc(x.hex)} · step ${x.step + 1} of ${STEPS.length}</span></button></li>`).join('')}</ul></section>` : ''}
  ${systems.filter(s => s.wbh).length ? `<section class="card"><h3>Systems built with the wizard</h3><ul class="near">${systems.filter(s => s.wbh).map(x => `<li><button class="link" data-open="${esc(x.id)}">${esc(x.name)} <span class="muted">${esc(x.id)} · ${esc(x.uwp)}</span></button></li>`).join('')}</ul></section>` : ''}`;
}

const num = (id, v, step = 'any', cls = 'short') => `<input id="${id}" data-f="${id}" type="number" step="${step}" inputmode="decimal" class="${cls}" value="${esc(v ?? '')}">`;

// "Mainworld takes the system name" (docs/04 Review): offered, never automatic
function mwNameHTML(d) {
  const mb = W.mainworldBody(d.sys || {});
  if (!mb) return '';
  const name = (d.name || '').trim();
  if (name && mb.name === name) return '';
  return `<div class="row wrap"><button class="ghost" data-act="mwname" ${name ? '' : 'disabled'}>Mainworld takes the system name</button><span class="small muted">${name ? `Renames ${esc(mb.name)} to ${esc(name)}.` : 'Name the system first.'}</span></div>`;
}
function results(d, key) {
  const sys = d.sys;
  if (key === 'primary' || key === 'companions') {
    const stars = sys.stars || [];
    return `<div class="scroll"><table><thead><tr><th>Star</th><th>Type</th><th>Sub</th><th>Class</th><th>Orbit#</th><th>Ecc</th><th>Mass ☉</th><th>Diam ☉</th><th>Temp K</th><th>Lum ☉</th><th></th></tr></thead><tbody>
    ${stars.map((s, i) => (key === 'primary' && i > 0) ? '' : `<tr><td>${esc(s.desig)}${s.role !== 'primary' ? ` <span class="muted small">${esc(s.role)}</span>` : ''}</td>
      <td><select id="st${i}-type" data-f="st${i}-type">${['', ...'OBAFGKM'].map(t => `<option ${t === (s.type || '') ? 'selected' : ''} value="${t}">${t || s.special || '—'}</option>`).join('')}</select></td>
      <td>${num(`st${i}-sub`, s.sub, 1)}</td>
      <td><select id="st${i}-cls" data-f="st${i}-cls">${['Ia', 'Ib', 'II', 'III', 'IV', 'V', 'VI'].map(c => `<option ${c === s.cls ? 'selected' : ''}>${c}</option>`).join('')}</select></td>
      <td>${i ? num(`st${i}-orbit`, s.orbit) : '—'}</td><td>${i ? fmt(s.ecc, 3) : '—'}</td>
      <td>${num(`st${i}-mass`, s.mass)}</td><td>${num(`st${i}-diam`, s.diam)}</td><td>${num(`st${i}-temp`, s.temp, 1)}</td><td>${esc(fmt(s.lum, 4))}</td>
      <td>${i ? `<button class="icon" data-delstar="${i}" aria-label="Remove star">✕</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    ${key === 'primary' ? `<p>System age <input id="sys-age" data-f="sys-age" type="number" step="0.01" class="short" value="${esc(sys.age)}"> Gyr${sys.lifespan != null ? ` · main-sequence lifespan ${esc(sys.lifespan)} Gyr` : ''}${sysFlags(sys)}</p>` : ''}
    <p class="small muted">Change a star's type, subtype or class to recalculate it from the tables (without variance). Edit mass, diameter or temperature directly to override them; luminosity follows.</p>`;
  }
  if (key === 'counts') {
    const c = sys.counts || {};
    return `<div class="grid3"><label>Gas giants${num('ct-gg', c.gg, 1, '')}</label><label>Planetoid belts${num('ct-pb', c.pb, 1, '')}</label><label>Terrestrial planets${num('ct-tp', c.tp, 1, '')}</label></div><p>Total ${(c.gg || 0) + (c.pb || 0) + (c.tp || 0)} worlds.${c.ggClass ? ` Gas giants: ${c.ggClass.jovian} jovian, ${c.ggClass.ice} ice.` : ''}</p>`;
  }
  if (key === 'orbits') {
    const gi = sys.groupInfo || [];
    return `<p>${gi.map(g => `<b>${esc(g.label)}</b>${g.individual ? ' (on its own)' : ''}: HZCO Orbit# ${esc(g.hzco)} (${fmt(W.orbitToAU(g.hzco), 3)} AU), allowable ${(g.ranges || []).map(([a, b]) => fmt(a, 3) + '–' + fmt(b)).join(', ') || 'none'}`).join(' · ')}</p>
    <div class="scroll"><table><thead><tr><th>Star</th><th>Orbit#</th><th>AU</th><th>Ecc</th><th>Period (yr)</th><th>Contents</th><th>Note</th></tr></thead><tbody>
    ${(sys.slots || []).map((s, i) => `<tr class="${hzClass(sys, s)}"><td>${esc(s.group)}</td><td>${num(`sl${i}-orbit`, s.orbit)}</td><td>${fmt(s.au, 3)}</td><td>${s.ecc != null ? fmt(s.ecc, 3) : '—'}</td><td>${s.period != null ? fmt(s.period, 3) : '—'}</td>
      <td><select id="sl${i}-type" data-f="sl${i}-type">${['Empty', 'Gas Giant', 'Planetoid Belt', 'Terrestrial'].map(t => `<option ${t === s.type ? 'selected' : ''}>${t}</option>`).join('')}</select></td><td class="small">${s.anomaly ? esc(s.anomaly) + ' orbit' : ''}${hzClass(sys, s) ? ' habitable zone' : ''}${s.type === 'Gas Giant' && s.ggClass ? ' ' + esc(s.ggClass) : ''}${s.hotJupiter ? ' (hot Jupiter)' : ''}${sys.snowLine && s.au >= (sys.snowLine[s.group] ?? 1e9) ? ' · beyond snow line' : ''}</td></tr>`).join('')}
    </tbody></table></div><p class="small muted">Highlighted rows are in the habitable zone (HZCO ±1). Changing contents here changes the world counts used later.</p>`;
  }
  if (key === 'sizes') {
    return `<div class="scroll"><table><thead><tr><th>Name</th><th>Orbit#</th><th>Type</th><th>Size</th><th>Moons</th><th>Rings</th></tr></thead><tbody>
    ${(sys.worlds || []).map((w, i) => `<tr class="${hzClass(sys, w)}"><td><span class="name-row"><input id="wd${i}-name" data-f="wd${i}-name" value="${esc(w.name)}" aria-label="Name of ${esc(w.name)}">${nameBtn('system', `wd${i}-name`, w.social?.uwp ? { uwp: w.social.uwp, zone: d.sys.zone || '' } : null)}</span></td><td>${fmt(w.orbit)}</td><td>${esc(w.type)}</td>
      <td>${w.type === 'Terrestrial' ? `<input id="wd${i}-code" data-f="wd${i}-code" class="short" maxlength="1" value="${esc(w.code)}">` : w.gg ? `${esc(w.code)} <span class="small muted">${w.diamE}⊕ dia, ${w.massE}⊕</span>` : 'Belt'}</td>
      <td>${w.moons.map(m => esc(m.code)).join(' ') || '—'}</td><td>${w.rings ? 'yes' : ''}</td></tr>`).join('')}
    </tbody></table></div><p class="small muted">Moon sizes: S = small (under 800 km), numbers are Size codes, GS = a small gas giant.</p>`;
  }
  if (key === 'candidates') {
    const opts = [];
    (sys.worlds || []).forEach(w => { if (w.type !== 'Planetoid Belt' || true) opts.push({ world: w.id, moon: null, name: w.name, info: `${w.type} ${w.code}` }); w.moons.forEach((m, i) => opts.push({ world: w.id, moon: i, name: W.moonName(w, i), info: `moon size ${m.code}` })); });
    const cands = sys.candidates || [];
    const isMain = (a, b) => sys.main && sys.main.world === a && (sys.main.moon ?? null) === (b ?? null);
    return `${cands.length ? `<div class="cands">${cands.map(c => `<label class="cand ${isMain(c.world, c.moon) ? 'on' : ''}"><input type="radio" name="mw" data-main="${esc(c.world)}|${c.moon ?? ''}" ${isMain(c.world, c.moon) ? 'checked' : ''}>
      <b>${esc(c.name)}</b><span>Size ${esc(c.sizeCode)} · Atm ${ehex(c.atm)} · Hyd ${ehex(c.hyd)} · ${esc(c.temp)}</span></label>`).join('')}</div>` : '<p>No candidates in the habitable zone.</p>'}
      <label>Or choose any body<select id="mw-any">${opts.map(o => `<option value="${esc(o.world)}|${o.moon ?? ''}" ${isMain(o.world, o.moon) ? 'selected' : ''}>${esc(o.name)} (${esc(o.info)})</option>`).join('')}</select></label>`;
  }
  if (key === 'physical') {
    const mw = sys.mw || {};
    const f = (k, label, unit = '', step = 'any') => `<label>${label}${num('mw-' + k, mw[k], step, '')}${unit ? `<span class="unit">${unit}</span>` : ''}</label>`;
    return `<h3>Mainworld: ${esc(mw.name)}</h3><div class="grid4">
      ${f('diameter', 'Diameter', 'km', 1)}${f('density', 'Density', '⊕')}${f('gravity', 'Gravity', 'G')}${f('mass', 'Mass', '⊕')}
      <label>Atmosphere code<input id="mw-atmc" data-f="mw-atmc" class="short" maxlength="1" value="${ehex(mw.atm)}"></label>${f('pressure', 'Pressure', 'bar')}${f('ppo', 'Oxygen partial pressure', 'bar')}${f('scaleHeight', 'Scale height', 'km')}
      <label>Hydrographics code<input id="mw-hydc" data-f="mw-hydc" class="short" maxlength="1" value="${ehex(mw.hyd)}"></label>${f('hydPct', 'Surface liquid', '%', 1)}${f('day', 'Sidereal day', 'h')}${f('solarDay', 'Solar day', 'h')}
      ${f('tilt', 'Axial tilt', '°')}${f('albedo', 'Albedo')}${f('greenhouse', 'Greenhouse factor')}${f('temp', 'Mean temperature', 'K', 1)}
      ${f('high', 'High temperature', 'K', 1)}${f('low', 'Low temperature', 'K', 1)}${f('stress', 'Seismic stress', '', 1)}${f('biomass', 'Biomass', '', 1)}
      ${f('biocomplexity', 'Biocomplexity', '', 1)}${f('biodiversity', 'Biodiversity', '', 1)}${f('compatibility', 'Compatibility', '', 1)}${f('habitability', 'Habitability', '', 1)}
      <label>Resources<input id="mw-resc" data-f="mw-resc" class="short" maxlength="1" value="${ehex(mw.resources)}"></label>
      <label>Composition<input id="mw-composition" data-f="mw-composition" value="${esc(mw.composition)}"></label>
      <label>Native sophonts<input id="mw-sophonts" data-f="mw-sophonts" value="${esc(mw.sophonts)}"></label>
      <label>Tidal lock<select id="mw-locked" data-f="mw-locked">${[['', 'None'], ['star', '1:1 to its star'], ['star 3:2', '3:2 to its star'], ['planet', '1:1 to its planet'], ['moon', '1:1 to a moon']].map(([v, t]) => `<option value="${v}" ${(mw.locked || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    <p>Atmosphere ${esc(mw.atmProfile || '')}${mw.taints?.length ? ' · taints ' + mw.taints.map(t => esc(`${t.name} (severity ${t.sev}, persistence ${t.per})`)).join(', ') : ''}${mw.gases ? ' · ' + mw.gases.map(g => esc(`${g.g} ${g.pct}%`)).join(', ') : ''}${mw.safeAlt ? ` · breathable ${mw.safeAlt > 0 ? 'above ' + mw.safeAlt : 'below ' + -mw.safeAlt} km` : ''}${mw.unusual ? ' · ' + esc(mw.unusual) : ''}${mw.runaway ? ' · runaway greenhouse' : ''}.
      Liquid ${esc(mw.hydProfile || '')}. Mean ${mw.temp != null ? `${mw.temp} K = ${mw.temp - 273}°C` : '?'} (${mw.low ?? '?'} to ${mw.high ?? '?'} K). Year ${fmt(mw.year, 3)} years. Life ${esc(mw.lifeProfile || '')}. Minimum sustainable TL ${mw.minTL ?? '?'}.${mw.mspr != null ? ` MSPR ${mw.mspr} (First In p.91).` : ''}${mw.fiType ? ` First In type: ${esc(mw.fiType)}.` : ''}</p>
    <h3>All worlds and moons</h3>${bodyTable(sys)}
    <p class="small muted">Edits to the mainworld fields above are kept. To change another world, roll the step again or note it on the review step.</p>`;
  }
  if (key === 'social') {
    const so = sys.social || {};
    const code = (k, label) => `<label>${label}<input id="so-${k}" data-f="so-${k}" class="short" maxlength="1" value="${k === 'port' ? esc(so.port) : ehex(so[k])}"></label>`;
    return `<p class="uwp-big">${esc(so.uwp)}</p>
    <div class="grid4">${code('port', 'Starport')}${code('pop', 'Population')}${code('gov', 'Government')}${code('law', 'Law level')}${code('tl', 'Tech level')}
      <label>P value${num('so-p', so.p, 1, '')}</label>
      <label>Bases<input id="so-bases" data-f="so-bases" value="${esc((so.bases || []).join(', '))}"></label>
      <label>Travel zone<select id="sys-zone" data-f="sys-zone"><option value="" ${!sys.zone ? 'selected' : ''}>Green</option><option value="A" ${sys.zone === 'A' ? 'selected' : ''}>Amber</option><option value="R" ${sys.zone === 'R' ? 'selected' : ''}>Red</option></select></label></div>
    <p>Trade codes: ${(so.codes || []).map(c => `<span class="tag">${esc(c)}</span>`).join(' ') || 'none'}${so.zone ? ' · the rules suggest an Amber zone' : ''}</p>
    ${WTU.tagsHTML(sys.worldTags, draftFacts(sys), 'wzt')}`;
  }
  if (key === 'secondary') {
    const rows = WW.bodies(sys).filter(b => b.obj.social);
    return rows.length ? `<div class="scroll"><table><thead><tr><th>World</th><th>UWP</th><th>Classes</th><th>Government</th><th>Spaceport</th><th>Culture</th></tr></thead><tbody>
      ${rows.map(b => { const x = b.obj.social; return `<tr><td>${esc(b.name)}</td><td class="mono">${esc(x.uwp)}</td><td>${esc((x.codes || []).join(' '))}</td><td>${x.dependent ? 'answers to the mainworld' : 'independent'}</td><td>${esc(x.portDesc)}</td><td class="mono">${esc(x.culture || '')}</td></tr>`; }).join('')}
    </tbody></table></div>` : '<p>No other world is settled.</p>';
  }
  if (key === 'review') {
    const s = WS.summarise(sys); const mw = sys.mw || {}; const so = sys.social || {};
    return `<div class="review">
      <p class="uwp-big">${esc(d.name || s.name)} ${esc(d.hex)} ${esc(s.uwp)} ${esc(s.bases)} ${esc(s.codes.join(' '))} ${esc(sys.zone || '')} ${esc(s.pbg)} ${esc(s.stars)}</p>
      <p>Age ${esc(W.fmtAge(sys.age))} · ${(sys.worlds || []).length} worlds (${s.gg} gas giants, ${s.belts} belts)${so.culture ? ` · culture ${esc(so.culture)} · PCR ${so.pcr}` : ''}</p>
      <ol class="worlds">${(sys.worlds || []).map(w => `<li>${esc(w.name)} <span class="muted">Orbit# ${fmt(w.orbit)} · ${fmt(w.au, 2)} AU · ${esc(w.type === 'Terrestrial' ? 'Size ' + w.code : w.code)}${w.moons.length ? ' · moons ' + w.moons.map(m => esc(m.code)).join(' ') : ''}</span>${sys.main?.world === w.id ? ' <b>mainworld</b>' : ''}</li>`).join('')}</ol>
      ${mw.diameter ? `<p>Mainworld: ${mw.diameter} km, ${mw.gravity} G, ${esc(mw.composition)}, atmosphere ${esc(mw.atmProfile)}, liquid ${esc(mw.hydProfile)}, ${mw.temp} K, day ${mw.solarDay == null ? 'locked' : mw.day + ' h'}, life ${esc(mw.lifeProfile)}, habitability ${mw.habitability}${mw.mspr != null ? `, MSPR ${mw.mspr}` : ''}${mw.fiType ? `, ${esc(mw.fiType)} world` : ''}.</p>` : ''}
      ${bodyTable(sys)}
      ${sys.social?.uwp ? WTU.tagsHTML(sys.worldTags, draftFacts(sys), 'wzt') : ''}
      <label>Notes<textarea id="wz-notes" data-f="wz-notes" rows="5">${esc(sys.notes)}</textarea></label></div>`;
  }
  return '';
}
function sysFlags(sys) {
  const f = sys.flags || {};
  const t = [f.protostar && 'protostar system', f.primordial && 'primordial system', f.nebula, f.cluster && `star cluster (${Math.round(f.cluster.age * 1000)} Myr)`, f.anomaly && 'anomaly (Referee to define)'].filter(Boolean);
  return t.length ? ' · <b>' + esc(t.join(', ')) + '</b>' : '';
}
function bodyTable(sys) {
  const rows = WW.bodies(sys).filter(b => b.obj.code !== 'R');
  const tl = { star: 'star', 'star 3:2': 'star 3:2', planet: 'planet', moon: 'moon', 'planet 3:2': 'planet 3:2', 'moon 3:2': 'moon 3:2' };
  return `<div class="scroll"><table class="bodies"><thead><tr><th>World</th><th>Orbit</th><th>Size</th><th>Grav</th><th>Atm</th><th>bar</th><th>Hyd</th><th>Mean K</th><th>Day h</th><th>Lock</th><th>Life</th><th>Res</th><th>Hab</th><th title="Maximum sustainable population rating (First In p.91)">MSPR</th><th>Notes</th></tr></thead><tbody>
  ${rows.map(b => { const o = b.obj; const p = o.phys || {}; const belt = !b.isMoon && b.w.type === 'Planetoid Belt';
    const main = sys.main && sys.main.world === b.w.id && (sys.main.moon ?? null) === (b.mi ?? null);
    return `<tr class="${main ? 'hz' : ''}"><td>${b.isMoon ? '↳ ' : ''}${esc(b.name)}</td><td>${b.isMoon ? (o.orbit ? o.orbit.pd + ' PD' : '') : fmt(b.w.orbit, 2)}</td>
    <td>${esc(belt ? 'Belt' : o.gg ? o.code : o.code)}</td><td>${belt ? '' : fmt(p.gravity, 2)}</td>
    <td>${belt ? '' : ehex(p.atm ?? 0)}${p.subtype != null ? '-' + ehex(p.subtype) : ''}</td><td>${p.pressure != null && !belt ? fmt(p.pressure, p.pressure < 10 ? 2 : 0) : ''}</td>
    <td>${belt ? '' : ehex(p.hyd ?? 0)}${p.liquid && p.liquid !== 'H2O' ? ' ' + esc(p.liquid) : ''}</td><td>${p.temp ?? ''}</td>
    <td>${p.locked === 'star' ? '—' : p.day != null ? fmt(p.day, 1) : ''}</td><td>${esc(tl[p.locked] || '')}</td><td>${p.lifeProfile && p.lifeProfile !== '0000' ? esc(p.lifeProfile) : ''}</td>
    <td>${p.resources != null ? ehex(p.resources) : ''}</td><td>${p.habitability ?? ''}</td><td>${p.mspr ?? ''}</td>
    <td class="small">${esc([p.fiType, belt && p.profile, p.taints?.length && 'taint ' + p.taints.map(t => t.t).join(''), p.unusual, p.runaway && 'runaway greenhouse', (p.magma || p.molten) && 'molten', p.sophonts && p.sophonts !== 'None' && p.sophonts, p.plates ? p.plates + ' plates' : '', o.social && 'settled ' + o.social.uwp, o.note].filter(Boolean).join('; '))}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}
function hzClass(sys, s) {
  const g = (sys.groupInfo || []).find(x => x.label === s.group); if (!g) return '';
  if (sys.rules?.hzModel && sys.rules.hzModel !== 'wbh') return W.inHZ(sys, s) ? 'hz' : '';
  return Math.abs(s.orbit - g.hzco) <= (g.hzco >= 1 ? 1 : 0.1) ? 'hz' : '';
}

function applyField(d, id, el) {
  const sys = d.sys; const v = el.type === 'checkbox' ? el.checked : el.value;
  const n = v === '' ? null : +v;
  let m;
  if ((m = id.match(/^st(\d+)-(\w+)$/))) {
    const s = sys.stars[+m[1]]; const k = m[2];
    if (['type', 'sub', 'cls'].includes(k)) { s[k] = k === 'sub' ? Math.max(0, Math.min(9, n || 0)) : v; if (k === 'type' && v) { delete s.special; delete s.mass; } W.starPhysics(s, null, false, sys); }
    else if (k === 'orbit') { s.orbit = n; s.au = +W.orbitToAU(n).toFixed(3); W.designate(sys); }
    else { s[k] = n; s.lum = +(s.diam ** 2 * (s.temp / 5772) ** 4).toPrecision(4); }
    if (+m[1] === 0 && k !== 'orbit') W.stepAge(sys, []);
    return 'later';
  }
  if (id === 'sys-age') { sys.age = n; return 'later'; }
  if ((m = id.match(/^ct-(\w+)$/))) { sys.counts[m[1]] = Math.max(0, n || 0); if (m[1] === 'gg' && sys.counts.ggClass) { const c = sys.counts.ggClass; c.jovian = Math.min(c.jovian, sys.counts.gg); c.ice = Math.min(c.ice, sys.counts.gg - c.jovian); } return 'later'; }
  if ((m = id.match(/^sl(\d+)-(\w+)$/))) {
    const s = sys.slots[+m[1]];
    if (m[2] === 'orbit') { s.orbit = n; recalcSlot(sys, s); sys.slots.sort((a, b) => (a.group === b.group ? a.orbit - b.orbit : 0)); }
    else { s.type = v; const c = sys.counts; c.gg = sys.slots.filter(x => x.type === 'Gas Giant').length; c.pb = sys.slots.filter(x => x.type === 'Planetoid Belt').length; c.tp = sys.slots.filter(x => x.type === 'Terrestrial').length; if (s.ecc == null && v !== 'Empty') { s.ecc = 0.01; recalcSlot(sys, s); } }
    return 'later';
  }
  if ((m = id.match(/^wd(\d+)-(\w+)$/))) {
    const w = sys.worlds[+m[1]];
    if (m[2] === 'name') { w.name = v; return 'same'; }
    const sz = unhex(v); if (sz != null) { w.size = sz; w.code = ehex(sz); WW.bodyDims(sys, { w, m: null, mi: null, obj: w, isMoon: false }, null); }
    return 'later';
  }
  if ((m = id.match(/^mw-(\w+)$/))) {
    const k = m[1]; const mw = sys.mw || {};
    if (k === 'atmc') WW.setMainField(sys, 'atm', unhex(v) ?? mw.atm); else if (k === 'hydc') WW.setMainField(sys, 'hyd', unhex(v) ?? mw.hyd); else if (k === 'resc') WW.setMainField(sys, 'resources', unhex(v) ?? mw.resources);
    else if (k === 'composition' || k === 'sophonts') WW.setMainField(sys, k, v); else if (k === 'locked') WW.setMainField(sys, 'locked', v || null); else WW.setMainField(sys, k, n);
    if (sys.social?.uwp) recalcSocial(sys);
    return 'same';
  }
  if ((m = id.match(/^so-(\w+)$/))) {
    const so = sys.social; const k = m[1];
    if (k === 'port') so.port = String(v).toUpperCase().slice(0, 1); else if (k === 'bases') so.bases = v.split(/[,\s]+/).filter(Boolean); else if (k === 'p') so.p = n; else so[k] = unhex(v) ?? so[k];
    recalcSocial(sys); return 'same';
  }
  if (id === 'sys-zone') { sys.zone = v; return 'same'; }
  if (id === 'wz-notes') { sys.notes = v; return 'quiet'; }
  return null;
}

async function save(d) {
  const sys = d.sys; sys.name = d.name || WS.summarise(sys).name;
  const s = WS.summarise(sys);
  const prev = store.get('systems', d.hex) || {};
  { const r = WT.repair(sys.worldTags || [], draftFacts(sys)); sys.worldTags = r.tags; }
  const rec = { ...prev, id: d.hex, hex: d.hex, name: sys.name, uwp: s.uwp, bases: s.bases, codes: s.codes, remarks: s.codes.join(' '), zone: sys.zone || '', pbg: s.pbg, stars: s.stars, worldTags: sys.worldTags, source: 'wbh', wbh: JSON.parse(JSON.stringify(sys)), notes: prev.notes || sys.notes || '' };
  delete rec.wbh.existing; delete rec.wbh.worldTags;
  store.put('systems', rec, 0);
  store.del('drafts', d.id);
  draftId = null;
  return rec;
}

export function bind(root, rerender, go) {
  const draft = () => draftId && store.get('drafts', draftId);
  const persist = (d, delay = 400) => store.put('drafts', d, delay);
  root.addEventListener('click', async e => {
    if (SB.drawerClick(e, ui, rerender)) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.closest('.b-menu') || b.dataset.act === 'start' || b.dataset.open) ui.drawer = null;
    const d = draft();
    if (b.dataset.open) { openFor(b.dataset.open); rerender(); return; }
    if (b.dataset.act === 'start') {
      const hex = ($('#wz-hex', root).value || '').trim();
      const [c, r] = hexCR(hex);
      if (!/^\d{4}$/.test(hex) || c < 1 || c > 32 || r < 1 || r > 40) { toast('Enter a hex from 0101 to 3240'); return; }
      openFor(hex); rerender(); return;
    }
    if (!d) return;
    if (b.dataset.go != null) { const i = +b.dataset.go; if (i >= 0 && i < STEPS.length && canReach(d, i)) { d.step = i; persist(d); rerender(); window.scrollTo({ top: 0 }); } return; }
    const act = b.dataset.act;
    if (act === 'close') { draftId = null; ui.drawer = null; rerender(); }
    if (act === 'mwname') { const mb = W.mainworldBody(d.sys); const name = (d.name || '').trim(); if (mb && name) { (mb.m || mb.w).name = name; if (d.sys.mw) d.sys.mw.name = name; persist(d, 0); rerender(); toast(`The mainworld is now ${name}`); } }
    if (act === 'discard') { if (await confirmBox('Discard this draft? Any saved version of the system stays on the map.', 'Discard')) { store.del('drafts', d.id); draftId = null; } rerender(); }
    if (b.dataset.wzt) { const n = WTU.apply(d.sys.worldTags, b.dataset.wzt, b.dataset.tb, draftFacts(d.sys), null, d.name || d.hex); if (n) { d.sys.worldTags = n; persist(d, 0); rerender(); } return; }
    if (act === 'roll') { runStep(d, STEPS[d.step].key); persist(d, 0); rerender(); }
    if (act === 'rollall') {
      for (let i = 0; i < STEPS.length - 1; i++) { const k = STEPS[i].key; if (d.done[k] !== true) runStep(d, k); }
      d.step = STEPS.length - 1; persist(d, 0); rerender(); toast('All steps rolled. Step back through them to review or change results.');
    }
    if (b.dataset.delstar) { d.sys.stars.splice(+b.dataset.delstar, 1); d.sys.stars.forEach(s => { if (s.parent >= d.sys.stars.length) s.parent = 0; }); W.designate(d.sys); markLater(d); persist(d, 0); rerender(); }
    if (act === 'save') { const rec = await save(d); toast(`${rec.name} saved to hex ${rec.hex}`); selectHex(rec.hex); go('map'); }
    if (act === 'ask') ask(d, root, b);
  });
  root.addEventListener('change', e => {
    if (e.target.id === 'wz-pref') { store.put('meta', { id: 'wizard', ...(store.get('meta', 'wizard') || {}), preset: e.target.value }, 0); return; }
    const d = draft(); if (!d) return;
    const id = e.target.id;
    if (id.startsWith('wz-opt-')) { d.opts[id.slice(7)] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; d.opts.preset = presetOf(d.opts); persist(d); rerender(); return; }
    if (id === 'wz-preset') { const p = PRESETS[e.target.value]; if (p) { Object.assign(d.opts, p.set, { preset: e.target.value }); persist(d); rerender(); toast(`${p.label}: roll the steps again to apply it`); } return; }
    if (id === 'wz-keep') { d.opts.keepUWP = e.target.checked; persist(d); return; }
    if (id === 'wz-name') { d.name = e.target.value; persist(d); return; }
    if (e.target.name === 'mw' || id === 'mw-any') {
      const [w, mo] = (e.target.dataset.main || e.target.value).split('|');
      d.sys.main = { world: w, moon: mo === '' ? null : +mo }; d.sys.mw = null; markLater(d); persist(d, 0); rerender(); return;
    }
    if (e.target.dataset.wztk) { const n = WTU.apply(d.sys.worldTags, 'pick', e.target.dataset.tb, draftFacts(d.sys), e.target.value); if (n) { d.sys.worldTags = n; persist(d, 0); rerender(); } return; }
    const r = applyField(d, id, e.target);
    if (r === 'later') markLater(d);
    if (r) { persist(d, 0); if (r !== 'quiet') rerender(); }
  });
  root.addEventListener('input', e => {
    const d = draft(); if (!d) return;
    if (e.target.id === 'wz-name') { d.name = e.target.value; persist(d, 800); }
    if (e.target.id === 'wz-notes') { d.sys.notes = e.target.value; persist(d, 800); }
  });
}
function markLater(d) {
  const i = d.step; STEPS.slice(i + 1).forEach(s => { if (d.done[s.key]) d.done[s.key] = 'stale'; });
}

async function ask(d, root, btn) {
  const cur = STEPS[d.step];
  const out = $('#wz-claude', root);
  const q = ($('#wz-q', root)?.value || '').trim();
  const sys = JSON.parse(JSON.stringify(d.sys)); delete sys.existing;
  let ctx = cur.key === 'review'
    ? `Here is a complete star system generated with the Mongoose Traveller 2nd edition World Builder's Handbook:\n${JSON.stringify({ name: d.name, hex: d.hex, ...WS.summarise(d.sys), age: sys.age, stars: sys.stars, worlds: (sys.worlds || []).map(w => ({ name: w.name, orbit: w.orbit, au: w.au, type: w.type, code: w.code, moons: w.moons.length })), mainworld: sys.mw, social: sys.social })}\n\nWrite a short, evocative Referee's description of this system for a Traveller game: what the mainworld is like to visit, its people and government, the starport, and two or three adventure hooks that grow from these numbers. Keep it under 350 words.`
    : `I am creating a star system with the Mongoose Traveller 2nd edition World Builder's Handbook. Step: "${cur.title}" (${cur.pages}).\nRolls and results for this step:\n${(d.logs[cur.key] || []).join('\n')}\n\nCurrent system data: ${JSON.stringify(cur.key === 'primary' || cur.key === 'companions' ? { stars: sys.stars, age: sys.age } : cur.key === 'physical' ? { mw: sys.mw, age: sys.age } : cur.key === 'social' ? { social: sys.social, mw: sys.mw } : { counts: sys.counts, groupInfo: sys.groupInfo, slots: sys.slots, worlds: (sys.worlds || []).map(w => ({ name: w.name, orbit: w.orbit, type: w.type, code: w.code, moons: w.moons.map(m => m.code) })), candidates: sys.candidates })}\n\n${q ? 'My question: ' + q : 'Briefly explain in plain language what these results mean for the system, point out anything unusual or worth adjusting, and suggest one or two interesting details I could add.'} Keep it under 250 words.`;
  if (cur.key === 'review') ctx += claudeContext(store.get('systems', d.hex));
  btn.disabled = true; out.innerHTML = '<p class="muted">Asking Claude…</p>';
  try {
    const text = await askClaude(ctx, t => { out.innerHTML = claudeHTML(t); });
    d.claude[cur.key] = text; store.put('drafts', d, 0);
    out.innerHTML = claudeHTML(text);
  } catch (err) {
    if (err?.code === 'not_granted' || err?.code === 'unavailable') { sampleOK = false; out.innerHTML = '<p class="muted">Ask Claude is not available here.</p>'; }
    else if (err?.code === 'denied') out.innerHTML = '<p class="muted">Request cancelled.</p>';
    else out.innerHTML = `<p class="warn">Claude could not answer: ${esc(err?.message || err)}</p>`;
  } finally { btn.disabled = false; }
}
