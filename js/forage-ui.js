// The Forage dialog (house rule HR-9; app/docs/23-food-and-foraging.md), opened from the Life support
// stores card. Rules are in forage.js. Kinds of food found are kept on the system (`sys.foods`), the
// referee's native life figures on `sys.life`, and food and water not yet stored on `ship.ls.forage`.
import * as store from './store.js';
import * as FG from './forage.js';
import * as M from './manifest.js';
import * as F from './food.js';
import { $, esc, sgn, modal, toast, logRoll, skillLevel } from './ui.js';
import { charDM, parseUWP } from './rules.js';
import { advance, on } from './campaign.js';
import { chronicle } from './log.js';

const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;
const crewChars = s => M.crewIds(s).map(id => store.get('chars', id)).filter(Boolean);
// Best of the named skills with a characteristic DM; untrained −3
function dmOf(ch, skills, stat) {
  if (!ch) return { dm: -3, label: 'nobody' };
  let best = null;
  for (const k of skills) { const [name, spec] = k.split(':'); const l = skillLevel(ch, name, spec).level; if (!best || l > best.l) best = { l, k }; }
  const c = charDM(+ch.chars?.[stat] || 0);
  return { dm: best.l + c, label: `${ch.name}: ${best.k.replace(':', ' (')}${best.k.includes(':') ? ')' : ''} ${best.l} + ${stat} ${sgn(c)}` };
}

