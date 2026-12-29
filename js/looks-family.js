// Character creation wizard, stage 2 (app/docs/21-character-creation.md steps 3-4):
// physical features (SPICA Career Book 3 p.11-14) and family background (CB3 p.15-17).
// Pure rules over the wizard draft `g`; the screens are in chargen-ui.js.
// The tables are numbers and short labels; event texts are paraphrased, not the book's words.
import * as G from './chargen.js';
import { parseUWP } from './rules.js';

const say = (g, label, total) => { g.log.push({ label, total, term: g.terms.length }); return total; };
const r = (g, expr, why) => { const n = G.roll(expr); say(g, `${why}: ${expr} = ${n}`, n); return n; };

// ---------- physical features (CB3 p.12-13) ----------
// Height & Mass table, by value 0-15
export const H_BASE = v => 140 + 5 * (Math.max(1, Math.min(15, v)) - 1);                  // from STR
export const M_BASE = v => 36 + 6 * (Math.max(1, Math.min(15, v)) - 1);                   // from END
export const H_WORLD = [0, 0, 10, 10, 10, 5, 5, 0, 0, -5, -10];                            // by homeworld Size 0-10 (0-1: artificial gravity assumed)
export const H_VAR = [-10, -8, -6, -4, -2, -1, 0, 0, 0, 0, 1, 2, 4, 6, 8, 10];               // by 3D-3
export const M_DEX = [12, 12, 10, 8, 6, 4, 2, 0, 0, 0, -2, -4, -6, -8, -10, -12];            // by DEX 0-15
export const M_VAR = [-12, -10, -8, -6, -4, -2, -1, 0, 0, 1, 2, 4, 6, 8, 10, 12];            // by 3D-3
export const SKIN = ['Pale white', 'White', 'Tanned', 'Olive', 'Brown', 'Dark brown'];
export const HAIR = n => (n <= 10 ? 'Black' : n <= 17 ? 'Brown' : 'Blonde');               // 4D; blonde includes red and ginger
const EYE_COLS = n => (n <= 10 ? 0 : n <= 14 ? 1 : n <= 18 ? 2 : n <= 21 ? 3 : 4);         // 4D
export const EYES = { Black: ['Brown', 'Blue', 'Green', 'Hazel', 'Grey*'], Brown: ['Brown', 'Green', 'Blue', 'Hazel', 'Grey*'], Blonde: ['Blue', 'Green', 'Hazel', 'Brown', 'Grey*'] };
export const UNIQUE = n => (n <= 15 ? 'Heterochromia' : n <= 17 ? 'Red' : 'Violet');       // 3D
export const worldSize = g => { const u = parseUWP(g.ch.homeworld?.uwp || ''); return u && Number.isFinite(u.size) ? u.size : null; };
export const sizeMod = size => (size == null || size > 10 ? 0 : H_WORLD[size]);

