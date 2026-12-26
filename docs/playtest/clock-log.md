# Lab log: version A, "the clock"

## Round 1: untouched game (3 rivals, normal, 28 lands, classic)
Won in round 9. 86 taps, est. 2.5 min (play.mjs counts taps and watching, not thinking).

**Annoyed**
- India: my 11 attacked 3 and I lost 10, killing 1. Two turns earlier China: 4 attacked 1 and all died. Both possible with real dice, both feel like cheating, and each one ate a whole turn's plan. This was the worst thing in the game.
- After the last battle: "Done attacking", then "End turn", usually with a Move step I had no use for. When I did use it, it was the obvious move (stranded army to the front): three taps for no decision.
- "2 cards, no set yet", four turns running. Never a choice, just waiting for symbols.
- Setup has four rows. I changed none.
- Rail toggles for one-tap and quick turns sit there every turn. Never touched.
- **Bug:** the winning tap also pressed whatever button appeared under the finger on the result sheet, so "You win" closed itself before I saw it.

**Bored:** rounds 3 to 6, 3 armies a turn, take a land, lose two.

**Exciting:** Round 9. Blue had 24 of 28 and I had 13. A card set paid +25, I placed 33 armies on three fronts and took 15 lands to win on that turn. I only knew who would win about five taps from the end. Great, but Blue could do nothing about it, and had Blue drawn that set I could have done nothing either.

**Ends?** Simulated median 10 rounds, p90 15 (4 players); all-lands games p90 27, easy rivals often never finish. The tail is the problem.

## Round 2: median dice + a goal that falls + a one-button turn, unlimited attacks
Changes before playing:
- **Tested the obvious clock first and dropped it.** "8 rounds, most lands wins" (simulated, 300 games, 4 players): whoever moves last wins 45%, whoever moves first 10%. The last-turn grab is not a tactic, it is the whole game. With 2 or 3 players 76 to 96% of results were already settled a round early.
- **Clock is now a falling goal.** Hold the goal (starts at 22 of 42 for 4 players) *when your turn begins*. Falls by one every round. A last-turn grab must survive every rival's answer.
- **Dice:** every battle is rolled out three times and the middle result counts.
- **Turn:** first tap on a land puts all armies there; tap more lands to share. Move step gone: armies with no enemy beside them march to the nearest front by themselves. One button, End turn. Symbols, sets and trade button gone: three cards pay out by themselves.
- Odds shown as a white ring that fills up. Set-up is one row.

Lost to Gold (20 lands, goal 10) in round 13. 112 taps, est. 3.8 min.

**Exciting:** "Green wins next. Take 3 lands off them!" in round 3. Best moment in either game: I knew exactly what I had to do and who I was fighting. It worked twice.
**Broken:** lands mean nothing. By round 4 nearly every land held 1 army. In round 7 I ended a turn on 25 lands and started the next with 14. In round 10 I took 20 lands with 41 armies, held 32, and lost 23 of them before my next turn. Defence is impossible, so every plan is noise. Kinder dice made this worse: a stack rolls through 1s for free.
**Annoying:** 23 taps in one turn. Three-card sets paid +35 by round 10.
**Good:** the odds ring; place in one tap; not once missed the Move step. No dice result made me angry.
**When I knew:** the very end, but only because it was noise. The lead went You, Green, Gold in the last four rounds.

## Round 3: falling goal + three attacks a turn + slower card pay
**Why three attacks:** round 2's floods. Simulated: with no limit the last seat won 41% of 4-player games; with 3 attacks the seats win 21/23/27/29%, and I no longer needed to hand out unequal starting armies. The third attack ends the turn by itself. Card sets pay 4, 6, 8... per player instead of one shared, exploding price.

Lost to Blue in round 9. 37 taps, est. 1.0 min plus thinking. I had 13 lands; Blue won with 10.

**Exciting:** real choices on every turn at last. "Three attacks, Africa needs exactly three" (took it, lost Madagascar by one roll). Twice I had to spend the turn pulling Green under the goal and had exactly enough attacks to do it: best turns so far.
**Good:** four or five taps a turn. Stacks of 5 to 12 mean something, borders hold.
**Bad ending:** by round 8 the goal was 10 or 11, everyone was near it, and whoever's turn came first won. Blue won with *fewer lands than me*. Simulated the same: the leader one round before the end won only 27 to 30%, barely above a coin toss for four. The clock ended the game but did not decide it.
**Confusing:** the goal on screen was one higher than what rivals were tested on (my bug, fixed).
**Bad middle:** nothing in rounds 1 to 6 had any lasting effect. All that mattered was the last lap.
**Tried for the ending, by simulation (300 games, 4 players), before touching the screen:**

| Finish | rounds median / p90 / max | leader one round before the end wins | one good player among careless ones wins |
| --- | --- | --- | --- |
| Falling goal | 8 / 9 / 10 | 40% | 57% |
| Star for starting your turn with most lands, 3 stars win | 17 / 43 / 87 | 75% | 64% |
| **A point per land as your turn begins, first to 100** | 10 / 11 / 12 | 62% | 62% |

