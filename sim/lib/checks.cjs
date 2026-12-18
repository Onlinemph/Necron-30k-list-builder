'use strict';
// Characteristic Checks, Fear, Tactical Statuses and who may hold objectives.
const { num, xOf, has, p2d6AtMost } = require('./rules.cjs');
const { dist } = require('./table.cjs');
const core = require('./core.cjs');
const legions = require('./legions.cjs');

const alive = (u) => u.models.filter((m) => m.wounds > 0);
const isMalefic = (u) => alive(u).length > 0 && alive(u).every((m) => /Malefic/.test(m.unitType));

/** The unit's characteristic for a check: a Command, Sergeant or Paragon model may lend its value (CONFIRMED). */
function charOf(unit, key) {
  const a = alive(unit);
  if (!a.length) return 0;
  // a unit uses its lowest value, but a Sergeant's, Command or Paragon model's may always be used instead (CONFIRMED)
  const leaders = a.filter((m) => /Command|Sergeant|Paragon/.test(m.unitType) || m.sergeant);
  // Disgraced: the model's Leadership is halved (SHEET)
  const val = (m) => Math.floor(num(m.p[key], 7) / (m.disgraced && key === 'LD' ? 2 : 1));
  let v = Math.max(Math.min(...a.map(val)), ...leaders.map(val));
  // Threatening Entreaties (Kor Phaeron's Dark Oratory, battle.cjs): +2 Leadership and Cool (CONFIRMED)
  if (unit.entreaties && (key === 'LD' || key === 'CL')) v += 2;
  // Lost to the Nails: Leadership, Cool and Willpower count as 10 (CONFIRMED)
  return unit.cond?.has('Lost to the Nails') && ['LD', 'CL', 'WP'].includes(key) ? Math.max(10, v) : v;
}

/**
 * Sworn Loyalty (Atramentar Flay-clades): while Sevatar, taken in the Primary Detachment, is on the battlefield, their
 * Leadership Checks may use his base Leadership (CONFIRMED). Returns that value, or null. ASSUMPTION: used like Lords of
 * Ultramar's characteristic, unmodified.
 */
function swornLoyalty(state, unit, key) {
  if (key !== 'LD' || !has(unit.rules, 'Sworn Loyalty') || !state.units) return null;
  for (const u of state.units) {
    if (u.side !== unit.side || u.destroyed || !u.arrived || u.reserve) continue;
    const sev = alive(u).find((m) => /^Sevatar/.test(m.name) && m.primary);
    if (sev) return num(sev.p.LD, 0);
  }
  return null;
}

/** Sealed Plate (Grauwacht house army): a unit made only of sealed models ignores Fear and Panic modifiers. */
const sealed = (unit) => { const a = alive(unit); return a.length > 0 && a.every((m) => has(m.rules, 'Sealed Plate')); };

/** Highest Fear (X) among enemy models within 12" (CONFIRMED: doesn't stack; Malefic and Sealed Plate ignore it). */
function fearOn(state, unit) {
  if (isMalefic(unit) || sealed(unit)) return 0;
  let f = 0;
  for (const e of state.units) {
    if (e.side === unit.side || e.destroyed || !e.arrived || e.embarkedIn) continue;
    const x = Math.max(0, ...alive(e).map((m) => xOf(m.rules, 'Fear') || 0));
    if (x > f && dist(e, unit) - e.r - unit.r <= 12) f = x;
  }
  return f;
}

/**
 * Neural Collars (Rangdan): a unit made only of collared models is 'near' while any friendly Rangda model is within
 * 12" (18" for the Iron Chain war-moon), otherwise 'far'; null for anyone else.
 */
function collarState(state, unit) {
  const a = alive(unit);
  if (!a.length || !a.every((m) => has(m.rules, 'Neural Collars'))) return null;
  // Iron Chain war-moon and the Collared Legion Prime Advantage: the masters reach 18"
  const reach = a.every((m) => (m.traits || []).includes('Iron Chain')) || unit.primeAdvantage === 'Collared Legion' ? 18 : 12;
  const near = state.units.some((r) => r.side === unit.side && r !== unit && !r.destroyed && r.arrived && !r.embarkedIn
    && alive(r).some((m) => (m.traits || []).includes('Rangda')) && dist(r, unit) - r.r - unit.r <= reach);
  return near ? 'near' : 'far';
}
/** Leadership or Cool for a check, with Neural Collars' 5 when the masters are out of reach. */
const checkValue = (state, unit, key) => (['LD', 'CL'].includes(key) && collarState(state, unit) === 'far' ? 5 : charOf(unit, key));