// One eye on the hair colour's row; a Grey* result is grey unless 3D comes up 18 (and `noUnique` stops a second unique roll)
function eyeRoll(g, hair, noUnique) {
  const row = EYES[hair] || EYES.Brown; const n = r(g, '4D', `Eye colour (${hair} hair)`); const c = row[EYE_COLS(n)];
  if (c !== 'Grey*') return { c };
  if (noUnique) return { c: 'Grey' };
  const k = r(g, '3D', 'Grey eyes: 18 means a unique colour'); if (k < 18) return { c: 'Grey' };
  return { unique: UNIQUE(r(g, '3D', 'Unique eye colour')) };
}
export function rollLooks(g) {
  const c = g.ch.chars; const size = worldSize(g); const hv = G.roll('3D') - 3, mv = G.roll('3D') - 3;
  const p = { heightBase: H_BASE(+c.STR), heightWorld: sizeMod(size), heightVar: H_VAR[hv], massBase: M_BASE(+c.END), massDex: M_DEX[Math.max(0, Math.min(15, +c.DEX))], massVar: M_VAR[mv], size };
  p.height = p.heightBase + p.heightWorld + p.heightVar; p.mass = p.massBase + p.massDex + p.massVar;
  say(g, `Height ${p.heightBase} (STR) ${p.heightWorld ? `${p.heightWorld > 0 ? '+' : ''}${p.heightWorld} (Size ${size}) ` : ''}${p.heightVar >= 0 ? '+' : ''}${p.heightVar} (3D−3 = ${hv}) = ${p.height} cm`, p.height);
  say(g, `Mass ${p.massBase} (END) ${p.massDex >= 0 ? '+' : ''}${p.massDex} (DEX) ${p.massVar >= 0 ? '+' : ''}${p.massVar} (3D−3 = ${mv}) = ${p.mass} kg`, p.mass);
  p.skin = SKIN[r(g, '1D', 'Skin tone') - 1];
  p.hair = HAIR(r(g, '4D', 'Hair colour'));
  const e = eyeRoll(g, p.hair, false);
  if (e.c) p.eyes = [e.c, e.c];
  else if (e.unique === 'Heterochromia') { p.eyes = [eyeRoll(g, p.hair, true).c, eyeRoll(g, p.hair, true).c]; p.heterochromia = true; }
  else { p.eyes = [e.unique, e.unique]; p.albinism = true; if (e.unique === 'Violet') p.hair = 'White'; }   // CB3 p.13: violet only with white hair; red or violet usually albinism (the player may untick)
  say(g, `Looks: ${p.skin.toLowerCase()} skin, ${p.hair.toLowerCase()} hair, ${p.eyes[0] === p.eyes[1] ? p.eyes[0].toLowerCase() : p.eyes.map(x => x.toLowerCase()).join(' and ')} eyes`, 0);
  const old = g.phys || {};
  g.phys = { ...p, eyeIntensity: old.eyeIntensity || '', distinguishing: old.distinguishing || '', genderOffset: false };
  if (old.genderOffset) setGenderOffset(g, true);
  return g.phys;
}
// CB3 p.13 optional: −10 cm and −4 kg for female characters
export function setGenderOffset(g, on) {
  const p = g.phys; if (!p || !!p.genderOffset === !!on) return;
  const s = on ? -1 : 1; p.height += 10 * s; p.mass += 4 * s; p.genderOffset = !!on;
}
export function build(p) {
  if (!p?.height || !p?.mass) return '';
  const bmi = p.mass / ((p.height / 100) ** 2);
  return bmi < 19 ? 'slight' : bmi < 26 ? 'average build' : bmi < 30 ? 'heavy-set' : 'heavy';
}
export const looksLine = p => p ? [p.height && `${p.height} cm`, p.mass && `${p.mass} kg`, build(p), p.skin && `${p.skin.toLowerCase()} skin`, p.hair && `${p.hair.toLowerCase()} hair`,
  p.eyes && `${p.eyeIntensity ? p.eyeIntensity + ' ' : ''}${p.eyes[0] === p.eyes[1] ? p.eyes[0].toLowerCase() : p.eyes.map(x => x.toLowerCase()).join(' and ')} eyes`, p.albinism && 'albinism', p.distinguishing].filter(Boolean).join(', ') : '';

// ---------- ageing appearance (CB3 p.13-14) ----------
// At the end of each term: −5 cm at the end of terms 6, 8, 10, 12 and 14; +4 kg a term to term 8, none at 9, −4 kg from 10.
// A physically active career skips the gain to term 5. Each physical skill at level 1+ held since an earlier term takes 1 kg off.
export const ACTIVE = { agent: true, army: true, citizen: ['colonist', 'worker'], drifter: true, entertainer: ['performer'], marine: true, navy: true, noble: ['diplomat'], rogue: true, scholar: ['field'], scout: ['explorer'] };
export const isActive = t => t.kind === 'academy' || (t.kind === 'career' && (ACTIVE[t.career] === true || (Array.isArray(ACTIVE[t.career]) && ACTIVE[t.career].includes(t.assign))));
const PHYS_SKILLS = { Animals: ['Handling', 'Training'], Athletics: null, Science: ['Biology', 'Cybernetics', 'Genetics'], Medic: null, Melee: null, Seafarer: null, Steward: null, Survival: null };
export const physSkillCount = ch => ch.skills.filter(s => s.level >= 1 && s.name in PHYS_SKILLS && (!PHYS_SKILLS[s.name] || PHYS_SKILLS[s.name].includes(s.spec))
  && !(s.spec === '' && ch.skills.some(x => x.name === s.name && x.spec && x.level >= 1))).length;
