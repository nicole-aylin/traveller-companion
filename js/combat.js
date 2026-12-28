// Space combat round tracker: rules only, no DOM (Core p.164-175 with High Guard).
// Documented in app/docs/19-space-combat.md. Every die goes through damage.js's roller (D.roll, D.check),
// so the tests can force results with D.setRoller.
import * as store from './store.js';
import * as D from './damage.js';
import { charDM } from './rules.js';
import { skillLevel } from './ui.js';
import { now } from './campaign.js';

// ---------- tables ----------
export const BANDS = [...D.RANGE_ORDER, 'Beyond'];         // 0 Adjacent … 6 Distant, 7 fled beyond Distant
export const BAND = Object.fromEntries(BANDS.map((b, i) => [b, i]));
// Thrust to move one band out of the current band (Core p.166, `SHIP_MOVEMENT`)
export const SHIP_MOVEMENT = [1, 1, 2, 5, 10, 25, 50];
// Attack DM by range (Core p.167)
export const RANGE_DM = [0, 0, 1, 0, -2, -4, -6];
// Damage multiple by mount (HG p.29)
export const MULTIPLE = { turret: 1, barbette: 3, 'small bay': 10, 'medium bay': 20, 'large bay': 100, spinal: 1000 };
// Missile Flight Times (HG p.37): rounds to impact by launch band, per missile Thrust column; 0 = immediate
export const MISSILE_FLIGHT = { 6: [0, 0, 0, 1, 4, 6, 21], 10: [0, 0, 0, 0, 1, 4, 10], 12: [0, 0, 0, 0, 0, 3, 9], 15: [0, 0, 0, 0, 0, 2, 7] };
export function flightRounds(band, thrust = 10) {
  const cols = Object.keys(MISSILE_FLIGHT).map(Number).sort((a, b) => a - b);
  const col = cols.filter(c => c <= (+thrust || 10)).pop() ?? cols[0];
  return MISSILE_FLIGHT[col][Math.max(0, Math.min(6, band))];
}
// Missiles (HG p.36; Core p.172) and torpedoes (HG p.39). cost is per missile or torpedo.
export const MISSILES = {
  standard: { name: 'Standard', thrust: 10, damage: '4D', tl: 7, cost: 250000 / 12 },
  advanced: { name: 'Advanced', thrust: 15, damage: '5D', tl: 14, cost: 350000 / 12 },
  antimatter: { name: 'Antimatter', thrust: 15, damage: '2DD', tl: 20, cost: 1e6 / 12, note: 'Radiation' },
  decoy: { name: 'Decoy', thrust: 15, damage: '2D', tl: 9, cost: 150000 / 12, pdDM: -2 },
  fragmentation: { name: 'Fragmentation', thrust: 15, damage: '3D', tl: 8, cost: 200000 / 12, note: 'Attacks the target and up to three others within Adjacent' },
  ion: { name: 'Ion', thrust: 12, damage: '2D', tl: 12, cost: 750000 / 12, ion: { dice: '2D', x: 5 }, note: 'Power −2D × 5 × Effect for Effect rounds' },
  jumpbreaker: { name: 'Jumpbreaker', thrust: 10, damage: '', tl: 13, cost: 1e6 / 12, note: 'DM−8 to jump this round and next' },
  longRange: { name: 'Long range', thrust: 15, damage: '3D', tl: 8, cost: 500000 / 12, noHalve: true },
  multiWarhead: { name: 'Multi-warhead', thrust: 10, damage: '3D', tl: 8, cost: 750000 / 12, pdDM: -2, triple: true },
  nuclear: { name: 'Nuclear', thrust: 10, damage: '1DD', tl: 6, cost: 450000 / 12, note: 'Radiation' },
  shockwave: { name: 'Shockwave', thrust: 10, damage: '', tl: 7, cost: 200000 / 12, note: 'No sand for the target this round and next' },
};
export const TORPEDOES = {
  standard: { name: 'Standard torpedo', thrust: 10, damage: '6D', tl: 7, cost: 150000 },
  advanced: { name: 'Advanced torpedo', thrust: 15, damage: '7D', tl: 14, cost: 450000 },
  bombPumped: { name: 'Bomb-pumped torpedo', thrust: 10, damage: '4D', tl: 9, cost: 250000, pdDM: -2, note: 'Laser defences (sand, Reflec) work against it' },
  nuclear: { name: 'Nuclear torpedo', thrust: 10, damage: '2DD', tl: 7, cost: 225000, note: 'Radiation' },
  multiWarhead: { name: 'Multi-warhead torpedo', thrust: 10, damage: '4D', tl: 8, cost: 400000, pdDM: -2, triple: true },
  plasma: { name: 'Plasma torpedo', thrust: 10, damage: '1DD', tl: 12, cost: 650000, ap: 10 },
  ion: { name: 'Ion torpedo', thrust: 10, damage: '4D', tl: 9, cost: 230000, ion: { dice: '4D', x: 10 }, note: 'Power −4D × 10 × Effect for Effect rounds' },
};
// Ion warheads: Power −dice × x × Effect for Effect rounds (HG p.38, p.39)
export const ionLoss = (def, times) => D.roll(def.ion.dice) * def.ion.x * times;
export const SAND_COST = 25000 / 20; // a canister (HG p.38)
export const salvoDef = s => (s.kind === 'torpedo' ? TORPEDOES : MISSILES)[s.type] || (s.kind === 'torpedo' ? TORPEDOES.standard : MISSILES.standard);
// Ship weapons by name (Core p.167; HG p.28-35): kind, longest band, attack DM, damage, ammunition per weapon
const WEAPON_TABLE = [
  [/beam laser/i, { kind: 'laser', range: 'Medium', dm: 4, damage: '1D' }],
  [/pulse laser/i, { kind: 'laser', range: 'Long', dm: 2, damage: '2D' }],
  [/laser drill/i, { kind: 'laser', range: 'Adjacent', dm: -3, damage: '2D', ap: 4 }],
  [/laser/i, { kind: 'laser', range: 'Long', dm: 0, damage: '2D' }],
  [/particle/i, { kind: 'energy', range: 'Very Long', dm: 0, damage: '3D', rad: true }],
  [/plasma/i, { kind: 'energy', range: 'Medium', dm: 0, damage: '3D' }],
  [/fusion/i, { kind: 'energy', range: 'Medium', dm: 0, damage: '4D', rad: true }],
  [/meson/i, { kind: 'meson', range: 'Long', dm: 0, damage: '5D', rad: true }],
  [/railgun|gauss/i, { kind: 'kinetic', range: 'Short', dm: 0, damage: '2D', ap: 4, ammo: 12 }],
  [/ion/i, { kind: 'ion', range: 'Medium', dm: 0, damage: '3D', ion: true }],
  [/torpedo/i, { kind: 'torpedo', range: 'Distant', dm: 0, damage: '6D', ammo: 2 }],
  [/missile/i, { kind: 'missile', range: 'Distant', dm: 0, damage: '4D', ammo: 12 }],
  [/sand/i, { kind: 'sand', range: 'Adjacent', dm: 0, damage: '', ammo: 20 }],
];
export function weaponInfo(w) {
  const t = WEAPON_TABLE.find(([re]) => re.test(w?.name || ''))?.[1] || { kind: 'other', range: 'Medium', dm: 0, damage: '2D' };
  const mount = String(w?.mount || 'turret').toLowerCase();
  const range = w?.range && BAND[w.range] != null ? w.range : t.range;
  // missile salvo size per launch: one per rack in a turret; bays fire 12 / 24 / 120 (interpretation SC6)
  const salvo = { 'small bay': 12, 'medium bay': 24, 'large bay': 120 }[mount] || Math.max(1, +w?.count || 1);
  return { ...t, range, dm: w?.dm != null && w.dm !== '' ? +w.dm : t.dm, damage: w?.damage || t.damage, mount, multiple: t.kind === 'missile' || t.kind === 'torpedo' ? 1 : MULTIPLE[mount] || 1,
    laser: t.kind === 'laser', ammoMax: t.ammo ? t.ammo * Math.max(1, +w?.count || 1) * (mount.includes('bay') ? 10 : 1) : null, salvo,
    spec: mount.includes('bay') || mount === 'spinal' ? 'Capital' : 'Turret' };
}

