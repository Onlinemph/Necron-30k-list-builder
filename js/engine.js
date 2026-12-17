/* Necron 30k list builder: points, options and validation.
 * Plain script so the app works from file:// — exposes `NecronEngine` on window,
 * or module.exports under Node (tests). */
(function (root) {
  'use strict';

  const ROLES = [
    'Warlord', 'High Command', 'Command', 'Retinue', 'Elites', 'War Engine', 'Troops',
    'Support', 'Transport', 'Heavy Assault', 'Heavy Transport', 'Armour', 'Recon',
    'Fast Attack', 'Lord of War', 'Fortification',
  ];

  const ARKANA = ['Chronomancy', 'Ethermancy', 'Geomancy', 'Plasmancy', 'Psychomancy', 'Technomancy'];

  const norm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  /** Key for matching a wargear line ("2 Gauss Slicers", "Hull (left) mounted Gauss Flayer Array") to a weapon profile. */
  const wkey = (n) => {
    let k = norm(n).replace(/\s+with .*$/, '').replace(/^the \w+ profile has /, '').replace(/-/g, ' ');
    // strip counts and mount prefixes in any order: "Two Centreline Mounted big shootas", "3 Arm Mounted supa-rokkits"
    for (let prev = null; prev !== k;) {
      prev = k;
      k = k.replace(/^\d+\s*x?\s+/, '')
        .replace(/^(a|an|one|two|three|four|pair of|paired)\s+/, '')
        .replace(/^((hull|centreline|centerline|sponson|pintle|turret|rear|front|side|arm|carapace|head)\s+)+mounted\s+/, '')
        .replace(/^twin linked\s+/, 'twin ');
    }
    return k.replace(/s$/, '');
  };

  // the count on a wargear item ("3 Hull (front) mounted Plasma-Disintegrator Cannons", "Two Macro-Scalpels")
  const COUNT_WORDS = { two: 2, three: 3, four: 4 };
  const itemCount = (w) => {
    const m = String(w).match(/^(\d+)\s*x?\s+|^(two|three|four)\s+/i);
    return m ? (m[1] ? +m[1] : COUNT_WORDS[m[2].toLowerCase()]) : 1;
  };
  // the same item with another count: 1 drops the count and the plural, more adds both
  const withCount = (w, n) => {
    const rest = String(w).replace(/^(\d+\s*x?|two|three|four)\s+/i, '');
    if (n === 1) return /[^s]s$/.test(rest) ? rest.slice(0, -1) : rest;
    return `${n} ${/s$/.test(rest) ? rest : rest + 's'}`;
  };

  let uidCounter = 0;
  function uid(prefix) {
    uidCounter += 1;
    return (prefix || 'x') + Date.now().toString(36) + uidCounter.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function createEngine(data) {
    // Per-unit faction choice: Crypto-Arkana for Necrons, Great Clan for Orks. Ork data marks it
    // with factionChoice / fixedChoice; both map onto the same fields.
    const CHOICE = (data.meta && data.meta.choice) || { label: 'Crypto-Arkana', options: ARKANA };
    const RT_ARMY = 'rogue-traders';
    for (const u of data.units) {
      if (u.factionChoice) u.cryptoArkana = true;
      if (u.fixedChoice) u.fixedArkana = u.fixedChoice;
    }
    const unitsById = new Map(data.units.map((u) => [u.id, u]));
    const listsById = new Map((data.lists || []).map((l) => [l.id, l]));
    const detById = new Map((data.detachments || []).map((d) => [d.id, d]));

    // ---------- optional house rules (data.house): swapped in while the army's "House rules" choice is on ----------
    // Units and lists keep their ids, so a list moves between the printed codex and the house rules unchanged.
    // Units only the house rules add stay resolvable when they're off, and are flagged by their `when`.
    const house = data.house || null;
    const houseUnits = new Map(((house && house.units) || []).map((u) => [u.id, u]));
    const houseLists = new Map(((house && house.lists) || []).map((l) => [l.id, l]));
    let houseOn = false;
    function unit(id) { return houseUnits.has(id) && (houseOn || !unitsById.has(id)) ? houseUnits.get(id) : unitsById.get(id); }
    /** The unit as printed, or null for a unit only the house rules add. */
    function printedUnit(id) { return unitsById.get(id) || null; }
    function listById(id) { return (houseOn && houseLists.get(id)) || listsById.get(id); }
    function allUnits() {
      if (!houseOn) return data.units;
      return data.units.map((u) => houseUnits.get(u.id) || u).concat([...houseUnits.values()].filter((u) => !unitsById.has(u.id)));
    }

    // ---------- Aeonic Sequelae effects ----------
    const effects = (data.sequelaEffects && data.sequelaEffects.effects) || [];
    let activeSeq = new Set();
    function setSequelae(list) { activeSeq = new Set(list || []); }
    // ---------- what else is in the army: config choices, units, upgrades, and each unit's detachment ----------
    // BSData imports mark options, units and effects "only with X" (when) or "not with X" (unless).
    let ctx = { config: new Set(), units: new Set(), upgrades: new Set(), categories: new Set(), detOf: new Map(), warrants: new Set() };
    function setArmy(army) {
      houseOn = !!house && Object.values(army.config || {}).flat().includes(house.toggle.name);
      setSequelae(army.sequelae);
      const config = new Set(Object.values(army.config || {}).flat());
      const units = new Set(), upgrades = new Set(), categories = new Set(), detOf = new Map();
      for (const d of dets(army)) for (const s of d.slots) {
        if (!s.unit) continue;
        const u = unit(s.unit.unitId);
        units.add(s.unit.unitId);
        detOf.set(s.unit, baseName(d));
        for (const [id, v] of Object.entries(s.unit.options || {})) {
          if (v == null || v === false || v === '' || v === 0) continue;
          if (typeof v === 'string') upgrades.add(v);
          else if (Array.isArray(v)) v.forEach((x) => upgrades.add(x));
          else if (typeof v === 'object') Object.entries(v).forEach(([k, n]) => { if (n > 0) upgrades.add(k); });
          else { const o = u && (u.options || []).find((x) => x.id === id); if (o && o.choices[0]) upgrades.add(o.choices[0].name); }
        }
        if (u) for (const m of u.models) for (const w of m.wargear || []) upgrades.add(w);
        if (u) for (const c of u.categories || []) categories.add(c);
      }
      ctx = { config, units, upgrades, categories, detOf, warrants: new Set() };
      ctx.warrants = new Set(warrantArmies(army));
    }
    /** A detachment's own name, without an ally suffix ("Planetfall Speartip (Ultramarines)"). */
    function baseName(d) { const def = d.defId && detById.get(d.defId); return def ? def.name : d.name; }
    function condOk(c, sel, detName) {
      if (c.config) return ctx.config.has(c.config);
      if (c.unit) return ctx.units.has(c.unit);
      if (c.upgrade) return ctx.upgrades.has(c.upgrade);
      if (c.detachment) return (detName || (sel && ctx.detOf.get(sel))) === c.detachment;
      if (c.category) return ctx.categories.has(c.category);
      if (c.all) return c.all.every((x) => condOk(x, sel, detName));
      if (c.any) return c.any.some((x) => condOk(x, sel, detName));
      return false;
    }
    function available(x, sel, detName) {
      if (!x) return false;
      if (x.when && !x.when.some((c) => condOk(c, sel, detName))) return false;
      if (x.unless && x.unless.some((c) => condOk(c, sel, detName))) return false;
      return true;
    }
    /** A config group's limit after anything in the army that sets it (a Force Commander: 2; Oblitum Pattern Cohort: 0). */
    function configMax(g) {
      const hits = (g.maxWhen || []).filter((x) => condOk(x.when));
      if (!hits.length) return g.max;
      return hits.some((x) => x.max < g.max) ? Math.min(...hits.map((x) => x.max)) : Math.max(...hits.map((x) => x.max));
    }
    const condText = (c) => (c.all ? c.all.map((x) => condText(x)).join(' and ') : null) || (c.any ? c.any.map((x) => condText(x)).join(' or ') : null) || (c.category ? `a ${c.category}` : null) || c.config || c.unitName || (c.unit && unit(c.unit) ? unit(c.unit).name : c.unit) || c.upgrade || (c.detachment ? `the ${c.detachment}` : '?');

    function activeEffects(type) { return effects.filter((e) => activeSeq.has(e.sequela) && (!type || e.type === type)); }

    function unitHasTrait(u, t) {
      const k = t.replace(/[[\]]/g, '').toLowerCase();
      if (k === 'crypto-arkana') return !!(u.cryptoArkana || u.fixedArkana);
      const pool = [...(u.traits || []), ...u.models.map((m) => m.unitType || ''), ...(u.specialRules || [])];
      return pool.some((x) => x.toLowerCase().includes(k));
    }
    function unitHasRule(u, r) {
      const k = r.toLowerCase();
      return [...(u.specialRules || []), ...u.models.flatMap((m) => m.specialRules || [])].some((x) => x.toLowerCase().startsWith(k));
    }
    function effectMatches(e, u) {
      if (e.units && !e.units.includes(u.id)) return false;
      const f = e.filter;
      if (!f) return true;
      if (f.role && u.role !== f.role) return false;
      if (f.excludeRoles && f.excludeRoles.includes(u.role)) return false;
      if (f.cryptoArkana && !(u.cryptoArkana || u.fixedArkana)) return false;
      if (f.trait && !unitHasTrait(u, f.trait)) return false;
      if (f.withoutRule && unitHasRule(u, f.withoutRule)) return false;
      if (f.commandSubtype && !u.models.some((m) => /\bCommand\b/.test(m.unitType || ''))) return false;
      return true;
    }
    /** Unit options plus any granted by the chosen Aeonic Sequelae. */
    function optionsOf(sel) {
      const u = unit(sel.unitId);
      const extra = activeEffects('option').filter((e) => effectMatches(e, u)).map((e) => Object.assign({ replaces: [] }, e.option, { effect: e }));
      const choice = arkanaOf(sel);
      const byChoice = choice ? choiceEffects.filter((e) => e.type === 'option' && (e.choice || []).includes(choice) && choiceEffectMatches(e, u))
        .map((e) => Object.assign({ replaces: [] }, e.option, { effect: e })) : [];
      return (u.options || []).filter((o) => !(o.when || o.unless) || available(o, sel)).concat(extra, byChoice);
    }
    const choiceEffects = (data.choiceEffects && data.choiceEffects.effects) || [];
    function choiceEffectMatches(e, u) {
      const byUnit = e.units ? e.units.includes(u.id) : null;
      const f = e.filter;
      let byFilter = null;
      if (f) {
        byFilter = true;
        if (f.unitTypeAny && !u.models.some((m) => f.unitTypeAny.some((t) => new RegExp(`\\b${t}\\b`).test(m.unitType || '')))) byFilter = false;
        if (f.trait && !unitHasTrait(u, f.trait)) byFilter = false;
        if (f.role && u.role !== f.role) byFilter = false;
        if (f.roles && !f.roles.includes(u.role)) byFilter = false;
      }
      if (byUnit === null && byFilter === null) return true;
      if (e.anyOf) return !!(byUnit || byFilter);
      return byUnit !== false && byFilter !== false;
    }

    function modelMax(u, m) {
      // units built from a menu of models ("between 1 and 12 of the following") cap each type at the unit size
      let max = m.max ?? (u.size ? u.size.max : m.min);
      for (const e of activeEffects('maxModels')) if (effectMatches(e, u) && e.model === m.name) max += e.add;
      return max;
    }
    /** Battlefield roles a unit may fill: its own, plus any a Sequela allows. */
    function rolesFor(u) {
      const r = [u.role];
      for (const e of activeEffects('altRole')) if (effectMatches(e, u) && !r.includes(e.role)) r.push(e.role);
      // house-rule Rites of War: "this unit may be taken as Troops"
      for (const x of u.roleWhen || []) if (condOk(x.when) && !r.includes(x.role)) r.push(x.role);
      return r;
    }
    /** Traits a selection gains from Sequela upgrades or from filling an alternative role. */
    function grantedTraits(sel, slot) {
      const u = unit(sel.unitId);
      const out = [];
      for (const o of optionsOf(sel)) if (o.effect && o.effect.grantsTrait && sel.options[o.id]) out.push(o.effect.grantsTrait);
      if (slot && slot.role !== u.role) for (const e of activeEffects('altRole')) if (e.role === slot.role && e.grantsTrait && effectMatches(e, u)) out.push(e.grantsTrait);
      return out;
    }

    // ---------- arkana ----------
    function arkanaOf(sel) {
      const u = unit(sel.unitId);
      if (!u) return null;
      return u.fixedArkana || (u.cryptoArkana ? sel.arkana || null : null);
    }

    // ---------- choices ----------
    function resolveList(listId, sel) {
      let id = listId;
      if (listId === 'arkana-weapons' || listId === 'techno-arkana') {
        const ark = arkanaOf(sel);
        if (!ark) return [];
        id = listId + ':' + ark;
      }
      const list = listById(id);
      if (!list) return [];
      const items = list.items.slice();
      for (const e of activeEffects('listAdd')) if (e.list === id) items.push(...e.items);
      // under house rules, a changed price keeps the printed one (was) and an added item is marked
      const printed = list !== listsById.get(id) ? listsById.get(id) : null;
      return items.map((it) => {
        const p = printed && printed.items.find((x) => x.name === it.name);
        const was = p && (Number(p.points) || 0) !== (Number(it.points) || 0) ? { was: Number(p.points) || 0 } : {};
        return Object.assign({ name: it.name, points: Number(it.points) || 0, from: list.name }, was, it.house ? { house: true } : {});
      });
    }

    function choicesFor(opt, sel) {
      const out = [];
      const seen = new Set();
      // the printed option, when house rules changed this unit: a changed price keeps the printed one (was)
      const pu = houseOn ? printedUnit(sel.unitId) : null;
      const po = pu && pu !== unit(sel.unitId) ? (pu.options || []).find((x) => x.id === opt.id) : null;
      for (const c of opt.choices || []) {
        const pc = po && !c.list ? po.choices.find((x) => x.name === c.name) : null;
        const items = c.list ? resolveList(c.list, sel) : [Object.assign({ name: c.name, points: Number(c.points) || 0, pointsUnknown: !!c.pointsUnknown },
          c.perUnitModel ? { perUnitModel: Number(c.perUnitModel) } : {},
          pc && (Number(pc.points) || 0) !== (Number(c.points) || 0) ? { was: Number(pc.points) || 0 } : {})];
        for (const it of items) {
          if (seen.has(it.name)) continue;
          seen.add(it.name);
          out.push(it);
        }
      }
      return out;
    }

    // ---------- models ----------
    function swapTargets(u) {
      const s = new Set();
      for (const o of u.options || []) {
        if (o.kind === 'swapModel' && o.choices && o.choices[0]) s.add(o.choices[0].name);
      }
      return s;
    }

    /** Model types whose count the player sets directly. */
    function sizableModels(u) {
      const targets = swapTargets(u);
      return u.models.filter((m) => !targets.has(m.name) && !m.scaleWith && (m.max ?? (u.size && u.size.max) ?? m.min) > m.min);
    }

    function newSelection(unitId) {
      const u = unit(unitId);
      if (!u) throw new Error('Unknown unit ' + unitId);
      const counts = {};
      const targets = swapTargets(u);
      for (const m of u.models) counts[m.name] = targets.has(m.name) ? 0 : m.min;
      // a one-model unit that offers a choice of model (Caladius or Caladius Annihilator) starts with the first
      const first = u.models.find((m) => !targets.has(m.name));
      if (first && u.size && u.size.max === 1 && u.models.every((m) => !m.min)) counts[first.name] = 1;
      return { uid: uid('u'), unitId, counts, options: {}, arkana: u.cryptoArkana && !u.fixedArkana ? null : undefined, primeAdvantage: null };
    }

    /** Effective count of each model type after swaps. */
    function modelCounts(sel) {
      const u = unit(sel.unitId);
      const counts = {};
      const targets = swapTargets(u);
      for (const m of u.models) counts[m.name] = targets.has(m.name) ? 0 : (sel.counts[m.name] ?? m.min);
      // models that come in fixed numbers per another model (e.g. 2 Gretchin Gunners per Big Gun)
      for (const m of u.models) if (m.scaleWith) counts[m.name] = m.scaleWith.count * (counts[m.scaleWith.model] || 0);
      for (const o of u.options || []) {
        if (o.kind !== 'swapModel') continue;
        const n = Number(sel.options[o.id]) || 0;
        const target = o.choices[0].name;
        const src = o.model || u.models[0].name;
        counts[src] = (counts[src] || 0) - n;
        counts[target] = (counts[target] || 0) + n;
      }
      return counts;
    }

    function totalModels(sel) {
      return Object.values(modelCounts(sel)).reduce((a, b) => a + b, 0);
    }

    /** Number of models eligible for a perModel/swapModel option before other options consume them. */
    function eligible(opt, sel) {
      const u = unit(sel.unitId);
      if (opt.kind === 'swapModel') {
        const src = opt.model || u.models[0].name;
        return sel.counts[src] ?? 0;
      }
      // one model carrying several copies of a weapon (e.g. a Monolith's Gauss Flux Arcs)
      if (opt.perWeapon && opt.max && opt.max.fixed != null) return opt.max.fixed;
      if (opt.max && opt.max.perModelOf && opt.addsModels) return Infinity;
      if (opt.models) { const c = modelCounts(sel); return opt.models.reduce((a, n) => a + (c[n] || 0), 0); }
      if (!opt.model) return totalModels(sel);
      return modelCounts(sel)[opt.model] || 0;
    }

    function optionMax(opt, sel) {
      // a weapon group may let each model take more than one pick ("Options (choose 2)")
      let cap = eligible(opt, sel) * (opt.kind === 'perModel' && opt.perModelPicks ? opt.perModelPicks : 1);
      const m = opt.max;
      if (m && m.fixed != null) cap = Math.min(cap, m.fixed);
      if (m && m.per) cap = Math.min(cap, Math.floor(totalModels(sel) / m.per) * (m.count || 1));
      if (m && m.perModelOf) cap = Math.min(cap, (modelCounts(sel)[m.perModelOf] || 0) * (m.count || 1));
      if (opt.kind === 'swapModel') {
        // other swaps drawing from the same source reduce what's left
        const u = unit(sel.unitId);
        const src = opt.model || u.models[0].name;
        let used = 0;
        for (const o of u.options) {
          if (o !== opt && o.kind === 'swapModel' && (o.model || u.models[0].name) === src) used += Number(sel.options[o.id]) || 0;
        }
        cap = Math.min(cap, (sel.counts[src] ?? 0) - used);
      }
      return Math.max(0, cap);
    }

    function perModelUsed(val) {
      if (!val || typeof val !== 'object') return 0;
      return Object.values(val).reduce((a, b) => a + (Number(b) || 0), 0);
    }

    // ---------- points ----------
    function optionCost(opt, sel) {
      const val = sel.options[opt.id];
      if (val == null || val === false || val === '') return 0;
      const choices = choicesFor(opt, sel);
      // a choice may also cost so much per model in the unit (perUnitModel), tracking the unit's size
      const models = totalModels(sel);
      const price = (name) => { const c = choices.find((x) => x.name === name); return c ? c.points + (c.perUnitModel || 0) * models : 0; };
      switch (opt.kind) {
        case 'one': return price(val);
        case 'upgrade': return val ? (choices[0] ? price(choices[0].name) : 0) : 0;
        case 'any': return (Array.isArray(val) ? val : []).reduce((s, n) => s + price(n), 0);
        case 'perModel': return Object.entries(val).reduce((s, [n, c]) => s + price(n) * (Number(c) || 0), 0);
        case 'swapModel': return (Number(val) || 0) * (choices[0] ? choices[0].points : 0);
        default: return 0;
      }
    }

    function unitPoints(sel) {
      const u = unit(sel.unitId);
      if (!u) return 0;
      let pts = Number(u.basePoints) || 0;
      for (const m of u.models) {
        const n = sel.counts[m.name] ?? m.min;
        if (n > m.min) pts += (n - m.min) * (Number(m.costPerExtra) || 0);
      }
      for (const o of optionsOf(sel)) pts += optionCost(o, sel);
      for (const p of u.pointsWhen || []) if (condOk(p.when, sel)) pts += p.delta;
      return pts;
    }

    // ---------- wargear after options ----------
    /** Returns [{model, count, wargear:[names]}] — a readable per-model loadout summary. */
    function loadout(sel) {
      const u = unit(sel.unitId);
      const counts = modelCounts(sel);
      const out = [];
      for (const m of u.models) {
        const n = counts[m.name] || 0;
        if (n <= 0) continue;
        out.push({ model: m.name, count: n, base: m.wargear || [], changes: [] });
      }
      const byModel = (name) => out.find((r) => r.model === name) || out[0];
      for (const o of optionsOf(sel)) {
        const val = sel.options[o.id];
        if (val == null || val === false || val === '' || val === 0) continue;
        const row = o.models ? (out.find((r) => o.models.includes(r.model)) || byModel(o.model)) : byModel(o.model);
        if (!row) continue;
        const rep = o.replaces && o.replaces.length ? o.replaces.join(' & ') : null;
        // a unit-wide pick (no model named) goes to every model it concerns: those carrying what it replaces
        // (a Heavy Support Squad's heavy bolters), or every model for "every model / all may take" add-ons
        let rows = null;
        if (!o.model && !o.models && ['one', 'upgrade', 'any'].includes(o.kind)) {
          if (rep) rows = out.filter((r) => o.replaces.some((w) => r.base.includes(w)));
          else if (/^(every|all)\b|\b(every|all) models?\b|\b(entire|whole) unit\b/i.test(o.text) || choicesFor(o, sel).some((c) => c.perUnitModel)) rows = out;
          if (rows && !rows.length) rows = null;
        }
        const push = (name, n) => {
          if (rows) for (const r of rows) r.changes.push({ name, count: r.count, replaces: rep, kind: o.kind });
          else row.changes.push({ name, count: n, replaces: rep, kind: o.kind });
        };
        // per-model swaps with no model named fill the first row, then spill onto other rows still carrying
        // what they replace (a Troupe's Lead Player), so two swaps of the same weapon never overfill a row
        const spill = (name, n) => {
          if (!rep || o.model || o.models) return push(name, n);
          const swapped = (r) => r.changes.filter((c) => c.replaces && o.replaces.some((w) => c.replaces.split(' & ').includes(w))).reduce((t, c) => t + c.count, 0);
          for (const r of [row, ...out.filter((x) => x !== row && o.replaces.some((w) => x.base.includes(w)))]) {
            const k = Math.min(n, Math.max(0, r.count - swapped(r)));
            if (k > 0) { r.changes.push({ name, count: k, replaces: rep, kind: o.kind }); n -= k; }
          }
          if (n > 0) row.changes.push({ name, count: n, replaces: rep, kind: o.kind });
        };
        switch (o.kind) {
          case 'one': push(val, 1); break;
          case 'upgrade': push(choicesFor(o, sel)[0]?.name || o.text, 1); break;
          case 'any': for (const n of val) push(n, 1); break;
          case 'perModel': for (const [n, c] of Object.entries(val)) if (c > 0) spill(n, c); break;
          default: break;
        }
      }
      return out;
    }

    // ---------- Prime Advantages ----------
    /** Advantages this unit may take: the codex's own plus any granted by characters in the army. */
    function primeAdvantagesFor(sel, army, slot) {
      const u = unit(sel.unitId);
      const inPrimary = slot && army && dets(army).some((d) => d.kind === 'primary' && d.slots.includes(slot));
      const noCore = inPrimary && data.forceorg && data.forceorg.primary && data.forceorg.primary.onlyArmyAdvantages;
      const core = (noCore ? [] : (data.forceorg && data.forceorg.primeAdvantages) || [])
        .filter((a) => !a.roles || !slot || a.roles.includes(slot.role))
        .map((a) => ({ name: a.name, text: a.text, core: true }));
      const out = core.concat(((data.rules && data.rules.primeAdvantages) || []).map((a) => ({ name: a.name, text: a.text })));
      const present = new Set(allSelections(army).map((x) => x.sel.unitId));
      for (const g of data.grantedPrimeAdvantages || []) {
        if (g.grantedBy && !present.has(g.grantedBy)) continue;
        if ((g.ally || null) !== (u.ally || null)) continue;
        const e = g.eligible || {};
        if (e.choice && !e.choice.includes(arkanaOf(sel))) continue;
        if (e.units && !e.units.includes(u.id)) continue;
        if (e.roles && !e.roles.includes(u.role)) continue;
        if (e.trait && !unitHasTrait(u, e.trait)) continue;
        if (e.any && !((e.any.roles || []).includes(u.role) || (e.any.units || []).includes(u.id) || (e.any.categories || []).some((c) => (u.categories || []).includes(c)))) continue;
        if (e.excludeRoles && e.excludeRoles.includes(u.role)) continue;
        const side = army && army.config && (army.config.allegiance || [])[0];
        if (e.allegiance && side && e.allegiance !== side) continue;
        if (e.unitTypes && !u.models.some((m) => e.unitTypes.some((t) => (m.unitType || '').includes(t)))) continue;
        // "only for a unit with the Cybernetica trait": a category the unit has, or a trait/upgrade it took
        const took = (n) => (u.categories || []).includes(n) || (u.traits || []).includes(n) || Object.values(sel.options || {}).some((v) => v === n || (Array.isArray(v) && v.includes(n)));
        if (e.categories && !e.categories.every(took)) continue;
        if (e.items && !e.items.every(took)) continue;
        if (g.primaryOnly && slot && army && !dets(army).some((d) => d.kind === 'primary' && d.slots.includes(slot))) continue;
        out.push({ name: g.name, text: g.text, grantedBy: g.grantedBy ? unit(g.grantedBy).name : e.allegiance ? `${e.allegiance} only` : (e.choice || []).join('/') });
      }
      return out;
    }

    // ---------- battlefield modifiers ----------
    const printedModifiers = (data.modifiers && data.modifiers.modifiers) || [];
    const houseModifiers = house ? printedModifiers.map((m) => house.modifiers.replace[m.id] || m).concat(house.modifiers.add) : printedModifiers;
    const activeModifiers = () => (houseOn ? houseModifiers : printedModifiers);
    const saveNum = (v) => { const m = String(v ?? '').match(/(\d+)\+/); return m ? +m[1] : 99; };
    const ruleBase = (r) => norm(r);

    function applyStat(profile, key, op) {
      const cur = profile[key];
      const str = String(op);
      if (str.startsWith('best:')) {
        const v = str.slice(5);
        if (saveNum(v) < saveNum(cur)) { profile[key] = v; return true; }
        return false;
      }
      if (str.startsWith('=')) {
        const raw = str.slice(1);
        const v = /^-?\d+$/.test(raw) ? +raw : raw;
        if (cur === v) return false;
        if (/\+$/.test(raw) && cur != null && saveNum(raw) >= saveNum(cur) && /SAV|INV/.test(key)) return false;
        profile[key] = v;
        return true;
      }
      const n = Number(str);
      if (Number.isNaN(n) || cur == null) return false;
      const num = Number(cur);
      if (Number.isNaN(num)) return false;
      profile[key] = Math.max(0, num + n);
      return true;
    }

    function modMatches(m, u, model, traits) {
      const a = m.appliesTo || {};
      if (a.units && !a.units.includes(u.id)) return false;
      if (a.exceptUnits && a.exceptUnits.includes(u.id)) return false;
      if (a.models && !a.models.includes(model.name)) return false;
      if (a.trait && !traits.some((t) => norm(t).includes(norm(a.trait)))) return false;
      if (a.unitType && !String(model.unitType || '').toLowerCase().includes(a.unitType.toLowerCase())) return false;
      return true;
    }

    /**
     * The unit as it plays on the table: one entry per group of identical models, with
     * characteristics, rules and traits after wargear, arkana, Prime Advantage and Sequelae.
     * Conditional effects are returned as reminders rather than applied.
     */
    function effectiveModels(sel, slot) {
      const u = unit(sel.unitId);
      const ark = arkanaOf(sel);
      const baseTraits = [...(u.traits || []), ...(ark ? [ark] : []), ...grantedTraits(sel, slot)];
      // split each loadout row into groups of models that carry the same items
      const groups = [];
      for (const row of loadout(sel)) {
        const model = u.models.find((m) => m.name === row.model);
        const fullChanges = row.changes.filter((c) => c.count >= row.count);
        const partial = row.changes.filter((c) => c.count < row.count);
        // a replaced item matches its wargear exactly, or failing that by weapon name: "Plasma-Disintegrator Cannon"
        // swaps out "Hull (front) mounted Plasma-Disintegrator Cannon". A per-model swap on a single model ("any
        // Plasma-Disintegrator Cannon may be exchanged") takes out one weapon per swap, from a counted item like
        // "3 Hull (front) mounted Plasma-Disintegrator Cannons" or from separate ones, and the new item carries the count.
        let items = row.base.slice();
        const added = [];
        for (const c of fullChanges) {
          const counted = c.kind === 'perModel' && row.count === 1;
          for (const r of c.replaces ? c.replaces.split(' & ') : []) {
            const same = items.some((w) => w === r) ? (w) => w === r : (w) => wkey(w) === wkey(r);
            if (!counted) { items = items.filter((w) => !same(w)); continue; }
            // each swap takes out what the option names: one cannon, or both of "Two bolt pistols"
            let left = c.count * itemCount(r);
            for (let i = 0; i < items.length && left > 0;) {
              if (!same(items[i])) { i++; continue; }
              const n = itemCount(items[i]);
              if (n > left) { items[i] = withCount(items[i], n - left); left = 0; } else { items.splice(i, 1); left -= n; }
            }
          }
          // two of a combined item ("Synaptic Obliterator and 1 Co-Axial Exile Projector") read "2 x ...", not a plural
          added.push(!counted || c.count === 1 ? c.name : / and /.test(c.name) ? `${c.count} x ${c.name}` : withCount(c.name, c.count * itemCount(c.name)));
        }
        items.push(...added);
        let left = row.count;
        for (const p of partial) {
          const pr = p.replaces ? p.replaces.split(' & ') : [];
          const swapped = (w) => pr.includes(w) || pr.some((r) => wkey(r) === wkey(w));
          groups.push({ model, count: p.count, label: `${row.model} with ${p.name}`, items: items.filter((w) => !swapped(w)).concat(p.name) });
          left -= p.count;
        }
        if (left > 0 || !partial.length) groups.push({ model, count: Math.max(left, 0), label: row.model, items });
      }
      // "one model" bonuses (Master Sergeant, Paragon of Battle) split the first group
      const modifiers = activeModifiers();
      const oneMods = modifiers.filter((m) => m.oneModel && m.source && m.source.type === 'primeAdvantage' && sel.primeAdvantage === m.source.name);
      if (oneMods.length && groups.length) {
        const g = groups.find((x) => x.count > 0) || groups[0];
        if (g.count > 1) {
          groups.splice(groups.indexOf(g), 1, Object.assign({}, g, { count: 1, label: `${g.label} (${oneMods[0].source.name})`, one: true }), Object.assign({}, g, { count: g.count - 1 }));
        } else g.one = true;
      }
      const unitItems = new Set(groups.flatMap((g) => g.items));
      const has = (m, items) => {
        const src = m.source || {};
        switch (src.type) {
          case 'sequela': return activeSeq.has(src.name);
          case 'arkana': return ark === src.name;
          // character-granted advantages are labelled "Name (Character)" in the picker
          case 'primeAdvantage': return sel.primeAdvantage === src.name;
          case 'unitRule': return (u.unitRules || []).some((r) => norm(r.name) === norm(src.name)) || [...(u.specialRules || []), ...u.models.flatMap((m) => m.specialRules || [])].some((r) => norm(r) === norm(src.name));
          // a house-rule item bonus only counts while its rules are on
          case 'wargear': case 'upgrade': return items.has(src.name) && (!src.when || condOk(src.when, sel));
          case 'when': return condOk(src.when, sel);
          default: return false;
        }
      };
      const out = [];
      for (const g of groups.filter((x) => x.count > 0)) {
        const profile = Object.assign({}, g.model.profile);
        const changed = {};
        let rules = [...(u.specialRules || []), ...(g.model.specialRules || [])];
        const added = [], removed = [];
        // a trait one model type has (an Entourage's Mystic is a Psyker)
        const traits = baseTraits.concat((g.model.traits || []).filter((t) => !baseTraits.includes(t)));
        const addedTraits = [];
        let unitType = g.model.unitType || '';
        const reminders = [];
        const own = new Set(g.items);
        for (const m of modifiers) {
          if (m.oneModel && !g.one) continue;
          const present = m.scope === 'unit' ? has(m, unitItems) : has(m, own);
          if (!present || !modMatches(m, u, g.model, traits)) continue;
          if (m.condition) { reminders.push({ text: m.text, condition: m.condition, source: m.source }); continue; }
          for (const [k, op] of Object.entries(m.stats || {})) {
            if (!(k in profile) && !String(op).startsWith('best:') && !String(op).startsWith('=')) continue;
            if (applyStat(profile, k, op)) changed[k] = true;
          }
          for (const r of m.removeRules || []) {
            const before = rules.length;
            rules = rules.filter((x) => ruleBase(x) !== ruleBase(r));
            if (rules.length < before) removed.push(r);
          }
          for (const r of m.addRules || []) {
            // a new number replaces the old one (Ever-Living (2+)); a rule aimed at something else stacks
            // alongside it (Hatred (Traitors) doesn't erase Hatred (Command))
            const numbered = (x) => /\(\s*\d+\+?\s*"?\s*\)/.test(x) || !/\(/.test(x);
            const i = rules.findIndex((x) => ruleBase(x) === ruleBase(r) && (x === r || (numbered(x) && numbered(r))));
            if (m.ifMissing && i >= 0) continue;
            if (i >= 0 && rules[i] === r) continue;
            if (i >= 0) rules[i] = r; else rules.push(r);
            added.push(r);
          }
          for (const mr of m.modifyRules || []) {
            if (typeof mr.by !== 'number') { reminders.push({ text: m.text, condition: mr.note || 'see rule', source: m.source }); continue; }
            rules = rules.map((x) => {
              if (ruleBase(x) !== ruleBase(mr.rule)) return x;
              const nx = x.replace(/\((\d+)(\+?)\)/, (_, n, plus) => `(${plus ? Math.max(2, +n - mr.by) : +n + mr.by}${plus})`);
              if (nx !== x) added.push(nx);
              return nx;
            });
          }
          for (const t of m.addTraits || []) if (!traits.includes(t)) { traits.push(t); addedTraits.push(t); }
          if (m.setUnitType && !unitType.startsWith(m.setUnitType)) {
            unitType = unitType.replace(/^[A-Za-z]+/, m.setUnitType);
            changed.unitType = true;
          }
          for (const t of m.removeUnitTypes || []) {
            const m2 = unitType.match(/^([^(]+?)\s*\((.*)\)$/);
            if (!m2) continue;
            const subs = m2[2].split(',').map((x) => x.trim()).filter((x) => x && x !== t);
            const next = subs.length ? `${m2[1]} (${subs.join(', ')})` : m2[1];
            if (next !== unitType) { unitType = next; changed.unitType = true; }
          }
          for (const t of m.addUnitTypes || []) {
            if (unitType.includes(t)) continue;
            unitType = /\)$/.test(unitType) ? unitType.replace(/\)$/, `, ${t})`) : `${unitType} (${t})`;
            changed.unitType = true;
          }
        }
        // house rules: anything that differs from the printed model counts as changed, against the printed value
        const pu = houseOn ? printedUnit(u.id) : null;
        const pm = pu && pu !== u ? pu.models.find((x) => x.name === g.model.name) : null;
        if (pm) {
          for (const k of Object.keys(profile)) if (String(pm.profile[k]) !== String(g.model.profile[k])) changed[k] = true;
          const printedRules = [...(pu.specialRules || []), ...(pm.specialRules || [])];
          const ownRules = [...(u.specialRules || []), ...(g.model.specialRules || [])];
          for (const r of ownRules) if (!printedRules.includes(r) && rules.includes(r) && !added.includes(r)) added.push(r);
          for (const r of printedRules) if (!ownRules.includes(r) && !removed.includes(r)) removed.push(r);
          for (const t of u.traits || []) if (!(pu.traits || []).includes(t) && !addedTraits.includes(t)) addedTraits.push(t);
          if (pm.unitType !== g.model.unitType) changed.unitType = true;
        }
        out.push({ name: g.label, model: g.model.name, count: g.count, items: g.items, profile, baseProfile: pm ? pm.profile : g.model.profile, changed, rules, added, removed, traits, addedTraits, unitType, reminders });
      }
      return out;
    }

    // ---------- validation of a single unit ----------
    function unitIssues(sel) {
      const u = unit(sel.unitId);
      const issues = [];
      if (!u) return [{ level: 'error', msg: 'Unknown unit ' + sel.unitId }];
      if (u.cryptoArkana && !u.fixedArkana && !sel.arkana) issues.push({ level: 'error', msg: `${u.name}: choose a ${CHOICE.label}.` });
      for (const m of u.models) {
        const n = sel.counts[m.name];
        if (n == null) continue;
        if (n < m.min) issues.push({ level: 'error', msg: `${u.name}: at least ${m.min} ${m.name}.` });
        if (m.maxPer && m.maxPer.model && n > m.maxPer.count * (modelCounts(sel)[m.maxPer.model] || 0)) issues.push({ level: 'error', msg: `${u.name}: at most ${m.maxPer.count} ${m.name} per ${m.maxPer.model}.` });
        if (m.maxPer && m.maxPer.per && n > Math.floor(totalModels(sel) / m.maxPer.per) * m.maxPer.count) issues.push({ level: 'error', msg: `${u.name}: at most ${m.maxPer.count} ${m.name} for every ${m.maxPer.per} models.` });
        if (n > modelMax(u, m)) issues.push({ level: 'error', msg: `${u.name}: at most ${modelMax(u, m)} ${m.name}.` });
      }
      if (u.size) {
        const t = totalModels(sel);
        if (t < u.size.min || t > u.size.max) issues.push({ level: 'error', msg: `${u.name}: must have between ${u.size.min} and ${u.size.max} models (has ${t}).` });
      }
      const pools = {};
      for (const o of optionsOf(sel)) {
        const val = sel.options[o.id];
        if (o.effect && o.effect.requiresWargear && isTaken(val)) {
          const has = loadout(sel).some((r) => r.base.concat(r.changes.map((c) => c.name)).some((w) => o.effect.requiresWargear.includes(w)));
          if (!has) issues.push({ level: 'error', msg: `${u.name}: ${o.choices[0].name} needs a ${o.effect.requiresWargear.join(' or ')}.` });
        }
        if (o.required && !(o.required.or && isTaken(sel.options[o.required.or])) && !(o.requires && !requirementMet(o, sel))) {
          const counted = o.kind === 'perModel' || (o.kind === 'any' && o.required.count > 1);
          // a "choose 2" weapon group is two picks for every model (required.picks)
          const need = o.kind === 'perModel' ? (o.required.count === 'all' ? eligible(o, sel) * (o.required.picks || 1) : (o.required.count || 1)) : counted ? o.required.count : 1;
          const have = o.kind === 'perModel' ? perModelUsed(val) : o.kind === 'any' ? (Array.isArray(val) ? val.length : 0) : (isTaken(val) ? 1 : 0);
          if (have < need) issues.push({ level: 'error', msg: `${u.name}: must take ${counted ? need + ' from ' : ''}"${short(o.text)}".` });
        }
        if (o.excludes && isTaken(val) && o.excludes.some((id) => isTaken(sel.options[id]))) {
          issues.push({ level: 'error', msg: `${u.name}: "${short(o.text)}" can't be combined with another option already taken.` });
        }
        if (o.requires && isTaken(val) && !requirementMet(o, sel)) {
          issues.push({ level: 'error', msg: `${u.name}: "${short(o.text)}" needs another option first.` });
        }
        if (o.kind === 'perModel') {
          const used = perModelUsed(val);
          const max = optionMax(o, sel);
          if (used > max) issues.push({ level: 'error', msg: `${u.name}: too many models took "${short(o.text)}" (${used}/${max}).` });
          if (o.max && o.max.shared) {
            pools[o.max.shared] = pools[o.max.shared] || { used: 0, cap: eligible(o, sel) };
            pools[o.max.shared].used += used;
          }
        }
        if (o.kind === 'any' && o.max && o.max.fixed != null && Array.isArray(val) && val.length > o.max.fixed) {
          issues.push({ level: 'error', msg: `${u.name}: at most ${o.max.fixed} from "${short(o.text)}".` });
        }
        if (o.kind === 'swapModel') {
          const n = Number(val) || 0;
          if (n > optionMax(o, sel)) issues.push({ level: 'error', msg: `${u.name}: too many models swapped for ${o.choices[0].name}.` });
          // "all models may be upgraded": every model still of that type, or none
          const src = o.model || u.models[0].name;
          const left = modelCounts(sel)[src] || 0;
          if (o.allOrNone && n > 0 && left > 0) issues.push({ level: 'error', msg: `${u.name}: upgrade every ${src} to ${o.choices[0].name}, or none (${left} left).` });
        }
        if (o.kind === 'one' && val && !choicesFor(o, sel).some((c) => c.name === val)) {
          issues.push({ level: 'error', msg: `${u.name}: ${val} isn't available (check the ${CHOICE.label}).` });
        }
      }
      for (const [k, p] of Object.entries(pools)) {
        if (p.used > p.cap) issues.push({ level: 'error', msg: `${u.name}: more upgrades than models in "${k}" (${p.used}/${p.cap}).` });
      }
      return issues;
    }

    function requirementMet(o, sel) {
      const v = sel.options[o.requires];
      if (!o.requiresChoice) return isTaken(v);
      return Array.isArray(v) ? v.includes(o.requiresChoice) : v === o.requiresChoice || (v && typeof v === 'object' && v[o.requiresChoice] > 0);
    }

    function isTaken(v) {
      if (v == null || v === false || v === '' || v === 0) return false;
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === 'object') return perModelUsed(v) > 0;
      return true;
    }

    function short(t) { return t && t.length > 60 ? t.slice(0, 57) + '…' : t; }

    // ---------- army ----------
    /** The detachments that count: just the unrestricted list while "Ignore detachments" is on. */
    function dets(army) {
      const all = army.detachments || [];
      return army.free ? all.filter((d) => d.kind === 'free') : all;
    }
    function allSelections(army) {
      const out = [];
      for (const d of dets(army)) for (const s of d.slots) if (s.unit) out.push({ det: d, slot: s, sel: s.unit });
      return out;
    }

    function armyPoints(army) {
      setArmy(army);
      return allSelections(army).reduce((a, x) => a + unitPoints(x.sel), 0);
    }

    function hasTrait(sel, trait, slot) {
      const u = unit(sel.unitId);
      if (!u) return false;
      if (unitHasTrait(u, trait)) return true;
      const ch = arkanaOf(sel);
      if (ch && ch.toLowerCase() === trait.replace(/[[\]]/g, '').toLowerCase()) return true;
      return grantedTraits(sel, slot).some((t) => t.toLowerCase() === trait.toLowerCase());
    }

    function sequelaAllowance(army) {
      const sels = allSelections(army);
      if (!sels.length) return 1;
      const noble = sels.some((x) => hasTrait(x.sel, 'Nemesor', x.slot) || hasTrait(x.sel, 'Phaeron', x.slot));
      return noble ? 2 : 1;
    }

    function armyIssues(army) {
      setArmy(army);
      const issues = [];
      const sels = allSelections(army);
      const total = armyPoints(army);
      const limit = Number(army.pointsLimit) || 0;
      if (limit && total > limit) issues.push({ level: 'error', msg: `Army is ${total - limit} points over the ${limit} point limit.` });

      // 25% cap on Warlord + Lord of War
      if (limit) {
        // an army whose own Primary Detachment is Lords of War (Questoris Knight Households) doesn't cap those
        const lowPrimary = ((data.forceorg && data.forceorg.primary && data.forceorg.primary.slots) || []).some((s) => s.role === 'Lord of War');
        const capped = sels.filter((x) => ['Warlord', 'Lord of War'].includes(unit(x.sel.unitId)?.role) && !(lowPrimary && x.det.kind === 'primary')).reduce((a, x) => a + unitPoints(x.sel), 0);
        if (capped > limit * 0.25) issues.push({ level: 'error', msg: `Warlord and Lord of War units cost ${capped} points; the cap is 25% (${Math.floor(limit * 0.25)}).` });
      }

      // unique & 0-1
      const counts = {};
      for (const x of sels) counts[x.sel.unitId] = (counts[x.sel.unitId] || 0) + 1;
      for (const [id, n] of Object.entries(counts)) {
        const u = unit(id);
        if (!u) continue;
        if (u.unique && n > 1) issues.push({ level: 'error', msg: `${u.name} is a named character and can only be taken once.` });
        if (u.limit === '0-1' && n > 1) issues.push({ level: 'error', msg: `${u.name} is 0-1 per army.` });
      }

      // sequelae
      const allow = sequelaAllowance(army);
      const nSeq = (army.sequelae || []).length;
      if (nSeq > allow) {
        issues.push({ level: 'error', msg: `${nSeq} Aeonic Sequelae chosen; this army may take ${allow}${allow === 1 ? ' (a Nemesor or Phaeron unlocks a second)' : ''}.` });
      }

      // detachments
      if (army.free) issues.push({ level: 'warn', msg: 'Ignoring detachments: force organisation, slots and unlocks aren\'t checked.' });
      for (const d of dets(army).filter((x) => x.kind === 'free' && !army.free && x.slots.some((s) => s.unit))) {
        issues.push({ level: 'warn', msg: `${d.name} ignores detachments, so the builder can't check it's legal.` });
      }
      const primary = dets(army).find((d) => d.kind === 'primary');
      if (!primary && !army.free) issues.push({ level: 'error', msg: 'The army needs a Primary Detachment.' });
      const ul = army.free ? { aux: 0, auxAllowed: 0, apex: 0, apexAllowed: 0 } : unlocks(army);
      if (ul.aux > ul.auxAllowed) {
        issues.push({ level: 'error', msg: `${ul.aux} Auxiliary Detachment${ul.aux === 1 ? '' : 's'}, but only ${ul.auxAllowed} unlocked (one per filled Command slot in the Crusade Primary Detachment${ul.scionApex ? ', less one used by Dynastic Scion for an Apex' : ''}).` });
      }
      if (ul.apex > ul.apexAllowed) {
        issues.push({ level: 'error', msg: ul.apexAllowed ? `${ul.apex} Apex Detachments, but only ${ul.apexAllowed} allowed.` : 'An Apex Detachment needs the Crusade Primary Detachment\'s High Command slot filled (or a Dynastic Scion in a Command slot).' });
      }
      for (const d of dets(army).filter((x) => x.kind === 'custom' && x.slots.some((s) => s.unit))) {
        issues.push({ level: 'warn', msg: `${d.name} is a custom detachment, so the builder can't check that it's unlocked or legal.` });
      }
      if (CHOICE.sameInDetachment) {
        const exempt = CHOICE.sameInDetachment.exempt;
        for (const d of dets(army).filter((x) => x.kind === 'auxiliary' || x.kind === 'apex')) {
          const picks = d.slots.filter((s) => s.unit && !(s.unit.primeAdvantage === 'Logistical Benefit')).map((s) => arkanaOf(s.unit)).filter(Boolean);
          const kinds = new Set(picks.filter((c) => c !== exempt));
          if (kinds.size > 1) issues.push({ level: 'error', msg: `${d.name}: every unit must share one ${CHOICE.label} (found ${[...kinds].join(', ')}).` });
          const nEx = picks.filter((c) => c === exempt).length;
          if (exempt && nEx && kinds.size && nEx >= picks.length - nEx) {
            issues.push({ level: 'warn', msg: `${d.name}: ${exempt} units must be fewer than the others unless the Primary Detachment has a ${exempt} High Command or Command unit.` });
          }
        }
      }
      const warlordDets = dets(army).filter((d) => d.kind === 'warlord');
      if (warlordDets.length > 1) issues.push({ level: 'error', msg: 'Only one Warlord Detachment may be taken.' });
      if (warlordDets.length && (Number(army.pointsLimit) || 0) < 3000) issues.push({ level: 'error', msg: 'The Warlord Detachment needs an army of 3,000 points or more.' });
      if (dets(army).filter((d) => d.kind === 'lord of war').length > 1) issues.push({ level: 'error', msg: 'Only one Lord of War Detachment may be taken.' });

      for (const d of dets(army)) {
        const def = d.defId ? detById.get(d.defId) : null;
        if (def && def.unlockedBy) {
          const ub = def.unlockedBy;
          if (ub.sequela && !(army.sequelae || []).includes(ub.sequela)) {
            issues.push({ level: 'error', msg: `${def.name} needs the ${ub.sequela} Aeonic Sequela.` });
          }
          if (ub.commandUnit) {
            const role = ub.slotRole || 'Command';
            const ok = dets(army).some((od) => od !== d && od.slots.some((s) => s.unit && s.role === role && ub.commandUnit.includes(s.unit.unitId)));
            if (!ok) issues.push({ level: 'error', msg: `${def.name} needs a ${ub.commandUnit.map((id) => unit(id)?.name || id).join(' or ')} in a ${role} slot.` });
          }
          if (ub.commandTrait) {
            const ok = dets(army).some((od) => od !== d && od.slots.some((s) => s.unit && ['Command', 'High Command'].includes(s.role) && hasTrait(s.unit, ub.commandTrait)));
            if (!ok) issues.push({ level: 'warn', msg: `${def.name} is unlocked by a ${ub.commandTrait} model filling a Command slot; none found.` });
          }
        }
        // slot role checks
        for (const s of d.slots) {
          if (!s.unit) continue;
          const u = unit(s.unit.unitId);
          if (!u) continue;
          const specialAssignment = s.role === 'Command' && s.prime && u.role === 'High Command';
          if (specialAssignment && s.unit.primeAdvantage !== 'Special Assignment') {
            issues.push({ level: 'error', msg: `${u.name} can only fill a Command slot with the Special Assignment Prime Advantage.` });
          } else if (!specialAssignment && !s.flexible && !rolesFor(u).includes(s.role)) {
            issues.push({ level: 'error', msg: `${u.name} (${u.role}) is in a ${s.role} slot.` });
          }
          if (s.unit.primeAdvantage === 'Special Assignment' && !(s.role === 'Command' && s.prime)) {
            issues.push({ level: 'error', msg: 'Special Assignment can only be chosen for a Prime Command slot.' });
          }
          if (s.logisticOf && !d.slots.some((o) => o.unit && o.unit.uid === s.logisticOf && o.unit.primeAdvantage === 'Logistical Benefit' && o.unit.logisticalRole === s.role)) {
            issues.push({ level: 'error', msg: `${u.name} is in an extra ${s.role} slot whose Logistical Benefit is gone.` });
          }
          if ((s.unit.primeAdvantage === 'Logistical Benefit' || (slotAdder(s.unit.primeAdvantage) || {}).chooseRole) && !s.unit.logisticalRole) {
            issues.push({ level: 'error', msg: `${u.name}: choose the Battlefield Role for Logistical Benefit.` });
          }
          if (!slotAllows(d, s, u, s.unit)) {
            issues.push({ level: 'error', msg: `${u.name} doesn't meet ${d.name}'s restrictions for its ${s.flexible ? 'flexible' : s.role} slot.` });
          }
          const forced = forcedPrime(d, s);
          if (forced && s.unit.primeAdvantage !== forced.advantage) {
            issues.push({ level: 'error', msg: `${u.name} must take the ${forced.advantage} Prime Advantage (${forced.by}).` });
          }
          if (s.flexible && s.exclude && s.exclude.includes(u.role)) {
            issues.push({ level: 'error', msg: `${u.name} can't fill the flexible slot in ${d.name}.` });
          }
          if (s.advisor && !(u.cryptoArkana || u.fixedArkana)) {
            issues.push({ level: 'error', msg: `Dynastic Advisors slots take only [Crypto-Arkana] units; ${u.name} isn't one.` });
          }
          if (s.unit.primeAdvantage && !primeSlot(d, s)) {
            issues.push({ level: 'warn', msg: `${u.name} has a Prime Advantage but isn't in a Prime slot.` });
          }
          if (s.unit.primeAdvantage === 'Engrammatic Soldiers') {
            const bad = u.models.some((m) => !/^(Infantry|Cavalry)/i.test(m.unitType || ''));
            if (bad) issues.push({ level: 'error', msg: `Engrammatic Soldiers needs a unit of only Infantry/Cavalry; ${u.name} doesn't qualify.` });
          }
          if (s.unit.primeAdvantage === 'Dynastic Advisors' && !['Command', 'High Command'].includes(s.role)) {
            issues.push({ level: 'error', msg: 'Dynastic Advisors can only be chosen for a Command or High Command Prime slot.' });
          }
          const granted = (data.grantedPrimeAdvantages || []).find((g) => g.name === s.unit.primeAdvantage);
          if (granted && granted.oncePerArmy && sels.filter((x) => x.sel.primeAdvantage === granted.name).length > 1 && sels.find((x) => x.sel.primeAdvantage === granted.name).sel === s.unit) {
            issues.push({ level: 'error', msg: `${granted.name} can only be selected once per army.` });
          }
          if (s.extraOf && !d.slots.some((o) => o.unit && o.unit.uid === s.extraOf && slotAdder(o.unit.primeAdvantage))) {
            issues.push({ level: 'error', msg: `${u.name} is in a slot added by a Prime Advantage that's gone.` });
          }
          if (granted && granted.grantedBy && !sels.some((x) => x.sel.unitId === granted.grantedBy)) {
            issues.push({ level: 'error', msg: `${u.name}: ${granted.name} needs ${unit(granted.grantedBy).name} in the army.` });
          }
          // the codex's own Prime Advantages need its faction trait ("If a unit with the Necron Trait…")
          const factionTrait = data.meta && data.meta.id === 'necrons' ? 'Necron' : null;
          const codexAdv = ((data.rules && data.rules.primeAdvantages) || []).some((a) => a.name === s.unit.primeAdvantage);
          if (factionTrait && codexAdv && !hasTrait(s.unit, factionTrait)) {
            issues.push({ level: 'error', msg: `${u.name} lacks the Necron trait, so it can't take a Necron Prime Advantage.` });
          }
        }
        const advisors = d.slots.filter((s) => s.advisor && s.unit).map((s) => s.unit.unitId);
        const other = d.slots.filter((s) => !s.advisor && s.unit).map((s) => s.unit.unitId);
        if (advisors.some((id, i) => advisors.indexOf(id) !== i || other.includes(id))) {
          issues.push({ level: 'error', msg: `Dynastic Advisors in ${d.name} must each be a different unit entry from every other model in the Detachment.` });
        }
        if (d.slots.filter((s) => s.unit && s.unit.primeAdvantage === 'Dynastic Advisors').length > 1) {
          issues.push({ level: 'error', msg: `Dynastic Advisors can only be chosen once per Detachment (${d.name}).` });
        }
      }

      // house-rule Rites of War: units the army must include, or may only take so many of
      for (const q of data.requirements || []) {
        if (!condOk(q.when)) continue;
        const n = sels.filter((x) => q.units.includes(x.sel.unitId)).length;
        const names = () => [...new Set(q.units.map((id) => unit(id)?.name).filter(Boolean))].slice(0, 4).join(', ') + (q.units.length > 4 ? '…' : '');
        if (q.min != null && n < q.min) issues.push({ level: 'error', msg: `${q.source}: needs at least ${q.min} of ${names()} (${n}).${q.note && q.note !== q.source ? ' ' + q.note : ''}` });
        if (q.max != null && n > q.max) issues.push({ level: 'error', msg: `${q.source}: at most ${q.max} of ${names()} (${n}).${q.note && q.note !== q.source ? ' ' + q.note : ''}` });
      }

      // Sequela limits: alternative roles, single-use upgrades, restricted unit lists
      for (const e of activeEffects('altRole')) {
        const n = sels.filter((x) => x.slot.role === e.role && unit(x.sel.unitId)?.role !== e.role && effectMatches(e, unit(x.sel.unitId))).length;
        if (e.armyMax != null && n > e.armyMax) issues.push({ level: 'error', msg: `${e.sequela}: only ${e.armyMax} unit may be taken as ${e.role} this way (${n}).` });
      }
      for (const e of activeEffects('option')) {
        if (e.armyMax == null) continue;
        const n = sels.filter((x) => isTaken(x.sel.options[e.option.id]) && optionsOf(x.sel).some((o) => o.id === e.option.id)).length;
        if (n > e.armyMax) issues.push({ level: 'error', msg: `${e.sequela}: only ${e.armyMax} unit may take ${e.option.choices[0].name} (${n}).` });
      }
      for (const e of activeEffects('allowedUnits')) {
        for (const x of sels) {
          const u = unit(x.sel.unitId);
          if (u && !e.units.includes(u.id)) issues.push({ level: 'error', msg: `${u.name} can't be taken with ${e.sequela}.` });
        }
      }
      const side = army.config && (army.config.allegiance || [])[0];
      if (side) for (const x of sels) {
        const u = unit(x.sel.unitId);
        if (u && u.allegiance && u.allegiance !== side) issues.push({ level: 'error', msg: `${u.name} is only available to ${u.allegiance} armies.` });
      }
      // detachments unlocked by an officer's special rule (Tip of the Spear → Planetfall Speartip)
      const unitHasRule = (u, r) => [...(u.specialRules || []), ...u.models.flatMap((m) => m.specialRules || [])].some((x) => norm(x) === norm(r));
      const seenOnce = {};
      for (const d of dets(army)) {
        const def = d.defId ? detById.get(d.defId) : null;
        const ul = def && def.unlockRule;
        if (!ul) continue;
        const where = ul.primary ? dets(army).filter((x) => x.kind === 'primary') : dets(army);
        // the rule can come from the unit, a trait, or an upgrade it took (Archimandrite)
        const selHas = (sel) => { const u = unit(sel.unitId); if (!u) return false; if (unitHasRule(u, ul.rule) || (u.traits || []).some((t) => norm(t) === norm(ul.rule))) return true;
          return Object.values(sel.options || {}).some((v) => JSON.stringify(v).toLowerCase().includes(`"${ul.rule.toLowerCase()}"`)); };
        const ok = where.some((x) => x.slots.some((s) => s.unit && (!ul.role || s.role === ul.role) && selHas(s.unit)));
        if (!ok) issues.push({ level: 'error', msg: `${d.name} needs ${ul.role ? `a ${ul.role} model` : 'a model'} with ${ul.rule} in the ${ul.primary ? 'Primary Detachment' : 'army'}.` });
        seenOnce[def.id] = (seenOnce[def.id] || 0) + 1;
        if (ul.once && seenOnce[def.id] === 2) issues.push({ level: 'error', msg: `${d.name} can only be taken once per army.` });
      }
      // Legion detachments that need a particular officer ("Requires a Master of Descent")
      for (const d of dets(army)) {
        const def = d.defId ? detById.get(d.defId) : null;
        for (const need of (def && def.requires) || []) {
          const key = need.toLowerCase();
          // "Iron Pattern Cohort Doctrine" is met by "Cohort Doctrine: Iron Pattern Cohort"
          const words = key.split(/[^a-z0-9]+/).filter((w) => w.length > 2);
          const picked = Object.values(army.config || {}).flat().some((n) => { const t = String(n).toLowerCase(); return words.every((w) => t.includes(w)); });
          const has = picked || sels.some((x) => {
            const u = unit(x.sel.unitId);
            if (!u) return false;
            if (u.name.toLowerCase().includes(key)) return true;
            if (Object.values(x.sel.options || {}).some((v) => JSON.stringify(v).toLowerCase().includes(key))) return true;
            return loadout(x.sel).some((r) => r.base.concat(r.changes.map((c) => c.name)).some((w) => w.toLowerCase().includes(key)));
          });
          if (!has) issues.push({ level: 'warn', msg: `${d.name} requires ${/^[aeiou]/i.test(need) ? 'an' : 'a'} ${need} in the army; none found.` });
        }
      }
      // units and detachments that depend on something else in the army
      for (const x of sels) {
        const u = unit(x.sel.unitId);
        if (!u || !(u.when || u.unless) || available(u, x.sel)) continue;
        const bad = (u.unless || []).find((c) => condOk(c, x.sel));
        issues.push({ level: 'error', msg: bad ? `${u.name} can't be taken with ${condText(bad)}.` : `${u.name} needs ${u.when.map(condText).join(' or ')}.` });
      }
      for (const d of dets(army)) {
        const def = d.defId ? detById.get(d.defId) : null;
        if (def && def.when && !def.when.some((c) => condOk(c))) issues.push({ level: 'error', msg: `${d.name} needs ${def.when.map(condText).join(' or ')} in the army.` });
      }
      // "Additional" detachments (Questoris Familia): one per Household Rank advantage or paradigm that allows it
      const addCount = {};
      for (const d of dets(army)) if (d.defId && detById.get(d.defId) && detById.get(d.defId).allowedBy) addCount[d.defId] = (addCount[d.defId] || 0) + 1;
      for (const [id, n] of Object.entries(addCount)) {
        const def = detById.get(id);
        let allowed = 0;
        for (const a of def.allowedBy) {
          if (a.config) allowed += ctx.config.has(a.config) ? 1 : 0;
          if (a.each) allowed += sels.filter((x) => x.sel.primeAdvantage === a.each || unit(x.sel.unitId)?.name === a.each || Object.values(x.sel.options || {}).some((v) => v === a.each || (Array.isArray(v) && v.includes(a.each)))).length;
        }
        if (n > allowed) issues.push({ level: 'error', msg: `${def.name}: ${n} taken, ${allowed} allowed (one per ${def.allowedBy.map((a) => a.config || a.each).join(' / ')}).` });
      }
      // allies: an Allied Detachment per allied army; its Auxiliary Detachments come from its own Command slots
      const allyIds = [...new Set(dets(army).filter((d) => d.ally).map((d) => d.ally))];
      const hasRT = dets(army).some(isRogueTraderDet);
      for (const id of allyIds) {
        const mine = dets(army).filter((d) => d.ally === id);
        const name = ((data.allies || []).find((a) => a.id === id) || {}).name || id;
        if (!(data.allies || []).some((a) => a.id === id)) { issues.push({ level: 'warn', msg: `The ${name} allies haven't loaded; reload the page.` }); continue; }
        // a Rogue Trader Detachment's own detachments, and those of the army lists its Warrants name
        const viaRT = hasRT && (id === RT_ARMY || ctx.warrants.has(id));
        if (id === RT_ARMY && hasRT) continue;
        const allied = mine.filter((d) => d.kind === 'allied');
        const lordOfWar = mine.filter((d) => d.kind === 'lord of war');
        if (!allied.length && !lordOfWar.length && !viaRT) issues.push({ level: 'error', msg: `${name} detachments need an Allied Detachment.` });
        if (allied.length > 1) issues.push({ level: 'error', msg: `Only one Allied Detachment from ${name}.` });
        if (viaRT) continue;
        const cmd = allied.reduce((n, d) => n + d.slots.filter((s) => s.role === 'Command' && s.unit).length, 0);
        const aux = mine.filter((d) => d.kind === 'auxiliary').length;
        if (aux > cmd) issues.push({ level: 'error', msg: `${aux} allied ${name} Auxiliary Detachment${aux === 1 ? '' : 's'}, but only ${cmd} unlocked (one per filled Command slot in its Allied Detachment).` });
        if (mine.some((d) => d.kind === 'apex')) issues.push({ level: 'error', msg: `Allies can't take Apex Detachments (${name}).` });
      }
      rogueTraderIssues(army, issues);
      // army configuration: Rites of War, Cohort Doctrines, Provenances of War…
      for (const g of (data.armyConfig && data.armyConfig.groups) || []) {
        if (g.when && !available(g)) continue;
        const picked = (army.config || {})[g.id] || [];
        for (const c of g.choices) {
          if (!picked.includes(c.name) || !c.unless) continue;
          const bad = c.unless.find((k) => condOk(k));
          if (bad) issues.push({ level: 'error', msg: `Army configuration: ${c.name} can't be combined with ${condText(bad)}.` });
        }
        const n = picked.length;
        // a limit raised by something in the army (a Force Commander allows a second Provenance)
        const max = configMax(g);
        if (max === 0 && n === 0) continue;
        if (n < g.min) issues.push({ level: 'error', msg: `Army configuration: choose ${g.min === g.max ? g.min : 'at least ' + g.min} from ${g.name}${n ? ` (${n} chosen)` : ''}.` });
        if (n > max) issues.push({ level: 'error', msg: `Army configuration: at most ${max} from ${g.name} (${n} chosen)${(g.maxWhen || []).length && max === g.max ? `; ${g.maxWhen.map((x) => `${x.max} with ${condText(x.when)}`).join(', ')}` : ''}.` });
      }
      // upgrades limited to one per army ("Master of Descent", relic weapons)
      const onceTaken = {};
      for (const x of sels) for (const o of optionsOf(x.sel)) {
        const v = x.sel.options[o.id];
        if (!isTaken(v)) continue;
        const names = o.kind === 'upgrade' ? [o.choices[0].name] : Array.isArray(v) ? v : typeof v === 'object' ? Object.keys(v).filter((k) => v[k] > 0) : [v];
        for (const n of names) {
          const c = o.choices.find((ch) => ch.name === n);
          if (c && c.oncePerArmy) onceTaken[n] = (onceTaken[n] || 0) + (typeof v === 'object' && !Array.isArray(v) ? v[n] : 1);
        }
      }
      for (const [n, c] of Object.entries(onceTaken)) if (c > 1) issues.push({ level: 'error', msg: `${n} may only be taken once per army (${c} taken).` });
      // wargear list items limited to one per army (e.g. Haemonculus Arcana)
      const once = new Set((data.lists || []).map((l) => listById(l.id)).flatMap((l) => l.items.filter((it) => it.oncePerArmy).map((it) => it.name)));
      if (once.size) {
        const taken = {};
        for (const x of sels) for (const r of loadout(x.sel)) for (const c of r.changes) if (once.has(c.name)) taken[c.name] = (taken[c.name] || 0) + c.count;
        for (const [n, c] of Object.entries(taken)) if (c > 1) issues.push({ level: 'error', msg: `${n} may only be taken once per army (${c} taken).` });
      }

      for (const x of sels) for (const i of unitIssues(x.sel)) issues.push(i);
      return issues;
    }

    /**
     * Slots a unit in the detachment makes Prime, with the advantage they must take: Illuminor Szeras's
     * Mechanical Augmentation turns every Troops slot in his detachment into a Prime slot.
     */
    function forcedPrime(d, s) {
      if (s.role !== 'Troops') return null;
      const by = d.slots.find((x) => x.unit && ((unit(x.unit.unitId) || {}).unitRules || []).some((r) => r.name === 'Mechanical Augmentation'));
      return by ? { advantage: 'Mechanical Augmentation', by: unit(by.unit.unitId).name } : null;
    }
    function primeSlot(d, s) { return !!(s.prime || forcedPrime(d, s)); }

    /** How many Auxiliary/Apex Detachments the Crusade Primary Detachment unlocks. */
    function unlocks(army) {
      const primary = dets(army).find((d) => d.kind === 'primary');
      if (primary && isRogueTraderDet(primary)) {
        const n = (k) => dets(army).filter((d) => d.kind === k && !d.ally).length;
        return { aux: n('auxiliary'), apex: n('apex'), command: 0, hc: 0, auxAllowed: Infinity, apexAllowed: Infinity, scionApex: 0, rogueTrader: true };
      }
      const filled = (role) => (primary ? primary.slots.filter((s) => s.role === role && s.unit && !s.logisticOf).length : 0);
      const command = filled('Command');
      const hc = filled('High Command');
      const scions = primary ? primary.slots.filter((s) => s.role === 'Command' && s.unit && scionTaken(s.unit)).length : 0;
      const aux = dets(army).filter((d) => d.kind === 'auxiliary' && !d.ally).length;
      const apex = dets(army).filter((d) => d.kind === 'apex' && !d.ally).length;
      const hcApex = hc > 0 ? 1 : 0;
      // Dynastic Scion: one Apex may be taken instead of the Auxiliary a Command slot grants
      const scionApex = Math.min(scions > 0 ? 1 : 0, Math.max(0, apex - hcApex));
      return { aux, apex, command, hc, auxAllowed: command - scionApex, apexAllowed: hcApex + (scions > 0 ? 1 : 0), scionApex };
    }

    function scionTaken(sel) {
      const u = unit(sel.unitId);
      return optionsOf(sel).some((o) => o.kind === 'upgrade' && /Dynastic Scion/i.test(o.text) && sel.options[o.id]);
    }

    // ---------- Rogue Traders: Imperial Warrants ----------
    // A Rogue Trader Detachment is the Rogue Traders army's Primary Detachment, or joins another army as an allied
    // detachment (ally "rogue-traders"). Its Rogue Traders' Warrants open its Command slots to other army lists,
    // loaded as allies, and decide which Auxiliary and Apex Detachments the Rogue Traders unlock.
    function factionOf() { return (data.meta && (data.meta.faction || data.meta.name)) || null; }
    function allyFaction(id) { const a = (data.allies || []).find((x) => x.id === id); return a ? a.faction || a.name : null; }
    function isRogueTraderDet(d) {
      if (!d) return false;
      if (d.kind === 'primary') return !!(data.forceorg && data.forceorg.primary && data.forceorg.primary.rogueTrader);
      const def = d.defId && detById.get(d.defId);
      return !!(def && def.rogueTrader);
    }
    /** The Warrants one Rogue Trader brings: [{ name, armies }]. */
    function warrantsOf(sel) {
      const out = [];
      if (!unit(sel.unitId)) return out;
      for (const o of optionsOf(sel)) {
        if (!o.warrant) continue;
        const v = sel.options[o.id];
        for (const n of Array.isArray(v) ? v : v ? [v] : []) {
          const c = o.choices.find((x) => x.name === n);
          if (c) out.push({ name: c.name, armies: c.warrant || [] });
        }
      }
      return out;
    }
    /** Every army list the army's Warrants name (their units load as allies). */
    function warrantArmies(army) {
      const s = new Set();
      for (const x of allSelections(army)) for (const w of warrantsOf(x.sel)) for (const a of w.armies) s.add(a);
      return [...s];
    }
    /**
     * Checks for a Rogue Trader Detachment, and which Auxiliary and Apex Detachments its units unlock. Each filled
     * Command slot unlocks an Auxiliary Detachment: a warrant unit's holds units of its own army list, a Scion's holds
     * Rogue Trader units or units from the lists its Warrant names. The Primus (High Command) unlocks one Auxiliary or
     * Apex Detachment the same way. Allied Detachments of a warrant army still unlock their own Auxiliary Detachments.
     */
    function rogueTraderIssues(army, issues) {
      const rt = dets(army).filter(isRogueTraderDet);
      if (!rt.length) return;
      const home = data.meta && data.meta.id === RT_ARMY ? null : RT_ARMY;
      const asPrimary = rt.some((d) => d.kind === 'primary');
      if (rt.length > 1) issues.push({ level: 'error', msg: 'Only one Rogue Trader Detachment may be taken.' });
      if (!asPrimary) {
        const def = detById.get(rt[0].defId) || {};
        if ((def.notWith || []).includes(data.meta && data.meta.id)) issues.push({ level: 'error', msg: `A Rogue Trader Detachment can't join a ${data.meta.name} army.` });
      }
      const listName = (id) => ((data.allies || []).find((a) => a.id === id) || {}).name || id;
      const pools = [];
      for (const d of rt) for (const s of d.slots) {
        if (!s.unit) continue;
        const u = unit(s.unit.unitId);
        if (!u) continue;
        if (u.ally && u.ally !== RT_ARMY) {
          if (!ctx.warrants.has(u.ally)) issues.push({ level: 'error', msg: `${u.name} needs a Rogue Trader with an Imperial Warrant for the ${listName(u.ally)} army list.` });
          else if (!asPrimary && allyFaction(u.ally) === factionOf()) issues.push({ level: 'error', msg: `${u.name}: a Rogue Trader Detachment joining this army can't hold units of the Primary Detachment's Faction (${factionOf()}).` });
          if (s.role === 'Command') pools.push({ by: u.name, ok: (x) => x.kind === 'auxiliary' && x.ally === u.ally });
          continue;
        }
        const own = new Set(warrantsOf(s.unit).flatMap((w) => w.armies));
        const fits = (x) => (x.ally || null) === home || own.has(x.ally);
        if (s.role === 'High Command') pools.push({ by: u.name, ok: (x) => (x.kind === 'auxiliary' || x.kind === 'apex') && fits(x) });
        else if (s.role === 'Command') pools.push({ by: u.name, ok: (x) => x.kind === 'auxiliary' && fits(x) });
      }
      // a warrant army that is also a true ally: its Allied Detachment's Command slots unlock for it too
      for (const d of dets(army).filter((x) => x.kind === 'allied' && x.ally && ctx.warrants.has(x.ally))) {
        for (const s of d.slots) if (s.role === 'Command' && s.unit) pools.push({ by: unit(s.unit.unitId)?.name, ok: (x) => x.kind === 'auxiliary' && x.ally === d.ally });
      }
      const rtLists = new Set([...ctx.warrants, ...(home ? [home] : [])]);
      const claim = dets(army).filter((x) => (x.kind === 'auxiliary' || x.kind === 'apex') && (x.ally ? rtLists.has(x.ally) : asPrimary));
      // match each detachment to a unit that unlocks it (augmenting paths; the lists are short)
      const owner = pools.map(() => -1);
      const place = (i, seen) => {
        for (let p = 0; p < pools.length; p++) {
          if (seen.has(p) || !pools[p].ok(claim[i])) continue;
          seen.add(p);
          if (owner[p] < 0 || place(owner[p], seen)) { owner[p] = i; return true; }
        }
        return false;
      };
      for (let i = 0; i < claim.length; i++) {
        if (place(i, new Set())) continue;
        const d = claim[i];
        const list = d.ally && d.ally !== home ? listName(d.ally) : null;
        const msg = d.kind === 'apex'
          ? `Only the Rogue Trader Primus unlocks an Apex Detachment, one at most${list ? `, and for ${list} units it needs a Warrant for that list` : ''}.`
          : list
            ? `Each Auxiliary Detachment of ${list} units needs one of its own: a ${list} Command unit in the Rogue Trader Detachment, or a Rogue Trader there with a Warrant for ${list}.`
            : 'Each Auxiliary Detachment of Rogue Trader units needs its own Rogue Trader in the Rogue Trader Detachment\'s Command or High Command slots.';
        issues.push({ level: 'error', msg: `${d.name} isn't unlocked. ${msg}` });
      }
    }

    // ---------- detachments ----------
    function makeDetachment(kind, name, slotDefs, extra) {
      return Object.assign({
        uid: uid('d'), kind, name,
        slots: slotDefs.map((s) => Object.assign({ uid: uid('s'), role: s.role, prime: !!s.prime, flexible: !!s.flexible, exclude: s.exclude || null, advisor: !!s.advisor, unit: null },
          s.only ? { only: s.only, onlyLabel: s.onlyLabel || null } : {})),
      }, extra || {});
    }

    function detachmentFromDef(defId, extra) {
      const def = detById.get(defId);
      if (!def) throw new Error('Unknown detachment ' + defId);
      const kind = (def.type || 'Auxiliary').toLowerCase();
      const flexExclude = ['Command', 'High Command'];
      const slots = def.slots.map((s) => ({ role: s.role, prime: s.prime, flexible: s.flexible, exclude: s.flexible ? flexExclude : null, only: s.only, onlyLabel: s.onlyLabel }));
      const ally = def.allyOf || (extra && extra.ally) || null;
      const allyName = ally && (data.allies || []).find((a) => a.id === ally);
      return makeDetachment(kind, ally && allyName ? `${def.name} (${allyName.name})` : def.name, slots, Object.assign({ defId }, ally ? { ally } : {}, extra || {}));
    }

    /** Detachment restrictions ("Only Units with the Canoptek Trait…") for one slot. */
    function slotAllows(det, slot, u, sel) {
      // "Ignore detachments": the unrestricted list takes any of the army's own units, operatives included
      if (det && det.kind === 'free') return !u.ally;
      // Imperial Warrant: a Rogue Trader Detachment's Command slots also take Command units from the army lists
      // its Rogue Traders' Warrants name, though not of the Primary Detachment's own Faction when it joins another army
      if (u.ally && u.ally !== RT_ARMY && !u.operative && slot && slot.role === 'Command' && u.role === 'Command' && isRogueTraderDet(det) && ctx.warrants.has(u.ally)) {
        return det.kind === 'primary' || allyFaction(u.ally) !== factionOf();
      }
      // an allied army's units go only in its allied detachments, and those take nothing else
      if ((u.ally || null) !== ((det && det.ally) || null)) return false;
      if (slot && slot.only && !slot.only.includes(u.id)) return false;
      // Assassins and other operatives only fill the slots their Prime Advantage adds
      if (slot && (u.operative || slot.operative) && u.operative !== slot.operative) return false;
      const def = det && det.defId ? detById.get(det.defId) : null;
      if (!def || !def.slotRules) return true;
      const role = slot.flexible ? u.role : slot.role;
      return def.slotRules.every((r) => {
        if (r.roles && !r.roles.includes(role)) return true;
        if (r.units && !r.units.includes(u.id)) return false;
        if (r.trait && !unitHasTrait(u, r.trait)) {
          // a trait the unit picks (Partisan, Great Clan): allowed if it could pick it, checked once picked
          const t = r.trait.replace(/[[\]]/g, '');
          if (!CHOICE.options.includes(t)) return false;
          if (u.fixedArkana) return u.fixedArkana === t;
          if (!u.cryptoArkana) return false;
          if (sel && sel.arkana && sel.arkana !== t) return false;
        }
        return true;
      });
    }

    /** Which units can go in a slot: role match plus the detachment's restrictions. */
    function unitsForSlot(slot, det) {
      return allUnits().filter((u) => {
        if (!slotAllows(det, slot, u)) return false;
        if ((u.when || u.unless) && !available(u, null, det && baseName(det))) return false;
        if (slot.advisor) return u.cryptoArkana || !!u.fixedArkana;
        if (slot.flexible) return !(slot.exclude || []).includes(u.role);
        if (slot.role === 'Command' && slot.prime && u.role === 'High Command') return true; // Special Assignment
        return rolesFor(u).includes(slot.role);
      });
    }

    /** A Prime Advantage that adds slots (Clade Operative, Rewards of Treachery, Logisticae). */
    function slotAdder(name) {
      const g = name && (data.grantedPrimeAdvantages || []).find((x) => x.name === name && x.addSlots);
      return g ? g.addSlots : null;
    }

    /** Dynastic Advisors adds two Command slots to the detachment. Keeps slots in sync. */
    function syncAdvisorSlots(det) {
      const has = det.slots.some((s) => s.unit && s.unit.primeAdvantage === 'Dynastic Advisors');
      const adv = det.slots.filter((s) => s.advisor);
      if (has && adv.length === 0) {
        const roles = det.slots.map((s) => s.role);
        const idx = Math.max(roles.lastIndexOf('Command'), roles.lastIndexOf('High Command'));
        const add = [0, 1].map(() => ({ uid: uid('s'), role: 'Command', prime: false, flexible: false, exclude: null, advisor: true, unit: null }));
        det.slots.splice(idx + 1, 0, ...add);
      } else if (!has && adv.length) {
        det.slots = det.slots.filter((s) => !s.advisor);
      }
      // Logistical Benefit: one extra slot of the chosen role per unit that took it
      const owners = new Map(det.slots.filter((s) => s.unit && s.unit.primeAdvantage === 'Logistical Benefit' && s.unit.logisticalRole).map((s) => [s.unit.uid, s.unit.logisticalRole]));
      // an orphaned extra slot keeps its unit (flagged in the checks) rather than deleting it
      det.slots = det.slots.filter((s) => !s.logisticOf || owners.get(s.logisticOf) === s.role || s.unit);
      for (const [owner, role] of owners) {
        if (det.slots.some((s) => s.logisticOf === owner)) continue;
        det.slots.push({ uid: uid('s'), role, prime: false, flexible: false, exclude: null, advisor: false, logisticOf: owner, unit: null });
      }
      // Prime Advantages that add slots (Clade Operative: three Support slots for Assassins)
      const adders = new Map();
      for (const s of det.slots) {
        const add = s.unit && slotAdder(s.unit.primeAdvantage);
        if (!add) continue;
        // Rewards of Treachery, Logisticae: the player picks the extra slot's role
        const role = add.chooseRole ? s.unit.logisticalRole : add.role;
        if (role) adders.set(s.unit.uid, Object.assign({}, add, { role }));
      }
      det.slots = det.slots.filter((s) => !s.extraOf || (adders.has(s.extraOf) && adders.get(s.extraOf).role === s.role) || s.unit);
      for (const [owner, add] of adders) {
        if (det.slots.some((s) => s.extraOf === owner)) continue;
        for (let i = 0; i < add.count; i++) det.slots.push({ uid: uid('s'), role: add.role, prime: false, flexible: false, exclude: null, advisor: false, extraOf: owner, operative: add.operative || null, onlyLabel: add.operative ? `${add.operative} only` : null, unit: null });
      }
    }

    return {
      data, ROLES, ARKANA: CHOICE.options, choiceLabel: CHOICE.label, unit, choicesFor, sizableModels, swapTargets, newSelection, modelCounts, totalModels,
      eligible, optionMax, perModelUsed, optionCost, unitPoints, loadout, unitIssues, armyIssues, armyPoints,
      allSelections, sequelaAllowance, configMax, setArmy, slotAdder, available, condOk, condText, makeDetachment, detachmentFromDef, unitsForSlot, slotAllows, syncAdvisorSlots,
      hasTrait, arkanaOf, uid, setSequelae, effectiveModels, primeAdvantagesFor, requirementMet, unlocks, optionsOf, modelMax, rolesFor, activeEffects, grantedTraits,
      printedUnit, allUnits, houseOn: () => houseOn, house, primeSlot, isRogueTraderDet, warrantsOf, warrantArmies,
    };
  }

    /** An allied army's units, advantages, effects and detachments, under "<army>:" ids and marked with the ally. */
  function mergeAlly(D, A, id) {
    const pre = (x) => `${id}:${x}`;
    const cond = (c) => (c && c.unit ? Object.assign({}, c, { unit: pre(c.unit) }) : c && c.all ? { all: c.all.map(cond) } : c && c.any ? { any: c.any.map(cond) } : c);
    const conds = (list) => list && list.map(cond);
    // an ally with wargear lists of its own (Rogue Traders) brings them under "<army>:" ids
    const ownLists = new Set((A.lists || []).map((l) => l.id));
    D.lists = (D.lists || []).concat((A.lists || []).map((l) => Object.assign({}, l, { id: pre(l.id) })));
    const choice = (c) => (c && c.list && ownLists.has(c.list) ? Object.assign({}, c, { list: pre(c.list) }) : c);
    for (const u of A.units) {
      D.units.push(Object.assign({}, u, {
        id: pre(u.id), ally: id, allyName: A.meta.name, when: conds(u.when), unless: conds(u.unless),
        pointsWhen: u.pointsWhen && u.pointsWhen.map((p) => Object.assign({}, p, { when: cond(p.when) })),
        options: (u.options || []).map((o) => Object.assign({}, o, { when: conds(o.when), unless: conds(o.unless), choices: (o.choices || []).map(choice) })),
      }));
    }
    // and its own weapon profiles, wargear and rules text, for names the army doesn't already have
    const addNew = (to, from) => { const have = new Set(to.map((x) => x.name)); for (const x of from || []) if (!have.has(x.name)) { to.push(x); have.add(x.name); } };
    D.weapons = D.weapons || { ranged: [], melee: [] };
    for (const k of ['ranged', 'melee']) { D.weapons[k] = D.weapons[k] || []; addNew(D.weapons[k], A.weapons && A.weapons[k]); }
    D.wargear = D.wargear || [];
    addNew(D.wargear, A.wargear);
    D.rules = D.rules || {};
    for (const [k, list] of Object.entries(A.rules || {})) { D.rules[k] = D.rules[k] || []; addNew(D.rules[k], list); }
    for (const g of A.grantedPrimeAdvantages || []) {
      const e = g.eligible || {};
      D.grantedPrimeAdvantages = (D.grantedPrimeAdvantages || []).filter((x) => !(x.name === g.name && x.ally === id));
      D.grantedPrimeAdvantages.push(Object.assign({}, g, { ally: id, eligible: Object.assign({}, e, e.any ? { any: Object.assign({}, e.any, { units: (e.any.units || []).map(pre) }) } : {}, e.units ? { units: e.units.map(pre) } : {}) }));
    }
    const mods = (A.modifiers && A.modifiers.modifiers) || [];
    D.modifiers = D.modifiers || { modifiers: [] };
    for (const m of mods) D.modifiers.modifiers.push(Object.assign({}, m, { id: pre(m.id), appliesTo: Object.assign({}, m.appliesTo, m.appliesTo && m.appliesTo.units ? { units: m.appliesTo.units.map(pre) } : {}),
      source: m.source && m.source.type === 'when' ? Object.assign({}, m.source, { when: cond(m.source.when) }) : m.source }));
    // its own detachments (and the allied ones) can join the list as allies
    for (const d of A.detachments || []) {
      if (d.source !== 'army' && !d.allyOnly) continue;
      D.detachments.push(Object.assign({}, d, { id: pre(d.id), allyOf: id, slots: d.slots.map((s) => Object.assign({}, s, s.only ? { only: s.only.map(pre) } : {})) }));
    }
    D.allies = (D.allies || []).concat({ id, name: A.meta.name, faction: A.meta.faction || A.meta.name });
  }

  const api = { createEngine, mergeAlly, ROLES, ARKANA, norm, wkey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NecronEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
