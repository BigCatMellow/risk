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
| Classic rules vs speed | Classic rules, plus auto set-up, one-tap attacks and a 28-land win |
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
- **One-tap attack** (on by default, switch in the rail): tap a white-ringed enemy and your biggest neighbouring army fights to the end, then moves in. It leaves the bulk behind only when the new land has no enemies and the old one does. Tap your own land first to choose the attacker.
  - Under 50% to win, the ring is dashed and the attack needs a second tap.
  - These taps cannot be undone, so only taps in the sea snap, and map taps pause for 250 ms after a battle.
  - Off: pick, see the odds, roll once or blitz, and choose how many move in.
- **Quick turns** (on by default, switch in the Move step): rivals' moves fly past at about seven battles a second, so you see the war happen in two or three seconds, then get a note of the lands you lost. Rounds with over 20 battles speed up. The skip button jumps straight to your turn. Off: moves play at reading speed.
- **Close up**, choosing an attacker backs off just enough to show every target.
- **Placing** the last army goes straight to attacking, with no confirm. Map and button taps pause for 450 ms so fast placing cannot spill into an attack. Undo stays available until the first battle. Five or more cards must still be traded first.
- **Phase change** ignores taps for 350 ms, so a double tap on the shared button spot cannot skip a phase.
- **Supply lines** (optional mode, off by default; classic rules are unchanged). They exist to remove taps, not add things to manage:
  - The Move step becomes Supply. Tap a back land, then a front land, and the line stands until you change it. One line per starting land, so linking again reroutes. No army counts to choose.
  - Lines run as you end your turn, so new lines act at once and a line cut by rivals can be retaken before the next run.
  - The route is the shortest chain when set and does not reroute itself, so cutting one matters.
  - Rivals play by the same rules, with two lines each at most to keep the map readable. Theirs are drawn thinner, so you can see what to cut.
- **Tap an enemy first** and your strongest neighbour is picked as the attacker.
- **Interrupted:** state saves after every move, mid-turn included.
- Lands and buttons are keyboard operable with names; reduced motion is respected.

Bible rules used: VISUAL-001, COLOR-001, COLOR-002, INT-001, INT-002, INT-003, CONTEXT-001, STATE-002, A11Y-002, A11Y-004, A11Y-009, AI-WORK-004.

## Checked

- Rules tests, and computer-only games to completion at 2 to 6 players.
- Full games tapped through in Chromium at 740×340 and 375×740 with touch; 667×331 with six players; 1280×800.
- At 412×780, one-tap attacks 12 px off a token's centre picked the right land 352 times in 352; at 16 px, 321 in 352. Zoom in for more room.
- **Not checked:** a real iPhone or Android device, a screen reader, independent review.

## Later

The rules engine is separate from the screen and keeps plain JSON state, so factories could be added per land without redrawing the game.

Idea held back until supply lines have been played: lands cut off from your main territory earn no armies.