// ---------- records ----------
export const uid = () => Math.random().toString(36).slice(2, 9);
export const newCombat = (name = 'Space combat') => ({ name, startedAt: now(), round: 0, step: 'setup', minutes: 0, ships: [], ranges: {}, salvoes: [], dogfights: {}, boarding: [], timers: [], log: [], spent: {}, clock: true });
// A saved ship, or an NPC ship that lives only in the combat record
export function addSaved(c, ship, side = 'A') {
  const cs = { id: uid(), shipId: ship.id, npc: null, side, npcSkill: 1, ...base() };
  for (const w of ship.weapons || []) { const i = weaponInfo(w); if (i.ammoMax && (w.ammo == null || w.ammo === '')) { w.ammoMax = w.ammoMax || i.ammoMax; w.ammo = w.ammoMax; } }
  c.ships.push(cs); return cs;
}
export function addNPC(c, f = {}) {
  const hull = +f.hull || Math.max(1, Math.round((+f.tons || 100) * 0.4));
  const npc = { id: 'npc-' + uid(), name: f.name || 'Unknown ship', tons: +f.tons || 100, tl: +f.tl || 12, hull: { max: hull, cur: hull }, armour: +f.armour || 0,
    thrust: +f.thrust || 0, jump: +f.jump || 0, power: +f.power || 0, fuel: { max: +f.fuel || 0, cur: +f.fuel || 0 }, sensors: { type: f.sensorsType || 'Civilian', dm: +f.sensorsDM || 0 },
    software: f.software || '', transponderOn: !!f.transponderOn, weapons: (f.weapons || []).map(w => { const i = weaponInfo(w); return { ...w, ...(i.ammoMax ? { ammo: i.ammoMax, ammoMax: i.ammoMax } : {}) }; }),
    cargo: { cap: +f.cargo || 0, lots: [] }, crew: [], critHits: [], sustained: 0, ledger: [], stealth: +f.stealth || 0, reflec: !!f.reflec, pd: f.pd || [] };
  const cs = { id: uid(), shipId: null, npc, side: f.side || 'B', npcSkill: f.npcSkill ?? 1, ...base() };
  c.ships.push(cs); return cs;
}
const base = () => ({ init: null, initBonus: 0, initBonusNext: 0, tactics: 0, surprised: false, detected: {}, locks: [], alloc: { moves: {}, aid: false, dock: false }, evasionUsed: 0, aidDM: null,
  overload: { drive: 0, plant: 0 }, bonus: { thrust: 0, power: 0 }, next: { thrust: 0, power: 0 }, fired: [], reloading: [], acted: {}, sandUsed: false, status: 'active', ion: [], pilotFired: false });
