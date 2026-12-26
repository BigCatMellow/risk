// Risk rules. Pure state in, state changed; no DOM, no timers.
// The state is plain JSON so a game can be saved and resumed at any point.
import { LANDS, NEIGHBOURS, CONTINENTS, CONTINENT_LANDS } from './world.js';

export const N = LANDS.length;
export const START_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
export const CARDS_PER_SET = 3;

function rand(g) {
  // mulberry32: the seed lives in the state, so games can be replayed in tests.
  g.seed = (g.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (g, n) => Math.floor(rand(g) * n);
function shuffle(g, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = pick(g, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};

// --- Set-up -------------------------------------------------------------------

/**
 * players: [{ name, human, level }]; crowns: points needed to win.
 * Lands are dealt at random and starting armies are spread for you.
 */
export function newGame({ players, crowns = 12, seed = (Math.random() * 2 ** 32) | 0 }) {
  need(START_ARMIES[players.length], 'Risk needs 2 to 6 players');
  const g = {
    v: 2,
    seed,
    players: players.map((p) => ({ ...p, cards: 0, sets: 0, alive: true, score: 0 })),
    crowns: [], // crown lands, one per player at the start (two each with 2 players)
    crownGoal: crowns, // each crown you hold as your turn ends scores 1; this many wins
    owner: Array(N).fill(0),
    armies: Array(N).fill(1),
    turn: 0,
    round: 1,
    phase: 'reinforce', // reinforce → attack ⇄ occupy → next player | over
    pool: 0, // armies still to place
    placed: [], // lands tapped this phase, newest last (for undo)
    captured: false, // took a land this turn, so earns a card
    occupy: null, // { from, to, min, max } after a capture
    winner: null,
  };
  const count = players.length;
  shuffle(g, [...Array(N).keys()]).forEach((t, i) => (g.owner[t] = i % count));
  g.players.forEach((_, p) => {
    const mine = landsOf(g, p);
    for (let left = START_ARMIES[count] - mine.length; left > 0; left--) g.armies[mine[pick(g, mine.length)]]++;
  });
  setCrowns(g);
  g.turn = pick(g, count);
  g.first = g.turn;
  // With 2 or 3 players going later is a handicap, so they start with more armies on their crowns.
  const late = { 2: 6, 3: 2 }[count] ?? 0; // tuned with npm run simulate
  g.players.forEach((_, p) => {
    const crowns = crownsOf(g, p);
    for (let i = ((p - g.first + count) % count) * late; i > 0; i--) g.armies[crowns[i % crowns.length]]++;
  });
  g.pool = income(g, g.turn).total;
  return g;
}

const GUARD = 3; // armies that stay behind on a crown land when the rest move on
const GARRISON = 5; // armies a crown land starts with, taken from its owner's other lands

/** Steps between lands by land borders and sea lanes. */
const STEPS = LANDS.map((_, s) => {
  const d = Array(N).fill(-1);
  d[s] = 0;
  for (const q = [s]; q.length; ) {
    const t = q.shift();
    for (const n of NEIGHBOURS[t]) if (d[n] < 0) { d[n] = d[t] + 1; q.push(n); }
  }
  return d;
});

/** Crowns go as far apart as a few hundred random tries can put them. */
function setCrowns(g) {
  const each = g.players.length === 2 ? 2 : 1;
  const lands = g.players.map((_, p) => landsOf(g, p));
  let best = null;
  for (let i = 0; i < 400; i++) {
    const spots = [];
    for (let k = 0; k < each; k++) lands.forEach((mine) => spots.push(mine[pick(g, mine.length)]));
    let near = 99;
    let sum = 0;
    spots.forEach((a, x) => spots.forEach((b, y) => { if (y > x) { near = Math.min(near, STEPS[a][b]); sum += STEPS[a][b]; } }));
    const score = near * 1000 + sum;
    if (near && (!best || score > best.score)) best = { spots, score };
  }
  g.crowns = best.spots;
  for (const c of g.crowns)
    while (g.armies[c] < GARRISON) {
      const rich = lands[g.owner[c]].filter((t) => !g.crowns.includes(t)).sort((a, b) => g.armies[b] - g.armies[a])[0];
      if (g.armies[rich] < 2) break;
      g.armies[rich]--;
      g.armies[c]++;
    }
}
export const crownsOf = (g, p) => g.crowns.filter((t) => g.owner[t] === p);
/** Wins at the end of their next turn, unless a crown is taken off them first. */
export const isClosing = (g, p) => g.players[p].alive && g.players[p].score + crownsOf(g, p).length >= g.crownGoal;

// --- Questions ------------------------------------------------------------------

export function landsOf(g, p) {
  const out = [];
  for (let t = 0; t < N; t++) if (g.owner[t] === p) out.push(t);
  return out;
}
export const holdsContinent = (g, p, id) => CONTINENT_LANDS[id].every((t) => g.owner[t] === p);

export function income(g, p) {
  const lands = landsOf(g, p).length;
  const base = Math.max(3, Math.floor(lands / 3));
  const continents = CONTINENTS.filter((c) => holdsContinent(g, p, c.id));
  return { base, continents, total: base + continents.reduce((n, c) => n + c.bonus, 0) };
}

export const enemiesNear = (g, t) => NEIGHBOURS[t].filter((n) => g.owner[n] !== g.owner[t]);
/** How many of the armies left after a win move in: all but one, or all but 3 out of a crown land. */
const movers = (g, from, left) => Math.max(Math.min(3, left - 1), left - (g.crowns.includes(from) ? GUARD : 1));
export const advance = (g) => movers(g, g.occupy.from, g.armies[g.occupy.from]);
export const canAttackFrom = (g, t) => g.owner[t] === g.turn && g.armies[t] > 1 && enemiesNear(g, t).length > 0;

/** Every land reachable from t through its owner's own lands. */
export function connected(g, t) {
  const seen = new Set([t]);
  for (const s of seen) for (const n of NEIGHBOURS[s]) if (g.owner[n] === g.owner[t]) seen.add(n);
  seen.delete(t);
  return seen;
}

/** Armies a player's next set of cards brings: 5, then 10, 15 and so on. */
export const nextSet = (g, p) => 5 * (g.players[p].sets + 1);

// --- Reinforce --------------------------------------------------------------------

export function place(g, t, n = 1) {
  need(g.phase === 'reinforce', 'Not placing armies now');
  need(g.owner[t] === g.turn, 'Not your land');
  need(n > 0 && n <= g.pool, 'Not enough armies left');
  g.armies[t] += n;
  g.pool -= n;
  g.placed.push([t, n]);
}

/** Take back the last placement. */
export function undoPlace(g) {
  need(g.phase === 'reinforce' && g.placed.length, 'Nothing to undo');
  const [t, n] = g.placed.pop();
  g.armies[t] -= n;
  g.pool += n;
  return t;
}

export function startAttack(g) {
  need(g.phase === 'reinforce', 'Not placing armies now');
  need(g.pool === 0, 'Place every army first');
  g.phase = 'attack';
}

// --- Attack -------------------------------------------------------------------------

const dice = (g, n) => Array.from({ length: n }, () => 1 + pick(g, 6)).sort((a, b) => b - a);

/** One battle by the classic dice: up to 3 against up to 2, ties to the defender, until it is settled. */
function battle(g, a, d) {
  while (a > 1 && d > 0) {
    const attack = dice(g, Math.min(3, a - 1));
    const defend = dice(g, Math.min(2, d));
    for (let i = 0; i < Math.min(attack.length, defend.length); i++) attack[i] > defend[i] ? d-- : a--;
  }
  return { a, d };
}

/** An attack: the battle is rolled three times and the middle result counts, for everyone. */
export function blitz(g, from, to) {
  need(g.phase === 'attack', 'Not attacking now');
  need(g.owner[from] === g.turn && g.armies[from] > 1, 'Need 2 or more armies to attack');
  need(NEIGHBOURS[from].includes(to) && g.owner[to] !== g.turn, 'Cannot attack there');
  g.placed = [];
  const [a, d] = [g.armies[from], g.armies[to]];
  const end = [0, 1, 2].map(() => battle(g, a, d)).sort((x, y) => x.a - x.d - (y.a - y.d))[1];
  g.armies[from] = end.a;
  g.armies[to] = end.d;
  const result = { lostA: a - end.a, lostD: d - end.d, captured: false, eliminated: null };
  if (end.d === 0) capture(g, from, to, result);
  return result;
}

function capture(g, from, to, result) {
  const loser = g.owner[to];
  g.owner[to] = g.turn;
  g.captured = true;
  result.captured = true;
  const max = g.armies[from] - 1;
  g.occupy = { from, to, min: Math.min(3, max), max };
  g.phase = 'occupy';
  if (!g.owner.includes(loser)) {
    result.eliminated = loser;
    const out = g.players[loser];
    out.alive = false;
    g.players[g.turn].cards += out.cards;
    out.cards = 0;
  }
  // The crown that takes you to the goal ends the game there and then.
  if ((g.crowns.includes(to) && isClosing(g, g.turn)) || g.players.filter((p) => p.alive).length === 1) {
    occupy(g, g.occupy.max);
    win(g);
  }
}

export function occupy(g, n) {
  need(g.phase === 'occupy', 'Nothing to move in');
  const { from, to, min, max } = g.occupy;
  need(n >= min && n <= max, `Move between ${min} and ${max}`);
  g.armies[from] -= n;
  g.armies[to] = n;
  g.occupy = null;
  g.phase = 'attack';
}

function win(g) {
  g.players[g.turn].score += crownsOf(g, g.turn).length;
  g.phase = 'over';
  g.winner = g.turn;
}

/**
 * Armies with no enemy beside them march to the nearest front, the most
 * threatened if there is a choice. Crown lands keep a guard of 3.
 */
function march(g) {
  const danger = (t) => enemiesNear(g, t).reduce((n, e) => n + g.armies[e], 0) - g.armies[t];
  const moved = [];
  for (const from of landsOf(g, g.turn)) {
    const n = g.armies[from] - (g.crowns.includes(from) ? GUARD : 1);
    if (n < 1 || enemiesNear(g, from).length) continue;
    const came = new Map([[from, null]]);
    let ring = [from];
    let fronts = [];
    while (ring.length && !fronts.length) {
      const next = [];
      for (const t of ring) for (const n of NEIGHBOURS[t]) if (g.owner[n] === g.turn && !came.has(n)) { came.set(n, t); next.push(n); }
      fronts = next.filter((t) => enemiesNear(g, t).length);
      ring = next;
    }
    if (!fronts.length) continue;
    const to = fronts.reduce((a, b) => (danger(b) > danger(a) ? b : a));
    const path = [];
    for (let s = to; s !== null; s = came.get(s)) path.unshift(s);
    g.armies[from] -= n;
    g.armies[to] += n;
    moved.push({ path, n });
  }
  return moved;
}

/** Ends the turn: march up, score crowns, take a card. Returns the marches: [{ path, n }]. */
export function endTurn(g) {
  need(g.phase === 'attack', 'Place every army first');
  const moved = march(g);
  const me = g.players[g.turn];
  if (isClosing(g, g.turn)) {
    win(g);
    return moved;
  }
  me.score += crownsOf(g, g.turn).length;
  if (g.captured) me.cards++;
  g.captured = false;
  do {
    g.turn = (g.turn + 1) % g.players.length;
    if (g.turn === g.first) g.round++;
  } while (!g.players[g.turn].alive);
  const now = g.players[g.turn];
  g.phase = 'reinforce';
  g.placed = [];
  g.pool = income(g, g.turn).total;
  g.traded = 0; // armies from cards this turn
  while (now.cards >= CARDS_PER_SET) {
    g.traded += nextSet(g, g.turn);
    now.cards -= CARDS_PER_SET;
    now.sets++;
  }
  g.pool += g.traded;
  return moved;
}

// --- Odds ------------------------------------------------------------------------------

const rollOdds = {};
for (let a = 1; a <= 3; a++)
  for (let d = 1; d <= 2; d++) {
    const total = 6 ** (a + d);
    const byLoss = [0, 0, 0]; // index = armies the attacker loses
    for (let i = 0; i < total; i++) {
      const faces = Array.from({ length: a + d }, (_, k) => Math.floor(i / 6 ** k) % 6);
      const A = faces.slice(0, a).sort((x, y) => y - x);
      const D = faces.slice(a).sort((x, y) => y - x);
      let lost = 0;
      for (let k = 0; k < Math.min(a, d); k++) if (A[k] <= D[k]) lost++;
      byLoss[lost] += 1 / total;
    }
    rollOdds[`${a}${d}`] = byLoss;
  }

/**
 * How one battle can end, as chances by margin (attackers left minus defenders
 * left, plus d so that it starts at 0). A win leaves a margin of 2 or more.
 */
const battles = new Map();
function endings(a, d) {
  const key = a * 1000 + d;
  let out = battles.get(key);
  if (out) return out;
  out = new Float64Array(a + d + 1);
  if (a === 1 || d === 0) out[a] = 1; // margin a - d, plus d
  else {
    const [A, D] = [Math.min(3, a - 1), Math.min(2, d)];
    const pairs = Math.min(A, D);
    for (let k = 0; k <= pairs; k++) {
      const lostD = pairs - k;
      endings(a - k, d - lostD).forEach((p, i) => { out[i + lostD] += rollOdds[`${A}${D}`][k] * p; });
    }
  }
  battles.set(key, out);
  return out;
}

/** The same for the middle one of three battles. */
const middles = new Map();
function middle(a, d) {
  const key = a * 1000 + d;
  let out = middles.get(key);
  if (out) return out;
  const upTo = (s) => s * s * (3 - 2 * s); // chance that two of the three are this low
  let sum = 0;
  out = endings(a, d).map((p) => {
    const before = upTo(sum);
    sum = Math.min(1, sum + p);
    return upTo(sum) - before;
  });
  middles.set(key, out);
  return out;
}

const chances = new Map();
/** Chance that an attack with `a` armies takes a land held by `d`. */
export function winChance(a, d) {
  const key = a * 1000 + d;
  if (!chances.has(key)) chances.set(key, middle(a, d).reduce((n, p, i) => (i - d >= 2 ? n + p : n), 0));
  return chances.get(key);
}

/** Chance of fighting all the way along a path that starts on your land with `extra` more armies. */
export function pathChance(g, path, extra = 0) {
  let at = new Map([[g.armies[path[0]] + extra, 1]]); // armies ready to go on: chance
  for (let i = 1; i < path.length; i++) {
    const d = g.armies[path[i]];
    const next = new Map();
    for (const [a, p] of at) {
      if (a < 2) continue;
      middle(a, d).forEach((q, k) => {
        if (k - d < 2) return;
        const n = movers(g, path[i - 1], k - d);
        next.set(n, (next.get(n) ?? 0) + p * q);
      });
    }
    at = next;
  }
  return [...at.values()].reduce((x, y) => x + y, 0);
}

/**
 * The cheapest way to fight through to an enemy land: { path, spare }, from one of
 * p's lands (or only from `start`). spare = armies expected to be left at the end.
 */
export function pathTo(g, p, target, extra = 0, start = null) {
  const toll = (t) => g.armies[t] * 0.9 + 1;
  const cost = new Map([[target, toll(target)]]);
  const next = new Map([[target, null]]);
  const open = new Set([target]);
  let best = null;
  while (open.size) {
    const t = [...open].reduce((a, b) => (cost.get(b) < cost.get(a) ? b : a));
    open.delete(t);
    for (const n of NEIGHBOURS[t]) {
      if (g.owner[n] === p) {
        if ((start !== null && n !== start) || g.armies[n] + extra < 2) continue;
        const spare = g.armies[n] - 1 + extra - cost.get(t) - (g.crowns.includes(n) ? GUARD - 1 : 0);
        if (best && spare <= best.spare) continue;
        const path = [n];
        for (let s = t; s !== null; s = next.get(s)) path.push(s);
        best = { path, spare };
      } else if (cost.get(t) + toll(n) < (cost.get(n) ?? Infinity)) {
        cost.set(n, cost.get(t) + toll(n));
        next.set(n, t);
        open.add(n);
      }
    }
  }
  return best;
}
