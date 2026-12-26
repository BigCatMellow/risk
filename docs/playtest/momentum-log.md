# Play log: "momentum" version

## Round 1: untouched game (3 normal rivals, 28 lands, classic move)
**Won, round 12. 167 taps, 69 s watching, est. 4.8 min.**

Bored / annoyed
- Rounds 2 to 9 did not matter. I took all of North America in round 3 and lost the bonus before it paid. In round 7 I went from 8 to 16 lands, and by my next turn I had 6. Everyone's land is a carpet of 1s, so rivals sweep through anything. Nothing could be defended, so there was nothing to plan.
- Cards decided everything. I held 4 cards with "no set yet" twice. Then a set paid +30 when my normal income was 5, and the next one +45. From that second I knew I would win, whatever I had done before.
- Dice: 4 v 2 "Lost 3, killed 0". 5 v 2 "Lost 4, killed 0". 10 v 4, my whole army, "Lost 9, killed 2". The dice were honest, but one tap burned everything down to 1 with no chance to stop. That feels crooked.
- Move step: "Done attacking", from, to, "Move N, end turn". Four taps nearly every turn, always the same idea: send the idle stack to the front.
- Placing: tap, then "Put all". I split armies only on the two huge turns.
- Never touched: one-tap switch, quick turns switch, zoom.

Exciting
- The round 11 sweep: 35 armies, one tap per land, ran out at 26 of 28. Then two 42% gambles, both lost, and I dropped back to 12 lands. The big run is the best thing here.

Changed
1. **One-tap turns.** Tapping an enemy puts your new armies next door and attacks. Tapping your own land places everything; hold to split. The Move step is gone: spare armies with no enemy beside them march to the nearest front by themselves (a self-running supply line). Dropped with it: supply line mode, one-tap switch, quick turns switch, skip button, roll once, "move in how many", the 42-land goal and the one-opponent game (21 lands each and 28 to win was over in 3 rounds).
2. **Stars replace cards.** One star per turn in which you take a land. Three stars always pay, and your own pay-out climbs 5, 10, 15. No sets, no waiting for the right symbol, no shared pot that jumps to whoever trades next.
3. **Battles stop when the odds turn.** A one-tap attack fights on only while it is 50% or better. Real dice, nothing hidden. A dashed ring is a gamble to the last army.
Also: the result screen shows your kills beside what average luck would give.

## Round 2: one-tap turns, stars, stopping battles
**Won, about round 11 (I tapped through the result card). 95 taps, 57 s watching, est. 3.0 min.**

Good
- Turns are quick and I always knew my next pay-out. Knocking out Green (18 star armies, one tap per land, nine lands) paid 20 more from their stars and turned straight into the winning run.
- Ran to 27 of 28 with one army left over, then a 42% gamble on Indonesia won it. Best moment of either game.
- Marching home armies by themselves: never missed the Move step once.

Bad
- Dice: 12 v 2 in South Africa, "Lost 10, killed 0". About 1 in 500, and it happened to a real turn I had planned. 6 v 2 lost 5 for 1 later. Stopping early did not help, because the odds still looked fine all the way down. This is what people mean by unfair dice.
- Tapping an enemy threw all 27 new armies into a fight that 9 old ones could have won. I made that mistake on my second big turn. Same slip with a half-finished split earlier. Saving that tap is not worth it.
- I could not see rivals' stars, so Gold going to 21 lands was a surprise.
- Land still changes hands 6 to 8 at a time. I lost North America the round after taking it, again. Fifty-two fronts on a scattered board, and nowhere is "home".

Changed (after round 2)
1. **Dice from a bag.** Each side draws from its own bag with two of every number, 1 to 6, refilled when empty, fresh for every battle. Same average as normal dice (attacker loses 0.89 per 3 v 2 roll, was 0.92) but a third less spread over five rolls (1.19 against 1.80), and losing ten out of ten cannot happen. Odds in `src/odds.js` are played out with these dice, so they are true. Tried one set of 1 to 6 instead of two: 20 v 20 became 87% for the attacker, too strong.
2. **Home regions.** Everyone starts with one stretch of neighbouring lands, homes far apart.
3. Placing comes first again (one tap for all). Rivals' stars show beside their land count.
Dropped: the luck line on the result screen (bag dice are always close to average, so it said nothing).

## Round 3: bag dice, home regions
**Won, round 5. 45 taps, 25 s watching, est. 1.4 min.**

Good
- The board finally reads like a map of empires. From the first look I knew my plan: close off North America, then go south. I held it, was paid for it, and lost one land at a time instead of eight.
- Blue broke into my west coast from Africa in one run. That stung, and it was my fault for leaving 2 in Brazil.

Bad
- Over too soon. Round 4's pay-out (22) was enough to win from 17 lands. I knew at that moment.
- Stopping when the odds turn fights the bag. 7 v 3 lost four, then pulled back, just when only good numbers were left. Two half-finished battles in one turn felt feeble. Removed after this turn: a battle goes to the end, and the ring now turns dashed under 60%.
- In the simulator the first knock-out came in round 4 (median, 4 players). Out before you have played.
- The result card covered the map at the best moment.

Changed (after round 3)
1. **A conquering army leaves two behind** (was one). This was the big one. Over 200 simulated games, knock-outs by round 4 fell from 0.56 a game to 0.11, lands taken per turn from 5.1 to 3.3, and the median game went from 7 to 12 rounds. Bigger starting armies did the opposite of what I expected: more sweeping, not less.
2. **Stars pay 10, 20, 30** (was 5, 10, 15), to make sure the longer game still closes: 10 rounds median, p90 15 (was 12 and 21).
3. The game ends on the board: the rail says who won and the winner's lands jump. No card.
4. Easy rivals never finished among themselves (43% of games unfinished after 200 rounds). They now attack carelessly instead of rarely: median 10, p90 16.
Also tried: winning at 24 or 26 lands. Shorter, but the last push from about 20 is the best part, so 28 stays.

