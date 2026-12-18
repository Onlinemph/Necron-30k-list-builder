#!/usr/bin/env node
'use strict';
// Screens every unit of one or more army lists with the simulator's own combat maths, and lists what the simulator
// can't play for each. A quick filter for picking units to battle-test, not a verdict: it scores each unit at its
// smallest size with its required weapon picks made the way the strength lists make them (the best choice that costs
// no more than the cheapest), and it knows nothing of movement, transports, objectives or terrain.
//
//   node sim/screen.cjs solar-auxilia mechanicum [--roles "Armour,Heavy Assault"] [--json out.json]
//
// For each unit:
//   near  points it destroys in a turn, per point it costs: shooting at 18" plus fighting after a charge, averaged
//         over a Tactical Squad, Justaerin Terminators and a Predator
//   far   the same for shooting at 36"
//   exch  points it destroys in a turn for each point the enemy destroys of it in a turn (a Tactical Squad, a Heavy
//         Support Squad, Justaerin and a Predator, each shooting at 24" and charging): above 1 it trades up
// Calibration in this ruleset: Firedrakes 2.5, Pyroclasts 1.4, a lascannon Predator 1.0, a Tactical Squad 0.6.
const fs = require('fs');
const path = require('path');
const { createBuilder } = require('./lists/builder.cjs');
const { buildUnit, buildArmy, resolveItem, loadArmyData } = require('./lib/army.cjs');
const ai = require('./lib/ai.cjs');

const SRC = fs.readdirSync(path.join(__dirname, 'lib')).map((f) => fs.readFileSync(path.join(__dirname, 'lib', f), 'utf8')).join('\n').toLowerCase();
/** A rule the simulator's code names somewhere (by its name before any "(X)"). */
const known = (r) => { const b = String(r).replace(/\s*\(.*$/, '').trim().toLowerCase(); return !b || SRC.includes(b); };

const LISTS = path.join(__dirname, 'lists');
const soh = buildArmy(path.join(LISTS, 'legions', 'sons-of-horus.json'), 1).units;
const ref = (n) => soh.find((u) => u.name === n);
const TARGETS = ['Tactical Squad', 'Justaerin Terminator Squad', 'Predator'].map(ref);
const ATTACKERS = ['Tactical Squad', 'Heavy Support Squad', 'Justaerin Terminator Squad', 'Predator'].map(ref);

function score(u) {
  const st = { cache: { shoot: new Map(), melee: new Map() }, table: { pieces: [], objectives: [] }, units: [] };
  u.turn = { charged: true };
  let near = 0, far = 0;
  for (const t of TARGETS) { near += ai.meleeEV(st, u, t) + ai.evAt(ai.shootTable(st, u, t), 18); far += ai.evAt(ai.shootTable(st, u, t), 36); }
  let inc = 0;
  for (const a of ATTACKERS) { a.turn = { charged: true }; inc += Math.min(u.pts, ai.evAt(ai.shootTable(st, a, u), 24) + (u.vehicle ? 0 : ai.meleeEV(st, a, u))); }
  near /= TARGETS.length; far /= TARGETS.length; inc /= ATTACKERS.length;
  return { near: near / u.pts, far: far / u.pts, exch: inc ? near / inc : 0 };
}

function screen(armies, roles) {
  const out = [];
  for (const army of armies) {
    const b = createBuilder(army, { smart: true });
    const { D, weapons } = loadArmyData(army);
    for (const def of D.units) {
      if (roles && !roles.includes(def.role)) continue;
      const row = { army, id: def.id, name: def.name, role: def.role };
      try {
        const { s } = b.mk([def.role, def.id]);
        const u = buildUnit(army, b.army(), { role: def.role, unit: s }, { name: 'screen', kind: 'auxiliary' }, 0);
        if (!u.models.length) throw new Error('no models at its smallest size');
        Object.assign(row, { pts: u.pts, models: u.models.length }, score(u));
        const ms = u.models;
        const flags = [];
        if (ms.some((m) => /Automata/.test(m.unitType))) flags.push('Automata');
        if (u.rules.some((r) => /^Heedless/.test(r))) flags.push('Heedless');
        if (u.rules.some((r) => /^Line/.test(r))) flags.push('Line');
        if (/Flyer/.test(u.unitType)) flags.push('Flyer');
        if (ms.some((m) => !m.vehicle && !m.ranged.length && m.melee.every((w) => w.name === 'Close combat weapon'))) flags.push('unarmed');
        if (ms.some((m) => m.vehicle && !m.ranged.length)) flags.push('no guns');
        row.flags = flags;
        row.unresolved = [...new Set(ms.flatMap((m) => m.items.filter((i) => { const f = resolveItem(weapons, i); return !f.ranged.length && !f.melee.length; })))];
        row.unplayed = [...new Set([...ms.flatMap((m) => m.rules), ...ms.flatMap((m) => [...m.ranged, ...m.melee].flatMap((w) => w.specialRules || []))]
          .filter((r) => !known(r)).map((r) => r.replace(/\s*\(.*$/, '')))];
      } catch (e) { row.error = String(e.message).slice(0, 120); }
      out.push(row);
    }
  }
  return out;
}

function main() {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
  const roles = opt('--roles'), json = opt('--json');
  if (!argv.length) { console.error('usage: node sim/screen.cjs <army> [<army> ...] [--roles "Armour,Troops"] [--json out.json]'); process.exit(1); }
  const rows = screen(argv, roles ? roles.split(',').map((r) => r.trim()) : null);
  if (json) fs.writeFileSync(json, JSON.stringify(rows, null, 1));
  // one row per unit name and cost (units shared between lists appear once)
  const seen = new Set();
  const ok = rows.filter((r) => !r.error && !seen.has(r.name + r.pts) && seen.add(r.name + r.pts)).sort((a, b) => b.exch - a.exch);
  console.log(' exch  near   far  pts  role            unit');
  for (const r of ok) {
    const notes = [...r.flags, ...(r.unplayed.length ? [`not played: ${r.unplayed.join(', ')}`] : []), ...(r.unresolved.length ? [`no profile: ${r.unresolved.join(', ')}`] : [])];
    console.log(`${r.exch.toFixed(2).padStart(5)} ${r.near.toFixed(2).padStart(5)} ${r.far.toFixed(2).padStart(5)} ${String(r.pts).padStart(4)}  ${r.role.padEnd(15)} ${r.name} (${r.army})${notes.length ? '  ' + notes.join('; ') : ''}`);
  }
  for (const r of rows.filter((x) => x.error)) console.log(`  not screened: ${r.name} (${r.army}): ${r.error}`);
}

if (require.main === module) main();
module.exports = { screen, score };
