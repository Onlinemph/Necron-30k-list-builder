// Rogue Trader lists where every Rogue Trader is a Psyker, for the simulator. Each is checked in the builder's own
// engine and written next to this file.
//
//   node sim/lists/rogue-traders/make.cjs
//
// The court lists: a Rogue Trader army (the Rogue Trader Detachment as Primary) whose Primus and three Scions all
// take the Psyker upgrade and one Discipline, with a Mystic in the Entourage. Their Warrants are for the Salamanders,
// and the Auxiliary and Apex Detachments they unlock hold the same Salamanders units as the Salamanders strength
// list (sim/lists/strong/salamanders.json): Firedrakes, Pyroclasts, lascannon Heavy Support, four Predators, plus
// two Tactical Squads to hold markers where that list has its Crusade Primary Detachment. One list per Discipline,
// all six on the same units, and one mixed court.
//
// The eight-Psyker list: the Primus's Apex Detachment is a Combat Retinue of three more Entourages, each with a
// Mystic, in place of the Firedrakes, so every Rogue Trader has Rogue Trader bodyguards (RETINUE=... sets its eight
// Disciplines).
//
// The coalitions: Rogue Trader armies built from the units that destroyed most for their points across the strength
// lists, under the unlock rules (see coalition() below), and the Salamanders strength list with a Primus splashed in.
//
// The guest lists: the Salamanders strength list itself, with a Rogue Trader Detachment of the same Psyker court
// joining it, paid for by its Pyroclasts and Shock Assault Detachment and ten Tactical Marines. The Rogue Traders
// join Salamanders units on the table (Welcome in Every Court).
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', '..', '..') + '/';
const { loadArmyData } = require(R + 'sim/lib/army.cjs');

const DISCIPLINES = ['Biomancy', 'Divination', 'Pyromancy', 'Telekinesis', 'Telepathy', 'Thaumaturgy'];
const WARRANT = 'Warrant of the Legiones Astartes (Salamanders)';
const STRONG = JSON.parse(fs.readFileSync(R + 'sim/lists/strong/salamanders.json', 'utf8'));
// the Salamanders strength list's units by detachment (Army Vanguard, Shock Assault, Tactical Support, Armoured Support)
const strongDet = (defId) => STRONG.detachments.find((d) => d.defId === defId);

/** A Rogue Trader: Psyker with one Discipline. */
function psyker(E, id, discipline, extra = {}) {
  const s = E.newSelection(id);
  Object.assign(s.options, { psyker: true, discipline }, extra);
  return s;
}
/** The Entourage: fifteen Armsmen with melta bombs, made Heavy, a Mystic, a Master-at-Arms and a Duellist; small, three with a Mystic. */
function entourage(E, prefix, discipline, small = false) {
  const s = E.newSelection(prefix + 'rogue-trader-entourage');
  s.counts.Armsman = small ? 3 : 15;
  Object.assign(s.options, small ? { mystic: 1, 'mystic-discipline': discipline }
    : { mystic: 1, 'mystic-discipline': discipline, 'master-at-arms': 1, duellist: 1, 'duellist-weapon': 'Power sword', heavy: 12, 'melta-bombs': true });
  return s;
}
/** Copy a unit selection from the strength list under another army's prefix. */
let E0 = null;
const copy = (sel, prefix) => {
  const s = E0.newSelection(prefix + sel.unitId);
  Object.assign(s.options, JSON.parse(JSON.stringify(sel.options || {})));
  Object.assign(s.counts, sel.counts || {});
  if (sel.primeAdvantage) s.primeAdvantage = sel.primeAdvantage;
  return s;
};

function check(E, army, name) {
  E.setArmy(army);
  const errors = E.armyIssues(army).filter((i) => i.level === 'error');
  if (errors.length) throw new Error(`${name}: ${errors.map((e) => e.msg).join(' | ')}`);
  return E.armyPoints(army);
}

