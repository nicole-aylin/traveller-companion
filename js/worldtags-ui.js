// World tags in the system panel and the WBH wizard (ruling R-10, campaign/WORLD_TAGS.md).
// Tags live on the system record as s.worldTags = [{ key, roll, rerolls, chosen? }]: at most one per table.
import { esc, logRoll } from './ui.js';
import * as WT from './worldtags.js';

const LISTS = [['E', 'Enemies'], ['F', 'Friends'], ['C', 'Complications'], ['T', 'Things'], ['P', 'Places']];

function tagBlock(x, f, pre) {
  const t = WT.TAG[x.key]; if (!t) return '';
  const c = WT.check(x.key, f);
  const ok = WT.allowed(t.table, f);
  return `<div class="wtag">
    <p><b>${esc(t.name)}</b> <span class="muted small">Table ${t.table} ${t.d66}${x.chosen ? ', chosen' : x.roll ? `, rolled ${x.roll}` : ''}</span></p>
    ${c.hard.length ? `<p class="warn-box small">This tag now clashes with the world: ${esc(c.hard.join('; '))}. Reroll it or choose another.</p>` : ''}
    <p class="small">${esc(t.desc)}</p>
    ${WT.NOTES[x.key] ? `<p class="small"><b>In this campaign:</b> ${esc(WT.NOTES[x.key])}</p>` : ''}
    <ul class="small wtag-lists">${LISTS.map(([k, n]) => `<li><b>${n}:</b> ${esc(t[k].join(', '))}</li>`).join('')}</ul>
    <p class="small muted">Fits: ${esc(t.fits)}${c.soft.length ? ` · outside its usual fit: ${esc(c.soft.join('; '))}` : ''}</p>
    <div class="row wrap"><button class="ghost small" data-${pre}="reroll" data-tb="${t.table}">Reroll</button>
      <select data-${pre}k="pick" data-tb="${t.table}" aria-label="Choose a Table ${t.table} tag"><option value="">Choose another (${ok.length} fit)…</option>${ok.filter(o => o.key !== x.key).map(o => `<option value="${o.key}">${o.d66} ${esc(o.name)}</option>`).join('')}</select>
      <button class="link small" data-${pre}="drop" data-tb="${t.table}">Remove</button></div>
  </div>`;
}

// pre: the data-attribute prefix for buttons ('wt' in the map panel, 'wzt' in the wizard)
export function tagsHTML(tags, f, pre = 'wt', { open = true } = {}) {
  if (!f) return '';
  tags = tags || [];
  const missing = ['A', 'B'].filter(tb => !tags.some(x => x.key[0] === tb) && WT.allowed(tb, f).length);
  const names = tags.map(x => WT.TAG[x.key]?.name).filter(Boolean);
  const bad = WT.clashes(tags, f).length;
  return `<details class="wtags" ${open ? 'open' : ''}><summary><span><b>World tags</b>: ${names.length ? names.map(esc).join(', ') : 'none'}${bad ? ' <span class="tag warn">clash</span>' : ''} <span class="muted small">(ruling R-10)</span></span></summary>
    ${tags.map(x => tagBlock(x, f, pre)).join('')}
    ${missing.length ? `<div class="row wrap">${missing.map(tb => `<button class="ghost small" data-${pre}="roll" data-tb="${tb}">Roll a Table ${tb} tag (${WT.TABLES[tb]})</button>`).join('')}</div>` : ''}
    ${f.pop < 1 ? '<p class="small muted">Nobody lives here, so there is no Table A tag.</p>' : ''}
    <p class="small muted">Only tags that fit this world's UWP can be rolled or chosen: a roll that clashes (government, population, law, starport, tech level, atmosphere or hydrographics, and native life or tidal lock from the WBH) is rolled again.</p>
  </details>`;
}

// Apply a tag action to a tag list. Returns the new list, or null when nothing changed.
export function apply(tags, act, tb, f, value, who = '') {
  tags = [...(tags || [])];
  const i = tags.findIndex(x => x.key[0] === tb);
  const L = [];
  if (act === 'drop') { if (i < 0) return null; tags.splice(i, 1); return tags; }
  if (act === 'pick') {
    if (!value || !WT.fits(value, f)) return null;
    const n = { key: value, chosen: true };
    if (i >= 0) tags[i] = n; else tags.push(n);
    return sortTags(tags);
  }
  if (act === 'roll' || act === 'reroll') {
    const n = WT.rollTag(tb, f, L, i >= 0 ? [tags[i].key] : []); if (!n) return null;
    if (i >= 0) tags[i] = n; else tags.push(n);
    logRoll({ label: `${who ? who + ': ' : ''}world tag. ${L.join('; ')}`, total: n.roll });
    return sortTags(tags);
  }
  return null;
}
const sortTags = t => t.sort((a, b) => a.key.localeCompare(b.key));

// The map's system panel
export const panelHTML = s => tagsHTML(s.worldTags, WT.systemFacts(s), 'wt', { open: !!s.worldTags?.length });
export function action(b, s) {
  const act = b.dataset.wt; if (!act) return false;
  const n = apply(s.worldTags, act, b.dataset.tb, WT.systemFacts(s), null, s.name);
  if (!n) return false;
  s.worldTags = n; return true;
}
export function change(el, s) {
  if (el.dataset.wtk !== 'pick') return false;
  const n = apply(s.worldTags, 'pick', el.dataset.tb, WT.systemFacts(s), el.value);
  if (!n) return false;
  s.worldTags = n; return true;
}
