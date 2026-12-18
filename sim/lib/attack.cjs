'use strict';
// Attack resolution: Hit Tests, Wound Tests or Armour Penetration, saves, Damage Mitigation and damage, for both
// Shooting Attacks and Strike Groups in combat. Rule wording follows the HH3 texts in data/bsdata/common.json.
const { num, save, xOf, argOf, has, rel, hitNeedBS, hitNeedWS, woundNeed } = require('./rules.cjs');
const mechanicum = require('./mechanicum.cjs');
const core = require('./core.cjs');
const legions = require('./legions.cjs');

const STATUSES = ['Pinned', 'Suppressed', 'Stunned', 'Routed'];

// The Blood Crow (Kaedes Nex): Shrouded rolls against his Shooting Attacks succeed only on a 6 (CONFIRMED)
const bloodCrow = (g, shr) => (shr <= 6 && g.attackerModel && !g.melee && has(g.attackerModel.rules, 'The Blood Crow') ? 6 : shr);
// The Blood Crow: never Snap Shots and Ballistic Skill never below 6, unless the target is a Flyer (CONFIRMED)
const bloodCrowAim = (model, target) => has(model.rules, 'The Blood Crow') && !/Flyer/.test(target.unitType || '');
// Drakenscale Armour (Cassian Dracos Reborn): wounds from Flame, Plasma, Melta or Volkite weapons have Damage 1 (CONFIRMED)
const drakenscale = (victim, g) => has(victim.rules, 'Drakenscale Armour') && (g.weaponTraits || []).some((t) => /^(Flame|Plasma|Melta|Volkite)$/.test(t));

/**
 * The X of a group's Poisoned (X) against a unit: against a unit that includes any Walker, Automata or Artificia
 * model it works only on an unmodified 6 (CONFIRMED, the Types' rules); vehicles take Armour Penetration instead.
 */
function poisonedX(rules, target) {
  const x = xOf(rules, 'Poisoned');
  // Sealed Plate (Grauwacht house army): Poisoned never wounds automatically; the Wound Test is rolled as normal
  const live = target.models.filter((m) => m.wounds > 0);
  if (x != null && live.length && live.every((m) => has(m.rules, 'Sealed Plate'))) return null;
  return x != null && x < 6 && target.models.some((m) => m.wounds > 0 && /Walker|Automata|Artificia/.test(m.unitType || '')) ? 6 : x;
}

/** The Names Within (Keeper of Names, Grauwacht house army): while he is part of a unit, it has Feel No Pain (6+). */
const namesWithin = (target) => (target.models.some((m) => m.wounds > 0 && has(m.rules, 'The Names Within')) ? 6 : 7);

/** Which model in the target takes the next wound: the defender's choice, or the attacker's for a Precision hit. */
function pickModel(target, precision) {
  // models fighting a challenge are set aside in the Fight Sub-Phase: no wounds go to them (CONFIRMED)
  const all = target.models.filter((m) => m.wounds > 0), free = all.filter((m) => !m.inChallenge);
  const alive = free.length ? free : all;
  if (!alive.length) return null;
  if (precision) {
    // the attacker picks: a character or sergeant first, then the most valuable model
    return alive.find((m) => m.sergeant && !m.vehicle) || alive.reduce((b, m) => (m.maxWounds > b.maxWounds ? m : b), alive[0]);
  }
  // the defender keeps wounds on models that are already hurt, and protects sergeants and characters
  // a model that has already lost wounds takes the next, unless it has the Command Sub-Type (CONFIRMED)
  const hurt = alive.find((m) => m.wounds < m.maxWounds && !/Command/.test(m.unitType));
  if (hurt) return hurt;
  return alive.find((m) => !m.sergeant) || alive[0];
}

