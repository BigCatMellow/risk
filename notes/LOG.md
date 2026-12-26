# Log: "a goal to chase"

Times are play.mjs estimates (1.3 s a tap plus watching), so they leave out thinking. Rounds of play are "Play 1, 2, ..."; "R3" means game round 3.

## Baseline simulation (200 games each)
4 normal, 28 lands: median 10 rounds, p90 15, first player 26%. 4 normal, 42 lands: median 17, p90 27. 1 v 1, 42 lands: first player 69%.

## Play 1: untouched game (3 rivals, normal, 28 lands, one-tap)
**Won in R5. 64 taps, 1.8 min.**
- *Bored:* I knew at R3. One stack of 10 walked from North Africa through Brazil, Argentina, Peru, Venezuela and Central America in five taps; everyone keeps 1 army everywhere. R4 and R5 were the same walk elsewhere, seven lands in a row in R5. The last tap was Ontario, a land nobody cares about. 28 is a sum, not a place. No rival did anything about 23 lands out of 28.
- *Confused:* R1 cost me 6 lands of 15 (Ontario, Argentina, "and 4 more") and I had no idea which mattered. "4 cards" never says which cards, so "no set yet" is unreadable. It just happened to say Trade in R5.
- *Annoyed:* Done attacking, then Move, then End turn. Three steps to say "I'm finished". To place 5 and 12 I tapped Western US five times. Moving 2 armies from Madagascar cost 3 taps.
- *Exciting:* only the 42% shot at Ukraine for all of Europe. It had one place and one prize. That is what the goal should feel like.

### Changed after play 1: crowns
- Everyone starts with one crown land (two each in 1 v 1), dealt as far apart as possible, with 5 armies. **Each crown you hold as your turn begins scores 1. First to 10 wins.** Replaces the 28/42 land goal and its set-up choice. Rivals plan marches to crowns, guard their own, and gang up on whoever is about to win.
- *Thrown away before play:* "hold 3 crowns as your turn begins". Simulated 4 players: median **19** rounds, p90 33, and **13 last stands a game with 93% foiled**. Three rivals always break one leader, so it never ends. Points only go up, so 40 crown-points' worth of rounds is a hard ceiling: 4 players median 11, p90 15, longest 19.
- *Rejected on paper:* secret missions (reading, and wins nobody saw coming), own-two-continents (South America plus Australia is always the answer).

## Play 2: crowns scored at the start of your turn
**Won in R10. 72 taps, 2.1 min.**
- *Exciting:* far more than play 1. The map had four places that mattered and I could read it at a glance. At 9 points I lost Western US with 10 armies on it. Blue went 6, 8, 9; Green 3, 5. It was 9 v 9 v 5 when a +20 card trade put me back on two crowns. I did not know who would win until the last turn, and I had been down to **2 lands**.
- *Annoyed:* being stuck on 9 for **five turns** (R6 to R10). One player's 3 to 13 armies cannot hold a crown through three rivals' turns, whatever I did. "End turn and hope" also means the win happens while you are watching, not on your tap.
- *Annoyed:* taking Scandinavia from Britain marched the whole garrison off my own crown, leaving 1. I needed the Move step just to put them back.
- *Annoyed:* again Done attacking / End turn every turn, and 6 to 12 taps to split armies between two fronts. "3 cards, no set yet" again.
- *Confused:* rivals left their own crowns with 1 army. Easy pickings, looks stupid.

### Changed after play 2: score when *you* end your turn, and a turn with no phases
1. **Crowns score as your turn ends** (was: as it begins), and the crown that reaches the goal wins on the spot. Now you win with your own tap. Goal 12. Simulated 4 players: median 11 rounds became 7, p90 8, max 10; "about to win" moments per game 5.6 became 1.4, about half of them stopped.
2. **One screen per turn.** Tap your lands and the armies split evenly between them, tap an enemy to fight (tapping an enemy first sends everything there), End turn. Gone: Place/Attack/Move steps, Done attacking, Put all, Undo, hold-to-place, the move-in stepper, Roll once v Blitz, the one-tap switch, the quick-turns switch, goal and mode at set-up.
3. **Armies with no enemy beside them march to the nearest front** when you end your turn. This is what supply lines did for me with no lines to draw, so the optional supply mode went too.
4. **Cards are just a count**: every third brings armies, 5 then 10, 15 for that player. No symbols (never shown anyway), no set hunting, no button. Was a shared 4, 6, 8, 10 scale where the turn order decided who got the big one.
- One-tap attacks out of a crown land leave 3 behind.