export const body = cs => (cs?.shipId ? store.get('ships', cs.shipId) : cs?.npc) || null;
export const nameOf = cs => body(cs)?.name || 'Lost ship';
export const shipById = (c, id) => c.ships.find(x => x.id === id);
export const isActive = cs => cs.status === 'active' && !D.wrecked(body(cs) || { hull: { max: 1, cur: 1 } });
export const active = c => c.ships.filter(x => body(x) && isActive(x));
export const enemies = (c, cs) => active(c).filter(x => x.side !== cs.side);
export const pairKey = (a, b) => [a, b].sort().join('|');
export function range(c, a, b) { const k = pairKey(a, b); return (c.ranges[k] = c.ranges[k] || { band: BAND['Very Long'], progress: 0 }); }
export const bandName = i => BANDS[i] || '?';
export const sideNames = c => [...new Set(c.ships.map(x => x.side))].sort();

// ---------- the ship's state in combat ----------
const swLevel = (b, name) => { const m = new RegExp(name.replace(/ /g, '\\s*') + '\\s*/\\s*(\\d+)', 'i').exec(b?.software || ''); return m ? +m[1] : 0; };
export const fireControl = b => Math.max(swLevel(b, 'Fire Control'), swLevel(b, 'Advanced Fire Control'));
export const software = (b, name) => swLevel(b, name);
export function thrustNow(cs) {
  const b = body(cs); if (!b) return 0;
  return Math.max(0, D.effects(b).thrust + (+cs.bonus?.thrust || 0));
}
export function powerNow(cs) {
  const b = body(cs); if (!b) return 0;
  const p = D.effects(b).power; const ion = (cs.ion || []).reduce((t, x) => t + (+x.amount || 0), 0);
  return Math.max(0, Math.round(p * (1 + (+cs.bonus?.power || 0) / 100)) - ion);
}
export const moveUsed = cs => Object.values(cs.alloc?.moves || {}).reduce((t, n) => t + Math.abs(+n || 0), 0);
export const thrustSpent = cs => moveUsed(cs) + (cs.alloc?.aid ? 1 : 0) + (cs.alloc?.dock ? 1 : 0);
// Everything not spent on movement and manoeuvres is the Evasive Action pool (Core p.166, p.171)
export const evasionLeft = cs => Math.max(0, thrustNow(cs) - thrustSpent(cs) - (+cs.evasionUsed || 0));

// A crew member's DM for a check: skill + characteristic. NPC ships: their crew skill and DM+0 (R-4).
const ROLE = { pilot: ['Pilot'], captain: ['Captain', 'Pilot'], engineer: ['Engineer'], sensop: ['Sensor Operator', 'Astrogator', 'Pilot'], gunner: ['Gunner'], marine: ['Marine'] };
export function crewChar(cs, duty, charId) {
  if (charId) return store.get('chars', charId) || null;
  const b = body(cs); if (!cs.shipId || !b) return null;
  for (const role of ROLE[duty] || []) { const x = (b.crew || []).find(c => c.role === role && c.charId); if (x) return store.get('chars', x.charId) || null; }
  return null;
}
const cur = (ch, k) => (ch ? Math.max(0, (+ch.chars?.[k] || 0) - (+ch.dmg?.[k] || 0)) : 7);
export function crewDM(cs, duty, skill, spec, charKey, charId = null) {
  if (!cs.shipId) { const n = +cs.npcSkill || 0; return { dm: n, parts: [[`Crew ${skill} ${n} (NPC crew)`, n]], name: 'NPC crew', ch: null }; }
  const ch = crewChar(cs, duty, charId);
  const sl = skillLevel(ch, skill, spec); const cdm = charKey ? charDM(cur(ch, charKey)) : 0;
  const parts = [[`${skill}${spec ? ' (' + spec + ')' : ''} ${sl.level}${ch ? '' : ' (nobody assigned: unskilled average, R-4)'}`, sl.level]];
  if (charKey) parts.push([`${charKey} ${cur(ch, charKey)}`, cdm]);
  return { dm: sl.level + cdm, parts, name: ch?.name || 'nobody', ch };
}
export const skillOnly = (cs, duty, skill, spec) => (cs.shipId ? skillLevel(crewChar(cs, duty), skill, spec).level : +cs.npcSkill || 0);
export const total = parts => parts.reduce((t, [, v]) => t + (+v || 0), 0);
// Task chain DM from the previous check's Effect (Core p.64)
export const chainDM = e => (e <= -6 ? -3 : e <= -2 ? -2 : e === -1 ? -1 : e === 0 ? 1 : e <= 5 ? 2 : 3);