/** The value of a characteristic held by most of the unit's living models; a tie goes to the highest (CONFIRMED). */
function majority(target, key, dflt) {
  const n = new Map();
  for (const m of target.models) if (m.wounds > 0 && !m.vehicle) { const v = num(m.p[key], dflt); n.set(v, (n.get(v) || 0) + 1); }
  let best = null, c = -1;
  for (const [v, k] of n) if (k > c || (k === c && v > best)) { best = v; c = k; }
  return best ?? dflt;
}
/** Facing of a vehicle hit from attacker position: front, side or rear armour. */
function armourFacing(target, from, melee, indirect) {
  const p = target.models[0].p;
  // melee attacks always hit a vehicle's Rear Armour (CONFIRMED)
  if (melee) return num(p.REAR ?? p.SIDE ?? p.FRONT, 10);
  // an attack that fires indirectly, without Line of Sight, always hits the Side Armour (CONFIRMED, rulebook)
  if (indirect) return num(p.SIDE ?? p.FRONT, 10);
  if (p.SIDE == null && p.REAR == null) return num(p.FRONT, 10);
  const facing = target.facing ?? (target.side === 0 ? Math.PI / 2 : -Math.PI / 2);
  const ang = Math.atan2(from.y - target.y, from.x - target.x);
  let d = Math.abs(ang - facing) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d;
  if (d <= Math.PI / 4) return num(p.FRONT, 10);
  if (d >= (3 * Math.PI) / 4) return num(p.REAR ?? p.SIDE ?? p.FRONT, 10);
  return num(p.SIDE ?? p.FRONT, 10);
}

// ---------- Blast Markers ----------
/** How many models of a unit a Blast Marker of diameter X centred over it covers (ASSUMPTION: 3 for a 3" marker, 5 for 5" or more; a vehicle is one model). */
const blastCount = (aliveN, vehicleTarget, X) => Math.min(aliveN, vehicleTarget ? 1 : X >= 5 ? 5 : 3);
/** Area shared by two circles of radius a and b whose centres are d apart. */
function lens(a, b, d) {
  if (d >= a + b) return 0;
  if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const a2 = a * a, b2 = b * b;
  return a2 * Math.acos((d * d + a2 - b2) / (2 * d * a)) + b2 * Math.acos((d * d + b2 - a2) / (2 * d * b)) - 0.5 * Math.sqrt((a + b - d) * (d + a - b) * (d - a + b) * (d + a + b));
}
/**
 * The models of a unit that a Blast Marker of diameter X centred at p covers, as a number that may have a fraction.
 * A unit is a circle holding its models (table.cjs), so a marker that only partly overlaps it covers the share of the
 * centred marker's models that its overlap is of the centred overlap (ASSUMPTION). A unit of one model is covered as
 * soon as the marker touches its base or hull (CONFIRMED: a model partly under the marker counts).
 */
function modelsUnder(unit, p, X) {
  const d = Math.hypot(p.x - unit.x, p.y - unit.y), rho = X / 2;
  if (d >= rho + unit.r) return 0;
  let n = 0, vehicle = false;
  for (const m of unit.models) if (m.wounds > 0) { n++; if (m.vehicle) vehicle = true; }
  if (n <= 1) return n;
  return blastCount(n, vehicle, X) * lens(rho, unit.r, d) / lens(rho, unit.r, 0);
}
// a Scatter Dice shows HIT on two of its six faces (ASSUMPTION: the standard dice)
const SCATTER_HIT = 2 / 6;
const indirectMemo = new Map();
/**
 * The share of a centred marker's hits that an Indirect Scatter Roll with `dice` D6 leaves on a unit of radius R
 * (single: a one-model unit), for the AI's expected values: no move on a HIT, otherwise the dice's total in inches.
 */
function indirectShare(dice, X, R, single) {
  const key = `${dice}|${X}|${Math.round(R * 10)}|${single ? 1 : 0}`;
  let v = indirectMemo.get(key);
  if (v != null) return v;
  let dist = [1]; // dist[s] = chance the dice total s
  for (let k = 0; k < dice; k++) { const nx = []; dist.forEach((p, s) => { for (let f = 1; f <= 6; f++) nx[s + f] = (nx[s + f] || 0) + p / 6; }); dist = nx; }
  const rho = X / 2, full = lens(rho, R, 0);
  const cover = (s) => (s >= rho + R ? 0 : single ? 1 : lens(rho, R, s) / full);
  v = SCATTER_HIT + (1 - SCATTER_HIT) * dist.reduce((t, p, s) => t + (p || 0) * cover(s), 0);
  indirectMemo.set(key, v);
  return v;
}

