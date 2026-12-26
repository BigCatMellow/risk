// Computer opponents for Strategy. They weigh each order by the board it leaves
// behind, counterattacks included. Each has a temper: how much of that risk it sees.
import { CONTINENTS, CONTINENT_LANDS, LANDS, NEIGHBOURS } from './world.js';
import * as E from './engine.js';

/** fear: weight on what rivals could take back; min: lowest chance they attack at. */
export const TEMPER = {
  bold: { fear: 0.4, min: 0.5 },
  steady: { fear: 0.8, min: 0.55 },
  careful: { fear: 1.1, min: 0.6 },
};
const AHEAD = 4; // rounds of income a holding is worth
const POINT = 2; // armies a point is worth
const CROWDED = 0.8; // armies a land; above this, one more army matters less than ground
const temper = (g, p) => TEMPER[g.players[p].temper] ?? TEMPER.steady;
const easy = (g, p) => g.players[p].level === 'easy';
const fronts = (g, p) => E.landsOf(g, p).filter((t) => E.enemiesNear(g, t).length);

/** How likely a land is to fall before its owner's next turn. */
function risk(g, t) {
  let worst = 0;
  for (const e of NEIGHBOURS[t]) if (g.owner[e] !== g.owner[t] && g.armies[e] > 1) worst = Math.max(worst, E.chance(g, Math.min(60, g.armies[e] + 2), t, g.owner[e]));
  return worst * 0.6; // they have other plans too
}

/** What the board is worth to player p, in armies. */
function worth(g, p, fear) {
  let v = 0;
  const all = g.armies.reduce((a, b) => a + b, 0);
  const army = Math.min(1, (CROWDED * LANDS.length) / all) ** 1.5;
  const risks = LANDS.map((_, t) => (fear && g.owner[t] === p ? fear * risk(g, t) : 0)).map((x) => Math.min(1, x));
  g.players.forEach((q, i) => {
    const lands = E.landsOf(g, i);
    if (!lands.length) return;
    const pay = Math.max(1, E.supplied(g, i).length / 3);
    const armies = lands.reduce((n, t) => n + g.armies[t], 0);
    if (i === p) {
      v += AHEAD * pay + army * armies;
      for (const t of lands) v -= risks[t] * (AHEAD / 3 + 0.4 * army * g.armies[t]);
    } else {
      v -= (AHEAD * pay + army * armies) * 0.2;
      const near = (q.score + E.points(g, i)) / g.scoreGoal; // the closer to winning, the more they must be stopped
      v -= POINT * E.points(g, i) * (0.3 + near ** 3);
      if (near >= 1) v -= 60;
    }
  });
  // Lands I expect to still hold when my turn comes round, against the best rival, in each continent.
  let mine = 0;
  for (const c of CONTINENTS) {
    const list = CONTINENT_LANDS[c.id];
    const count = g.players.map(() => 0);
    let sure = 0;
    for (const t of list) g.owner[t] === p ? (sure += 1 - risks[t]) : count[g.owner[t]]++;
    const lead = sure - Math.max(...count);
    mine += c.bonus / (1 + Math.exp(-2.5 * (lead - 0.5)));
    if (sure > list.length - 1) mine += c.bonus * (sure - list.length + 1);
  }
  v += POINT * mine;
  if (g.players[p].score + mine >= g.scoreGoal) v += 60;
  return v;
}

/** Try a change on the board, read a number, put it back. */
function what(g, lands, change, read) {
  const old = lands.map((t) => [t, g.owner[t], g.armies[t]]);
  change();
  const out = read();
  for (const [t, o, n] of old) [g.owner[t], g.armies[t]] = [o, n];
  return out;
}

