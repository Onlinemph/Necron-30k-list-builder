# Data schema

All army data lives in `data/*.json` and is transcribed from
*Codex Xenologica – Necrons (Horus Heresy 3rd edition) v1.4.2, August 2026*.
The per-page text lives in `source/pages/pNNN.txt` (PDF page N == printed page N).

Rules for transcription:

- Copy names, numbers and rules text exactly as printed. Fix obvious PDF-extraction
  junk (broken words, doubled spaces, "--" bullet markers), but never "correct" game content.
  If the source itself contains an obvious typo (e.g. "Immortal Guardian" on the Hierotek
  Circle page), keep the source text and add a `"note"` field explaining it.
- Use `–` (en dash) for a characteristic printed as a dash.
- Every object has a `"page"` field (the printed page number).
- Characteristics are strings (`"2+"`, `"–"`, `"D3"`, `"+2"`, `"I"`, `"A"`) or numbers when plainly numeric.

## units.json  →  `{ "units": [Unit, ...] }`

```jsonc
{
  "id": "necron-overlord",            // kebab-case, unique
  "name": "Necron Overlord",          // as printed in the page heading
  "role": "High Command",             // one of: Warlord, High Command, Command, Retinue, Elites,
                                      // Heavy Assault, Troops, Support, War Engine, Transport,
                                      // Heavy Transport, Recon, Fast Attack, Armour, Lord of War, Fortification
  "page": 10,
  "limit": null,                      // "0-1" if the heading says 0-1, else null
  "unique": false,                    // true for Dramatis Personae (named characters)
  "basePoints": 100,
  "composition": "1 Overlord",        // the printed "Unit composition" text
  "models": [                         // every model type that can appear in the unit
    {
      "name": "Overlord",
      "min": 1,                       // how many of this model the base unit contains
      "max": 1,                       // maximum of this model type (after additions)
      "costPerExtra": 0,              // points per model added above min (0 if none can be added)
      "profile": {                    // infantry-style profile ...
        "M": 6, "WS": 5, "BS": 5, "S": 6, "T": 6, "W": 6, "I": 4, "A": 4,
        "LD": 10, "CL": 10, "WP": 9, "IN": 9, "SAV": "2+", "INV": "–"
      },
      // ... OR vehicle-style profile:
      // "profile": { "M": 12, "BS": 4, "FRONT": 12, "SIDE": 12, "REAR": 10, "HP": 5, "CAPACITY": 10 }
      "wargear": ["Voidblade"],       // default wargear of THIS model type
      "unitType": "Infantry (Command)",// the printed unit type for THIS model type
      "specialRules": [],             // special rules that apply ONLY to this model type
      "maxPer": null,                 // { "model": "Big Gun Carrier", "count": 1 } or { "per": 4, "count": 1 }
      "scaleWith": null               // { "model": "Big Gun Carrier", "count": 2 }: count fixed per other model
    }
  ],
  "traits": ["Xenos", "Necron"],      // traits of the whole unit (per-model traits: put in note)
  "specialRules": ["Eternal Warrior (1)", "Ever-Living (5+)", "My Will Be Done (3)"],
  "unitRules": [                      // special rules printed in full ON the unit page
    { "name": "Among the Ranks", "text": "..." }
  ],
  "cryptoArkana": false,              // true if the unit has the [Crypto-Arkana] placeholder trait
  "fixedArkana": null,                // e.g. "Chronomancy" for a named Cryptek with a fixed arkana
  "options": [Option, ...],
  "size": null,                       // { "min": 1, "max": 12 } for units built from a menu of models
                                      // ("between 1 and 12 of the following"); each model then has min 0
  "note": null
}
```