/** The value a check must roll under: the characteristic less Fear and penalties (a negative penalty is a bonus). */
function modifiedValue(state, unit, key, penalty) {
  const base = checkValue(state, unit, key);
  let fear = isMalefic(unit) ? 0 : fearOn(state, unit);
  const da = legions.is(unit, 'Dark Angels');
  // The Angel of Death: Fear takes off at most 1, and Leadership never drops below 6
  if (da) fear = Math.min(fear, 1);
  let v = base - fear - Math.max(0, penalty) + (penalty < 0 ? -penalty : 0);
  if (da && key === 'LD') v = Math.max(v, Math.min(6, base));
  return v;
}

/** Make a Characteristic Check: 2D6, pass at or under the modified value (CONFIRMED). */
function check(state, unit, key, penalty = 0, why = '', override = null) {
  // Neural Collars: near a Rangda model, Leadership and Cool Checks pass automatically
  if (['LD', 'CL'].includes(key) && collarState(state, unit) === 'near') {
    if (state.log && why) state.log(`    ${unit.name} ${key} check (${why}): passed automatically (Neural Collars)`);
    return true;
  }
  // a unit with no such characteristic (vehicles have no Leadership or Cool) takes no check for it (ASSUMPTION:
  // the rules seen never give vehicles a value, and Panic (X) weapons are already kept off them)
  if (['LD', 'CL'].includes(key) && alive(unit).every((m) => m.p[key] == null || m.p[key] === '–' || m.p[key] === '-')) return true;
  // Barbaran Endurance, Bestial Savagery: the unit's Cool and Leadership Checks pass this phase (CONFIRMED)
  if (['LD', 'CL'].includes(key) && unit.buff?.autoPass) {
    if (state.log && why) state.log(`    ${unit.name} ${key} check (${why}): passed automatically`);
    return true;
  }
  // override: another model's unmodified characteristic the unit may use instead (Lords of Ultramar, Sworn Loyalty)
  const value = Math.max(modifiedValue(state, unit, key, penalty), override ?? -Infinity, swornLoyalty(state, unit, key) ?? -Infinity);
  // Rule of Doubles: a double 1 always passes, a double 6 always fails (CONFIRMED)
  const d1 = state.dice.d6(), d2 = state.dice.d6(), roll = d1 + d2;
  const pass = d1 === 1 && d2 === 1 ? true : d1 === 6 && d2 === 6 ? false : roll <= value;
  if (state.log && why) state.log(`    ${unit.name} ${key} check${why ? ` (${why})` : ''}: rolled ${roll} against ${value}, ${pass ? 'passed' : 'failed'}`);
  // The Nails' Bite (World Eaters, Legiones Hereticus): on a failed Leadership Check the unit may become Lost to the
  // Nails, which removes every Tactical Status (CONFIRMED). The AI always takes it: the failure would leave it
  // Routed, and Lost to the Nails leaves it fighting (ASSUMPTION: so the check counts as passed)
  if (!pass && key === 'LD' && !unit.vehicle && legions.hereticus(unit) && legions.is(unit, 'World Eaters') && !unit.cond?.has('Lost to the Nails')) {
    unit.cond = unit.cond || new Set();
    unit.cond.add('Lost to the Nails');
    unit.statuses.clear();
    require('./reactions.cjs').refresh(unit);
    if (state.log) state.log(`    ${unit.name} is Lost to the Nails (The Nails' Bite)`);
    return true;
  }
  return pass;
}
/** Chance to pass, for the AI. */
function passChance(state, unit, key, penalty = 0) {
  if (['LD', 'CL'].includes(key) && collarState(state, unit) === 'near') return 1;
  if (['LD', 'CL'].includes(key) && alive(unit).every((m) => m.p[key] == null || m.p[key] === '–' || m.p[key] === '-')) return 1;
  const t = Math.max(modifiedValue(state, unit, key, penalty), swornLoyalty(state, unit, key) ?? -Infinity);
  // the Rule of Doubles: double 1 passes and double 6 fails whatever the value
  return Math.min(35 / 36, Math.max(1 / 36, p2d6AtMost(t)));
}