/** A Rogue Trader army: Psyker Primus and Scions, Salamanders units through their Warrants. */
function court(name, disciplines) {
  const { D, E } = loadArmyData('rogue-traders', ['salamanders']);
  E0 = E;
  const slots = [];
  for (const d of D.forceorg.primary.slots) for (let i = 0; i < (d.count ?? 1); i++) slots.push({ role: d.role, prime: i < (d.prime || 0) });
  const p = E.makeDetachment('primary', D.forceorg.primary.name, slots);
  const army = { version: 2, faction: 'rogue-traders', name, pointsLimit: 3000, sequelae: [], config: { allegiance: ['Loyalist'] }, detachments: [p] };
  const [dp, d1, d2, d3, de] = disciplines;
  p.slots[0].unit = psyker(E, 'rogue-trader-primus', dp, { warrants: [WARRANT], 'swap-sabre': 'Paragon blade', extras: ['Cyber-familiar'] });
  [d1, d2, d3].forEach((d, i) => { p.slots[1 + i].unit = psyker(E, 'rogue-trader-scion', d, { warrants: WARRANT }); });
  p.slots[1].unit.primeAdvantage = 'Paragon of Battle';
  p.slots[6].unit = entourage(E, '', de);
  E.setArmy(army);
  const add = (defId, sels) => {
    const d = E.detachmentFromDef(defId, { ally: 'salamanders' });
    sels.forEach((s, i) => { d.slots[i].unit = s; });
    army.detachments.push(d);
  };
  const S = 'salamanders:';
  // the Primus: the Apex; each Scion: one Auxiliary
  add('core-army-vanguard', strongDet('core-army-vanguard').slots.filter((s) => s.unit).map((s) => copy(s.unit, S)));
  add('core-armoured-support', strongDet('core-armoured-support').slots.filter((s) => s.unit).map((s) => copy(s.unit, S)));
  const tac = (n) => { const s = E.newSelection(S + 'tactical-squad'); s.counts = { Legionary: n - 1, Sergeant: 1 }; return s; };
  add('core-tactical-support', [tac(20), tac(20), ...strongDet('core-tactical-support').slots.filter((s) => s.unit).map((s) => copy(s.unit, S))]);
  add('core-shock-assault', strongDet('core-shock-assault').slots.filter((s) => s.unit).map((s) => copy(s.unit, S)));
  const pts = check(E, army, name);
  return { army, pts };
}

/**
 * Eight Psykers: the Primus unlocks a Combat Retinue of three more Entourages in place of the Firedrakes, so each
 * Rogue Trader has Rogue Trader bodyguards to join and every Entourage has a Mystic. disciplines: the Primus and
 * Scions' four, then the four Mystics'.
 */
function retinue(name, disciplines) {
  const { army } = court(name, [...disciplines.slice(0, 4), disciplines[4]]);
  const { E } = loadArmyData('rogue-traders', ['salamanders']);
  army.detachments = army.detachments.filter((d) => d.defId !== 'core-army-vanguard');
  const d = E.detachmentFromDef('core-combat-retinue');
  [8, 8, 7].forEach((n, i) => {
    const s = E.newSelection('rogue-trader-entourage');
    s.counts.Armsman = n;
    Object.assign(s.options, { mystic: 1, 'mystic-discipline': disciplines[5 + i], heavy: n - 1, 'melta-bombs': true });
    d.slots[i].unit = s;
  });
  army.detachments.push(d);
  const pts = check(E, army, name);
  return { army, pts };
}

/** The Salamanders strength list with the Psyker court joining it as a Rogue Trader Detachment. */
function guest(name, disciplines) {
  const { E } = loadArmyData('salamanders', ['rogue-traders']);
  const army = JSON.parse(JSON.stringify(STRONG));
  army.name = name;
  for (const d of army.detachments) for (const sl of d.slots) if (sl.unit) sl.unit.options = sl.unit.options || {};
  // the court's points come from the Pyroclasts and their Shock Assault Detachment, and ten of the big Tactical
  // Squad's twenty; its Entourage is the smallest, three Armsmen and the Mystic
  army.detachments = army.detachments.filter((d) => d.defId !== 'core-shock-assault');
  army.detachments[0].slots.find((sl) => sl.unit && sl.unit.unitId === 'tactical-squad' && sl.unit.counts.Legionary === 19).unit.counts.Legionary = 9;
  const rt = E.detachmentFromDef('rogue-traders:rogue-trader-detachment');
  const [dp, d1, d2, d3, de] = disciplines;
  // no Warrants needed: the court's own Command slots unlock nothing more here
  rt.slots[0].unit = psyker(E, 'rogue-traders:rogue-trader-primus', dp, { 'swap-sabre': 'Paragon blade' });
  [d1, d2, d3].forEach((d, i) => { rt.slots[1 + i].unit = psyker(E, 'rogue-traders:rogue-trader-scion', d); });
  rt.slots[6].unit = entourage(E, 'rogue-traders:', de, true);
  army.detachments.push(rt);
  const pts = check(E, army, name);
  return { army, pts };
}

