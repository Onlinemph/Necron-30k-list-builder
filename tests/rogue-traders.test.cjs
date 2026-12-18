// The Rogue Trader Lineage army list: points as printed, the Rogue Trader Detachment, and Imperial Warrants.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createEngine, mergeAlly } = require('../js/engine.js');

const load = (file) => { const window = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), { window }); return window; };
const common = load('data-common.js').ARMY_COMMON;
/** An army as the app builds it: shared BSData weapons, then the allies its list names. */
function armyOf(id, allies = []) {
  const D = load(`data-${id}.js`).ARMY_DATA[id];
  D.weapons = { ranged: D.weapons.ranged.concat(common.weapons.ranged), melee: D.weapons.melee.concat(common.weapons.melee) };
  for (const a of allies) mergeAlly(D, load(`data-${a}.js`).ARMY_DATA[a], a);
  const E = createEngine(D);
  const slots = [];
  for (const d of D.forceorg.primary.slots) for (let i = 0; i < (d.count ?? 1); i++) slots.push({ role: d.role, prime: i < (d.prime || 0) });
  const army = { version: 2, faction: id, name: '', pointsLimit: 3000, sequelae: [], config: { allegiance: ['Loyalist'] }, detachments: [E.makeDetachment('primary', D.forceorg.primary.name, slots)] };
  return { D, E, army };
}
const place = (E, slot, id) => (slot.unit = E.newSelection(id));
const ids = (E, slot, det) => [...E.unitsForSlot(slot, det).map((u) => u.id)];
const errors = (E, army) => E.armyIssues(army).filter((i) => i.level === 'error' && !/must take/.test(i.msg)).map((i) => i.msg);

test('Rogue Traders: printed points', () => {
  const { D, E } = armyOf('rogue-traders');
  assert.equal(E.unitPoints(E.newSelection('rogue-trader-scion')), 55);
  assert.equal(E.unitPoints(E.newSelection('rogue-trader-primus')), 80, 'a Scion replaced with a Primus: 55 + 25');
  const ent = E.newSelection('rogue-trader-entourage');
  assert.equal(E.unitPoints(ent), 30);
  ent.counts.Armsman = 15;
  assert.equal(E.unitPoints(ent), 30 + 12 * 7);
  ent.counts.Armsman = 16;
  assert.ok(E.unitIssues(ent).some((i) => /at most 15 Armsman/.test(i.msg)));
  // 10 Armsmen: a Duellist (+30), the rest Heavy (+4 each), melta bombs for all (+5 each), one paired swap (+10)
  ent.counts.Armsman = 10;
  Object.assign(ent.options, { duellist: 1, 'duellist-weapon': 'Power axe', heavy: 9, 'melta-bombs': true, lasrifle: { 'Bolt pistol and power sword': 1 } });
  assert.equal(E.unitPoints(ent), 30 + 7 * 7 + 30 + 9 * 4 + 10 * 5 + 10);
  assert.deepEqual(E.unitIssues(ent), []);
  const rows = E.effectiveModels(ent);
  assert.ok(rows.some((r) => r.model === 'Duellist' && r.items.includes('Power axe') && /Champion/.test(r.unitType)));
  assert.ok(rows.some((r) => r.model === 'Heavy Armsman' && r.profile.SAV === '3+'));
  // list prices as printed
  const list = (id) => Object.fromEntries(D.lists.find((l) => l.id === id).items.map((x) => [x.name, x.points]));
  assert.deepEqual([list('rt-weapons')['Thunder hammer'], list('rt-weapons')['Blast pistol'], list('rt-weapons')['Power sword']], [15, 3, 5]);
  assert.deepEqual([list('rt-rare-weapons')['Corposant stave'], list('rt-special-weapons').Meltagun, list('rt-wargear')['Cyber-familiar']], [10, 20, 20]);
});