Stars drag because rivals can always block the last one. Points never go down, so the end always comes, the middle counts, and a last-turn grab must survive a round to be worth anything. Taking points into round 4.

## Round 4: a point per land each turn, first to 100
Lost to Green in round 11: 113, Gold 97, me 84, Blue 83. 45 taps, est. 1.5 min plus thinking.

**Good:** the race panel is the clearest screen so far. Halfway I was last-but-one (56 v 69 and 64), two turns later it was 75, 84, 85: a real race. Ends when it says it will.
**Bad:** the last two rounds were dead. Green reached 99, so no move of mine could matter. A land more or less is 1 point in 100, so the big plays stop paying near the end. "Take 1 land off them" when another rival needs only 1 point is useless advice.
**Bad:** continents did nothing for the score, so the best play was always three cheap 1-army lands, anywhere. That is not Risk.
**Next:** score the *armies you earn* (lands / 3 + continents) instead of lands. One number does both jobs, 3 to 12 a turn, and breaking one continent takes 5 off a rival at a stroke. Simulated (300 games, 4 players, first to 40): median 9, p90 11, seats 25/25/25/25%, good player among careless ones 71% (up from 62%), leader one round before the end 47% (62% before: less foregone). With no attack limit skill drops to 61% and seats stay fair, so three attacks stays.
**Tried and dropped:** counting card armies as points too. First seat 34%, last 20%.

## Round 5: points are the armies you earn, first to 40, three attacks
Won in round 8, 44 to 37, 21, 21. 33 taps, est. 1.1 min plus thinking. (Real play adds thinking: call it 5 to 8 minutes.)

**Exciting:** the last three rounds were the best Risk I have had here. Holding all Asia put me on +14; rivals broke it at Middle East the same round. At 38 points I began a turn reading "Green wins next. Break a continent!" and took Egypt to knock 3 off them. It was a choice between scoring and stopping, on named places on the map.
**Good:** holding Australia behind Siam from round 3 paid all game. Territory finally means something. Nothing in the turn felt like admin.
**When I knew:** the start of the last turn. Before that Green could have won.
**Annoying:** the warning said "Break South America", which I could not reach, when Africa was next door. (Fixed: it names one you can reach.)
**Weak:** Blue and Gold never got past +3 and were scenery. They pick cheap lands rather than continents.
**Changed next:** taught rivals to plan their three attacks towards what now scores (see below).
Rivals now look ahead over their three attacks, value whole continents by how well the gates are held, and stop anyone about to win. One new rival among three old ones wins 33% (1,000 games; 25% is par). No hidden help: same rules, same dice.

## Round 6: the same rules against rivals that plan
Lost to Gold in round 9: 40, Blue 32, me 27, Green 24. 39 taps, est. 1.3 min plus thinking.

**Good:** rivals now hit where it hurts: North Africa twice, the turn after I completed Africa. I stopped to think about guarding a gate instead of grabbing a third land. The three-roll line ("✕ ✕ 0") made a lost 60% attack easy to accept.
**Rough luck:** lost five fights in a row at roughly 45 to 90%. I checked the dice against 1,500 simulated games: of attacks shown at 85%, 86% won; at 72%, 71%. True, just unlucky. My own fault for taking coin-flips; the computer rarely does.
**Bad:** 4 lands and 11 lands both score 3. For five turns nothing I took changed my score unless it finished a continent, and rivals broke those. Slow middle, and no way back.
**Bad:** last turn: "Gold wins next" with nothing I could do, as Gold needed 3 and everyone always gets 3.
**Changed:** 1 army for every *2* lands (still at least 3), first to 50. Every second land now shows on the score, armies are plentiful enough to guard gates, and a rival near the line can be cut down land by land.

## Final check: 1 army per 2 lands, first to 50
**3 rivals:** lost to Green in round 10: 56, me 43, Gold 39, Blue 29. 44 taps, est. 1.5 min plus thinking. I led 27 to 21 after five rounds, Green passed me by holding Africa and Australia. At 42 points it was due to win; I put 13 armies against 14 in North Africa, won, and the other two rivals took what was left to stop it: it began its turn on 49. It won a round later. Best finish of any version, in a game I lost.
- Weak: that last round. At 49 with a guaranteed 3, nobody could stop Green. One turn, five taps at most.
- Weak: I lost four or five lands a round while I led. Simulated, players lose 24% of their lands between turns (36% with no attack limit) and hold on to a finished continent 37% of the time. Defence is hard, but a guarded gate is worth it.
- The advice "Break Africa and Australia" was wrong (three lands with one in Africa was enough). It now works out the least you must do.
**1 rival:** lost in round 5, 40 plus 19 a turn against my 35. Whoever snowballs first wins and a longer target made that worse (first player 71% at 80 points). Removed: choose 2 to 5 rivals.
