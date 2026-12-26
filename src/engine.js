// Risk rules. Pure state in, state changed; no DOM, no timers.
// The state is plain JSON so a game can be saved and resumed at any point.
import { LANDS, NEIGHBOURS, CONTINENTS, CONTINENT_LANDS } from './world.js';

export const N = LANDS.length;
export const START_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
export const CARDS_PER_SET = 3;
export const SET_ARMIES = 5; // what each set brings
/** Conquest: what 3, 4 or 5 cards bring when cashed in together. Waiting pays more. */
export const CASH = { 3: 6, 4: 10, 5: 15 };
/** Strategy: orders in one turn, each an attack, a move, or this many fresh armies on one land. */
export const ORDERS = 3;
export const RAISE = 2;
/** Strategy: points for a normal game. Fewer players hold more land each, so they play to more. */
export const GOAL = { 2: 260, 3: 200, 4: 160, 5: 140, 6: 120 };
export const TEMPERS = ['bold', 'steady', 'careful'];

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
 * players: [{ name, human, level, temper }].
 * mode 'crowns': `crowns` is the points needed to win.
 * mode 'conquest': `lands` is how many you must still hold as your turn begins to win,
 * falling by one a round after round `steady`.
 * mode 'strategy': a point for each land in your biggest joined group as your turn begins; `points` wins.
 * Each turn has ORDERS orders, and lands cut off from that group defend with one die.
 * Lands are dealt at random and starting armies are spread for you.
 */