// ---------- detection (HG p.76-77) ----------
export function detectDMs(c, det, tgt, { activeSensors = true, thrustUsed = null, extended = false } = {}) {
  const bd = body(det), bt = body(tgt); const out = [];
  if (+bd?.sensors?.dm) out.push([`${bd.sensors.type || 'Sensors'} suite`, +bd.sensors.dm]);
  const se = D.effects(bd).sensorsDM; if (se) out.push(['Sensors critical hit', se]);
  const tlD = (+bd?.tl || 0) - (+bt?.tl || 0); if (tlD > 0) out.push([`Detector TL ${tlD} higher`, tlD]);
  if (activeSensors) out.push(['Target on active sensors', 2]);
  const th = thrustUsed ?? thrustNow(tgt); if (th > 0) out.push([`Target using Thrust ${th}`, th]);
  out.push(['Target power plant running', 1]);
  // saved ships broadcast unless their transponder is set to another mode (Companion p.158); NPC ships only if ticked
  if (tgt.shipId ? (bt?.transponder?.mode ?? 'active') === 'active' : bt?.transponderOn) out.push(['Target transponder on', 6]);
  if (extended) out.push(['Extended array deployed', 2]);
  const st = +bt?.stealth || 0; if (st) { out.push(['Target stealth', st]); if (tlD < 0) out.push([`Target TL ${-tlD} higher than the sensors`, tlD]); }
  return out;
}
export const canSee = (a, b) => !!a.detected?.[b.id];

// ---------- initiative (Core p.165) ----------
export function initDMs(cs) {
  const p = crewDM(cs, 'pilot', 'Pilot', 'Spacecraft', null);
  const out = [...p.parts, [`Thrust ${thrustNow(cs)}`, thrustNow(cs)]];
  if (+cs.tactics) out.push(['Captain\'s Tactics (naval) Effect', +cs.tactics]);
  const bs = software(body(cs), 'Battle System'); if (bs && +cs.tactics) out.push([`Battle System/${bs}`, bs]);
  if (+cs.initBonus) out.push(['Leadership last round', +cs.initBonus]);
  return out;
}
export function rollInit(cs) { const n = D.roll('2D'); cs.init = n + total(initDMs(cs)); cs.initTie = Math.random(); return { nat: n, total: cs.init }; }
// Ties: higher Thrust, then a reroll (interpretation SC1)
export const order = c => active(c).sort((a, b) => (+b.init || 0) - (+a.init || 0) || thrustNow(b) - thrustNow(a) || (b.initTie || 0) - (a.initTie || 0));