export function dialog(s, { save, rerender, useOf }) {
  const sys = s.location?.hex ? store.get('systems', s.location.hex) : null;
  if (!sys) { toast('Set the ship’s location first'); return; }
  const m = modal(`Forage: ${sys.name || sys.id}`, `<div id="fg-body"></div>`, { wide: true, onClose: rerender });
  const msgs = [];
  const say = t => { msgs.unshift(t); };
  const saveSys = () => store.put('systems', sys, 0);
  const draw = () => {
    const l = FG.lifeOf(sys), w = FG.waterOf(sys), u = parseUWP(sys.uwp), chars = crewChars(s), p = FG.pool(s);
    const foods = sys.foods || [];
    const fs = on('foodScore') ? F.score(sys) : null;
    const land = u?.pop >= 1 ? `<p class="small warn-box">Population ${u.pop}: the land may belong to someone. Hunting or gathering without leave is poaching or theft under Law ${u.law} (Companion law and crime; HR-9 point 7)${fs && ['scarce', 'starvation'].includes(fs.band.key) ? `, one category more serious on a ${fs.band.name} world (HR-10 point 6)` : ''}.</p>` : '';
    $('#fg-body', m.el).innerHTML = `
      <p class="small">Native life (WBH p.127–131): ${l.source ? `Biomass <b>${l.biomass}</b>, Compatibility <b>${l.compat}</b> ${l.source === 'wbh' ? '(from the WBH mainworld)' : '(set by the referee)'}` : 'not recorded'}.
        ${l.source ? (FG.canFood(l) ? `Survival is ${FG.DIFF_NAME[FG.target(l.biomass)]} (${FG.target(l.biomass)}+).` : 'No food here: it needs Biomass 1+ and Compatibility 1+ (HR-9 point 2).') : ''}
        Compatibility is rated for Terran life; for Aslan, Vargr or others the referee rolls it again for that species.</p>
      <details ${l.source ? '' : 'open'}><summary class="small">Set native life by hand</summary><div class="row wrap">
        <label class="inline">Biomass <input id="fg-bio" type="number" min="0" class="short" value="${esc(l.biomass ?? 0)}"></label>
        <label class="inline">Compatibility <input id="fg-cmp" type="number" min="0" class="short" value="${esc(l.compat ?? 0)}"></label>
        <button class="ghost" data-fg="setlife">Save</button>${sys.life ? '<button class="ghost" data-fg="clearlife">Use the WBH figures</button>' : ''}</div></details>
      ${land}
      <h4>Gather food <span class="hint">a day each, Survival (INT); HR-9 point 3</span></h4>
      ${FG.canFood(l) ? `<div class="row wrap">
        <label class="inline">Forager <select id="fg-who">${chars.map(c => opt(c.id, '', c.name || 'Unnamed')).join('')}</select></label>
        <label class="inline">Food <select id="fg-kind">${foods.map(k => opt(k.id, '', k.name + (k.tested ? ` (compatibility ${k.compat})` : ' (untested)'))).join('')}${opt('new', foods.length ? '' : 'new', 'A new kind…')}</select></label>
        <input id="fg-kname" placeholder="Name of the new kind" class="short">
        <label class="inline" title="Assist (Recon or Science (biology)), terrain and weather (Companion)">Other DM <input id="fg-dm" type="number" class="short" value="0"></label>
        <label class="check"><input type="checkbox" id="fg-clock" checked> Advance the clock a day</label>
        <button class="primary" data-fg="gather">Forage for a day</button></div>
        <div class="row wrap"><label class="inline">Hunted animal (kg) <input id="fg-kg" type="number" min="0" class="short" value="0"></label><button data-fg="hunt">Butcher it</button><span class="small muted">40% of its mass in person-days of raw food, as the food chosen above.</span></div>` : '<p class="small muted">Nothing to gather.</p>'}
      ${foods.length ? `<h4>Kinds of food found here <span class="hint">HR-9 point 4</span></h4><table class="stack"><thead><tr><th>Food</th><th>Compatibility</th><th>Harmful</th><th></th></tr></thead><tbody>
        ${foods.map(k => `<tr><td>${esc(k.name)}</td><td>${k.tested ? k.compat : '?'}</td><td>${k.tested ? (k.harmful ? '<b class="neg">yes</b>' : 'no') : k.knownHarm ? '<b class="neg">yes (eaten)</b>' : '?'}</td><td>${k.tested ? '' : `<button data-fg="test" data-k="${esc(k.id)}">Test</button>`}</td></tr>`).join('')}
        </tbody></table>
        <div class="row wrap small"><label class="inline">Tester <select id="fg-tester">${chars.map(c => opt(c.id, '', c.name || 'Unnamed')).join('')}</select></label><label class="check"><input type="checkbox" id="fg-kit" checked> Ship’s lab or a medikit to hand</label><span class="muted">Science (biology) or Medic (EDU), Average 8+, 1D hours.</span></div>` : ''}
      <h4>Water <span class="hint">HR-9 point 5</span></h4>
      ${!w ? '<p class="small muted">No UWP.</p>' : w.kind === 'free' ? `<p class="small">Hydrographics ${w.hyd}: water for the taking. ${p.freeHex === sys.id ? '<b>Collected: water is free while the ship is here.</b>' : `${+s.fuelProc ? 'The fuel processor purifies it with no check.' : 'Purifying it is Engineer (life support) Routine (6+), 1D hours.'} <button data-fg="purify">Collect water</button>`}</p>`
        : `<p class="small">Hydrographics ${w.hyd}: ice caps or belt ice only${w.vacuum ? '; vacuum: vacc suits and digging gear (referee’s call)' : ''}. A day of work: Survival or Engineer (life support) Average (8+) gives (1D + Effect) person-weeks. <label class="inline">Worker <select id="fg-dig">${chars.map(c => opt(c.id, '', c.name || 'Unnamed')).join('')}</select></label> <button data-fg="dig">Dig for a day</button></p>`}
      <h4>Into the stores</h4>
      <p class="small">Waiting: <b>${p.food}</b> person-days of real food, <b>${p.water}</b> person-weeks of water${p.freeHex === sys.id ? ' (and free water here)' : ''}. Seven person-days of food with a person-week of water make a person-week of provisions (HR-9 point 1). Foraged provisions are eaten before bought ones; a harmful batch shows itself only when it is eaten. Aboard they keep like stores; in the field they spoil after 1D days unless dried or smoked (Survival 6+).</p>
      <div class="row wrap"><button class="primary" data-fg="store" ${p.food > 0 ? '' : 'disabled'}>Put in the stores</button><button class="ghost" data-fg="discard" ${p.food > 0 || p.water > 0 ? '' : 'disabled'}>Discard what's waiting</button></div>
      ${msgs.length ? `<ul class="small">${msgs.slice(0, 8).map(x => `<li>${x}</li>`).join('')}</ul>` : ''}`;
  };
  const kindFor = (l, sel, name) => {
    sys.foods = sys.foods || [];
    if (sel && sel !== 'new') return sys.foods.find(k => k.id === sel);
    const k = FG.newKind(l, name.trim() || `Food ${sys.foods.length + 1}`); sys.foods.push(k); saveSys(); return k;
  };
  const addRaw = (k, raw, harmfulBatch, how) => {
    const real = FG.nutrition(raw, k.compat);
    // Only a tested kind's harm is known; a harmful untested kind or a natural-2 batch stays hidden until eaten (F2)
    if (k.tested && k.harmful) { say(`${esc(how)}: ${raw} person-days of raw ${esc(k.name)}, which the test showed is harmful, so it is left behind.`); return 0; }
    FG.addBatch(s, { name: k.name, kindId: k.id, hex: sys.id, food: real, harmful: harmfulBatch || k.harmful });
    say(`${esc(how)}: ${raw} person-days of raw ${esc(k.name)}, worth <b>${real}</b> person-days of real food${k.tested ? ` (compatibility ${k.compat})` : ' (its value shows once tested; untested food is eaten at a risk)'}.`);
    return real;
  };
  m.el.addEventListener('click', e => {
    const b = e.target.closest('[data-fg]'); if (!b) return;
    const a = b.dataset.fg; const l = FG.lifeOf(sys); const chars = crewChars(s);
    const ch = id => chars.find(c => c.id === $(id, m.el)?.value) || null;
    if (a === 'setlife') { sys.life = { biomass: +$('#fg-bio', m.el).value || 0, compat: +$('#fg-cmp', m.el).value || 0 }; saveSys(); }
    if (a === 'clearlife') { delete sys.life; saveSys(); }
    if (a === 'gather') {
      const who = ch('#fg-who'); const d = dmOf(who, ['Survival'], 'INT'); const other = +$('#fg-dm', m.el).value || 0;
      const k = kindFor(l, $('#fg-kind', m.el).value, $('#fg-kname', m.el).value);
      const r = FG.gather(l, d.dm + other);
      logRoll({ label: `${sys.name}: forage (${d.label}${other ? `, other ${sgn(other)}` : ''}) vs ${r.target}+`, total: r.total, effect: r.effect, target: r.target });
      if (r.ok) { const real = addRaw(k, r.raw, r.harmful, `${who?.name || 'Someone'} foraged`); chronicle('encounter', `${who?.name || 'A forager'} foraged on ${sys.name}: ${r.raw} person-days of raw ${k.name}${real ? `, ${real} of real food` : ''}.`, { shipId: s.id, hex: sys.id }); }
      else say(`${esc(who?.name || 'The forager')} found nothing (Effect ${sgn(r.effect)}).${r.encounter ? ' <b>Effect −6 or worse: roll an animal encounter or another hazard</b> (Companion animals).' : ''}`);
      if ($('#fg-clock', m.el).checked) advance(24, `${s.name}: a day foraging on ${sys.name}`);
      save(s, 0);
    }
    if (a === 'hunt') {
      const kg = +$('#fg-kg', m.el).value || 0; if (!kg) return;
      const k = kindFor(l, $('#fg-kind', m.el).value, $('#fg-kname', m.el).value);
      addRaw(k, FG.meat(kg), false, `A ${kg} kg animal butchered`); save(s, 0);
    }
    if (a === 'test') {
      const k = (sys.foods || []).find(x => x.id === b.dataset.k); if (!k) return;
      if (!$('#fg-kit', m.el).checked) { toast('Testing needs the ship’s lab or a medikit'); return; }
      const who = ch('#fg-tester'); const d = dmOf(who, ['Science:biology', 'Medic'], 'EDU'); const r = FG.testFood(d.dm);
      logRoll({ label: `${sys.name}: test ${k.name} (${d.label}) vs 8+, ${r.hours} hours`, total: r.nat + d.dm, effect: r.effect, target: 8 });
      if (r.ok) { k.tested = true; saveSys(); say(`${esc(k.name)} tested in ${r.hours} hours: compatibility ${k.compat}, ${k.harmful ? '<b class="neg">harmful</b>' : 'safe'}.`); }
      else say(`The test of ${esc(k.name)} is inconclusive (${r.hours} hours).`);
    }
    if (a === 'purify') {
      const who = chars.find(c => (s.crew || []).some(x => x.role === 'Engineer' && x.charId === c.id)) || chars[0];
      const d = dmOf(who, ['Engineer:life support'], 'EDU'); const r = FG.purify(d.dm, +s.fuelProc > 0);
      if (!r.auto) logRoll({ label: `${sys.name}: purify water (${d.label}) vs 6+`, total: r.nat + d.dm, effect: r.effect, target: 6 });
      if (r.ok) { FG.pool(s).freeHex = sys.id; say(`Water collected${r.auto ? ' through the fuel processor' : ''}: free while the ship is here.`); save(s, 0); }
      else say('The water isn’t safe yet: try again (1D hours).');
    }
    if (a === 'dig') {
      const who = ch('#fg-dig'); const a1 = dmOf(who, ['Survival'], 'INT'), a2 = dmOf(who, ['Engineer:life support'], 'EDU'); const d = a1.dm >= a2.dm ? a1 : a2;
      const r = FG.digWater(d.dm); logRoll({ label: `${sys.name}: dig water (${d.label}) vs 8+`, total: r.nat + d.dm, effect: r.effect, target: 8 });
      if (r.ok) { FG.pool(s).water += r.pw; say(`${r.pw} person-weeks of water.`); } else say('No usable water today.');
      if ($('#fg-clock', m.el)?.checked !== false) advance(24, `${s.name}: a day digging water on ${sys.name}`);
      save(s, 0);
    }
    if (a === 'store') {
      const pw = FG.store(s, sys.id);
      if (pw) { say(`<b>${pw}</b> person-weeks of provisions into the stores.`); chronicle('stores', `${s.name}: ${pw} person-weeks of foraged provisions from ${sys.name} into the stores.`, { shipId: s.id, hex: sys.id }); save(s, 0); }
      else say('Nothing to store: food needs water too (collect or dig some).');
    }
    if (a === 'discard') { s.ls.forage = { food: 0, water: 0, freeHex: FG.pool(s).freeHex, batches: [] }; save(s, 0); }
    draw();
  });
  draw();
}