export function massChange(n, active, skills) {
  const base = n <= 8 ? (active && n <= 5 ? 0 : 4) : n === 9 ? 0 : -4;
  return n <= 8 ? Math.max(0, base - skills) : base - skills;   // skills only cut a gain to nothing; from term 9 they count as loss
}
export const heightChange = n => (n >= 6 && n <= 14 && n % 2 === 0 ? -5 : 0);
export function ageLooks(g, t) {
  const p = g.phys; const before = g.physSnap || 0; g.physSnap = physSkillCount(g.ch);
  if (!p || !p.height) return null;
  const n = t.n; const dh = heightChange(n); const dm = massChange(n, isActive(t), before);
  p.height += dh; p.mass += dm;
  if (dh || dm) say(g, `Ageing looks, end of term ${n}: ${dh ? `${dh} cm, ` : ''}${dm >= 0 ? '+' : ''}${dm} kg${isActive(t) && n <= 5 ? ' (active career)' : ''}${before ? ` (${before} physical skill${before > 1 ? 's' : ''})` : ''} → ${p.height} cm, ${p.mass} kg`, p.mass);
  return { dh, dm };
}
G.onTermEnd(ageLooks);

// ---------- family background (CB3 p.15-17) ----------
export const STRUCTURES = { plural: 'Plural relationship', polyandrous: 'Polyandrous relationship', polygamous: 'Polygamous relationship', traditional: 'Traditional relationship', serial: 'Serial relationships', nonparental: 'Non-parental family', samegender: 'Same-gender relationship', orphan: 'Orphan' };
export const structureOf = n => (n <= 2 ? 'plural' : n === 3 ? 'polyandrous' : n <= 5 ? 'polygamous' : n <= 8 ? 'traditional' : n === 9 ? 'serial' : n === 10 ? 'nonparental' : n === 11 ? 'samegender' : 'orphan');
export const GRANDPARENTS = ['', 'Both grandparents dead', 'Grandmother alive', 'Both grandparents alive', 'Both grandparents alive', 'Grandfather alive', 'Both grandparents dead'];
export const POSITION = { 2: [1, 1, 1, 2, 2, 2], 3: [1, 1, 2, 2, 3, 3], 4: [1, 2, 2, 3, 3, 4], 5: [1, 2, 3, 4, 3, 2], 6: [1, 2, 3, 4, 5, 6] };
const ord = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');