// ---------- movement (Core p.166) ----------
// net > 0 closes, < 0 opens. Progress carries over between rounds; a band changes each time it reaches the cost.
export function moveBand(r, net) {
  const log = []; r.progress = (+r.progress || 0) + (+net || 0);
  for (let g = 0; g < 20; g++) {
    if (r.band >= 7) { r.progress = 0; break; }
    const cost = SHIP_MOVEMENT[r.band];
    if (r.progress > 0) { if (r.band === 0) { r.progress = 0; break; } if (r.progress >= cost) { r.progress -= cost; r.band--; log.push(`closed to ${BANDS[r.band]}`); continue; } }
    if (r.progress < 0 && -r.progress >= cost) { r.progress += cost; r.band++; log.push(r.band >= 7 ? 'opened beyond Distant' : `opened to ${BANDS[r.band]}`); continue; }
    break;
  }
  return log;
}
export function resolveMovement(c) {
  const log = []; const list = active(c);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.side === b.side) continue;
    const net = (+a.alloc.moves[b.id] || 0) + (+b.alloc.moves[a.id] || 0);
    const r = range(c, a.id, b.id); const before = r.band;
    if (!net) continue;
    const ch = moveBand(r, net);
    log.push(`${nameOf(a)} and ${nameOf(b)}: net ${net > 0 ? 'closing' : 'opening'} ${Math.abs(net)}${ch.length ? ', ' + ch.join(', ') : ''} (now ${BANDS[r.band]}${r.band < 7 && r.progress ? `, ${Math.abs(r.progress)} of ${SHIP_MOVEMENT[r.band]} towards the next band` : ''})`);
    // fleeing a salvo: each band opened adds the difference in flight time (interpretation SC5)
    if (r.band > before) for (const s of c.salvoes.filter(s => s.roundsLeft > 0 && ((s.from === a.id && s.to === b.id) || (s.from === b.id && s.to === a.id)))) {
      const def = salvoDef(s); const add = flightRounds(Math.min(6, r.band), def.thrust) - flightRounds(Math.min(6, before), def.thrust);
      if (add > 0) { s.roundsLeft += add; log.push(`${def.name} salvo at ${nameOf(shipById(c, s.to))}: ${add} more round${add > 1 ? 's' : ''} of flight (interpretation SC5)`); }
    }
  }
  return log;
}
export const dogfightOffer = c => { const out = []; const l = active(c); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].side !== l[j].side && range(c, l[i].id, l[j].id).band <= 1) out.push([l[i], l[j]]); return out; };

// ---------- dogfights (Core p.174; HG p.103-104) ----------
export function dogfightDMs(c, cs, foe, { committed = 0 } = {}) {
  const b = body(cs); const t = +b?.tons || 0; const out = [...crewDM(cs, 'pilot', 'Pilot', t < 100 ? 'Small Craft' : 'Spacecraft', 'DEX').parts];
  const size = t >= 100 ? -2 - Math.floor((t - 100) / 100) : t >= 50 ? -1 : 0; if (size) out.push([`${t} tons`, size]);
  const extra = enemies(c, cs).filter(x => x.id !== foe.id && range(c, cs.id, x.id).band <= 1).length; if (extra) out.push([`${extra} more enemies in the fight`, -extra]);
  if (+committed) out.push([`Thrust committed ${committed}`, +committed]);
  const df = c.dogfights[pairKey(cs.id, foe.id)]; if (df?.winner === cs.id && df.margin) out.push(['Won the last round', +df.margin]);
  return out;
}
export function dogfightAttackDM(c, att, tgt) {
  const df = c.dogfights[pairKey(att.id, tgt.id)];
  if (df && df.round === c.round && range(c, att.id, tgt.id).band <= 1) { if (df.winner === att.id) return [['Dogfight won', 2]]; if (df.winner === tgt.id) return [['Dogfight lost', -2]]; if (df.winner === 'draw') return [['Dogfight drawn: no fixed-mount fire', 0]]; }
  // firing into a dogfight from outside (HG p.104)
  const inFight = Object.entries(c.dogfights).some(([k, v]) => v.round === c.round && k.split('|').includes(tgt.id) && !k.split('|').includes(att.id));
  return inFight ? [['Firing into a dogfight (HG p.104)', -4]] : [];
}