// ---------- coalitions: the best units the Warrants can reach ----------
// The units that destroyed most for their points in a round robin of the strength lists (918 battles): Pyroclasts,
// Palatine Blades, Firedrakes, Invictus Suzerains, Dawnbreakers, Gorgon Terminators, Tyrant Siege Terminators.
// Elites only come through the Primus's one Apex Detachment, and each Auxiliary Detachment is one army list's.
const strongOf = (legion) => JSON.parse(fs.readFileSync(`${R}sim/lists/strong/${legion}.json`, 'utf8'));
/** A unit as a Legion's strength list fields it (the first of that unit there), under the Legion's prefix; counts override. */
function fromStrong(E, legion, unitId, counts) {
  for (const d of strongOf(legion).detachments) for (const sl of d.slots) {
    if (!sl.unit || sl.unit.unitId !== unitId) continue;
    const s = E.newSelection(`${legion}:${unitId}`);
    Object.assign(s.options, JSON.parse(JSON.stringify(sl.unit.options || {})));
    Object.assign(s.counts, counts || sl.unit.counts || {});
    return s;
  }
  throw new Error(`${unitId} isn't in the ${legion} strength list`);
}
const W = (legion) => `Warrant of the Legiones Astartes (${legion})`;
/**
 * A Rogue Trader army: a plain Primus with two Warrants, three Command slots (a warrant Centurion, or a Scion with a
 * Warrant of its own), and one detachment for each: [defId, legion, [units]].
 */
function coalition(name, { warrants, command, dets }) {
  const allies = [...new Set(dets.map((d) => d[1]))].sort();
  const { D, E } = loadArmyData('rogue-traders', allies);
  const slots = [];
  for (const d of D.forceorg.primary.slots) for (let i = 0; i < (d.count ?? 1); i++) slots.push({ role: d.role, prime: i < (d.prime || 0) });
  const p = E.makeDetachment('primary', D.forceorg.primary.name, slots);
  const army = { version: 2, faction: 'rogue-traders', name, pointsLimit: 3000, sequelae: [], config: { allegiance: ['Loyalist'] }, detachments: [p] };
  p.slots[0].unit = E.newSelection('rogue-trader-primus');
  p.slots[0].unit.options.warrants = warrants;
  command.forEach((c, i) => {
    if (c.scion) { const s = E.newSelection('rogue-trader-scion'); s.options.warrants = c.scion; p.slots[1 + i].unit = s; }
    else p.slots[1 + i].unit = fromStrong(E, c.legion, 'centurion');
  });
  E.setArmy(army);
  for (const [defId, legion, units] of dets) {
    const d = E.detachmentFromDef(defId, { ally: legion });
    units.forEach(([id, counts], i) => { d.slots[i].unit = fromStrong(E, legion, id, counts); });
    army.detachments.push(d);
  }
  const pts = check(E, army, name);
  return { army, pts };
}
const TAC20 = { Legionary: 19, Sergeant: 1 };

