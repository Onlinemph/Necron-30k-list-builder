'use strict';
// Turns a list from the builder (a saved JSON list, a share link, or a list object) into units the simulator can
// fight with. Profiles, rules and wargear come from the builder's own engine, so war-moons, Prime Advantages,
// Legion rules and wargear modifiers apply exactly as they do in the app.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createEngine, mergeAlly, wkey } = require('../../js/engine.js');
const { num, xOf, has } = require('./rules.cjs');

const ROOT = path.join(__dirname, '..', '..');
// BSData Legion lists don't carry the Legion's Trait on each unit, so the army id supplies it
const LEGION_TRAIT = {
  'dark-angels': 'Dark Angels', 'emperors-children': "Emperor's Children", 'iron-warriors': 'Iron Warriors', 'white-scars': 'White Scars',
  'space-wolves': 'Space Wolves', 'imperial-fists': 'Imperial Fists', 'night-lords': 'Night Lords', 'blood-angels': 'Blood Angels',
  'iron-hands': 'Iron Hands', 'world-eaters': 'World Eaters', 'ultramarines': 'Ultramarines', 'death-guard': 'Death Guard',
  'thousand-sons': 'Thousand Sons', 'sons-of-horus': 'Sons of Horus', 'word-bearers': 'Word Bearers', 'salamanders': 'Salamanders',
  'raven-guard': 'Raven Guard', 'alpha-legion': 'Alpha Legion',
};
const cache = new Map();
const dataKey = (id, allies = []) => (allies.length ? `${id}+${allies.join(',')}` : id);
/**
 * An army's data, engine and weapon index. allies: the other army lists the list draws on (its allied detachments
 * and a Rogue Trader's Imperial Warrants), merged in as the app does, so their units come under "<army>:<unit>" ids.
 */
function loadArmyData(id, allies = []) {
  const key = dataKey(id, allies);
  if (cache.has(key)) return cache.get(key);
  const read = (f) => { const window = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), { window }); return window; };
  const common = cache.get('__common') || read('data-common.js').ARMY_COMMON;
  cache.set('__common', common);
  const D = read(`data-${id}.js`).ARMY_DATA[id];
  if (!D) throw new Error(`No army data for "${id}"`);
  for (const a of allies) {
    const A = read(`data-${a}.js`).ARMY_DATA[a];
    if (!A) throw new Error(`No army data for "${a}"`);
    mergeAlly(D, A, a);
  }
  const out = { D, common, E: createEngine(D), weapons: weaponIndex(D, common) };
  cache.set(key, out);
  return out;
}
/** The data a built unit came from (its list's army with that list's allies). */
const dataOf = (u) => (u.dataKey && cache.get(u.dataKey)) || loadArmyData(u.armyId);
/**
 * The other army lists a list draws on: its allied detachments, the army each "<army>:<unit>" id names, and the
 * lists its Rogue Traders' Warrants name (the app saves them as list.warrants).
 */
function alliesOf(list) {
  const ids = new Set(list.warrants || []);
  for (const d of list.detachments || []) {
    if (d.ally) ids.add(d.ally);
    for (const s of d.slots || []) { const m = s.unit && /^([a-z-]+):/.exec(s.unit.unitId || ''); if (m) ids.add(m[1]); }
  }
  ids.delete(list.faction);
  return [...ids].filter((id) => fs.existsSync(path.join(ROOT, 'js', `data-${id}.js`))).sort();
}