test('Rogue Traders: Heavy Armsmen are all or none, and one of each specialist', () => {
  const { E } = armyOf('rogue-traders');
  const ent = E.newSelection('rogue-trader-entourage');
  ent.counts.Armsman = 6;
  ent.options.mystic = 1;
  ent.options.heavy = 4;
  assert.ok(E.unitIssues(ent).some((i) => /upgrade every Armsman to Heavy Armsman, or none \(1 left\)/.test(i.msg)));
  ent.options.heavy = 5;
  assert.deepEqual(E.unitIssues(ent), []);
  const mystic = E.effectiveModels(ent).find((r) => r.model === 'Mystic');
  assert.ok(mystic.traits.includes('Psyker'), 'the Mystic is a Psyker');
  assert.ok(!E.effectiveModels(ent).find((r) => r.model === 'Heavy Armsman').traits.includes('Psyker'));
  ent.options.mystic = 2;
  assert.ok(E.unitIssues(ent).some((i) => /too many models swapped for Mystic/.test(i.msg)));
  // a Psyker Rogue Trader must pick a Discipline
  const sc = E.newSelection('rogue-trader-scion');
  sc.options.psyker = true;
  assert.equal(E.unitPoints(sc), 80);
  assert.ok(E.unitIssues(sc).some((i) => /must take/.test(i.msg)));
  sc.options.discipline = 'Telepathy';
  assert.deepEqual(E.unitIssues(sc), []);
  assert.ok(E.effectiveModels(sc)[0].traits.includes('Psyker'));
  // the weapon swaps are one item for the laspistol, the sabre or both
  sc.options['swap-laspistol'] = 'Plasma pistol';
  sc.options['swap-sabre'] = 'Power fist';
  assert.ok(E.unitIssues(sc).some((i) => /can't be combined/.test(i.msg)));
});

test('Rogue Traders: the Rogue Trader Detachment is the Primary Detachment', () => {
  const { D, E, army } = armyOf('rogue-traders');
  assert.equal(D.forceorg.primary.name, 'Rogue Trader Detachment');
  const p = army.detachments[0];
  assert.deepEqual(p.slots.map((s) => s.role + (s.prime ? '*' : '')), ['High Command', 'Command*', 'Command', 'Command', 'Transport', 'Transport', 'Retinue']);
  assert.ok(E.isRogueTraderDet(p));
  assert.deepEqual(ids(E, p.slots[0], p), ['rogue-trader-primus']);
  assert.deepEqual(ids(E, p.slots[6], p), ['rogue-trader-entourage']);
  assert.deepEqual(ids(E, p.slots[4], p), [], 'no Rogue Trader Transports in the printed list');
});

test('Imperial Warrant: a Warrant opens the Command slots to its army lists', () => {
  const { E, army } = armyOf('rogue-traders', ['mechanicum', 'skitarii-conclaves', 'solar-auxilia']);
  const p = army.detachments[0];
  const sc = place(E, p.slots[1], 'rogue-trader-scion');
  E.setArmy(army);
  assert.deepEqual(ids(E, p.slots[2], p), ['rogue-trader-scion'], 'no Warrant, no other army lists');
  sc.options.warrants = 'Warrant of the Mechanicum';
  E.setArmy(army);
  assert.deepEqual(E.warrantArmies(army).sort(), ['mechanicum', 'skitarii-conclaves']);
  const cmd = ids(E, p.slots[2], p);
  assert.ok(cmd.includes('mechanicum:magos') && cmd.some((id) => id.startsWith('skitarii-conclaves:')));
  assert.ok(!cmd.some((id) => id.startsWith('solar-auxilia:')), 'loaded, but no Warrant names it');
  assert.ok(!ids(E, p.slots[0], p).some((id) => id.includes(':')), 'High Command stays the Primus');
  assert.ok(!ids(E, p.slots[4], p).length && !ids(E, p.slots[6], p).some((id) => id.includes(':')), 'only Command choices come in');
  // a warrant unit whose Warrant goes away is flagged
  place(E, p.slots[2], 'mechanicum:magos');
  assert.deepEqual(errors(E, army), []);
  sc.options.warrants = null;
  assert.ok(errors(E, army).some((m) => /Magos needs a Rogue Trader with an Imperial Warrant for the Mechanicum army list/.test(m)));
});

test('Imperial Warrant: each Rogue Trader and warrant unit unlocks one detachment of its own lists', () => {
  const { E, army } = armyOf('rogue-traders', ['mechanicum', 'skitarii-conclaves']);
  const p = army.detachments[0];
  place(E, p.slots[0], 'rogue-trader-primus');
  const sc = place(E, p.slots[1], 'rogue-trader-scion');
  sc.options.warrants = 'Warrant of the Mechanicum';
  E.setArmy(army);
  place(E, p.slots[2], 'mechanicum:magos');
  const add = (id, ally) => { const d = E.detachmentFromDef(id, ally ? { ally } : undefined); army.detachments.push(d); return d; };
  add('core-armoured-fist', 'mechanicum'); // the Magos
  add('core-tactical-support', 'mechanicum'); // the Scion's Warrant
  add('core-combat-retinue'); // the Primus: an Apex Detachment of Rogue Trader units
  assert.deepEqual(errors(E, army), []);
  add('core-first-strike', 'mechanicum');
  assert.ok(errors(E, army).some((m) => /First Strike \(Mechanicum\) isn't unlocked/.test(m)));
  army.detachments.pop();
  // a second Apex: only the Primus unlocks one
  add('core-combat-retinue');
  assert.ok(errors(E, army).some((m) => /Only the Rogue Trader Primus unlocks an Apex Detachment/.test(m)));
  army.detachments.pop();
  // the Warrant moves to the Primus and the Magos goes: the Primus covers one of the three, and the Scion,
  // with no Warrant of its own, can only unlock a detachment of Rogue Trader units
  sc.options.warrants = null;
  p.slots[0].unit.options.warrants = ['Warrant of the Mechanicum'];
  p.slots[2].unit = null;
  E.setArmy(army);
  assert.equal(errors(E, army).filter((m) => /isn't unlocked/.test(m)).length, 2);
  // with no Warrant at all, Mechanicum detachments are ordinary allies again
  p.slots[0].unit.options.warrants = [];
  E.setArmy(army);
  assert.ok(errors(E, army).some((m) => /Mechanicum detachments need an Allied Detachment/.test(m)));
});

test('Rogue Trader Detachment in another army: no units of its Faction, and not with Knights or Custodes', () => {
  const { D, E, army } = armyOf('ultramarines', ['rogue-traders', 'solar-auxilia', 'blood-angels']);
  const rt = E.detachmentFromDef('rogue-traders:rogue-trader-detachment');
  army.detachments.push(rt);
  assert.equal(rt.kind, 'rogue trader');
  assert.equal(rt.ally, 'rogue-traders');
  assert.ok(E.isRogueTraderDet(rt));
  E.setArmy(army);
  assert.deepEqual(ids(E, rt.slots[0], rt), ['rogue-traders:rogue-trader-primus']);
  const pr = place(E, rt.slots[0], 'rogue-traders:rogue-trader-primus');
  pr.options.warrants = ['Warrant of the Imperialis Auxilia', 'Warrant of the Legiones Astartes (Blood Angels)'];
  // the Rogue Traders' own wargear lists come with them
  const swap = E.optionsOf(pr).find((o) => o.id === 'swap-both');
  assert.ok(E.choicesFor(swap, pr).some((c) => c.name === 'Archaeotech pistol' && c.points === 15));
  pr.options['swap-both'] = 'Archaeotech pistol';
  assert.equal(E.unitPoints(pr), 95);
  assert.ok(D.weapons.ranged.some((w) => w.name === 'Archaeotech pistol'));
  E.setArmy(army);
  const cmd = ids(E, rt.slots[1], rt);
  assert.ok(cmd.some((id) => id.startsWith('solar-auxilia:')));
  assert.ok(!cmd.some((id) => id.startsWith('blood-angels:')), 'Legion units share the Ultramarines Primary Detachment\'s Faction');
  assert.ok(!ids(E, army.detachments[0].slots.find((s) => s.role === 'Command'), army.detachments[0]).some((id) => id.includes(':')));
  place(E, rt.slots[1], cmd.find((id) => /solar-auxilia:.*command/.test(id)));
  army.detachments.push(E.detachmentFromDef('core-armoured-fist', { ally: 'solar-auxilia' }));
  army.detachments.push(E.detachmentFromDef('core-combat-retinue', { ally: 'rogue-traders' }));
  assert.deepEqual(errors(E, army), []);
  // one per army
  army.detachments.push(E.detachmentFromDef('rogue-traders:rogue-trader-detachment'));
  assert.ok(errors(E, army).some((m) => /Only one Rogue Trader Detachment/.test(m)));
  // a Knight Household army can't take one
  const k = armyOf('questoris-familia', ['rogue-traders']);
  k.army.detachments.push(k.E.detachmentFromDef('rogue-traders:rogue-trader-detachment'));
  assert.ok(errors(k.E, k.army).some((m) => /can't join a Questoris Familia army/.test(m)));
});

test('Rogue Traders join other armies through their own detachment in the army index', () => {
  const a = load('armies.js').ARMY_INDEX.find((x) => x.id === 'rogue-traders');
  assert.equal(a.group, 'Imperium & Traitors');
  assert.equal(a.joinsAs.id, 'rogue-trader-detachment');
  assert.deepEqual([...a.joinsAs.notWith], ['questoris-familia', 'legio-custodes']);
  assert.equal(a.joinsAs.slots[0].only[0], 'rogue-trader-primus');
});
