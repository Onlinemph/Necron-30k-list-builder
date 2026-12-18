'use strict';
// Characters joining units. CONFIRMED (data/bsdata/common.json): models with the Command or Specialist Sub-Type may
// join and leave Units; a Paragon may join a Unit that includes Infantry; nothing joins a Flyer or a Fortification;
// Malefic models only join, or are joined by, Malefic models; a model with Lone Killer can't be joined; a joined
// character is part of its unit, embarking with it. MISSION: characters join their unit before it is deployed.
//
// The AI attaches each character before deployment and keeps it there: the rules let characters join or leave in the
// Move Sub-Phase and any number join one unit (CONFIRMED), but the AI keeps one per unit (so transports aren't
// overfilled), except that a character with no other unit to join may join a Retinue that already has one (stacks),
// and never moves them between units. On the table the character is one more model of its unit: it moves
// with it at the slowest model's pace, lends its Leadership, can be singled out by Precision hits and can fight
// challenges. For scoring it stays its own unit: when it falls its Kill Points, Slay the Warlord and First Strike
// count as for any destroyed unit.
const { num, has } = require('./rules.cjs');
const { alive } = require('./checks.cjs');
const ai = require('./ai.cjs');
const legions = require('./legions.cjs');

const kind = (m) => (/Cavalry/.test(m.unitType) ? 'Cavalry' : /Walker/.test(m.unitType) ? 'Walker' : /Paragon/.test(m.unitType) ? 'Paragon' : /Infantry/.test(m.unitType) ? 'Infantry' : 'Other');
const isCharacter = (u) => u.models.length === 1 && !u.vehicle && /Command|Specialist|Paragon/.test(u.models[0].unitType) && !/Flyer/.test(u.models[0].unitType);
// rules that only work if every model in the unit has them, so a character can't take a unit into them alone
const ALL_OR_NOTHING = ['Deep Strike', 'Outflank', 'Infiltrate'];

function canJoin(c, h) {
  if (h === c || h.side !== c.side || h.vehicle || h.models.length < 2) return false;
  const cm = c.models[0], hm = h.models;
  if (hm.some((m) => /Flyer|Fortification/.test(m.unitType) || m.vehicle)) return false;
  // a character joins units of its own army list (ASSUMPTION: the rulebook allows mixed Factions at a penalty the
  // simulator doesn't play, so it doesn't mix them); a Rogue Trader joins anyone's (Welcome in Every Court, CONFIRMED)
  // and so does a model with The Engram of Authority (CONFIRMED)
  if (c.armyId && h.armyId && c.armyId !== h.armyId && !(cm.traits || []).includes('Rogue Trader') && !cm.engram) return false;
  // Cortex Corruption: its unit can't be joined (CONFIRMED)
  if (hm.some((m) => has(m.rules, 'Cortex Corruption'))) return false;
  if (hm.some((m) => has(m.rules, 'Lone Killer')) || has(cm.rules, 'Lone Killer')) return false;
  const malefic = (m) => /Malefic/.test(m.unitType);
  // The Power of the Word (Lorgar), Lord of the Blessed (Erebus): he may join Malefic units as if he were Malefic
  if (malefic(cm) !== hm.every(malefic) && !((has(cm.rules, 'The Power of the Word') || has(cm.rules, 'Lord of the Blessed')) && hm.every(malefic))) return false;
  // Corax's Shame (Deliverers): never joined by Corvus Corax; Wolf-kin of Russ: joined by nobody but Leman Russ (CONFIRMED)
  if (has(h.rules, 'Corax’s Shame') && /^Corvus Corax/.test(cm.name || '')) return false;
  if (has(h.rules, 'Wolf-kin of Russ') && !/^Leman Russ/.test(cm.name || '')) return false;
  // a Paragon joins Infantry; anyone else joins models that move as they do
  // Master of Machines, Master of Automata: it may also join a unit that includes Automata (CONFIRMED)
  const automataOK = (has(cm.rules, 'Master of Machines') || has(cm.rules, 'Master of Automata')) && hm.some((m) => /Automata/.test(m.unitType));
  if (kind(cm) === 'Paragon') { if (!hm.some((m) => /Infantry/.test(m.unitType))) return false; }
  else if (!hm.some((m) => kind(m) === kind(cm)) && !automataOK) return false;
  if (ALL_OR_NOTHING.some((r) => has(h.rules, r) && !has(cm.rules, r))) return false;
  // Bitter Duty: only with others that have it; Ravening Madmen: joined only by models that have it (CONFIRMED)
  if (has(h.rules, 'Bitter Duty') !== has(cm.rules, 'Bitter Duty')) return false;
  if (has(h.rules, 'Ravening Madmen') && !has(cm.rules, 'Ravening Madmen')) return false;
  return true;
}

