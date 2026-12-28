// Campaign-wide state for the Companion rules: option switches (meta/companion), the campaign clock
// (meta/travel, with the hour) and character conditions (Companion spec §0.1-0.2).
import * as store from './store.js';
import { defaultOptions } from './companion.js';
import { defaultSettings, nowStamp, addHours, stampCmp, stampStr } from './travel.js';
import { setExtendedDM } from './rules.js';
import { logRoll } from './ui.js';
import { chronicle } from './log.js';

// ---------- options ----------
export const opts = () => ({ ...defaultOptions(), ...(store.get('meta', 'companion') || {}) });
export const on = k => !!opts()[k];
export function setOpt(k, v) { const o = { ...(store.get('meta', 'companion') || {}), id: 'companion', [k]: !!v }; store.put('meta', o, 0); setExtendedDM(opts().charDM); }
export function syncOptions() { setExtendedDM(opts().charDM); }

// ---------- clock ----------
export const travelSet = () => ({ ...defaultSettings(), ...(store.get('meta', 'travel') || {}) });
export const now = () => nowStamp(travelSet());
export function setClock(stamp) { store.put('meta', { ...travelSet(), ...nowStamp(stamp), id: 'travel' }, 0); }
// Move the clock forward by h hours (never backwards on its own)
export function advance(h, why) {
  if (!(h > 0)) return now();
  const s = addHours(now(), h);
  setClock(s);
  logRoll({ label: `Clock +${fmtHours(h)}${why ? ': ' + why : ''} → ${stampStr(s)}`, total: Math.round(h) });
  return s;
}
export const fmtHours = h => (h >= 48 ? `${+(h / 24).toFixed(1)} days` : `${Math.round(h * 10) / 10} h`);

// ---------- conditions (§0.1) ----------
export const conditionActive = (c, t = now()) => !c.cleared && !c.pendingEmergence && (!c.start || stampCmp(t, c.start) >= 0) && (!c.until || stampCmp(t, c.until) < 0);
export const conditionExpired = (c, t = now()) => !c.cleared && c.until && stampCmp(t, c.until) >= 0;
export const conditionPending = (c, t = now()) => !c.cleared && (c.pendingEmergence || (c.start && stampCmp(t, c.start) < 0));
export function addCondition(ch, c) {
  ch.conditions = ch.conditions || [];
  const cond = { id: Math.random().toString(36).slice(2, 9), name: 'Condition', source: '', dm: 0, applies: 'all', stat: null, statLoss: 0, start: now(), until: null, note: '', ...c };
  ch.conditions.push(cond);
  chronicle('condition', `${ch.name}: ${cond.name}${cond.dm ? ` (DM ${cond.dm >= 0 ? '+' : ''}${cond.dm}${cond.applies && cond.applies !== 'all' ? ' ' + cond.applies : ''})` : ''}${cond.stat ? ` (−${cond.statLoss} ${cond.stat})` : ''}${cond.until ? `, until ${stampStr(cond.until)}` : ''}.`, { data: { charId: ch.id, dm: cond.dm, until: cond.until } });
  logRoll({ label: `${ch.name}: condition added: ${cond.name}${cond.dm ? ` (DM ${cond.dm >= 0 ? '+' : ''}${cond.dm} ${cond.applies})` : ''}${cond.stat ? ` (−${cond.statLoss} ${cond.stat})` : ''}${cond.until ? ` until ${stampStr(cond.until)}` : ''}`, total: cond.dm || -(cond.statLoss || 0) });
  return cond;
}
export function clearCondition(ch, id) {
  const c = (ch.conditions || []).find(x => x.id === id); if (!c) return;
  ch.conditions = ch.conditions.filter(x => x.id !== id);
  logRoll({ label: `${ch.name}: condition cleared: ${c.name}`, total: 0 });
}
// Temporary characteristic loss from active conditions
export function statLoss(ch, k, t = now()) { return (ch?.conditions || []).filter(c => c.stat === k && conditionActive(c, t)).reduce((s, c) => s + (+c.statLoss || 0), 0); }

// Which kinds of check a roll counts as, for conditions' `applies`
const PHYS = ['STR', 'DEX', 'END'], MENT = ['INT', 'EDU', 'SOC'];
const SOCIAL_SKILLS = ['Admin', 'Advocate', 'Broker', 'Carouse', 'Deception', 'Diplomat', 'Leadership', 'Persuade', 'Steward', 'Streetwise', 'Gambler', 'Investigate'];
export function rollKinds({ charKey, skill, ship }) {
  const k = new Set(['all']);
  if (PHYS.includes(charKey)) k.add('physical');
  if (MENT.includes(charKey) || SOCIAL_SKILLS.includes(skill)) k.add('mental');
  if (ship) k.add('ship');
  return k;
}
// Active conditions with a DM, and whether each applies by default. Jump sickness doesn't stack:
// only the worst active physical and the worst active mental one apply (interpretation 30).
export function conditionDMs(ch, kinds, t = now()) {
  const act = (ch?.conditions || []).filter(c => c.dm && conditionActive(c, t));
  const worst = {};
  for (const c of act) if (c.source === 'jump sickness') { const k = c.applies; if (!worst[k] || c.dm < worst[k].dm) worst[k] = c; }
  return act.map(c => ({ c, tick: kinds.has(c.applies) && (c.source !== 'jump sickness' || worst[c.applies] === c), stackNote: c.source === 'jump sickness' && worst[c.applies] !== c ? 'jump sickness does not stack: the worst applies' : '' }));
}
