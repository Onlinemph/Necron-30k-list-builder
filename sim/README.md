# Battle simulator

Plays two army lists from the builder against each other on a simple table, turn by turn, with an AI making the
decisions for both sides. It's meant for testing lists and points, not for replacing a game: the table is
abstract and the rules are only as good as the texts in this repo (see "What's assumed" below).

```
node sim/run.cjs sim/lists/rangdan.json sim/lists/sons-of-horus.json --battles 100
node sim/run.cjs my-list.json "https://…#a=…" --battles 50 --mission high-ground --variant hammerblow
node sim/run.cjs a.json b.json --battles 1 --mission no-quarter --deployment tip-of-the-spear --log 2> battle.txt
```

A list is a JSON file saved from the builder, or a share link. By default each battle rolls its own Core Mission
(a D3 for the Archetype, a D3 for the Mission) and Deployment Map (a D6), like a pick-up game; `--mission` and
`--deployment` fix them. The two lists swap sides every other battle. `--log` writes a readable play-by-play of
the first battle to stderr; `--out file.json` saves the summary (win rates overall and per mission, VP, points
destroyed per unit, reactions used).

A round robin plays every list against every other and summarises it:

```
node sim/tournament.cjs sim/lists/legions/*.json --battles 24 --workers 4 --out tournament.json
node sim/report.cjs tournament.json
```

To rank an army list's units before building lists from them, screen them with the simulator's combat maths
(points destroyed per point, at 18" and 36", and points destroyed for each point lost, against a Tactical Squad,
Justaerin and a Predator), with each unit's rules the simulator doesn't play:

```
node sim/screen.cjs solar-auxilia mechanicum --roles "Armour,Heavy Assault"
```

It's a filter, not a verdict: it scores units at their smallest, knows nothing of movement, transports or markers,
and doesn't turn vehicles (so rear-mounted guns score 0 there).

To see whether a change to the AI's weights plays better, play the changed AI against the current one:

```
node sim/tune.cjs --try risk=0.2 --try "chargeFail=20,chargeBar=5" --pairs 100 --workers 4
```

Each pair of battles draws two lists from the field and plays them twice on one seed, the changed AI on each side
once. A change that makes no difference scores exactly 50%. The weights and their defaults are `DEFAULTS` in
`lib/ai.cjs`; `runBattle(a, b, { ai: [weightsA, weightsB] })` sets them per side.

The report gives standings with a Bradley-Terry rating (an Elo-like number that accounts for who each list
played), results by mission Archetype, the most one-sided matchups and the units that earned their points.
`sim/lists/legions/` has one list per Legion, made by `sim/lists/legions/make.cjs`: the same core (Praetor, three
Centurions, Tactical Squads, Rhinos, lascannon Heavy Support, four Predators, a Contemptor where a slot is left)
plus two or three of the Legion's own units, legal in the builder and filled to just under 3000 points.

`sim/lists/strong/` has a second list per Legion, made by `sim/lists/strong/make.cjs`, built on what that Legion
does well in the simulator: its Tactica, its Advanced Reaction and its best units by the simulator's own combat
numbers. Melee Legions carry their assault units in Assault Vehicles (a Spartan, Land Raider Carriers) so
Violence Incarnate, Encarmine Fury and the Hunter's Strike land on the turn they arrive; gunline Legions stack
what their Tactica rewards (bolters for Fire Discipline, long-range guns for Shadow Walkers, Heavy weapons that
walk for Remorseless Advance); every list keeps Line Tactical Squads to hold markers. Each plan in `make.cjs`
says what the army is for. Both sets share `sim/lists/builder.cjs`, which makes units, places them in the
Primary Detachment or the Auxiliary and Apex Detachments it opens, grows squads and checks the army in the
builder's engine. For the strength lists it also picks each open weapon choice by the simulator's combat maths,
like for like (a melee weapon for a melee weapon, a gun for a gun) and only among the choices that cost no more
than the cheapest, so a squad gets a better weapon but never fewer bodies.

Each Legion had up to four versions: its generic list, a first plan built purely on its theme, a second plan
(its best units, carried in Assault Vehicles where they fight in melee, around four lascannon Predators,
lascannon Heavy Support and Tactical Squads on foot) and the generic list with better weapons at the same price.
The World Eaters later got a third plan, Despoilers in Rhinos (see below), which replaced their second. Every version played all 19 lists of the field (the generic lists and the Iron Wall, 72 games each) and the best
one became the strength list. Those lists then played the field again on fresh seeds, 108 games each:

| Legion | Version | What it does | Strength list | Generic list |
|---|---|---|---|---|
| Raven Guard | first plan | long-range gunline (Shadow Walkers), Deliverers Deep Strike | 78% | 57% |
| Iron Hands | generic, better weapons | Medusan Immortals and Gorgons under the Gorgon's Scales | 74% | 69% |
| Sons of Horus | second plan | two Reaver squads and Justaerin behind four Predators | 74% | 76% |
| Space Wolves | second plan | Varagyr in a Spartan and a Land Raider | 69% | 66% |
| Salamanders | generic, better weapons | Firedrakes and Pyroclasts, lascannons, Predators | 68% | 61% |
| Word Bearers | generic, better weapons | Gal Vorbak and Ashen Circle, lascannons, Predators | 67% | 66% |
| Ultramarines | second plan | two Fulmentarus squads, Invictus in a Land Raider | 63% | 64% |
| Imperial Fists | first plan | bolters in bulk for Fire Discipline, Huscarls | 63% | 46% |
| Death Guard | second plan | Grave Wardens and moving lascannons (Remorseless Advance) | 60% | 65% |
| Thousand Sons | second plan | Sekhmet in a Spartan, Sorcerers leading | 60% | 50% |
| Emperor's Children | generic, better weapons | Palatine Blades, Kakophoni, lascannons | 56% | 56% |
| Iron Warriors | generic, better weapons | Tyrants and Iron Havocs (the Bitter End) | 56% | 63% |
| Dark Angels | second plan | two Cenobium squads in Land Raiders | 55% | 40% |
| White Scars | second plan | fast Tactical Squads (Swift of Action), Ebon Keshig | 49% | 31% |
| Blood Angels | second plan | Dawnbreakers in a Spartan, Paladins in a Land Raider | 46% | 39% |
| Alpha Legion | generic | nothing beat the generic list | 45% | 56% |
| Night Lords | second plan | heavy bolters break, Atramentar and Contekar strike | 40% | 26% |
| World Eaters | third plan | six Despoiler squads in Rhinos, Predators and lascannons | 29% | 20% |

Thirteen of eighteen beat their generic list, the average goes from 53% to 59%, and differences of five points
or less are within the noise of 108 games. The Alpha Legion row is the same list played twice. What the
simulator rewards shows in the picks: long guns and armour (every strength list fields four Predators, eleven of them all with lascannons),
assault units that arrive in Assault Vehicles rather than on foot, and bodies on markers. Melee infantry that
has to walk across the table (Rampagers, Night Raptors, Grey Slayers) is still the weakest thing a Legion can
take.

Once Legion gambits, Primarchs and named characters were in, every strength list played the field again with
and without its Primarch, and the Emperor's Children and World Eaters lists in both Legion versions (72 games
each). A Primarch made most lists worse, often by a lot (Blood Angels 60% to 24%, Dark Angels 65% to 25%):
he's 425 to 530 points in one unit, enemy characters refuse his challenges rather than duel him, and when he
falls the enemy scores both Slay the Warlord and Giant Killer. Only the Night Lords clearly gained from theirs
(Konrad Curze, 25% to 34%), so theirs is the one strength list with a Primarch. Legiones Hereticus suits the
Emperor's Children better (60% to 53%); for the World Eaters the two versions are level, and their list uses
Legiones Astartes. The simulator leaves out the Primarchs' psychic rules and their Sire of the Legion list
rules, so it likely undervalues the psychic Primarchs in particular.

With every rule above in, and the later changes below (the World Eaters' Rhino list, moves that go round what's in
the way, the AI's risk model tuned by self-play, the rules the audit and the rulebook check below corrected, the rest of
the rules then simulated, and what the AI learned from a review of whole battles), the strength lists played
a round robin (24 battles a pairing, 432 games per list, the Iron Wall as a guest):

| | Score | | Score | | Score |
|---|---|---|---|---|---|
| Salamanders | 70% | White Scars | 57% | Word Bearers | 46% |
| Space Wolves | 69% | Raven Guard | 56% | Iron Warriors | 44% |
| Iron Hands | 64% | Ultramarines | 54% | Alpha Legion | 42% |
| Death Guard | 60% | Dark Angels | 52% | World Eaters | 38% |
| Thousand Sons | 59% | Sons of Horus | 48% | Imperial Fists | 37% |
| Emperor's Children | 58% | Blood Angels | 46% | Iron Wall (Rangdan) | 28% |
|  |  |  |  | Night Lords | 22% |

Why the World Eaters lose: it's board control, not killing. Against the strength lists they score 14.6 VP a game
from markers and Sectors to their opponents' 29.7, while Kill Points and the secondaries are close to even, and Seize
Ground is their worst mission. Their Legion rules are average: the same army fielded as seven Legions scored 8% to
19%, World Eaters 11% (Astartes) and 9% (Hereticus). Their signature units are the problem in this ruleset. Red
Butchers survive and kill but are Heedless, so they can't hold or contest a marker. Rampagers reach combat and win
their first fight, then die in 93% of games, mostly to shooting after it: power armour, no invulnerable save, and
Vanguard caps what they score from a marker at 1 VP. A unit riding in a transport or locked in combat controls
nothing, and that's where World Eaters spend the game. More Tactical Squads, more Red Butchers and better AI play
didn't move them; even 900 extra points of World Eaters (3,900 against 3,000) only reached 36%. (Heedless units
were also kept out of Seize Ground Sectors then; the mission pack's Sector list doesn't name Heedless, so they now
count there.)

