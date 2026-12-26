// Computer opponents. aiStep() makes one move and reports it so the screen can
// animate each step; call it until the turn passes on.
import { CONTINENTS, CONTINENT_LANDS, LANDS } from './world.js';
import * as E from './engine.js';

const continentOf = (t) => LANDS[t].continent;
const isBorder = (g, t) => E.enemiesNear(g, t).length > 0;
const threat = (g, t) => E.enemiesNear(g, t).reduce((n, e) => n + g.armies[e] - 1, 0);

/** The continent this player is closest to owning (or must take next). */
function targetContinent(g, p) {
  let best = null;
  for (const c of CONTINENTS) {
    const lands = CONTINENT_LANDS[c.id];
    const mine = lands.filter((t) => g.owner[t] === p);
    if (mine.length === lands.length) continue;
    const own = lands.reduce((n, t) => n + (g.owner[t] === p ? g.armies[t] : 0), 0);
    const foe = lands.reduce((n, t) => n + (g.owner[t] !== p ? g.armies[t] : 0), 0);
    const score = (own + 3) / (own + foe + 3) + mine.length / lands.length + (c.bonus / lands.length) * 0.4;
    if (!best || score > best.score) best = { id: c.id, score };
  }
  return best && best.id;
}

/** How much taking `to` is worth to player p. */
function prize(g, p, to, target) {
  const foe = g.owner[to];
  const c = CONTINENTS.find((k) => k.id === continentOf(to));
  let v = 1;
  if (c.id === target) v += 3;
  const left = CONTINENT_LANDS[c.id].filter((t) => g.owner[t] !== p).length;
  if (left === 1) v += c.bonus * 1.5;
  if (E.holdsContinent(g, foe, c.id)) v += c.bonus;
  const foeLands = E.landsOf(g, foe);
  const foeArmies = foeLands.reduce((n, t) => n + g.armies[t], 0);
  if (foeLands.length <= 3 && foeArmies <= 12) v += 4 + g.players[foe].cards.length * 2;
  if (!g.captured) v += 2;
  if (E.linesOf(g, foe).some((l) => l.path.includes(to))) v += 1; // cut their supply
  if (g.goal - E.landsOf(g, p).length <= 3) v += 4;
  return v;
}

function bestAttack(g, p, extra = 0) {
  const easy = g.players[p].level === 'easy';
  const target = targetContinent(g, p);
  let best = null;
  for (const from of E.landsOf(g, p)) {
    const a = g.armies[from] + extra;
    if (a < 2) continue;
    for (const to of E.enemiesNear(g, from)) {
      const chance = E.winChance(a, g.armies[to]);
      const value = easy ? 1 : prize(g, p, to, target);
      const min = extra ? 0 : easy ? 0.75 : value >= 6 ? 0.55 : 0.68;
      if (chance < min) continue;
      const score = value * chance + (a - g.armies[to]) * 0.05;
      if (!best || score > best.score) best = { from, to, score };
    }
  }
  return best;
}

function reinforce(g, p) {
  if (E.findSet(g, p)) return { type: 'trade', ...E.trade(g) };
  if (g.pool === 0) {
    E.startAttack(g);
    return { type: 'phase' };
  }
  const borders = E.landsOf(g, p).filter((t) => isBorder(g, t));
  if (g.players[p].level === 'easy') {
    const t = borders[g.pool % borders.length];
    const n = Math.min(g.pool, 2);
    E.place(g, t, n);
    return { type: 'place', to: t, n };
  }
  // Shore up a continent we hold if its gate is weak, otherwise mass for a push.
  const weak = borders
    .filter((t) => E.holdsContinent(g, p, continentOf(t)))
    .map((t) => ({ t, gap: Math.ceil(threat(g, t) * 0.6) - g.armies[t] }))
    .filter((w) => w.gap > 0)
    .sort((a, b) => b.gap - a.gap)[0];
  if (weak && g.placed.length < 2) {
    const n = Math.max(1, Math.min(g.pool, weak.gap, Math.ceil(g.pool / 2)));
    E.place(g, weak.t, n);
    return { type: 'place', to: weak.t, n };
  }
  const push = bestAttack(g, p, g.pool);
  const to = push ? push.from : borders[0];
  const n = g.pool;
  E.place(g, to, n);
  return { type: 'place', to, n };
}

function attack(g, p) {
  const easy = g.players[p].level === 'easy';
  const plan = easy && g.captured && g.seed % 2 ? null : bestAttack(g, p);
  if (!plan) {
    E.endAttack(g);
    return { type: 'phase' };
  }
  const foe = g.owner[plan.to];
  return { type: 'attack', from: plan.from, to: plan.to, foe, ...E.blitz(g, plan.from, plan.to) };
}

function occupy(g, p) {
  const { from, to, min, max } = g.occupy;
  let n = max;
  if (isBorder(g, from)) {
    const back = threat(g, from);
    const front = threat(g, to);
    const guard = E.holdsContinent(g, p, continentOf(from)) ? 1.5 : 0.6;
    if (front === 0) n = min;
    else n = Math.round((max * front) / (front + back * guard));
  }
  n = Math.max(min, Math.min(max, n));
  E.occupy(g, n);
  return { type: 'occupy', from, to, n };
}

const MAX_LINES = 2; // keeps the map readable

function supply(g, p) {
  const spare = (t) => (isBorder(g, t) ? 0 : g.armies[t] - 1);
  for (const l of E.linesOf(g, p)) {
    if (E.isCut(g, l) || isBorder(g, l.path[0]) || !isBorder(g, l.path.at(-1)) || !l.path.some(spare)) E.dropLine(g, l.path[0]);
  }
  while (E.linesOf(g, p).length < MAX_LINES) {
    const served = new Set(E.linesOf(g, p).flatMap((l) => l.path));
    const from = E.landsOf(g, p).filter((t) => spare(t) && !served.has(t)).sort((a, b) => spare(b) - spare(a))[0];
    if (from === undefined) break;
    const front = [...E.connected(g, from)].filter((t) => isBorder(g, t));
    if (!front.length) break;
    const need = (t) => threat(g, t) - g.armies[t];
    E.setLine(g, from, front.reduce((a, b) => (need(b) > need(a) ? b : a)));
  }
  const top = E.endTurn(g).sort((a, b) => b.n - a.n)[0];
  return top ? { type: 'fortify', from: top.path[0], to: top.path.at(-1), n: top.n } : { type: 'end' };
}

function fortify(g) {
  const p = g.turn;
  if (g.supply) return supply(g, p);
  let best = null;
  for (const from of E.landsOf(g, p)) {
    if (g.armies[from] < 2 || isBorder(g, from)) continue;
    for (const to of E.connected(g, from)) {
      if (!isBorder(g, to)) continue;
      const score = (g.armies[from] - 1) * 10 + threat(g, to) - g.armies[to];
      if (!best || score > best.score) best = { from, to, score };
    }
  }
  if (!best) {
    E.endTurn(g);
    return { type: 'end' };
  }
  const n = g.armies[best.from] - 1;
  E.fortify(g, best.from, best.to, n);
  return { type: 'fortify', from: best.from, to: best.to, n };
}

export function aiStep(g) {
  const p = g.turn;
  if (g.phase === 'reinforce') return reinforce(g, p);
  if (g.phase === 'attack') return attack(g, p);
  if (g.phase === 'occupy') return occupy(g, p);
  if (g.phase === 'fortify') return fortify(g);
  return { type: 'over' };
}
