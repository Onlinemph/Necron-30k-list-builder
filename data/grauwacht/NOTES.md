# Grauwacht: design notes

The Grauwacht were written for this builder: a human army with the look of sealed-armour stormtroopers, cloaked
heavy troopers with swords and plasma, and piloted hardsuits carrying claws and shoulder missile pods. Nothing here
comes from a published army list, a rulebook or a model range's own background; names, rules and history are
ours. The data follows `data/SCHEMA.md` and the conventions of the other house lists (`data/harlequins/NOTES.md`,
`data/rangdan/NOTES.md`), with every `page` set to `null`.

## The idea

The Sealed Holds are nineteen human worlds in the Kessel Reach whose skies burned away during Old Night (the
Holds call it the Ashfall). For five thousand years nobody there has breathed open air. A child is sealed into its
first plate at twelve, and a suit is never thrown away: it is refitted, passed on, and the name of each wearer is
cut into the inside of its collar ring. Old suits carry forty names. The Holds are governed by their army, the
Grauwacht, the Grey Watch, because on a dead world the people who keep the seals working are the government.

When the Great Crusade reached the Kessel Reach, the Holds fought it for eleven years on worlds where an unsealed
soldier died in minutes. It ended in a treaty rather than a compliance: under the Kessel Compact the Holds kept
their Watch and their armour, paid their tithe in soldiers, and swore to the Emperor in person, not to his
Warmaster. When the Warmaster's envoys came, some Holds remembered that oath and some decided the Emperor had
broken it first. A Grauwacht army can stand on either side.

The rules are meant to make three things felt across the table. The masks never come off, so Fear doesn't reach
the faces behind them and gas doesn't reach the lungs: Sealed Plate ignores Fear (X), Panic (X)'s modifier and
Poisoned (X)'s automatic wounds. They fire by the book. A squad that holds still fires in drilled volleys, and
Volley Drill adds +1 to Hit Tests for Mag weapons in Fire Groups of five or more dice when the unit remained
Stationary. Mag-rifles already gain a shot for standing still (Heavy (FP)), so a Grenadier line that stops moving
hits like a Legion's. And the hardsuits hold the line: the Holds' mining exosuits became their heavy infantry, with
T5, W3, a 2+ save, a hydraulic claw and a shoulder missile pod.

They are not Space Marines. A Grenadier is T3 with a 4+ save and BS3, and a Legion squad that reaches one in
combat will kill it. The army wins by standing in the right place and not being moved off it.

## Army rules

| Rule | Kind |
| --- | --- |
| Sealed Plate: ignore Fear (X); Panic (X) applies no modifier; Poisoned (X) never wounds automatically | Grauwacht Tactica |
| Volley Drill: Stationary, Mag weapons, Fire Groups of 5+ dice: +1 to Hit Tests | Grauwacht Tactica |
| The Watch Answers: one more Reaction Point with a Grauwacht model in the Primary Detachment's Warlord or High Command slot | Army list |
| Interlocking Fire: when an enemy charges a Grauwacht Infantry unit, another Grauwacht unit within 12" with Line of Sight to the charger shoots it | Advanced Reaction |
| Officer's Measure: +1 to the Focus Roll; Melee Attacks gain Critical Hit (6+) for that round | Gambit (Command or Champion) |

## Holds

Every Grauwacht unit but the named character picks the Hold it was raised in, like a Rangdan war-moon or a
Harlequin Masque; the Hold adds a Trait of its name. Each gives something and takes something. The Primary
Detachment can mix Holds, but every Auxiliary and Apex Detachment is raised from one Hold, as each Rangdan one
comes from one war-moon.

| Hold | Tactica (benefit / cost) |
| --- | --- |
| Aschfeld, the first Hold, under the thickest ash | Grauwacht Infantry: Shrouded (6+) and Move Through Cover / Initiative -1 |
| Eisental, the forge-Hold where every suit and hull is made | Grauwacht Vehicles: Auto-Repair (5+); hardsuits (Heavy) and Walkers: Feel No Pain (6+) / Grauwacht Infantry: Movement -1 |
| Sturmhof, the Hold that taught the others to charge | Grauwacht Infantry: Impact (A) / they lose Volley Drill |
| Glasberg, the Hold of the glass mountains and its marksmen | Mag weapons (not Pistols): +6" range / Grauwacht Infantry: Weapon Skill -1 |

