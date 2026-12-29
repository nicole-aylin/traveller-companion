// Personal combat initiative (Core p.73-75; app/docs/26-play-aids.md §2). One fight at a time, in meta/initiative.
// Initiative is the Effect of a DEX or INT check (2D + DM − 8). Ambush gives the aware side DM+6 and the surprised
// side DM−6 for the first round only; one Tactics check per side adds its Effect to everyone on that side.
// Ties go to the higher DEX. Each Reaction gives DM−1 on the character's next set of actions.
import * as store from './store.js';
import { charDM } from './rules.js';
import { nd, sum } from './dice.js';
import { now } from './campaign.js';
import { chronicle } from './log.js';

export const SIDES = { pc: 'Travellers', ally: 'Allies', foe: 'Opposition' };
export const sideOf = k => (k === 'foe' ? 'foe' : 'pc');   // allies fight on the Travellers' side (Tactics, ambush)
const EMPTY = () => ({ id: 'initiative', active: false, round: 1, current: null, ambush: '', tactics: { pc: null, foe: null }, list: [], started: null });
export const fight = () => ({ ...EMPTY(), ...(store.thaw(store.get('meta', 'initiative')) || {}) });
export const save = f => store.put('meta', { ...f, id: 'initiative' }, 0);

const row = r => ({ id: r.id || store.uid(), name: r.name || 'Combatant', charId: r.charId || null, side: SIDES[r.side] ? r.side : 'foe', dex: +r.dex || 7, int: +r.int || 7,
  use: r.use === 'INT' ? 'INT' : 'DEX', dm: +r.dm || 0, dice: r.dice || null, init: r.init == null || r.init === '' ? null : +r.init, reactions: +r.reactions || 0, out: !!r.out, acted: !!r.acted, delayed: !!r.delayed, note: r.note || '' });
export function addCombatant(f, r) { const x = row(r); f.list.push(x); return x; }
export function removeCombatant(f, id) { f.list = f.list.filter(x => x.id !== id); if (f.current === id) f.current = null; }

// Ambush DM for a side this round (first round only)
export function ambushDM(f, side) {
  if (!f.ambush || f.round !== 1) return 0;
  return sideOf(side) === f.ambush ? 6 : -6;
}
// A surprised side can't use Tactics (Core p.73)
export const canTactics = (f, side) => !(f.ambush && f.ambush !== sideOf(side));
export const tacticsDM = (f, side) => (canTactics(f, side) ? +f.tactics?.[sideOf(side)] || 0 : 0);
// Initiative this round: the check's Effect + Tactics + ambush
export const total = (f, r) => (r.init == null ? null : r.init + tacticsDM(f, r.side) + ambushDM(f, r.side));

// Roll the DEX or INT check for one combatant. score: the characteristic now (damage counted).
export function rollFor(r, score) {
  const dice = nd(2); const dm = charDM(score) + (+r.dm || 0);
  r.dice = dice; r.init = sum(dice) + dm - 8;
  return { dice, dm, effect: r.init };
}

// Order of play: highest Initiative first, ties to the higher DEX; unrolled last; out of the fight left out
export function order(f) {
  return f.list.filter(r => !r.out).map(r => ({ r, t: total(f, r) })).sort((a, b) => (b.t ?? -99) - (a.t ?? -99) || b.r.dex - a.r.dex).map(x => x.r);
}
// Who acts next: the first in order who has neither acted nor delayed
export const nextUp = f => order(f).find(r => !r.acted && !r.delayed) || null;

export function start(f) {
  f.active = true; f.round = 1; f.started = now();
  for (const r of f.list) { r.acted = false; r.delayed = false; r.reactions = 0; }
  f.current = nextUp(f)?.id || null;
  chronicle('combat', `Personal combat begins: ${f.list.filter(r => !r.out).map(r => r.name).join(', ')}${f.ambush ? ` (${f.ambush === 'pc' ? 'the Travellers' : 'the opposition'} ambush)` : ''}.`);
}
// The current combatant has acted: their Reactions penalty is spent. Returns 'round' when the round ends.
export function next(f) {
  const cur = f.list.find(r => r.id === f.current);
  if (cur) { cur.acted = true; cur.delayed = false; cur.reactions = 0; }
  const n = nextUp(f);
  if (n) { f.current = n.id; return 'next'; }
  return endRound(f);
}
export function endRound(f) {
  f.round++; for (const r of f.list) { r.acted = false; r.delayed = false; }
  f.current = nextUp(f)?.id || null;
  return 'round';
}
// Delay: step aside until later in the round (Core p.73); act now: take the turn at once
export function delay(f) { const cur = f.list.find(r => r.id === f.current); if (!cur) return; cur.delayed = true; const n = nextUp(f); if (n) f.current = n.id; else { cur.delayed = false; } }
export function actNow(f, id) { const r = f.list.find(x => x.id === id); if (!r) return; r.delayed = false; f.current = id; }
export function end(f) {
  chronicle('combat', `Personal combat over after ${f.round} round${f.round === 1 ? '' : 's'}.`);
  Object.assign(f, { active: false, round: 1, current: null });
  for (const r of f.list) { r.acted = false; r.delayed = false; r.reactions = 0; }
}