What helped was Line bodies that move. Six squads of eleven Despoilers (Line, chainaxes, Violence Incarnate) in
Rhinos, with four Predators, two lascannon Heavy Support Squads and two Veteran Tactical Squads, now make the World
Eaters strength list. Over about 530 games each against both fields it won 29% to the Spartan list's 21%, and it
loses by about 11 VP a game where the Spartan list loses by 19. In the first run (114 games) its profile was the
reverse of the Spartan list's: 44% in the marker and Sector missions (the Spartans managed 12-14%) and 24% in
Annihilation (45%). In the round robin above it scores 38%: 37% in Resupply, 54% in Conquest and 24% in
Annihilation. A horde of twenty-strong Despoiler squads on foot did no better than the Spartans (22%): they reach
the markers but die walking there. The same Rhino list built 375 to 725 points short, as a first attempt was,
scored 8% to 24%, so the gain is the list, not the AI changes below, which measured level.

Melee units now earn their points once they're carried in (Firedrakes, the Inner Circle Knights Cenobium,
Palatine Blades, Invictus Suzerains and Grave Wardens are among the most efficient units, and the Space Wolves
are second), but the World Eaters and Night Lords are still far behind, and the first player won 55% of decided
games.

### Psyker Rogue Traders

`sim/lists/rogue-traders/` (made by its `make.cjs`) tests Rogue Traders who are all Psykers. The court lists keep the
Salamanders strength list's units (Firedrakes, Pyroclasts, lascannon Heavy Support, four Predators) and swap its
Crusade Primary Detachment for a Rogue Trader Detachment: a Psyker Primus and three Psyker Scions with Salamanders
Warrants, an Entourage with a Mystic, and two Tactical Squads on foot. Each list played the strength lists and the
Iron Wall, 12 battles a pairing (228 games). Three ways of fielding the court:

| List | Scions alone | Stacked in the Entourage | Stacked, one power per Psyker |
|---|---|---|---|
| Court, all Telekinesis | 52% | 43% | 43% |
| Court, mixed (Biomancy Primus; Telekinesis, Telepathy, Divination Scions; Pyromancy Mystic) | 51% | 41% | 43% |
| Court, all Telepathy | 48% | 42% | 44% |
| Court, all Thaumaturgy | 47% | 39% | 40% |
| Court, all Pyromancy | 46% | 40% | |
| Court, all Biomancy | 46% | 40% | |
| Court, all Divination | 42% | 34% | |
| The strength list with the mixed court joining it (its Pyroclasts and ten Tactical Marines out) | 44% | 43% | |
| The same, all Biomancy | 39% | 38% | |

The Salamanders strength list itself scored 72% (216 games), and an eight-Psyker list (three more Entourages with
Mystics, a Combat Retinue, in place of the Firedrakes) 21%. "Scions alone" is how the AI played the courts before
characters could stack: the Primus joined the Entourage and the Scions stood on their own. Now a character with
nowhere else to go stacks into a Retinue, so all four Rogue Traders go into the Entourage, and that's the AI's
default. The last column adds `SIM_POWERS=model`.

The Disciplines are within the noise of each other in every column (about 3 points either way). The Rogue Traders
are the cost. A Scion standing alone destroys 3 points a battle and loses 71 of its 80, a court's five Psykers
manifest about five powers a battle between them and suffer one and a half Perils, and every Rogue Trader is one
more Kill Point. Stacking them doesn't help: the Scions live longer (26% survive, against 12% alone), but a
nineteen-model Entourage holding nearly 700 points of Rogue Traders draws fire, the Primus survives 14% of battles
instead of 36%, and Slay the Warlord comes with it. One power per Psyker gives the stack about six powers a battle
in place of four and a half, worth a point or two. In a Salamanders squad the Rogue Traders would be safer still,
but they'd switch off its Promethean Endurance and Selfless Burden; before the AI weighed that (`characters.cjs`),
the mixed court scored 32%.

A Rogue Trader army's own trick is picking each detachment from a different army list, so the coalition lists in
the same folder build from the units that destroyed most for their points in a round robin of the strength lists
(918 battles, 6 a pairing): Pyroclasts, Palatine Blades, Firedrakes, Invictus Suzerains, Dawnbreakers, Gorgon
Terminators, Tyrant Siege Terminators. Elites come only through the Primus's one Apex Detachment, and each Auxiliary
Detachment holds one army list's units. Against the same field:

| List | Score | VP margin |
|---|---|---|
| Salamanders strength list, no Rogue Traders | 72% | +13.3 |
| Coalition of Terminators: two Firedrake squads (Apex), two Gorgon squads, Tyrants, Grave Wardens | 71% | +9.3 |
| Coalition: Firedrakes, two Pyroclast squads, two Gorgon squads, Iron Hands Tactical Squads and lascannons | 59% | +5.8 |
| The Salamanders strength list with a Primus and Palatine Blades in place of its four Predators | 53% | +2.3 |
| The Terminator coalition with two Salamanders Tactical Squads for the Tyrants (2,805 points) | 51% | +1.1 |
| Coalition: two Palatine Blade squads (Apex), two Pyroclast squads, Salamanders Tactical Support, Gorgons | 25% | -12.6 |

