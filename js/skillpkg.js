// Skills packages (Core p.50, HR-21): the whole crew picks one package once everyone is created, then the
// Travellers take its skills in turn until all are taken. Each skill goes to one Traveller only.
import * as store from './store.js';
import * as G from './chargen.js';
import * as K from './careers.js';
import { esc, modal, toast, confirmBox } from './ui.js';

const isDraft = c => c?.creation?.status === 'draft';
const crew = () => store.all('chars').filter(c => !isDraft(c)).sort((a, b) => (!!a.npc - !!b.npc) || (a.name || '').localeCompare(b.name || ''));
const nice = k => k[0].toUpperCase() + k.slice(1);

export function skillPackageDialog(onDone) {
  const done = store.get('meta', 'skillPackage');
  const people = crew();
  if (!people.length) { toast('Create the crew first: the package is shared out once everyone is made'); return; }
  let pkg = done?.pkg || 'traveller';
  let who = {}, spec = {};
  const m = modal('Skills package', '<div id="sp"></div>', { wide: true });
  const root = m.el.querySelector('#sp');
  const draw = () => {
    const cells = K.SKILL_PACKAGES[pkg];
    root.innerHTML = `
      <p class="small">As a group, choose one package, then take turns picking one skill each until all are taken (Core p.50). Each skill goes to one Traveller. Do this once the whole crew is created.</p>
      ${done ? `<p class="small warn">Already shared out: ${esc(nice(done.pkg))}, ${esc((done.given || []).map(x => `${x.skill} to ${x.name}`).join('; '))}. Sharing out again adds more skills.</p>` : ''}
      <div class="row wrap"><label class="inline">Package <select id="sp-pkg">${Object.keys(K.SKILL_PACKAGES).map(k => `<option value="${k}" ${k === pkg ? 'selected' : ''}>${nice(k)}</option>`).join('')}</select></label>
        <button type="button" class="ghost" id="sp-deal">Deal in turn</button></div>
      <table class="small"><tr><th>Skill</th><th>Taken by</th></tr>${cells.map((cell, j) => { const o = G.options(cell);
        return `<tr><td>${o.length > 1 ? `<select data-spec="${j}">${o.map((x, i) => `<option value="${i}" ${+(spec[j] || 0) === i ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>` : esc(o[0]?.label || cell)}</td>
          <td><select data-who="${j}"><option value="">(nobody)</option>${people.map(p => `<option value="${esc(p.id)}" ${who[j] === p.id ? 'selected' : ''}>${esc(p.name || 'Unnamed')}${p.npc ? ' (NPC)' : ''}</option>`).join('')}</select></td></tr>`; }).join('')}</table>
      <div class="row end"><button type="button" class="primary" id="sp-go">Give these skills</button></div>`;
  };
  draw();
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'sp-pkg') { pkg = t.value; who = {}; spec = {}; draw(); }
    else if (t.dataset.who != null) who[t.dataset.who] = t.value;
    else if (t.dataset.spec != null) spec[t.dataset.spec] = +t.value;
  });
  root.addEventListener('click', async e => {
    if (e.target.id === 'sp-deal') { const pcs = people.filter(p => !p.npc); const list = pcs.length ? pcs : people; K.SKILL_PACKAGES[pkg].forEach((_, j) => { who[j] = list[j % list.length].id; }); draw(); return; }
    if (e.target.id !== 'sp-go') return;
    const cells = K.SKILL_PACKAGES[pkg]; const given = [];
    if (!cells.some((_, j) => who[j])) { toast('Choose who takes each skill'); return; }
    if (cells.some((_, j) => !who[j]) && !(await confirmBox('Some skills are not taken by anyone. Give out the rest?', 'Give them'))) return;
    for (const [j, cell] of cells.entries()) {
      const id = who[j]; if (!id) continue; const rec = store.get('chars', id); if (!rec) continue;
      const x = G.options(cell)[spec[j] || 0]; const g = { ch: rec, log: [], terms: [] };
      G.gainSkill(g, x.name, x.spec, x.level, 'skills package');
      rec.notes = [rec.notes, `Skills package (Core p.50, ${nice(pkg)}): ${x.label}`].filter(Boolean).join('\n');
      store.put('chars', rec, 0); given.push({ skill: x.label, name: rec.name });
    }
    store.put('meta', { id: 'skillPackage', pkg, given, at: Date.now() }, 0);
    m.close(); toast(`${nice(pkg)} package shared out`); onDone?.();
  });
}