## Play 3: one-screen turns, classic dice
**Lost in R7 to Gold, 12 to 11. 37 taps, 1.2 min.**
- *Exciting:* best finish yet. At 8 points with 2 crowns I had 15 armies (10 from cards) and needed both Japan and Madagascar **that turn** to win from behind. China, Mongolia, Japan fell; Madagascar held with 2 left. Gold then took Central America for its 12th. Without that I would have won next turn.
- *Annoyed (dice):* first battle of the game, 7 against 5: **lost 6, killed 0**. The deciding one, 6 against 3 (77%): **lost 5, killed 1**. Two of my seven real battles decided the game and neither was a decision. Exactly the complaint people have about Risk.
- *Confused:* Gold on 9 with 2 crowns could win next turn by grabbing one more. Nothing said so; I only noticed by adding up.
- *Confused:* the "Gold wins" sheet covered the map in the same instant. I had to ask what happened.
- *Annoyed:* 7 armies stuck on Eastern Australia for four turns: crown lands did not send anyone to the front.
- *Liked:* taps halved and I never missed the removed steps. "End turn +2" with crowns on the button is the whole game in one label.

### Changed after play 3: fair dice, and warnings
1. **Every battle is rolled three times and the middle result counts.** Plain dice, same for everyone, odds shown include it. Freak results fade: losing 7 v 5 without killing more than one goes from 1 in 26 to about 1 in 240 (200,000 trials); 8 v 3 fails 2% instead of 9%; near-even fights stay open (7 v 5: 64% to 70%).
   - *Thrown away:* "sure things are sure" (90% becomes certain). A cliff at 89% needs explaining. *Also thrown away:* drawing faces from a shuffled bag, because the odds shown would then be slightly untrue.
2. **Warnings:** "Gold can win by taking one more crown", "Gold wins next turn! Take Japan or Madagascar", score lit up in the list. The winning move stays on screen 1.3 s before the result, which names it.
3. Crown lands send all but 3 to the front. Rivals stop attacking out of their own crowns with nothing left to guard them.
- Going first: this made 1 v 1 worse (88% to the first player in simulation; untouched game 69%). Later players now start with a few extra armies on their crowns: 6 in 1 v 1, 2 a seat with three, 1 a seat otherwise. Now 58% / 34% / 25% / 18% / 17% for 2 to 6 players.

## Play 4: middle-of-three battles, warnings
**Won in R7, 12 to 9, 7, 7. 33 taps, 1.1 min.**
- *Exciting:* 8, 7, 6, 6 after five rounds. In R4 I split 11 armies between Greenland and the Middle East in two taps and took two crowns in three more (+3). Everyone answered and I was back to one. Taking all of Australia on turn one took four taps.
- *Knew who would win:* start of R7: 10 points, one crown held, 15 armies beside another. One tap and it was over. Good ending for me, but the rivals had just let me have it.
- *Dice:* two losses that hurt (Peru 5 v 3, Northwest Territory 9 v 6) but both were fights I knew I could lose. Nothing felt robbed.
- *Annoyed:* "Middle East, East Africa, South Africa" is three taps for one thought: *take that crown*. And I counted steps on the map each turn to see which crown I could reach.
- *Bored:* a little, on turns with 5 armies and no crown within reach: ringed 1-army lands all over that do not matter.
- *Confused:* rivals did not react to me sitting one crown from winning, though the game warns me when they are.