## Force organisation

The Crusade Primary Detachment takes Grenadiers and Ash Levies in its Troops slots and Line Captains, Sealwrights
and Keepers of Names in its Command slots. The house detachments:

| Detachment | Type | Slots | Takes |
| --- | --- | --- | --- |
| Grenadier Battalion | Auxiliary | 3 Troops, Support, Recon, Transport, Heavy Transport | Grauwacht |
| Hardsuit Company | Auxiliary | 2 Heavy Assault, Support, Fast Attack, War Engine, Heavy Transport | Hardsuits, and the Iron Crawler that carries them |
| Armoured Column | Auxiliary | 2 Armour, Support, Transport, Heavy Transport | Grauwacht |
| The Oathbound | Apex | Elites (Prime), Elites, Retinue | Grauwacht |
| Iron Lance | Apex | Heavy Assault (Prime), Heavy Assault, War Engine | Hardsuits |

The core Warlord Detachment fills with the Lord-Warden, an Oathplate Honour Guard and an Iron Crawler.

Prime Advantages: Line of Iron (a Grenadier Squad in a Prime Troops slot: Line +1 and Leadership +1), Forged Lance
(a hardsuit unit in a Prime slot: +1 Wound on every model).

## Units

| Unit | Role | Points | Notes |
| --- | --- | --- | --- |
| Lord-Warden of the Holds | Warlord | 320 | 0-1. A Paragon in a command frame: T6 W8, 2+/4++, great claw, twin rotary mag-cannon, missile pod |
| Hold-Marshal | High Command | 115 | WS5 BS5 W4, 2+/4++, Officer of the Line (2) |
| Ilse Vantorr, the Grey Widow | High Command | 150 | Unique, Aschfeld. A marksman; Grauwacht Infantry within 12" keep Volley Drill after moving (not after Rushing) |
| Line Captain | Command | 55 | W3, 3+/5++; leads a Grenadier line |
| Sealwright | Command | 50 | Battlesmith (5+), Medic (5+); seal-torch |
| Keeper of Names | Command | 60 | Reads the names in the collars. The unit he is part of has Feel No Pain (6+) |
| Oathplate Honour Guard | Retinue | 125 for 5, +25 | 2+/4++, oath-halberds |
| Grenadier Squad | Troops | 65 for 10, +5 | 10-20. T3 4+, mag-rifles, Line (1), Sealed Plate, Volley Drill; one special weapon per five |
| Ash Levy | Troops | 40 for 10, +3 | 10-30. 5+ save, lasrifles, Line (1), Expendable (1). The Holds' conscripts |
| Stormgrenadiers | Elites | 60 for 5, +12 | 5-10. 3+ save, WS4 BS4 A2, mag-carbines, Vanguard (1) |
| Oathplate Wardens | Elites | 100 for 5, +20 | 5-10. W2, 3+/5++, Warden's blades and mag-carbines, Feel No Pain (6+) |
| Ash Pathfinders | Recon | 60 for 5, +12 | 5-10. Mag-lances, Infiltrate (12), Shrouded (5+) |
| Heavy Weapons Section | Support | 55 for 5, +9 | 5-10 Grenadiers with mag-repeaters, rail cannons, missile launchers or mortars |
| Hardsuit Lance | Heavy Assault | 165 for 3, +55 | 3-9. T5 W3 2+, hydraulic claws and missile pods, Bulky (3), Implacable Advance, Vanguard (2) |
| Fire Lance | Support | 150 for 3, +50 | 3-9 hardsuits with rotary mag-cannons (or rail cannons) and missile pods |
| Vaulter Hardsuits | Fast Attack | 85 for 3, +28 | 3-9 jump-frame hardsuits: Antigrav, Deep Strike, T4 W3 3+ |
| Bastion Frame | War Engine | 190 | A walker-sized hardsuit: T7 W7 2+/5++, siege claw, twin rotary mag-cannon, missile rack |
| Hold Carrier | Transport | 50 | BS4, 12/11/10, 4 Hull Points, 12 capacity, Light Transport |
| Iron Crawler | Heavy Transport | 160 | BS4, 13/13/11, 7 Hull Points, 22 capacity, Assault Vehicle; carries hardsuits |
| Warden Battle Tank | Armour | 120 | BS4, 13/12/10, battlecannon turret |
| Breaker Assault Gun | Armour | 135 | BS4, 14/13/10, casemate heavy rail cannon, Rolling Advance |
| Siege Howitzer | Support | 110 | BS4, 12/12/10, barrage artillery |