const out = [];
for (const d of DISCIPLINES) out.push([`court-${d.toLowerCase()}`, court(`Psyker Court (${d})`, [d, d, d, d, d])]);
// the mixed court: Biomantic Rage for the Firedrakes' charge, Force Barrier, Mind-burst, Foresight's Blessing for the
// lascannons, and Conflagration in the Entourage's fight
const MIX = ['Biomancy', 'Telekinesis', 'Telepathy', 'Divination', 'Pyromancy'];
out.push(['court-mixed', court('Psyker Court (mixed)', MIX)]);
out.push(['salamanders-court', guest('Salamanders with a Psyker Court', MIX)]);
const RETINUE = (process.env.RETINUE || 'Biomancy,Telekinesis,Telepathy,Divination,Pyromancy,Thaumaturgy,Telekinesis,Biomancy').split(',');
out.push(['court-retinue', retinue('Psyker Court (eight Psykers)', RETINUE)]);
out.push(['salamanders-court-biomancy', guest('Salamanders with a Biomancy Court', ['Biomancy', 'Biomancy', 'Biomancy', 'Biomancy', 'Biomancy'])]);
// Palatine Blades for the Primus's Apex, two Salamanders Centurions for Pyroclasts and Tactical Support, a Scion's
// Warrant for Iron Hands Gorgons
out.push(['coalition-palatine', coalition('Rogue Trader Coalition (Palatine Blades)', {
  warrants: [W('Salamanders'), W("Emperor's Children")],
  command: [{ legion: 'salamanders' }, { legion: 'salamanders' }, { scion: W('Iron Hands') }],
  dets: [
    ['core-army-vanguard', 'emperors-children', [['palatine-blade-squad'], ['palatine-blade-squad']]],
    ['core-shock-assault', 'salamanders', [['pyroclast-squad'], ['pyroclast-squad']]],
    ['core-tactical-support', 'salamanders', [['tactical-squad', TAC20], ['tactical-squad', TAC20], ['heavy-support-squad'], ['heavy-support-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad']]],
  ],
})]);
// Firedrakes for the Apex, Pyroclasts, and Iron Hands Gorgons and Tactical Squads under their own Centurions
out.push(['coalition-firedrake', coalition('Rogue Trader Coalition (Firedrakes)', {
  warrants: [W('Salamanders'), W('Iron Hands')],
  command: [{ legion: 'salamanders' }, { legion: 'iron-hands' }, { legion: 'iron-hands' }],
  dets: [
    ['core-army-vanguard', 'salamanders', [['firedrake-terminator-squad']]],
    ['core-shock-assault', 'salamanders', [['pyroclast-squad'], ['pyroclast-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad'], ['gorgon-terminator-squad']]],
    ['core-tactical-support', 'iron-hands', [['tactical-squad', TAC20], ['tactical-squad', TAC20], ['heavy-support-squad']]],
  ],
})]);
// Terminators that survive on foot, four Legions' worth: Firedrakes for the Apex, Iron Hands Gorgons under their
// Centurion, and Scions' Warrants for Iron Warriors Tyrants and Death Guard Grave Wardens
out.push(['coalition-terminators', coalition('Rogue Trader Coalition (Terminators)', {
  warrants: [W('Salamanders'), W('Iron Hands')],
  command: [{ legion: 'iron-hands' }, { scion: W('Iron Warriors') }, { scion: W('Death Guard') }],
  dets: [
    ['core-army-vanguard', 'salamanders', [['firedrake-terminator-squad'], ['firedrake-terminator-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad'], ['gorgon-terminator-squad']]],
    ['core-shock-assault', 'iron-warriors', [['tyrant-siege-terminator-squad']]],
    ['core-shock-assault', 'death-guard', [['grave-warden-terminator-squad']]],
  ],
})]);
// The same with Line bodies for the markers: a Scion's Salamanders Warrant brings two Tactical Squads in place of the
// Tyrants
out.push(['coalition-terminators-line', coalition('Rogue Trader Coalition (Terminators and Line)', {
  warrants: [W('Salamanders'), W('Iron Hands')],
  command: [{ legion: 'iron-hands' }, { scion: W('Salamanders') }, { scion: W('Death Guard') }],
  dets: [
    ['core-army-vanguard', 'salamanders', [['firedrake-terminator-squad'], ['firedrake-terminator-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad'], ['gorgon-terminator-squad']]],
    ['core-tactical-support', 'salamanders', [['tactical-squad', TAC20], ['tactical-squad', TAC20]]],
    ['core-shock-assault', 'death-guard', [['grave-warden-terminator-squad']]],
  ],
})]);
// The Salamanders strength list trading its four Predators for a Rogue Trader Detachment: a Primus whose Warrant
// brings an Army Vanguard of Palatine Blades
out.push(['salamanders-splash', (() => {
  const { E } = loadArmyData('salamanders', ['emperors-children', 'rogue-traders']);
  const army = JSON.parse(JSON.stringify(STRONG));
  army.name = 'Salamanders with a Rogue Trader';
  for (const d of army.detachments) for (const sl of d.slots) if (sl.unit) sl.unit.options = sl.unit.options || {};
  army.detachments = army.detachments.filter((d) => d.defId !== 'core-armoured-support');
  const rt = E.detachmentFromDef('rogue-traders:rogue-trader-detachment');
  rt.slots[0].unit = E.newSelection('rogue-traders:rogue-trader-primus');
  rt.slots[0].unit.options.warrants = [W("Emperor's Children")];
  army.detachments.push(rt);
  E.setArmy(army);
  const av = E.detachmentFromDef('core-army-vanguard', { ally: 'emperors-children' });
  av.slots[0].unit = fromStrong(E, 'emperors-children', 'palatine-blade-squad');
  army.detachments.push(av);
  return { army, pts: check(E, army, army.name) };
})()]);
for (const [file, { army, pts }] of out) {
  fs.writeFileSync(path.join(__dirname, `${file}.json`), JSON.stringify(army, null, 1) + '\n');
  console.log(`${file}: ${pts} pts`);
}
