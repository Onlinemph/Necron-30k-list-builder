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

What the rules try to make an opponent feel:

- **The masks never come off.** Fear doesn't reach the faces behind them and gas doesn't reach the lungs. Sealed
  Plate ignores Fear (X), Panic (X)'s modifier and Poisoned (X)'s automatic wounds.
- **They fire by the book.** A squad that holds still fires in drilled volleys: Volley Drill adds +1 to Hit Tests
  for Mag weapons in Fire Groups of five or more dice when the unit remained Stationary. Mag-rifles already gain a
  shot for standing still (Heavy (FP)), so a Grenadier line that stops moving hits like a Legion's.
- **The hardsuits hold the line.** The Holds' mining exosuits became their heavy infantry: T5, W3, a 2+ save, a
  hydraulic claw and a shoulder missile pod.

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
Harlequin Masque; the Hold adds a Trait of its name. Each gives something and takes something.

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

| Unit | Role | Notes |
| --- | --- | --- |
| Lord-Warden of the Holds | Warlord | 0-1. A Paragon in a command frame: T6 W8, 2+/4++, great claw, twin rotary mag-cannon, missile pod |
| Hold-Marshal | High Command | WS5 BS5 W4, 2+/4++, Officer of the Line (2) |
| Ilse Vantorr, the Grey Widow | High Command | Unique, Aschfeld. A marksman; Grauwacht Infantry within 12" keep Volley Drill after moving (not after Rushing) |
| Line Captain | Command | W3, 3+/5++; leads a Grenadier line |
| Sealwright | Command | Battlesmith (5+), Medic (5+); seal-torch |
| Keeper of Names | Command | Reads the names in the collars. The unit he is part of has Feel No Pain (6+) |
| Oathplate Honour Guard | Retinue | 2+/4++, oath-halberds |
| Grenadier Squad | Troops | 10-20. T3 4+, mag-rifles, Line (1), Sealed Plate, Volley Drill |
| Ash Levy | Troops | 10-30. 5+ save, lasrifles, Line (1), Expendable (1). The Holds' conscripts |
| Stormgrenadiers | Elites | 5-10. 3+ save, WS4 BS4 A2, mag-carbines, Vanguard (1) |
| Oathplate Wardens | Elites | 5-10. W2, 3+/5++, Warden's blades and mag-carbines, Feel No Pain (6+) |
| Ash Pathfinders | Recon | 5-10. Mag-lances, Infiltrate (12), Shrouded (5+) |
| Heavy Weapons Section | Support | 5-10 Grenadiers with mag-repeaters, rail cannons, missile launchers or mortars |
| Hardsuit Lance | Heavy Assault | 3-9. T5 W3 2+, hydraulic claws and missile pods, Bulky (3), Implacable Advance |
| Fire Lance | Support | 3-9 hardsuits with rotary mag-cannons and missile pods |
| Vaulter Hardsuits | Fast Attack | 3-9 jump-frame hardsuits: Antigrav, Deep Strike, T4 W2 3+ |
| Bastion Frame | War Engine | A walker-sized hardsuit: T7 W7 2+/5++, siege claw, twin rotary mag-cannon, missile rack |
| Hold Carrier | Transport | 12 capacity, Light Transport |
| Iron Crawler | Heavy Transport | 22 capacity, Assault Vehicle; carries hardsuits |
| Warden Battle Tank | Armour | Battlecannon turret |
| Breaker Assault Gun | Armour | Casemate heavy rail cannon, Rolling Advance |
| Siege Howitzer | Support | Barrage artillery |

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

Every Mag weapon has the Mag Trait. Core weapons (lasrifles, plasma guns, meltaguns, flamers, missile launchers,
battlecannons) use the core profiles.

## Calibration

To come: the balance sim's value per 100 points against comparable units, then a strong Grauwacht list in the
battle simulator's round robin against the strength lists.
