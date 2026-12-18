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
/** Required picks left open take the cheapest choice (the first, on a tie). */
function fillRequired(E, sel) {
  for (const o of E.optionsOf(sel)) {
    if (!o.required || sel.options[o.id]) continue;
    const c = [...E.choicesFor(o, sel)].sort((a, b) => (a.points || 0) - (b.points || 0))[0];
    if (!c) continue;
    const picks = (o.required && o.required.picks) || o.perModelPicks || 1;
    sel.options[o.id] = o.kind === 'perModel' ? { [c.name]: (E.modelCounts(sel)[o.model] || 1) * picks } : o.kind === 'any' ? [c.name] : c.name;
  }
  return sel;
}
/**
 * A Rogue Trader army: a plain Primus with two Warrants, three Command slots (a warrant Centurion, or a Scion with a
 * Warrant of its own), and one detachment for each: [defId, legion, [units]].
 */
function coalition(name, { warrants, command, dets }) {
  const allies = [...new Set([...dets.map((d) => d[1]), ...command.filter((c) => c.unit).map((c) => c.unit.split(':')[0])])].sort();
  const { D, E } = loadArmyData('rogue-traders', allies);
  const slots = [];
  for (const d of D.forceorg.primary.slots) for (let i = 0; i < (d.count ?? 1); i++) slots.push({ role: d.role, prime: i < (d.prime || 0) });
  const p = E.makeDetachment('primary', D.forceorg.primary.name, slots);
  const army = { version: 2, faction: 'rogue-traders', name, pointsLimit: 3000, sequelae: [], config: { allegiance: ['Loyalist'] }, detachments: [p] };
  p.slots[0].unit = E.newSelection('rogue-trader-primus');
  p.slots[0].unit.options.warrants = warrants;
  command.forEach((c, i) => {
    if (c.scion) { const s = E.newSelection('rogue-trader-scion'); s.options.warrants = c.scion; p.slots[1 + i].unit = s; }
    else if (c.unit) { const s = E.newSelection(c.unit); Object.assign(s.options, c.options || {}); p.slots[1 + i].unit = fillRequired(E, s); }
    else p.slots[1 + i].unit = fromStrong(E, c.legion, 'centurion');
  });
  E.setArmy(army);
  for (const [defId, legion, units] of dets) {
    const d = E.detachmentFromDef(defId, { ally: legion });
    // a unit as a Legion's strength list fields it ([id, counts]), or one made here ({ id, options, counts })
    units.forEach((x, i) => {
      if (!x) return; // a slot left empty
      if (Array.isArray(x)) { d.slots[i].unit = fromStrong(E, legion, x[0], x[1]); return; }
      const sel = E.newSelection(`${legion}:${x.id}`);
      Object.assign(sel.options, x.options || {});
      Object.assign(sel.counts, x.counts || {});
      if (x.primeAdvantage) sel.primeAdvantage = x.primeAdvantage;
      d.slots[i].unit = fillRequired(E, sel);
    });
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
// ---------- Imperialis Auxilia and Mechanicum units ----------
// A screen of every Solar Auxilia, Imperialis Militia, Mechanicum and Skitarii unit with the simulator's combat maths
// (see the simulator README) put Charonite Ogryns first among them (a full section trades nearly what a full Firedrake
// squad does), and Rapier Sections with laser destroyers ahead of a lascannon Predator at long range; Lasrifle Sections are
// twenty Line bodies for 90 points. These lists put them in the Terminator coalition, and in one with no Legion units.
const AUX = 'Warrant of the Imperialis Auxilia', MECH = 'Warrant of the Mechanicum';
const OGRYNS = (n) => ({ id: 'charonite-ogryn-section', counts: { 'Charonite ogryn': n } });
const RAPIERS = (n) => ({ id: 'rapier-section', options: { 'rapier-carrier-exchange-gravis-multi-las': { 'Laser destroyer': n } }, counts: { 'Rapier Gunner': n } });
const LASRIFLES = { id: 'lasrifle-section', counts: { Auxiliary: 19 } };
const KRIOS = { id: 'krios-venator' };
// the Tyrants' Scion takes an Imperialis Auxilia Warrant: two sections of Charonite Ogryns
out.push(['coalition-ogryns', coalition('Rogue Trader Coalition (Terminators and Ogryns)', {
  warrants: [W('Salamanders'), W('Iron Hands')],
  command: [{ legion: 'iron-hands' }, { scion: AUX }, { scion: W('Death Guard') }],
  dets: [
    ['core-army-vanguard', 'salamanders', [['firedrake-terminator-squad'], ['firedrake-terminator-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad'], ['gorgon-terminator-squad']]],
    ['core-shock-assault', 'solar-auxilia', [OGRYNS(9), OGRYNS(5)]],
    ['core-shock-assault', 'death-guard', [['grave-warden-terminator-squad']]],
  ],
})]);
// both Scions take the Imperialis Auxilia Warrant: Ogryns, and Rapiers and Lasrifles in place of the Grave Wardens
out.push(['coalition-auxilia', coalition('Rogue Trader Coalition (Terminators and Auxilia)', {
  warrants: [W('Salamanders'), W('Iron Hands')],
  command: [{ legion: 'iron-hands' }, { scion: AUX }, { scion: AUX }],
  dets: [
    ['core-army-vanguard', 'salamanders', [['firedrake-terminator-squad'], ['firedrake-terminator-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad'], ['gorgon-terminator-squad']]],
    ['core-shock-assault', 'solar-auxilia', [OGRYNS(9), OGRYNS(5)]],
    ['core-tactical-support', 'solar-auxilia', [LASRIFLES, null, RAPIERS(3), RAPIERS(3)]],
  ],
})]);
// no Legion units: the Primus's Warrants for the Imperialis Auxilia and the Mechanicum, an Auxilia Command Section
// and a Magos in the Command slots; four sections of Ogryns, Rapiers and Lasrifles, Krios Venators
out.push(['auxilia-mechanicum', coalition('Rogue Trader Auxilia and Mechanicum', {
  warrants: [AUX, MECH],
  command: [{ unit: 'solar-auxilia:tactical-command-section' }, { unit: 'solar-auxilia:line-command-section' }, { unit: 'mechanicum:magos' }],
  dets: [
    ['core-shock-assault', 'solar-auxilia', [OGRYNS(9), OGRYNS(9)]],
    ['core-shock-assault', 'solar-auxilia', [OGRYNS(9), OGRYNS(9)]],
    ['core-tactical-support', 'solar-auxilia', [LASRIFLES, LASRIFLES, RAPIERS(3), RAPIERS(3)]],
    ['core-armoured-support', 'mechanicum', [KRIOS, KRIOS, KRIOS, KRIOS]],
  ],
})]);
/**
 * The Salamanders strength list with one of its detachments (dropDefId) traded for a Rogue Trader Primus whose
 * Warrant brings one detachment of another army list in its place: [defId, army, [units]].
 */
function splash(name, dropDefId, warrant, [defId, armyId, units]) {
  const { E } = loadArmyData('salamanders', [armyId, 'rogue-traders']);
  const army = JSON.parse(JSON.stringify(STRONG));
  army.name = name;
  for (const d of army.detachments) for (const sl of d.slots) if (sl.unit) sl.unit.options = sl.unit.options || {};
  army.detachments = army.detachments.filter((d) => d.defId !== dropDefId);
  const rt = E.detachmentFromDef('rogue-traders:rogue-trader-detachment');
  rt.slots[0].unit = E.newSelection('rogue-traders:rogue-trader-primus');
  rt.slots[0].unit.options.warrants = [warrant];
  army.detachments.push(rt);
  E.setArmy(army);
  const d = E.detachmentFromDef(defId, { ally: armyId });
  units.forEach((x, i) => {
    if (!x) return;
    const sel = E.newSelection(`${armyId}:${x.id}`);
    Object.assign(sel.options, x.options || {});
    Object.assign(sel.counts, x.counts || {});
    d.slots[i].unit = fillRequired(E, sel);
  });
  army.detachments.push(d);
  return { army, pts: check(E, army, name) };
}
// its lascannon Heavy Support Squads traded for Lasrifle Sections and laser-destroyer Rapiers
out.push(['salamanders-rapiers', splash('Salamanders with Rapiers', 'core-tactical-support', AUX,
  ['core-tactical-support', 'solar-auxilia', [LASRIFLES, LASRIFLES, RAPIERS(4), RAPIERS(2)]])]);
// its Pyroclasts traded for Charonite Ogryns, a Thanatar, or two Militia Thunderbolts
out.push(['salamanders-ogryns', splash('Salamanders with Ogryns', 'core-shock-assault', AUX,
  ['core-shock-assault', 'solar-auxilia', [OGRYNS(6)]])]);
out.push(['salamanders-thanatar', splash('Salamanders with a Thanatar', 'core-shock-assault', MECH,
  ['core-heavy-support', 'mechanicum', [{ id: 'thanatar-siege-maniple', options: { 'unit-cavas-or-calix': 'Calix Configuration' } }]])]);
out.push(['salamanders-thunderbolts', splash('Salamanders with Thunderbolts', 'core-shock-assault', AUX,
  ['core-first-strike', 'imperialis-militia', [{ id: 'militia-thunderbolt-heavy-fighter' }, { id: 'militia-thunderbolt-heavy-fighter' }]])]);
// Rapiers for the Predators too: the Primus brings Lasrifles and Rapiers for the Heavy Support, a Scion with its own
// Auxilia Warrant two more Rapier Sections for the Armoured Support
out.push(['salamanders-rapier-line', (() => {
  const { army } = splash('Salamanders with a Rapier line', 'core-tactical-support', AUX,
    ['core-tactical-support', 'solar-auxilia', [LASRIFLES, LASRIFLES, RAPIERS(4), RAPIERS(2)]]);
  const { E } = loadArmyData('salamanders', ['rogue-traders', 'solar-auxilia']);
  army.detachments = army.detachments.filter((d) => d.defId !== 'core-armoured-support');
  const rt = army.detachments.find((d) => d.defId === 'rogue-traders:rogue-trader-detachment');
  rt.slots[1].unit = E.newSelection('rogue-traders:rogue-trader-scion');
  rt.slots[1].unit.options.warrants = AUX;
  E.setArmy(army);
  const d = E.detachmentFromDef('core-tactical-support', { ally: 'solar-auxilia' });
  [RAPIERS(4), RAPIERS(3)].forEach((x, i) => {
    const sel = E.newSelection(`solar-auxilia:${x.id}`);
    Object.assign(sel.options, x.options); Object.assign(sel.counts, x.counts);
    d.slots[2 + i].unit = sel;
  });
  army.detachments.push(d);
  return { army, pts: check(E, army, army.name) };
})()]);
// the Terminator coalition with Rapiers for the Grave Wardens
out.push(['coalition-terminators-rapiers', coalition('Rogue Trader Coalition (Terminators and Rapiers)', {
  warrants: [W('Salamanders'), W('Iron Hands')],
  command: [{ legion: 'iron-hands' }, { scion: W('Iron Warriors') }, { scion: AUX }],
  dets: [
    ['core-army-vanguard', 'salamanders', [['firedrake-terminator-squad'], ['firedrake-terminator-squad']]],
    ['core-shock-assault', 'iron-hands', [['gorgon-terminator-squad'], ['gorgon-terminator-squad']]],
    ['core-shock-assault', 'iron-warriors', [['tyrant-siege-terminator-squad']]],
    ['core-tactical-support', 'solar-auxilia', [null, null, RAPIERS(4), RAPIERS(4)]],
  ],
})]);
// ---------- Mechanicum units with their Taghma rules ----------
/** A unit made here: { id, options, counts } under the army's prefix, required picks the cheapest. */
function made(E, armyId, x) {
  const sel = E.newSelection(`${armyId}:${x.id}`);
  Object.assign(sel.options, x.options || {});
  Object.assign(sel.counts, x.counts || {});
  if (x.primeAdvantage) sel.primeAdvantage = x.primeAdvantage;
  return fillRequired(E, sel);
}
const MAGOS = (taghma) => ({ id: 'magos', options: { 'unit-mechanicum-sub-faction': taghma } });
/**
 * The Salamanders strength list with some detachments (drop: defIds) traded for a Rogue Trader Detachment: a
 * Primus with these Warrants and warrant Command units, and the detachments they unlock ([defId, army, [units]]).
 */
function withRogueTrader(name, { drop, warrants, command, dets }) {
  const allies = [...new Set(['rogue-traders', ...dets.map((d) => d[1]), ...command.map((c) => c[0])])].sort();
  const { E } = loadArmyData('salamanders', allies);
  const army = JSON.parse(JSON.stringify(STRONG));
  army.name = name;
  for (const d of army.detachments) for (const sl of d.slots) if (sl.unit) sl.unit.options = sl.unit.options || {};
  army.detachments = army.detachments.filter((d) => !drop.includes(d.defId));
  const rt = E.detachmentFromDef('rogue-traders:rogue-trader-detachment');
  rt.slots[0].unit = E.newSelection('rogue-traders:rogue-trader-primus');
  rt.slots[0].unit.options.warrants = warrants;
  army.detachments.push(rt);
  E.setArmy(army);
  command.forEach(([armyId, x], i) => { rt.slots[1 + i].unit = made(E, armyId, x); });
  E.setArmy(army);
  for (const [defId, armyId, units] of dets) {
    const d = E.detachmentFromDef(defId, { ally: armyId });
    units.forEach((x, i) => { if (x) d.slots[i].unit = made(E, armyId, x); });
    army.detachments.push(d);
  }
  return { army, pts: check(E, army, name) };
}
const CASTELLAX = (n) => ({ id: 'castellax-battle-maniple', counts: { Castellax: n } });
const DESTRUCTORS = (n) => ({ id: 'castellax-destructor-maniple', counts: { Castellax: n } });
const THALLAX = (n) => ({ id: 'thallax-cohort', counts: { Thallax: n } });
const URSARAX = (n) => ({ id: 'ursarax-cohort', counts: { Ursarax: n } });
// Castellax with a Cybernetica Magos (The Deus Machina lets their unit hold markers; Comptroller adds 2 VP there),
// for the Pyroclasts and the Predators
out.push(['salamanders-castellax', withRogueTrader('Salamanders with Castellax', {
  drop: ['core-shock-assault', 'core-armoured-support'], warrants: [MECH],
  command: [['mechanicum', MAGOS('Cybernetica')]],
  dets: [
    ['core-shock-assault', 'mechanicum', [DESTRUCTORS(3), DESTRUCTORS(3)]],
    ['core-tactical-support', 'mechanicum', [null, null, CASTELLAX(3), CASTELLAX(2)]],
  ],
})]);
// Thallax with a Reductor Magos (Wall Breaker, Comptroller), and Ursarax, for the Pyroclasts and the Predators
out.push(['salamanders-thallax', withRogueTrader('Salamanders with Thallax', {
  drop: ['core-shock-assault', 'core-armoured-support'], warrants: [MECH],
  command: [['mechanicum', MAGOS('Reductor')]],
  dets: [
    ['core-tactical-support', 'mechanicum', [null, null, THALLAX(9), THALLAX(8)]],
    ['core-shock-assault', 'mechanicum', [URSARAX(7)]],
  ],
})]);
// a Rogue Trader army on Mechanicum: Myrmidons and an Arlatax Paragon of Metal for the Primus's Apex, Magi with
// Castellax and Thallax, and Auxilia Lasrifles and Rapiers under a Line Command Section to hold markers
out.push(['mechanicum-rt', coalition('Rogue Trader Mechanicum', {
  warrants: [MECH, AUX],
  command: [{ unit: 'mechanicum:magos', options: { 'unit-mechanicum-sub-faction': 'Cybernetica' } }, { unit: 'mechanicum:magos', options: { 'unit-mechanicum-sub-faction': 'Reductor' } }, { unit: 'solar-auxilia:line-command-section' }],
  dets: [
    ['core-army-vanguard', 'mechanicum', [{ id: 'arlatax-battle-maniple', primeAdvantage: 'Paragon of Metal', counts: { Arlatax: 4 } }, { id: 'myrmidon-destructor-host', counts: { Destructor: 6 } }, { id: 'myrmidon-destructor-host', counts: { Destructor: 6 } }]],
    ['core-shock-assault', 'mechanicum', [DESTRUCTORS(6), DESTRUCTORS(6)]],
    ['core-tactical-support', 'mechanicum', [null, null, THALLAX(9), THALLAX(9)]],
    ['core-tactical-support', 'solar-auxilia', [LASRIFLES, LASRIFLES, RAPIERS(3), RAPIERS(2)]],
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