/** The attack that improves the board most: { from, to, gain }, or null when none does. */
function bestAttack(g, p, only = null) {
  if (!g.orders) return null;
  const { fear, min } = temper(g, p);
  const now = worth(g, p, fear);
  let best = null;
  for (const from of only === null ? fronts(g, p) : [only]) {
    const a = g.armies[from];
    if (a < 2) continue;
    for (const to of E.enemiesNear(g, from)) {
      const d = g.armies[to];
      const odds = E.chance(g, a, to, p);
      if (odds < (E.isClaiming(g, g.owner[to]) ? 0.15 : min)) continue;
      const [sent, most] = E.diceFor(g, to, p);
      const left = Math.max(2, Math.round(a - d * COST[most][sent]));
      const win = what(g, [from, to], () => {
        [g.owner[to], g.armies[from], g.armies[to]] = [p, 1, left - 1];
      }, () => worth(g, p, fear));
      const lose = what(g, [from, to], () => {
        [g.armies[from], g.armies[to]] = [1, Math.max(1, Math.round(d * 0.4))];
      }, () => worth(g, p, fear));
      const gain = odds * win + (1 - odds) * lose - now - 1; // an unused order is an army
      if (gain > 0 && (!best || gain > best.gain)) best = { from, to, gain };
    }
  }
  return best;
}
/** Armies lost for each one beaten, by defending and attacking dice. */
const COST = { 1: { 1: 1.4, 2: 0.73, 3: 0.52 }, 2: { 1: 2.93, 2: 1.57, 3: 0.86 } };

function reinforce(g, p) {
  if (g.pool === 0) {
    E.startAttack(g);
    return { type: 'phase' };
  }
  const { fear } = temper(g, p);
  const borders = fronts(g, p);
  const place = (t, n) => {
    E.place(g, t, n);
    return { type: 'place', to: t, n };
  };
  if (easy(g, p)) return place(borders[g.pool % borders.length], Math.min(g.pool, 2));
  // Two helpings, each where it does most good, for a push or for defence.
  const n = g.placed.length ? g.pool : Math.ceil(g.pool / 2);
  let best = null;
  for (const t of borders) {
    const score = what(g, [t], () => { g.armies[t] += n; }, () => worth(g, p, fear) + (bestAttack(g, p, t)?.gain ?? 0));
    if (!best || score > best.score) best = { t, score };
  }
  return place(best.t, n);
}

/** The best move of armies from quiet land to a front: { from, to, n, gain }. */
function bestMove(g, p) {
  if (!g.orders) return null;
  const { fear } = temper(g, p);
  const quiet = E.landsOf(g, p).filter((t) => g.armies[t] > 1 && !E.enemiesNear(g, t).length).sort((a, b) => g.armies[b] - g.armies[a]);
  const from = quiet[0];
  if (from === undefined) return null;
  const n = g.armies[from] - 1;
  const now = worth(g, p, Math.max(0.5, fear));
  let best = null;
  for (const to of E.connected(g, from)) {
    if (!E.enemiesNear(g, to).length) continue;
    const gain = what(g, [from, to], () => { g.armies[from] -= n; g.armies[to] += n; }, () => worth(g, p, Math.max(0.5, fear))) - now + n * 0.6 - 1;
    if (!best || gain > best.gain) best = { from, to, n, gain };
  }
  return best?.gain > 0 ? best : null;
}

function order(g, p) {
  const lazy = easy(g, p) && g.orders < E.ORDERS;
  const strike = lazy ? null : bestAttack(g, p);
  const move = lazy ? null : bestMove(g, p);
  if (strike && strike.gain >= (move?.gain ?? 0)) {
    const { from, to } = strike;
    return { type: 'attack', from, to, foe: g.owner[to], ...E.blitz(g, from, to) };
  }
  if (move) {
    E.fortify(g, move.from, move.to, move.n);
    return { type: 'march', from: move.from, to: move.to, n: move.n };
  }
  E.endTurn(g);
  return { type: 'end' };
}

function occupy(g, p) {
  const { from, to, min, max } = g.occupy;
  const { fear } = temper(g, p);
  let best = null;
  for (const n of new Set([max, Math.ceil((max * 2) / 3), Math.ceil(max / 3), min])) {
    const score = what(g, [from, to], () => { g.armies[from] -= n; g.armies[to] = n; }, () => worth(g, p, fear) + (bestAttack(g, p, to)?.gain ?? 0));
    if (!best || score > best.score) best = { n, score };
  }
  E.occupy(g, best.n);
  return { type: 'occupy', from, to, n: best.n };
}

export function strategyStep(g) {
  const p = g.turn;
  if (g.phase === 'reinforce') return reinforce(g, p);
  if (g.phase === 'attack') return order(g, p);
  if (g.phase === 'occupy') return occupy(g, p);
  return { type: 'over' };
}
