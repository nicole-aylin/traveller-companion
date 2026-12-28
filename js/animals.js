// Animals and encounters (Companion p.87-103; Core p.83-90): tables, damage rules, habitats and the bestiary.
// Stat lines are typed from the books' stat blocks; descriptions are one line written fresh.

export const ANIMAL_SIZE = [ // Core p.89
  { lo: 1, hi: 2, trait: ['Small', -4], dmg: '1', like: 'mouse' }, { lo: 3, hi: 5, trait: ['Small', -3], dmg: 'D3', like: 'cat' },
  { lo: 6, hi: 7, trait: ['Small', -2], dmg: 'D3', like: 'dog' }, { lo: 8, hi: 13, trait: ['Small', -1], dmg: '1D', like: 'goat' },
  { lo: 14, hi: 28, trait: null, dmg: '1D', like: 'human' }, { lo: 29, hi: 35, trait: ['Large', 1], dmg: '2D', like: 'horse' },
  { lo: 36, hi: 49, trait: ['Large', 2], dmg: '3D', like: 'shark' }, { lo: 50, hi: 70, trait: ['Large', 3], dmg: '4D', like: 'rhino' },
  { lo: 71, hi: 90, trait: ['Large', 4], dmg: '5D', like: 'elephant' }, { lo: 91, hi: 125, trait: ['Large', 5], dmg: '6D', like: 'carnosaur' },
  { lo: 126, hi: Infinity, trait: ['Large', 6], dmg: '7D', like: 'whale' },
];
export const sizeRow = hits => ANIMAL_SIZE.find(r => hits >= r.lo && hits <= r.hi) || ANIMAL_SIZE[4];
export const ANIMAL_BEHAVIOURS = {
  herbivore: { filter: [], intermittent: [], grazer: [] },
  omnivore: { gatherer: ['Stealth'], hunter: ['Survival'], eater: [] },
  carnivore: { pouncer: ['Stealth', 'Recon', 'Athletics'], chaser: ['Athletics'], trapper: [], siren: ['Deception'], killer: ['Melee'] },
  scavenger: { hijacker: [], intimidator: ['Persuade'], 'carrion-eater': ['Recon'], reducer: [] },
};
export const ALL_BEHAVIOURS = Object.values(ANIMAL_BEHAVIOURS).flatMap(o => Object.keys(o));
// Core p.90 Fight or Flight: flee on ≤ flee, attack on ≥ attack; cond = the question to ask
export const FIGHT_OR_FLIGHT = {
  filter: { flee: 5, attack: 10, note: 'attacks only if it can' }, intermittent: { flee: 4, attack: 10 }, grazer: { flee: 6, attack: 8 },
  gatherer: { flee: 7, attack: 9 }, hunter: { flee: 5, attack: 6, cond: 'larger', alt: 10 }, eater: { flee: 4, attack: 5 },
  pouncer: { cond: 'surprise', special: 'pouncer' }, chaser: { flee: 5, cond: 'outnumber' }, trapper: { flee: 5, cond: 'surprise' },
  siren: { flee: 4, cond: 'surprise' }, killer: { flee: 3, attack: 6 }, hijacker: { flee: 6, attack: 7 }, intimidator: { flee: 7, attack: 8 },
  'carrion-eater': { flee: 7, attack: 11 }, reducer: { flee: 7, attack: 10 },
};
export const COND_Q = { larger: 'Is it larger than its target?', surprise: 'Does it have surprise?', outnumber: 'Do the animals outnumber their prey?' };
// Reaction to a 2D roll. ans = answer to the conditional question (true/false)
export function reaction(behaviour, roll, { ans = false, ornery = false, outnumbered = false } = {}) {
  const f = FIGHT_OR_FLIGHT[behaviour]; if (!f) return { act: 'none', text: 'No reaction roll (behaviour inexplicable)' };
  if (ornery) { const t = outnumbered ? 10 : 8; if (roll >= t) return { act: 'attack', text: `Ornery: attacks on ${t}+` }; }
  if (f.special === 'pouncer') return ans ? { act: 'attack', text: 'Attacks: it has surprise' } : { act: 'flee', text: 'Flees: it was surprised' };
  if (f.flee != null && roll <= f.flee) return { act: 'flee', text: `Flees (${f.flee}−)` };
  if (f.cond && f.attack == null) return ans ? { act: 'attack', text: `Attacks (${COND_Q[f.cond]} yes)` } : { act: 'carry', text: 'Carries on as before until provoked again' };
  const atk = f.cond === 'larger' && !ans ? f.alt : f.attack;
  if (!ornery && roll >= atk) return { act: 'attack', text: `Attacks (${atk}+)${f.note ? ', ' + f.note : ''}` };
  return { act: 'carry', text: 'Carries on as before until provoked again' };
}
export const ANIMAL_TRAITS = {
  Alarm: 'Under threat it screeches or signals: the others flee, or 2D more arrive', Amphibious: 'At home on land or in water',
  Armour: 'Protection against every hit', Bioelectricity: 'Each successful attack adds this damage, with the Stun trait',
  Camouflaged: 'Stealth DM+2', Diseased: 'Contact can pass on a disease', Echolocation: 'Senses its surroundings by sound', 'IR/UV Vision': 'Sees infrared or ultraviolet',
  'Fast Metabolism': 'Initiative DM+', Flyer: 'Can fly', 'Heightened Senses': 'Recon and Survival DM+1', Large: 'Ranged attacks against it DM+',
  Poison: 'A hit can poison', Psionic: 'Has psionic strength', 'Slow Metabolism': 'Initiative DM−', Small: 'Ranged attacks against it DM−',
  Clever: 'Learns simple controls by watching: 2D ≥ 10 each time', Composite: 'Main parts and detachable parts; parts have a quarter of the Hits each',
  Dispersed: 'Reduced Damage, except blades and fire', Energy: 'Conventional weapons do nothing', Explosive: 'Explodes on exposure to air',
  Floater: 'Drifts at about 1 m a round', Gigantic: 'Spacecraft scale for damage dealt and taken (Core p.157)', Gossamer: 'Minimum Damage from most weapons',
  Ornery: 'Attacks on 8+ (10+ if heavily outnumbered)', Particulate: 'Fire does full damage; everything else Minimum Damage',
  Strange: 'Everyone who meets it: END check 10+ or roll on the Strange Animal table', Tough: 'Reduced Damage; may rally after going down',
  Toxic: 'Harms anyone within range', Vacuum: 'Can live in vacuum',
};
export const STRANGE_ANIMAL = [
  { max: 0, text: 'Panics or faints: out of action for 3D rounds', rounds: '3D' }, { max: 3, text: 'Recoils and flees for 1D rounds', rounds: '1D' },
  { max: 6, text: 'Freezes: can\'t act for 1D rounds', rounds: '1D' }, { max: 9, text: 'Stunned: can\'t act for 1 round', rounds: '1' },
  { max: Infinity, text: 'Startled: DM−4 on Initiative', rounds: '0' },
];
export const strangeRow = t => STRANGE_ANIMAL.find(r => t <= r.max);
export const ENCOUNTER_DISTANCE = [ // Core p.83-84
  { max: 2, name: 'Close', m: 'to 5 m' }, { max: 3, name: 'Short', m: '5-10 m' }, { max: 5, name: 'Medium', m: '11-50 m' },
  { max: 9, name: 'Long', m: '51-250 m' }, { max: 11, name: 'Very Long', m: '251-500 m' }, { max: Infinity, name: 'Distant', m: '501-5,000 m' },
];
export const distanceRow = t => ENCOUNTER_DISTANCE.find(r => t <= r.max);
export const WEAPON_KINDS = { blade: 'Blade', blunt: 'Blunt', stab: 'Stab or impale', projectile: 'Projectile', laser: 'Laser or energy', fire: 'Fire', explosive: 'Explosive' };
const has = (cr, k) => (cr.traits || []).some(t => t.key === k);
export const traitVal = (cr, k) => { const t = (cr.traits || []).find(x => x.key === k); return t ? t.value : null; };
// Which damage rule applies to an attack of this kind on this creature (interpretation 24)
export function damageRule(cr, kind) {
  if (has(cr, 'Energy') && kind !== 'laser') return { rule: 'none', why: 'Energy: conventional weapons do nothing' };
  if (has(cr, 'Particulate')) return kind === 'fire' ? { rule: 'full', why: 'Particulate: fire does full damage' } : { rule: 'min', why: 'Particulate: Minimum Damage' };
  if (has(cr, 'Gossamer') && !['fire', 'explosive'].includes(kind)) return { rule: 'min', why: 'Gossamer: Minimum Damage (all but fire and explosives)' };
  if (has(cr, 'Dispersed')) return ['blade', 'fire'].includes(kind) ? { rule: 'full', why: 'Dispersed: full damage from blades and fire' } : { rule: 'reduced', why: 'Dispersed: Reduced Damage' };
  if (has(cr, 'Tough')) return { rule: 'reduced', why: 'Tough: Reduced Damage' };
  return { rule: 'full', why: '' };
}
// Apply a damage rule to a dice expression: Reduced turns each D into a D3 (modifiers kept); Minimum is 1 a die, no modifiers
export function applyRule(expr, rule) {
  const m = String(expr).replace(/\s/g, '').toUpperCase().match(/^(\d*)D(3)?([+-]\d+)?$/);
  if (!m) return { expr, fixed: null };
  const n = +(m[1] || 1);
  if (rule === 'none') return { expr: '0', fixed: 0 };
  if (rule === 'min') return { expr: `${n}`, fixed: n };
  if (rule === 'reduced') return { expr: `${n}D3${m[3] || ''}`, fixed: null };
  return { expr, fixed: null };
}
// Status from Hits (Core p.85)
export function hitsStatus(cur, max) {
  if (max == null) return '';
  if (cur <= -max) return 'destroyed: little to harvest';
  if (cur <= 0) return 'dead';
  if (cur <= max / 10) return 'unconscious';
  if (cur <= max / 2) return 'may be driven off';
  return '';
}

