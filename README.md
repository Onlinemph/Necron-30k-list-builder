# 30k List Builder

An army list builder for the Horus Heresy 3rd edition. Pick the army at the top of the page:

- **Every army in BSData's Horus Heresy 3rd edition data**: all eighteen Legions, Shattered Legions, Blackshields, Mechanicum, Solar Auxilia, Imperialis Militia, Legio Custodes, Legio Titanicus, Questoris Familia, Knights-Errant, Skitarii Conclaves, Daemons and Anathema Psykana. Imported from [BSData/horus-heresy-3rd-edition](https://github.com/BSData/horus-heresy-3rd-edition) by `scripts/import-bsdata.mjs`.
- **Necrons**: *Codex Xenologica – Necrons*, v1.4.2 (August 2026)
- **Orks**: *Xenos Forces of the Age of Darkness – Orks, 3rd Edition Rules* by Always Strikes First (October 2025)
- **Drukhari**: *Codex Xenologica – Drukhari*, v1.13 (March 2026)
- **Harlequins**: a house army list written for this builder in the style of the Xenologica codexes (see below)
- **Rangdan**: a house army list for the Rangda, their collared Imperial thralls and the Slaugth (see below)
- **Grauwacht**: a human house army list of sealed-armour soldiers and piloted hardsuits (see below)
- **Rogue Traders**: the Rogue Trader Lineage army list, as its own army or as a Rogue Trader Detachment in another one (see below)

Each army remembers its own current list, and saved lists and share links switch to the right army automatically.

**Live site:** https://onlinemph.github.io/Necron-30k-list-builder/

You can also open `index.html` straight from a download. There's no build step and no server needed, and it works offline from `file://`.

## Hosting on GitHub Pages

One-time setup: in the repo go to **Settings → Pages**, and under **Build and deployment → Source** choose **GitHub Actions**. That's it.

From then on, every push to the default branch runs the tests and publishes the app (`.github/workflows/pages.yml`). Pushes to other branches only run the tests. To redeploy by hand, open the **Actions** tab, pick **Deploy to GitHub Pages** and click **Run workflow**.

On a phone, open the site and use **Add to Home Screen**; it launches like an app.

## What it does

- Fills Force Organisation slots in a Crusade Primary Detachment, plus the codex's Auxiliary and Apex Detachments (unlocks and restrictions are shown on each one).
- Unit editor: model counts, model swaps (Triarch Wardens, Macrocyte Accelerators…), every wargear option from the codex with live points, shared lists (Nobility Melee/Wargear, Necron Cannons) and Crypto-Arkana weapon/techno-arkana lists that follow the chosen arkana.
- Prime slots and Prime Advantages. Picking Dynastic Advisors adds the two Crypto-Arkana Command slots.
- Aeonic Sequelae, limited to one, or two if the army has a Nemesor or Phaeron. Their list-building effects apply automatically: Dark Harvest's 30-strong Warrior units and Flensing Scarabs, Cult of Annihilation's Destroyer Lord as High Command, Horrors of Old's restricted unit list, the Plasmacyte, Charnel Displays, Hyperspace Hunter and Nemesor upgrades, and so on (`data/sequela-effects.json`).
- Checks: points limit, the 25% Warlord/Lord of War cap, named characters and 0-1 units, slot roles, detachment restrictions ("Only Units with the Canoptek Trait…"), option limits, a missing Crypto-Arkana, detachment unlocks.
- Full statlines, weapon profiles and special rules text for every unit. Click a rule chip to read it.
- Battlefield effects change the datasheet: Sequelae, Crypto-Arkana harbingers, wargear such as the Timesplinter Mantle or Canoptek Cloak, and Prime Advantages (including the ones Anrakyr, Zahndrekh, Toholk and Szeras grant) update the statline, rules, traits and unit type. Changed values are highlighted and lost rules are struck through. Effects that depend on the situation ("while joined by a Nemesor") are listed as reminders instead of being applied (`data/modifiers.json`).
- Roster view with a rules glossary, ready to print.
- Compare: every unit in the army list at minimum size, with points per model and per wound, sortable and filterable by role.
- The unit picker has a filter box for long lists.
- Save lists in the browser. Export as text, JSON or a share link, and import them back.