/** Units that never gain statuses (CONFIRMED): Automata, Flyers, Fortifications, Titans. */
const statusImmune = (unit) => alive(unit).every((m) => /Automata|Flyer|Fortification|Titan|Ordinatus/.test(m.unitType));

/**
 * Give a unit a Tactical Status. Duplicates do nothing (CONFIRMED). Malefic units take D3 wounds with no saves
 * instead (CONFIRMED). Returns true if the status was gained.
 */
function addStatus(state, unit, status, why = '') {
  if (unit.destroyed) return false;
  if (statusImmune(unit)) return false;
  // Stupefied units can't gain Tactical Statuses (CONFIRMED)
  if (unit.cond?.has('Stupefied')) return false;
  if (isMalefic(unit)) {
    const n = state.dice.d3();
    let lost = 0;
    for (let i = 0; i < n; i++) {
      const t = unit.models.find((m) => m.wounds > 0);
      if (!t) break;
      const fnp = xOf(t.rules, 'Feel No Pain');
      if (fnp && state.dice.d6() >= fnp) continue;
      t.wounds -= 1; lost++;
      if (t.wounds <= 0 && state.onCasualty) state.onCasualty(t, unit, null);
    }
    if (state.log) state.log(`    ${unit.name} is Malefic: instead of ${status}, takes ${n} automatic wounds (${lost} not ignored)`);
    if (state.afterDamage) state.afterDamage(unit);
    return false;
  }
  if (unit.statuses.has(status)) return false;
  // vehicles can't be Routed; a unit that becomes Routed loses every other status (CONFIRMED)
  if (status === 'Routed' && alive(unit).length && alive(unit).every((m) => m.vehicle)) return false;
  if (status === 'Routed') unit.statuses.clear();
  unit.statuses.add(status);
  if (state.log) state.log(`    ${unit.name} is ${status}${why ? ` (${why})` : ''}`);
  return true;
}

/** Check made to avoid a status: Cool (Pinned, Suppressed, Stunned) or Leadership (Routed); Heavy gets +1 Cool. */
function statusCheck(state, unit, status, x, why) {
  if (statusImmune(unit)) return true;
  if (isMalefic(unit) && false) return true;
  const key = status === 'Routed' ? 'LD' : 'CL';
  const heavy = key === 'CL' && alive(unit).every((m) => /Heavy/.test(m.unitType)) ? -1 : 0;
  const pass = check(state, unit, key, x + heavy, why);
  if (!pass) addStatus(state, unit, status, why);
  return pass;
}

/**
 * Can this unit Control or Contest an Objective Marker or Sector? (MISSION) Not if any model is Stunned,
 * Suppressed, Pinned or Routed, it's Locked in Combat or Embarked, all its models have Move 0, or it includes
 * Automata; never with Heedless (CONFIRMED). Vehicles and Cavalry can.
 */
const BLOCKING = ['Stunned', 'Suppressed', 'Pinned', 'Routed'];
/** Irregulars (CONFIRMED): a unit made entirely of models with the rule, none of them Cavalry. */
const irregular = (u) => { const a = alive(u); return a.length > 0 && a.every((m) => has(m.rules, 'Irregulars') && !/Cavalry/.test(m.unitType)); };
function canHold(unit) {
  if (unit.destroyed || !unit.arrived || unit.embarkedIn || unit.reserve) return false;
  if (unit.lockedWith.size || unit.statuses.has('Routed')) return false;
  // Irregulars still control or contest a marker while Pinned, Stunned or Suppressed (CONFIRMED; scoring.cjs caps it)
  if (BLOCKING.some((s) => unit.statuses.has(s)) && !irregular(unit)) return false;
  const a = alive(unit);
  if (!a.length || a.every((m) => num(m.p.M, 0) === 0)) return false;
  // Automata hold nothing, unless The Deus Machina lets their unit (mechanicum.cjs)
  if (a.some((m) => /Automata/.test(m.unitType)) && !require('./mechanicum.cjs').deusMachina(a)) return false;
  return !has(unit.rules, 'Heedless');
}

module.exports = { alive, charOf, fearOn, collarState, check, passChance, addStatus, statusCheck, statusImmune, canHold, irregular, isMalefic, sealed };
