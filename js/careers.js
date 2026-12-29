// Career data for the character creation wizard (app/docs/21-character-creation.md), Core Rulebook 2022
// p.16-57 (printed pages). Skill tables are lists; events and mishaps are short paraphrases with
// their effects as small objects the wizard turns into buttons (`fx`), not the book's wording.
//
// Effect objects (fx):
//   { skill: 'Carouse 1' }            gain a skill entry (parsed like a table cell: "X", "X 1", "STR +1", "A or B")
//   { one: ['Drive 1', 'Flyer 1'] }   choose one of these
//   { anyInc: true }                  +1 to any skill you already have
//   { anySkill: 1, noJack: true }     any skill of your choice at that level (0 or 1)
//   { conn: 'ally'|'contact'|'rival'|'enemy'|'rivalOrEnemy', n: 1|'D3'|'1D' }
//   { betray: true }                  a Contact or Ally becomes a Rival or Enemy (else gain one)
//   { advDM: n } { benDM: n } { qualDM: n } { survDM: n }   DMs to the next roll of that kind
//   { char: 'SOC', d: -1 } { char: 'phys', d: -1 } { char: ['STR','DEX'], d: -1 } { soc10: 10 }
//   { benefit: +1 | -1 | 'all' }      extra or lost benefit rolls from this career
//   { gamble: ['Gambler', 'Broker'] } wager benefit rolls (Core p.35, 41)
//   { check: ['Investigate', 'Streetwise'], t: 8, pass: [...], fail: [...], two: [...] }  skill or characteristic check
//   { opts: [['label', [...fx]], ...] } a choice
//   { injury: 'roll' | 'severe' | 'twiceLow' | 'twiceHigh' } { mishap: true } (not ejected) { life: true } { unusual: true }
//   { promote: true } (or commission, military) { autoAdv: true } { prisoner: true } { draft: true } { drifter: true }
//   { stay: true } (mishap does not end the career) { keepBenefit: true } { skillRoll: 1 } { parole: +n | '-1D' | 'reroll' }
//   { leave: true } (career ends) { noReenlist: true } { nextCareer: 'rogue', auto: true } { note: '…' }

export const CHAR_KEYS = ['STR', 'DEX', 'END', 'INT', 'EDU', 'SOC'];
export const PHYS = ['STR', 'DEX', 'END'];
export const SOC_TITLES = { 11: 'Knight', 12: 'Baron', 13: 'Marquis', 14: 'Count', 15: 'Duke' };   // Core p.11
export const BACKGROUND = ['Admin', 'Animals', 'Art', 'Athletics', 'Carouse', 'Drive', 'Electronics', 'Flyer', 'Language', 'Mechanic', 'Medic', 'Profession', 'Science', 'Seafarer', 'Streetwise', 'Survival', 'Vacc Suit'];   // Core p.9, all at 0
export const DRAFT = [null, ['navy', null], ['army', null], ['marine', null], ['merchant', 'mm'], ['scout', null], ['agent', 'law']];   // Core p.19
export const MAX_SKILL = 4;

// ---------- pre-career education (Core p.16-17) ----------
export const UNI_SKILLS = ['Admin', 'Advocate', 'Animals (training or veterinary)', 'Art', 'Astrogation', 'Electronics', 'Engineer', 'Language', 'Medic', 'Navigation', 'Profession', 'Science'];
export const UNI_QUAL_BONUS = ['agent', 'army', 'citizen:corp', 'entertainer:journalist', 'marine', 'navy', 'scholar', 'scout'];
export const ACADEMY = { army: { c: 'END', t: 7 }, marine: { c: 'END', t: 8 }, navy: { c: 'INT', t: 8 } };
export const PRE_EVENTS = {
  2: { t: 'An underground psionic group senses potential in you (psionics are not used in this campaign: no effect).', fx: [] },
  3: { t: 'A deep personal tragedy: you crash and fail to graduate.', fx: [{ note: 'You do not graduate.', failGrad: true }] },
  4: { t: 'A prank goes wrong and someone is hurt.', fx: [{ check: ['SOC'], t: 8, pass: [{ conn: 'rival' }], fail: [{ conn: 'enemy' }], two: [{ failGrad: true }, { prisoner: true }] }] },
  5: { t: 'You party as much as you study.', fx: [{ skill: 'Carouse 1' }] },
  6: { t: 'You join a tight-knit clique and swear friendship for life.', fx: [{ conn: 'ally', n: 'D3' }] },
  7: { t: 'Life Event.', fx: [{ life: true }] },
  8: { t: 'You join a political movement.', fx: [{ check: ['SOC'], t: 8, pass: [{ conn: 'ally' }, { conn: 'enemy' }], fail: [] }] },
  9: { t: 'A new hobby or field of study.', fx: [{ anySkill: 0, noJack: true }] },
  10: { t: 'A new tutor rubs you up the wrong way and you set out to prove them wrong.', fx: [{ check: ['term'], t: 9, pass: [{ incTerm: true }, { conn: 'rival' }], fail: [] }] },
  11: { t: 'War, and a wide-ranging draft.', fx: [{ opts: [['Flee: Drifter next term', [{ drifter: true }, { failGrad: true }]], ['Be drafted (1D: 1-3 Army, 4-5 Marine, 6 Navy)', [{ preDraft: true }, { failGrad: true }]], ['Pull strings: SOC 9+', [{ check: ['SOC'], t: 9, pass: [{ note: 'You avoid the draft and may graduate normally.' }], fail: [{ preDraft: true }, { failGrad: true }] }]]] }] },
  12: { t: 'Wide recognition for your initiative.', fx: [{ char: 'SOC', d: 1 }] },
};

// ---------- life events, injury, ageing, benefits (Core p.46-49) ----------
export const LIFE = {
  2: { t: 'Sickness or injury.', fx: [{ injury: 'roll' }] },
  3: { t: 'Birth or death: someone close to you dies, or is born, and you are involved.', fx: [] },
  4: { t: 'A romantic relationship ends badly.', fx: [{ conn: 'rivalOrEnemy' }] },
  5: { t: 'A relationship deepens, perhaps to marriage.', fx: [{ conn: 'ally' }] },
  6: { t: 'A new romantic relationship.', fx: [{ conn: 'ally' }] },
  7: { t: 'A new Contact.', fx: [{ conn: 'contact' }] },
  8: { t: 'Betrayed by a friend.', fx: [{ betray: true }] },
  9: { t: 'You move to another world.', fx: [{ qualDM: 2 }] },
  10: { t: 'Good fortune: money, a dream come true.', fx: [{ benDM: 2 }] },
  11: { t: 'Crime: you commit, suffer or are accused of one.', fx: [{ opts: [['Lose one Benefit roll', [{ benefit: -1 }]], ['Prisoner next term', [{ prisoner: true }]]] }] },
  12: { t: 'Unusual event.', fx: [{ unusual: true }] },
};
export const UNUSUAL = {
  1: { t: 'Psionics: you encounter a psionic institute (psionics are not used here: no effect).', fx: [] },
  2: { t: 'Unusual culture: you spend time among an isolated human culture (HR-20: no aliens; Core p.46 says an alien species).', fx: [{ skill: 'Science 1' }, { conn: 'contact', note: 'among an unusual human culture (HR-20)' }] },
  3: { t: 'Alien artefact: a strange device left by a vanished species or a dead human civilisation (HR-20).', fx: [{ gear: 'Alien artefact: a relic of a vanished species or a dead human civilisation (HR-20; Core p.46)' }] },
  4: { t: 'Amnesia: something happened, and you do not know what.', fx: [{ hook: 'Amnesia: a gap in your memory (Core p.46)' }] },
  5: { t: 'Contact with government: you briefly met the highest echelons of the Imperium.', fx: [{ hook: 'Brief contact with the highest echelons of the Imperium (Core p.46)' }] },
  6: { t: 'Ancient technology: something older than the Imperium, or than humanity.', fx: [{ gear: 'Ancient technology (Core p.46)' }] },
};
export const INJURY = {
  1: { t: 'Nearly killed: one physical characteristic −1D, two others −2.', loss: [['1D', 1], [2, 2]] },
  2: { t: 'Severely injured: one physical characteristic −1D.', loss: [['1D', 1]] },
  3: { t: 'Missing eye or limb: STR or DEX −2.', loss: [[2, 1, ['STR', 'DEX']]] },
  4: { t: 'Scarred: any physical characteristic −2.', loss: [[2, 1]] },
  5: { t: 'Injured: any physical characteristic −1.', loss: [[1, 1]] },
  6: { t: 'Lightly injured: no permanent effect.', loss: [] },
};
// Ageing (Core p.49): 2D − total terms; losses as [amount, count, 'phys'|'mental']
export function ageingRow(total) {
  if (total <= -6) return { t: 'Three physical −2, one mental −1', loss: [[2, 3, 'phys'], [1, 1, 'mental']] };
  if (total === -5) return { t: 'Three physical −2', loss: [[2, 3, 'phys']] };
  if (total === -4) return { t: 'Two physical −2, one physical −1', loss: [[2, 2, 'phys'], [1, 1, 'phys']] };
  if (total === -3) return { t: 'One physical −2, two physical −1', loss: [[2, 1, 'phys'], [1, 2, 'phys']] };
  if (total === -2) return { t: 'Three physical −1', loss: [[1, 3, 'phys']] };
  if (total === -1) return { t: 'Two physical −1', loss: [[1, 2, 'phys']] };
  if (total === 0) return { t: 'One physical −1', loss: [[1, 1, 'phys']] };
  return { t: 'No effect', loss: [] };
}
export const RANK_BONUS = r => (r >= 5 ? 3 : r >= 3 ? 2 : r >= 1 ? 1 : 0);   // Core p.46
export const PENSION = terms => (terms < 5 ? 0 : terms <= 8 ? [10000, 12000, 14000, 16000][terms - 5] : 16000 + (terms - 8) * 2000);   // Core p.48
// Medical bills (Core p.49): share paid by the employer on 2D + rank 4+, 8+, 12+
export const MEDICAL = { mil: [0.75, 1, 1], civ: [0.5, 0.75, 1], rough: [0, 0.5, 0.75] };
export const RESTORE_COST = 5000;
export const SKILL_PACKAGES = {   // Core p.50
  traveller: ['Deception 1', 'Electronics 1', 'Gun Combat 1', 'Gunner 1', 'Medic 1', 'Persuade 1', 'Pilot 1', 'Stealth 1'],
  explorer: ['Astrogation 1', 'Electronics 1', 'Gun Combat 1', 'Medic 1', 'Pilot 1', 'Recon 1', 'Stealth 1', 'Survival 1'],
  mercenary: ['Electronics 1', 'Medic 1', 'Leadership 1', 'Heavy Weapons 1', 'Gun Combat 1', 'Gun Combat 1', 'Stealth 1', 'Recon 1'],
  diplomat: ['Admin 1', 'Advocate 1', 'Deception 1', 'Diplomat 1', 'Electronics 1', 'Persuade 1', 'Stealth 1', 'Streetwise 1'],
  trader: ['Advocate 1', 'Astrogation 1', 'Broker 1', 'Diplomat 1', 'Electronics 1', 'Medic 1', 'Pilot 1', 'Streetwise 1'],
  investigator: ['Admin 1', 'Advocate 1', 'Deception 1', 'Electronics 1', 'Gun Combat 1', 'Investigate 1', 'Persuade 1', 'Stealth 1', 'Streetwise 1'],
  starship: ['Astrogation 1', 'Electronics 1', 'Engineer 1', 'Gunner 1', 'Mechanic 1', 'Medic 1', 'Pilot 1', 'Tactics (naval) 1'],
  criminal: ['Broker 1', 'Deception 1', 'Electronics 1', 'Medic 1', 'Persuade 1', 'Pilot 1', 'Stealth 1', 'Streetwise 1'],
};