export const fam = g => (g.family = g.family || { structure: null, parents: [], grandparents: [], children: 0, position: 0, events: [], blocks: [] });
export function setStructure(g, key) {
  const f = fam(g); f.structure = key; f.parents = []; f.grandparents = []; delete f.years; delete f.serialParent; delete f.partners;
  const P = role => ({ role });
  if (key === 'plural') { const n = r(g, '1D', 'Plural relationship: parents 1D+2') + 2; for (let i = 0; i < n; i++) f.parents.push(P(i % 2 ? 'mother' : 'father')); }
  else if (key === 'polyandrous') { const n = r(g, '1D3', 'Fathers 1D3+1') + 1; f.parents.push(P('mother')); for (let i = 0; i < n; i++) f.parents.push(P('father')); }
  else if (key === 'polygamous') { const n = r(g, '1D3', 'Mothers 1D3+1') + 1; f.parents.push(P('father')); for (let i = 0; i < n; i++) f.parents.push(P('mother')); }
  else if (key === 'traditional') { f.parents.push(P('mother'), P('father')); f.years = r(g, '2D', 'Years together 2D+19') + 19; }
  else if (key === 'serial') { const w = r(g, '1D', 'Serial relationships: 1-3 mother, 4-6 father'); f.serialParent = w <= 3 ? 'mother' : 'father'; f.partners = r(g, '1D', 'Partners 1D+1') + 1; f.parents.push(P(f.serialParent), P(f.serialParent === 'mother' ? 'father' : 'mother')); }
  else if (key === 'nonparental') f.parents.push({ role: 'mother', away: true }, { role: 'father', away: true });
  else if (key === 'samegender') f.parents.push(P('parent'), P('parent'));
  return f;
}
export function rollStructure(g) { const n = r(g, '2D', 'Family structure'); const key = structureOf(n); say(g, `Family: ${STRUCTURES[key]}`, n); return setStructure(g, key); }
export function rollGrandparents(g) { const f = fam(g); f.grandparents = f.parents.map((p, i) => ({ parent: i, n: r(g, '1D', `Grandparents (${p.role} ${i + 1})`) })); return f.grandparents; }
export function rollSiblings(g) {
  const f = fam(g); f.children = r(g, '1D', 'Children in the family'); f.position = f.children > 1 ? POSITION[f.children][r(g, '1D', 'Age position') - 1] : 1;
  say(g, f.children === 1 ? 'An only child' : `${f.children} children; you are the ${ord(f.position)}`, f.children); return f;
}
export function rollExtended(g) {
  const f = fam(g); f.aunts = r(g, '2D', 'Aunts and uncles'); f.cousins = 0; for (let i = 0; i < f.aunts; i++) f.cousins += G.roll('1D');
  f.nieces = 0; for (let i = 1; i < f.children; i++) f.nieces += G.roll('1D');
  say(g, `${f.aunts} aunts and uncles, ${f.cousins} cousins${f.children > 1 ? `, ${f.nieces} nieces and nephews` : ''}`, f.aunts); return f;
}