// ---------- habitats ----------
export const HABITATS = {
  land: ['open', 'shrub', 'forest', 'wetland', 'mountain', 'desert', 'arctic', 'caves', 'anyLand'],
  water: ['freshwater', 'shallowSea', 'deepSea', 'vents'],
  exotic: ['thinAtm', 'vacuum', 'exoticAtm', 'gasGiant'],
};
export const HABITAT_NAMES = { open: 'Open ground', shrub: 'Shrubland', forest: 'Forest', wetland: 'Wetland', mountain: 'Mountains', desert: 'Desert', arctic: 'Arctic', caves: 'Caves', anyLand: 'Any land', freshwater: 'Rivers and lakes', shallowSea: 'Shallow sea', deepSea: 'Deep sea', vents: 'Deep-sea vents', thinAtm: 'Thin air (Atm 1-3)', vacuum: 'Vacuum', exoticAtm: 'Exotic air (Atm A-C, F)', gasGiant: 'Gas giant' };
export const BIOME_HABITAT = { // interpretation 26; keys are worldmap.js biomes
  grass: ['open', 'shrub'], savanna: ['open', 'shrub'], steppe: ['open', 'shrub'], forest: ['forest'], taiga: ['forest'], jungle: ['forest'],
  tundra: ['arctic'], colddesert: ['arctic'], ice: ['arctic'], seaice: ['arctic'], desert: ['desert', 'caves'], mountain: ['mountain', 'caves'], peak: ['mountain', 'caves'],
  sea: ['shallowSea'], deep: ['deepSea', 'vents'], wetland: ['wetland', 'freshwater'],
};
const groupOf = h => (HABITATS.land.includes(h) ? 'land' : HABITATS.water.includes(h) ? 'water' : 'exotic');
// Can this creature be met on this body? body: { hex, atm, hyd, gg, biomass (null = unknown), biomes: Set|null }
export function fits(cr, body) {
  if (cr.homeworlds?.length && !cr.homeworlds.includes(body.hex)) return { ok: false };
  const hab = cr.habitat?.length ? cr.habitat : ['anyLand'];
  const amph = has(cr, 'Amphibious');
  const life = body.gg ? false : body.biomass == null ? body.atm >= 2 && body.atm <= 9 && body.hyd >= 1 : body.biomass >= 1;
  for (const h of hab) {
    const g = groupOf(h);
    if (g === 'exotic') {
      const ok = h === 'gasGiant' ? !!body.gg : h === 'vacuum' ? body.atm === 0 : h === 'thinAtm' ? body.atm >= 1 && body.atm <= 3 : [10, 11, 12, 15].includes(body.atm);
      if (ok) return { ok: true, rare: !life, why: HABITAT_NAMES[h] }; // interpretation 25
      continue;
    }
    if (!life || body.gg) continue;
    if (body.biomes) {
      const offered = new Set([...body.biomes].flatMap(b => BIOME_HABITAT[b] || []));
      if (h === 'anyLand' ? [...offered].some(x => HABITATS.land.includes(x)) : offered.has(h)) return { ok: true, why: HABITAT_NAMES[h] };
      if (amph && g === 'land' && [...offered].some(x => HABITATS.water.includes(x))) return { ok: true, why: 'amphibious' };
    } else {
      if (g === 'water' && body.hyd >= 1) return { ok: true, why: HABITAT_NAMES[h] };
      if (g === 'land' && body.hyd <= 9) return { ok: true, why: HABITAT_NAMES[h] };
    }
  }
  return { ok: false };
}