// ---------- shorthand for the tables ----------
const R = (...xs) => xs;   // a 7-row rank table: [title, bonus] pairs, rank 0..6
const sev = { t: 'Severely injured (as Injury 2), or roll twice on the Injury table and take the lower.', fx: [{ opts: [['Severely injured (Injury 2)', [{ injury: 'severe' }]], ['Roll twice, take the lower', [{ injury: 'twiceLow' }]]] }] };
const inj = { t: 'Injured.', fx: [{ injury: 'roll' }] };
const dis = { t: 'Disaster! Roll on the Mishap table, but you are not ejected.', fx: [{ mishap: true }] };
const life = { t: 'Life Event.', fx: [{ life: true }] };
const betrayM = { t: 'Betrayed by a friend: a Contact or Ally becomes a Rival or Enemy, ending your career (with none, someone unexpected).', fx: [{ betray: true }, { check: ['2D'], t: 3, fail: [{ prisoner: true }], pass: [], label: 'Roll 2D: a 2 means Prisoner next term' }] };
const advTrain8 = { t: 'Advanced training: EDU 8+ to raise a skill you already have.', fx: [{ check: ['EDU'], t: 8, pass: [{ anyInc: true }], fail: [] }] };
const advTrainAny = { t: 'Advanced training: EDU 8+ to gain any skill at level 1.', fx: [{ check: ['EDU'], t: 8, pass: [{ anySkill: 1 }], fail: [] }] };
const promo = t => ({ t, fx: [{ promote: true }] });
const mentor = (t, skill) => ({ t, fx: [{ opts: [[`Gain ${skill}`, [{ skill }]], ['DM+4 to the next advancement roll', [{ advDM: 4 }]]] }] });