// ---------- attacks (Core p.166-168; HG) ----------
export function weaponProblem(c, att, wi, tgt) {
  const b = body(att); const w = b?.weapons?.[wi]; if (!w) return 'No such weapon';
  const st = D.weaponState(b, wi); if (st === 'disabled' || st === 'destroyed') return `This weapon is ${st} (critical hit)`;
  if (att.surprised && c.round === 1) return 'Surprised: no actions in round 1 (Core p.165)';
  if (att.fired.includes(wi)) return 'Already fired or used for point defence this round';
  if (att.reloading.includes(wi)) return 'Reloading this round';
  const i = weaponInfo(w);
  if (i.kind === 'sand') return 'Sandcasters are used as a reaction (Disperse Sand)';
  if (i.ammoMax && (+w.ammo || 0) <= 0) return 'Out of ammunition: reload in the actions step';
  if (!tgt) return '';
  if (!canSee(att, tgt)) return `${nameOf(tgt)} is not detected`;
  const band = range(c, att.id, tgt.id).band; const e = D.effects(b);
  if (e.sensorsOff) return 'Sensors disabled: no targeting (critical hit)';
  if (e.sensorsMax && band > BAND[e.sensorsMax]) return `Sensors out beyond ${e.sensorsMax} (critical hit)`;
  if (band >= 7) return 'Out of range';
  if (i.kind !== 'missile' && i.kind !== 'torpedo' && band > BAND[i.range]) return `Out of range: ${w.name} reaches ${i.range}`;
  return '';
}
export function attackDMs(c, att, wi, tgt, { pilotFires = false } = {}) {
  const b = body(att), bt = body(tgt); const w = b.weapons[wi]; const i = weaponInfo(w);
  const band = range(c, att.id, tgt.id).band; const out = [];
  if (RANGE_DM[band]) out.push([`${BANDS[band]} range`, RANGE_DM[band]]);
  if (i.dm) out.push([w.name, i.dm]);
  const size = Math.min(6, Math.floor((+bt?.tons || 0) / 1000)); if (size) out.push([`Target ${(+bt.tons).toLocaleString()} tons`, size]);
  const fc = fireControl(b); if (fc) out.push([`Fire Control/${fc}`, fc]);
  if (att.locks.includes(tgt.id)) out.push(['Sensor lock', 2]);
  if (att.aidDM != null) out.push(['Pilot aiding the gunners (task chain)', att.aidDM]);
  out.push(...dogfightAttackDM(c, att, tgt));
  if (D.weaponState(b, wi) === 'dm') out.push(['Weapon critical hit', -1]);
  if (pilotFires) out.push(['The pilot fires', -2]);
  return out;
}
export const gunnerFor = (att, wi, charId = undefined) => { const w = body(att)?.weapons?.[wi]; return crewDM(att, 'gunner', 'Gunner', weaponInfo(w).spec, 'DEX', charId === undefined ? w?.gunner || null : charId); };
export const evadeDM = tgt => -Math.max(0, skillOnly(tgt, 'pilot', 'Pilot', 'Spacecraft'));
// Damage: dice + Effect + linked weapons − armour (− Reflec, − sand), × the damage multiple (Core p.168; HG p.29)
export function damageFor({ roll = 0, effect = 0, dice = 0, count = 1, armour = 0, reflec = false, sand = 0, ap = 0, multiple = 1, laser = false }) {
  const prot = Math.max(0, (+armour || 0) + (reflec && laser ? 3 : 0) + (+sand || 0) - (+ap || 0));
  const raw = (+roll || 0) + (+effect || 0) + Math.max(0, (+count || 1) - 1) * (+dice || 0);
  return { raw, prot, damage: Math.max(0, raw - prot) * (+multiple || 1) };
}
export const diceCount = expr => { const m = /^(\d*)D/i.exec(String(expr || '')); return m ? +(m[1] || 1) * (/DD/i.test(expr) ? 10 : 1) : 0; };
// Apply damage to a ship in the combat: the same rules as the Damage dialog (critical hits, HG immunity, sustained)
export function applyHit(c, cs, opts) {
  const b = body(cs); const log = D.applyDamage(b, opts);
  for (const l of log) {
    const m = /Life support fails in (\d+) (rounds|hours)/.exec(l);
    if (m) c.timers.push({ id: uid(), label: `${b.name}: life support fails`, ship: cs.id, at: c.round + (+m[1]) * (m[2] === 'hours' ? 10 : 1) });
  }
  return log;
}
// Ion (HG p.30): Power instead of Hull, until the target next acts (end of the next actions step), D3 rounds on Effect 6+
export function applyIon(c, cs, amount, effect) { const rounds = effect >= 6 ? D.roll('D3') : 0; cs.ion.push({ amount: Math.round(amount), until: c.round + rounds }); return rounds; }