Model swaps that change the model type (e.g. "Any Royal Warden may be exchanged for 1 Triarch
Warden for +20 points", "one Macrocyte Warrior may be exchanged for a Macrocyte Accelerator for
+10 points") are modelled as an extra entry in `models` with `min: 0`, and an Option of kind
`"swapModel"` (see below).

### Option

Every printed bullet under Options / Special Rules that offers a choice becomes one Option.
The `text` field always holds the printed bullet text verbatim.

```jsonc
{
  "id": "melee",                      // unique within the unit
  "text": "This model may have its Voidblade exchanged for one item from the Nobility Melee Weapons List or for a Voidscythe at +20 points.",
  "kind": "one",                      // see kinds below
  "model": "Overlord",                // model type the option applies to (null = whole unit)
  "replaces": ["Voidblade"],          // wargear removed when a choice is taken ([] if nothing)
  "choices": [
    { "list": "nobility-melee" },     // pull in every item of a shared list (lists.json)
    { "name": "Voidscythe", "points": 20 },
    { "name": "Lascannon", "points": 0, "perUnitModel": 15 }   // optional: also N points per model in the unit
  ],
  "max": null,                        // see "max" below
  "requires": null,                   // option id that must have a selection first, if any
  "excludes": null,                   // option ids that can't be taken together with this one
  "required": null                    // {} = must take one; { "count": 2 } or { "count": "all" } for perModel;
                                      // { "or": "<option id>" } is satisfied by taking that option instead
}
```

Kinds:

- `"one"`    – pick at most one choice for the unit / single model. Points added once.
- `"any"`    – each choice is a checkbox; any combination. Points added once per choice.
- `"perModel"` – the choice can be taken by several models ("Any model in the unit may…",
  "For every 5 models…", "Up to two models…"). The user enters a count per choice.
  Points are multiplied by the count. Use `max` to express the limit.
- `"swapModel"` – exchange a model of type `model` for the model type named in
  `choices[0].name`, costing `choices[0].points` each. Uses `max` like perModel.
- `"upgrade"` – a single yes/no upgrade (e.g. "may be upgraded to have the Dynastic Scion
  Special Rule … +20 points"). Exactly one choice.

A choice's `perUnitModel` (optional, BSData armies) is charged once per model in the whole unit
on top of `points`, and follows the model count as it changes: a Heavy Support Squad's lascannon
upgrade is `perUnitModel: 15`, so 10 models pay 150 more. It comes from BSData's "increment Point(s),
repeating per model in this unit" modifiers and is the difference from the default weapon's own
per-model price (lascannon +25 a model over the heavy bolter's +10). The default's per-model price is
already in `basePoints` and each model's `costPerExtra`. For `perModel` options it applies per
selection, as BSData prices it. It may be negative when a choice is cheaper than the default.

`max` (only for perModel / swapModel):

- `null`                        → no limit other than the number of eligible models
- `{ "fixed": 2 }`              → at most 2 in the unit
- `{ "per": 5, "count": 1 }`    → one for every 5 models in the unit
- `{ "shared": "grp" }`         → all options with the same `shared` key draw from one pool of
                                  eligible models (use this when "any model may take ONE of
                                  the following" is split across two options)

Crypto-Arkana lists: for Crypteks use `{ "list": "arkana-weapons" }` and
`{ "list": "techno-arkana" }`; the app resolves them against the arkana chosen for the unit.

Other fields used by the Rogue Traders (any army may use them):

- a model's `traits` are extra traits for that model type only (an Entourage's Mystic is a Psyker);
- a `swapModel` option with `allOrNone: true` must swap every remaining model of its type, or none ("All Armsmen may be upgraded");
- an option with `warrant: true` is an Imperial Warrant: each choice's `warrant` lists the army ids whose units it brings in as allies, and whose Command units may fill a Rogue Trader Detachment's Command slots;
- a detachment (or an army's own `primary`) with `rogueTrader: true` is a Rogue Trader Detachment, `notWith` lists armies it can't join, and `primary.restrictions` are shown under the Primary Detachment. An army's `allyOnly` detachment with `source: "army"` goes into `js/armies.js` as `joinsAs`, and the allies picker adds it instead of an Allied Detachment.

## lists.json  →  `{ "lists": [ { "id", "name", "page", "items": [ { "name", "points" } ] } ] }`

Shared wargear lists. Known ids: `nobility-melee`, `nobility-wargear`, `necron-cannons`,
`arkana-weapons:Chronomancy` (… one per arkana), `techno-arkana:Chronomancy` (… one per arkana).
`points` is a number (0 for "free").

## arkana.json → `{ "arkana": [ { "name": "Chronomancy", "page": 20, "harbinger": {"name", "text"}, "wargear": [ {"name","text"} ] } ] }`

## weapons.json → `{ "ranged": [...], "melee": [...] }`

```jsonc
// ranged
{ "name": "Gauss Flayer", "page": 107, "R": 24, "FP": 1, "RS": 5, "AP": 4, "D": 1,
  "specialRules": ["Breaching (6+)"], "traits": ["Gauss"],
  "modes": null }            // or modes: [ { "name": "Low Power", "R":..,"FP":..,"RS":..,"AP":..,"D":..,"specialRules":[...],"traits":[...] } ]
// melee
{ "name": "Voidblade", "page": 111, "IM": "I", "AM": "A", "SM": "+1", "AP": 3, "D": 1,
  "specialRules": [], "traits": ["Power"], "modes": null }
```

A weapon that has both a ranged and a melee profile appears in both arrays.

## wargear.json → `{ "wargear": [ { "name", "page", "text" } ] }`  (non-weapon items)

## rules.json → `{ "specialRules": [ { "name", "page", "text" } ], "reactions": [...], "gambits": [...], "primeAdvantages": [...], "traits": [...] , "powersOfTheCtan": [...] }`

Names of variable rules are generic: `"Ever-Living (X)"`, `"Firing Protocols (X)"`.

## detachments.json

```jsonc
{ "detachments": [ {
  "id": "canoptek-phalanx", "name": "Canoptek Phalanx", "type": "Auxiliary" | "Apex",
  "page": 91,
  "unlock": "text of the unlock condition",
  "unlockedBy": { "commandTrait": "[Crypto-Arkana]" } | { "sequela": "Awoken Vaults" } | null,
  "slots": [ { "role": "Recon", "prime": false, "flexible": false } ],   // one entry per slot icon
  "restrictions": [ "Only Units with the Canoptek Trait may be selected to fill any Slots in this Detachment." ],
  "rules": [ { "name", "text" } ]
} ] }
```

## sequelae.json → `{ "intro": "...", "sequelae": [ { "name", "page", "text", "restrictions": [...] } ] }`

## modifiers.json → `{ "modifiers": [Modifier, ...] }`

Battlefield effects that change a unit's datasheet. The app applies them to the
profile, rules and traits it shows, and highlights what changed.

```jsonc
{
  "id": "horrors-of-old-warriors-save",
  "page": 96,
  "text": "Necron Warriors Units in an army with this Aeonic Sequela have a 3+ Armour Save, but lose the Endless Legions Special Rule.",  // source sentence, verbatim
  "source": { "type": "sequela", "name": "Horrors of Old" },
      // type: "sequela"        – the army has this Aeonic Sequela
      //       "wargear"        – the model carries this item (default or chosen option), e.g. "Canoptek Cloak"
      //       "arkana"         – the model has this Crypto-Arkana, e.g. "Chronomancy"
      //       "primeAdvantage" – the unit took this Prime Advantage
      //       "upgrade"        – an upgrade option by its choice name, e.g. "Charnel Displays", "Nemesor Trait"
      //       "unitRule"       – a rule printed on the unit's own page, e.g. "The Vargard's Duty"
  "appliesTo": { "units": ["necron-warriors"] },
      // optional filters, all must match: "units" (ids), "models" (model names),
      // "trait" (unit trait, e.g. "Reanimant"), "unitType" (substring of model unitType, e.g. "Vehicle", "Command")
  "scope": "model",               // "model": only models carrying the source; "unit": every matching model in the unit
  "stats":      { "SAV": "=3+" }, // "+1" / "-1" add; "=X" set; "best:4+" set a save only if it improves it
  "addRules":   [],               // e.g. ["Fear (1)"]
  "removeRules": ["Endless Legions"],   // by name without (X)
  "modifyRules": [],              // e.g. [{ "rule": "Vanguard", "by": 1 }] turns Vanguard (1) into Vanguard (2)
  "addTraits":  [],               // e.g. ["Phasing", "Hyperspace Hunter", "Nemesor"]
  "addUnitTypes": [],             // sub-types added to the model's unit type, e.g. ["Antigrav"]
  "condition": null               // text when the effect only applies in some situations
                                  // ("while joined by a Nemesor", "within 12\" of…"). Conditional
                                  // effects are listed as reminders, not applied to the stat line.
}
```

## house-rules.json → `{ "houseRules": { ... } }`  (optional house rules, Necrons)

An overlay on the printed codex. Nothing in the other part files is edited: the build compiles this file into
`data.house`, and the engine swaps those units, lists, weapons, rules and modifiers in only while the army's
**House rules** configuration choice is on (`army.config["house-rules"] = ["House rules"]`). The choice is stored
with the list like any other configuration, so it travels in saved lists, JSON exports and share links, and it
prints in the roster header and the text export. With it off, the army is the printed codex.

Units and lists keep their ids under house rules, so a list moves between the two without changes. Every value
that differs from the printed one is shown against it in the app: changed characteristics and weapon values are
highlighted with the printed value on hover, changed prices show the printed price struck through, rules with
new text show the printed text struck through in their dialog, and new units, options, list items and weapons
carry a "house" tag.

```jsonc
{ "houseRules": {
  "toggle": { "group": "house-rules", "name": "House rules", "text": "shown under the ? button" },

  // patches to printed units, by id
  "units": {
    "hexmark-destroyers": {
      "basePoints": 100,
      "models": { "Hexmark Destroyer": {
        "costPerExtra": 90,
        "profile": { "BS": 4 },              // only the characteristics that change
        "addWargear": ["Tesla Arc"],         // added to the model's standard wargear
        "addSpecialRules": []                // rules of this model type only
      } },
      "addSpecialRules": ["Evasion Engrams"],            // unit-wide rule names
      "addUnitRules": [ { "name": "Evasion Engrams", "text": "..." } ],   // rules printed on the datasheet
      "unitRules": { "Resurrection Node": "new text" },  // replace the text of a unit rule
      "options": { "officer": {                          // a printed option, by id
        "choices": { "Officer of the Line (2)": 25 },    // new price of a choice
        "excludes": ["voidreaper"]                       // option ids it can't be taken with
      } },
      "addOptions": [ Option ],                          // new options (same shape as units.json)
      "note": "appended to the unit's note",
      "replace": Unit                                    // or: a whole new entry under the same id
    }
  },
  "newUnits": [ Unit ],        // units only the house rules add; flagged in the checks while they're off

  // shared lists, by id: new prices by item name, and added items
  "lists": { "nobility-wargear": { "points": { "Resurrection Orb": 25 }, "add": [ { "name", "points" } ] } },

  // weapon profiles. "replaces" names the printed profile it stands in for; "units" limits it to those unit
  // ids (other units keep the printed one), "exceptUnits" keeps it off those. No "replaces": a new weapon,
  // found by its own name.
  "weapons": {
    "ranged": [ { "name": "Synaptic Disintegrator", "replaces": "Synaptic Disintegrator", "units": ["deathmarks"], "R": 48, ... } ],
    "melee":  [ { "name": "Voidreaper", "IM": "I", "AM": "+1", ... } ]
  },

  // rules and wargear text: a name that's printed gets new text (the printed text is kept for display),
  // a new name adds a rule. "note" shows under the text.
  "wargear": [ { "name", "text", "note" } ],
  "rules":   [ { "name", "text" } ],

  // battlefield modifiers (same shape as modifiers.json): replace a printed one by id, or add new ones.
  // appliesTo may also take "exceptUnits": [ids].
  "modifiers": { "replace": { "sempiternal-weave": Modifier }, "add": [ Modifier ] }
} }
```

The build fails (`--strict`) on an unknown unit, model, characteristic, option, choice, list, list item, weapon or
modifier id, and on any weapon, wargear or option choice the overlay adds that has no profile or text.

A choice can be limited to one per army with `"oncePerArmy": true`.