// Family Events (CB3 p.17), d66. fx use the wizard's effect language (careers.js); famSoc: SOC 11+ gains 1, SOC 9 or less becomes 10.
// `dead`: who the event kills (mother, father, both, one, all); `sib`: sister or brother died; `twin`; `hook`: copied to the hooks for the referee.
export const EVENTS = {
  11: { name: 'Forever Alone', t: 'You alone survived a disaster that destroyed your whole community or world.', dead: 'all' },
  12: { name: 'Sibling Death', t: 'Your sister died or was killed.', sib: 'sister' },
  13: { name: 'Destitution', t: 'Your family lost everything.', fx: [{ skill: 'Streetwise 0 or Survival 0' }, { char: 'SOC', d: -3 }] },
  14: { name: 'Vanished', t: 'A member of your family disappeared and you mean to find them.', hook: true, vanished: true },
  15: { name: 'Family Secret', t: 'Your family keeps a great secret.', hook: true },
  16: { name: 'Family Treasure', t: 'Your family guards something of immense value: money, trade, politics, faith or war.', hook: true },
  21: { name: 'Amnesia', t: 'You remember nothing before 18, and are not sure your family is really yours.' },
  22: { name: 'Feud & Romance', t: 'Your family has a long feud with rivals, and you secretly love one of their children.', fx: [{ conn: 'ally', note: 'your secret love, from the feuding family' }, { conn: 'rival', note: 'the feuding family' }] },
  23: { name: 'Feud', t: 'Your family\u2019s long feud with rivals has turned bloody.', fx: [{ conn: 'enemy', note: 'the feuding family' }] },
  24: { name: 'Foundling', t: 'Your birth parents abandoned you; guardians raised you.' },
  25: { name: 'Gender Change', t: 'You were born the other sex and changed by surgery.' },
  26: { name: 'Parental Death', t: 'Your mother died or was killed.', dead: 'mother' },
  31: { name: 'Inheritance Denied', t: 'You were cheated out of a great legacy.', fx: [{ conn: 'enemy', note: 'whoever took your inheritance' }] },
  32: { name: 'Inheritance Due', t: 'A parent or relative will leave you a legacy.', hook: true, inherit: true },
  33: { name: 'Dynasty', t: 'You were born into a powerful family. The referee may veto SOC 10.', fx: [{ famSoc: true }] },
  34: { name: 'Runaway', t: 'You ran away to space.', fx: [{ skill: 'Vacc Suit 0 or Athletics 0 or Pilot 0' }] },
  35: { name: 'Orphaned', t: 'Illness, accident or tragedy took both your parents.', dead: 'both' },
  36: { name: 'Ostracon', t: 'Your family has cast you out.', fx: [{ conn: 'enemy', note: 'from your family' }] },
  41: { name: 'Pioneers', t: 'Your family moved to a new world as settlers, refugees or pioneers.' },
  42: { name: 'Political Family', t: 'A parent is a senior political official. The referee may veto SOC 10.', fx: [{ famSoc: true }] },
  43: { name: 'Cloistered', t: 'A religious order raised you.', fx: [{ skill: 'Science 0' }] },
  44: { name: 'Barracked', t: 'A military organisation raised you.', fx: [{ skill: 'Melee 0 or Gun Combat 0' }] },
  45: { name: 'Fostered', t: 'Distant relatives raised you.' },
  46: { name: 'Parental Death', t: 'Your father died or was killed.', dead: 'father' },
  51: { name: 'Religious Family', t: 'A parent is a senior religious official. The referee may veto SOC 10.', fx: [{ famSoc: true }] },
  52: { name: 'Sect or Cult', t: 'Your family belongs to a secret sect you reject; you are fleeing them and their hunters.', hook: true, fx: [{ conn: 'enemy', n: 'D3', note: 'the sect' }] },
  53: { name: 'Slavery', t: 'You grew up a slave until you escaped or were freed.', fx: [{ skill: 'Steward 0 or Athletics 0 or Melee 0' }] },
  54: { name: 'Identity Change', t: 'You took a new identity, for your own reasons.', fx: [{ skill: 'Stealth 0' }] },
  55: { name: 'Free Trader', t: 'You grew up in space aboard a free trader.', fx: [{ skill: 'Vacc Suit 0 or Athletics 0 or Mechanic 0' }] },
  56: { name: 'Squire', t: 'You were indentured as squire to a famous noble.', fx: [{ conn: 'contact', note: 'a famous noble' }] },
  61: { name: 'Hidden Twin', t: 'You have a twin you know nothing about.', hook: true, twin: true },
  62: { name: 'Well-travelled', t: 'You travelled widely, alone or with family or friends.', fx: [{ conn: 'contact' }] },
  63: { name: 'Wicked Step-parent', t: 'A parent died and the other remarried someone cold and cruel to you.', dead: 'one', fx: [{ conn: 'enemy', note: 'your step-parent' }] },
  64: { name: 'Sibling Death', t: 'Your brother died or was killed.', sib: 'brother' },
  65: { name: 'Parental Death', t: 'Both your parents died or were killed.', dead: 'both' },
  66: { name: 'Sole Survivor', t: 'Your whole family died in a disaster.', dead: 'all' },
};
export const D66 = Object.keys(EVENTS).map(Number);
const PARENT_DEATH = [11, 26, 35, 46, 65];   // CB3 p.17 lists 63 too, but says a step-parent case still works with no parent alive

