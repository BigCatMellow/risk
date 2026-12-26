# Risk

Classic Risk against the computer, in the browser. Built for a phone held sideways.

## Play

Open `index.html` through any web server (`npm start`, then <http://localhost:8080>).
No build step. GitHub Pages works as is.

`npm install && npm run build` packs everything into one file, `dist/risk.html`.

## Rules used

- 42 lands, 2 to 6 players, lands dealt at random, starting armies spread for you.
- Everyone starts with one crown land (two each with 2 players). Each crown you hold when you end your turn scores 1. First to 12, 20 or 30 (you choose) wins, at once if a captured crown gets you there.
- Each turn: tap your lands to share out your armies, tap enemies to attack, end the turn. Armies with no enemy beside them then march to the nearest front.
- Armies per turn: lands ÷ 3 (minimum 3), continent bonuses, and 5 for every third card. Take a land to earn one card a turn.
- 3 v 2 dice, defender wins ties, fought until the land falls or you have one army left. Every battle is rolled three times and the middle result counts, for every player. The odds shown include this.
- Tap a far-off enemy land and your army fights its way there. Three armies stay to guard a crown land they leave.

The game saves after every move and resumes when reopened.

## Code

| File | Job |
| --- | --- |
| `src/world.js` | Lands, continents, borders |
| `src/engine.js` | Rules. Plain JSON state, no DOM |
| `src/ai.js` | Computer players, using the same moves as you |
| `src/map-view.js` | Draws the map, reads taps |
| `src/main.js` | Turn flow, side rail, menus |
| `src/fresh.js` | Picks up new releases on phones that kept old files |
| `src/map-data.js` | Generated shapes (`npm run build:map`) |

`npm test` checks the rules. `npm run simulate` plays computer-only games to check balance and length.

Design decisions: [docs/DESIGN.md](docs/DESIGN.md). How it was made and what we learned: [retrospective](retrospective/README.md).

## Credits

Map from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Barlow Condensed, SIL Open Font License (`fonts/OFL.txt`).