// ---------- bestiary (BESTIARY) ----------
const T = (s = '') => s.split(/,\s*(?![^()]*\))/).filter(Boolean).map(t => { const m = t.trim().match(/^([^(]+?)\s*(?:\(([^)]*)\))?$/); return { key: m[1].trim(), value: m[2] ?? '' }; });
const S = (s = '') => s.split(/,\s*/).filter(Boolean).map(t => { const m = t.trim().match(/^(.+?)(?:\s*\(([^)]+)\))?\s*\+?(-?\d+)$/); return m ? { name: m[1].trim(), spec: m[2] || '', level: +m[3] } : null; }).filter(Boolean);
const A = (s = '') => (s === 'None' ? [] : s.split(/,\s*(?![^()]*\))/).map(t => { const m = t.trim().match(/^(.+?)\s*\(([^)]+)\)$/); return m ? { name: m[1], damage: m[2] } : { name: t.trim(), damage: '' }; }));
const B = (name, source, page, hits, speed, skills, attacks, traits, diet, behaviour, habitat, desc) => ({ name, source, page, hits, speed, skills: S(skills), attacks: A(attacks), traits: T(traits), diet, behaviour, habitat, notes: desc });
export const BESTIARY = [
  B('Larker', 'core', 'Core p.84', 100, '9 m', 'Athletics (endurance) 2, Athletics (strength) 4, Survival 2', 'Charge (5D)', 'Armour (+12), Large (+4)', 'herbivore', 'grazer', ['open'], 'A huge, gentle insect that grazes the grassy plains.'),
  B('Carthus', 'core', 'Core p.86', 28, '13 m', 'Melee (natural) 3, Recon 2, Stealth 2, Survival 2', 'Bite (4D)', 'Amphibious, Camouflaged, Fast Metabolism (+2), Heightened Senses, Large (+1)', 'carnivore', 'hunter', ['caves', 'desert'], 'An ambush hunter of desert caves.'),
  B('Erakruul', 'core', 'Core p.86', 95, '5 m', 'Athletics (strength) 3, Survival 3', 'Bite (6D)', 'Bioelectricity (+4D), Heightened Senses, Large (+5), Slow Metabolism (-3)', 'scavenger', 'reducer', ['deepSea'], 'A vast glowing sea worm that feeds on what sinks to the deep sea floor.'),
  B('Gazaal', 'core', 'Core p.87', 36, '6 m', 'Athletics (endurance) 2, Recon 0, Survival 2', 'Horns (2D), Trample (3D)', 'Armour (+2), Heightened Senses, Large (+2)', 'herbivore', 'grazer', ['open'], 'A horned plains grazer that moves in herds.'),
  B('Klian sea sifter', 'core', 'Core p.87', 6, '2 m', 'Recon 1, Stealth 0, Survival 1', 'Claws (D3)', 'Amphibious, Armour (+4), Camouflaged, Small (-2)', 'carnivore', 'grazer', ['shallowSea'], 'A small plated sea mammal that sifts the shallows for tiny prey.'),
  B('Nibbon', 'core', 'Core p.88', 3, '10 m', 'Athletics (dexterity) 3, Recon 3, Stealth 2, Survival 2', 'Claws (D3)', 'Heightened Senses, Poison (Difficult/2D/1D hours), Flyer (slow)', 'omnivore', 'hunter', ['forest'], 'A small poisonous gliding forest hunter.'),
  B('Ruuta', 'core', 'Core p.88', 1, '0 m', 'Athletics (dexterity) 2, Recon 3, Survival 0', 'None', 'Fast Metabolism (+3), Flyer (slow), Heightened Senses, IR/UV Vision, Small (-4)', 'herbivore', 'filter', ['anyLand'], 'A buzzing downy ball that lives in the high clouds and lands only to lay eggs. The book lists it as Scavenger, Filter.'),
  B("Alversen's nightmare", 'companion', 'p.89', 30, '4 m', 'Melee (natural) 1', 'Bite (2D)', 'Armour (+4), Large (+1), Strange', 'carnivore', 'pouncer', ['anyLand'], 'A slimy, armour-headed burrower that strikes from below.'),
  B('Rajjer', 'companion', 'p.89', 30, '8 m', 'Melee (natural) 1, Recon 0, Survival 0', 'Kick and Gore (2D)', 'Large (+1)', 'herbivore', 'grazer', ['open'], 'A horned, tusked herd grazer in herds of 20-30; the males turn suicidal on the matriarch\'s command.'),
  B('Stingstorm', 'companion', 'p.90', 34, '8 m', 'Persuade 1', 'Many Small Nips (D3)', 'Flyer (very slow), Ornery, Particulate', 'carnivore', 'intimidator', ['anyLand'], 'A drifting swarm of tiny biters that behaves as one creature.'),
  B("Kanderson's greymass", 'companion', 'p.90', 4, 'essentially static', '', 'Acid (1D)', 'Dispersed, Toxic (0m, 1D)', 'omnivore', 'filter', ['forest', 'shrub'], 'A grey acidic mould-mass that traps whatever steps into it.'),
  B('Riverdipper', 'companion', 'p.91', 2, '7 m', 'Survival 1', 'Bite (1)', 'Small (-4)', 'herbivore', 'grazer', ['freshwater'], 'A tiny riverside creature that dips for plants in shallow water.'),
  B('Peak floater', 'companion', 'p.91', 6, '1 m', '', 'Sting (1D)', 'Explosive (1D, 1m), Floater, Gossamer', 'carnivore', 'eater', ['mountain'], 'A gas-filled drifter of high peaks that bursts when punctured.'),
  B('Krvn', 'companion', 'p.92', 16, '8 m', 'Stealth 1', 'Bite (1D)', 'Armour (+2)', 'omnivore', 'gatherer', ['anyLand'], 'A hardy forager found almost anywhere, swamp and snow included.'),
  B('Espaan', 'companion', 'p.92', 4, '2 m', 'Survival 1', 'None', '', 'omnivore', 'gatherer', ['anyLand'], 'A small companion of krvn herds; the book lists it as Gatherer/Eater.'),
  B('Cliffhanger', 'companion', 'p.93', 9, '6 m', 'Athletics (dexterity) 2, Survival 2', 'Claws (1D)', 'Small (-1)', 'herbivore', 'grazer', ['mountain'], 'A nimble climber of cliffs and crags.'),
  B("'Trator", 'companion', 'p.93', 4, '3 m', 'Recon 1', 'Claws or Bite (1D)', 'Armour (+1), Small (-4)', 'omnivore', 'grazer', ['anyLand'], 'A small armoured pest that does great damage to crops and stores.'),
  B("Oieite'aiy", 'companion', 'p.94', 16, '6 m', 'Melee (natural) 2', 'Spring and Bite (2D)', 'Tough', 'carnivore', 'pouncer', ['open'], 'A springing ambush predator of plains and hills.'),
  B('Brown forester', 'companion', 'p.94', 34, '6 m', 'Melee (natural) 1, Stealth 1, Survival 1', 'Claw or Bite (2D)', 'Clever, Large (+1), Tough', 'omnivore', 'gatherer', ['forest'], 'A clever, bear-like forest omnivore that hunts in packs.'),
  B('Skreee!', 'companion', 'p.95', 5, '2 m on the ground', 'Recon 1', 'Peck (1D3)', 'Alarm, Flyer (slow)', 'carnivore', 'pouncer', ['mountain'], 'A screeching mountain flyer whose alarm call sets off everything nearby.'),
  B("Larulli's predator", 'companion', 'p.95', 8, '8 m', 'Athletics (dexterity) 2, Melee (natural) 1', 'Bite (1D)', 'Camouflaged, Small (-2)', 'carnivore', 'pouncer', ['anyLand'], 'A small camouflaged pouncer.'),
  B('Sesquipin', 'companion', 'p.96', 16, '4 m on the ground', 'Melee (natural) 1, Recon 1', 'Claws or Bite (2D)', 'Flyer (slow), Strange, Tough', 'carnivore', 'killer', ['anyLand'], 'An unsettling flying killer.'),
  B('Vent swarmer', 'companion', 'p.97', 1, '2 m', '', 'None', 'Small (-6)', 'omnivore', 'eater', ['vents'], 'A tiny creature that lives in vast swarms around deep-sea vents.'),
  B('Cuttlehorror', 'companion', 'p.97', 60, '8 m', 'Melee (natural) 1, Recon 1', 'Bite or Ram (4D)', 'Large (+3), Ornery', 'carnivore', 'killer', ['shallowSea', 'deepSea'], 'A big, bad-tempered cephalopod that attacks swimmers and small boats.'),
  B('Bootwrap', 'companion', 'p.98', 12, '0', '', 'Slow Digestion (1 per day)', 'Dispersed, Small (-2)', 'carnivore', 'filter', ['shallowSea', 'freshwater'], 'A sticky mat that wraps whatever steps on it and digests it slowly.'),
  B('Pointer fish', 'companion', 'p.98', 4, '8 m', '', 'None', 'Small (-3)', 'herbivore', 'grazer', ['shallowSea', 'deepSea'], 'A cold-water fish whose shoals point the way to food.'),
  B('Lakefang', 'companion', 'p.99', 56, '12 m (2 m on land)', 'Melee (natural) 2', 'Bite (4D)', 'Armour (+4), Large (+3), Ornery', 'carnivore', 'killer', ['freshwater'], 'An armoured lake predator that sometimes rams boats.'),
  B('Swamp queen', 'companion', 'p.99', 30, '0', '', 'Drag and Bite (2D)', 'Composite (1D+3D), Large (+3)', 'carnivore', 'trapper', ['wetland'], 'A many-noded swamp mass whose tentacles drag prey to a mouth. The printed table is shifted one row; its behaviour row reads "Carnivore, Killer". Nodes have 30 Hits, tentacles 7.'),
  B('Hequib ukide', 'companion', 'p.100', 16, '3 m', 'Melee 0, Recon 0, Survival 1', 'Pincers (2D)', 'Armour (+2), Vacuum', 'omnivore', 'filter', ['thinAtm'], 'An armoured, solitary filter-feeder of thin-air worlds.'),
  B('Death-cloud', 'companion', 'p.101', 4, '2 m', '', 'Digestion (1 per hour)', 'Particulate, Vacuum', 'omnivore', 'eater', ['vacuum', 'thinAtm'], 'A drifting cloud of particles that digests what it engulfs.'),
  B('Shade', 'companion', 'p.101', null, '4 m', '', 'Contact (1D per round)', 'Energy, Vacuum', 'other', 'other', ['vacuum'], 'An inexplicable energy being of deep space; Hits unknown.'),
  B('Alga worm', 'companion', 'p.102', 4, '1 m', '', 'None', 'Explosive (1D, 2m)', 'omnivore', 'filter', ['exoticAtm'], 'A worm that explodes when exposed to oxygen.'),
  B('Kasman', 'companion', 'p.102', 45, '6 m', 'Melee (natural) 1, Recon 0, Survival 1', 'Claws (4D)', 'Armour (+3), Large (+1)', 'omnivore', 'hunter', ['exoticAtm'], 'A large armoured hunter of exotic-atmosphere worlds (habitat: interpretation 27).'),
  B('Lobug', 'companion', 'p.103', 10, '4 m', 'Survival 1', 'Claws (1D3)', 'Armour (+2), Small (-2), Vacuum', 'omnivore', 'reducer', ['thinAtm', 'vacuum'], 'A vacuum-tolerant pest spread by ships, infesting starships and ports.'),
  B('Species D-8071 (hull net)', 'companion', 'p.103', 10, 'drifts', '', 'None', 'Gossamer', 'omnivore', 'filter', ['gasGiant'], 'A gossamer net that drifts in gas giant atmospheres and clings to hulls.'),
];
