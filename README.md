# Risk

Classic Risk against the computer, in the browser. Built for a phone held sideways.

## Play

Open `index.html` through any web server (`npm start`, then <http://localhost:8080>).
No build step. GitHub Pages works as is.

`npm install && npm run build` packs everything into one file, `dist/risk.html`.

## Three games

Pick one at set-up. **Crowns** is quick, **Conquest** rewards bold sweeps you can still hold, **Strategy** rewards planning.

## Crowns

- 42 lands, 2 to 6 players, lands dealt at random, starting armies spread for you.
- Everyone starts with one crown land (two each with 2 players). Each crown you hold when you end your turn scores 1. First to 12, 20 or 30 (you choose) wins, at once if a captured crown gets you there.
- Each turn: tap your lands to share out your armies, tap enemies to attack, end the turn. Armies with no enemy beside them then march to the nearest front.
- Armies per turn: lands ÷ 3 (minimum 3), continent bonuses, and 5 for every third card. Take a land to earn one card a turn.
- 3 v 2 dice, defender wins ties, fought until the land falls or you have one army left. Every battle is rolled three times and the middle result counts, for every player. The odds shown include this.
- Tap a far-off enemy land and your army fights its way there. Three armies stay to guard a crown land they leave.

## Conquest

- **Win** by holding 24, 28 or 34 lands (you choose) when your turn *starts*, so rivals get a round to break you. After round 6, 10 or 14 that number falls by one a round, so games end.
- Everyone starts in a stretch of neighbouring lands.
- **New ground is weak:** a land just taken defends with one die until its owner's next turn.
- **Supply:** only your biggest group of joined lands counts for armies. Cut-off lands are faded.
- **Cards:** take a land, earn one. Cash 3 for 6 armies, 4 for 10 or 5 for 15; a hand of 5 is cashed as your turn starts. Knock a rival out and you take their cards.
- After a win, choose how many armies stay behind. Attacks are next door only.
- One move a turn between joined lands, after attacking. Nothing marches by itself.
- Rivals are bold, steady or careful (see the menu).
- Dice, middle of three, and continents work as in Crowns.

## Strategy

- **Score** as your turn *starts*: each continent where you have the most lands pays its number, double if you hold all of it. A tie pays nobody. First to 120, 160 or 200 wins.
- **Three orders a turn**, each an attack or a move between joined lands. Each one saved brings an army next turn.
- **Your dice come from position:** one for each of your lands touching the target, up to 3. The defender rolls 2, or 1 if none of their lands touch it (white die).
- **Armies are scarce:** 1 for every 3 lands in your biggest joined group. Continents pay points, not armies. No cards.
- Home regions, leaving armies behind and the rivals' tempers work as in Conquest.

The game saves after every move and resumes when reopened.

## Code

| File | Job |
| --- | --- |
| `src/world.js` | Lands, continents, borders |
| `src/engine.js` | Rules. Plain JSON state, no DOM |
| `src/ai.js` | Computer players for Crowns, using the same moves as you |
| `src/ai-conquest.js` | Computer players for Conquest |
| `src/ai-strategy.js` | Computer players for Strategy |
| `src/map-view.js` | Draws the map, reads taps |
| `src/main.js` | Turn flow, side rail, menus |
| `src/fresh.js` | Picks up new releases on phones that kept old files |
| `src/map-data.js` | Generated shapes (`npm run build:map`) |

`npm test` checks the rules. `npm run simulate` plays computer-only games to check balance and length; `npm run simulate -- 300 conquest` or `strategy` does it for the others.

Design decisions: [docs/DESIGN.md](docs/DESIGN.md). How it was made and what we learned: [retrospective](retrospective/README.md).

## Credits

Map from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Barlow Condensed, SIL Open Font License (`fonts/OFL.txt`).
