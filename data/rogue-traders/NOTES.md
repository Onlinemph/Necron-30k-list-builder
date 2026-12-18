# Rogue Traders

The Rogue Trader Lineage army list, read from photos of six printed pages: the army list introduction with the Rogue Trader Detachment, the wargear lists, the Rogue Trader Scion, the Imperial Warrant rule and the Rogue Trader Entourage. The book's title isn't on those pages. Profiles, points and option prices are copied as printed. Every rule and option text is in our own words, never the book's.

The parts are generated once and then kept by hand: `parts/units.json`, `parts/lists.json`, `parts/weapons.json` (one profile, below), `parts/rules.json`, `parts/config.json` and `parts/detachments.json`, plus `modifiers.json` for the Master of Machines upgrade. The army is marked `shared: 'bsdata'`, so the app gives it BSData's weapon, wargear and rules text (the page says the profiles are the Liber books' ones) and the allies menu.

Tags: CONFIRMED is read on the page, INFERRED follows from it without being said, ASSUMPTION is a call where the page leaves room.

## Units

| Unit | Role | Points | Notes |
|---|---|---|---|
| Rogue Trader Scion | Command | 55 | M6 WS4 BS4 W3 A3, 4+/4++, one Imperial Warrant |
| Rogue Trader Primus | High Command | 80 | the Scion's +25 upgrade; WS5 BS5 W4 A4 LD10, 3+/4++, two Warrants, Rare weapons |
| Rogue Trader Entourage | Retinue | 30 | 3 Armsmen, +7 each up to 15 |

Entourage upgrades: Heavy Armsmen +4 a model (3+ save), Master-at-Arms +20 (Sergeant, augury scanner), Duellist +30 (Champion, power weapon), Tech +10 (Battlesmith (2), cognis-signum), Herald +10 (auxilia vexilla), Mystic +30 (Psyker, one Discipline if wanted), melta bombs for the unit +5 a model. Any model may swap its lasrifle: bolter or volkite charger +2, Astartes shotgun free, blast pistol and charnabal sabre free, blast pistol and heavy chainsword or chainaxe +5, bolt pistol and power weapon +10.

Rogue Traders: Psyker +25 with a Discipline, Master of Machines and Battlesmith (2) +20, any number of items from the Wargear and Special Weapons lists, and the laspistol, the sabre or both swapped for one item from the Rogue Trader Weapons list (the Primus also has the Rare list).

## Calls made

The Primus is its own unit. The page prints it as an option that replaces the Scion and makes the unit High Command; a separate 80-point unit is how the builder fills a High Command slot (CONFIRMED price, layout choice).

The Rogue Trader Detachment's seven icons read as High Command, three Command, two Transport and one Retinue. The second Command icon has the starburst ring the rulebook uses for a Prime slot, so that slot is Prime (INFERRED). The Retinue icon is the banner the Entourage page also carries (CONFIRMED).

"Command Choices" in the Warrants means units with the Command Battlefield Role (ASSUMPTION). So a Warrant opens only the three Command slots. The two Transport slots take Rogue Trader units, and the printed list has none, so they stay empty until a later book adds some. Rogue Trader models can still ride any friendly Transport (Welcome in Every Court).

Unlocks: each filled Command slot in the Rogue Trader Detachment unlocks one Auxiliary Detachment and the Primus one Auxiliary or Apex Detachment, whether the detachment is the Primary one or joins another army. A warrant Command unit's detachment holds units of its own army list; a Scion's or the Primus's holds Rogue Trader units or units from the lists that Rogue Trader's own Warrants name (CONFIRMED). The Scion's "additional Auxiliary Detachment" is read as the one its Command slot unlocks, not a second one (ASSUMPTION; the other reading gives each Scion two). The Checks panel pairs each detachment with one unlocking unit, so a detachment can't be claimed twice.

The Warrant of the Legiones Astartes names one of the eighteen Legions. Shattered Legions and Blackshields aren't offered (ASSUMPTION). For the rule that a Rogue Trader Detachment joining another army can't hold units of the Primary Detachment's Faction, every Legion army is the Legiones Astartes Faction, and Solar Auxilia, Imperialis Militia, Mechanicum and Skitarii Conclaves are each their own (ASSUMPTION). That rule covers units in the Rogue Trader Detachment only, as printed, not the Auxiliary Detachments a Rogue Trader's Warrant unlocks.

"Power weapon" in the Rogue Trader Weapons list and the lasrifle swaps becomes a power sword, axe, maul or lance at the printed price, as BSData does for other lists (ASSUMPTION). The Duellist picks one of the four.

The Psyker upgrade's Discipline is one of the six in the Age of Darkness rulebook (Biomancy, Divination, Pyromancy, Telekinesis, Telepathy, Thaumaturgy) at no extra cost, since the page prices only the +25 (ASSUMPTION). The Mystic's Discipline is optional, as printed ("may have").

"All Armsmen may be upgraded to Heavy Armsmen" covers every model still an Armsman after the specialist upgrades, and it's all of them or none (INFERRED).

The Archaeotech pistol uses BSData's Archeotech pistol profile under the printed spelling.

The Rogue Trader Detachment's points don't count toward the Allied Detachment total. The builder doesn't check an allied points limit, so nothing needs changing for that. Welcome in Every Court shows as an army rule; the builder doesn't model joined characters or embarking, so it isn't checked.

Only the Imperial Warrant has a page number (47, from the detachment box's cross-reference).

## Simulator

The battle simulator plays the Rogue Trader units and the units their Warrants bring in, each with its own army list's rules. Rogue Traders join and ride with any friendly unit there (Welcome in Every Court); the AI keeps them out of Legion squads, whose Tactica needs every model to have the Legion's Trait. `sim/lists/rogue-traders/` has lists where every Rogue Trader is a Psyker, and the simulator README has how they scored: the same Salamanders units won 72% under a Crusade Primary Detachment and 34% to 52% under a Psyker court, whatever the Disciplines, and stacking the Rogue Traders in the Entourage made it worse, not better. The coalition lists there take each detachment from a different Legion: one of Terminators from four Legions (Firedrakes, Gorgons, Tyrants, Grave Wardens) scored 71%, level with the best Legion list, because Terminators don't need the Rhinos a Rogue Trader army can't give them. Of the Auxilia and Mechanicum units the other two Warrants reach, only laser-destroyer Rapiers with Lasrifle Sections held their own in a strong list (in place of a Legion's lascannon Heavy Support, 71% against 72%). With the Mechanicum's Taghma rules played, Mechanicum units did no better: only Myrmidon Destructors earned their points.