/**
 * Resolve one group of identical attacks (a Fire Group or Strike Group) against a unit.
 * g: { weapon, attacks, S, AP, D, hitNeed (or null for automatic hits), rules, melee, attackerModel, from, count }
 * ctx: { dice, statusesOnTarget, prey, cover, hatred, log }
 * Returns { hits, wounds, unsaved, damage, kills, naturalHits: [rolls], killedModels: [] }.
 */
/** A model's Invulnerable Save against this attack: Phased Refractor Shields make it one better against shooting (CONFIRMED). */
const invSave = (m, g) => { const v = save(m.p.INV); return !g.melee && v <= 6 && has(m.rules, 'Phased Refractor Shields') ? v - 1 : v; };
function resolveGroup(g, target, ctx) {
  const { dice } = ctx;
  const rules = g.rules || [];
  const out = { hits: 0, wounds: 0, unsaved: 0, damage: 0, kills: 0, killed: [], shockRolls: 0, precisionHits: 0, vehicleStatuses: [], misfires: 0, used: 0, blastMisses: 0 };
  const psychic = (g.weaponTraits || []).includes('Psychic'), immaterial = (g.weaponTraits || []).includes('Immaterial');
  const rend = xOf(rules, 'Rending'), breach = xOf(rules, 'Breaching'), shred = xOf(rules, 'Shred'), poison = poisonedX(rules, target);
  const precision = xOf(rules, 'Precision');
  // Paragon: the attacking player allocates every Hit a Paragon model inflicts, shooting or in combat (CONFIRMED)
  const attackerAllocates = !!g.attackerModel && /Paragon/.test(g.attackerModel.unitType || '');
  let crit = xOf(rules, 'Critical Hit');
  if (ctx.preyCrit) crit = crit ? Math.min(crit, ctx.preyCrit) : ctx.preyCrit;
  if (g.bsCrit) crit = crit ? Math.min(crit, g.bsCrit) : g.bsCrit;
  const melta = xOf(rules, 'Melta');
  const inMelta = melta != null && ctx.range != null && ctx.range <= melta;
  const bane = has(rules, 'Armourbane') || inMelta;
  const murderous = xOf(rules, 'Murderous'), bypass = xOf(rules, 'Bypass');
  const vehicleTarget = target.models.some((m) => m.wounds > 0 && m.vehicle);
  for (let i = 0; i < g.attacks; i++) {
    const t = target.models.find((m) => m.wounds > 0);
    if (!t) break;
    out.used = i + 1; // attacks made before the target ran out (Violent Overkill passes the rest on)
    // Glorious Martyrdom: once the chosen model falls, the rest of the Fire Group is discarded
    if (ctx.martyr && ctx.martyr.wounds <= 0) break;
    // ---- hit ----
    let nat = 6;
    if (g.hitNeed != null) {
      nat = dice.d6();
      // Overload (X): an unmodified Hit Test of X or less is a Misfire, hit or miss (CONFIRMED)
      if (g.overload && nat <= g.overload) out.misfires++;
      // Shock (X): any Hit Test whose unmodified result is a 5 or 6 triggers it, so attacks without a Hit Test
      // (Template weapons, a Barrage fired out of sight, Deflagrate) never do (CONFIRMED)
      if (nat >= 5) out.shockRolls++;
      // Blast (X): a miss scatters the marker; shoot.cjs makes one Scatter Roll for the Fire Group's misses
      if (nat < g.hitNeed) { if (g.blastN) out.blastMisses++; continue; }
    }
    // Blast (X): one Hit Test, and every model under the marker takes a hit (CONFIRMED)
    for (let rep = 0; rep < (g.blastN || 1); rep++) {
      if (ctx.martyr && ctx.martyr.wounds <= 0) break;
      out.hits++;
      // Snap Shots and Blast, Barrage and Template weapons never trigger Precision (CONFIRMED)
      const isPrecision = precision && nat >= Math.max(precision, ctx.precisionMin || 0) && g.hitNeed != null && !g.snap && !has(rules, 'Blast') && !has(rules, 'Barrage');
      if (isPrecision) out.precisionHits++;
      const victim = ctx.martyr && ctx.martyr.wounds > 0 ? ctx.martyr : pickModel(target, isPrecision || attackerAllocates);
      if (!victim) break;
      // Anathema: Psychic Weapons have no effect on the model (CONFIRMED)
      if (psychic && has(victim.rules, 'Anathema')) continue;
      let autoWound = false, extraD = 0, wroll = 6;
      if (g.hitNeed != null && crit && nat >= crit) { autoWound = true; extraD = 1; } else if (g.hitNeed != null && rend && nat >= rend && !victim.vehicle) autoWound = true;
      // ---- vehicles: Armour Penetration ----
      if (victim.vehicle) {
        const av = armourFacing(target, g.from || target, g.melee, g.indirect);
        const pen = g.S + dice.d6();
        const pens = pen > av || (bane && pen >= av);
        const glance = !pens && pen === av;
        if (!pens && !glance) continue;
        out.wounds++;
        // a Penetrating Hit may be saved by the vehicle's Invulnerable Save (the Medusa Shroud's 5+ against shooting,
        // Rangdan wargear) or Cover Save, then Shrouded; a Glancing Hit gets no save (CONFIRMED)
        if (pens) {
          const vinv = Math.min(invSave(victim, g), target.protected ? 6 : 7, !g.melee && (victim.items || []).includes('Medusa Shroud') ? 5 : 7, !g.melee && ctx.coverSave ? ctx.coverSave : 7);
          if (vinv <= 6 && dice.d6() >= vinv) continue;
          const shr = bloodCrow(g, (ctx.noShrouded ? 7 : Math.min(ctx.shrouded || 7, target.buff?.shrouded || 7, xOf(victim.rules, 'Shrouded') || 7)));
          if (!g.melee && shr <= 6 && dice.d6() >= shr) continue;
        }
        out.unsaved++;
        if (pens) {
          // a Penetrating Hit removes Hull Points equal to its Damage (doubled by Melta in range)
          applyDamage(victim, Math.max(1, (g.D + extraD) * (inMelta ? 2 : 1)), target, out, ctx);
        } else if (/Super-[Hh]eavy|Flyer/.test(victim.unitType)) {
          // Super-Heavy and Flyer: no roll on the Vehicle Damage Table, the model loses a single Hull Point
          applyDamage(victim, 1 + (has(victim.rules, 'Third-Line') ? 1 : 0), target, out, ctx);
        } else {
          // a Glancing Hit rolls on the Vehicle Damage Table (resolved at the end of the attack)
          out.vehicleStatuses.push(core.vehicleDamage(dice));
          if (has(victim.rules, 'Third-Line')) applyDamage(victim, 1, target, out, ctx);
        }
        continue;
      }
      // ---- wound ----
      if (!autoWound) {
        wroll = dice.d6();
        // The Gorgon's Scales (Iron Hands): -1 Strength to wound them with shooting
        const sPen = !g.melee && legions.is(target, 'Iron Hands') ? 1 : 0;
        // the Toughness most of the unit's models have (CONFIRMED)
        let need = woundNeed(g.S - sPen, majority(target, 'T', 4) + (target.buff?.tough || 0));
        if (ctx.hatred) need = Math.max(2, need - 1);
        const ok = (need <= 6 && wroll >= need) || (poison && wroll >= poison);
        if (!ok) continue;
        // Promethean Endurance (Salamanders): an unmodified 1 or 2 never wounds them
        if (wroll <= 2 && legions.is(target, 'Salamanders')) continue;
        // Bulwark of the Imperium (Rogal Dorn's gambit): an unmodified roll under ctx.minWound never wounds
        if (ctx.minWound && wroll < ctx.minWound) continue;
        // Anathema: Immaterial weapons wound only on a 5+ (INFERRED from the rule's summary line)
        if (immaterial && has(victim.rules, 'Anathema') && wroll < 5) continue;
      }
      out.wounds++;
      let ap = g.AP;
      if (breach && wroll >= breach) ap = 2;
      if (shred && wroll >= shred) extraD += 1;
      const through = bypass && wroll >= bypass;
      // ---- save: the best of Armour, Invulnerable and Cover ----
      if (!through) {
        // a reaction's Invulnerable Save for this attack (Fortress of the Mind)
        const arm = save(victim.p.SAV), inv = Math.min(invSave(victim, g), target.buff?.inv || 7);
        let best = Math.min(ap <= arm ? 7 : arm, inv);
        if (ctx.coverSave && !g.melee) best = Math.min(best, ctx.coverSave);
        if (best <= 6 && dice.d6() >= best) continue;
        // ---- damage mitigation: Feel No Pain, Shrouded against shooting ----
        const fnp = Math.min(xOf(victim.rules, 'Feel No Pain') || 7, target.buff?.fnp || 7, namesWithin(target), has(victim.rules, 'The Blood is Forever') ? ctx.outnumberFnp || 7 : 7, psychic ? xOf(victim.rules, 'Adamantium Will') || 7 : 7, has(victim.rules, 'Worm Gestalt') && !(g.weaponTraits || []).includes('Flame') && !has(rules, 'Aflame') ? 5 : 7,
          !g.melee ? bloodCrow(g, (ctx.noShrouded ? 7 : Math.min(xOf(victim.rules, 'Shrouded') || 7, ctx.shrouded || 7, target.buff?.shrouded || 7))) : 7);
        if (fnp <= 6 && dice.d6() >= fnp) continue;
      }
      out.unsaved++;
      const ew = murderous && wroll >= murderous ? 0 : Math.max(xOf(victim.rules, 'Eternal Warrior') || 0, target.buff?.ew || 0);
      const dmg = drakenscale(victim, g) ? 1 : ew ? Math.max(1, g.D + extraD - ew) : g.D + extraD;
      applyDamage(victim, dmg, target, out, ctx);
    }
  }
  return out;
}