// ---------- missile salvoes (Core p.172-173; HG p.36-40) ----------
export function launch(c, from, to, { kind = 'missile', type = 'standard', count = 1, wi = null } = {}) {
  const band = range(c, from.id, to.id).band; const def = (kind === 'torpedo' ? TORPEDOES : MISSILES)[type];
  const s = { id: uid(), from: from.id, to: to.id, kind, type, count: +count || 1, launched: +count || 1, thrust: def.thrust, smart: band > 1, tl: Math.max(def.tl, +body(from)?.tl || 0),
    launchedRound: c.round, launchBand: band, roundsLeft: flightRounds(band, def.thrust), flown: 0, detected: { [from.id]: true }, ew: {}, pdDone: [], done: false };
  c.salvoes.push(s);
  const b = body(from); if (wi != null && b.weapons[wi]) { const w = b.weapons[wi]; if (w.ammo != null) w.ammo = Math.max(0, (+w.ammo || 0) - s.count); from.fired.push(wi); }
  const sp = (c.spent[from.id] = c.spent[from.id] || {}); sp[`${kind}:${type}`] = (sp[`${kind}:${type}`] || 0) + s.count;
  return s;
}
export const arriving = c => c.salvoes.filter(s => !s.done && s.roundsLeft <= 0);
export const inFlight = c => c.salvoes.filter(s => !s.done && s.roundsLeft > 0);
// End of a round in flight: count down, halve every full 5 rounds except torpedoes and long-range missiles
export function flySalvo(s) {
  if (s.done || s.roundsLeft <= 0) return '';
  s.roundsLeft--; s.flown++;
  if (s.kind !== 'torpedo' && !salvoDef(s).noHalve && s.flown % 5 === 0 && s.count > 0) { const b = s.count; s.count = Math.floor(s.count / 2); return `halved after ${s.flown} rounds: ${b} → ${s.count}`; }
  return '';
}
// Detecting a launch: Routine (6+), Average (8+) if the launcher is undetected; DM+1 per full 10 missiles (max +6)
export const launchDetect = (c, det, s) => ({ target: canSee(det, shipById(c, s.from)) ? 6 : 8, dms: Math.min(6, Math.floor(s.count / 10)) ? [[`${s.count} missiles`, Math.min(6, Math.floor(s.count / 10))]] : [] });
// Point defence: a laser turret's Gunner check removes Effect missiles (torpedoes: half, rounded down)
export function pdDMs(s, turretCount = 1) { const out = []; if (turretCount === 2) out.push(['Double turret', 1]); if (turretCount >= 3) out.push(['Triple turret', 2]); const d = salvoDef(s); if (d.pdDM) out.push([d.name, d.pdDM]); return out; }
export function pointDefence(s, effect) { if (effect < 0) return 0; const n = s.kind === 'torpedo' ? Math.floor(effect / 2) : effect; const k = Math.min(s.count, n); s.count -= k; return k; }
export function intercept(s, n) { const k = Math.min(s.count, Math.max(0, +n || 0)); s.count -= k; return k; }
export function ewSalvo(s, effect) { if (effect < 0) return 0; const k = Math.min(s.count, effect); s.count -= k; return k; }
// The salvo's attack: 2D + 1 per missile (× 3 for multi-warheads) + Smart + Launch Solution − evasion; DM−2 if launched at Distant
export function salvoDMs(c, s) {
  const def = salvoDef(s); const from = shipById(c, s.from), tgt = shipById(c, s.to); const bt = body(tgt); const out = [];
  const n = def.triple ? s.count * 3 : s.count; out.push([`${n} ${s.kind === 'torpedo' ? 'torpedo' : 'missile'}${n === 1 ? '' : 'es'.slice(s.kind === 'torpedo' ? 0 : 1)}${def.triple ? ' (multi-warhead × 3)' : ''}`, n]);
  if (s.smart) out.push(['Smart', Math.max(1, Math.min(6, (+s.tl || 0) - (+bt?.tl || 0)))]);
  const ls = from ? software(body(from), 'Launch Solution') : 0; if (ls) out.push([`Launch Solution/${ls}`, ls]);
  if (s.launchBand === 6) out.push(['Launched at Distant', -2]);
  if (s.kind === 'torpedo' && (+bt?.tons || 0) < 2000) out.push(['Torpedo against a ship under 2,000 tons', -2]);
  return out;
}
// Damage: one missile's damage − armour, × Effect (capped at the missiles left)
export function salvoDamage(s, { roll = 0, effect = 0, armour = 0 }) {
  if (effect < 0) return { damage: 0, times: 0 };
  const def = salvoDef(s); const n = def.triple ? s.count * 3 : s.count; const times = Math.min(effect, n);
  const prot = Math.max(0, (+armour || 0) - (+def.ap || 0));
  return { damage: Math.max(0, (+roll || 0) - prot) * times, times, prot };
}

// ---------- the actions step (Core p.171-172) ----------
export const ACTIONS = {
  captain: [['lead', 'Improve Initiative (Leadership)']],
  engineer: [['repair', 'Repair System (jury-rig)'], ['overDrive', 'Overload Drive'], ['overPlant', 'Overload Plant'], ['offline', 'Offline System'], ['jump', 'Jump']],
  gunner: [['reload', 'Reload Turret']],
  sensop: [['lock', 'Sensor Lock'], ['breakLock', 'Electronic Warfare: break a lock'], ['jam', 'Electronic Warfare: jam comms'], ['ewSalvo', 'Electronic Warfare against a salvo'], ['detect', 'Detect or reacquire a ship'], ['detectSalvo', 'Detect a salvo']],
  marine: [['board', 'Boarding Action']],
  any: [['reassign', 'Reassignment']],
};
export const DUTIES = { captain: 'Captain', pilot: 'Pilot', engineer: 'Engineer', gunner: 'Gunner', sensop: 'Sensor operator', marine: 'Marines' };
// Overload: Difficult (10+) Engineer, INT, cumulative DM−2 for each earlier attempt this battle
export function overloadDMs(cs, kind) { const n = +cs.overload?.[kind] || 0; return n ? [[`${n} earlier overload attempt${n > 1 ? 's' : ''} (cumulative)`, -2 * n]] : []; }
export function overloadResult(cs, kind, r, log = []) {
  cs.overload[kind] = (+cs.overload[kind] || 0) + 1;
  const b = body(cs);
  if (r.success) { if (kind === 'drive') cs.next.thrust = 1; else cs.next.power = 10; log.push(`${b.name}: ${kind === 'drive' ? 'Overload Drive: +1 Thrust' : 'Overload Plant: +10% Power'} next round`); }
  else log.push(`${b.name}: overload failed`);
  if (r.effect <= -6) D.hitLocation(b, kind === 'drive' ? 'M-Drive' : 'Power Plant', 1, 'combat', log);
  return log;
}

