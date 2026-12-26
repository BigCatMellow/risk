# Risk

Classic Risk against the computer, in the browser. Built for a phone held sideways.

## Play

Open `index.html` through any web server (`npm start`, then <http://localhost:8080>).
No build step. GitHub Pages works as is.

`npm install && npm run build` packs everything into one file, `dist/risk.html`.

## Rules used

- 42 lands, 2 to 6 players, lands dealt at random, starting armies spread for you.
- Each turn: place armies, attack, one move along linked lands.
- Armies per turn: lands ÷ 3 (minimum 3) plus continent bonuses.
- 3 v 2 dice, defender wins ties. Blitz rolls until the land falls or you have one army left. One-tap attack does this from your biggest army next door, then moves in.
- Take a land to earn one card. Sets pay 4, 6, 8, 10, 12, 15, then +5 each. +2 armies if a card shows your land.
- Supply lines (optional, chosen at set-up) replace the one move. Link a land to another through your own unbroken chain. Every time you end your turn, spare armies travel to the far end. Stops with an enemy beside them keep their garrison. If a rival takes a land on the line, armies wait at the last land before the break. Losing the first land ends the line.
- Win by holding 28 lands (quick) or all 42.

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

Design decisions: [docs/DESIGN.md](docs/DESIGN.md).

## Credits

Map from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Barlow Condensed, SIL Open Font License (`fonts/OFL.txt`).
