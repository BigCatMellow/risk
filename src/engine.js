// Risk rules. Pure state in, state changed; no DOM, no timers.
// The state is plain JSON so a game can be saved and resumed at any point.
import { LANDS, NEIGHBOURS, CONTINENTS, CONTINENT_LANDS } from './world.js';

export const N = LANDS.length;
export const START_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
const SET_VALUES = [4, 6, 8, 10, 12, 15];
const WILD = -1;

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
 * players: [{ name, human, level }]; goal: lands needed to win.
 * Lands are dealt at random and starting armies are spread for you.
 * supply: standing supply lines take the place of the one move per turn.
 */
export function newGame({ players, goal = N, supply = false, crowns = 0, seed = (Math.random() * 2 ** 32) | 0 }) {
  need(START_ARMIES[players.length], 'Risk needs 2 to 6 players');
  const g = {
    v: 1,
    seed,
    goal,
    supply,
    lines: [], // supply lines: { p, path: [from, ..., to], held: { land: armies waiting at a break } }
    players: players.map((p) => ({ ...p, cards: [], alive: true, score: 0 })),
    crowns: [], // crown lands, one per player at the start (two each with 2 players)
    crownGoal: crowns, // each crown you hold as your turn begins scores 1; this many wins
    owner: Array(N).fill(0),
    armies: Array(N).fill(1),
    turn: 0,
    round: 1,
    phase: 'reinforce', // reinforce → attack ⇄ occupy → fortify → next player | over
    pool: 0, // armies still to place
    placed: [], // lands tapped this phase, newest last (for undo)
    captured: false, // took a land this turn, so draws a card
    occupy: null, // { from, to, min, max } after a capture
    trades: 0,
    deck: [],
    discard: [],
    winner: null,
  };
  // Cards: one per land (symbol 0-2) plus two wilds.
  g.deck = shuffle(g, [...LANDS.map((_, i) => ({ land: i, symbol: i % 3 })), { land: null, symbol: WILD }, { land: null, symbol: WILD }]);
  const count = players.length;
  shuffle(g, [...Array(N).keys()]).forEach((t, i) => (g.owner[t] = i % count));
  g.players.forEach((_, p) => {
    const mine = landsOf(g, p);
    for (let left = START_ARMIES[count] - mine.length; left > 0; left--) g.armies[mine[pick(g, mine.length)]]++;
  });
  if (crowns) setCrowns(g);
  g.turn = pick(g, count);
  g.first = g.turn;
  g.pool = income(g, g.turn).total;
  return g;
}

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
/** Wins as their next turn begins, unless a crown is taken off them first. */
export const isClosing = (g, p) => g.crownGoal > 0 && g.players[p].alive && g.players[p].score + crownsOf(g, p).length >= g.crownGoal;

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
export const canAttackFrom = (g, t) => g.owner[t] === g.turn && g.armies[t] > 1 && enemiesNear(g, t).length > 0;

/** Every land reachable from t through its owner's own lands. */
export function connected(g, t) {
  const seen = new Set([t]);
  for (const s of seen) for (const n of NEIGHBOURS[s]) if (g.owner[n] === g.owner[t]) seen.add(n);
  seen.delete(t);
  return seen;
}

export const setValue = (trades) => SET_VALUES[trades] ?? 15 + 5 * (trades - SET_VALUES.length + 1);

/** Indexes of the best tradeable set in a hand, or null. */
export function findSet(g, p) {
  const hand = g.players[p].cards;
  let best = null;
  for (let a = 0; a < hand.length; a++)
    for (let b = a + 1; b < hand.length; b++)
      for (let c = b + 1; c < hand.length; c++) {
        const trio = [hand[a], hand[b], hand[c]];
        const wilds = trio.filter((k) => k.symbol === WILD).length;
        const kinds = new Set(trio.filter((k) => k.symbol !== WILD).map((k) => k.symbol)).size;
        if (!(wilds || kinds === 1 || kinds === 3)) continue;
        // Prefer sets showing a land you own (+2 there), and keep wilds back.
        const bonus = trio.some((k) => k.land !== null && g.owner[k.land] === p) ? 1 : 0;
        const score = bonus * 2 - wilds * 3;
        if (!best || score > best.score) best = { score, cards: [a, b, c] };
      }
  return best && best.cards;
}
export const mustTrade = (g) => g.phase === 'reinforce' && g.players[g.turn].cards.length >= 5;

// --- Reinforce --------------------------------------------------------------------

export function trade(g) {
  need(g.phase === 'reinforce', 'Cards are traded before attacking');
  const set = findSet(g, g.turn);
  need(set, 'No set to trade');
  const me = g.players[g.turn];
  const cards = set.map((i) => me.cards[i]);
  me.cards = me.cards.filter((_, i) => !set.includes(i));
  g.discard.push(...cards);
  const armies = setValue(g.trades++);
  g.pool += armies;
  const home = cards.find((k) => k.land !== null && g.owner[k.land] === g.turn);
  if (home) g.armies[home.land] += 2;
  return { armies, bonusLand: home ? home.land : null };
}