/**
 * Rules that keep a model from being Removed as a Casualty when its Wounds reach 0: on the roll it stays with 1 Wound.
 * Seeker of Atonement (Hibou Khan's gambit, ctx.lastStand from assault.cjs): once in the challenge's Strike Step, on
 * its n+. The Ghost of Saiph (Aster Crohne): the first time in the battle, on a 4+. Born Survivor (Garviel Loken): each
 * time, on a 4+ (the AI always rolls). All CONFIRMED; ASSUMPTION: only damage from attacks is covered, not wounds lost
 * outside an attack (Perils, a gambit's own cost). Returns the rule that saved the model, or null.
 */
function cheatsDeath(model, ctx) {
  const dice = ctx.dice;
  if (!dice) return null;
  const ls = ctx.lastStand;
  if (ls && ls.model === model && !ls.used) { ls.used = true; if (dice.d6() >= ls.n) { if (ls.onSave) ls.onSave(); return ls.rule || 'Seeker of Atonement'; } }
  if (has(model.rules, 'The Ghost of Saiph') && !model.ghostUsed) { model.ghostUsed = true; if (dice.d6() >= 4) return 'The Ghost of Saiph'; }
  if (has(model.rules, 'Born Survivor') && dice.d6() >= 4) return 'Born Survivor';
  return null;
}