export const CAREERS = {
  agent: {
    name: 'Agent', page: 22, qual: { c: ['INT'], t: 6 }, medical: 'civ',
    pd: ['Gun Combat', 'DEX +1', 'END +1', 'Melee', 'INT +1', 'Athletics'],
    service: ['Streetwise', 'Drive', 'Investigate', 'Flyer', 'Recon', 'Gun Combat'],
    adv: { min: 8, t: ['Advocate', 'Language', 'Explosives', 'Medic', 'Vacc Suit', 'Electronics'] },
    assign: {
      law: { name: 'Law Enforcement', surv: ['END', 6], adv: ['INT', 6], skills: ['Investigate', 'Recon', 'Streetwise', 'Stealth', 'Melee', 'Advocate'],
        ranks: R(['Rookie', ''], ['Corporal', 'Streetwise 1'], ['Sergeant', ''], ['Detective', ''], ['Lieutenant', 'Investigate 1'], ['Chief', 'Admin 1'], ['Commissioner', 'SOC +1']) },
      intel: { name: 'Intelligence', surv: ['INT', 7], adv: ['INT', 5], skills: ['Investigate', 'Recon', 'Electronics (comms)', 'Stealth', 'Persuade', 'Deception'], ranks: 'ic' },
      corp: { name: 'Corporate', surv: ['INT', 5], adv: ['INT', 7], skills: ['Investigate', 'Electronics (computers)', 'Stealth', 'Carouse', 'Deception', 'Streetwise'], ranks: 'ic' },
      // HR-12 house assignment, from SPICA CB1 p.18-19
      bounty: { name: 'Bounty Hunter', house: true, src: 'HR-12, from SPICA CB1 p.18', surv: ['END', 6], adv: ['INT', 6], skills: ['Investigate', 'Streetwise', 'Recon', 'Gun Combat or Melee', 'Pilot or Drive', 'Vacc Suit'],
        ranks: R(['', ''], ['', 'Streetwise 1'], ['', ''], ['', 'Investigate 1'], ['', ''], ['', 'Admin 1'], ['', '']), noPension: true, spica: 'bh' },
    },
    rankSets: { ic: R(['', ''], ['Agent', 'Deception 1'], ['Field Agent', 'Investigate 1'], ['', ''], ['Special Agent', 'Gun Combat 1'], ['Assistant Director', ''], ['Director', '']) },
    cash: [1000, 2000, 5000, 7500, 10000, 25000, 50000],
    benefits: ['Scientific Equipment', 'INT +1', 'Ship Share', 'Weapon', 'Cybernetic Implant', 'SOC +1 or Cybernetic Implant', 'TAS Membership'],
    mishaps: [sev,
      { t: 'A suspect offers you a deal. Accept and you leave without further penalty; refuse and you are badly hurt, but gain an Enemy and a skill level.', fx: [{ opts: [['Accept', []], ['Refuse', [{ injury: 'twiceLow' }, { conn: 'enemy' }, { anyInc: true, any: true }]]] }] },
      { t: 'An investigation goes wrong or leads to the top, ruining your career.', fx: [{ check: ['Advocate'], t: 8, pass: [{ keepBenefit: true }], fail: [], two: [{ prisoner: true }] }] },
      { t: 'You learn something you should not, and people want you dead.', fx: [{ conn: 'enemy' }, { skill: 'Deception 1' }] },
      { t: 'Your work comes home and someone close to you is hurt (roll twice on the Injury table for them, take the lower).', fx: [{ note: 'Choose a Contact, Ally or family member who was hurt.' }] },
      inj],
    events: { 2: dis,
      3: { t: 'An investigation turns dangerous.', fx: [{ check: ['Investigate', 'Streetwise'], t: 8, pass: [{ one: ['Deception', 'Jack-of-All-Trades', 'Persuade', 'Tactics'] }], fail: [{ mishap: true }] }] },
      4: { t: 'A mission for your superiors, well rewarded.', fx: [{ benDM: 1 }] },
      5: { t: 'A network of contacts.', fx: [{ conn: 'contact', n: 'D3' }] },
      6: advTrain8, 7: life,
      8: { t: 'Undercover against an enemy.', fx: [{ check: ['Deception'], t: 8, pass: [{ note: 'Roll on the Rogue or Citizen Events table and make one roll on any of that career\u2019s assignment tables.', otherEvent: ['rogue', 'citizen'] }], fail: [{ note: 'Roll on the Rogue or Citizen Mishap table.', otherMishap: ['rogue', 'citizen'] }] }] },
      9: { t: 'Above and beyond the call of duty.', fx: [{ advDM: 2 }] },
      10: { t: 'Specialist vehicle training.', fx: [{ one: ['Drive 1', 'Flyer 1', 'Pilot 1', 'Gunner 1'] }] },
      11: mentor('A senior agent befriends you.', 'Investigate'),
      12: promo('You uncover a major conspiracy against your employers.') },
  },
  army: {
    name: 'Army', page: 24, qual: { c: ['END'], t: 5 }, ageDM: [30, -2], commission: ['SOC', 8], military: true, medical: 'mil',
    pd: ['STR +1', 'DEX +1', 'END +1', 'Gambler', 'Medic', 'Melee'],
    service: ['Drive or Vacc Suit', 'Athletics', 'Gun Combat', 'Recon', 'Melee', 'Heavy Weapons'],
    adv: { min: 8, t: ['Tactics (military)', 'Electronics', 'Navigation', 'Explosives', 'Engineer', 'Survival'] },
    officerTable: ['Tactics (military)', 'Leadership', 'Advocate', 'Diplomat', 'Electronics', 'Admin'],
    assign: {
      support: { name: 'Support', surv: ['END', 5], adv: ['EDU', 7], skills: ['Mechanic', 'Drive or Flyer', 'Profession', 'Explosives', 'Electronics (comms)', 'Medic'] },
      infantry: { name: 'Infantry', surv: ['STR', 6], adv: ['EDU', 6], skills: ['Gun Combat', 'Melee', 'Heavy Weapons', 'Stealth', 'Athletics', 'Recon'] },
      cavalry: { name: 'Cavalry', surv: ['DEX', 7], adv: ['INT', 5], skills: ['Mechanic', 'Drive', 'Flyer', 'Recon', 'Heavy Weapons (vehicle)', 'Electronics (sensors)'] },
    },
    enlisted: R(['Private', 'Gun Combat 1'], ['Lance Corporal', 'Recon 1'], ['Corporal', ''], ['Lance Sergeant', 'Leadership 1'], ['Sergeant', ''], ['Gunnery Sergeant', ''], ['Sergeant Major', '']),
    officer: R(['', ''], ['Lieutenant', 'Leadership 1'], ['Captain', ''], ['Major', 'Tactics (military) 1'], ['Lieutenant Colonel', ''], ['Colonel', ''], ['General', 'SOC10']),
    cash: [2000, 5000, 10000, 10000, 10000, 20000, 30000],
    benefits: ['Cybernetic Implant', 'INT +1', 'EDU +1', 'Weapon', 'Armour', 'END +1 or Cybernetic Implant', 'SOC +1'],
    mishaps: [sev,
      { t: 'Your unit is slaughtered and you blame your commander, who has you removed.', fx: [{ conn: 'enemy' }] },
      { t: 'Sent against guerrillas in a hostile region, then discharged.', fx: [{ one: ['Recon', 'Survival'] }, { conn: 'enemy', note: 'the rebels' }] },
      { t: 'Your commanding officer is running something illegal.', fx: [{ opts: [['Join the ring', [{ conn: 'ally' }]], ['Co-operate with the military police', [{ keepBenefit: true }]]] }] },
      { t: 'An officer or fellow soldier drives you out.', fx: [{ conn: 'rival' }] },
      inj],
    events: { 2: dis,
      3: { t: 'A hostile or wild planet.', fx: [{ one: ['Vacc Suit 1', 'Engineer 1', 'Animals (handling or training) 1', 'Recon 1'] }] },
      4: { t: 'An urban war zone.', fx: [{ one: ['Stealth 1', 'Streetwise 1', 'Persuade 1', 'Recon 1'] }] },
      5: { t: 'A special assignment in your unit.', fx: [{ benDM: 1 }] },
      6: { t: 'A brutal ground war.', fx: [{ check: ['EDU'], t: 8, pass: [{ one: ['Gun Combat', 'Leadership'] }], fail: [{ injury: 'roll' }] }] },
      7: life, 8: advTrain8,
      9: { t: 'Surrounded and outnumbered, you hold out.', fx: [{ advDM: 2 }] },
      10: { t: 'A peacekeeping role.', fx: [{ one: ['Admin 1', 'Investigate 1', 'Deception 1', 'Recon 1'] }] },
      11: mentor('Your commanding officer takes an interest.', 'Tactics (military) 1'),
      12: promo('Heroism in battle: a promotion or a commission.') },
  },
  citizen: {
    name: 'Citizen', page: 26, qual: { c: ['EDU'], t: 5 }, basicFromAssign: true, medical: 'civ', newCareerPerAssign: true,
    pd: ['EDU +1', 'INT +1', 'Carouse', 'Gambler', 'Drive', 'Jack-of-All-Trades'],
    service: ['Drive', 'Flyer', 'Streetwise', 'Melee', 'Steward', 'Profession'],
    adv: { min: 10, t: ['Art', 'Advocate', 'Diplomat', 'Language', 'Electronics (computers)', 'Medic'] },
    assign: {
      corp: { name: 'Corporate', surv: ['SOC', 6], adv: ['INT', 6], skills: ['Advocate', 'Admin', 'Broker', 'Electronics (computers)', 'Diplomat', 'Leadership'],
        ranks: R(['', ''], ['', ''], ['Manager', 'Admin 1'], ['', ''], ['Senior Manager', 'Advocate 1'], ['', ''], ['Director', 'SOC +1']) },
      worker: { name: 'Worker', surv: ['END', 4], adv: ['EDU', 8], skills: ['Drive', 'Mechanic', 'Electronics', 'Engineer', 'Profession', 'Science'],
        ranks: R(['', ''], ['', ''], ['Technician', 'Profession 1'], ['', ''], ['Craftsman', 'Mechanic 1'], ['', ''], ['Master Technician', 'Engineer 1']) },
      colonist: { name: 'Colonist', surv: ['INT', 7], adv: ['END', 5], skills: ['Animals', 'Athletics', 'Jack-of-All-Trades', 'Drive', 'Survival', 'Recon'],
        ranks: R(['', ''], ['', ''], ['Settler', 'Survival 1'], ['', ''], ['Explorer', 'Navigation 1'], ['', ''], ['', 'Gun Combat 1']) },
    },
    cash: [2000, 5000, 10000, 10000, 10000, 50000, 100000],
    benefits: ['Ship Share', 'Ally', 'INT +1', 'Gun', 'EDU +1', 'Two Ship Shares', 'TAS Membership'],
    mishaps: [sev,
      { t: 'A criminal gang harasses you and ruins your life.', fx: [{ conn: 'enemy', note: 'a criminal gang' }] },
      { t: 'Hard times cost you your job.', fx: [{ char: 'SOC', d: -1 }] },
      { t: 'The authorities investigate your business or colony.', fx: [{ opts: [['Co-operate: shut down, DM+2 to your next qualification', [{ qualDM: 2 }]], ['Refuse', [{ conn: 'ally' }]]] }] },
      { t: 'A revolution or attack forces you off-planet.', fx: [{ check: ['Streetwise'], t: 8, pass: [{ anyInc: true }], fail: [] }] },
      inj],
    events: { 2: dis,
      3: { t: 'Political upheaval at home.', fx: [{ one: ['Advocate 1', 'Persuade 1', 'Explosives 1', 'Streetwise 1'] }, { check: ['chosen'], t: 8, pass: [{ advDM: 2 }], fail: [{ survDM: -2 }], label: 'Roll the skill you chose, 8+' }] },
      4: { t: 'Heavy vehicles, at work or as a hobby.', fx: [{ one: ['Mechanic', 'Drive', 'Electronics', 'Flyer', 'Engineer'] }] },
      5: { t: 'The business, corporation or colony thrives.', fx: [{ benDM: 1 }] },
      6: { t: 'Advanced training: EDU 10+ to gain any skill at level 1.', fx: [{ check: ['EDU'], t: 10, pass: [{ anySkill: 1 }], fail: [] }] },
      7: life,
      8: { t: 'You learn a secret you could profit from illegally.', fx: [{ opts: [['Profit from it', [{ benDM: 1 }, { one: ['Streetwise 1', 'Deception 1', 'contact:criminal'] }]], ['Refuse', []]] }] },
      9: { t: 'Rewarded for diligence or cunning.', fx: [{ advDM: 2 }] },
      10: { t: 'Technical experience.', fx: [{ one: ['Electronics', 'Engineer'] }] },
      11: { t: 'You befriend a superior.', fx: [{ conn: 'ally' }, { opts: [['Gain Diplomat 1', [{ skill: 'Diplomat 1' }]], ['DM+4 to the next advancement roll', [{ advDM: 4 }]]] }] },
      12: promo('A position of power in the colony or corporation.') },
  },
  drifter: {
    name: 'Drifter', page: 28, qual: { auto: true }, basicFromAssign: true, medical: 'rough', noPension: true,
    pd: ['STR +1', 'END +1', 'DEX +1', 'Language', 'Profession', 'Jack-of-All-Trades'],
    service: ['Athletics', 'Melee (unarmed)', 'Recon', 'Streetwise', 'Stealth', 'Survival'],
    assign: {
      barbarian: { name: 'Barbarian', surv: ['END', 7], adv: ['STR', 7], skills: ['Animals', 'Carouse', 'Melee (blade)', 'Stealth', 'Seafarer (personal or sail)', 'Survival'],
        ranks: R(['', ''], ['', 'Survival 1'], ['Warrior', 'Melee (blade) 1'], ['', ''], ['Chieftain', 'Leadership 1'], ['', ''], ['Warlord', '']) },
      wanderer: { name: 'Wanderer', surv: ['END', 7], adv: ['INT', 7], skills: ['Drive', 'Deception', 'Recon', 'Stealth', 'Streetwise', 'Survival'],
        ranks: R(['', ''], ['', 'Streetwise 1'], ['', ''], ['', 'Deception 1'], ['', ''], ['', ''], ['', '']) },
      scavenger: { name: 'Scavenger', surv: ['DEX', 7], adv: ['END', 7], skills: ['Pilot (small craft)', 'Mechanic', 'Astrogation', 'Vacc Suit', 'Profession', 'Gun Combat'],
        ranks: R(['', ''], ['', 'Vacc Suit 1'], ['', ''], ['', 'Profession (belter) 1 or Mechanic 1'], ['', ''], ['', ''], ['', '']) },
      // HR-12 house assignment, from SPICA CB3 p.46-47
      wastelander: { name: 'Wastelander', house: true, src: 'HR-12, from SPICA CB3 p.46', surv: ['END', 7], adv: ['INT', 7], skills: ['Vacc Suit', 'Engineer (life support)', 'Mechanic', 'Electronics (sensors or remote ops)', 'Survival', 'Pilot (small craft) or Flyer'],
        ranks: R(['', ''], ['Roustabout', 'Vacc Suit 1'], ['', ''], ['Roughneck', 'Electronics (remote ops) 1'], ['', ''], ['Toolpusher', 'Admin 1'], ['', '']), spica: 'wl' },
    },
    cash: [0, 0, 1000, 2000, 3000, 4000, 8000],
    benefits: ['Contact', 'Weapon', 'Ally', 'Weapon', 'EDU +1', 'Ship Share', 'Two Ship Shares'],
    mishaps: [sev, inj,
      { t: 'You run foul of a gang, a corrupt official or another foe.', fx: [{ conn: 'enemy' }] },
      { t: 'A life-threatening illness.', fx: [{ char: 'END', d: -1 }] },
      betrayM,
      { t: 'A gap in your memory: you do not know what happened.', fx: [{ hook: 'A gap in your memory from your Drifter days' }] }],
    events: { 2: dis,
      3: { t: 'A patron offers you a job.', fx: [{ opts: [['Accept: DM+4 to your next qualification, and you owe a favour', [{ qualDM: 4 }, { hook: 'You owe a patron a favour' }]], ['Decline', []]] }] },
      4: { t: 'Useful skills picked up here and there.', fx: [{ one: ['Jack-of-All-Trades', 'Survival', 'Streetwise', 'Melee'] }] },
      5: { t: 'You scavenge something useful.', fx: [{ benDM: 1 }] },
      6: { t: 'Something unusual.', fx: [{ unusual: true }] },
      7: life,
      8: { t: 'Attacked by enemies.', fx: [{ conn: 'enemy', ifNone: true }, { check: ['Melee', 'Gun Combat', 'Stealth'], t: 8, pass: [], fail: [{ injury: 'roll' }] }] },
      9: { t: 'A risky but rewarding adventure.', fx: [{ opts: [['Take part (1D)', [{ table: 'drifterRisk' }]], ['Decline', []]] }] },
      10: { t: 'Life on the edge hones your abilities.', fx: [{ anyInc: true }] },
      11: { t: 'Forcibly drafted.', fx: [{ draft: true }] },
      12: promo('You thrive on adversity.') },
  },
  entertainer: {
    name: 'Entertainer', page: 30, qual: { c: ['DEX', 'INT'], t: 5 }, medical: 'civ', newCareerPerAssign: true,
    pd: ['DEX +1', 'INT +1', 'SOC +1', 'Language', 'Carouse', 'Jack-of-All-Trades'],
    service: ['Art', 'Carouse', 'Deception', 'Drive', 'Persuade', 'Steward'],
    adv: { min: 10, t: ['Advocate', 'Broker', 'Deception', 'Science', 'Streetwise', 'Diplomat'] },
    assign: {
      artist: { name: 'Artist', surv: ['SOC', 6], adv: ['INT', 6], skills: ['Art', 'Carouse', 'Electronics (computers)', 'Gambler', 'Persuade', 'Profession'],
        ranks: R(['', ''], ['', 'Art 1'], ['', ''], ['', 'Investigate 1'], ['', ''], ['Famous Artist', 'SOC +1'], ['', '']) },
      journalist: { name: 'Journalist', surv: ['EDU', 7], adv: ['INT', 5], skills: ['Art (holography or write)', 'Electronics', 'Drive', 'Investigate', 'Recon', 'Streetwise'],
        ranks: R(['', ''], ['Freelancer', 'Electronics (comms) 1'], ['Staff Writer', 'Investigate 1'], ['', ''], ['Correspondent', 'Persuade 1'], ['', ''], ['Senior Correspondent', 'SOC +1']) },
      performer: { name: 'Performer', surv: ['INT', 5], adv: ['DEX', 7], skills: ['Art (performer or instrument)', 'Athletics', 'Carouse', 'Deception', 'Stealth', 'Streetwise'],
        ranks: R(['', ''], ['', 'DEX +1'], ['', ''], ['', 'STR +1'], ['', ''], ['Famous Performer', 'SOC +1'], ['', '']) },
    },
    cash: [0, 0, 10000, 10000, 40000, 40000, 80000],
    benefits: ['Contact', 'SOC +1', 'Contact', 'SOC +1', 'INT +1', 'Two Ship Shares', 'SOC +1 and EDU +1'],
    mishaps: [sev,
      { t: 'You expose, or are caught up in, a scandal.', fx: [] },
      { t: 'Public opinion turns on you.', fx: [{ char: 'SOC', d: -1 }] },
      { t: 'Betrayed by a peer: a Contact or Ally becomes a Rival or Enemy (with none, someone unexpected).', fx: [{ betray: true }] },
      { t: 'A tour or expedition goes wrong, stranding you far from home.', fx: [{ one: ['Survival 1', 'Pilot 1', 'Persuade 1', 'Streetwise 1'] }] },
      { t: 'Forced out by censorship or controversy.', fx: [{ qualDM: 2 }] }],
    events: { 2: dis,
      3: { t: 'A controversial event or exhibition.', fx: [{ check: ['Art', 'Investigate'], t: 8, pass: [{ char: 'SOC', d: 1 }], fail: [{ char: 'SOC', d: -1 }] }] },
      4: { t: 'Your homeworld\u2019s celebrity circles.', fx: [{ one: ['Carouse 1', 'Persuade 1', 'Steward 1', 'contact'] }] },
      5: { t: 'A popular work makes you a minor celebrity.', fx: [{ benDM: 1 }] },
      6: { t: 'A patron in the arts.', fx: [{ advDM: 2 }, { conn: 'ally' }] },
      7: life,
      8: { t: 'A chance to bring down a questionable political leader.', fx: [{ opts: [['Support the leader', []], ['Go after them', [{ conn: 'enemy' }, { check: ['Art', 'Persuade'], t: 8, pass: [{ anyInc: true }], fail: [{ anyInc: true }, { mishap: true }] }]]] }] },
      9: { t: 'A tour of the sector.', fx: [{ conn: 'contact', n: 'D3' }] },
      10: { t: 'A stolen artwork leads you into the underworld.', fx: [{ one: ['Streetwise 1', 'Investigate 1', 'Recon 1', 'Stealth 1'] }] },
      11: { t: 'A strange and charmed life.', fx: [{ unusual: true }] },
      12: promo('A prestigious prize.') },
  },
  marine: {
    name: 'Marine', page: 32, qual: { c: ['END'], t: 6 }, ageDM: [30, -2], commission: ['SOC', 8], military: true, medical: 'mil',
    pd: ['STR +1', 'DEX +1', 'END +1', 'Gambler', 'Melee (unarmed)', 'Melee (blade)'],
    service: ['Athletics', 'Vacc Suit', 'Tactics', 'Heavy Weapons', 'Gun Combat', 'Stealth'],
    adv: { min: 8, t: ['Medic', 'Survival', 'Explosives', 'Engineer', 'Pilot', 'Navigation'] },
    officerTable: ['Electronics', 'Tactics', 'Admin', 'Advocate', 'Diplomat', 'Leadership'],
    assign: {
      support: { name: 'Support', surv: ['END', 5], adv: ['EDU', 7], skills: ['Electronics', 'Mechanic', 'Drive or Flyer', 'Medic', 'Heavy Weapons', 'Gun Combat'] },
      star: { name: 'Star Marine', surv: ['END', 6], adv: ['EDU', 6], skills: ['Vacc Suit', 'Athletics', 'Gunner', 'Melee (blade)', 'Electronics', 'Gun Combat'] },
      ground: { name: 'Ground Assault', surv: ['END', 7], adv: ['EDU', 5], skills: ['Vacc Suit', 'Heavy Weapons', 'Recon', 'Melee (blade)', 'Tactics (military)', 'Gun Combat'] },
    },
    enlisted: R(['Marine', 'Gun Combat 1 or Melee (blade) 1'], ['Lance Corporal', 'Gun Combat 1'], ['Corporal', ''], ['Lance Sergeant', 'Leadership 1'], ['Sergeant', ''], ['Gunnery Sergeant', 'END +1'], ['Sergeant Major', '']),
    officer: R(['', ''], ['Lieutenant', 'Leadership 1'], ['Captain', ''], ['Force Commander', 'Tactics 1'], ['Lieutenant Colonel', ''], ['Colonel', 'SOC10'], ['Brigadier', '']),
    cash: [2000, 5000, 5000, 10000, 20000, 30000, 40000],
    benefits: ['Armour', 'INT +1', 'EDU +1', 'Weapon', 'TAS Membership', 'Armour or END +1', 'SOC +2'],
    mishaps: [sev,
      { t: 'Captured and mistreated; discharged for your injuries.', fx: [{ conn: 'enemy', note: 'your jailer' }, { char: 'STR', d: -1 }, { char: 'DEX', d: -1 }] },
      { t: 'Stranded behind enemy lines; the mission\u2019s failure ends your service.', fx: [{ one: ['Stealth', 'Survival'] }] },
      { t: 'A black-ops mission against your conscience.', fx: [{ opts: [['Refuse: ejected', []], ['Accept: stay, and the lone survivor becomes an Enemy', [{ stay: true }, { conn: 'enemy' }]]] }] },
      { t: 'An officer or fellow marine drives you out.', fx: [{ conn: 'rival' }] },
      inj],
    events: { 2: dis,
      3: { t: 'Trapped behind enemy lines.', fx: [{ one: ['Survival 1', 'Stealth 1', 'Deception 1', 'Streetwise 1'] }] },
      4: { t: 'Station security duty.', fx: [{ one: ['Vacc Suit', 'Athletics (dexterity)'] }] },
      5: advTrainAny,
      6: { t: 'An assault on an enemy fortress.', fx: [{ check: ['Melee', 'Gun Combat'], t: 8, pass: [{ one: ['Tactics (military)', 'Leadership'] }], fail: [{ char: 'phys', d: -1 }] }] },
      7: life,
      8: { t: 'The front line of a planetary assault.', fx: [{ one: ['Recon 1', 'Gun Combat 1', 'Leadership 1', 'Electronics (comms) 1'] }] },
      9: { t: 'Your commander\u2019s error nearly gets everyone killed.', fx: [{ opts: [['Report them: DM+2 to advancement, they become an Enemy', [{ advDM: 2 }, { conn: 'enemy' }]], ['Protect them: they become an Ally', [{ conn: 'ally' }]]] }] },
      10: { t: 'A black-ops mission.', fx: [{ advDM: 2 }] },
      11: mentor('Your commanding officer takes an interest.', 'Tactics 1'),
      12: promo('Heroism in battle: a promotion or a commission.') },
  },
  merchant: {
    name: 'Merchant', page: 34, qual: { c: ['INT'], t: 4 }, medical: 'civ', newCareerPerAssign: true,
    pd: ['STR +1', 'DEX +1', 'END +1', 'INT +1', 'Language', 'Streetwise'],
    service: ['Drive', 'Vacc Suit', 'Broker', 'Steward', 'Electronics', 'Persuade'],
    adv: { min: 8, t: ['Engineer', 'Astrogation', 'Electronics', 'Pilot', 'Admin', 'Advocate'] },
    assign: {
      mm: { name: 'Merchant Marine', surv: ['EDU', 5], adv: ['INT', 7], skills: ['Pilot', 'Vacc Suit', 'Athletics', 'Mechanic', 'Engineer', 'Electronics'],
        ranks: R(['Crewman', ''], ['Senior Crewman', 'Mechanic 1'], ['4th Officer', ''], ['3rd Officer', ''], ['2nd Officer', 'Pilot 1'], ['1st Officer', 'SOC +1'], ['Captain', '']) },
      free: { name: 'Free Trader', surv: ['DEX', 6], adv: ['INT', 6], skills: ['Pilot (spacecraft)', 'Vacc Suit', 'Deception', 'Mechanic', 'Streetwise', 'Gunner'],
        ranks: R(['', ''], ['', 'Persuade 1'], ['', ''], ['Experienced Trader', 'Jack-of-All-Trades 1'], ['', ''], ['', ''], ['', '']) },
      broker: { name: 'Broker', surv: ['EDU', 5], adv: ['INT', 7], skills: ['Admin', 'Advocate', 'Broker', 'Streetwise', 'Deception', 'Persuade'],
        ranks: R(['', ''], ['', 'Broker 1'], ['', ''], ['Experienced Broker', 'Streetwise 1'], ['', ''], ['', ''], ['', '']) },
    },
    cash: [1000, 5000, 10000, 20000, 20000, 40000, 40000],
    benefits: ['Blade', 'INT +1', 'EDU +1', 'Gun', 'Ship Share', 'Free Trader', 'Free Trader'],
    mishaps: [sev,
      { t: 'Bankrupted by a rival.', fx: [{ benefit: 'all' }, { conn: 'rival' }] },
      { t: 'A sudden war destroys your trade routes.', fx: [{ one: ['Gun Combat 1', 'Pilot 1'] }] },
      { t: 'Criminals destroy your ship or starport.', fx: [{ conn: 'enemy' }] },
      { t: 'Imperial trade restrictions force you out.', fx: [{ nextCareer: 'rogue', auto: true }] },
      { t: 'Bad deals force you into bankruptcy; you salvage what you can.', fx: [{ keepBenefit: true }] }],
    events: { 2: dis,
      3: { t: 'A chance to smuggle illegal goods.', fx: [{ opts: [['Accept', [{ check: ['Deception', 'Persuade'], t: 8, pass: [{ skill: 'Streetwise 1' }, { benefit: 1 }], fail: [] }]], ['Refuse: a criminal Enemy', [{ conn: 'enemy' }]]] }] },
      4: { t: 'Dealing with suppliers and spacers.', fx: [{ one: ['Profession 1', 'Electronics 1', 'Engineer 1', 'Animals 1', 'Science 1'] }] },
      5: { t: 'A risky but possibly lucrative deal.', fx: [{ gamble: ['Gambler', 'Broker'], gain: true }] },
      6: { t: 'An unexpected connection.', fx: [{ conn: 'contact' }] },
      7: life,
      8: { t: 'Legal trouble.', fx: [{ one: ['Advocate 1', 'Admin 1', 'Diplomat 1', 'Investigate 1'] }, { check: ['2D'], t: 3, pass: [], fail: [{ prisoner: true }], label: 'Roll 2D: a 2 means Prisoner next term' }] },
      9: advTrain8,
      10: { t: 'A good deal: the high life for a few years.', fx: [{ benDM: 1 }] },
      11: { t: 'A useful Ally.', fx: [{ conn: 'ally' }, { opts: [['Raise Carouse', [{ skill: 'Carouse' }]], ['DM+4 to the next advancement roll', [{ advDM: 4 }]]] }] },
      12: promo('Your business or ship thrives.') },
  },
  navy: {
    name: 'Navy', page: 36, qual: { c: ['INT'], t: 6 }, ageDM: [34, -2], commission: ['SOC', 8], military: true, medical: 'mil',
    pd: ['STR +1', 'DEX +1', 'END +1', 'INT +1', 'EDU +1', 'SOC +1'],
    service: ['Pilot', 'Vacc Suit', 'Athletics', 'Gunner', 'Mechanic', 'Gun Combat'],
    adv: { min: 8, t: ['Electronics', 'Astrogation', 'Engineer', 'Flyer', 'Medic', 'Admin'] },
    officerTable: ['Leadership', 'Electronics', 'Pilot', 'Melee (blade)', 'Admin', 'Tactics (naval)'],
    assign: {
      line: { name: 'Line/Crew', surv: ['INT', 5], adv: ['EDU', 7], skills: ['Electronics', 'Mechanic', 'Gun Combat', 'Flyer', 'Melee', 'Vacc Suit'] },
      eng: { name: 'Engineer/Gunner', surv: ['INT', 6], adv: ['EDU', 6], skills: ['Engineer', 'Mechanic', 'Electronics', 'Engineer', 'Gunner', 'Flyer'] },
      flight: { name: 'Flight', surv: ['DEX', 7], adv: ['EDU', 5], skills: ['Pilot', 'Flyer', 'Gunner', 'Pilot (small craft)', 'Astrogation', 'Electronics'] },
    },
    enlisted: R(['Crewman', ''], ['Able Spacehand', 'Mechanic 1'], ['Petty Officer, 3rd class', 'Vacc Suit 1'], ['Petty Officer, 2nd class', ''], ['Petty Officer, 1st class', 'END +1'], ['Chief Petty Officer', ''], ['Master Chief', '']),
    officer: R(['', ''], ['Ensign', 'Melee (blade) 1'], ['Sublieutenant', 'Leadership 1'], ['Lieutenant', ''], ['Commander', 'Tactics (naval) 1'], ['Captain', 'SOC10'], ['Admiral', 'SOC12']),
    cash: [1000, 5000, 5000, 10000, 20000, 50000, 50000],
    benefits: ['Personal Vehicle or Ship Share', 'INT +1', 'EDU +1 or Two Ship Shares', 'Weapon', 'TAS Membership', 'Ship\u2019s Boat or Two Ship Shares', 'SOC +2'],
    mishaps: [sev,
      { t: 'Revived badly from the frozen watch: muscle wastage. You are not ejected.', fx: [{ char: 'phys', d: -1 }, { stay: true }] },
      { t: 'A battle turns on your actions (crew: Electronics (sensors) or Gunner; engineer/gunner: Mechanic or Vacc Suit; flight: Pilot or Tactics (naval)).', fx: [{ check: ['branch'], t: 8, pass: [{ keepBenefit: true }], fail: [{ note: 'Court-martialled and discharged.' }] }] },
      { t: 'Blamed for an accident that kills crew.', fx: [{ opts: [['You were responsible: one free skill roll before you leave', [{ skillRoll: 1 }]], ['You were not: the officer who blamed you is an Enemy, keep this term\u2019s Benefit roll', [{ conn: 'enemy' }, { keepBenefit: true }]]] }] },
      { t: 'An officer or fellow crewman forces you out.', fx: [{ conn: 'rival' }] },
      inj],
    events: { 2: dis,
      3: { t: 'A gambling circle on board.', fx: [{ one: ['Gambler 1', 'Deception 1'] }, { check: ['Gambler'], t: 8, optional: true, pass: [{ benefit: 1 }], fail: [{ benefit: -1 }], label: 'Throw Gambler 8+ if you wish' }] },
      4: { t: 'A special assignment on board.', fx: [{ benDM: 1 }] },
      5: advTrain8,
      6: { t: 'A notable military engagement.', fx: [{ one: ['Electronics 1', 'Engineer 1', 'Gunner 1', 'Pilot 1'] }] },
      7: life,
      8: { t: 'A diplomatic mission.', fx: [{ one: ['Recon 1', 'Diplomat 1', 'Steward 1', 'contact'] }] },
      9: { t: 'You foil a crime on board.', fx: [{ conn: 'enemy' }, { advDM: 2 }] },
      10: { t: 'A chance to abuse your position for profit.', fx: [{ opts: [['Take it: an extra Benefit roll', [{ benefit: 1 }]], ['Refuse: DM+2 to the next advancement roll', [{ advDM: 2 }]]] }] },
      11: mentor('Your commanding officer takes an interest.', 'Tactics (naval) 1'),
      12: { t: 'Heroism that saves the ship: you pass your next promotion or commission roll.', fx: [{ autoAdv: true }] } },
  },
  noble: {
    name: 'Noble', page: 38, qual: { c: ['SOC'], t: 10, autoAt: 10 }, medical: 'civ',
    pd: ['STR +1', 'DEX +1', 'END +1', 'Gambler', 'Gun Combat', 'Melee'],
    service: ['Admin', 'Advocate', 'Electronics', 'Diplomat', 'Investigate', 'Persuade'],
    adv: { min: 8, t: ['Science', 'Advocate', 'Language', 'Leadership', 'Diplomat', 'Art'] },
    assign: {
      admin: { name: 'Administrator', surv: ['INT', 4], adv: ['EDU', 6], skills: ['Admin', 'Advocate', 'Broker', 'Diplomat', 'Leadership', 'Persuade'],
        ranks: R(['Assistant', ''], ['Clerk', 'Admin 1'], ['Supervisor', ''], ['Manager', 'Advocate 1'], ['Chief', ''], ['Director', 'Leadership 1'], ['Minister', '']) },
      diplomat: { name: 'Diplomat', surv: ['INT', 5], adv: ['SOC', 7], skills: ['Advocate', 'Carouse', 'Electronics', 'Steward', 'Diplomat', 'Deception'],
        ranks: R(['Intern', ''], ['3rd Secretary', 'Admin 1'], ['2nd Secretary', ''], ['1st Secretary', 'Advocate 1'], ['Counsellor', ''], ['Minister', 'Diplomat 1'], ['Ambassador', '']) },
      dilettante: { name: 'Dilettante', surv: ['SOC', 5], adv: ['INT', 7], skills: ['Carouse', 'Deception', 'Flyer', 'Streetwise', 'Gambler', 'Jack-of-All-Trades'],
        ranks: R(['Wastrel', ''], ['', ''], ['Ingrate', 'Carouse 1'], ['', ''], ['Black Sheep', 'Persuade 1'], ['', ''], ['Scoundrel', 'Jack-of-All-Trades 1']) },
    },
    cash: [10000, 10000, 50000, 50000, 100000, 100000, 200000],
    benefits: ['Ship Share', 'Two Ship Shares', 'Blade', 'SOC +1', 'TAS Membership', 'Yacht', 'SOC +1 and Yacht'],
    mishaps: [sev,
      { t: 'A family scandal forces you out.', fx: [{ char: 'SOC', d: -1 }] },
      { t: 'Disaster or war strikes.', fx: [{ check: ['Stealth', 'Deception'], t: 8, pass: [], fail: [{ injury: 'roll' }] }] },
      { t: 'Political manoeuvring usurps your position.', fx: [{ one: ['Diplomat', 'Advocate'] }, { conn: 'rival' }] },
      { t: 'An assassin tries to end your life.', fx: [{ check: ['END'], t: 8, pass: [], fail: [{ injury: 'roll' }] }] },
      inj],
    events: { 2: dis,
      3: { t: 'Challenged to a duel.', fx: [{ opts: [['Refuse: SOC −1', [{ char: 'SOC', d: -1 }]], ['Accept', [{ check: ['Melee (blade)'], t: 8, pass: [{ char: 'SOC', d: 1 }], fail: [{ injury: 'roll' }, { char: 'SOC', d: -1 }] }]]] }, { one: ['Melee (blade)', 'Leadership', 'Tactics', 'Deception'] }] },
      4: { t: 'Life as a ruler or playboy.', fx: [{ one: ['Animals (handling) 1', 'Art 1', 'Carouse 1', 'Streetwise 1'] }] },
      5: { t: 'A gift from a rich relative.', fx: [{ benDM: 1 }] },
      6: { t: 'Deep in your world\u2019s politics.', fx: [{ one: ['Advocate', 'Admin', 'Diplomat', 'Persuade'] }, { conn: 'rival' }] },
      7: life,
      8: { t: 'A conspiracy of nobles tries to recruit you.', fx: [{ opts: [['Refuse: the conspiracy is an Enemy', [{ conn: 'enemy' }]], ['Accept', [{ check: ['Deception', 'Persuade'], t: 8, pass: [{ one: ['Deception', 'Persuade', 'Tactics', 'Carouse'] }], fail: [{ mishap: true, eject: true }] }]]] }] },
      9: { t: 'Your reign is acclaimed (or you sponge off your family a while longer).', fx: [{ conn: 'enemy', note: 'a jealous relative or unhappy subject' }, { advDM: 2 }] },
      10: { t: 'You charm your way through high society.', fx: [{ one: ['Carouse', 'Diplomat', 'Persuade', 'Steward'] }, { conn: 'rival' }, { conn: 'ally' }] },
      11: { t: 'An alliance with a powerful noble.', fx: [{ conn: 'ally' }, { opts: [['Raise Leadership', [{ skill: 'Leadership' }]], ['DM+4 to the next advancement roll', [{ advDM: 4 }]]] }] },
      12: promo('The Imperium notices your efforts.') },
  },
  rogue: {
    name: 'Rogue', page: 40, qual: { c: ['DEX'], t: 6 }, medical: 'rough', noPension: true,
    pd: ['Carouse', 'DEX +1', 'END +1', 'Gambler', 'Melee', 'Gun Combat'],
    service: ['Deception', 'Recon', 'Athletics', 'Gun Combat', 'Stealth', 'Streetwise'],
    adv: { min: 10, t: ['Electronics', 'Navigation', 'Medic', 'Investigate', 'Broker', 'Advocate'] },
    assign: {
      thief: { name: 'Thief', surv: ['INT', 6], adv: ['DEX', 6], skills: ['Stealth', 'Electronics', 'Recon', 'Streetwise', 'Deception', 'Athletics'],
        ranks: R(['', ''], ['', 'Stealth 1'], ['', ''], ['', 'Streetwise 1'], ['', ''], ['', 'Recon 1'], ['', '']) },
      enforcer: { name: 'Enforcer', surv: ['END', 6], adv: ['STR', 6], skills: ['Gun Combat', 'Melee', 'Streetwise', 'Persuade', 'Athletics', 'Drive'],
        ranks: R(['', ''], ['', 'Persuade 1'], ['', ''], ['', 'Gun Combat 1 or Melee 1'], ['', ''], ['', 'Streetwise 1'], ['', '']) },
      pirate: { name: 'Pirate', surv: ['DEX', 6], adv: ['INT', 6], skills: ['Pilot', 'Astrogation', 'Gunner', 'Engineer', 'Vacc Suit', 'Melee'],
        ranks: R(['Lackey', ''], ['Henchman', 'Pilot 1 or Gunner 1'], ['Corporal', ''], ['Sergeant', 'Gun Combat 1 or Melee 1'], ['Lieutenant', ''], ['Leader', 'Leadership 1'], ['Captain', '']) },
    },
    cash: [0, 0, 10000, 10000, 50000, 100000, 100000],
    benefits: ['Ship Share', 'Weapon', 'INT +1', '1D Ship Shares', 'Armour', 'DEX +1', '2D Ship Shares'],
    mishaps: [sev,
      { t: 'Arrested.', fx: [{ prisoner: true }] },
      betrayM,
      { t: 'A job goes wrong and you flee off-planet.', fx: [{ one: ['Deception 1', 'Pilot (small craft or spacecraft) 1', 'Athletics (dexterity) 1', 'Gunner 1'] }] },
      { t: 'A detective or rival criminal vows to hunt you down.', fx: [{ conn: 'enemy' }] },
      inj],
    events: { 2: dis,
      3: { t: 'Arrested and charged.', fx: [{ opts: [['Defend yourself', [{ check: ['Advocate'], t: 8, pass: [], fail: [{ conn: 'enemy' }, { prisoner: true }] }]], ['Hire a lawyer: a Contact, and lose a Benefit roll', [{ conn: 'contact', note: 'your lawyer' }, { benefit: -1 }]]] }] },
      4: { t: 'Planning an impressive heist.', fx: [{ one: ['Electronics 1', 'Mechanic 1'] }] },
      5: { t: 'One of your crimes pays off.', fx: [{ benDM: 2 }, { conn: 'enemy', note: 'your victim' }] },
      6: { t: 'A chance to backstab a fellow rogue.', fx: [{ opts: [['Do it: DM+4 to the next advancement roll', [{ advDM: 4 }]], ['Refuse: they become an Ally', [{ conn: 'ally' }]]] }] },
      7: life,
      8: { t: 'Months in the dangerous underworld.', fx: [{ one: ['Streetwise 1', 'Stealth 1', 'Melee 1', 'Gun Combat 1'] }] },
      9: { t: 'A feud with a rival organisation.', fx: [{ check: ['Stealth', 'Gun Combat'], t: 8, pass: [{ benefit: 1 }], fail: [{ injury: 'roll' }] }] },
      10: { t: 'A gambling ring.', fx: [{ skill: 'Gambler 1' }, { gamble: ['Gambler'] }] },
      11: mentor('A crime lord takes you as a prot\u00e9g\u00e9.', 'Tactics (military) 1'),
      12: promo('A legendary crime.') },
  },
  scholar: {
    name: 'Scholar', page: 42, qual: { c: ['INT'], t: 6 }, medical: 'civ',
    pd: ['INT +1', 'EDU +1', 'SOC +1', 'DEX +1', 'END +1', 'Language'],
    service: ['Drive or Flyer', 'Electronics', 'Diplomat', 'Medic', 'Investigate', 'Science'],
    adv: { min: 10, t: ['Art', 'Advocate', 'Electronics', 'Language', 'Engineer', 'Science'] },
    assign: {
      field: { name: 'Field Researcher', surv: ['END', 6], adv: ['INT', 6], skills: ['Electronics', 'Vacc Suit', 'Navigation', 'Survival', 'Investigate', 'Science'], ranks: 'sci' },
      scientist: { name: 'Scientist', surv: ['EDU', 4], adv: ['INT', 8], skills: ['Admin', 'Engineer', 'Science', 'Science', 'Electronics', 'Science'], ranks: 'sci' },
      physician: { name: 'Physician', surv: ['EDU', 4], adv: ['EDU', 8], skills: ['Medic', 'Electronics', 'Investigate', 'Medic', 'Persuade', 'Science'],
        ranks: R(['', ''], ['', 'Medic 1'], ['', ''], ['', 'Science 1'], ['', ''], ['', 'Science 2'], ['', '']) },
    },
    rankSets: { sci: R(['', ''], ['', 'Science 1'], ['', 'Electronics (computers) 1'], ['', 'Investigate 1'], ['', ''], ['', 'Science 2'], ['', '']) },
    cash: [5000, 10000, 20000, 30000, 40000, 60000, 100000],
    benefits: ['INT +1', 'EDU +1', 'Two Ship Shares', 'SOC +1', 'Scientific Equipment', 'Lab Ship', 'Lab Ship'],
    mishaps: [sev,
      { t: 'A disaster injures several and you are blamed.', fx: [{ injury: 'twiceHigh' }, { conn: 'rival' }] },
      { t: 'The government interferes with your research. This mishap does not end your career.', fx: [{ stay: true }, { opts: [['Carry on openly: Science +1 and an Enemy', [{ skill: 'Science' }, { conn: 'enemy' }]], ['Carry on secretly: Science +1 and SOC −2', [{ skill: 'Science' }, { char: 'SOC', d: -2 }]]] }] },
      { t: 'An expedition strands you in the wilderness; your job is gone when you return.', fx: [{ one: ['Survival 1', 'Athletics (dexterity or endurance) 1'] }] },
      { t: 'Your work is sabotaged.', fx: [{ opts: [['Give up: leave, keeping this term\u2019s Benefit roll', [{ keepBenefit: true }]], ['Start again: stay, losing all Benefit rolls from this career', [{ stay: true }, { benefit: 'all' }]]] }] },
      { t: 'A rival blackens your name or steals your research. You do not have to leave.', fx: [{ conn: 'rival' }, { stay: true }] }],
    events: { 2: dis,
      3: { t: 'Research that goes against your conscience.', fx: [{ opts: [['Accept: an extra Benefit roll, two Science specialities +1, D3 Enemies', [{ benefit: 1 }, { skill: 'Science' }, { skill: 'Science' }, { conn: 'enemy', n: 'D3' }]], ['Refuse', []]] }] },
      4: { t: 'A secret project for a patron.', fx: [{ one: ['Medic 1', 'Science 1', 'Engineer 1', 'Electronics 1', 'Investigate 1'] }] },
      5: { t: 'A prestigious prize.', fx: [{ benDM: 1 }] },
      6: advTrainAny, 7: life,
      8: { t: 'A chance to cheat.', fx: [{ opts: [['Refuse', []], ['Cheat', [{ check: ['Deception', 'Admin'], t: 8, pass: [{ benDM: 2 }, { anyInc: true, any: true }, { conn: 'enemy' }], fail: [{ conn: 'enemy' }, { benefit: -1 }] }]]] }] },
      9: { t: 'A breakthrough in your field.', fx: [{ advDM: 2 }] },
      10: { t: 'A bureaucratic or legal morass.', fx: [{ one: ['Admin 1', 'Advocate 1', 'Persuade 1', 'Diplomat 1'] }] },
      11: { t: 'An eccentric, brilliant mentor becomes an Ally.', fx: [{ conn: 'ally' }, { opts: [['Raise Science', [{ skill: 'Science' }]], ['DM+4 to the next advancement roll', [{ advDM: 4 }]]] }] },
      12: promo('A considerable breakthrough.') },
  },
  scout: {
    name: 'Scout', page: 44, qual: { c: ['INT'], t: 5 }, medical: 'rough', noPension: true,
    pd: ['STR +1', 'DEX +1', 'END +1', 'INT +1', 'EDU +1', 'Jack-of-All-Trades'],
    service: ['Pilot (small craft or spacecraft)', 'Survival', 'Mechanic', 'Astrogation', 'Vacc Suit', 'Gun Combat'],
    adv: { min: 8, t: ['Medic', 'Language', 'Seafarer', 'Explosives', 'Science', 'Jack-of-All-Trades'] },
    assign: {
      courier: { name: 'Courier', surv: ['END', 5], adv: ['EDU', 9], skills: ['Electronics', 'Flyer', 'Pilot (spacecraft)', 'Engineer', 'Athletics', 'Astrogation'], ranks: 'scout' },
      surveyor: { name: 'Surveyor', surv: ['END', 6], adv: ['INT', 8], skills: ['Electronics', 'Persuade', 'Pilot', 'Navigation', 'Diplomat', 'Streetwise'], ranks: 'scout' },
      explorer: { name: 'Explorer', surv: ['END', 7], adv: ['EDU', 7], skills: ['Electronics', 'Pilot', 'Engineer', 'Science', 'Stealth', 'Recon'], ranks: 'scout' },
    },
    rankSets: { scout: R(['', ''], ['Scout', 'Vacc Suit 1'], ['', ''], ['Senior Scout', 'Pilot 1'], ['', ''], ['', ''], ['', '']) },
    cash: [20000, 20000, 30000, 30000, 50000, 50000, 50000],
    benefits: ['Ship Share', 'INT +1', 'EDU +1', 'Weapon', 'Weapon', 'Scout Ship', 'Scout Ship'],
    mishaps: [sev,
      { t: 'Psychologically damaged by your time in the scouts.', fx: [{ char: ['INT', 'SOC'], d: -1 }] },
      { t: 'Your ship is damaged and you hitch-hike back to a scout base.', fx: [{ conn: 'contact', n: '1D' }, { conn: 'enemy', n: 'D3' }] },
      { t: 'You cause a conflict between the Imperium and a minor world or species.', fx: [{ conn: 'rival' }, { skill: 'Diplomat 1' }] },
      { t: 'They found your ship drifting on the fringe, and you have no idea what happened.', fx: [{ hook: 'Found drifting on the fringe of friendly space, with no memory of what happened' }] },
      inj],
    events: { 2: dis,
      3: { t: 'Your ship is ambushed.', fx: [{ conn: 'enemy' }, { opts: [['Run: Pilot 8+', [{ check: ['Pilot'], t: 8, pass: [{ skill: 'Electronics (sensors) 1' }], fail: [{ noReenlist: true }] }]], ['Bargain: Persuade 10+', [{ check: ['Persuade'], t: 10, pass: [{ skill: 'Electronics (sensors) 1' }], fail: [{ noReenlist: true }] }]]] }] },
      4: { t: 'You survey an alien world.', fx: [{ one: ['Animals (handling or training) 1', 'Survival 1', 'Recon 1', 'Science 1'] }] },
      5: { t: 'Exemplary service.', fx: [{ benDM: 1 }] },
      6: { t: 'Years jumping from world to world.', fx: [{ one: ['Astrogation 1', 'Electronics 1', 'Navigation 1', 'Pilot (small craft) 1', 'Mechanic 1'] }] },
      7: life,
      8: { t: 'A chance to gather intelligence on an isolated human culture (HR-20).', fx: [{ check: ['Electronics', 'Deception'], t: 8, pass: [{ conn: 'ally', note: 'in the Imperium' }, { advDM: 2 }], fail: [{ mishap: true }] }] },
      9: { t: 'First on the scene of a disaster.', fx: [{ check: ['Medic', 'Engineer'], t: 8, pass: [{ conn: 'contact' }, { advDM: 2 }], fail: [{ conn: 'enemy' }] }] },
      10: { t: 'Time on the fringes of Charted Space.', fx: [{ check: ['Survival', 'Pilot'], t: 8, pass: [{ conn: 'contact', note: 'in an unusual human culture (HR-20) beyond the frontier' }, { anySkill: 'inc' }], fail: [{ mishap: true }] }] },
      11: mentor('Courier for an important Imperial message.', 'Diplomat'),
      12: promo('You discover something of worth to the Imperium.') },
  },
  // ---------- HR-12 house careers: SPICA careers converted to 2e (docs/21). Their mishaps and events are SPICA's only (spica-tables.js) ----------
  clergy: {
    name: 'Clergy', house: true, src: 'HR-12, SPICA CB1 p.20', page: 0, qual: { c: ['INT'], t: 5 }, medical: 'civ', spica: 'clergy',
    pd: ['STR +1', 'END +1', 'DEX +1', 'EDU +1', 'Athletics', 'Profession'],
    service: ['Profession', 'Art (performer or write)', 'Persuade', 'Drive', 'Electronics (computers)', 'Steward'],
    adv: { min: 8, t: ['Advocate', 'Admin', 'Diplomat', 'Electronics (computers)', 'Engineer', 'Science (philosophy or history or psychology)'] },
    assign: {
      missionary: { name: 'Missionary', surv: ['END', 6], adv: ['INT', 6], skills: ['Mechanic', 'Medic', 'Streetwise', 'Language', 'Animals', 'Jack-of-All-Trades'], ranks: 'c' },
      monastic: { name: 'Monastic', surv: ['DEX', 4], adv: ['INT', 8], skills: ['Melee', 'Stealth', 'Profession', 'Art', 'Science (philosophy or history or psychology)', 'Survival'], ranks: 'c' },
      preacher: { name: 'Preacher', surv: ['INT', 5], adv: ['EDU', 7], skills: ['Persuade', 'Admin', 'Diplomat', 'Language', 'Leadership', 'Deception'], ranks: 'c' },
    },
    rankSets: { c: R(['Novice', ''], ['Deacon', 'Science (philosophy) 1'], ['Vicar', ''], ['Pastor', 'Leadership 1'], ['Monsignor', ''], ['Bishop', 'Advocate 1'], ['Cardinal', '']) },
    cash: [0, 1000, 2000, 5000, 10000, 20000, 50000],
    benefits: ['Contact', 'Ship Share', 'INT +1', 'EDU +1', 'Ally', 'TAS Membership', 'Holy Relic'],
    mishaps: null, events: null,
  },
  mariner: {
    name: 'Mariner', house: true, src: 'HR-12, SPICA CB3 p.32', page: 0, qual: { c: ['DEX'], t: 5 }, medical: 'civ', spica: 'mar',
    pd: ['STR +1', 'DEX +1', 'END +1', 'Athletics', 'Carouse', 'Melee'],
    service: ['Animals', 'Athletics', 'Navigation', 'Seafarer', 'Electronics (sensors)', 'Survival'],
    adv: { min: 8, t: ['Admin', 'Advocate', 'Science', 'Electronics (computers)', 'Engineer', 'Medic'] },
    assign: {
      aquafarmer: { name: 'Aquafarmer', surv: ['END', 5], adv: ['INT', 7], skills: ['Animals', 'Animals', 'Broker', 'Mechanic', 'Seafarer', 'Profession'], ranks: 'm' },
      diver: { name: 'Diver', surv: ['DEX', 6], adv: ['END', 6], skills: ['Athletics', 'Mechanic', 'Electronics (remote ops)', 'Seafarer', 'Electronics (sensors)', 'Vacc Suit'], ranks: 'm' },
      biologist: { name: 'Marine Biologist', surv: ['INT', 5], adv: ['EDU', 7], skills: ['Electronics (computers)', 'Investigate', 'Science (biology or genetics)', 'Recon', 'Electronics (remote ops)', 'Electronics (sensors)'], ranks: 'm' },
    },
    rankSets: { m: R(['', ''], ['', 'Seafarer 1'], ['', ''], ['', 'Survival 1'], ['', ''], ['', 'Admin 1'], ['', '']) },
    cash: [1000, 5000, 5000, 10000, 20000, 50000, 100000],
    benefits: ['Contact', 'Ally', 'Weapon', 'Ship Share', 'Scientific Equipment', 'Vehicle (a boat or submersible)', 'Five Ship Shares'],
    mishaps: null, events: null,
  },
  companion: {
    name: 'Companion', house: true, src: 'HR-12, SPICA CB2 p.18', page: 0, qual: { c: ['END'], t: 4 }, ageDM: [34, -1], medical: 'rough', noPension: true, spica: 'comp',
    pd: ['DEX +1', 'END +1', 'END +1', 'INT +1', 'Gambler', 'Melee'],
    service: ['Steward', 'Carouse', 'Carouse', 'Deception', 'Streetwise', 'Persuade'],
    adv: { min: 8, t: ['Electronics (computers)', 'Admin', 'Science', 'Advocate', 'Diplomat', 'Medic'] },
    assign: {
      hetaera: { name: 'Hetaera/Oiran', surv: ['END', 5], adv: ['DEX', 6], skills: ['Streetwise', 'Stealth', 'Deception', 'Melee', 'Survival', 'Steward'], ranks: 'p' },
      geisha: { name: 'Geisha/Courtesan', surv: ['EDU', 5], adv: ['INT', 6], skills: ['Art', 'Art', 'Melee', 'Deception', 'Steward', 'Science'], ranks: 'p' },
      agent: { name: 'Pimp/Agent', surv: ['SOC', 5], adv: ['INT', 6], skills: ['Admin', 'Broker', 'Streetwise', 'Melee or Gun Combat', 'Advocate', 'Drive or Flyer'], ranks: 'p' },
    },
    rankSets: { p: R(['', ''], ['', 'Steward 1'], ['', ''], ['', 'Carouse 1'], ['', ''], ['', 'Survival 1'], ['', '']) },
    cash: [0, 1000, 2000, 5000, 10000, 10000, 20000],
    benefits: ['Contact', 'INT +1', 'EDU +1', 'Ally', 'Ship Share', 'Contact', 'TAS Membership'],
    mishaps: null, events: null,
  },
  prisoner: {
    name: 'Prisoner', page: 56, qual: { special: true }, medical: 'rough', noPension: true, prison: true,
    pd: ['STR +1', 'Melee (unarmed)', 'END +1', 'Jack-of-All-Trades', 'EDU +1', 'Gambler'],
    service: ['Athletics', 'Deception', 'Profession', 'Streetwise', 'Melee (unarmed)', 'Persuade'],
    assign: {
      inmate: { name: 'Inmate', surv: ['END', 7], adv: ['STR', 7], skills: ['Stealth', 'Melee (unarmed)', 'Streetwise', 'Survival', 'Athletics (strength)', 'Mechanic'], ranks: 'pr' },
      thug: { name: 'Thug', surv: ['STR', 8], adv: ['END', 6], skills: ['Persuade', 'Melee (unarmed)', 'Melee (unarmed)', 'Melee (blade)', 'Athletics (strength)', 'Athletics (strength)'], ranks: 'pr' },
      fixer: { name: 'Fixer', surv: ['INT', 9], adv: ['END', 5], skills: ['Investigate', 'Broker', 'Deception', 'Streetwise', 'Stealth', 'Admin'], ranks: 'pr' },
    },
    rankSets: { pr: R(['', 'Melee (unarmed) 1'], ['', ''], ['', 'Athletics 1'], ['', ''], ['', 'Advocate 1'], ['', ''], ['', 'END +1']) },
    cash: [0, 0, 100, 200, 500, 1000, 2500],
    benefits: ['Contact', 'Blade', 'Deception, Persuade or Stealth', 'Ally', 'Melee, Recon or Streetwise', 'STR +1 or END +1', 'Deception, Persuade and Stealth'],
    mishaps: [sev,
      { t: 'Accused of assaulting a guard.', fx: [{ parole: 2 }] },
      { t: 'A prison gang persecutes you.', fx: [{ opts: [['Do not fight back: lose all Prisoner Benefit rolls', [{ benefit: 'all' }]], ['Fight back', [{ check: ['Melee (unarmed)'], t: 8, pass: [{ conn: 'enemy' }, { parole: 1 }], fail: [{ injury: 'twiceLow' }] }]]] }] },
      { t: 'A guard takes a dislike to you.', fx: [{ conn: 'enemy' }, { parole: 1 }] },
      { t: 'Disgraced: word of your past reaches your homeworld.', fx: [{ char: 'SOC', d: -1 }] },
      inj],
    events: { 2: dis,
      3: { t: 'A chance to escape.', fx: [{ opts: [['Try it', [{ check: ['Stealth', 'Deception'], t: 10, pass: [{ leave: true }], fail: [{ parole: 2 }] }]], ['Stay put', []]] }] },
      4: { t: 'Backbreaking labour.', fx: [{ check: ['END'], t: 8, pass: [{ parole: -1 }, { one: ['Athletics 1', 'Mechanic 1', 'Melee (unarmed) 1'] }], fail: [{ parole: 1 }] }] },
      5: { t: 'A chance to join a gang.', fx: [{ check: ['Persuade', 'Melee'], t: 8, pass: [{ parole: 1 }, { survDM: 1, career: true }, { one: ['Deception 1', 'Persuade 1', 'Melee (unarmed) 1', 'Stealth 1'] }], fail: [{ conn: 'enemy' }] }] },
      6: { t: 'Vocational training: EDU 8+ to gain any skill except Jack-of-All-Trades.', fx: [{ check: ['EDU'], t: 8, pass: [{ anySkill: 'inc', noJack: true }], fail: [] }] },
      7: { t: 'Prison event (1D).', fx: [{ table: 'prisonEvent' }] },
      8: { t: 'Parole hearing.', fx: [{ parole: -1 }] },
      9: { t: 'A new lawyer (Cr1,000 × their Advocate level squared): 2D + their Advocate 8+ cuts your Parole Threshold by 1D.', fx: [{ note: 'Choose the lawyer\u2019s Advocate level and roll by hand; adjust the threshold below.' }] },
      10: { t: 'Special duty in the prison.', fx: [{ one: ['Admin', 'Advocate', 'Electronics (computers)', 'Steward'] }] },
      11: { t: 'The warden takes an interest in your case.', fx: [{ parole: -2 }] },
      12: { t: 'A chance to save a guard.', fx: [{ opts: [['Take the risk (2D: 7 or less, injured; 8+, an Ally and Parole −2)', [{ check: ['2D'], t: 8, pass: [{ conn: 'ally' }, { parole: -2 }], fail: [{ injury: 'roll' }] }]], ['Stay out of it', []]] }] } },
  },
};

