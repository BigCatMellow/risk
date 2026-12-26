# Risk design brief

Follows the compact brief from the [AI Design Bible](https://github.com/BigCatMellow/Pilot_Projects/tree/main/ai-design-bible).
Worked method-only under [MAPSL](https://github.com/BigCatMellow/MAPSL).

## Product truth

This game helps **one person on a phone** play **a full game of Risk in short sittings** by letting them **see the whole board and act with one thumb**.

- Platform: phone in landscape first; desktop works.
- Essential: who owns what, how many armies, whose turn, what I can tap.
- Secondary: income breakdown, card count, odds.
- Not in scope now: online play, factories, sound.

| Tension | Choice |
| --- | --- |
| True geography vs tappable lands | A real map (Natural Earth 1:10m coasts, lakes and borders, Miller projection) with gentle magnifiers over Europe, the East Indies, Central America and Japan. Touch does not rely on land size: each army token owns up to 20 px around it |
| Classic rules vs speed | Crowns to hold instead of a land count, one screen per turn, one-tap attacks. Dice, continents, cards and borders stay |
| Showing everything vs clean map | Map holds only colour, army count and continent bonus. Words go in the rail |

## Visual direction

A flat board-game map: bold player colours on a deep sea, with chunky army tokens.

- **Signature:** each player has a colour *and* a token shape, so ownership never depends on colour alone.
- Tokens carry the target mark, not the coast: outlining a real coastline is noise. Tokens for small islands sit just offshore.
- White is only for selection and targets. The filled button in your colour is the one main action.
- Whole map by default. Pinch, drag or the magnifier gets you close; rivals' turns return to the whole map.
- One type family, Barlow Condensed: narrow enough for the rail, clear digits.
- Avoid: cards in cards, glass, gradients, badges for decoration, pop-ups during play.

## Behaviour contracts

- **Upright phone or rotation lock:** the board turns itself sideways.
- **Taps** choose on release. A near miss snaps to the closest land shape that can be used (35 px). On the whole map, slide to adjust before lifting.
- **Goal (Crowns):** crowns mark the few lands that matter. Points only go up, so a game always ends. You choose 12, 20 or 30 points at set-up: about 7, 11 or 16 rounds with 4 players in simulation. 20 is the default, because 12 was fun but over too soon in real play. Winning by a captured crown is immediate. The rail warns about every rival who can win and says what to take.
- **A turn is one screen.** Tap your lands and this turn's armies split evenly between them; tap one again to drop it; the first battle fixes them. Tap an enemy without placing and every army joins that attack.
- **Who attacks:** a land you just armed and the army pushing on from it, else one that is not a crown if it should win, else your biggest next door. Tap your own land first to choose.
- **One-tap attack:** a white ring means you will probably win. A dashed ring means under 50%, and needs a second tap, with the chance shown for the whole road. Crowns within reach light up from anywhere on the map.
- Attacks cannot be undone, so only taps in the sea snap, and map taps pause for 250 ms after a battle.
- **Middle of three:** each battle is rolled three times and the middle result counts. Same for everyone. Freak results fade, near-even fights stay open.
- **End turn** shows the points it will score, or that it wins. Armies with no enemy beside them march to the front; crown lands keep 3. This replaces the Move step and drawn supply lines.
- **Rivals' turns** fly past at about seven battles a second. The skip button jumps to your turn. The winning move stays on screen before the result covers it.
- **Rivals lean towards the leader's crowns**, whoever that is.
- With 2 or 3 players, later players start with a few more armies on their crowns to even out going first.
- **Interrupted:** state saves after every move, mid-turn included.
- Lands and buttons are keyboard operable with names; reduced motion is respected.

Bible rules used: VISUAL-001, COLOR-001, COLOR-002, INT-001, INT-002, INT-003, CONTEXT-001, STATE-002, A11Y-002, A11Y-004, A11Y-009, AI-WORK-004.

## Conquest, the deep game

Asked for on 26 December 2026: Risk as a deep strategy game where choices matter and recklessness can, *sometimes*, bring you down, at the same pace. Crowns is unchanged beside it.

- **Overreach is a gamble, not a crime.** New ground defends with one die for a round, and you win only by still holding enough lands when your turn comes back.
- **Shape matters.** Only joined lands pay, so cutting a rival in two is a real move and a scattered grab earns nothing.
- **Waiting is a choice.** Cards pay more the longer you hold them, but whoever knocks you out takes them.
- **No choice blocks you.** Armies all move in unless you leave some behind; the move is optional. One tap still attacks.
- **Ends:** the lands needed fall by one a round after a while.
- Odds show under each target once you choose who attacks. A white die marks new ground; faded land is cut off.

Simulated with 3 normal rivals, one of each temper, hold 28: about 12 rounds. Over 1,000 games each, careful play won 31% and reckless play 22%, where 25% is par. With a single rival the two are about even, as there is nobody to punish you while you are stretched.

Tried and left out: cut-off armies starving and card values that grow all game (no gain in either), and rivals that weigh every risk (games never ended).

## Strategy, the planning game

James loved Conquest but felt it still rewarded aggression over strategy. Conquest stays; Strategy is a separate game.

- **Why Conquest favours aggression:** one big army always rolls three dice, may attack without end, and every land taken helps. So Strategy changes those three things.
- **Position beats size.** Attack dice come from how many of your lands touch the target. You surround first, then strike.
- **Three orders.** An attack costs the move or the army you could have had instead.
- **Points for leading continents,** counted when your turn comes back. Holding on pays every round; a raid that is thrown back pays nothing.
- **Armies are scarce,** because continents pay points and not armies. Losses last.
- Odds show under each target. A white die marks a land that defends with one die.

Simulated, one seat trying each style against a bold, a steady and a careful rival, first to 160, 1,000 games each (par 25%): steady and careful won 22%, rushing 11%, never attacking 13%. The rest of the wins went to the rivals, who plan too. Median 15 rounds. Rushing is not punished against a single rival, nor against Easy rivals.

Tried and left out: a falling number of lands to hold (sitting still won 30%), a growing bonus for long leads, three defence dice, and two armies per saved order (each made rushing no worse or the board too still).

## How these rules were chosen

Four designers each played and reworked their own copy from a different idea, then two fresh judges played all four without notes. Both put Crowns first. See [playtest](playtest/README.md).

## Checked

- Rules tests, and computer-only games to completion at 2 to 6 players.
- Full games tapped through in Chromium at 915×340 with touch (see `docs/playtest`); set-up, menu and a turn viewed at 412×780 and with six players.
- Measured on the version before crowns, not repeated: at 412×780, one-tap attacks 12 px off a token's centre picked the right land 352 times in 352; at 16 px, 321 in 352. Zoom in for more room.
- **Not checked:** a real iPhone or Android device, a screen reader, independent review.

## Later

The rules engine is separate from the screen and keeps plain JSON state, so factories could be added per land without redrawing the game.
