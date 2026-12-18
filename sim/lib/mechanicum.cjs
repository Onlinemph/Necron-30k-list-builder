'use strict';
// The Mechanicum's Taghma rules (CONFIRMED, data/bsdata/common.json): each of the seven sub-factions gives the
// Archmagos, Magos and Tech-priests that belong to it one Arcana Benefice, and some give a Prime Advantage. Also
// Comptroller (X), which every Magos and Tech-priest has. Where each effect is played:
//
//   Archimandrite  The Engram of Authority   +1 Leadership and Cool; joins other Factions' units (characters.cjs) and
//                                            counts as the same Faction for Comptroller in a Mechanicum unit
//   Cybernetica    The Deus Machina          a unit with such a model and Automata may hold markers (checks.cjs);
//                  Paragon of Metal          one Automaton: +4 LD, IN and WP, +1 I and WS, a Sergeant, and it counts
//                                            for The Deus Machina
//   Lacrymaerta    An Endless Servitude      Battlesmith also heals Infantry, and adds Tech-thralls (move.cjs)
//                  Prime Specimens           Infantry: +2 Strength, +1 Wound
//   Macrotek       Protector of Iron         a vehicle within 3" has a 6+ Invulnerable Save (protector, attack.cjs)
//                  Prime Conveyor            a vehicle: +1 Front and Side Armour (to 14), +2 Hull Points, +2 Capacity
//   Malagra        Even the Deathless May    -1 WS and BS for enemy Mechanicum units within 12": not played, since it
//                  Know Fear                 only touches Mechanicum enemies (no simulator field has any)
//   Myrmidax       The Strength of Ages      +1 Wound, Battle Meditation (assault.cjs), Implacable Advance, Bulky +3,
//                                            the Heavy Sub-Type, and Champion if not Command
//                  The Myrmidon's Path       a gambit for Myrmidax models (gambits.cjs, assault.cjs)
//   Reductor       Wall Breaker              +1 Strength against Buildings, Fortifications and Stationary vehicles,
//                                            and no Shieldwall! against its shooting (attack.cjs, reactions.cjs)
//                  Thallaxi Principe         Thallax: a 5+ Invulnerable Save and +1 Leadership
//
// Not played: the Taghma Apex Detachments (list building), Power of the Machine Spirit and Theurgika Maximus, which
// need Cybertheurgy, and Cybertheurgy itself: the repo has the four Cybertheurgic Statuses' texts but not the Rites
// that give them, nor how a Rite is invoked or what Cybertheurgic Feedback does.
const { num, xOf, has } = require('./rules.cjs');

const TAGHMA = ['Archimandrite', 'Cybernetica', 'Lacrymaerta', 'Macrotek', 'Malagra', 'Myrmidax', 'Reductor'];
// the models the Taghma rules name for their Arcana Benefices (CONFIRMED)
const TECH_PRIESTS = new Set(['archmagos', 'archmagos-on-abeyant', 'magos', 'magos-on-abeyant', 'tech-priest']);
const baseId = (id) => String(id).replace(/^[a-z-]+:/, '');

/** A model's Taghma: the one its items name (a fixed trait or the sub-faction picked), else its unit's only one. */
function taghmaOf(items, def) {
  const t = (items || []).find((i) => TAGHMA.includes(i));
  if (t) return t;
  const cats = (def.categories || []).filter((c) => TAGHMA.includes(c));
  return cats.length === 1 ? cats[0] : null;
}
const addRule = (m, r) => { if (!has(m.rules, r.replace(/\s*\(.*$/, ''))) m.rules = [...m.rules, r]; };
const subType = (m, t) => { if (new RegExp(`\\b${t}\\b`).test(m.unitType)) return; m.unitType = /\)$/.test(m.unitType) ? m.unitType.replace(/\)$/, `, ${t})`) : `${m.unitType} (${t})`; };
const profile = (m, changes) => { m.p = Object.assign({}, m.p, changes); };

/**
 * The Taghma effects on one unit's models, as built (army.cjs calls it once per unit). sel: the unit's selection,
 * slot: its slot (a Prime Advantage only counts in a Prime slot).
 */