function applyDamage(model, dmg, unit, out, ctx) {
  const before = model.wounds;
  model.wounds = Math.max(0, model.wounds - dmg);
  if (before > 0 && model.wounds === 0) {
    const saved = cheatsDeath(model, ctx);
    if (saved) {
      model.wounds = 1;
      if (ctx.log) ctx.log(`      ${model.name} is not Removed as a Casualty and stands with 1 Wound (${saved})`);
    }
  }
  out.damage += before - model.wounds;
  if (before > 0 && model.wounds === 0) {
    out.kills++;
    out.killed.push(model);
    if (ctx.onKill) ctx.onKill(model, unit);
  }
}

const statsMemo = new Map();
/** The Characteristics a Heavy (X) or Ordnance (X) names: "RS & AP" -> ['RS', 'AP']. */
const statsOf = (x) => { let v = statsMemo.get(x); if (!v) { v = x.split(/\s*(?:&|,|\band\b)\s*/i).map((s) => s.trim().toUpperCase()).filter(Boolean); statsMemo.set(x, v); } return v; };

/** Build the attacks a model makes with a ranged weapon at a target (Heavy, Ordnance, Blast, Template handled here). */
function rangedGroup(model, w, target, opts) {
  const rules = w.specialRules || [];
  const stationary = opts.stationary;
  let FP = num(w.FP, 1) + (opts.fpBonus || 0);
  let S = num(w.RS, 4), AP = num(w.AP, 7), D = Math.max(1, num(w.D, 1));
  let BS = num(model.p.BS, 4);
  // Fury of the Legion (Tactical Squads): a bolter gains Heavy (FP) for the attack (CONFIRMED)
  const heavy = argOf(rules, 'Heavy') || (has(model.rules, 'Fury of the Legion') && /^bolter$/i.test(w.base || w.name) ? 'FP' : null), ord = argOf(rules, 'Ordnance');
  // a rule may name two Characteristics ("Ordnance (RS & AP)"); R (Range) is applied in fire.cjs
  if ((stationary || opts.heavyOK) && heavy) for (const c of statsOf(heavy)) { if (c === 'FP') FP += 1; else if (c === 'S' || c === 'RS') S += 1; else if (c === 'D') D += 1; else if (c === 'AP') AP = Math.max(2, AP - 1); else if (c === 'BS') BS += 1; }
  if (stationary && ord) for (const c of statsOf(ord)) { if (c === 'FP') FP *= 2; else if (c === 'S' || c === 'RS') S *= 2; else if (c === 'D') D *= 2; else if (c === 'AP') AP = 2; }
  // Wall Breaker: +1 Strength at a Building, Fortification or Stationary vehicle (mechanicum.cjs)
  if (mechanicum.wallBreaker(model, target)) S += 1;
  // a pair or more of the weapon ("Two ... Mounted") multiplies Firepower after Heavy and Ordnance
  FP *= (w.count || 1);
  const aliveN = target.models.filter((m) => m.wounds > 0).length;
  const vehicleTarget = target.models.some((m) => m.wounds > 0 && m.vehicle);
  const aim = bloodCrowAim(model, target);
  const bs = aim ? Math.max(6, BS + (opts.bsMod || 0)) : BS + (opts.bsMod || 0);
  let attacks = FP, hitNeed = hitNeedBS(bs), blastN = 0, pIndirect = null;
  // Skyfire: against a Flyer a weapon with Skyfire makes normal Hit Tests and every other weapon Snap Shots, also in
  // Reactions; a unit with any Tactical Status gets no benefit from it (CONFIRMED). opts.vsFlyer and opts.statused
  // come from fire.cjs and shoot.cjs
  const flyerSnap = !!opts.vsFlyer && !(!opts.statused && (has(rules, 'Skyfire') || has(model.rules, 'Skyfire')));
  const snap = (!!opts.snap || flyerSnap) && !aim;
  // Snap Shots use their own column of the Hit Test table; BS 6+ scores Critical Hits, BS 10+ always does
  const bsCrit = snap ? null : core.bsCrit(bs);
  if (snap) hitNeed = core.snapHit(bs);
  else if (bsCrit === 1) hitNeed = 1;
  // a Barrage weapon fired at a unit out of Line of Sight (opts.indirect, fire.cjs) hits a vehicle's Side Armour
  const indirect = !!opts.indirect && has(rules, 'Barrage');
  if (has(rules, 'Template')) {
    // a flame template catches several models of a packed unit
    attacks = FP * Math.min(aliveN, vehicleTarget ? 1 : 4);
    hitNeed = null;
  } else {
    const blast = xOf(rules, 'Blast');
    if (blast) blastN = blastCount(aliveN, vehicleTarget, blast);
    // a Barrage Blast out of sight makes no Hit Test: each attack's marker takes an Indirect Scatter Roll of X dice
    // (CONFIRMED); shoot.cjs rolls it, and the AI expects the share indirectShare gives
    if (blast && indirect) { hitNeed = null; pIndirect = indirectShare(xOf(rules, 'Barrage') || 0, blast, target.r || 1, aliveN <= 1); }
  }
  return { weapon: w, attacks, blastN, S, AP, D, hitNeed, bsCrit: hitNeed == null ? null : bsCrit, snap, rules, melee: false, attackerModel: model, weaponTraits: w.traits || [], indirect, pIndirect };
}