The Terminator coalition is the one Rogue Trader list that keeps up with the best Legion list (50% head to head
with the Salamanders), and the reason is transport. A Legion's Crusade Primary Detachment brings its Line squads and
the Rhinos its assault units ride; the Rogue Trader Detachment brings neither (its Transport slots take only Rogue
Trader units, the printed list has none, and a unit only rides its own army list's transports). Palatine Blades
destroyed 1.24 points per point riding with the Emperor's Children and 0.2 walking for a Rogue Trader. Terminators
don't need a ride: four Legions' worth, each with its own Tactica, field few units and hand over few Kill Points.

### Solar Auxilia and Mechanicum units

The Warrants of the Imperialis Auxilia and the Mechanicum bring the Solar Auxilia, Imperialis Militia, Mechanicum
and Skitarii Conclaves lists, which no strength list uses. `sim/screen.cjs` over all four (196 units) put the
Charonite Ogryns (Heavy Assault) first among them (a full section trades 4.8 points for each point lost, a full
Firedrake squad 5.4 and a Gorgon squad 1.7), then
Thanatars with the Calix configuration, Militia Thunderbolts, Rapier Sections with laser destroyers (ahead of a
lascannon Predator per point at 36"), Krios Venators and Malcadors (level with a Predator), and Lasrifle Sections
as twenty Line bodies for 90 points. Battle-tested against the strength field (228 games each), with a Rogue Trader
bringing each in for 80 points (a Primus) or 55 (a Scion):

| List | Score |
|---|---|
| Salamanders strength list | 72% |
| ... its lascannon Heavy Support Squads traded for two Lasrifle Sections and six laser-destroyer Rapiers | 71% |
| ... its Heavy Support and its Predators traded for Lasrifles and thirteen Rapiers | 66% |
| ... its Pyroclasts traded for a Thanatar (Calix) | 59% |
| ... its Pyroclasts traded for six Charonite Ogryns | 57% |
| ... its Pyroclasts traded for two Militia Thunderbolts | 46% |
| Terminator coalition (above) | 71% |
| ... its Grave Wardens traded for eight laser-destroyer Rapiers | 65% |
| ... its Tyrants traded for fourteen Charonite Ogryns | 53% |
| ... both: Ogryns, and Lasrifles and Rapiers | 47% |
| No Legion units: 36 Ogryns, Lasrifles and Rapiers, four Krios Venators, Auxilia and Magos command | 23% |

Rapiers are the one find: laser-destroyer Rapiers with Lasrifle Sections to hold markers do what a Legion's
lascannon Heavy Support Squads do, for the same points, and a Rogue Trader Primus can splash them into any Imperial
army. Nothing else improved a strong list. The Ogryns earn their points (in the no-Legion list they destroyed 275
points a battle for 360 and survived 76% of battles), but they're Heedless, so they hold no markers, and the
Pyroclasts they replaced are the best unit for their points in the field. The Thanatar is an Automaton, which holds
nothing either. The Thunderbolts and the Krios Venators (5% survived) did least.

The screen also found what the simulator didn't play. Now played: Phased Refractor Shields (Castellax, Vorax,
Scyllax), Irregulars (Militia), rear-mounted guns, which a vehicle always facing the enemy never fired, and the
Mechanicum's Taghma rules (below). Still not played, so these units may be underrated: Cybertheurgy, Independent
Fire (Malcadors), Armoured Warfare and Tank Commander (Solar Auxilia command tanks), Repair Automata, Medic, Shock
Ram and the Rapier Section's own rule. The All-Terrain Patrol has no models at its smallest size in the data, and
the Ordinatus sonic destructor has no profile.

### Mechanicum Taghma rules

Each Mechanicum unit belongs to one of seven Taghma (a trait fixed on its datasheet, or picked for a Magos or
Tech-priest), and each Taghma gives Magi and Tech-priests an Arcana Benefice and some units a Prime Advantage
(`lib/mechanicum.cjs`, CONFIRMED from data/bsdata/common.json). Played: The Engram of Authority (Archimandrite: +1
Leadership and Cool, and it may join other Factions' units), The Deus Machina (Cybernetica: a unit with such a Magos
and Automata holds markers), An Endless Servitude (Lacrymaerta: Battlesmith heals Infantry and adds Tech-thralls),
Protector of Iron (Macrotek: a 6+ Invulnerable Save for a vehicle within 3", picked at the start of every phase),
The Strength of Ages and The Myrmidon's Path (Myrmidax: +1 Wound, Battle Meditation, Bulky, Heavy; a gambit that
shoots the opponent before the Strike Step), Wall Breaker (Reductor: +1 Strength against Stationary vehicles and
Fortifications, no Shieldwall! against it), the Prime Advantages Paragon of Metal, Prime Specimens, Prime Conveyor
and Thallaxi Principe, and the rules most Magi carry: Comptroller (X) (+X VP on a marker their unit holds, unless the
unit mixes Factions or is mostly Command), Master of Machines (they join Automata) and Battle Meditation (Feel No
Pain (6+) in a challenge, (5+) against an equal or better Weapon Skill). Not played: Even the Deathless May Know
Fear (Malagra), which only touches Mechanicum enemies; the Taghma Apex Detachments, which a Rogue Trader army can't
take (its High Command slot is the Primus's); and everything that needs Cybertheurgy (Power of the Machine Spirit,
Theurgika Maximus). The repo has the four Cybertheurgic Statuses' texts but not the Rites that give them; in the
data only a Tech-priest takes a Rite (one of three), and no Magos has one, so leaving it out costs these lists
little. The builder shows the four Prime Advantages' names but not their profile changes; the simulator applies
those itself. A character still won't join a unit that Deep Strikes unless it has Deep Strike too, so a Magos walks
alone beside Thallax and Ursarax.

With those rules, against the strength field (228 games each):

| List | Score |
|---|---|
| Salamanders strength list | 72% |
| ... its Pyroclasts and Predators traded for a Reductor Magos, seventeen Thallax and seven Ursarax | 48% |
| ... its Pyroclasts and Predators traded for a Cybernetica Magos and eleven Castellax (the Magos leads the Destructors, so they hold markers) | 39% |
| No Legion units (above), its Archimandrite Magos now with its Benefice | 24% |
| A Rogue Trader army on Mechanicum: Arlatax (Paragon of Metal) and Myrmidon Destructors for the Apex, Magi with Castellax and Thallax, Auxilia Lasrifles and Rapiers | 22% |

The Myrmidon Destructors earned their points (323 destroyed a battle for 330, 78% survived), and their Lords use
The Myrmidon's Path. Nothing else did: Castellax survive (about 70%) but their mauler bolt cannons barely scratch
power armour, Arlatax died in 62% of battles, and neither list beat the Salamanders units it replaced.

From code:

```js
const { runBattle } = require('./sim/lib/battle.cjs');
const r = runBattle(listA, listB, { seed: 3, log: true });
// r.winner (0, 1 or null), r.vp, r.pointsKilled, r.units, r.vpLog, r.reactions, r.powers, r.log
```

## Missions

The nine Core Missions of the Core Mission Pack: Imperium at War, on its six Deployment Maps (Search and Destroy,
Hammer and Anvil, Dawn of War, Flanking Strike, Determined Push, Tip of the Spear):

| Archetype | Missions | Primary Objective |
|---|---|---|
| Resupply | `crucial-supplies`, `hidden-caches`, `unknown-munitions` | Claim Supplies: control Objective Markers |
| Annihilation | `no-quarter`, `cut-off-the-head`, `thin-the-ranks` | Destroy the Enemy: Kill Points (points / 100, rounded) |
| Conquest | `high-ground`, `shattered-earth`, `secure-the-highway` | Seize Ground: control Sectors |

Claim Supplies and Seize Ground score each turn from Battle Turn 2 (Escalation) or once at the end
(`--variant hammerblow`). A unit controls an Objective Marker with a model within 3"; when both sides have a unit
there, the single unit with the higher Tactical Strength (models within 3", plus Line (X) per model) controls it.
A Sector goes to the side with more models in it, plus Line (X) where the Sector touches its own zone and
Vanguard (X) where it touches the enemy's. Units that are Stunned, Suppressed, Pinned, Routed, Locked in Combat or
Embarked can't control anything, nor can Automata models; Heedless units and units that can't move can't hold a
marker but can count in a Sector; vehicles and Cavalry can control both. Line adds to a marker's VP,
Vanguard caps it at 1 (and scores for breaking units on objectives), Support Unit caps it, Expendable takes VP off
what the opponent scores for the unit.

Every mission has Slay the Warlord (X for a Command unit, X+1 for High Command; a Primarch counts for Giant Killer only), Giant Killer, Breakthrough and First Strike at its
own values, Reserves (3+, automatic from turn 4; units still in Reserves at the end count as destroyed) and Seize
the Initiative. Aerial Reserves Tests are never automatic, and a Flyer in Aerial Reserves at the end isn't
destroyed. The pack's sequence leaves out the rulebook's Sudden Death (`suddenDeath: true` plays it: 3 VP to the
army still on the battlefield). Mission rules: Hidden Caches (markers scatter 3" when scored), Unknown Munitions (D3 values per
player), No Quarter (a VP as an aftermath option), Cut Off the Head (2 VP for slaying a model in a challenge),
Thin the Ranks (bonus Kill Points), Tectonic Instability (a Sector turns difficult each turn and is worth 5) and
Supply Road (no terrain on the highway, vehicles get +2" along it). Five Battle Turns, then a sixth on a 4+.

The battlefield follows the pack's suggestion, laid out point-symmetrically: two 8" and four 6" zones of Area
Terrain (Light, 6+ cover, or Medium, 5+ cover and sight through at most 3"; all of it difficult), with one 6" Heavy
zone (4+ cover, blocks sight) in the middle on a 4+ in place of a pair, and six 4" Terrain Features
(Impassable and blocking sight, or ruins counted as Medium Area Terrain). Units are circles sized from their
models' bases. Ranges are edge to edge, and line of sight is three sight lines between the circles; vehicles other
than Knights and Flyers block them.

## What it plays

Each Player Turn runs the HH3 phases in order:

- **Before the battle:** the Core Mission Sequence: mission, terrain, Objective Markers, Deployment Map; the
  roll-off loser picks a zone, the winner deploys first and goes first (Seize the Initiative on a 6); units with
  nowhere to stand go into Reserves.
- **Movement:** Reserves on a 3+ from turn 1, automatic from turn 4 (from the edge of your own zone; Deep Strike
  from turn 2, one per turn; Outflank from any edge outside the enemy zone and 7" from the enemy; Flyers on Combat
  Assignments); models arriving within 2" of the enemy are lost. Moving round obstacles and through friendly
  infantry, and Rushing: Antigrav units pass over terrain and units; vehicles drive through enemy infantry (D6 S6
  hits; Death or Glory) and pivot freely, front to the nearest enemy, or back where more of their guns are
  rear-mounted (a Minotaur's Earthshakers). Dangerous Terrain where a table has it. Embarking (within 2", also after
  a Reaction move) and disembarking with a normal move after (Disordered charges unless from an Assault Vehicle).
  Deep Strike transports unload where they land, Drop Pods always; a transport walking on keeps its passengers in.
  Fall Back Moves for Routed units (D6 + I towards their own zone's edge, round obstacles, slowed by terrain, 1"
  from the enemy; there a Leadership check, removed on a fail, Suppressed on a pass).
- **Shooting:** one weapon per model (two Pistols, Firing Protocols (X), Walkers and Vehicles fire everything, a
  vehicle's weapons only within their firing arcs), Blast markers that scatter on a miss and hit whatever they land
  on, Barrage out of sight by Indirect Scatter,
  Fire Groups, the Hit Test table (Critical Hits from BS 6, the Snap Shot column), Wound Tests or Armour
  Penetration, the best of Armour, Invulnerable and Cover saves, Feel No Pain and Shrouded, the Vehicle Damage
  Table, then the Morale Sub-Phase checks for Pinning and Panic (on a wound), Suppressive and Stun (on a hit)
  and 25% casualties.
- **Assault:** the five-step charge (Line of Sight and 12", the Set-up Move table, Volleys that never inflict
  statuses, the Charge Roll, Stunned on a failed Cool Check after a failed charge), challenges (rounds of
  Face-Off, Focus Roll and Strike, Challenge Advantage, Glory), Initiative Steps (only Engaged models attack),
  Combat Resolution (models removed, Glory, outnumbering, standards), one Panic Check per losing side, and the
  aftermath: Routed units Fall Back whichever side won; Pursue, Gun Down or Consolidate once every enemy unit has
  gone; Disengage and Hold.
- **End:** conditions that wear off, Statuses Sub-Phase (Cool, Leadership, Repair Tests), and scoring.

Statuses work as the quick reference lists them: any status makes the unit's charges Disordered, sets Combat
Initiative to 1, stops it holding objectives and denies it the Stationary bonus; Pinned stops moving, Rushing,
charging and Pursuing; Suppressed forces Snap Shots; Stunned stops reactions; Routed falls back and takes every
other penalty; Disgraced halves the model's WS and LD.

Weapon and unit rules handled: Rending, Breaching, Shred, Poisoned, Precision, Critical Hit, Melta, Armourbane,
Murderous, Bypass, Deflagrate, Phage, Shock, Blast (one Hit Test, every model under the marker hit, a miss scatters), Template,
Barrage, Heavy, Ordnance, Limited, Overload (Misfire Groups), Force, Psy-Shock, Impact, Reaping Blow, Hatred,
Eternal Warrior, Feel No Pain, Shrouded, Fear, Explodes, Malefic, Anathema, Adamantium Will, Vanguard, Line,
Support Unit, Expendable, Infiltrate, Deep Strike, Outflank, Firestorm, Skyfire, Phased Refractor Shields (the
Invulnerable Save one better against shooting), Irregulars (a unit of them holds markers while Pinned, Stunned or
Suppressed, for 1 VP and without Line, and is removed when its Fall Back reaches the table edge), and the Rangdan army rules:
Prey Instinct, Neural Collars (automatic Leadership and Cool passes within 12" of a Rangda model, 18" for Iron
Chain or Collared Legion; Leadership and Cool 5 and no reactions out of reach), Collar-master (overloading a
collared unit in combat), Horror of the Taken, Worm Gestalt, Carrion Feast, the Medusa Shroud, and the war-moons
(Burning Sky's +6" range and Long Hunt's forced charge; the builder applies their profile changes), and the Grauwacht
army rules: Sealed Plate (no Fear, no Panic modifier, no automatic wounds from Poisoned), Volley Drill (+1 to hit for
Mag Fire Groups of five or more dice in the unit's own Shooting Phase after staying Stationary), Every Name Answered
(Ilse Vantorr: within 12" of her a drilled unit that moved without Rushing counts as Stationary for it), The Names
Within (Feel No Pain (6+) for the unit the Keeper of Names is in), The Watch Answers (+1 Reaction Point with a
Grauwacht Warlord or High Command) and Glasberg's +6" for Mag weapons other than Pistols; the builder applies the
other Holds' changes.
Allied detachments and a Rogue Trader's Imperial Warrants bring their army lists in as the app does (`army.cjs`
merges them into the host's data), and each of their units plays as its own list's: Salamanders units a Warrant
brings into a Rogue Trader army have the Salamanders Trait, Tactica and Advanced Reaction. A character joins only
units of its own army list, and a unit only embarks on a transport of its own list (ASSUMPTION: the rulebook lets
Factions mix at a penalty the simulator doesn't play, so it keeps them apart), except Rogue Traders, who join and ride
with anyone (Welcome in Every Court). Take Cover goes only to Solar Auxilia and Imperialis Militia units.
Profiles, rules and wargear come from the builder's own engine, so Legion rules, war-moons and wargear options
apply exactly as they do in the app.

### Characters joining units

Before deployment each side's characters join units (`lib/characters.cjs`), following the HH3 texts: a model with
the Command or Specialist Sub-Type joins a unit of its own kind (Infantry with Infantry, Cavalry with Cavalry), a
Paragon joins a unit that includes Infantry, nobody joins a vehicle, a Flyer or a Fortification, Malefic models
only mix with Malefic models, and a model with Lone Killer neither joins nor is joined. A character also can't take
a unit into Deep Strike, Outflank or Infiltrate unless it has the rule too.

The AI picks each character's unit in points order, the most expensive first. It wants a Retinue first, then a
unit whose way of fighting matches the character's (a melee Praetor with Terminators, a Centurion with a Tactical
Squad that needs its Leadership), a scoring unit, and not one the character would slow down. A Rangda master
never joins a collared unit, since Neural Collars only work in a unit of collared models. A character without the
unit's Legion Trait (a Rogue Trader) would switch off its Legion Tactica and Advanced Reaction, which need every
model to have the Trait, so that join counts a quarter of the unit's points against it and has to be worth it even
so. The AI keeps one character to a unit, though the rules allow any number; a character left with no unit to join
may join a Retinue that already has one, as long as the Retinue still fits any transport it could ride before, and
otherwise stands alone. So a Rogue Trader army's Scions stack into the Entourage with the Primus.

On the table the character is one more model of the unit: it moves with it at the pace of the slowest model,
lends it its Leadership, embarks with it, can be picked out by Precision hits and fights its challenges. For
scoring it stays a unit of its own: its Kill Points, Slay the Warlord and First Strike count when it falls, and
the unit's own Kill Points use the unit's points without it.

### Primarchs

Every Legion's Primarch can be fielded (`lists/builder.cjs` opens the Warlord Detachment for one). A Primarch is
a Paragon, so he joins an Infantry unit before deployment like any character, and counts as High Command for Slay
the Warlord (ASSUMPTION) and as a Warlord for Giant Killer. Their rules (CONFIRMED, from the army data):

- Gambits: Angelic Descent, The Lion's Choler, Bulwark of the Imperium, The Breaker, A Death Long Foreseen (on a
  5+ each Face-Off), The Shadowed Lord, The Undying Fire, Howl of the Death Wolf, Calculating Swordsman, Death by a
  Thousand Cuts.
- In challenges: Sublime Swordsman, Battle of the Wills, Preternatural Resilience, Avatar of Perfection (Fulgrim
  Transfigured must have a challenge declared), Lord of the Red Sands (Angron fights further challenges).
- Elsewhere: Shadow of the Reaper, The Power of the Word, and each Legion's Tactica on its Primarch.

Not played: the psychic Primarch rules (Arch-Sorcerer, Stoneform, Kine Shield, Seal the Veil), Everywhere and
Nowhere, and the Sire of the Legion rules, which change list building rather than the battle. Battlesmith (Ferrus
Manus) is played like everyone else's (see Named characters). Enemy units usually refuse a Primarch's challenge and
take Disgraced on a lesser model, so his gambits come up rarely; he does his work in the fight itself.

### Named characters

The Legions' named characters (the unique High Command, Command, Elites and War Engine choices that aren't
Primarchs) are fielded like any unit, and the single-model ones join a unit before deployment. Their rules are
played from their texts in the army data (CONFIRMED; the code marks each interpretation ASSUMPTION):

- Gambits (`lib/gambits.cjs`): Bite of the Betrayed (Saul Tarvitz, first Face-Off against an Emperor's Children,
  World Eaters, Sons of Horus or Death Guard model, lasting the challenge), Seeker of Atonement (Hibou Khan),
  Head-taker (Hvarl Red-Blade), Death's Champion (Sigismund), Hammerblow (Alexis Polux), Executioner's Tax (Fafnir
  Rann), Dirty Fighter (Sevatar), Archein of Wisdom (Raldoron), Witchblood (Calas Typhon, once per battle), Every
  Strike Foreseen (Ahzek Ahriman, Magistus Amon, and any Divination psyker), and The Faultless Blade (Lucius's
  Paragon of Excellence at +4).
- In challenges (`lib/assault.cjs`): Slayer of Kings (Sigismund must be the Challenger and picks the Challenged; a
  pick that refuses gives Combat Resolution Points equal to its Wounds and the next pick must accept), Shield Master
  (Fafnir Rann), Vengeful Hate (Rylanor may fight Fulgrim, and must be his Challenged), Broken in Body (the AI keeps
  Maloghurst out of challenges he would refuse), Haunted (2 VP for Aximand slaying Loken), and Thunderstrike
  (Armillus Dynat's blade, in challenges and fights).
- Not Removed as a Casualty: Born Survivor (Loken), The Ghost of Saiph (Aster Crohne), and Seeker of Atonement, for
  damage from attacks. Drakenscale Armour (Cassian Dracos) takes Flame, Plasma, Melta and Volkite wounds at Damage 1.
- Start Phase (`lib/battle.cjs`): Dark Dreams (Sevatar), Dark Oratory (Kor Phaeron), Shadow of the Conquerer and
  Level-headed (Lotara Sarrin). The Guns of the Conqueror fire only through their own Advanced Reaction, for 3
  Reaction Points (the text's "automatically unsuccessful" Hit Test is read as successful); while Annihilate stands
  the AI keeps those points unless another reaction is worth as much.
- Shooting: The Blood Crow (Kaedes Nex), and Cameleoline (his wargear, also on Corvus Corax and Mor Deythan).
- Reserves and deployment: Chosen of the Khagan (Qin Xa), the Vox-interlink (Remus Ventanus), Void Commander (Alexis
  Polux with Breachers) and Master of the Justaerin (Abaddon with Justaerin) giving the unit Deep Strike and Feel No
  Pain (5+) when it arrives, Harrowmaster (Armillus Dynat's Infiltrate (12)).
- The rest: Ancient of War (Marduk Sedras), Hatred (Traitor) and Hatred (Loyalist) (worked from each list's
  allegiance; a joined character's Hatred is his own, not his unit's), Jealous Command (Kor Phaeron), Lord of the
  Blessed (Erebus joins Malefic units), Consul-Delegatus (Autilon Skorr counts as High Command for Slay the
  Warlord), Battlesmith (N'rik Dreygur, Shadrak Meduson, Cassian Dracos and anyone else with it; a servo-arm repairs
  one more), and the wargear Icon of Calth, Icon of the Warmaster, Panoply of Flame and Sonic shriekers.
- Rules on other units that name a character or a Primarch: Sworn Loyalty (Atramentar may use Sevatar's
  Leadership), Corax's Shame, Wolf-kin of Russ, and Lair of the Iron Tyrant.

Played already through the Legion Tactica: The Angels of Death, Fire Discipline, Cult Arcana and Unwavering
Conviction. Not played: rules that only change list building (Officer of the Line, Harbinger of Chaos, Master of
Automata, Consul-Delegatus's Apex Detachment); psychic powers and disciplines, which have no framework (Arch-Magister
of the Corvidae, Magister of Dust, Binder of Souls, Witchblood's Biomancy, Seal the Veil, and Resurrection, whose
text isn't in the data); Cybertheurgy (Cybertheurgic Status: Null, Whispers of Isstvan); Eyes of the Warmaster (the
simulator has no Leadership penalty for mixed Faction Traits); the Cortex controller (Dreygur can't join Automata
here); The Tyrant's Regalia (the data already gives Evander Garrius Feel No Pain (5+) at all times); and Those Once
Honoured and The Shield of the Iron Tyrant (Perturabo can't join those Automata units anyway). A character's own
gambit is valued like any other, so he picks it only when it beats the core ones (Finishing Blow often does).

### Unit rules

Besides the weapon and unit rules listed above, the simulator plays these unit rules from the lists' datasheets
(CONFIRMED): Slow and Purposeful (no Pursuit), Bitter Duty and Ravening Madmen (who may join whom), Fury of the
Legion (a Tactical Squad's bolters gain Heavy (FP)), Ravening Madmen (Hit Tests against them count WS 3), The Blood
is Forever (Feel No Pain when outnumbered), Death Cloud, Templar Assault, Cloaked in Murder, Ferrum Occularis,
Fatal Strike (the AI uses it the first time it can), Lordsbane, Lords of Ultramar and Set the Sky Aflame. Still
not played: Phalanx Formation, The Dreams of the Death Wolf (its profile isn't in the data), the Thousand Sons'
Prosperine Sorcery, Conduit and Bladeweaving, the Orders of the Hekatonystika, and Harbingers of Truth.

### Legion Tacticas

Each Legion's Tactica (from the Legion Tactica or base Rite of War text in its army data) applies to units made
only of that Legion's models (`lib/legions.cjs`): The Angel of Death, Flawless Execution, The Bitter End, Swift of
Action, The Hunter's Strike, Fire Discipline, A Talent for Murder, Encarmine Fury, The Gorgon's Scales, Violence
Incarnate, Tactical Flexibility, Remorseless Advance, Cult Arcana, Death Dealers, Unwavering Conviction,
Promethean Endurance and Blood of Fire, Shadow Walkers, and Lies and Obfuscation. The Legion's Advanced Reaction is
listed under Reactions, and its gambit under Challenges and gambits.

### Legiones Astartes and Legiones Hereticus

Emperor's Children and World Eaters choose a version in the army's configuration, and the simulator follows the
list's choice. Legiones Astartes has the Tactica, gambit and Advanced Reaction listed above (Flawless Execution
and Perfect Counter; Violence Incarnate and Brutal Tide). Legiones Hereticus replaces all three: Lords of
Profligacy (after a Shooting Attack at them a unit may become Stupefied) and Twisted Desire for the Emperor's
Children; The Nails' Bite (a unit that fails a Leadership Check may become Lost to the Nails) and Furious Charge for
the World Eaters. The AI always takes The Nails' Bite, and takes Stupefied when the unit already has a status,
faces a check it will likely fail, or fights better than it shoots. The rules marked "Legacy house rule" in the
army data (Warrior Brotherhood, Death Before Dishonour, the builder's own Rites of War) aren't played.

### Reactions

Each enemy Player Turn a side has a Reaction Allotment, and each unit reacts at most once per Player Turn. At every
trigger the AI prices each reaction it could make in expected points and makes the best one if it's worth a point
of the allotment (the bar rises as the allotment runs low, and before the Assault Phase the last point is kept
when enemy assault units could charge). The allotment is 1, +1 above 1500 points or +2 above 3500, +1 for a
Master of the Legion, +1 while Horus lives (Master of War), +1 for a Grauwacht army with a Grauwacht Warlord or High
Command (The Watch Answers; the Rangdan army's matching Additional Reaction Point isn't simulated yet). A unit locked in combat, Stunned or Routed can't react. Return Fire is a full Shooting
Attack made before casualties are removed; Overwatch is a full Shooting Attack in place of the target's Volley. A
vehicle makes either with its Defensive weapons only, as it does Intercept (INFERRED: Locus Strike and Automated Fire
Protocols only make sense if so), and Heavy and Ordnance weapons count the reacting unit's own last Movement Phase.
Simulated reactions:

| Trigger | Reactions |
|---|---|
| An enemy ends a move | Reposition, Chasing the Wind (White Scars), The Hunt Closes (Rangdan), Bastion of Fire (Imperial Fists) |
| An enemy arrives from Reserves | Intercept, Moonfall (Rangdan) |
| A Shooting Attack | Return Fire, Smokescreen, Shieldwall!, Take Cover, Living Shields (Rangdan), Bitter Fury (Iron Warriors), Bestial Savagery (Space Wolves), Barbaran Endurance (Death Guard), Brutal Tide (World Eaters), Retribution Strike (Ultramarines), Shadow Veil (Raven Guard), Wrath of Angels (Blood Angels), Glorious Martyrdom (Word Bearers), Smoke and Mirrors (Alpha Legion) |
| A charge | Overwatch, The Choir Answers (Rangdan), Interlocking Fire (Grauwacht: another unit within 12" of the target shoots the charger), Twisted Desire and Perfect Counter (Emperor's Children), Spite of the Gorgon (Iron Hands), Selfless Burden (Salamanders), Shieldwall!, Evade, Better Part of Valour (Night Lords), Furious Charge (World Eaters) |
| The end of a combat | Vengeance of the First Legion (Dark Angels) |
| A challenge | Heroic Intervention, Warrior Pride (Sons of Horus) |
| An enemy vehicle drives through | Death or Glory |

The Legion reactions go to an army by its Legion; BSData Legion lists don't put the Legion's Trait on each unit, so
the simulator adds it from the army. Fan armies list their reactions in their own rules. Adding one means adding
an option to the right trigger in `lib/reactions.cjs`.

### Psychic

Psykers are units with the Psyker Trait or a Psychic Discipline. Psychic Weapons fire and strike like any other
weapon; Force (X) takes a Willpower Check (less Fear) to double X, and any double is Perils of the Warp. The AI
only takes the check when doubling X would change something against the target: more Damage than any of its models
has Wounds, or AP 2 against a save AP alone already beats, does nothing. Titans and Ordinatus ignore Psychic
Weapons; Anathema ignores Psychic damage and Perils. Perils of the Warp reads the double that caused it: a 1 or 6
is Warp Rupture, 13 minus the unit's Willpower in wounds allocated across the unit with only Invulnerable Saves;
2 to 5 is Ætheric Feedback, and the unit is Stunned. Willpower Checks follow the Rule of Doubles.

A Psychic Discipline, whether chosen for a model or granted by a rule, gives the model everything the rulebook
lists for it: Biomancy, Biomantic Slam and Impact (Strength); Pyromancy, Wildfire (18"), Conflagration and
Explodes (4+); Telekinesis, Immovable Force and Shrouded (4+); Divination, Duellist's Edge (2) and the Every Strike
Foreseen gambit; Telepathy, Cursed Whispers and Fear (1); Thaumaturgy, Hatred (Psykers). Conflagration's 6+D3
Attacks and Cursed Whispers' 2D6 shots are rolled for each attack. So Prosperine Sorcerers carry all three, Magnus carries
those of the disciplines picked for him, and Calas Typhon (Witchblood, without Mortarion) carries Biomantic Slam;
Conduit adds 1 to their Strength. That alone took the Thousand Sons strength list from 52% to 66% against the
eight strongest lists in the field. Warpath (Power of the Waaagh!) is played as a Blessing.

Every core power is played: Biomantic Rage (a Biomancer within 18" of a charging friendly unit gives it +2 Strength
and +2 Toughness for the Assault Phase, in place of its Volley), Force Barrier (a Reaction: a Telekine's unit that is
shot at gets a 3+ Shrouded test against the attack), Foresight's Blessing (Precision (5+) for a shooting unit within
18"), Every Strike Foreseen, Mind-burst (strips a unit's statuses, makes it Fall Back and Routs it on a failed
unmodified Leadership Check), Resurrection (a Reaction: one casualty back on a 4+) and Tranquillity (-2 Willpower to
manifest, -1 Strength to Psychic Weapons until the caster's next turn). Each unit uses one power in its own turn and
one psychic Reaction in the enemy's (ASSUMPTION: the repo has no rule text for the limit; `SIM_POWERS=model` reads it
as one power per Psyker instead, so a unit with several Psykers joined to it manifests one for each).

`lib/psychic.cjs` keeps a registry of every psychic power the army data and the rulebook name, and every power goes
through one Manifestation step (a Willpower Check, Perils on a double, a count for the battle report). Listed
there and not played, with no text in the repo or the rulebook: the five Prosperine Arcana (Raptora, Pyrae, Pavoni, Corvidae, Athanaean), the
Khenetai's Bladeweaving and Mindsong of Blades, Zardu Layak's Soul Binding and Breach the Veil, Magnus's Stoneform
and Kine Shield, and Lorgar's Seal the Veil.

### Flyers

Flyers wait in Aerial Reserves (3+, one more per return, 6+ at most, never automatic). Passed, a Flyer comes on at
its zone's edge (Intercept) on a Drop Mission (its Movement straight ahead, passengers get out, Defensive weapons),
Extraction (picks up a unit within 2", which loses its statuses), Strike Mission (Centreline and Guided Missile
weapons, Centreline ones as Snap Shots) or Strafing Run (half its Movement any way, every weapon). Shots at it are
Snap Shots unless it's strafing. Interceptors can answer with a Combat Air Patrol. It returns at the end of its
Shooting Phase, so it never holds objectives or fights in melee. `lists/ultramarines-air.json` is the test list.

### Challenges and gambits

The Active Player may challenge with a Command, Champion or Paragon model; if they don't, the Reactive Player may
with Heroic Intervention. A model with Never Back Down must be the Challenger, or accept. Refusing makes a model of
the challenger's choosing Disgraced. Each round the Challenger (later the holder of Challenge Advantage) picks a
gambit first, and the other may not pick the same one. Both roll Focus: D6 + Combat Initiative − wounds lost, −1
Heavy, +1 Light, +1 Shield, + Outside Support (+1 per five Engaged friendly models from any unit in the combat, not
Pinned, Stunned, Routed or Suppressed; Vehicles and Automata don't count, a Walker counts five, a company standard
five more, a Legion standard six; +2 per five or part when the opponent has no other model there). The winner
strikes first with +1 Attack and Challenge Advantage, which
decides whether to fight another round, with no limit. If a duellist falls, the other wins and scores its base
Wounds as Glory, +1 for a Command or Paragon model; otherwise the one who inflicted more wounds scores them.
Duellists take no wounds in the Fight Sub-Phase that follows. A duellist that picked Withdraw may end the challenge
in the Glory Step with no Glory for either side.

Gambits: the nine core ones (Seize the Initiative, Flurry of Blows, Test the Foe, Guard Up, Taunt and Bait,
Grandstand, Feint and Riposte, Withdraw, Finishing Blow), the Rangdan three (Throat-Hunter, Hunter's Stare, Feast of Memories), the Grauwacht Officer's Measure (+1 Focus,
Critical Hit (6+)) and character
gambits with plain number effects.

Each Legion's own gambit is played too (CONFIRMED, from the army data): I Am Alpharius, Thrall of the Red Thirst,
Sword of the Order, the Death Guard's Gambit, Paragon of Excellence or The Broken Mirror, A Wall Unyielding, Legion
of One, Spiteful Demise, Nostraman Courage, Decapitation Strike, Duty is Sacrifice, Merciless Strike, A Saga Woven
of Glory and No Prey Escapes, Prophetic Duellist, Aegis of Wisdom, The Path of the Warrior, Beseech the Gods, and
Brutal Dismemberment or Violent Overkill. The AI weighs each by the wounds it changes in the coming Strike Step and
by what it does to the Focus Roll, worked out from the challenge's own sums. Two assumptions: the data leaves out
the Spiteful Demise weapon profile, so the falling model strikes with its own best weapon; and Violent Overkill
passes on the attacks not yet made, rather than wounds already rolled.

## The AI

Every choice is scored in expected points (a Victory Point counts as 45 points): damage a unit can deal, damage
it will take where it stands when the enemy acts next, objectives it holds or approaches, and the value of
statuses it could inflict. Moves are picked from candidate spots (twelve directions, objectives, enemies, cover),
targets by expected points plus status value, charges by expected melee exchange against the shooting it takes
going in. It doesn't plan more than one turn ahead, and coordinates units only through the objectives (below).

Units play to their battlefield role, from the Line and Vanguard rule texts:

- Line units hold markers. They weigh a marker half again as much as other units do, and won't charge off one
  unless the fight is worth more than the marker or the target sits on the same marker. A marker a friendly
  unit already holds is worth little to them, so they press on to the next free marker or one the enemy holds.
  Between two friendly units on a marker, a Line unit outranks one without Line, then the bigger Line value, then
  the bigger unit; the other moves on.
- Vanguard units hunt the enemy units that hold markers, because removing the last model of one, or breaking
  it in combat, scores their Vanguard (X) Victory Points (once per marker per Player Turn). Targets, charges
  and moves all count that prize against the chance of earning it, and a little extra for every point taken
  off a holder. They're drawn towards holders from anywhere on the table, care less about holding markers
  themselves (they'd score 1 VP at most) and accept half the usual risk to get there.
- Any unit counts a marker the enemy holds as worth contesting, for the Victory Points it denies them, and no
  unit weighs more risk than the points it has left.

Seize Ground and Destroy the Enemy have no markers, so there units play as before.

Transports deliver. A transport's move counts what its passengers could do from where it stops (charge, shoot
or hold once they get out beside it), and one carrying an assault unit is drawn towards the enemy that unit
fights best and accepts half the usual risk to get there. While the transport can still move, passengers only
get out if they can charge from that spot or hold a marker (assault units only a marker, and only if they're
Line); otherwise they ride. Getting out of anything but an Assault Vehicle makes the charge Disordered, with no
Set-up Move, and the AI weighs the charge that way: a Despoiler squad in a Rhino gets out within a Charge Roll of
its target, not a Set-up Move and a Charge Roll. Neither change moved the World Eaters or the six other Rhino armies
(Alpha Legion, Emperor's Children, Iron Hands, Iron Warriors, Salamanders, Word Bearers: 56% before, 56% after).

A move goes straight when nothing stops it short; when a unit or impassable terrain is in the way, the unit takes
the shortest way round (`lib/path.cjs`: a 1" grid, pulled straight, with the distance measured along the path and
difficult terrain still costing its flat 2" once). Pursuits stay straight lines at their target; charges go round
what's in the way (below). The AI
scores each candidate move at the point it would really reach, not at the point it aims for. Before this, 44% of
the World Eaters' Rhino moves stopped short of a spot the AI rated higher, two thirds of them behind a friendly
unit; now 34% do, and nearly all of those are spots the way round can't reach in one move or at all. The average
Rhino move went from 6.3" to 7.1". In a round robin of the strength lists (144 games each) most lists moved by no
more than the noise. Two drops held up on fresh seeds: the White Scars (52% to 41%, then 58% to 51%), whose speed
counts for less when everyone else gets round obstacles too, and the Imperial Fists' static bolter line (53% to
45%, then 38% to 31%). The World Eaters gained five points both times (25% to 30%) with their VP margin unchanged.

After a fight a unit consolidates for safety (cover, out of sight) and for markers and Sectors, with no Vanguard
boldness, since the enemy shoots next. A unit locked in combat controls nothing, so a charge also costs what the
charger scores where it stands, a marker or its share of a Sector, unless the target scores in the same place.
Together these added about three points to five melee lists against the eight strongest lists.

The army also keeps a plan from one turn to the next (`lib/plan.cjs`): each assault unit, and the transport
carrying it, commits to a target and keeps it unless another is clearly better, rather than re-deciding every turn.
A second part, waves (assault units staging in cover until two of them can strike in the same turn), is there with
`SIM_PLAN=wave` but off: against the strength lists it cost melee armies about a point, since holding back only
gives a gunline more turns to shoot. Keeping targets gained about one point.

The AI's weights were then tuned by playing it against itself (`sim/tune.cjs`). Every weight was tried at half and
double its value, 80 pairs of battles each, and the leads were played again on fresh seeds. The one real flaw was
in how a unit weighs danger: every enemy unit counted as aiming its whole army's worth of shooting and its charge
at this one unit, so nearly every unit within reach of the enemy stood to lose everything it had left, and the AI
preferred hiding out of range to scoring. Splitting each enemy's threat between the units it could reach next turn
won 59% of battles against the old AI (plus or minus 5.4, 120 pairs, +5.3 VP a battle) and won again on fresh
seeds (54%). Against the new AI, no other weight at half or double did better than plus or minus the noise; lower
risk aversion on its own had looked like a gain (60%, then 56%) but came to 53.5% on a third set of seeds.

### Playing more like a person

Charges go round what's in the way: the rulebook has the Set-up Move and the Charge Move take the shortest route
into base contact, round Impassable Terrain, friendly models and enemy models in other units, and a charge that
doesn't reach fails (`move.cjs` chargeRoute). Before, a charge measured a straight line, so a unit standing in the
lane did nothing. The route is found once at declaration; the Set-up Move follows it and the Charge Roll needs what's
left.

Then an agent read two whole battles for moves a good player wouldn't make. It found three engine faults, now fixed:
casualties shrank a unit round its centre and could pull it off a marker (the coherency row below); Deep Strike and
Outflank spots were scored for a charge the unit can't make the turn it arrives; and the routed Set-up Move could
strand a charge. It also found decision faults, and the AI learned three things from them:

- A shot is worth less by the Return Fire it will likely draw. The target shoots back before its casualties go, and
  a Despoiler squad firing bolt pistols at a lascannon squad had lost six models for one. This changes about a
  third of shooting choices.
- A unit weighs the Victory Points its death gives away against the risk it runs: Kill Points in Destroy the Enemy
  missions, Slay the Warlord for the side's first Command unit, Giant Killer, and the Vanguard prize when it holds a
  marker an enemy Vanguard unit could reach. Shooting and charges count the Warlord and Giant Killer prizes. In the
  two battles, characters leading the first wave and empty Rhinos parked by enemy Vanguard units had given away
  about 23 VP.
- Passengers wait for their transport to move before getting out to charge; Despoilers had got out of Rhinos that
  never moved.

In self-play (`sim/tune.cjs`, 150 pairs each) the Return Fire change alone won 55.7% (plus or minus 4.2, +3.8 VP a
battle), the Victory Points one 51.8% and riding first 50.0%; all three won 57.2% (plus or minus 4.8, +4.2 VP), and
on fresh seeds the old AI won 45.5% against them (-4.3 VP). They're the defaults.

Six more were tried and left off; they're weights in `ai.cjs` for `tune.cjs` to try again:

| Weight | What it adds | Self-play against the AI then |
|---|---|---|
| `endgame` | next turn's threats and chances weighed by the odds there is a next turn (a sixth Battle Turn comes on a 4+) | 50.5% |
| `tieup` | a charge is worth the enemy shooting it stops while locked, less the charger's own | 50.3%; at triple weight with `counter`, 50.2% |
| `shelter` | a charge is worth the enemy fire the charger escapes while locked | 48.3% |
| `lanes` | shooting a unit that stands in a friend's charge lane is worth the charge it opens | 49.8% |
| `counter` | a melee unit within reach of a friend an enemy could charge is worth the counter-charge it threatens | 49.2% |
| `screen` | standing in an enemy's charge lane to a friend is worth the charge it makes less likely | 38.5%, then 45.7% |

All but screening change one or two decisions a battle (lanes none in three battles), which is why they measure
level. Screening changes plenty and loses. Scored alone, every unit claimed the same lane in front of the same friend
and the army bunched up; counting only the detour a unit adds beyond what its friends already block, weighed as a
loss avoided, mostly sends empty transports to screen, and still loses 1.7 VP a battle. The likely reason is the
opponent: a screen pays against a player who would exploit an open lane, and this AI's charges aren't that sharp.

With these changes the round robin moved by 4.7 points per list, more than fresh dice alone would (about 3), and the
spread narrowed a little (a standard deviation of 12.6 points, from 13.4). Melee lists gained: the White Scars eight
points, the Word Bearers seven, the Space Wolves six (back where they were before the last rules), the World Eaters
five. The Sons of Horus lost nine and the Salamanders and Thousand Sons five each; the Salamanders still top the
table at 70%. The clearest single shift is the Predators: across several lists they lose about 100 points a game
fewer, because a shooter now counts the lascannon Return Fire a Predator throws back before its casualties go. The
first player won 55% of decided games.

Melee is still the weaker way to play in the simulator. A typical assault unit now reaches combat on turn 2 and
often wipes its target in one round, which leaves it in the open for the enemy's whole army to shoot. Steering
charges towards targets that keep the charger locked in combat (out of the guns) made no measurable difference.

### Looking ahead

Every decision above is greedy: a unit picks the best move by a score of where it ends up. A side can also look a
turn ahead (`lib/lookahead.cjs`, off by default). At the start of each of its Player Turns it tries three plans for
the whole army: its usual weights, an attacking posture (less wary of risk, charging on poorer odds) and a holding
posture (the reverse). For each it plays the turn out on the battle itself, then the enemy's reply with the enemy's own
AI, then its own next turn with its usual weights, and scores where that leaves things: Victory Points ahead, points
of models ahead, and a little for markers held. Then it puts the battle back and plays the best plan for real.
`lib/snapshot.cjs` does the putting back: it records every object reachable from the battle state and writes the
copies back in place, so references between units stay good. A test checks that looking ahead leaves the battle
exactly as it would have gone.

One look is one run of the dice, and its value swings by 100 to 400 points between runs, about as much as the plans
differ. So each plan gets several runs on their own dice (the `lookahead` weight is how many), every plan sees the
same dice, and the side leaves its usual plan only for one that beats it by 100 points (`lookMargin`).

How far it looks decides whether it helps. Stopping after the enemy's reply (`lookDepth=2`), it won 52.5% with one
run per plan and 51.3% with three (150 pairs each), which is noise: the enemy always has the last word, so whatever
exposes least to the reply looks best, and a charge set up this turn never gets credit for landing next turn. Playing
on through its own next turn (`lookDepth=3`, now the default) it wins clearly:

| Runs per plan | First seeds (100 pairs) | Fresh seeds (100 pairs) |
|---|---|---|
| 1 | | 54.5%, +3.1 VP |
| 2 | | 61.0%, +5.2 VP |
| 3 | 62.3%, +4.1 VP | 58.5%, +5.1 VP |

Each figure is plus or minus about 5.5. Two runs do as well as three, so `lookahead=2` is the setting to use. A
fourth plan that sends all fire and charges at the enemy unit that threatens the army most (`lookFocus=1`) added
nothing: 57.0% alone, 62.0% with the deeper horizon against 62.3% without.

The side doesn't change course often. In six battles it left its usual plan on 6 of its 32 turns, four times to
attack and twice to hold back, and that was worth about 5 VP a battle. The gain comes from those few turns, where a
charge or a held line pays off over the next two turns in a way a unit-by-unit score can't see.

With both sides looking ahead, the standings hardly move. A round robin of the strength lists at 8 battles a pairing,
both armies on `lookahead=2`, was set against the same 8 battles a pairing without it (same seeds, so the same
missions, deployments and first player). Lists moved by 5.2 points (root mean square), a little less than two runs of
that size differ by dice alone (about 6). The top four are the same lists (Salamanders 76%, Space Wolves 71%, Iron
Hands 70%, Thousand Sons 61%), and so are the bottom four (Imperial Fists 40%, Iron Warriors 35%, Night Lords 24%,
the Iron Wall 21%). The biggest moves, Death Guard down 12 points to 56% and the Iron Wall down 9, are about two
standard errors, which one or two lists in 19 will show by chance. Victory Points a battle (72.7), draws (under 2%)
and the first player's share of decided games (59% against 57%) didn't change measurably either. So an AI that beats
the usual one about 60-40 doesn't change which lists are strong when both armies have it, and the round robin
without it gives the same answer.

It costs time: the side that looks plays 7.5 times slower (26 seconds a battle against 3.5 with two runs per plan),
and with both sides looking a battle took 49 seconds against 3.2, so that round robin ran five hours on four workers
where the same round robin without it takes twenty minutes. The round robin plays without it. To use it:

```
node sim/tournament.cjs sim/lists/strong/*.json --ai lookahead=2 --out tournament.json
```

or `runBattle(a, b, { ai: [{ lookahead: 2 }, null] })` for one side. Inside a look ahead neither side looks ahead
again.

### Rules audit

Four reviews compared the simulator, area by area (shooting and damage; assault and statuses; reactions and Legion
rules; missions, movement and transports), with every rule text in the data, the quick-reference sheet and the
mission pack. They found about twenty-five rules played differently from the texts, now fixed. The ones that come
up most: vehicles made Return Fire and Overwatch with every weapon rather than their Defensive weapons; Heavy and
Ordnance weapons never counted as Stationary when firing a reaction in the enemy's turn; the Set-up Move lost 2"
to difficult terrain, which the sheet says it ignores; vehicles didn't block Line of Sight; vehicles took
Leadership and Cool Checks against a made-up 7; and the Thousand Sons had no Advanced Reaction. Fixed on the same
seeds, the round robin moved by 2.3 points per list on average, about the noise of 432 games: Death Guard lost
four, Iron Warriors gained four, and the order barely changed. What only the rulebook could settle (the Vehicle
Damage Table, Blast scatter, cover values) is still assumed and listed below.

### Checked against the rulebook

The core rulebook then settled what the first audit had to guess, and corrected two of its guesses (Panic triggers
on a wound, not a hit; Morale checks merge, one per status, Routed first). The changes that come up most: a unit
getting out of a transport always gets a normal move, even after the transport moved; units may move through
friendly infantry; all Area Terrain is difficult and gives cover only to units standing in it; sponson and pintle
weapons are Defensive; Glancing Hits get no saves, and vehicles get cover against Penetrating Hits; shooting made as
a Reaction causes no checks or statuses and counts as Stationary; vehicles in combat are hit at WS 1 on Rear Armour
and only Hold; Reserves arrive from Battle Turn 1; and a Psychic Discipline gives its rules as well as its weapon
(the Thousand Sons sorcerers gained Shrouded (4+), Impact, Conflagration and an 18" Wildfire, and play Biomantic
Rage and Force Barrier). On the same seeds the round robin moved by 3.6 points per list: the Emperor's Children
gained six, the Dark Angels five and the Thousand Sons four; the Raven Guard lost seven and the Word Bearers six.
The top and bottom of the table didn't change, and the first player still won 57% of decided games.

### The rest of the rules

What the rulebook check still listed as not simulated is now played: Blast scatter and Barrage, vehicle firing arcs,
Flyers, every core psychic power and gambit, vehicles driving through infantry, Fall Back Moves round obstacles,
Outside Support, only Engaged models attacking, one Panic Check per side, models exploding one by one, and the rest
of the assumptions table below. On the same seeds the round robin moved by 2.9 points per list, about what fresh
dice alone would do, and the first player won 57%. Two shifts look real. The big melee units kill less, most
likely because only Engaged models attack now (the Varagyr Wolf Guard 86 points a game fewer, the Inner Circle
Knights 81), and the Space Wolves' Spartan kills 89 fewer, most likely from its lascannons keeping to their arcs.
The Space Wolves fell six points and the Dark Angels five; the Raven Guard gained five, most of it through their
Predators.

## Where the rules come from

Five sources, marked in the code:

- CONFIRMED: the Warhammer: The Horus Heresy – Age of Darkness rulebook (checked page by page; it isn't in this
  repo), and the HH3 rule texts in this repo (data/bsdata/common.json and the army data) for weapon and unit
  special rules, reactions, Psychic Weapons and wargear.
- SHEET: the "How to Play – Horus Heresy 3rd Edition" quick reference by The Bearded Swede, for the turn
  sequence, the Hit Test tables, statuses, the Set-up Move, challenges, core gambits, Combat Resolution and its
  aftermath, the Reaction Allotment, Core Reactions, the Vehicle Damage Table, Perils and terrain. It's a
  summary, so details it leaves out are still guesses.
- MISSION: the Core Mission Pack: Imperium at War (the missions, Deployment Maps, objective control, Kill Points,
  Sectors, secondaries, Reserves, battle length and terrain).
- ASSUMPTION: what none of them settles, or where the simulator simplifies. These are the ones left:

| Rule | Assumption |
|---|---|
| Objective Markers | placed at random where the mission allows (players placing them for advantage isn't modelled); the roll-off loser picks the zone nearer the valuable markers |
| Controlling | a unit's models within 3" of a marker are the share of its footprint in range; in Seize Ground all of a unit's models count in the Sector holding its centre |
| Terrain | on a D6 roll of 4+ one 6" zone of Heavy Area Terrain stands in the middle of the table in place of a pair of 6" zones (one at most; the table stays point-symmetric); the pack has no Dangerous Terrain, so none is placed (the rule plays for pieces marked dangerous, a unit testing when its centre crosses one); Cavalry can't claim cover |
| Master of the Legion | its extra Reaction Point only while it's on the battlefield |
| Blast markers | a marker centred on a unit covers 3 of its models (5 for a 5" marker or larger, 1 for a vehicle); a scattered marker covers that number times the share of the centred overlap it keeps with the unit's circle (a part model counted by the dice), a lone model if it touches it; a marker that hits stays on the target, so only a scattered one reaches other units; Scatter Dice show HIT on 2 faces of 6 |
| Firing arcs | a weapon whose item and option name no mount fires in any arc (as a Turret); "Hull Mounted" with no arc is Front; Knight and Titan mounts (Arm, Carapace) fire in any arc; hull quarters are 90° about the facing and the Centreline strip 0.6 of the vehicle's radius each side; a sponson item with no number is a pair, one each side; a vehicle splits its fire only when that costs nothing (no Battle Weapon in its first attack, then Defensive Weapons only, or any for Super-Heavy and Stable), and a sponson pair that fired counts as used |
| Super-Heavy and Stable | shooting in the enemy's turn, they count as not having Rushed in their own Movement Phase |
| Engaged models | units have no model positions, so the Engaged models are estimated: locked units touch; a model is Engaged within 3 base radii + 2" of the enemy footprint, reached by a Pile-in of its Initiative from its share of its unit's footprint, up to the bases that fit in that band; the best fighters are the Engaged ones; Outside Support spreads each unit's Engaged share evenly, standard bearers in front |
| Panic Check in combat | the AI tests with whichever losing unit gives the best chance; a Paragon lends its Leadership like a Command model |
| Never Back Down | the Reactive Player needn't make a Heroic Intervention to declare; Slayer of Kings' pick comes first |
| Routed fall back | at the end of the Resolution Sub-Phase, for units in a combat being resolved |
| Collar-master | the AI overloads a collared unit of five or more models that is in combat |
| Unchosen weapons | where a list leaves a required weapon pick unset, a model takes the default its exchange option names, or the cheapest melee weapon from its weapon group. Since the builder's data now gives those units their default weapons, this only matters for hand-written lists that skip a required pick |
| Thin the Ranks | a Prime unit counts as improved when its Prime Advantage changes its profile |
| Take Cover | belongs to the Imperialis Militia and Solar Auxilia |
| Furious Charge | the text makes the "Target Unit" Lost to the Nails; read as the reacting World Eaters unit |
| Anathema | Immaterial weapons wound only on a 5+ (from the rule's summary line; its full text is cut short) |
| Characters | join before deployment and stay with their unit; the rules let them join or leave in the Move Sub-Phase and any number join a unit, but the AI keeps one per unit |
| Emergency Disembarkation | placed against the hull, as far from the enemy as it can be; models still within 1" of an enemy are removed as that share of the footprint; a failed Cool Check gives Pinned (the name is illegible in our copy) |
| Driving through | a hull within 1" of an enemy unit drives through it; not through units Locked in Combat; Pinned by Death or Glory, it stops 1" short and the unit still takes its hits; the AI drives through only where the spot rates 2 points better, counting hits and the Death or Glory it expects |
| Death or Glory | the model and weapon worth most; made when worth a Reaction Point; no Melta bonus |
| Transports | the whole hull counts as Access Points; Faction is the army list; Deep Strike passengers only get placed; the AI rides an assault unit towards its target, or hides a unit facing more than 1.5× what it can do; units with statuses don't embark |
| Reserves | models within 2" of the enemy on arrival are that share of the footprint, troopers first |
| Hidden Caches | "under a model" is anywhere under a unit's footprint; a marker still blocked at the edge stays there |
| Flyers | mounts read from wargear names; Centreline Guided Missiles still Snap Shots on a Strike Mission; every attack at a Flyer not strafing is a Snap Shot; a Combat Air Patrol raises the Reserves target; units aboard share the Flyer's Aerial Reserves; the AI may keep a Flyer up when nothing is worth the risk |
| Coherency | every unit is a packed circle, so it's always in coherency and casualties re-pack it, as if the player removes models to keep it together; a stretched line, and a rare break after a Precision kill, aren't shown. The models removed come off the side away from the marker the unit holds (else the enemy it fights, else the nearest enemy): the circle shrinks with its nearest edge in place, so losses alone don't pull a unit off a marker or out of range |
| Psychic | Mind-burst and Tranquillity take the Focus's Manifestation Check, as their texts say; the AI manifests Mind-burst with a unit that stayed put and Foresight's Blessing just before the attack; a joined character can't be Resurrected; a Pyromancer explodes once the attack that killed him is over; Tranquillity's -1 Strength comes before Force |
| Not simulated | two choices the AI never makes: removing a Flyer from the battle instead of returning it, and embarking a unit on a Flyer waiting in Aerial Reserves (Extraction still picks units up); the optional Wrecked Vehicles rule; Sudden Death is there (`runBattle(..., { suddenDeath: true })`) but off, as the pack's missions leave it out |

Reactions made in answer to a reaction (a Return Fire against an Overwatch, say) aren't allowed.

## Files

| File | What it does |
|---|---|
| `run.cjs` | command line: plays N battles and prints a summary |
| `lib/battle.cjs` | the battle loop: deployment, Player Turns, scoring, secondaries |
| `lib/army.cjs` | loads lists through the builder's engine into units and models |
| `lib/table.cjs` | the table, terrain, distances, line of sight and movement |
| `lib/flyers.cjs` | Flyers: Aerial Reserves, Combat Assignments, Combat Air Patrol |
| `lib/mission.cjs` | the nine Core Missions, Deployment Maps, Sectors and Objective Marker set-up |
| `lib/scoring.cjs` | controlling markers and Sectors, Kill Points, secondaries and the scoring mission rules |
| `lib/move.cjs` | Reserves, moving, Rushing, transports, Fall Back |
| `lib/shoot.cjs` | Shooting Attacks and the Morale Sub-Phase |
| `lib/assault.cjs` | charges, challenges, fights and Combat Resolution |
| `lib/attack.cjs` | Hit and Wound Tests, saves and damage for one group of attacks |
| `lib/fire.cjs` | which weapons each model fires |
| `lib/checks.cjs` | Characteristic Checks, Fear, Tactical Statuses |
| `lib/reactions.cjs` | every reaction, its trigger and its value to the AI |
| `lib/psychic.cjs` | Willpower Checks, Force, Perils, Psy-Shock and Psychic Powers |
| `lib/gambits.cjs` | gambits for challenges |
| `lib/ai.cjs` | the decisions: moves, targets, charges, reactions |
| `lib/core.cjs` | every core-rule number and assumption in one place |
| `lib/legions.cjs` | the Legion Tacticas and where each applies |
| `lib/characters.cjs` | which characters may join which units, and the AI's choice |
| `lib/plan.cjs` | the army's plan kept between turns: assault targets, and optional waves |
| `lib/path.cjs` | the way round units and impassable terrain when a straight move is blocked |
| `lib/lookahead.cjs` | the optional turn-level look ahead over whole-army plans |
| `lib/snapshot.cjs` | records the battle state and puts it back, for looking ahead |
| `tournament.cjs` | round robin between many lists, in parallel workers |
| `tune.cjs` | a changed AI against the current one, in paired battles |
| `report.cjs` | standings, ratings and unit efficiency from a tournament |
| `lists/` | sample lists: two Rangdan (`rangdan.json`, the original mixed list, and `rangdan-iron-wall.json`), the Grauwacht Grey Line (`grauwacht.json`), Sons of Horus at 2585 and 3000 points, an Ork Weirdboy mob |
| `lists/legions/`, `lists/strong/` | a generic list and a strength list per Legion, and the scripts that make them; `lists/builder.cjs` is shared |
