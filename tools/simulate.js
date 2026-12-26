// Plays computer-only games to check balance and length.
//   npm run simulate -- [games]
import { newGame } from '../src/engine.js';
import { aiStep } from '../src/ai.js';

const games = Number(process.argv[2] ?? 200);
function run(levels, goal, seed, supply) {
  const g = newGame({ players: levels.map((level, i) => ({ name: `P${i}`, level })), goal, seed, supply });
  let steps = 0;
  while (g.phase !== 'over' && g.round <= 200) { aiStep(g); steps++; }
  return { g, steps };
}
for (const [label, levels, goal, supply] of [
  ['4 normal, 28 lands', Array(4).fill('normal'), 28],
  ['4 normal, 42 lands', Array(4).fill('normal'), 42],
  ['2 normal, 42 lands', Array(2).fill('normal'), 42],
  ['6 normal, 42 lands', Array(6).fill('normal'), 42],
  ['3 easy, 42 lands', Array(3).fill('easy'), 42],
  ['1 normal v 3 easy, 28 lands', ['normal', 'easy', 'easy', 'easy'], 28],
  ['Supply: 4 normal, 28 lands', Array(4).fill('normal'), 28, true],
  ['Supply: 2 normal, 42 lands', Array(2).fill('normal'), 42, true],
  ['Supply: 6 normal, 42 lands', Array(6).fill('normal'), 42, true],
  ['Supply: 1 normal v 3 easy, 28 lands', ['normal', 'easy', 'easy', 'easy'], 28, true],
]) {
  const wins = levels.map(() => 0);
  const rounds = [];
  let first = 0;
  let stuck = 0;
  for (let s = 0; s < games; s++) {
    const { g } = run(levels, goal, s * 7919, supply);
    if (g.phase !== 'over') { stuck++; continue; }
    wins[g.winner]++;
    if (g.winner === g.first) first++;
    rounds.push(g.round);
  }
  rounds.sort((a, b) => a - b);
  console.log(`${label}: wins ${wins.join('/')}, first-player ${((100 * first) / games).toFixed(0)}%, rounds median ${rounds[rounds.length >> 1]} p90 ${rounds[Math.floor(rounds.length * 0.9)]}, unfinished ${stuck}`);
}
