// Plays computer-only games to check balance and length.
//   npm run simulate -- [games] [points to win]
//   npm run simulate -- [games] conquest [lands to hold] [last steady round]
//   npm run simulate -- [games] strategy [points to win] [players]
import { newGame, isClosing, crownsOf, landsOf } from '../src/engine.js';
import { aiStep } from '../src/ai.js';
import { TEMPER } from '../src/ai-conquest.js';
import { TEMPER as PLANNER } from '../src/ai-strategy.js';

const games = Number(process.argv[2] ?? 200);
const mode = ['conquest', 'strategy'].find((m) => m === process.argv[3]);
const crowns = mode ? 0 : Number(process.argv[3] ?? 20);
if (mode === 'conquest') playStyles({ lands: Number(process.argv[4] ?? 28), steady: Number(process.argv[5] ?? 10) });
else if (mode) playStyles(process.argv[4] ? { points: Number(process.argv[4]) } : {}, process.argv[5]);
else playCrowns();

function playCrowns() {
  for (const [label, levels] of [
    ['2 normal', Array(2).fill('normal')],
    ['3 normal', Array(3).fill('normal')],
    ['4 normal', Array(4).fill('normal')],
    ['5 normal', Array(5).fill('normal')],
    ['6 normal', Array(6).fill('normal')],
    ['4 easy', Array(4).fill('easy')],
    ['1 normal v 3 easy', ['normal', 'easy', 'easy', 'easy']],
  ]) {
    const wins = levels.map(() => 0);
    const rounds = [];
    let first = 0;
    let stands = 0; // times someone was one turn from winning
    let foiled = 0; // and was stopped
    let behind = 0; // winner was not leading on points (now + next turn) halfway through
    let gap = 0; // points between first and second
    for (let s = 0; s < games; s++) {
      const g = newGame({ players: levels.map((level, i) => ({ name: `P${i}`, level })), crowns, seed: s * 7919 });
      const closing = new Set();
      const history = [];
      let turn = g.turn;
      while (g.phase !== 'over' && g.round <= 100) {
        aiStep(g);
        if (g.turn === turn) continue;
        turn = g.turn;
        history.push(g.players.map((p, i) => p.score + crownsOf(g, i).length));
        g.players.forEach((_, i) => {
          if (isClosing(g, i)) { if (!closing.has(i)) stands++; closing.add(i); } else if (closing.delete(i)) foiled++;
        });
      }
      if (g.phase !== 'over') continue;
      wins[g.winner]++;
      if (g.winner === g.first) first++;
      rounds.push(g.round);
      const half = history[history.length >> 1];
      if (half[g.winner] < Math.max(...half)) behind++;
      gap += g.players[g.winner].score - Math.max(...g.players.filter((_, i) => i !== g.winner).map((p) => p.score));
    }
    rounds.sort((a, b) => a - b);
    const pc = (n) => `${((100 * n) / games).toFixed(0)}%`;
    console.log(`${label}: rounds median ${rounds[rounds.length >> 1]} p90 ${rounds[Math.floor(rounds.length * 0.9)]} max ${rounds.at(-1)}, wins ${wins.join('/')}, first player ${pc(first)}, about to win ${(stands / games).toFixed(1)} a game (${((100 * foiled) / stands).toFixed(0)}% stopped), behind at half-time ${pc(behind)}, won by ${(gap / games).toFixed(1)}, unfinished ${games - rounds.length}`);
  }
}

/** One seat plays each style in turn, against a bold, a steady and a careful rival (or fewer, or more). */
function playStyles(goal, only) {
  TEMPER.reckless = { min: 0.5, hold: 0, cash: 3 }; // any fair fight, never looks back
  PLANNER.reckless = { fear: 0, min: 0.5 };
  PLANNER.passive = { fear: 1, min: 2 }; // never attacks, unless someone is about to win
  const rivals = ['bold', 'steady', 'careful'];
  for (const count of only ? [Number(only)] : [2, 3, 4, 5, 6])
    for (const style of ['reckless', ...(mode === 'strategy' ? ['passive'] : []), ...rivals]) {
      const rounds = [];
      const seats = Array(count).fill(0);
      let [wins, out, fell] = [0, 0, 0];
      for (let s = 0; s < games; s++) {
        const players = Array.from({ length: count }, (_, i) => ({ name: `P${i}`, level: 'normal', temper: i ? rivals[(i + s) % 3] : style }));
        const g = newGame({ mode, ...goal, players, seed: s * 7919 });
        let peak = 0;
        while (g.phase !== 'over' && g.round < 150) {
          aiStep(g);
          peak = Math.max(peak, landsOf(g, 0).length);
        }
        rounds.push(g.round);
        seats[(g.winner - g.first + count) % count]++;
        if (g.winner === 0) wins++;
        else if (peak >= 20) fell++;
        if (!g.players[0].alive) out++;
      }
      rounds.sort((a, b) => a - b);
      const pc = (n) => `${((100 * n) / games).toFixed(0)}%`;
      console.log(`${count} players, ${style}: wins ${pc(wins)}, knocked out ${pc(out)}, had 20 lands and lost ${pc(fell)}, rounds median ${rounds[games >> 1]} p90 ${rounds[Math.floor(games * 0.9)]} max ${rounds.at(-1)}, wins by turn order ${seats.map(pc).join('/')}`);
    }
}