/** A list from a share link ("...#a=<base64>"), a JSON file path, a JSON string or an object. */
function readList(src) {
  if (typeof src === 'object') return src;
  const s = String(src).trim();
  if (/#a=/.test(s)) return JSON.parse(Buffer.from(s.slice(s.indexOf('#a=') + 3), 'base64').toString('utf8'));
  if (s.startsWith('{')) return JSON.parse(s);
  return JSON.parse(fs.readFileSync(s, 'utf8'));
}

// ---------- weapons ----------
function weaponIndex(D, common) {
  const idx = { ranged: new Map(), melee: new Map(), exactMelee: new Map() };
  for (const kind of ['ranged', 'melee']) {
    for (const w of [...(D.weapons[kind] || []), ...(common.weapons[kind] || [])]) {
      if (kind === 'melee' && !idx.exactMelee.has(w.name.toLowerCase())) idx.exactMelee.set(w.name.toLowerCase(), w);
      for (const key of [w.name.toLowerCase(), wkey(w.name), wkey(w.name.replace(/\s*\(.*\)\s*$/, ''))]) {
        if (!idx[kind].has(key)) idx[kind].set(key, w);
      }
    }
  }
  return idx;
}
const COUNT_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** "2 Hull Mounted Shadow Blasters" -> 2; "Two Sponson Mounted Lascannons" -> 2; anything else -> 1. */
const itemCount = (item) => {
  const m = String(item).match(/^(\d+|one|two|three|four|five|six)\s+/i);
  if (!m) return 1;
  return /^\d+$/.test(m[1]) ? +m[1] : COUNT_WORDS[m[1].toLowerCase()];
};
/** A weapon's firing modes as separate profiles (most weapons have one). */
const modesOf = (w) => (w.modes && w.modes.length ? w.modes.map((m) => Object.assign({}, m, { name: `${w.name} (${m.name || 'mode'})`, base: w.name, traits: w.traits })) : [Object.assign({}, w, { base: w.name })]);
function resolveItem(weapons, item) {
  const out = { ranged: [], melee: [] };
  const look = (name) => {
    const r = weapons.ranged.get(name.toLowerCase()) || weapons.ranged.get(wkey(name)) || weapons.ranged.get(wkey(name).replace(/^twin(-linked)? /, ''));
    if (r) out.ranged.push(...modesOf(r));
    // an item that is a gun only counts as a melee weapon if a melee profile has exactly its name
    // (so a "Bolter" doesn't pick up "Bolter with Bayonet")
    const m = r ? weapons.exactMelee.get(name.toLowerCase()) : weapons.melee.get(name.toLowerCase()) || weapons.melee.get(wkey(name)) || weapons.melee.get(wkey(name).replace(/^twin(-linked)? /, ''));
    if (m) out.melee.push(...modesOf(m));
  };
  look(item);
  // a paired item ("Eternity Blade and Praesidium Shield", "Bolter and bolt pistol") is looked up part by part
  if (!out.ranged.length && !out.melee.length && / and /i.test(item)) for (const part of item.split(/ and /i)) look(part);
  return out;
}
const DISCIPLINES = /^(Biomancy|Divination|Pyromancy|Telekinesis|Telepathy|Thaumaturgy|Anathemata|Malignant|Navis Astrologis|Fateweaving|Stormcalling|Runecasting|Power of the Waaagh!)$/;
// Psychic Disciplines and the Psychic Weapon each gives (CONFIRMED: Prosperine Sorcery names Biomantic Slam for
// Biomancy, Wildfire for Pyromancy and Immovable Force for Telekinesis; Stormcalling and Runecasting are their own
// weapons). Their powers are played in psychic.cjs.
const DISCIPLINE_WEAPON = { Biomancy: 'Biomantic Slam', Pyromancy: 'Wildfire', Telekinesis: 'Immovable Force' };
// the special rules each core Discipline gives (CONFIRMED, rulebook); Divination's Every Strike Foreseen is a gambit
// (gambits.cjs plays it for a model with the rule). Pyromancy's Explodes (4+) isn't added to the model's rules: a
// joined model's rules become its unit's (characters.cjs) and battle.cjs blows up a whole unit with Explodes when it's
// destroyed, so psychic.cjs makes the Pyromancer alone explode when he dies
const DISCIPLINE_RULE = { Biomancy: ['Impact (Strength)'], Telekinesis: ['Shrouded (4+)'], Divination: ["Duellist's Edge (2)", 'Every Strike Foreseen'], Telepathy: ['Fear (1)'], Thaumaturgy: ['Hatred (Psykers)'] };
// Pyromancy's melee Psychic Weapon (CONFIRMED profile). Its 6+D3 Attacks are rolled for each strike (psychic.cjs's
// rollDice); AM holds the average, 8, for the AI's estimates
const CONFLAGRATION = { name: 'Conflagration', base: 'Conflagration', IM: '-1', AM: '8', SM: '5', AP: '4', D: '1', specialRules: ['Deflagrate (5)'], traits: ['Melee', 'Psychic'], dice: { AM: '6+D3' } };
// Telepathy's Psychic Weapon (CONFIRMED profile: 18", 2D6 shots, Strength 3, AP -, Damage 1, Stun (-)). The 2D6 are
// rolled for each attack (psychic.cjs's rollDice); FP holds the average, 7; Stun (-) is Stun with no modifier
const CURSED_WHISPERS = { name: 'Cursed Whispers', base: 'Cursed Whispers', R: 18, FP: '7', RS: 3, AP: '-', D: 1, specialRules: ['Stun (0)'], traits: ['Ranged', 'Psychic'], dice: { FP: '2D6' } };
/** The disciplines a model has: chosen as options, or granted by its rules (CONFIRMED, data/bsdata/common.json). */
function disciplinesOf(r, list) {
  const d = new Set((r.items || []).filter((i) => DISCIPLINES.test(i)));
  const rules = r.rules || [];
  if (has(rules, 'Prosperine Sorcery')) for (const x of ['Biomancy', 'Pyromancy', 'Telekinesis']) d.add(x);
  // Witchblood (Calas Typhon): Biomancy, unless the army includes Mortarion
  const mortarion = (list.detachments || []).some((det) => (det.slots || []).some((sl) => sl.unit && sl.unit.unitId === 'mortarion'));
  if (has(rules, 'Witchblood') && !mortarion) d.add('Biomancy');
  if (has(rules, 'Arch-Magister of the Corvidae')) for (const x of ['Thaumaturgy', 'Divination']) d.add(x);
  if (has(rules, 'Magister of Dust') || has(rules, 'Echoes of Fate')) for (const x of ['Telepathy', 'Divination']) d.add(x);
  return [...d];
}
const CCW = { name: 'Close combat weapon', base: 'Close combat weapon', IM: 'I', AM: 'A', SM: 'S', AP: '–', D: 1, specialRules: [], traits: [] };

// ---------- footprint ----------
/** Base radius in inches, from the unit type and Bulky (X). */
function baseRadius(unitType, rules, profile) {
  const t = unitType || '';
  if (/Titan/.test(t)) return 5;
  if (/Knight/.test(t)) return 3;
  if (/Super-heavy|Super-Heavy/.test(t)) return 3.5;
  if (/Vehicle|Flyer/.test(t)) return /Rapid|Light/.test(t) ? 1.8 : 2.5;
  if (/Walker/.test(t)) return /Heavy/.test(t) ? 2.2 : 1.5;
  if (/Paragon|Primarch/.test(t)) return 1;
  const bulky = xOf(rules, 'Bulky') || 1;
  if (/Cavalry/.test(t)) return 1;
  return 0.5 + 0.12 * (bulky - 1) + (num(profile.W, 1) >= 3 ? 0.1 : 0);
}
const isVehicleProfile = (p) => p.FRONT != null || p.HP != null;

// ---------- units ----------
let nextUnit = 1;
/**
 * Build one fighting unit from a slot of a list.
 * Each model carries its profile, wounds, rules and weapons; the unit carries position and battle state.
 */
function buildUnit(armyId, list, slot, detachment, side, allies = []) {
  const { D, E, weapons } = loadArmyData(armyId, allies);
  E.setArmy(list);
  const sel = slot.unit;
  const def = D.units.find((u) => u.id === sel.unitId);
  if (!def) throw new Error(`Unknown unit ${sel.unitId} in ${armyId}`);
  // the army list the unit itself comes from: an ally's or a Warrant's units are that army's, not the host's
  const own = def.ally || armyId;
  const s = Object.assign({ options: {}, counts: {} }, sel);
  const rows = E.effectiveModels(s, slot).filter((r) => r.count > 0);
  // Some units' default weapons appear only as the first choice of an exchange option ("May exchange frost axe
  // with..."), so a model whose options weren't touched would carry nothing. Give such a model the default its
  // unset exchange options name, and where it still has no weapon at all, the cheapest choices of its "choose N"
  // weapon groups.
  const opts = E.optionsOf(s);
  for (const r of rows) {
    const armed = (items) => items.some((i) => { const f = resolveItem(weapons, i); return f.ranged.length || f.melee.some((w) => !has(w.specialRules, 'Detonation')); });
    const hasMelee = (items) => items.some((i) => resolveItem(weapons, i).melee.some((w) => !has(w.specialRules, 'Detonation')));
    for (const o of opts) {
      if (o.model && o.model !== r.name) continue;
      if (s.options[o.id] && Object.keys(s.options[o.id]).length) continue;
      const t = String(o.text || '');
      const m = t.match(/have (?:its|their)\s+(.+?)\s+(?:replaced|exchanged)\b/i) || t.match(/(?:exchange|replace)\s+(?:their\s+|its\s+|the\s+)?(.+?)\s+(?:for|with)\b/i);
      const choices = E.choicesFor(o, s);
      if (m) {
        const def = choices.find((c) => c.name.toLowerCase() === m[1].toLowerCase());
        const f = def && resolveItem(weapons, def.name);
        if (f && (f.ranged.length || f.melee.length) && !r.items.includes(def.name)) r.items = [...r.items, def.name];
      } else if (/choose|up to/i.test(o.text || '') && (!armed(r.items) || !hasMelee(r.items))) {
        // a weapon group: the cheapest melee weapon, and the cheapest gun too where two may be taken
        const n = +((String(o.text || '').match(/(?:choose|up to) (\d+)/i) || [])[1] || 1);
        const byCost = [...choices].sort((a, b) => (a.points || 0) - (b.points || 0));
        const melee = byCost.find((c) => resolveItem(weapons, c.name).melee.some((w) => !has(w.specialRules, 'Detonation')));
        const gun = byCost.find((c) => resolveItem(weapons, c.name).ranged.length);
        const picks = [];
        if (melee && !hasMelee(r.items)) picks.push(melee.name);
        if (gun && n >= 2 && !r.items.some((i) => resolveItem(weapons, i).ranged.length)) picks.push(gun.name);
        r.items = [...r.items, ...picks];
      }
    }
  }
  // Thin the Ranks: does the unit's Prime Advantage improve any model's characteristics?
  let primeStats = false;
  if (slot.prime && s.primeAdvantage) {
    const plain = E.effectiveModels(Object.assign({}, s, { primeAdvantage: null }), slot).filter((r) => r.count > 0);
    primeStats = rows.some((r, i) => plain[i] && JSON.stringify(r.profile) !== JSON.stringify(plain[i].profile));
  }
  // Sponson Mounted and Pintle Mounted weapons always count as Defensive Weapons, and Pintle Mounted ones gain the
  // Assault Trait (CONFIRMED): by the item's name, or by the option group it was chosen from (a Predator's sponsons)
  const picked = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v) : []);
  const mountOpt = (re) => new Set(opts.filter((o) => re.test(`${o.id} ${o.text || ''}`)).flatMap((o) => picked(s.options[o.id])));
  const sponsonItems = mountOpt(/sponson/i), pintleItems = mountOpt(/pintle/i);
  const models = [];
  for (const r of rows) {
    const ranged = [], melee = [];
    for (const item of r.items) {
      const found = resolveItem(weapons, item);
      const n = itemCount(item);
      const pintle = /Pintle Mounted/i.test(item) || pintleItems.has(item), sponson = /Sponson Mounted/i.test(item) || sponsonItems.has(item);
      for (const w of found.ranged) ranged.push(Object.assign({}, w, { count: n }, pintle || sponson ? { defensive: true } : {}, pintle ? { traits: [...new Set([...(w.traits || []), 'Assault'])] } : {}));
      for (const w of found.melee) melee.push(w);
    }
    // each Psychic Discipline's Psychic Weapons and special rule (CONFIRMED, rulebook: a model with a Discipline gains
    // all of its Psychic Powers and Psychic Weapons, and its rule)
    const disciplines = disciplinesOf(r, list);
    const disciplineRules = [];
    for (const d of disciplines) {
      if (DISCIPLINE_RULE[d]) disciplineRules.push(...DISCIPLINE_RULE[d]);
      if (d === 'Pyromancy' && !melee.some((w) => w.name === 'Conflagration')) melee.push(Object.assign({}, CONFLAGRATION, { discipline: d }));
      if (d === 'Telepathy' && !ranged.some((w) => w.name === 'Cursed Whispers')) ranged.push(Object.assign({}, CURSED_WHISPERS, { count: 1, discipline: d }));
      const name = DISCIPLINE_WEAPON[d];
      if (!name || r.items.includes(name)) continue;
      const found = resolveItem(weapons, name);
      // Wildfire: the rulebook prints 18" (the data has 12")
      for (const w of found.ranged) ranged.push(Object.assign({}, w, { count: 1, discipline: d }, name === 'Wildfire' ? { R: 18 } : {}));
      for (const w of found.melee) melee.push(Object.assign({}, w, { discipline: d }));
    }
    // Conduit (Prosperine Spirestave): the model's Psychic Weapons gain +1 Strength when manifested (CONFIRMED)
    if ([...ranged, ...melee].some((w) => has(w.specialRules, 'Conduit'))) {
      const up = (w, key) => { const v = String(w[key] ?? ''); return /^-?\d+$/.test(v) ? +v + 1 : v === 'S' ? '+1' : /^[+-]\d+$/.test(v) ? `+${+v + 1}` : w[key]; };
      for (let i = 0; i < ranged.length; i++) if ((ranged[i].traits || []).includes('Psychic')) ranged[i] = Object.assign({}, ranged[i], { RS: up(ranged[i], 'RS') });
      for (let i = 0; i < melee.length; i++) if ((melee[i].traits || []).includes('Psychic') && !has(melee[i].specialRules, 'Conduit')) melee[i] = Object.assign({}, melee[i], { SM: up(melee[i], 'SM') });
    }
    let p = r.profile;
    const vehicle = isVehicleProfile(p);
    // Swift of Action (White Scars): +2 Movement for non-vehicles in their own Player Turns (CONFIRMED: "At the start of
    // any of the Controlling Player's Turns ... until the end of that Player Turn"; ai.moveOf and core.setupMove add
    // it while the unit's side is active); Cult Arcana (Thousand Sons): +1 WP
    const swift = own === 'white-scars' && !vehicle && num(p.M, 0) >= 1;
    if (own === 'thousand-sons' && !vehicle && p.WP != null) p = Object.assign({}, p, { WP: num(p.WP, 7) + 1 });
    const traits = [...new Set([...(r.traits || []), ...(def.traits || []), ...(LEGION_TRAIT[own] ? [LEGION_TRAIT[own]] : [])])];
    // every model can fight with a basic close combat profile; grenades that only hurt vehicles don't count
    if (!vehicle && p.WS != null && !melee.some((w) => !has(w.specialRules, 'Detonation'))) melee.push(CCW);
    for (let i = 0; i < r.count; i++) {
      models.push({
        name: r.name, p, rules: disciplineRules.length ? [...(r.rules || []), ...disciplineRules] : r.rules || [], unitType: r.unitType || '', vehicle, traits, items: r.items || [], swift, disciplines,
        wounds: vehicle ? num(p.HP, 1) : num(p.W, 1), maxWounds: vehicle ? num(p.HP, 1) : num(p.W, 1),
        ranged, melee, sergeant: /Sergeant|Command|Champion|Alpha/.test(r.unitType || '') || /Alpha|Sergeant|Champion|Exemplar|Prefector|Headsman|Huntmaster/.test(r.name),
        // taken in the Primary Detachment (Sworn Loyalty and Shadow of the Conquerer ask for it)
        primary: detachment.kind === 'primary',
        // the army list it comes from (Comptroller asks whether a unit mixes Factions)
        army: own,
      });
    }
  }
  // the Mechanicum's Taghma Arcana Benefices and Prime Advantages (mechanicum.cjs)
  require('./mechanicum.cjs').apply(models, { def, sel: s, slot });
  const rules = [...new Set(models.flatMap((m) => m.rules))];
  const unitTraits = [...new Set(models.flatMap((m) => m.traits))];
  const unitType = models[0] ? models[0].unitType : '';
  const capacity = models.reduce((t, m) => t + num(m.p.CAPACITY, 0), 0);
  const unit = {
    uid: nextUnit++, side, armyId: own, dataKey: dataKey(armyId, allies), id: def.id, name: def.name, role: slot.role || def.role, pts: E.unitPoints(s, slot),
    traits: unitTraits, legion: LEGION_TRAIT[own] || null, rules, unitType, models,
    // Emperor's Children and World Eaters choose Legiones Astartes or Legiones Hereticus (CONFIRMED)
    rite: /Hereticus/.test(String(((list.config || {})['rite-of-war'] || [])[0] || '')) ? 'Hereticus' : 'Astartes',
    // Loyalist or Traitor, from the list's configuration (or the unit's own), for Hatred (Loyalist) and Hatred (Traitor)
    allegiance: ((list.config || {}).allegiance || [])[0] || def.allegiance || null,
    prime: !!slot.prime, primeAdvantage: sel.primeAdvantage || null, primeStats, detachment: detachment.name,
    vehicle: models.every((m) => m.vehicle), capacity, passengers: [], embarkedIn: null,
    x: 0, y: 0, r: 0, statuses: new Set(), lockedWith: new Set(), reserve: null, arrived: true, destroyed: false,
    // a Psyker has the Trait, or a Psychic Discipline taken as wargear
    warlord: false, psyker: own === 'thousand-sons' || has(rules, 'Psyker') || unitTraits.includes('Psyker') || rows.some((r) => disciplinesOf(r, list).length),
    turn: {},
  };
  unit.r = footprint(unit);
  return unit;
}
/** Radius of the circle a unit occupies: its models' bases packed at about 1" spacing. */
function footprint(unit) {
  const alive = unit.models.filter((m) => m.wounds > 0);
  if (!alive.length) return 0;
  const br = baseRadius(alive[0].unitType, alive[0].rules, alive[0].p);
  if (alive.length === 1) return br;
  // models packed about half an inch apart, as a unit deploys
  return Math.sqrt(alive.length) * (br + 0.3) * 1.05;
}