export function place(g, t, n = 1) {
  need(g.phase === 'reinforce', 'Not placing armies now');
  need(g.owner[t] === g.turn, 'Not your land');
  need(n > 0 && n <= g.pool, 'Not enough armies left');
  g.armies[t] += n;
  g.pool -= n;
  g.placed.push([t, n]);
}

/** Take back the last placement. Still allowed after startAttack, until the first roll. */
export function undoPlace(g) {
  need((g.phase === 'reinforce' || g.phase === 'attack') && g.placed.length, 'Nothing to undo');
  g.phase = 'reinforce';
  const [t, n] = g.placed.pop();
  g.armies[t] -= n;
  g.pool += n;
  return t;
}

export function startAttack(g) {
  need(g.phase === 'reinforce', 'Not placing armies now');
  need(g.pool === 0, 'Place every army first');
  need(!mustTrade(g), 'Trade a card set first');
  g.phase = 'attack';
}

// --- Attack -------------------------------------------------------------------------

const dice = (g, n) => Array.from({ length: n }, () => 1 + pick(g, 6)).sort((a, b) => b - a);

/** One roll: up to 3 dice against up to 2, defender wins ties. */
export function roll(g, from, to) {
  need(g.phase === 'attack', 'Not attacking now');
  need(g.owner[from] === g.turn && g.armies[from] > 1, 'Need 2 or more armies to attack');
  need(NEIGHBOURS[from].includes(to) && g.owner[to] !== g.turn, 'Cannot attack there');
  g.placed = [];
  const attack = dice(g, Math.min(3, g.armies[from] - 1));
  const defend = dice(g, Math.min(2, g.armies[to]));
  let lostA = 0;
  let lostD = 0;
  for (let i = 0; i < Math.min(attack.length, defend.length); i++) attack[i] > defend[i] ? lostD++ : lostA++;
  g.armies[from] -= lostA;
  g.armies[to] -= lostD;
  const result = { attack, defend, lostA, lostD, captured: false, eliminated: null };
  if (g.armies[to] === 0) capture(g, from, to, attack.length, result);
  return result;
}

/** Keep rolling until the land falls or the attacker is down to one army. */
export function blitz(g, from, to) {
  const sum = { lostA: 0, lostD: 0, rolls: 0 };
  let r;
  do {
    r = roll(g, from, to);
    sum.lostA += r.lostA;
    sum.lostD += r.lostD;
    sum.rolls++;
  } while (!r.captured && g.armies[from] > 1);
  return { ...r, ...sum };
}

function capture(g, from, to, diceUsed, result) {
  const loser = g.owner[to];
  g.owner[to] = g.turn;
  g.captured = true;
  // Losing the start of a line ends it. Losing any other land on it only breaks it.
  g.lines = g.lines?.filter((l) => l.path[0] !== to);
  g.lines?.forEach((l) => delete l.held[to]);
  result.captured = true;
  const max = g.armies[from] - 1;
  g.occupy = { from, to, min: Math.min(diceUsed, max), max };
  g.phase = 'occupy';
  if (!g.owner.includes(loser)) {
    result.eliminated = loser;
    const out = g.players[loser];
    out.alive = false;
    g.players[g.turn].cards.push(...out.cards);
    out.cards = [];
  }
  if (landsOf(g, g.turn).length >= g.goal || g.players.filter((p) => p.alive).length === 1) {
    occupy(g, g.occupy.max);
    g.phase = 'over';
    g.winner = g.turn;
  }
}

export function occupy(g, n) {
  need(g.phase === 'occupy', 'Nothing to move in');
  const { from, to, min, max } = g.occupy;
  need(n >= min && n <= max, `Move between ${min} and ${max}`);
  g.armies[from] -= n;
  g.armies[to] = n;
  g.occupy = null;
  // Taking out a rival can hand you 6+ cards: trade down at once, then fight on.
  g.phase = g.players[g.turn].cards.length >= 6 ? 'reinforce' : 'attack';
}

export function endAttack(g) {
  need(g.phase === 'attack', 'Not attacking now');
  g.placed = [];
  g.phase = 'fortify';
}

// --- Fortify --------------------------------------------------------------------------

/** One move along your own connected lands, then the turn is over. */
export function fortify(g, from, to, n) {
  need(g.phase === 'fortify', 'Not moving armies now');
  need(!g.supply, 'Armies move by supply line in this game');
  need(g.owner[from] === g.turn && connected(g, from).has(to), 'Those lands are not connected');
  need(n > 0 && n < g.armies[from], 'Leave at least one army behind');
  g.armies[from] -= n;
  g.armies[to] += n;
  endTurn(g);
}

