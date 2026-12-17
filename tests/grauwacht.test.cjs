// Grauwacht house army through the same engine.
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../data/grauwacht.json');
const common = require('../data/bsdata/common.json');
const { createEngine } = require('../js/engine.js');

const E = createEngine(data);
const sel = (id, h = 'Eisental') => { const s = E.newSelection(id); if (s.arkana === null) s.arkana = h; return s; };
const errs = (s) => E.unitIssues(s).filter((i) => i.level === 'error');
const army = (dets) => ({ pointsLimit: 3000, sequelae: [], config: {}, detachments: dets });
const unit = (id) => data.units.find((u) => u.id === id);
const eff = (id, h) => E.effectiveModels(sel(id, h));
const ids = (det, role) => E.unitsForSlot(det.slots.find((s) => s.role === role), det).map((u) => u.id).sort();
const base = (id) => unit(id).basePoints;
const extra = (id) => unit(id).models[0].costPerExtra;

test('Hold is the per-unit choice, each with a Tactica and a Cost; Ilse Vantorr is locked to Aschfeld', () => {
  assert.equal(data.meta.name, 'Grauwacht');
  assert.equal(E.choiceLabel, 'Hold');
  assert.deepEqual(E.ARKANA, ['Aschfeld', 'Eisental', 'Sturmhof', 'Glasberg']);
  for (const h of E.ARKANA) assert.ok(data.arkana.some((a) => a.name === h && /Tactica:.*Cost:/s.test(a.harbinger.text)), h);
  assert.ok(errs(E.newSelection('grenadier-squad')).some((i) => /Hold/.test(i.msg)), 'a Grauwacht unit must pick one');
  assert.equal(E.arkanaOf(E.newSelection('ilse-vantorr')), 'Aschfeld');
  assert.ok(unit('ilse-vantorr').unique);
});

test('every unit starts at its base cost with no errors, and every option resolves', () => {
  for (const u of data.units) {
    const s = sel(u.id);
    assert.equal(E.unitPoints(s), u.basePoints, u.id);
    assert.deepEqual(errs(s), [], u.id);
    for (const o of E.optionsOf(s)) assert.ok(E.choicesFor(o, s).length > 0, `${u.id}/${o.id}`);
  }
});

test('the army is human: T3 in the line, T5 in a hardsuit, and everyone wears Sealed Plate', () => {
  assert.ok(data.units.every((u) => (u.traits || []).includes('Grauwacht')));
  assert.ok(!data.units.some((u) => (u.traits || []).includes('Xenos')));
  for (const id of ['grenadier-squad', 'ash-levy', 'stormgrenadiers', 'oathplate-wardens', 'hold-marshal']) assert.equal(unit(id).models[0].profile.T, 3, id);
  for (const id of ['hardsuit-lance', 'fire-lance']) {
    assert.equal(unit(id).models[0].profile.T, 5, id);
    assert.equal(unit(id).models[0].unitType, 'Infantry (Heavy)', id);
  }
  for (const u of data.units.filter((x) => !x.models.some((m) => /Vehicle/.test(m.unitType)))) assert.ok(u.specialRules.includes('Sealed Plate'), u.id);
  // the conscripts and scouts don't drill the volley; everyone else on foot does
  for (const u of data.units.filter((x) => x.models.every((m) => /^Infantry/.test(m.unitType)) && !(x.traits || []).includes('Hardsuit')))
    assert.equal(u.specialRules.includes('Volley Drill'), !['ash-levy', 'ash-pathfinders'].includes(u.id), u.id);
});

test('core weapons are the BSData profiles; Mag weapons carry the Mag trait', () => {
  const theirs = new Map([...common.weapons.ranged, ...common.weapons.melee].map((w) => [w.name, w]));
  const shared = [...data.weapons.ranged, ...data.weapons.melee].filter((w) => theirs.has(w.name));
  assert.ok(shared.length >= 15, `${shared.length} core profiles`);
  const stats = (w) => JSON.stringify(['R', 'FP', 'RS', 'IM', 'AM', 'SM', 'AP', 'D', 'specialRules'].map((k) => w[k]).concat([(w.modes || []).map(stats)]));
  for (const w of shared) assert.equal(stats(w), stats(theirs.get(w.name)), w.name);
  const mag = data.weapons.ranged.filter((w) => /^Mag-|mag-/.test(w.name));
  assert.ok(mag.length >= 6);
  for (const w of mag) assert.ok(w.traits.includes('Mag'), w.name);
  const rifle = data.weapons.ranged.find((w) => w.name === 'Mag-rifle');
  assert.deepEqual([rifle.R, rifle.FP, rifle.RS, rifle.AP, rifle.D], [30, 1, 4, 5, 1]);
});