/** Every unit in a list, one side of the battle. */
function buildArmy(src, side) {
  const list = readList(src);
  const allies = alliesOf(list);
  const units = [];
  for (const det of list.detachments || []) {
    for (const slot of det.slots || []) {
      if (!slot.unit) continue;
      units.push(buildUnit(list.faction, list, slot, det, side, allies));
    }
  }
  // Jealous Command (Kor Phaeron): if he is the only model with the Unique Sub-Type in the army, +1 Wounds and
  // Leadership (CONFIRMED)
  const uniques = units.flatMap((u) => u.models).filter((m) => /Unique/.test(m.unitType));
  if (uniques.length === 1 && has(uniques[0].rules, 'Jealous Command')) {
    const m = uniques[0];
    m.p = Object.assign({}, m.p, { W: num(m.p.W, 1) + 1, LD: num(m.p.LD, 7) + 1 });
    m.wounds += 1; m.maxWounds += 1;
  }
  return { side, faction: list.faction, name: list.name || list.faction, pointsLimit: list.pointsLimit || 3000, units, list };
}

const alive = (u) => u.models.filter((m) => m.wounds > 0);
const isDestroyed = (u) => !u.models.some((m) => m.wounds > 0);
const unitPointsLeft = (u) => u.pts * (alive(u).length / u.models.length);

module.exports = { LEGION_TRAIT, loadArmyData, dataOf, alliesOf, readList, buildArmy, buildUnit, footprint, alive, isDestroyed, unitPointsLeft, resolveItem, itemCount, CCW };