export function newGame({ players, mode = 'crowns', crowns = 12, lands = 28, steady = 10, points = GOAL[players.length], seed = (Math.random() * 2 ** 32) | 0 }) {
  need(START_ARMIES[players.length], 'Risk needs 2 to 6 players');
  const g = {
    v: 2,
    mode,
    seed,
    players: players.map((p) => ({ ...p, cards: 0, alive: true, score: 0 })),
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
  if (mode !== 'crowns') homelands(g);
  else shuffle(g, [...Array(N).keys()]).forEach((t, i) => (g.owner[t] = i % count));
  g.players.forEach((_, p) => {
    const mine = landsOf(g, p);
    for (let left = START_ARMIES[count] - mine.length; left > 0; left--) g.armies[mine[pick(g, mine.length)]]++;
  });
  if (mode !== 'crowns') return startConquest(g, lands, steady, points);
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

/** Conquest: everyone starts in a stretch of neighbouring lands, homes far apart, nobody far ahead on continents. */
function homelands(g) {
  const count = g.players.length;
  let best = null;
  for (let i = 0; i < 150; i++) {
    const owner = Array(N).fill(-1);
    const free = new Set(owner.keys());
    const take = (t, p) => { owner[t] = p; free.delete(t); };
    const homes = [pick(g, N)];
    while (homes.length < count) {
      const far = shuffle(g, [...free]).reduce((a, b) => (Math.min(...homes.map((h) => STEPS[h][b])) > Math.min(...homes.map((h) => STEPS[h][a])) ? b : a));
      homes.push(far);
    }
    shuffle(g, homes).forEach(take);
    for (let p = 0; free.size; p = (p + 1) % count) {
      // Next door if possible, and snug: the free land with the most neighbours already ours.
      const near = (t) => NEIGHBOURS[t].filter((n) => owner[n] === p).length;
      take(shuffle(g, [...free]).reduce((a, b) => (near(b) - STEPS[homes[p]][b] / 4 > near(a) - STEPS[homes[p]][a] / 4 ? b : a)), p);
    }
    g.owner = owner;
    const bonus = g.players.map((_, p) => isStrategy(g) ? supplied(g, p).length : CONTINENTS.reduce((n, c) => n + (holdsContinent(g, p, c.id) ? c.bonus : 0), 0));
    const loose = g.players.reduce((n, _, p) => n + landsOf(g, p).length - supplied(g, p).length, 0);
    const score = (Math.max(...bonus) - Math.min(...bonus)) * 100 + Math.max(...bonus) * 20 + loose;
    if (!best || score < best.score) best = { owner, score };
  }
  g.owner = best.owner;
  if (isStrategy(g)) { // whoever drafts first gets no favours
    const seats = shuffle(g, [...Array(count).keys()]);
    g.owner = g.owner.map((p) => seats[p]);
  }
}

/** Conquest and Strategy: win by holding ground, not crowns. */
export const isGround = (g) => g.mode === 'conquest' || isStrategy(g);
export const isStrategy = (g) => g.mode === 'strategy';

function startConquest(g, lands, steady, goal) {
  if (isStrategy(g)) Object.assign(g, { orders: ORDERS, scoreGoal: goal, raised: null });
  g.lands = lands; // to win, at first
  g.steady = steady; // the last round before that number starts to fall
  g.fresh = []; // lands taken since their owner's last turn began: they defend with one die
  g.trail = null; // { from, to } of the last win, while armies can still be shifted between them
  g.move = null; // { from, to } once this turn's one move is made
  const count = g.players.length;
  // One of each among the rivals before any repeats.
  const tempers = [...shuffle(g, [...TEMPERS]), ...shuffle(g, [...TEMPERS])];
  g.players.filter((p) => !p.human).forEach((p, i) => { p.temper ??= tempers[i]; });
  g.turn = g.first = pick(g, count);
  // Going later is a handicap, so later players start with a few more armies.
  g.players.forEach((_, p) => {
    const mine = landsOf(g, p);
    for (let i = Math.round(((p - g.first + count) % count) * (isStrategy(g) ? LATE_STRATEGY : LATE)[count]); i > 0; i--) g.armies[mine[pick(g, mine.length)]]++;
  });
  if (isStrategy(g)) {
    g.phase = 'attack';
    g.players[g.turn].score = points(g, g.turn);
  } else g.pool = income(g, g.turn).total;
  return g;
}
const LATE = { 2: 16, 3: 2, 4: 1, 5: 1, 6: 1 }; // tuned with npm run simulate
const LATE_STRATEGY = { 2: 8, 3: 3, 4: 2, 5: 1, 6: 1 };

const GUARD = 3; // armies that stay behind on a crown land when the rest move on
const GARRISON = 7; // armies a crown land starts with, taken from its owner's other lands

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
export const isClosing = (g, p) => !isGround(g) && g.players[p].alive && g.players[p].score + crownsOf(g, p).length >= g.crownGoal;

/** Conquest: lands needed to win. After a while it drops by one every round, so every game ends. */
export const landGoal = (g) => g.lands - Math.max(0, g.round - g.steady);
/** Conquest: what that number will be when player p's next turn begins. */
export function nextGoal(g, p) {
  const place = (q) => (q - g.first + g.players.length) % g.players.length;
  return landGoal({ ...g, round: g.round + (place(p) <= place(g.turn) ? 1 : 0) });
}
/** Conquest: wins as their next turn begins, unless enough lands are taken back first. */
export const isClaiming = (g, p) => g.players[p].alive && (isStrategy(g) ? g.players[p].score + points(g, p) >= g.scoreGoal : isGround(g) && landsOf(g, p).length >= nextGoal(g, p));

/** Strategy: what player p would score now: the lands in their biggest joined group. */
export const points = (g, p) => supplied(g, p).length;
export const isFresh = (g, t) => g.mode === 'conquest' && g.fresh.includes(t);

// --- Questions ------------------------------------------------------------------

export function landsOf(g, p) {
  const out = [];
  for (let t = 0; t < N; t++) if (g.owner[t] === p) out.push(t);
  return out;
}
export const holdsContinent = (g, p, id) => CONTINENT_LANDS[id].every((t) => g.owner[t] === p);

/** Conquest: the player's biggest stretch of connected lands. Only these bring armies. */
export function supplied(g, p) {
  const left = new Set(landsOf(g, p));
  let best = [];
  for (const t of left) {
    const group = [t, ...connected(g, t)];
    group.forEach((l) => left.delete(l));
    if (group.length > best.length) best = group;
  }
  return best;
}

export function income(g, p) {
  const lands = (isGround(g) ? supplied(g, p) : landsOf(g, p)).length;
  const base = Math.max(3, Math.floor(lands / 3));
  const continents = CONTINENTS.filter((c) => holdsContinent(g, p, c.id));
  return { base, continents, total: base + continents.reduce((n, c) => n + c.bonus, 0) };
}

export const enemiesNear = (g, t) => NEIGHBOURS[t].filter((n) => g.owner[n] !== g.owner[t]);
/** How many of the armies left after a win move in: all but one, or all but 3 out of a crown land. */
const movers = (g, from, left) => Math.max(1, left - (g.crowns.includes(from) ? GUARD : 1));
export const advance = (g) => movers(g, g.occupy.from, g.armies[g.occupy.from]);
export const canAttackFrom = (g, t) => !g.move && g.owner[t] === g.turn && g.armies[t] > 1 && enemiesNear(g, t).length > 0;

/** Every land reachable from t through its owner's own lands. */
export function connected(g, t) {
  const seen = new Set([t]);
  for (const s of seen) for (const n of NEIGHBOURS[s]) if (g.owner[n] === g.owner[t]) seen.add(n);
  seen.delete(t);
  return seen;
}

// --- Reinforce --------------------------------------------------------------------

export function place(g, t, n = 1) {
  need(g.phase === 'reinforce', 'Not placing armies now');
  need(g.owner[t] === g.turn, 'Not your land');
  need(n > 0 && n <= g.pool, 'Not enough armies left');
  g.armies[t] += n;
  g.pool -= n;
  g.placed.push([t, n]);
}

/** Strategy: one order for fresh armies on a land of yours. The latest can be taken back. */
export function raise(g, t) {
  need(isStrategy(g) && g.phase === 'attack' && g.orders > 0, 'No orders left');
  need(g.owner[t] === g.turn, 'Not your land');
  g.armies[t] += RAISE;
  g.orders--;
  g.raised = t;
  g.trail = g.move = null;
}
export function undoRaise(g) {
  need(g.raised !== null, 'Nothing to undo');
  g.armies[g.raised] -= RAISE;
  g.orders++;
  g.raised = null;
}

export const cashValue = (g, p = g.turn) => CASH[Math.min(5, g.players[p].cards)] ?? 0;

/** Conquest: swap 3 to 5 cards for armies, before attacking. */
export function cashIn(g) {
  need(g.mode === 'conquest' && g.phase === 'reinforce', 'Cannot cash in now');
  const n = cashValue(g);
  need(n, 'Needs 3 cards');
  g.players[g.turn].cards -= Math.min(5, g.players[g.turn].cards);
  g.traded += n;
  g.pool += n;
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

/** The most dice each side rolls for a land: [attacker, defender]. Strategy: cut-off lands defend with one. */
export function diceFor(g, to) {
  if (isStrategy(g)) return [3, joinedTo(g, to) ? 2 : 1];
  return [3, isFresh(g, to) ? 1 : 2];
}
// Strategy: is this land in its owner's biggest joined group? Remembered, as it is asked often.
const joins = new Map();
function joinedTo(g, t) {
  const key = g.owner.join();
  let set = joins.get(key);
  if (!set) {
    if (joins.size > 4000) joins.clear();
    joins.set(key, (set = new Set(g.players.flatMap((_, p) => supplied(g, p)))));
  }
  return set.has(t);
}

/** One battle by the classic dice, up to these many each, ties to the defender, until it is settled. */
function battle(g, a, d, [sent, most]) {
  while (a > 1 && d > 0) {
    const attack = dice(g, Math.min(sent, a - 1));
    const defend = dice(g, Math.min(most, d));
    for (let i = 0; i < Math.min(attack.length, defend.length); i++) attack[i] > defend[i] ? d-- : a--;
  }
  return { a, d };
}

/** An attack: the battle is rolled three times and the middle result counts, for everyone. */
export function blitz(g, from, to) {
  need(g.phase === 'attack' && (isStrategy(g) ? g.orders > 0 : !g.move), 'Not attacking now');
  need(g.owner[from] === g.turn && g.armies[from] > 1, 'Need 2 or more armies to attack');
  need(NEIGHBOURS[from].includes(to) && g.owner[to] !== g.turn, 'Cannot attack there');
  g.placed = [];
  g.trail = null;
  if (isStrategy(g)) { g.orders--; g.move = g.raised = null; }
  const [a, d] = [g.armies[from], g.armies[to]];
  const roll = diceFor(g, to);
  const end = [0, 1, 2].map(() => battle(g, a, d, roll)).sort((x, y) => x.a - x.d - (y.a - y.d))[1];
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
  if (g.mode === 'conquest' && !g.fresh.includes(to)) g.fresh.push(to);
  const max = g.armies[from] - 1;
  g.occupy = { from, to, min: 1, max };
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
  if (isGround(g)) g.trail = { from, to };
}

/** Conquest: after a win, change how many armies stay behind, until the next battle. */
export function leave(g, n) {
  need(g.phase === 'attack' && g.trail && !g.move, 'Nothing to shift');
  const { from, to } = g.trail;
  const all = g.armies[from] + g.armies[to];
  need(n >= 1 && n < all, 'Both lands need an army');
  g.armies[from] = n;
  g.armies[to] = all - n;
}

/** Conquest: the one move a turn, through your own connected lands. Ends attacking; the amount can still change.
 * Strategy: any number, each for one order. */
export function fortify(g, from, to, n) {
  need(isGround(g) && g.phase === 'attack', 'Not moving now');
  const same = g.move && g.move.from === from && g.move.to === to;
  if (isStrategy(g) && !same) {
    need(g.orders > 0, 'No orders left');
    g.move = g.raised = null; // the last one stands
  }
  need(!g.move || same, 'One move a turn');
  need(g.owner[from] === g.turn && connected(g, from).has(to), 'Not connected');
  const back = g.move?.n ?? 0;
  need(n >= 1 && n < g.armies[from] + back, 'One army must stay');
  g.armies[from] += back - n;
  g.armies[to] += n - back;
  if (isStrategy(g) && !same) g.orders--;
  g.move = { from, to, n };
  g.trail = null;
}
export function undoFortify(g) {
  need(g.move, 'No move to undo');
  g.armies[g.move.from] += g.move.n;
  g.armies[g.move.to] -= g.move.n;
  g.move = null;
  if (isStrategy(g)) g.orders++;
}

function win(g) {
  if (!isGround(g)) g.players[g.turn].score += crownsOf(g, g.turn).length;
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

function nextPlayer(g) {
  g.captured = false;
  do {
    g.turn = (g.turn + 1) % g.players.length;
    if (g.turn === g.first) g.round++;
  } while (!g.players[g.turn].alive);
}

/** Conquest: nobody marches by themselves. Whoever still holds enough lands as their turn begins wins. */
function passOn(g) {
  if (isStrategy(g)) Object.assign(g, { orders: ORDERS, raised: null });
  else if (g.captured) g.players[g.turn].cards++;
  g.trail = g.move = null;
  nextPlayer(g);
  g.placed = [];
  g.traded = 0;
  if (isStrategy(g)) g.players[g.turn].score += points(g, g.turn);
  if (isStrategy(g) ? g.players[g.turn].score >= g.scoreGoal : landsOf(g, g.turn).length >= landGoal(g)) {
    g.phase = 'over';
    g.winner = g.turn;
    return [];
  }
  g.fresh = g.fresh.filter((t) => g.owner[t] !== g.turn);
  if (isStrategy(g)) {
    g.phase = 'attack'; // fresh armies are an order like any other
    return [];
  }
  g.phase = 'reinforce';
  g.pool = income(g, g.turn).total;
  if (g.players[g.turn].cards >= 5) cashIn(g); // a full hand is cashed for you
  return [];
}

/** Ends the turn: march up, score crowns, take a card. Returns the marches: [{ path, n }]. */
export function endTurn(g) {
  need(g.phase === 'attack', 'Place every army first');
  if (isGround(g)) return passOn(g);
  const moved = march(g);
  const me = g.players[g.turn];
  if (isClosing(g, g.turn)) {
    win(g);
    return moved;
  }
  me.score += crownsOf(g, g.turn).length;
  if (g.captured) me.cards++;
  nextPlayer(g);
  const now = g.players[g.turn];
  g.phase = 'reinforce';
  g.placed = [];
  g.pool = income(g, g.turn).total;
  g.traded = 0; // armies from cards this turn
  while (now.cards >= CARDS_PER_SET) {
    g.traded += SET_ARMIES;
    now.cards -= CARDS_PER_SET;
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
function endings(a, d, most = 2, sent = 3) {
  const key = ((a * 1000 + d) * 3 + most) * 4 + sent;
  let out = battles.get(key);
  if (out) return out;
  out = new Float64Array(a + d + 1);
  if (a === 1 || d === 0) out[a] = 1; // margin a - d, plus d
  else {
    const [A, D] = [Math.min(sent, a - 1), Math.min(most, d)];
    const pairs = Math.min(A, D);
    for (let k = 0; k <= pairs; k++) {
      const lostD = pairs - k;
      endings(a - k, d - lostD, most, sent).forEach((p, i) => { out[i + lostD] += rollOdds[`${A}${D}`][k] * p; });
    }
  }
  battles.set(key, out);
  return out;
}

/** The same for the middle one of three battles. */
const middles = new Map();
function middle(a, d, most = 2, sent = 3) {
  const key = ((a * 1000 + d) * 3 + most) * 4 + sent;
  let out = middles.get(key);
  if (out) return out;
  const upTo = (s) => s * s * (3 - 2 * s); // chance that two of the three are this low
  let sum = 0;
  out = endings(a, d, most, sent).map((p) => {
    const before = upTo(sum);
    sum = Math.min(1, sum + p);
    return upTo(sum) - before;
  });
  middles.set(key, out);
  return out;
}

/** Chance that `a` armies take this land from its owner right now. */
export function chance(g, a, to) {
  const [sent, most] = diceFor(g, to);
  return winChance(a, g.armies[to], most, sent);
}

const chances = new Map();
/** Chance that an attack with `a` armies takes a land held by `d`, who roll at most `most` dice against `sent`. */
export function winChance(a, d, most = 2, sent = 3) {
  const key = ((a * 1000 + d) * 3 + most) * 4 + sent;
  if (!chances.has(key)) chances.set(key, middle(a, d, most, sent).reduce((n, p, i) => (i - d >= 2 ? n + p : n), 0));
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
      const [sent, most] = diceFor(g, path[i]);
      middle(a, d, most, sent).forEach((q, k) => {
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