/** How much the AI likes putting character c with host h. */
function hostValue(state, c, h, foes) {
  const cm = c.models[0];
  let v = 0;
  // a Retinue is bought to escort characters; one already escorting someone is worth less to the next
  if (/Retinue/.test(h.role)) v += h.joined?.length ? 20 : 60;
  // Neural Collars only work in a unit made entirely of collared models
  if (alive(h).every((m) => has(m.rules, 'Neural Collars')) && !has(cm.rules, 'Neural Collars')) v -= 1000;
  // a fighter goes with fighters, and adds to their charge
  const cMelee = ai.meleeValue(state, c, foes), hMelee = ai.meleeValue(state, h, foes);
  v += Math.min(cMelee, 80) * (hMelee > ai.shootValue(state, h, foes) ? 0.8 : 0.3) + hMelee * 0.1;
  // lending Leadership and Cool to a big unit
  const ld = (u) => Math.max(...alive(u).map((m) => num(m.p.LD, 7)));
  v += Math.max(0, num(cm.p.LD, 7) - ld(h)) * 4 * Math.min(10, alive(h).length) / 5;
  // scoring units keep their objectives longer with a leader
  if (alive(h).some((m) => /Line/.test((m.rules || []).join()))) v += 8;
  // don't slow a fast unit down
  if (num(cm.p.M, 6) < Math.min(...alive(h).map((m) => num(m.p.M, 6)))) v -= 15;
  // The Deus Machina lets Automata hold markers; Comptroller adds to what the unit scores on one (mechanicum.cjs)
  const mech = require('./mechanicum.cjs');
  if (cm.deusMachina && alive(h).some((m) => /Automata/.test(m.unitType)) && !mech.deusMachina(alive(h))) v += 30;
  const ctrl = mech.comptroller([...alive(h), cm]);
  if (ctrl && !alive(h).some((m) => /Automata/.test(m.unitType) && !cm.deusMachina) && !has(h.rules, 'Heedless')) v += 6 * ctrl;
  // a character without the unit's Legion Trait (a Rogue Trader) switches off its Legion Tactica and Advanced
  // Reaction, which need every model to have it: weighed at a quarter of the unit's points
  if (stripsTactica(c, h)) v -= 0.25 * h.pts;
  return v;
}
const stripsTactica = (c, h) => !!legions.legionOf(h) && !(c.models[0].traits || []).includes(h.legion);

/** Attach characters to units for both sides, before deployment. Returns the joins made. */
function joinCharacters(state) {
  const joins = [];
  for (const side of [0, 1]) {
    const mine = state.units.filter((u) => u.side === side);
    const foes = state.units.filter((u) => u.side !== side);
    const chars = mine.filter(isCharacter).sort((a, b) => b.pts - a.pts);
    for (const c of chars) {
      // one character to a unit; a character with nowhere else to go may join a Retinue that already has one
      const pick = (stacking) => {
        let best = null;
        for (const h of mine) {
          if (isCharacter(h) || !canJoin(c, h) || (h.joined?.length ? !stacking || !stacks(state, c, h) : stacking)) continue;
          const v = hostValue(state, c, h, foes);
          // a join that costs the unit its Tactica must be worth it on its own; otherwise the character stands alone
          if (v > (stripsTactica(c, h) ? 0 : -100) && (!best || v > best.v)) best = { h, v };
        }
        return best;
      };
      const best = pick(false) || pick(true);
      if (!best) continue;
      attach(state, c, best.h);
      joins.push({ character: c.name, unit: best.h.name });
    }
  }
  return joins;
}

