// Computer opponents for Strategy. They weigh each order by the board it leaves
// behind, counterattacks included. Each has a temper: how much of that risk it sees.
import { LANDS, NEIGHBOURS } from './world.js';
import * as E from './engine.js';

/** fear: weight on what rivals could take back; min: lowest chance they attack at. */
export const TEMPER = {
  bold: { fear: 0.6, min: 0.5 },
  steady: { fear: 1.1, min: 0.5 },
  careful: { fear: 1.6, min: 0.55 },
};
const LAND = 3.5; // armies a joined land is worth: a point now, and ground to push from
const CUT = 0.5; // what an army on cut-off land is worth beside one that can move
const CROWDED = 2.5; // armies a land; above this, one more matters less than ground
const temper = (g, p) => TEMPER[g.players[p].temper] ?? TEMPER.steady;
const easy = (g, p) => g.players[p].level === 'easy';
const fronts = (g, p) => E.landsOf(g, p).filter((t) => E.enemiesNear(g, t).length);

/** How likely a land is to fall before its owner's next turn. */
function risk(g, t) {
  let worst = 0;
  for (const e of NEIGHBOURS[t]) if (g.owner[e] !== g.owner[t] && g.armies[e] > 1) worst = Math.max(worst, E.chance(g, Math.min(60, g.armies[e] + 1), t));
  return worst * 0.6; // they have other plans too
}
/** Player p's biggest joined group if the lands most likely to fall are gone. */
function solid(g, p, risks) {
  const owner = g.owner;
  g.owner = owner.map((o, t) => (o === p && risks[t] > 0.45 ? -1 : o));
  const n = E.supplied(g, p).length;
  g.owner = owner;
  return n;
}

/** What the board is worth to player p, in armies. */
function worth(g, p, fear) {
  const all = g.armies.reduce((a, b) => a + b, 0);
  const army = Math.min(1, (CROWDED * LANDS.length) / all) ** 1.5;
  const risks = LANDS.map((_, t) => (fear && g.owner[t] === p ? Math.min(1, fear * risk(g, t)) : 0));
  const size = g.players.map((_, i) => E.supplied(g, i).length);
  const mine = new Set(E.supplied(g, p));
  const held = 0.8 * solid(g, p, risks) + 0.2 * size[p];
  // Against one rival, their loss is as good as a gain; in a crowd it helps everyone else too.
  const theirs = g.players.filter((q) => q.alive).length === 2 ? 0.8 : 0.15;
  let v = LAND * held;
  g.players.forEach((q, i) => {
    if (i === p || !size[i]) return;
    const near = (q.score + size[i]) / g.scoreGoal; // the closer to winning, the more they must be stopped
    v -= LAND * size[i] * (theirs + 0.5 * near ** 3) + (near >= 1 ? 50 : 0);
  });
  LANDS.forEach((_, t) => { v += g.owner[t] === p ? army * g.armies[t] * (1 - 0.4 * risks[t]) * (mine.has(t) ? 1 : CUT) - risks[t] : -(theirs + 0.05) * army * g.armies[t]; });
  return v + (g.players[p].score + held >= g.scoreGoal ? 50 : 0);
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
  const { fear, min } = temper(g, p);
  const now = worth(g, p, fear);
  let best = null;
  for (const from of only === null ? fronts(g, p) : [only]) {
    const a = g.armies[from];
    if (a < 2) continue;
    for (const to of E.enemiesNear(g, from)) {
      const d = g.armies[to];
      const odds = E.chance(g, a, to);
      if (odds < (E.isClaiming(g, g.owner[to]) ? 0.15 : min)) continue;
      const [sent, most] = E.diceFor(g, to);
      const left = Math.max(2, Math.round(a - d * COST[most][sent]));
      const win = what(g, [from, to], () => {
        [g.owner[to], g.armies[from], g.armies[to]] = [p, 1, left - 1];
      }, () => worth(g, p, fear));
      const lose = what(g, [from, to], () => {
        [g.armies[from], g.armies[to]] = [1, Math.max(1, Math.round(d * 0.4))];
      }, () => worth(g, p, fear));
      const gain = odds * win + (1 - odds) * lose - now;
      if (gain > 0 && (!best || gain > best.gain)) best = { from, to, gain };
    }
  }
  return best;
}
/** Armies lost for each one beaten, by defending and attacking dice. */
const COST = { 1: { 1: 1.4, 2: 0.73, 3: 0.52 }, 2: { 1: 2.93, 2: 1.57, 3: 0.86 } };

/** Where fresh armies do most good, for defence or for the attack they make possible. */
function bestRaise(g, p) {
  const { fear } = temper(g, p);
  const now = worth(g, p, fear);
  let best = null;
  for (const t of fronts(g, p)) {
    const gain = what(g, [t], () => { g.armies[t] += E.RAISE; }, () => worth(g, p, fear) + (g.orders > 1 ? 0.5 * (bestAttack(g, p, t)?.gain ?? 0) : 0)) - now;
    if (!best || gain > best.gain) best = { to: t, gain };
  }
  return best;
}

/** The best move of armies from quiet land to a front: { from, to, n, gain }. */
function bestMove(g, p) {
  const { fear } = temper(g, p);
  const quiet = E.landsOf(g, p).filter((t) => g.armies[t] > 1 && !E.enemiesNear(g, t).length).sort((a, b) => g.armies[b] - g.armies[a]);
  const from = quiet[0];
  if (from === undefined) return null;
  const n = g.armies[from] - 1;
  const now = worth(g, p, fear);
  let best = null;
  for (const to of E.connected(g, from)) {
    if (!E.enemiesNear(g, to).length) continue;
    const gain = what(g, [from, to], () => { g.armies[from] -= n; g.armies[to] += n; }, () => worth(g, p, fear) + (g.orders > 1 ? 0.5 * (bestAttack(g, p, to)?.gain ?? 0) : 0)) - now + n * 0.5;
    if (!best || gain > best.gain) best = { from, to, n, gain };
  }
  return best;
}

function order(g, p) {
  if (!g.orders || (easy(g, p) && g.orders < 2)) {
    E.endTurn(g);
    return { type: 'end' };
  }
  const strike = bestAttack(g, p);
  const move = bestMove(g, p);
  const fresh = bestRaise(g, p);
  const top = Math.max(strike?.gain ?? -99, move?.gain ?? -99, fresh?.gain ?? -99);
  if (strike?.gain === top) {
    const { from, to } = strike;
    return { type: 'attack', from, to, foe: g.owner[to], ...E.blitz(g, from, to) };
  }
  if (move?.gain === top) {
    E.fortify(g, move.from, move.to, move.n);
    return { type: 'march', from: move.from, to: move.to, n: move.n };
  }
  E.raise(g, fresh.to);
  return { type: 'place', to: fresh.to, n: E.RAISE };
}

function occupy(g, p) {
  const { from, to, min, max } = g.occupy;
  const { fear } = temper(g, p);
  let best = null;
  for (const n of new Set([max, Math.ceil((max * 2) / 3), Math.ceil(max / 3), min])) {
    const score = what(g, [from, to], () => { g.armies[from] -= n; g.armies[to] = n; }, () => worth(g, p, fear) + (g.orders ? 0.5 * (bestAttack(g, p, to)?.gain ?? 0) : 0));
    if (!best || score > best.score) best = { n, score };
  }
  E.occupy(g, best.n);
  return { type: 'occupy', from, to, n: best.n };
}

export function strategyStep(g) {
  const p = g.turn;
  if (g.phase === 'attack') return order(g, p);
  if (g.phase === 'occupy') return occupy(g, p);
  return { type: 'over' };
}