## Orks

Every Ork unit picks its Great Clan (Bad Moons, Blood Axes, Deathskulls, Evil Sunz, Goffs, Snakebites or Freebooters), which unlocks clan wargear (Ammo Runts, Red Paint Job, Cyboars), clan Prime Advantages and clan rules. Auxiliary and Apex Detachments must share one clan, with Freebooters as the exception. The Ork detachments (Deffwing, Boss's Bodyguard, Green Tide, Dread Mob, Kult of Speed) sit in the Add detachment menu. "Must take" options such as a Deff Dread's weapons or a Gun Squiggoth's Big Gunz are checked, and Big Gunz Batteries scale their Gretchin crews per gun.

## Drukhari

Units pick their Partisan (Kabals, Cults or Covens) where the codex leaves it open, and units with [Combat Drugs] must pick a drug, whose +1 shows on the statline. The Kabal Archon can buy the drugs as an upgrade. The Court of the Archon and Cult Beast Pack are built from a menu of models with a total size limit (and one Beastmaster per four models), and Haemonculus Arcana items are once per army. The eleven Drukhari detachments are in the Add detachment menu; their slots were read from the icons, since the codex has no icon legend. Power From Pain's tiers show as situational reminders.

## Harlequins

There's no fan codex for Harlequins, so this one is written for the builder (`data/harlequins/`, design notes in `data/harlequins/NOTES.md`). It's built like the Xenologica armies: every unit picks its Masque (Frozen Stars, Midnight Sorrow, Veiled Path, Silent Shroud, Soaring Spite or Dreaming Shadow), each Masque has a Tactica with a cost plus a Gambit, Advanced Reaction or Prime Advantage, and each has an Auxiliary Detachment unlocked by a Command model of that Masque. Auxiliary and Apex Detachments share one Masque; the Solitaire has none. The army rules (The Great Dance Tactica with Rising Crescendo, Shadow Dance, The Laughing God's Riposte, Cegorach's Jest, Webway Strike) show in the Army configuration panel.

A Harlequin is priced to be worth about what a Custodian is, but in its own way: T3 and a 6+ armour save, made up for by holo-suit invulnerable saves that blur into Shrouded after a Rush, Dodge as a second roll in combat on top of the invulnerable save, high Initiative and speed. The weapons and relics follow the real rules from BattleScribe's 2nd and 7th edition data (`BSData/wh40k-2nd-edition`, `BSData/wh40k-7th-edition`), converted to HH3 using only rules that real HH3 weapons use, and each melee weapon has its own job and stat shape: the blade is fast and light (I+1, A+1, AP 5), the Embrace is the strength weapon that wipes power-armoured squads, the Kiss trades an attack for D 3 and wounds anything from the inside (Rending), and the Caress strikes late but passes through every save on a 6 to hit (Rending with Bypass, one Player in five). The neuro disruptor slows its victims (Phage), and the shrieker cannon's victims burst (Deflagrate). Each Masque also has a unit of its own (the Revel Troupe, Tragedians, Phantasms, the Unspeaking, the Starshrike and Deathmask Players), and Wraith-dancers fill Heavy Assault. The Ventriloquist steals enemy Reactions, the Harlequin Wraithknight is a Lord of War, and the Avatar of Cegorach takes over the Great Harlequin who plays him. The Black Library brings anti-Chaos tools: a Black Librarian, the Echoes of the Laughing God, Archive relics and the Hidden Archive detachment.

## Rangdan

The Rangda never had rules or models, so this army is written for the builder too (`data/rangdan/`, design notes, the canon it draws on and the lore of why the records are sealed in `data/rangdan/NOTES.md`). It has three halves. The Rangda are a few towering vulpine hunters at 70–95 points a model, with Fear (1) in the squads and (2) on their officers, Prey Instinct (attacks against a unit with Tactical Statuses gain Critical Hit, 6+ with one status down to 4+ with three), the Horror of the Taken (destroying a unit in combat can rout its neighbours) and a Hunting Cry that pins whole squads. The Thralls are captured Imperial Army, Solar Auxilia, Ogryns, armour, a Basilisk, Hermes sentinels, a Questoris Knight and the Broken Legion (collared Legionaries: Tactical, Veteran, Assault, Heavy Support and Terminator squads, a Centurion, Rhinos, a Predator, a Land Raider and a Collared Contemptor, all with BSData statlines), with their own wargear and neural collars. The Slaugth follow the hunt and eat the dead, with Feel No Pain that fire ignores: Kindred, Mind-Eaters and Gorgers, Rot-Casters and Skin-Wearers, the Ridden (corpses full of worms that can't be pinned), Vassals, Harvesters and an Ossuary Colossus. Rangda and Thrall units pick one of four war-moons (Silent Choir, Iron Chain, Long Hunt, Burning Sky), each with a Tactica, an extra Gambit, Reaction or Prime Advantage, and its own Auxiliary Detachment. The Rangda field hunt-packs, Needle-Hunter snipers, Trackers, jump-harnessed Skyhunters, Ironhide Hunters in war-plate, hunting hounds, Moon-callers, a Spine-Stalker walker, Iron Medusa and Grave-Bell tanks, and transports from Tendril Barges and Spine-pods to a Medusa Drop-ship and the Collar-Ark; a War-moon Regent fills the Warlord slot, and there are three named characters, fourteen detachments, Relics of the Hunt and of the Feast, and captured Imperial weapons with BSData's profiles. Every Troops unit is a Thrall: the Thralls hold objectives with Line (1), the Rangda hunters score with Vanguard (3), and none of the rules use re-rolls.

## Grauwacht

A human army written for the builder (`data/grauwacht/`, design notes and calibration in `data/grauwacht/NOTES.md`): the Grey Watch of the Sealed Holds, nineteen worlds whose skies burned away, where nobody has breathed open air for five thousand years and every suit of armour carries the names of the people who wore it before. They swore to the Emperor in person, so a Grauwacht army can take either side. It sits in its own group, Human (fan codexes), and like the Xenos fan codexes it isn't offered as an ally.

Grenadiers are T3 with a 4+ save and mag-rifles (S4 AP5, Heavy (FP)) at 65 points for ten. Two army rules carry the army. Sealed Plate means Fear doesn't reach them, Panic applies no modifier and Poisoned never wounds automatically. Volley Drill gives a unit that held still +1 to hit with Mag weapons in Fire Groups of five or more dice. Above the line come cloaked Oathplate Wardens and Honour Guard with blades and halberds, Stormgrenadiers, Ash Pathfinders and conscript Ash Levies. Then the hardsuits: Hardsuit Lances (T5 W3 2+, hydraulic claws, shoulder missile pods), Fire Lances with rotary mag-cannons or rail cannons, jump-framed Vaulters and the walker-sized Bastion Frame, carried by the Iron Crawler. Warden battle tanks, Breaker assault guns and Siege Howitzers make up the armour. A Lord-Warden in a command frame fills the Warlord slot, and four officers, the Sealwright, the Keeper of Names (Feel No Pain (6+) for his unit) and Ilse Vantorr, the Grey Widow, lead it. Every unit picks one of four Holds (Aschfeld, Eisental, Sturmhof, Glasberg), each a benefit with a cost, and each Auxiliary or Apex Detachment comes from one Hold. The five house detachments are the Grenadier Battalion, Hardsuit Company, Armoured Column, the Oathbound and the Iron Lance. The army has an Advanced Reaction, Interlocking Fire (a second unit within 12" shoots a charger), and a gambit, Officer's Measure. The battle simulator plays all of its rules, and `sim/lists/grauwacht.json` is a 2,980-point list to try.

## Rogue Traders

The Rogue Trader Lineage army list (`data/rogue-traders/`, with what was read from the printed pages and every judgement call in `data/rogue-traders/NOTES.md`). Profiles, points and option prices are as printed; the rules are in our own words. It has three units: the Rogue Trader Scion (55 points, Command), the Rogue Trader Primus (the Scion's +25 upgrade, listed as its own High Command unit at 80) and the Rogue Trader Entourage (30 points for three Armsmen, up to fifteen, with Heavy Armsmen and one each of the Master-at-Arms, Duellist, Tech, Herald and Mystic). Their weapons come from the Liber books, so the army shares BSData's profiles.

The Rogue Trader Detachment (1 High Command for the Primus, 3 Command with 1 Prime, 2 Transport and 1 Retinue) is the army's Primary Detachment. Picked from "Add an allied army…", it also joins any other army whose Primary Detachment isn't Questoris Familia or Legio Custodes, one per army.

Imperial Warrants are options on each Rogue Trader: one for a Scion, two for the Primus. A Warrant names the Legion, or the Solar Auxilia and Imperialis Militia, or the Mechanicum and Skitarii Conclaves; picking it reloads the page with those army lists, and their Command units then fit the Rogue Trader Detachment's Command slots (never a Legion's when the detachment joins a Legion army). The Checks panel pairs every Auxiliary and Apex Detachment with what unlocks it: a warrant Command unit unlocks one of its own army list, each Scion one of Rogue Trader units or its Warrant's lists, and the Primus one Auxiliary or Apex Detachment the same way. The battle simulator plays the Rogue Trader units and their warrant units, and `sim/lists/rogue-traders/` has all-Psyker Rogue Trader lists and multi-Legion coalitions to try (see the simulator README for how they did).

## BSData armies

`scripts/import-bsdata.mjs` converts BSData's BattleScribe catalogues into this builder's format. It resolves each army statically: rules that depend on which Legion or faction the army is (Thousand Sons' Prosperine Arcana, legion weapons, profile changes) are applied, and rules that depend on what else is in the roster are shown in their default state. Units, models, per-model costs, standard wargear, weapon swaps, upgrades, crews (Rapier Batteries) and all weapon, wargear and special-rule text come across. BSData's core special rules text also fills in the rules the fan codexes only name. Many BSData entries give a model its weapon only through an exchange option ("Varagyr: May exchange frost axe with…"), so `scripts/default-weapons.mjs` gives those models the weapon the option names, makes it the one a pick replaces, and turns a weapon group into a required pick where a model would otherwise carry nothing ("Options (choose 2)" lets each model take two).

Each army also gets:

- Its own Auxiliary and Apex Detachments (Terror Assault, Planetfall Speartip, Linebreaker Echelon…) in the Add detachment menu. Restricted slots only offer the units they allow, and detachments that need an officer ("Requires a Master of Descent") warn until one is in the army.
- An Army configuration panel: Allegiance, the Legion Tactica, Gambit and Advanced Reaction, and choices such as Cohort Doctrines, Provenances of War, Oaths of Moment and Household Paradigms.
- Its Prime Advantages (Duty Before Death, Atramentar, Pack Thegn…), offered only to the units and slots they apply to. Clade Operative adds three Support slots that only Assassins fill; Cult Operative does the same for the Cults Abominatio.
- Allegiance checks: Traitor-only and Loyalist-only units and advantages are flagged.
- Rules that depend on the rest of the army. The importer converts each unit again under every condition BSData ties it to: a configuration choice, another unit or upgrade in the army, or the detachment it sits in. The differences become "only with X" and "not with X" checks. Blackshields' Oaths of Moment change units' options, Militia Provenances of War swap weapon lists, a Legiones Auxilia designation takes away its Advanced Reaction, Panoply of Old asks which Legion, and incompatible Oaths rule each other out.
- Detachments that only exist with something else in the army, such as the Tank Commander detachments (a Tank Commander) and Solar Auxilia's Helot Tercio (the Oblitum Pattern Cohort).
- Prime Advantages that add a slot: Rewards of Treachery (Alpha Legion) and Exemplars of the Legions (Shattered Legions) add a slot of your chosen role that only other Legions' units fill, and Logisticae adds a Transport or Heavy Transport slot.
- Questoris Familia's own chart: a Knight Households Primary Detachment of four Prime Lord of War slots that only take Household Rank Prime Advantages, and Additional detachments (Armiger Talon, Automata Talon, Support Banner, Yeomanry Mesnie), one per Scion Aspirant, Preceptor, Scion Martial or Lord Scion, or per matching Household Paradigm. The Yeomanry Mesnie offers the Solar Auxilia and Militia units it allows, and only it does.
- Allies: "Add an allied army…" in the Add detachment menu puts in an Allied Detachment (2 Command, 1 Prime, and 4 Troops) from another BSData army and reloads with its units. Its Command slots unlock allied Auxiliary Detachments (the core ones and the ally's own), allied units only go in allied detachments, they use their own army's Prime Advantages. Knights join through a Knight Lord of War detachment and Rogue Traders through a Rogue Trader Detachment. Share links and saved lists bring their allies with them, and the army lists their Imperial Warrants name.
- Mechanicum trait detachments (The Heart of Power, Command Maniple…) check for a High Command model with the right trait.
- Character Gambits and Advanced Reactions (Rogal Dorn's Bulwark of the Imperium, Sevatar's Dirty Fighter…) are on their datasheets and in the roster, and choices that bring one (a Mechanicum trait, a psychic discipline) add it when taken. The core Gambits every character can use are in the rulebook, not BSData, so they aren't listed.
- Wargear that changes the model: mounts (a Mounted Praetor on a Scimitar Jetbike), Tartaros armour and jump packs update the statline, rules and unit type.

In HH3 a Legion detachment's rules are its composition (slots, unit restrictions and the officer it needs), which the builder enforces. Where an officer's special rule unlocks the detachment (Tip of the Spear for Planetfall Speartip, Tank Commander for tank detachments) the rule is shown on the detachment and checked, including "in the Primary Detachment" and "once per army". Rules that benefit a detachment's units (Hold the Line for the Veletaris Tercio) are shown with it too.

Page references show the book, e.g. "Liber Astartes p.218". BSData only records them for about a third of units (mostly Legion-specific ones and characters), so generic units such as the Tactical Squad have none.

BSData refreshes itself: every Monday `.github/workflows/bsdata-refresh.yml` pulls the latest BSData, re-imports it, runs the tests and opens a pull request listing each army's added and removed units and points changes (`scripts/bsdata-diff.mjs`). Merge it and the site updates. It needs one setting: Settings → Actions → General → Workflow permissions → "Allow GitHub Actions to create and approve pull requests". You can also run it by hand from the Actions tab.

To refresh by hand:

```
git clone --depth 1 https://github.com/BSData/horus-heresy-3rd-edition /tmp/hh3
node scripts/import-bsdata.mjs /tmp/hh3
npm test
```

## Ignore detachments

Tick **Ignore detachments** above the detachments to set the force organisation aside. The list becomes one unrestricted list whose slot picker shows every unit in the army, grouped by role, Assassins and other operatives included. Points, unit options and per-unit checks still work; slots, unlocks and the Primary Detachment aren't checked. Untick it to go back to your detachments; the unrestricted list stays (with a warning) until you empty it.

## Legacy house rules

A common complaint about 3rd edition is that the Legions play alike. The **House rules → Legacy rules** switch in the Army configuration panel turns on an optional layer written for this builder: Rites of War that reshape the force chart (veterans or tanks as Troops, drop pod assaults, jump-pack strikes) with a cost attached, restored options such as Artificer armour, Veteran Sergeants, Legion standards and Legion signature weapons, and statline trades that make each Legion's units feel different. Every Legion gets the shared Rites plus its own; the other BSData armies have their own sets.

Every Primarch gets three Aspects to choose from for free (a different side of him, each with a benefit and a cost), two or three relics, and a Presence rule that changes how his Legion fights while he's on the table and hurts it when he falls.

None of it is official, and lists that don't switch it on are unchanged. Legacy options are marked "Legacy:" in the unit editor, the panel's house-rule groups have a dashed gold border, and the roster prints the switch and the chosen Rite so your opponent knows. The content lives in `data/legacy/` (format in `data/legacy/README.md`); `node scripts/legacy-check.mjs <army>` checks one army's file.

## Necron house rules

The Necrons have their own **House rules** switch in the Army configuration panel. Off (the default), the army is the printed Codex Xenologica v1.4.2. On, it uses the house-rules variant:

- **Price changes** to Hexmark Destroyers, Necron Warriors, the Ghost Ark, Necron Lords, the Night Shroud, the Doom-Stalker, Officer of the Line and the Resurrection Orb.
- **Stronger Tomb Blades, Deathmarks, Flayed Ones and Lychguard**, plus a 5+ invulnerable save for the Skorpekh Destroyer Lord.
- **Reworked Triarch Praetorians.**
- **A new Necron Phaeron** for the Warlord Detachment.
- **New wargear**: Mindshackle Scarabs, a Tesseract Labyrinth, a reworked Sempiternal Weave, Teleportation Matrices for pylons, and the Voidreaper relic.

Everything that differs from the codex is marked on the datasheet. Changed values are highlighted with the printed value on hover. Changed prices show the printed price struck through, and rules with new text show the printed text in their dialog. New units, options and weapons are tagged "house". The switch is saved with the list and printed in the roster and text export. The changes live in `data/parts/house-rules.json` (format in `data/SCHEMA.md`); the printed part files aren't edited.

## Force organisation

The Primary Detachment follows the Horus Heresy 3rd edition Crusade chart: 1 High Command, 3 Command (1 Prime), 4 Troops (1 Prime), 4 Transport. Each filled Command slot unlocks one Auxiliary Detachment, and filling High Command unlocks one Apex Detachment. The core Auxiliary, Apex, Warlord and Lord of War Detachments are in the **Add detachment** menu next to the Necron ones, and the core Prime Advantages (Master Sergeant, Combat Veterans, Paragon of Battle, Special Assignment, Logistical Benefit) sit alongside the Necron ones. **Edit slots** on the Primary Detachment is there for rules that change the chart.

Rules from the core rulebook (Bulky, Deep Strike, Eternal Warrior…) show BSData's rules text.

## Data

Necrons: 70 units, 136 weapon profiles, 21 detachments and 12 Aeonic Sequelae in `data/parts/*.json`. Orks: 52 units, 87 weapon profiles, 5 detachments and 7 clans in `data/orks/`. Drukhari: 53 units, 103 weapon profiles and 11 detachments in `data/drukhari/`. Harlequins: 30 units, 38 weapon profiles, 12 detachments and 6 Masques in `data/harlequins/`. Rangdan: 63 units, 97 weapon profiles, 14 detachments and 4 war-moons in `data/rangdan/`. Grauwacht: 22 units, 40 weapon profiles, 5 detachments and 4 Holds in `data/grauwacht/`. Rogue Traders: 3 units, 4 wargear lists and the Rogue Trader Detachment in `data/rogue-traders/`. The schema is in `data/SCHEMA.md` (army differences in `data/orks/NOTES.md`, `data/drukhari/NOTES.md`, `data/harlequins/NOTES.md`, `data/rangdan/NOTES.md`, `data/grauwacht/NOTES.md` and `data/rogue-traders/NOTES.md`), and the per-page source text is in `source/`.

To add another army, put its parts in `data/<army>/parts/`, and add an entry to `ARMIES` in `scripts/build-data.mjs`; the page loads `js/data-<army>.js` by itself.

```
npm run build   # merge each army's parts → data/<army>.json + js/data-<army>.js, check references
npm test        # build, then run the engine tests
```

Known gaps in the codex itself (v1.4.2): *Dynastic Protocols (X)*, *Interception Protocols* and *Phase-Tunnel Cutters* are named but never printed in full. A few typos are kept as printed and flagged in each unit's `note`.