/** Ends the turn. Returns what the supply lines moved: [{ path, n }]. */
export function endTurn(g) {
  need(g.phase === 'fortify', 'Finish attacking first');
  const moved = g.supply ? runLines(g) : [];
  if (g.captured) {
    if (!g.deck.length) g.deck = shuffle(g, g.discard.splice(0));
    if (g.deck.length) g.players[g.turn].cards.push(g.deck.pop());
  }
  g.captured = false;
  do {
    g.turn = (g.turn + 1) % g.players.length;
    if (g.turn === g.first) g.round++;
  } while (!g.players[g.turn].alive);
  g.placed = [];
  // The first round scores nothing, or whoever goes last would score with no effort.
  if (g.round > 1) g.players[g.turn].score += crownsOf(g, g.turn).length;
  if (g.crownGoal && g.players[g.turn].score >= g.crownGoal) {
    g.phase = 'over';
    g.winner = g.turn;
    return moved;
  }
  g.phase = 'reinforce';
  g.pool = income(g, g.turn).total;
  return moved;
}

// --- Supply lines -----------------------------------------------------------------------

export const linesOf = (g, p) => (g.lines ?? []).filter((l) => l.p === p);
export const lineFrom = (g, t) => (g.lines ?? []).find((l) => l.path[0] === t);
export const isCut = (g, line) => line.path.some((t) => g.owner[t] !== line.p);

/** The shortest chain of the owner's lands from one land to another, or null. */
function route(g, from, to) {
  const came = new Map([[from, null]]);
  for (const [t] of came) {
    if (t === to) {
      const path = [];
      for (let s = to; s !== null; s = came.get(s)) path.unshift(s);
      return path;
    }
    for (const n of NEIGHBOURS[t]) if (g.owner[n] === g.owner[from] && !came.has(n)) came.set(n, t);
  }
  return null;
}

/** Set a standing line. Each land starts one line at most, so this also reroutes. */
export function setLine(g, from, to) {
  need(g.supply && g.phase === 'fortify', 'Not setting supply lines now');
  need(g.owner[from] === g.turn && from !== to, 'Start from your own land');
  const path = route(g, from, to);
  need(path, 'Those lands are not connected');
  dropLine(g, from);
  // Lines can feed each other, but not in a circle: the newest one wins.
  for (let l = lineFrom(g, to); l; l = lineFrom(g, l.path.at(-1))) {
    if (l.path.at(-1) !== from) continue;
    dropLine(g, l.path[0]);
    break;
  }
  const line = { p: g.turn, path, held: {} };
  g.lines.push(line);
  return line;
}

export function dropLine(g, from) {
  g.lines = g.lines.filter((l) => l.path[0] !== from);
}

/**
 * Spare armies travel to the end of their line, or to the last land before a break.
 * The start sends all but one, and so do stops with no enemy beside them. Other
 * stops keep their garrison and pass on only what was waiting there for the line.
 */
function runLines(g) {
  const lines = linesOf(g, g.turn);
  const moved = [];
  const done = new Set();
  const run = (line) => {
    if (done.has(line)) return;
    done.add(line);
    const { path, held } = line;
    lines.filter((l) => l.path.at(-1) === path[0]).forEach(run); // feeders first
    let carry = 0;
    let start = 0;
    path.forEach((t, i) => {
      if (g.owner[t] !== g.turn) return;
      const end = i === path.length - 1;
      if (end || g.owner[path[i + 1]] !== g.turn) {
        if (!carry) return;
        g.armies[t] += carry;
        if (!end) held[t] = (held[t] ?? 0) + carry;
        moved.push({ path: path.slice(start, i + 1), n: carry });
        carry = 0;
        return;
      }
      const spare = g.armies[t] - 1;
      const send = i === 0 || !enemiesNear(g, t).length ? spare : Math.min(spare, held[t] ?? 0);
      delete held[t];
      if (send && !carry) start = i;
      g.armies[t] -= send;
      carry += send;
    });
  };
  lines.forEach(run);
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

const CAP = 60;
const odds = Array.from({ length: CAP + 1 }, () => new Float64Array(CAP + 1));
for (let a = 1; a <= CAP; a++) {
  odds[a][0] = 1;
  for (let d = 1; d <= CAP; d++) {
    if (a === 1) continue;
    const A = Math.min(3, a - 1);
    const D = Math.min(2, d);
    const lost = rollOdds[`${A}${D}`];
    const pairs = Math.min(A, D);
    for (let k = 0; k <= pairs; k++) odds[a][d] += lost[k] * odds[Math.max(1, a - k)][d - (pairs - k)];
  }
}

/** Chance that blitzing with `a` armies takes a land held by `d`. */
export function winChance(a, d) {
  const scale = Math.max(a, d) > CAP ? CAP / Math.max(a, d) : 1;
  return odds[Math.max(1, Math.round(a * scale))][Math.max(1, Math.round(d * scale))];
}