function apply(models, { def, sel, slot }) {
  const techPriest = TECH_PRIESTS.has(baseId(def.id));
  for (const m of models) {
    m.taghma = taghmaOf(m.items, def);
    if (!techPriest || !m.taghma) continue;
    m.techPriest = true;
    switch (m.taghma) {
      case 'Archimandrite':
        profile(m, { LD: num(m.p.LD, 7) + 1, CL: num(m.p.CL, 7) + 1 });
        m.engram = true;
        break;
      case 'Cybernetica': m.deusMachina = true; break;
      case 'Lacrymaerta': addRule(m, 'An Endless Servitude'); break;
      case 'Macrotek': addRule(m, 'Protector of Iron'); break;
      case 'Myrmidax': {
        profile(m, { W: num(m.p.W, 1) + 1 });
        m.wounds += 1; m.maxWounds += 1;
        addRule(m, 'Battle Meditation'); addRule(m, 'Implacable Advance');
        const b = xOf(m.rules, 'Bulky');
        m.rules = b != null ? m.rules.map((r) => (/^Bulky \(/.test(r) ? `Bulky (${b + 3})` : r)) : [...m.rules, 'Bulky (3)'];
        subType(m, 'Heavy');
        if (!/Command/.test(m.unitType)) subType(m, 'Champion');
        break;
      }
      case 'Reductor': addRule(m, 'Wall Breaker'); break;
      default: break;
    }
  }
  if (!slot || !slot.prime || !sel || !sel.primeAdvantage) return;
  switch (sel.primeAdvantage) {
    case 'Paragon of Metal': {
      const m = models[0];
      if (!m) break;
      profile(m, { LD: num(m.p.LD, 7) + 4, IN: num(m.p.IN, 7) + 4, WP: num(m.p.WP, 7) + 4, I: num(m.p.I, 1) + 1, WS: num(m.p.WS, 1) + 1 });
      subType(m, 'Sergeant');
      m.sergeant = true;
      m.deusMachina = true;
      break;
    }
    case 'Prime Specimens':
      for (const m of models) { profile(m, { S: num(m.p.S, 3) + 2, W: num(m.p.W, 1) + 1 }); m.wounds += 1; m.maxWounds += 1; }
      break;
    case 'Prime Conveyor':
      for (const m of models) {
        const cap = num(m.p.CAPACITY, 0);
        profile(m, Object.assign({ FRONT: Math.min(14, num(m.p.FRONT, 10) + 1), SIDE: Math.min(14, num(m.p.SIDE, 10) + 1), HP: num(m.p.HP, 1) + 2 }, cap ? { CAPACITY: cap + 2 } : {}));
        m.wounds += 2; m.maxWounds += 2;
      }
      break;
    case 'Thallaxi Principe':
      for (const m of models) {
        const inv = num(String(m.p.INV || '').replace('+', ''), 7);
        profile(m, { LD: num(m.p.LD, 7) + 1, INV: `${Math.min(inv, 5)}+` });
      }
      break;
    default: break;
  }
}

/** The Deus Machina: a unit with Automata and a Cybernetica Tech-priest (or a Paragon of Metal) may hold markers. */
const deusMachina = (models) => models.some((m) => /Automata/.test(m.unitType)) && models.some((m) => m.deusMachina);

/**
 * Comptroller (X): +X Victory Points when the unit controls a marker, unless it includes models of another Faction
 * (an Engram of Authority model in a Mechanicum unit counts as the same) or most of its models are Command,
 * Specialist or Champion (CONFIRMED). The highest X counts, once.
 */
function comptroller(alive) {
  const cs = alive.filter((m) => xOf(m.rules, 'Comptroller') != null);
  if (!cs.length) return 0;
  if (alive.filter((m) => /Command|Specialist|Champion/.test(m.unitType || '')).length * 2 > alive.length) return 0;
  const ok = cs.filter((c) => alive.every((m) => m === c || !m.army || !c.army || m.army === c.army || (c.engram && m.army === 'mechanicum')));
  return ok.length ? Math.max(...ok.map((c) => xOf(c.rules, 'Comptroller'))) : 0;
}

/**
 * Protector of Iron, at the start of every phase: each model with it picks one friendly vehicle (not Super-heavy)
 * within 3" for a 6+ Invulnerable Save this phase, the most valuable (ASSUMPTION: the AI's pick). Embarked models
 * don't count.
 */
function protector(state) {
  const { gap } = require('./table.cjs');
  for (const u of state.units) u.protected = false;
  for (const u of state.units) {
    if (u.destroyed || !u.arrived || u.embarkedIn) continue;
    for (const m of u.models) {
      if (m.wounds <= 0 || !has(m.rules, 'Protector of Iron')) continue;
      let best = null;
      for (const v of state.units) {
        if (v.side !== u.side || v === u || v.destroyed || !v.arrived || v.embarkedIn || v.protected || !v.vehicle || /Super-heavy/i.test(v.unitType)) continue;
        if (gap(u, v) > 3) continue;
        if (!best || v.pts > best.pts) best = v;
      }
      if (best) best.protected = true;
    }
  }
}

/**
 * Wall Breaker: +1 Strength for attacks at a Building, a Fortification or a Stationary vehicle (CONFIRMED).
 * ASSUMPTION: a vehicle is Stationary if it didn't move in its own last Movement Phase.
 */
const wallBreaker = (model, target) => has(model.rules, 'Wall Breaker') && !!target && (target.models || []).some((x) => x.wounds > 0
  && (/Fortification|Building/.test(x.unitType || '') || (x.vehicle && !!(target.lastMove && target.lastMove.stationary))));

module.exports = { TAGHMA, TECH_PRIESTS, taghmaOf, apply, deusMachina, comptroller, protector, wallBreaker };