## Round 4: garrisons of two, stars paying 10, 20, 30
**Lost, round 14 (Green took 28). 93 taps, 60 s watching, est. 3.0 min.**

Good
- Garrisons work. Rounds 1 to 5 were slow border pushing, lands changed hands one or two at a time.
- Knocking out Blue while on 8 lands, then a 36-army turn that ran from 13 to 25 lands. Best single turn so far.

Bad, and this is the big one
- Stars make a ferris wheel. I held 26 lands at the end of a turn **twice** and dropped to 13, then to 9, before I moved again. Gold was down to 2 lands with three stars and was back at 13 lands one turn later. Nobody can close, because the leader is always followed by two players whose stars come due. Green won because its turn came one seat before my +50. It felt like a lottery on whose pay-day falls last.
- Between pay-days I had 3 armies: one attack, end turn. Three dull turns for one huge one.
- The pay-out was my own idea of "momentum". It is the opposite: it rewards waiting, and rescues whoever is behind.

Changed (after round 4)
1. **Stars are gone. Every land you take pays 2 armies next turn.** That is the momentum: a good turn feeds the next one, no waiting, nothing to collect. A player who had reached 22 lands went on to win 74% of simulated games, up from 52% with stars.
2. The scoreboard shows each player's next pay ("24 +29"), and your own "Next turn +15" ticks up with every land you take.
3. Rivals go for a leader who is within 6 lands of winning.
Tried and dropped: everyone gets one more army each round (bigger swings, 48%); "start your turn holding 21 lands" instead of reaching a total (sounded great, but the table drags the leader down forever: p90 25 rounds, up to 47 with growing armies); 1 army per land instead of 2 (calmer, but p90 21 to 25).

## Round 5: spoils, first to 26
**Lost, round 8 (Gold 26). 59 taps, 37 s watching, est. 1.9 min.**

Good
- Every turn had something to do, never a 3-army turn after the first. Watching "Next turn +23" climb is the best feedback in the game so far.
- Round 4: Gold on 21 lands with +31 coming. I spent 15 armies cutting through three of its continents and won two 36% gambles, 15 to 20 lands. A real race, readable straight off the scoreboard.

Bad
- After round 5 I knew Gold would win, but it then sat on 23, 24, 25 lands for three more rounds. That is the mop-up again.
- Green began round 1 owning nearly all of North America and was paid +13 straight away.
- "Lost Great Britain and 5 more" while the news that mattered was that Gold needed 2 more lands.

Changed (after round 5)
1. First to **24** (was 26).
2. Fairer deals: nobody starts with a big continent, and each player gets one extra army for every player who moves before them. Wins by turn order over 600 games of 4: 157/168/142/133 before, 161/129/140/170 after; with 3 players 253/190/157 before, 213/183/204 after.
3. When a rival is within 5 lands, the message is "Gold needs 5 more lands to win", not what you lost.

## Round 6: first to 24, fairer deals
**Won, round 11. 96 taps, 50 s watching, est. 2.9 min.**

Good
- The best game of the lot. Round 6: "Gold needs 5 more lands to win", 19 lands to my 9, +25 coming. I sent everything through Brazil, Venezuela, Central America and up to Quebec, which broke two continents, and the board stood at 14, 14, 14. It was a choice, not a dice roll, and it saved me.
- Closing off North America in round 11 and being paid for it was what won.
- No dice complaint all game, in about 50 battles.

Bad
- Rounds 7 to 10 went 13, 18, 15, 20, 17, 21, 17. I took six and lost four each time. Two strong rivals cancel you out. Tense, but a round or two too long.
- Nothing special happens when you knock a rival out. In classic Risk that is a jackpot.

Changed (after round 6)
1. **Knocking a rival out pays 10 armies next turn.** 400 simulated games of 4: p90 15 to 13 rounds, no extra runaway.
2. **A smarter choice of attacker.** The army that just moved keeps going, else the smallest one with 95% or better, else the biggest. Before, my 17-army stack in Ukraine wandered off to take Afghanistan (1 army), which 7 in China could have done.
3. Rivals gang up only on a leader within 3 lands of winning (was 6). Three rivals taking seven of my lands in one round was no fun: p90 13 to 11.
4. The "Gold needs N more lands" warning now looks at Gold's pay as well, so it comes in time.
5. Shorter help sheet (the Resume button had fallen off the bottom).

## Check games (changes 2 to 4 were made during the first of these)
**A: won, round 11. 92 taps, 52 s, est. 2.9 min**, partly upright at 412x780. Knocked Blue out with exactly the armies I had, which paid 33 next turn and finished it.
**B: won, round 4. 35 taps, 21 s, est. 1.1 min.** Gold had 18 lands and +32 coming. One stack broke Asia and Australia (six lands), the next turn I split 24 armies into two runs and won with the last one. Great turn, but over before I had settled in. In 400 simulated games of 4, 21% ended by round 4.

Changed: first to **25**, between 24 (too abrupt) and 26 (more mop-up: 4.1 rounds between someone holding 18 lands and the end, against 2.6).

## Check game C: the final version, untouched since the last commit
**Won, round 6. 54 taps, 34 s watching, est. 1.7 min.**
Moved last, down to 8 lands before my first turn, against rivals with +15 and +17 coming. Closed North America twice, lost 8 lands once, then 23 lands with +32 coming and Blue and Gold could not pull me back. The end was clear one round ahead and took five taps. Nothing here I would change before handing over. Left alone: the last seat's rough first round, and rivals that a careful player beats more often than not (I won 7 of 9 games).