// The family as it stands at 18: the structure, then each kept event in order
export function view(g, upTo = Infinity) {
  const f = fam(g); const parents = f.parents.map(p => ({ ...p, alive: f.structure !== 'orphan' }));
  const v = { parents, step: null, grandAlive: true, siblingsDead: [], twin: false, all: false };
  f.events.slice(0, upTo).forEach(e => {
    const d = EVENTS[e.d66];
    const kill = role => { const p = parents.find(x => x.alive && (!role || x.role === role)); if (p) p.alive = false; return p; };
    if (d.dead === 'mother') kill('mother'); else if (d.dead === 'father') kill('father'); else if (d.dead === 'one') { kill(); v.step = true; }
    else if (d.dead === 'both') parents.forEach(p => { p.alive = false; });
    else if (d.dead === 'all') { parents.forEach(p => { p.alive = false; }); v.grandAlive = false; v.all = true; }
    if (d.sib) v.siblingsDead.push(d.sib);
    if (d.twin) v.twin = true;
  });
  return v;
}
// A conflict with what is already known (CB3 p.17): re-roll or choose another is offered
export function conflict(g, d66, at) {
  if (!PARENT_DEATH.includes(d66)) return '';
  const v = view(g, at); const d = EVENTS[d66];
  const alive = v.parents.filter(p => p.alive && (d.dead === 'mother' ? p.role === 'mother' : d.dead === 'father' ? p.role === 'father' : true));
  return alive.length ? '' : d.dead === 'mother' || d.dead === 'father' ? `No ${d.dead} is alive in your family: re-roll or choose another (CB3 p.17).` : 'Your parents are already dead: re-roll or choose another (CB3 p.17).';
}
export function makeEvent(g, d66, at = fam(g).events.length) {
  const d = EVENTS[d66]; const e = { d66 };
  if (d.vanished) e.years = r(g, '2D', 'Vanished: years before you turned 18');
  if (d.inherit) { e.amount = r(g, '1D', 'Inheritance: 1D × Cr100,000') * 100000; e.inYears = r(g, '4D', 'Inheritance due in 4D years'); }
  e.conflict = conflict(g, d66, at);
  return e;
}
export const eventText = e => { const d = EVENTS[e.d66]; return d.t + (e.years ? ` They vanished ${e.years} years before your 18th birthday.` : '') + (e.amount ? ` Cr${e.amount.toLocaleString()}, due in ${e.inYears} years (at age ${18 + e.inYears}).` : ''); };
export const hookText = e => `${EVENTS[e.d66].name}: ${eventText(e)}`;
export function rollEventCount(g) { return r(g, '1D', 'Family events up to 18'); }
export function rollEvent(g) { const n = G.roll('1D') * 10 + G.roll('1D'); const e = makeEvent(g, n); say(g, `Family event ${n}: ${EVENTS[n].name}${e.conflict ? ' (conflicts)' : ''}`, n); return e; }

// The finished record (docs/21 record fields)
export function familyRecord(g) {
  const f = g.family; if (!f?.structure) return null; const v = view(g);
  return {
    structure: STRUCTURES[f.structure], years: f.years || null, serialParent: f.serialParent || null, partners: f.partners || null,
    parents: v.parents.map(p => ({ role: p.role, alive: p.alive, note: p.away ? 'did not raise you' : '' })), stepParent: !!v.step,
    grandparents: (f.grandparents || []).map(x => ({ parent: x.parent, side: f.parents[x.parent]?.role, alive: v.grandAlive ? GRANDPARENTS[x.n] : 'Both grandparents dead' })),
    children: f.children || 0, birthOrder: f.position || 0, siblingsDead: v.siblingsDead, hiddenTwin: v.twin,
    auntsUncles: f.aunts ?? null, cousins: f.cousins ?? null, niecesNephews: f.nieces ?? null,
    events: f.events.map(e => ({ d66: e.d66, name: EVENTS[e.d66].name, effect: eventText(e) })),
  };
}
export function familyLine(g) {
  const x = familyRecord(g); if (!x) return '';
  const alive = x.parents.filter(p => p.alive).length;
  return [x.structure + (x.years ? ` (${x.years} years together)` : '') + (x.partners ? ` (${x.serialParent}, ${x.partners} partners)` : ''),
    x.parents.length ? `${alive} of ${x.parents.length} parents alive${x.stepParent ? ', a step-parent' : ''}` : '',
    x.children > 1 ? `${ord(x.birthOrder)} of ${x.children} children` : x.children === 1 ? 'only child' : '',
    x.siblingsDead.length ? `lost a ${x.siblingsDead.join(' and a ')}` : '', x.hiddenTwin ? 'a hidden twin' : '',
    x.auntsUncles != null ? `${x.auntsUncles} aunts and uncles, ${x.cousins} cousins` : '',
    x.events.length ? 'events: ' + x.events.map(e => e.name).join(', ') : ''].filter(Boolean).join('; ');
}
export const familyHooks = g => (g.family?.events || []).filter(e => EVENTS[e.d66].hook).map(e => ({ text: hookText(e), source: 'family', ...(e.amount ? { amount: e.amount, dueAge: 18 + e.inYears } : {}) }));