/** A model's melee attacks with a weapon (Impact on the charge, Reaping Blow when outnumbered). */
function meleeGroup(model, w, target, opts) {
  const rules = w.specialRules || [];
  let A = Math.max(1, rel(w.AM, num(model.p.A, 1)));
  let S = rel(w.SM, num(model.p.S, 4));
  let ws = num(model.p.WS, 4);
  if (opts.charged) {
    const imps = [argOf(model.rules, 'Impact'), argOf(rules, 'Impact')].filter(Boolean);
    for (const x of imps) { if (x === 'A' || x === 'AM' || x === 'Attacks') A += 1; else if (x === 'S' || x === 'SM' || x === 'Strength') S += 1; else if (x === 'WS') ws += 1; }
  }
  if (opts.mods) { A += opts.mods.attacks || 0; S += opts.mods.str || 0; ws += opts.mods.ws || 0; }
  if (mechanicum.wallBreaker(model, target)) S += 1;
  // Disgraced: the model's Weapon Skill is halved (SHEET)
  if (model.disgraced) ws = Math.floor(ws / 2);
  const reap = Math.max(xOf(model.rules, 'Reaping Blow') || 0, xOf(rules, 'Reaping Blow') || 0);
  if (reap && opts.outnumbered) A += reap;
  const def = target.models.find((m) => m.wounds > 0) || target.models[0];
  // the Weapon Skill most of the target's models have; a vehicle counts as WS 1 (CONFIRMED); Ravening Madmen (Red
  // Butchers): Hit Tests against the unit count its Weapon Skill as 3 (CONFIRMED)
  const defWS = has(target.rules || [], 'Ravening Madmen') ? 3 : def.vehicle ? 1 : Math.floor((majority(target, 'WS', 4) + (target.buff?.ws || 0)) / (def.disgraced ? 2 : 1));
  return { weapon: w, attacks: A, S, AP: num(w.AP, 7), D: Math.max(1, num(w.D, 1)), hitNeed: hitNeedWS(ws, defWS), rules, melee: true, attackerModel: model, weaponTraits: w.traits || [] };
}