### Changed after play 4: tap the crown you want
1. **Tap any enemy land, near or far.** Your army takes the cheapest road there, fighting each land on the way, a quarter of a second a battle. Crowns you would probably reach this turn light up from anywhere on the map. Under 50% it asks for a second tap and shows the true chance for the *whole* road (worked out exactly and checked against 4,000 played-out runs).
2. Rivals now go for whoever is one crown from winning, as the game already told me to do.

## Play 5: far-off attacks
**Lost in R6: Green 12, then 5, 4, 4. 26 taps, 0.9 min.**
- *Liked:* one tap took Alaska's end of the map or Japan; the lit crowns answer "what can I do this turn?" before I ask. Seeing "Madagascar: 36%" stopped me doing something silly.
- *Bored:* I lost my only crown in R1 and was on 1 or 2 points until R5. Green had 7 and two crowns by then and I **knew it was over two rounds early**. Quick to lose, at least. The rivals had fed Green too: Gold was knocked out.
- *Confused, and a bug:* "Green wins next turn! Take Quebec or Japan or Madagascar." Green had 10 and three crowns: taking one would not have stopped them. I needed two.

### Changed after play 5: catch the leader
1. **Rivals lean towards the crowns of whoever is ahead** (you or each other; nobody while it is a tie). Simulated 4 players, 300 to 400 games: winner was behind at half-time in 45% of games (was 37%), won by 2.9 (was 3.4), same length. First player 26% without any head start, so extra starting armies are now only for 2 and 3 players.
   - *Thrown away:* "taking a crown steals a point". 80% of last stands foiled and longer games (p90 11, max 14) for less drama than option 1. *Thrown away:* first to 15. One or two rounds longer (median 8, p90 10), no closer.
2. The warning counts properly: "Take 2 of Quebec, Japan, Madagascar."

## Play 6: rivals chase the leader
**Won in R7: 12, 11, 10, 4. 23 taps, 0.9 min.** Best game so far.
- *Exciting:* 9, 10, 11 with everyone one turn from winning. "Green wins next turn! Take 2 of Ontario, Argentina." The same two crowns would win it for *me*. One tap on Ontario, one tap on Argentina: the army fought through Western US, Central America, Venezuela and Peru and took Argentina with 2 left. I did not know until the last battle.
- *Exciting:* R5, three different crowns lit up for my 10 armies. A real choice (hurt Green, hurt Blue, or safest), asked in one glance.
- *Annoyed:* **my crown was taken before my first turn.** I was dealt last place and started on 0 with nothing. No fault of mine and bad manners from a game.
- *Bug:* the winning note said "Took Peru", the land before the winning one.
- *Bug:* attacking out of a crown with 3 left moved 2 of them, so "3 stay on guard" was not always true. (Fixed mid-game.)

### Changed after play 6: small
1. **Crown lands start with 7 armies, not 5** (moved from the owner's other lands). Crowns lost before their owner's first turn, 4 players, 300 simulated games: 0.30 a game became 0.00. Length, closeness and seat balance unchanged. 8 and 9 made going first in 1 v 1 worse (62%, 68%).
2. Both bugs above.

## Play 7: last check
**Won in R7: 12, 10, 8, 4. 23 taps, about 0.8 min.**
- *Exciting:* two crowns and 8 points at R5, and by my next turn I had **no crown at all**. Being ahead paints a target on you, and it felt earned rather than unfair. Ontario changed hands five times.
- *Knew who would win:* at the start of R7, with 16 armies and any one crown to take. One turn of certainty, one tap long.
- *Liked:* all of Africa on turn one from 4 taps; that is a plan the 3-army start allows if you look for it.
- *Bored:* nothing worth a change. Holding a crown for a full round is still rare in the middle of the map, so a turn is mostly "take the best crown", less "defend mine".
- Changed: menu text (names the dice rule and far-off attacks), and the first two rounds keep the placing hint under the news. Also checked: reload in mid-turn, being knocked out, watching the rest, six players, upright. Stopping here.