// ---------- boarding (Core p.175) ----------
export const BOARDING_DMS = [['armour', 'Superior armour', 1], ['weapons', 'Superior weaponry', 1], ['skills', 'Superior skills and tactics', 2], ['numbers', 'Superior numbers', 1], ['vast', 'Vastly superior numbers', 3], ['nomarines', 'No marines on duty (defender only)', -2], ['ahead', 'Ahead in the fighting', 2], ['counter', 'Counter-boarding after a sound defeat', 4]];
export function boardingResult(diff) {
  if (diff <= -7) return { key: 'routed', text: 'Attackers soundly defeated: the defenders may counter-board at DM+4' };
  if (diff <= -4) return { key: 'defeated', text: 'Attackers defeated' };
  if (diff <= -1) return { key: 'continues', ahead: 'defender', hull: true, text: 'Fighting continues for 1D rounds; defenders ahead (DM+2 next roll); the boarded ship takes 2D Hull damage' };
  if (diff === 0) return { key: 'continues', ahead: null, text: 'Fighting continues for 1D rounds' };
  if (diff <= 3) return { key: 'continues', ahead: 'attacker', hull: true, text: 'Fighting continues for 1D rounds; attackers ahead (DM+2 next roll); the boarded ship takes 2D Hull damage' };
  if (diff <= 6) return { key: 'success', text: 'Boarding succeeds: 1D damage ignoring armour; the attackers control the ship after 2D rounds' };
  return { key: 'control', text: 'The attackers take control at once' };
}

// ---------- end of round ----------
export function endRound(c) {
  const log = [`End of round ${c.round}`];
  for (const s of c.salvoes) { const h = flySalvo(s); if (h) log.push(`${salvoDef(s).name} salvo at ${nameOf(shipById(c, s.to))}: ${h}`); if (!s.done && s.count <= 0) { s.done = true; log.push('A salvo has no missiles left'); } }
  for (const cs of c.ships) {
    const b = body(cs); if (!b) continue;
    // fuel leak Severity 2: 1D tons a round
    const f = D.hitAt(b, 'Fuel'); if (cs.status === 'active' && D.active(f) && f.sev === 2 && b.fuel) { const n = D.roll('1D'); b.fuel.cur = Math.max(0, (+b.fuel.cur || 0) - n); log.push(`${b.name}: fuel leak, ${n} tons lost (Fuel ${b.fuel.cur})`); }
    cs.ion = (cs.ion || []).filter(x => x.until > c.round);
    cs.bonus = { ...cs.next }; cs.next = { thrust: 0, power: 0 };
    cs.initBonus = +cs.initBonusNext || 0; cs.initBonusNext = 0;
    cs.alloc = { moves: {}, aid: false, dock: false }; cs.evasionUsed = 0; cs.aidDM = null; cs.fired = []; cs.reloading = []; cs.acted = {}; cs.sandUsed = false; cs.pilotFired = false;
  }
  for (const t of c.timers.filter(t => !t.done && t.at <= c.round + 1)) { t.done = true; log.push(`Timer: ${t.label}`); }
  // ships that are beyond Distant of every enemy have fled
  for (const cs of active(c)) { const en = enemies(c, cs); if (en.length && en.every(x => range(c, cs.id, x.id).band >= 7)) { cs.status = 'fled'; log.push(`${nameOf(cs)} has fled beyond Distant range`); } }
  const before = Math.floor(c.minutes / 60); c.minutes += 6; const hours = Math.floor(c.minutes / 60) - before;
  c.round++; c.step = 'manoeuvre';
  return { log, hours };
}
export const elapsed = c => `${Math.floor(c.minutes / 60)}:${String(c.minutes % 60).padStart(2, '0')}`;
export function addLog(c, lines) { for (const l of [].concat(lines)) c.log.push({ r: c.round, s: c.step, t: l }); if (c.log.length > 800) c.log = c.log.slice(-800); }
// Ammunition spent, priced for the ledger (end of combat)
export function spentCost(c, cs) {
  const sp = c.spent[cs.id] || {}; const out = [];
  for (const [k, n] of Object.entries(sp)) { if (k === 'sand') { out.push({ desc: `${n} sand canister${n > 1 ? 's' : ''}`, cr: n * SAND_COST }); continue; } const [kind, type] = k.split(':'); const d = (kind === 'torpedo' ? TORPEDOES : MISSILES)[type]; if (d) out.push({ desc: `${n} ${d.name.toLowerCase()} ${kind === 'torpedo' ? 'torpedo' : 'missile'}${n > 1 ? (kind === 'torpedo' ? 'es' : 's') : ''}`, cr: n * d.cost }); }
  return out;
}