/** Expected unsaved damage of one group against a unit, for the AI to compare weapons and targets. */
function expectedGroup(g, target, ctx = {}) {
  const t = target.models.find((m) => m.wounds > 0);
  if (!t) return 0;
  // a Barrage Blast fired out of sight makes no Hit Test: its share is where the Indirect Scatter Roll leaves it
  const pHit = (g.pIndirect != null ? g.pIndirect : g.hitNeed == null ? 1 : Math.max(0, (7 - Math.max(1, g.hitNeed)) / 6)) * (g.blastN || 1);
  // share of hits that are Critical Hits (they wound automatically with +1 Damage)
  let crit = xOf(g.rules, 'Critical Hit');
  if (ctx.preyCrit) crit = crit ? Math.min(crit, ctx.preyCrit) : ctx.preyCrit;
  if (g.bsCrit) crit = crit ? Math.min(crit, g.bsCrit) : g.bsCrit;
  const pCrit = g.hitNeed == null || !crit ? 0 : Math.min(1, (7 - Math.max(crit, g.hitNeed)) / (7 - Math.max(1, g.hitNeed)));
  if (t.vehicle) {
    const av = num(t.p.SIDE ?? t.p.FRONT, 10);
    let p = 0; for (let r = 1; r <= 6; r++) if (g.S + r > av || (has(g.rules, 'Armourbane') && g.S + r >= av)) p += 1 / 6; else if (g.S + r === av) p += 0.5 / 6;
    const shr = g.melee ? 7 : Math.min(xOf(t.rules, 'Shrouded') || 7, target.buff?.shrouded || 7);
    const vinv = Math.min(invSave(t, g), target.protected ? 6 : 7, !g.melee && (t.items || []).includes('Medusa Shroud') ? 5 : 7, !g.melee && ctx.coverSave ? ctx.coverSave : 7);
    return g.attacks * pHit * p * Math.min(g.D, num(t.p.HP, 1)) * (shr <= 6 ? (shr - 1) / 6 : 1) * (vinv <= 6 ? (vinv - 1) / 6 : 1);
  }
  const need = woundNeed(g.S - (!g.melee && legions.is(target, 'Iron Hands') ? 1 : 0), majority(target, 'T', 4) + (target.buff?.tough || 0));
  const breach = xOf(g.rules, 'Breaching'), poison = poisonedX(g.rules, target);
  const arm = save(t.p.SAV), inv = Math.min(invSave(t, g), target.buff?.inv || 7);
  const sal = legions.is(target, 'Salamanders');
  let e = 0;
  for (let r = 1; r <= 6; r++) {
    if (!((need <= 6 && r >= need) || (poison && r >= poison))) continue;
    if (sal && r <= 2) continue;
    const ap = breach && r >= breach ? 2 : g.AP;
    let sv = Math.min(ap <= arm ? 7 : arm, inv);
    if (ctx.coverSave && !g.melee) sv = Math.min(sv, ctx.coverSave);
    e += (1 / 6) * (sv <= 6 ? (sv - 1) / 6 : 1);
  }
  const fnp = Math.min(xOf(t.rules, 'Feel No Pain') || 7, target.buff?.fnp || 7, namesWithin(target), has(t.rules, 'Worm Gestalt') ? 5 : 7, !g.melee ? bloodCrow(g, Math.min(xOf(t.rules, 'Shrouded') || 7, target.buff?.shrouded || 7)) : 7);
  const ew = Math.max(xOf(t.rules, 'Eternal Warrior') || 0, target.buff?.ew || 0);
  const drake = drakenscale(t, g);
  const dmg = (x) => (drake ? 1 : Math.min(num(t.p.W, 1), ew ? Math.max(1, x - ew) : x));
  // a Critical Hit skips the Wound Test (its natural roll counts as the wound roll for Breaching)
  const apC = breach && breach <= 6 ? 2 : g.AP;
  let svC = Math.min(apC <= arm ? 7 : arm, inv);
  if (ctx.coverSave && !g.melee) svC = Math.min(svC, ctx.coverSave);
  const eC = svC <= 6 ? (svC - 1) / 6 : 1;
  const mit = fnp <= 6 ? (fnp - 1) / 6 : 1;
  return g.attacks * pHit * ((1 - pCrit) * e * dmg(g.D) + pCrit * eC * dmg(g.D + 1)) * mit;
}

module.exports = { STATUSES, resolveGroup, rangedGroup, meleeGroup, expectedGroup, pickModel, armourFacing, blastCount, modelsUnder, indirectShare, statsOf, SCATTER_HIT };