test('the army rules use modifiers and statuses, never re-rolls', () => {
  const texts = [...data.rules.specialRules, ...data.rules.reactions, ...data.rules.gambits, ...data.wargear, ...data.grantedPrimeAdvantages,
    ...data.arkana.map((a) => a.harbinger), ...data.units.flatMap((u) => u.unitRules || [])].map((r) => r.text);
  for (const t of texts) assert.doesNotMatch(t, /re-?roll/i);
  const drill = data.rules.specialRules.find((r) => r.name === 'Volley Drill').text;
  assert.match(drill, /Stationary.*\+1 to the result of Hit Tests.*five or more.*Mag Trait/s);
  const plate = data.rules.specialRules.find((r) => r.name === 'Sealed Plate').text;
  assert.match(plate, /Fear \(X\).*Panic \(X\).*Poisoned \(X\)/s);
});

test('Hold Tacticas change the statline and rules', () => {
  const g = (h) => eff('grenadier-squad', h)[0];
  assert.ok(g('Aschfeld').rules.includes('Shrouded (6+)') && g('Aschfeld').rules.includes('Move Through Cover'));
  assert.equal(g('Aschfeld').profile.I, 2);
  assert.equal(g('Eisental').profile.M, 5);
  assert.ok(g('Sturmhof').rules.includes('Impact (A)') && !g('Sturmhof').rules.includes('Volley Drill'));
  assert.equal(g('Glasberg').profile.WS, 2);
  assert.ok(g('Glasberg').reminders.some((r) => /\+6" range/.test(r.condition)));
  assert.ok(eff('warden-battle-tank', 'Eisental')[0].rules.includes('Auto-Repair (5+)'));
  assert.ok(eff('hardsuit-lance', 'Eisental')[0].rules.includes('Feel No Pain (6+)'));
  assert.ok(eff('bastion-frame', 'Eisental')[0].rules.includes('Feel No Pain (6+)'));
  assert.ok(!eff('grenadier-squad', 'Eisental')[0].rules.some((r) => /Feel No Pain/.test(r)), 'line infantry get no FNP from Eisental');
  assert.ok(eff('ash-pathfinders', 'Aschfeld')[0].rules.includes('Shrouded (5+)'), 'Aschfeld never makes a better Shrouded worse');
  assert.ok(!eff('warden-battle-tank', 'Aschfeld')[0].rules.includes('Shrouded (6+)'), 'vehicles are not Infantry');
});

test('Grenadiers: one special weapon per five, Hold colours add Leadership, and the Rottmeister can carry a fist', () => {
  const g = sel('grenadier-squad');
  g.counts = { Grenadier: 19 };
  assert.equal(E.optionMax(E.optionsOf(g).find((o) => o.id === 'special'), g), 4);
  g.options.special = { 'Plasma gun': 2, 'Rail rifle': 2 };
  g.options.colours = 'Hold colours';
  g.options['rott-melee'] = 'Power fist';
  assert.equal(E.unitPoints(g), base('grenadier-squad') + 10 * extra('grenadier-squad') + 4 * 10 + 10 + 10);
  assert.deepEqual(errs(g), []);
  const groups = E.effectiveModels(g);
  assert.ok(groups.filter((x) => x.name === 'Grenadier').every((x) => x.profile.LD === 8));
  assert.ok(groups.some((x) => x.items.includes('Plasma gun')) && groups.some((x) => x.items.includes('Rail rifle')));
  assert.ok(groups.find((x) => x.name === 'Rottmeister').items.includes('Power fist'));
});

test('hardsuits: claws swap for guns, one Lance-Pilot, and the Fire Lance can take rail cannons', () => {
  const h = sel('hardsuit-lance');
  h.counts = { Hardsuit: 5 };
  h.options.pilot = 1;
  h.options.arm = { 'Rotary mag-cannon': 2 };
  assert.equal(E.unitPoints(h), base('hardsuit-lance') + 2 * extra('hardsuit-lance') + 10 + 2 * 5);
  const groups = E.effectiveModels(h);
  assert.equal(groups.find((x) => x.name === 'Lance-Pilot').count, 1);
  assert.ok(groups.some((x) => x.items.includes('Rotary mag-cannon') && !x.items.includes('Hydraulic claw')));
  const f = sel('fire-lance');
  f.options.arm = { 'Rail cannon': 3 };
  assert.equal(E.unitPoints(f), base('fire-lance') + 45);
});

test('vehicles: sponson and hull swaps cost what they say, and the Iron Crawler carries a full hardsuit lance', () => {
  const c = sel('iron-crawler');
  c.options.sponsons = 'Two Sponson Mounted Rail cannons';
  assert.equal(E.unitPoints(c), base('iron-crawler') + 30);
  assert.ok(E.effectiveModels(c)[0].items.includes('Two Sponson Mounted Rail cannons'));
  assert.ok(!E.effectiveModels(c)[0].items.some((i) => /Mag-repeaters/.test(i)));
  assert.equal(unit('iron-crawler').models[0].profile.CAPACITY, 22, 'seven Bulky (3) hardsuits, or a Lance and its officer');
  const t = sel('warden-battle-tank');
  t.options.hull = 'Hull (Front) Mounted Rail cannon';
  t.options.sponsons = 'Two Sponson Mounted Mag-repeaters';
  assert.equal(E.unitPoints(t), base('warden-battle-tank') + 15 + 15);
});

test('detachments take the right units', () => {
  const bat = E.detachmentFromDef('grenadier-battalion');
  assert.deepEqual(ids(bat, 'Troops'), ['ash-levy', 'grenadier-squad']);
  assert.deepEqual(ids(bat, 'Recon'), ['ash-pathfinders']);
  const co = E.detachmentFromDef('hardsuit-company');
  assert.deepEqual(ids(co, 'Heavy Assault'), ['hardsuit-lance']);
  assert.deepEqual(ids(co, 'Support'), ['fire-lance'], 'only hardsuits in the company Support slot');
  assert.deepEqual(ids(co, 'War Engine'), ['bastion-frame']);
  assert.deepEqual(ids(co, 'Heavy Transport'), ['iron-crawler']);
  const col = E.detachmentFromDef('armoured-column');
  assert.deepEqual(ids(col, 'Armour'), ['breaker-assault-gun', 'warden-battle-tank']);
  const oath = E.detachmentFromDef('the-oathbound');
  assert.deepEqual(ids(oath, 'Elites'), ['oathplate-wardens', 'stormgrenadiers']);
  assert.deepEqual(ids(oath, 'Retinue'), ['oathplate-honour-guard']);
  assert.equal(oath.kind, 'apex');
  const lance = E.detachmentFromDef('iron-lance');
  assert.deepEqual(ids(lance, 'Heavy Assault'), ['hardsuit-lance']);
});

test('the Warlord Detachment fills with the Lord-Warden, the Honour Guard and an Iron Crawler', () => {
  const w = E.makeDetachment('warlord', 'Warlord', [{ role: 'Warlord' }, { role: 'Retinue' }, { role: 'Heavy Transport' }]);
  assert.deepEqual(w.slots.map((s) => E.unitsForSlot(s).map((u) => u.id)), [['lord-warden'], ['oathplate-honour-guard'], ['iron-crawler']]);
  assert.equal(unit('lord-warden').limit, '0-1');
  assert.match(unit('lord-warden').models[0].unitType, /^Paragon/);
});

test('Prime Advantages: Line of Iron for Grenadiers in a Troops slot, Forged Lance for hardsuits', () => {
  const advs = (id) => E.primeAdvantagesFor(sel(id), army([]), null).map((a) => a.name);
  assert.ok(advs('grenadier-squad').includes('Line of Iron'));
  assert.ok(!advs('ash-levy').includes('Line of Iron'));
  assert.ok(advs('hardsuit-lance').includes('Forged Lance'));
  assert.ok(advs('bastion-frame').includes('Forged Lance'));
  assert.ok(!advs('warden-battle-tank').includes('Forged Lance'));
  const g = sel('grenadier-squad');
  g.primeAdvantage = 'Line of Iron';
  const m = E.effectiveModels(g)[0];
  assert.ok(m.rules.includes('Line (2)'));
  assert.equal(m.profile.LD, 8);
  const h = sel('hardsuit-lance');
  h.primeAdvantage = 'Forged Lance';
  assert.equal(E.effectiveModels(h)[0].profile.W, 4);
});

test('the army panel lists the army rules, the reaction, the gambit and the extra Reaction Point', () => {
  const names = data.armyConfig.fixed.map((r) => r.name);
  for (const n of ['Sealed Plate', 'Volley Drill', 'The Watch Answers', 'Interlocking Fire', "Officer's Measure"]) assert.ok(names.includes(n), n);
  assert.ok(data.rules.reactions.some((r) => r.name === 'Interlocking Fire' && /Cost: 1 Reaction Point/.test(r.text)));
  assert.ok(data.rules.gambits.some((g) => g.name === "Officer's Measure"));
});

test('a legal 3,000 point list builds without errors', () => {
  const primary = E.makeDetachment('primary', 'Crusade Primary Detachment', [
    { role: 'High Command' }, { role: 'Command', prime: true }, { role: 'Command' }, { role: 'Command' },
    { role: 'Troops', prime: true }, { role: 'Troops' }, { role: 'Troops' }, { role: 'Troops' },
  ]);
  const put = (det, role, s) => { det.slots.find((x) => x.role === role && !x.unit).unit = s; return s; };
  put(primary, 'High Command', sel('hold-marshal'));
  put(primary, 'Command', sel('keeper-of-names'));
  put(primary, 'Command', sel('sealwright'));
  put(primary, 'Command', sel('line-captain'));
  for (let i = 0; i < 3; i++) put(primary, 'Troops', sel('grenadier-squad', 'Glasberg'));
  const co = E.detachmentFromDef('hardsuit-company');
  put(co, 'Heavy Assault', sel('hardsuit-lance'));
  put(co, 'Heavy Assault', sel('hardsuit-lance'));
  put(co, 'Support', sel('fire-lance'));
  put(co, 'Heavy Transport', sel('iron-crawler'));
  const col = E.detachmentFromDef('armoured-column');
  put(col, 'Armour', sel('warden-battle-tank'));
  put(col, 'Support', sel('siege-howitzer'));
  const a = army([primary, co, col]);
  const bad = E.armyIssues(a).filter((i) => i.level === 'error');
  assert.deepEqual(bad.map((i) => i.msg), []);
});

test('no weapon carries Breaching on top of AP 2, where it would do nothing', () => {
  for (const w of [...data.weapons.ranged, ...data.weapons.melee].flatMap((x) => (x.modes ? x.modes : [x])))
    if (w.AP === 2) assert.ok(!w.specialRules.some((r) => /^Breaching/.test(r)), w.name);
});

test('the Primary Detachment can mix Holds; each Auxiliary and Apex Detachment comes from one', () => {
  const primary = E.makeDetachment('primary', 'Crusade Primary Detachment', [{ role: 'High Command' }, { role: 'Command' }, { role: 'Troops' }, { role: 'Troops' }]);
  primary.slots[0].unit = sel('hold-marshal', 'Glasberg');
  primary.slots[1].unit = sel('line-captain', 'Eisental');
  primary.slots[2].unit = sel('grenadier-squad', 'Aschfeld');
  primary.slots[3].unit = sel('grenadier-squad', 'Sturmhof');
  const col = E.detachmentFromDef('armoured-column');
  col.slots.find((s) => s.role === 'Armour').unit = sel('warden-battle-tank', 'Eisental');
  const a = army([primary, col]);
  assert.ok(!E.armyIssues(a).some((i) => /share one Hold/.test(i.msg)));
  col.slots.find((s) => s.role === 'Support').unit = sel('siege-howitzer', 'Glasberg');
  assert.ok(E.armyIssues(a).some((i) => /Armoured Column: every unit must share one Hold/.test(i.msg)));
});

test('the sim list is legal and close to 3,000 points', () => {
  const list = require('../sim/lists/grauwacht.json');
  const dets = list.detachments.map((d) => {
    const det = d.kind === 'primary' ? E.makeDetachment('primary', d.name, d.slots.map((s) => ({ role: s.role, prime: !!s.prime })))
      : d.kind === 'warlord' ? E.makeDetachment('warlord', d.name, d.slots.map((s) => ({ role: s.role }))) : E.detachmentFromDef(d.defId);
    d.slots.forEach((s, i) => { if (s.unit) det.slots[i].unit = Object.assign(E.newSelection(s.unit.unitId), s.unit, { options: s.unit.options || {} }); });
    return det;
  });
  const a = { pointsLimit: 3000, sequelae: [], config: {}, detachments: dets };
  assert.deepEqual(E.armyIssues(a).filter((i) => i.level === 'error').map((i) => i.msg), []);
  const pts = dets.flatMap((d) => d.slots).filter((s) => s.unit).reduce((t, s) => t + E.unitPoints(s.unit, s), 0);
  assert.ok(pts > 2900 && pts <= 3000, `${pts} points`);
});