// Small sub-tables some events roll on
export const SUBTABLES = {
  drifterRisk: { die: '1D', rows: { 1: { t: 'Injured or arrested.', fx: [{ opts: [['Injury table', [{ injury: 'roll' }]], ['Prisoner next term', [{ prisoner: true }]]] }] }, 2: 1, 3: { t: 'You survive, but gain nothing.', fx: [] }, 4: 3, 5: { t: 'Success.', fx: [{ benDM: 4 }] }, 6: 5 } },
  prisonEvent: { die: '1D', rows: {
    1: { t: 'Riot (1D: 1-2 injured; 5-6 loot, an extra Benefit roll).', fx: [{ check: ['1D'], t: 5, pass: [{ benefit: 1 }], fail: [], low: 2, lowFx: [{ injury: 'roll' }], label: 'Roll 1D' }] },
    2: { t: 'A new Contact among the inmates.', fx: [{ conn: 'contact' }] },
    3: { t: 'A new Rival among inmates or guards.', fx: [{ conn: 'rival' }] },
    4: { t: 'Transferred: reroll your Parole Threshold.', fx: [{ parole: 'reroll' }] },
    5: { t: 'Good behaviour.', fx: [{ parole: -2 }] },
    6: { t: 'Attacked by another prisoner.', fx: [{ check: ['Melee (unarmed)'], t: 8, pass: [], fail: [{ injury: 'roll' }] }] } } },
};

// Ranks for an assignment (military: enlisted or officer)
export function rankTable(cid, aid, officer = false) {
  const c = CAREERS[cid]; if (!c) return [];
  if (c.military) return officer ? c.officer : c.enlisted;
  const r = c.assign[aid]?.ranks; return typeof r === 'string' ? c.rankSets[r] : r || [];
}
export const rankTitle = (cid, aid, rank, officer) => rankTable(cid, aid, officer)[rank]?.[0] || '';
export const careerList = () => Object.entries(CAREERS).filter(([, c]) => !c.qual.special).map(([id, c]) => ({ id, ...c }));