## Wargear

| Weapon | Profile | For |
| --- | --- | --- |
| Mag-rifle | R30 FP1 S4 AP5 D1, Heavy (FP) | Grenadiers |
| Mag-carbine | R18 FP2 S4 AP5 D1, Assault | Stormgrenadiers, Wardens |
| Mag-pistol | R12 FP1 S4 AP5 D1, Pistol | officers |
| Mag-repeater | R30 FP3 S4 AP5 D1, Heavy (FP), Suppressive (1) | squad support gun, vehicles |
| Mag-lance | R42 FP1 S5 AP4 D1, Heavy (FP), Precision (5+), Pinning (1) | Pathfinders |
| Rail rifle | R36 FP1 S7 AP3 D2, Heavy (D) | special weapon |
| Rail cannon | R48 FP1 S9 AP2 D2, Heavy (D), Armourbane | heavy weapon |
| Heavy rail cannon | R48 FP1 S10 AP2 D3, Heavy (D), Armourbane | Breaker Assault Gun |
| Rotary mag-cannon | R24 FP4 S5 AP5 D1, Suppressive (1) | hardsuits |
| Shoulder missile pod | R36, krak S8 AP3 D2 or frag S4 AP6 Blast (3") | hardsuits |
| Siege howitzer | R72 FP1 S7 AP4 D2, Ordnance (RS), Blast (5"), Barrage (1), Pinning (1) | Siege Howitzer |
| Warden's blade | I A +1 AP3 D1, Breaching (6+) | officers, Wardens |
| Oath-halberd | -1 A +2 AP3 D1, Breaching (5+) | Honour Guard |
| Hydraulic claw | -1 A +2 AP2 D2 | hardsuits |
| Long mag-lance | R48 FP1 S6 AP3 D2, Heavy (FP), Precision (4+), Pinning (1) | Ilse Vantorr |
| Twin rail cannon | R48 FP2 S9 AP2 D2, Heavy (D), Armourbane | Iron Crawler, Lord-Warden, Bastion Frame |
| Twin rotary mag-cannon | R24 FP8 S5 AP5 D1, Suppressive (1) | Lord-Warden, Bastion Frame |
| Shoulder missile rack | R48 FP2, krak S8 AP3 D2 or frag S4 AP6 Blast (3") | Bastion Frame |
| Breaker howitzer | R36 FP1 S9 AP3 D3, Ordnance (D), Blast (3"), Breaching (5+), Stun (1) | Breaker Assault Gun |
| Siege claw | -1 A +3 AP2 D3 | Bastion Frame |
| Warden's great claw | I A +3 AP2 D3, Reaping Blow (2) | Lord-Warden |
| Seal-torch | -1 A +1 AP2 D1, Armourbane | Sealwright |

Every Mag weapon has the Mag Trait. Core weapons (lasrifles, plasma guns, meltaguns, flamers, missile launchers,
battlecannons and the rest) use the core profiles, copied into the army's own weapons file as the Rangdan do, and a
test checks they still match.

Wargear: a Seal-ward is a 5+ invulnerable save, a Hold-ward a 4+ (both already in the profiles), and Hold colours
add +1 Leadership to a Grenadier Squad for 10 points.

## Calibration

Two measurements, as for the Rangdan. The balance sim (`scripts/balance-sim.cjs --rank`, which now takes a fan
codex when it's named) gives value per 100 points against the Legio Custodes medians. The battle simulator then plays
a 2,985-point list, the Grey Line (`sim/lists/grauwacht.json`), against the eighteen Legion strength lists and the
Rangdan Iron Wall. The battle sim decides. The yardstick can't see speed, morale, objectives or reactions, and it
rated the first draft's army well above Custodes (5.65 against 5.23) while that army won a quarter of its battles.

| Pass | What changed | Battles | Score |
| --- | --- | --- | --- |
| 1 | first prices; vehicles BS3 | 228 | 26% |
| 2 | vehicles BS4, tanks, guns and Grenadiers cheaper, Vaulters added | 228 | 34% |
| 3 | Grenadiers 65, Levy 40, Heavy Weapons Section 55, Breaker 135, Vaulters W3 at 100, Lord-Warden 320 | 228 | 40% |
| 4 | Vaulters 85 | 456 | 36% |
| 5 | Grenadiers 60, Warden 110, Siege Howitzer 100, Heavy Weapons Section 50, Pathfinders 50, Hold Carrier 45 | 456 | 44% |

44% puts the Grey Line level with the Iron Warriors' strength list and just under the Blood Angels and Word Bearers
(46%) in the last round robin (sim/README.md), where the strength lists ranged from 22% to 70%. It beat the Iron Wall
18 games to 6 and the Death Guard 14 to 8, and lost most to the Thousand Sons, Raven Guard and Ultramarines (4 wins in
24 each). It now wins the points trade narrowly (1,985 destroyed to 1,866 lost a game; the first draft lost it 1,764
to 2,127) but scores fewer victory points (31 to 36): the line is slow, and the squads holding markers are T3.

Per unit in the last pass, average points destroyed and lost a game, against what the unit costs in the list:

| Unit | Cost in list | Destroyed | Lost | Yardstick (value per 100 pts, Custodes median 5.23) |
| --- | --- | --- | --- | --- |
| Lord-Warden with the Oathplate Honour Guard | 320 + 125 | 281 | 141 | Lord-Warden 5.30, Honour Guard 7.20 |
| Hardsuit Lance (6 and a Lance-Pilot) | 340 | 297 | 262 | 8.56 for three |
| Fire Lance (4 with rail cannons) | 260 | 229 | 109 | 5.65 for three with mag-cannons |
| Grenadier Squad (20, four specials) | 160 | 84 | 98 | 7.31 for ten |
| Ash Levy (20) | 70 | 72 | 53 | 6.51 for ten |
| Heavy Weapons Section (4 rail cannons) | 90 | 58 | 81 | 6.36 with mag-repeaters |
| Iron Crawler | 160 | 93 | 86 | 7.58 |
| Breaker Assault Gun | 135 | 73 | 37 | 8.00 |
| Warden Battle Tank | 110 | 64 | 67 | 7.70 |
| Siege Howitzer | 100 | 69 | 58 | 7.86 |
| Vaulter Hardsuits | 85 | 38 | 74 | 7.51 |
| Ash Pathfinders | 50 | 27 | 40 | 4.41 |
| Hold Carrier | 45 | 9 | 31 | 8.50 |

Characters who join a unit have their kills counted with it. The officers come out at 2.3 to 2.7 on the yardstick
against a Custodes Shield Captain's 2.78, which is about right for single models whose worth is their rules.

The hardsuits and the Lord-Warden's retinue earn their points; the infantry line and the tanks trade at about half
their cost, and the army leans on them to hold ground, which is how it's meant to play. The Vaulters started at 120 and killed 6 points a
game; with a third Wound and at 85 points they now do a flanking job without being free kills. The weakest per point
are the Pathfinders, whose Infiltrate and Precision the simulator only partly uses.

What the simulator plays: everything in the army rules, Interlocking Fire (about 0.7 a game), Officer's Measure, The
Names Within, Every Name Answered and the Holds (the builder applies their profile changes; Glasberg's range is in
`sim/lib/fire.cjs`). The Watch Answers counts any Grauwacht Warlord or High Command, since the sim doesn't record
which detachment a unit came from.