/**
 * May character c join host h, which already has a character? The rules let any number join (CONFIRMED); the AI adds
 * one only to a Retinue, only for a character that would otherwise stand alone, and only while the unit still fits a
 * transport it could ride without c.
 */
function stacks(state, c, h) {
  if (!/Retinue/.test(h.role)) return false;
  const { canCarry } = require('./move.cjs');
  const rides = state.units.filter((t) => t.side === h.side && t.capacity && canCarry(t, h));
  if (!rides.length) return true;
  const bigger = Object.assign({}, h, { models: [...h.models, c.models[0]] });
  return rides.some((t) => canCarry(t, bigger));
}

/** Make character c one more model of host h; c stops being a unit on the table but is remembered for scoring. */
function attach(state, c, h) {
  const m = c.models[0];
  const info = { name: c.name, role: c.role, pts: c.pts, side: c.side, uid: c.uid, primeStats: c.primeStats, warlord: c.warlord, models: [m], dead: false };
  m.joinedFrom = info;
  h.models.push(m);
  h.joined = (h.joined || []).concat(info);
  h.kpPts = h.kpPts ?? h.pts;
  h.pts += c.pts;
  h.psyker = h.psyker || c.psyker;
  h.rules = [...new Set([...h.rules, ...m.rules.filter((r) => !ALL_OR_NOTHING.some((x) => r.startsWith(x)))])];
  // Wall Breaker: attacks made by the unit it's part of (CONFIRMED)
  if (has(m.rules, 'Wall Breaker')) for (const x of h.models) if (!has(x.rules, 'Wall Breaker')) x.rules = [...x.rules, 'Wall Breaker'];
  h.traits = [...new Set([...h.traits, ...(m.traits || [])])];
  // Void Commander (Alexis Polux) with a Breacher Squad, Master of the Justaerin (Ezekyle Abaddon) with a Justaerin
  // Terminator Squad: the unit gains Deep Strike (CONFIRMED; the Feel No Pain on arrival is in move.cjs)
  if ((has(m.rules, 'Void Commander') && /Breacher/.test(h.name)) || (has(m.rules, 'Master of the Justaerin') && /Justaerin/.test(h.name))) h.rules = [...new Set([...h.rules, 'Deep Strike'])];
  // Lord of the Blessed (Erebus): in a Malefic unit he is treated as Malefic (CONFIRMED)
  if (has(m.rules, 'Lord of the Blessed') && !/Malefic/.test(m.unitType) && h.models.every((x) => x === m || /Malefic/.test(x.unitType))) m.unitType = m.unitType.replace(/\)$/, ', Malefic)');
  iconOfTheWarmaster(h, true);
  state.units = state.units.filter((u) => u !== c);
  for (const a of state.armies) a.units = a.units.filter((u) => u !== c);
  state.log(`${c.name} joins ${h.name}`);
}

/**
 * Icon of the Warmaster (Maloghurst the Twisted's wargear): while its bearer is part of a unit, that unit's models with
 * Line (X) or Vanguard (X) have X one higher (CONFIRMED; ASSUMPTION: the text's "DX" is the X). on: the bearer is in
 * the unit and alive; false puts the models' rules back (battle.cjs calls it when he falls).
 */
function iconOfTheWarmaster(h, on) {
  const bearer = h.models.find((m) => m.joinedFrom && (m.items || []).some((i) => /^Icon of the Warmaster/i.test(i)));
  if (!bearer) return;
  for (const m of h.models) {
    if (m === bearer) continue;
    if (on && !m.iconBase && m.rules.some((r) => /^(Line|Vanguard) \(\d+\)/.test(r))) {
      m.iconBase = m.rules;
      m.rules = m.rules.map((r) => r.replace(/^(Line|Vanguard) \((\d+)\)/, (s, n, x) => `${n} (${+x + 1})`));
    } else if (!on && m.iconBase) { m.rules = m.iconBase; m.iconBase = null; }
  }
}

module.exports = { joinCharacters, canJoin, isCharacter, attach, iconOfTheWarmaster };
