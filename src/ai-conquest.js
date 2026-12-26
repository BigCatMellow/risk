// Computer opponents for Conquest. Each has a temper, so some overreach and some sit tight.
import { CONTINENTS, CONTINENT_LANDS, LANDS, NEIGHBOURS } from './world.js';
import * as E from './engine.js';

/**
 * min: lowest chance they attack at; hold: how much of the biggest army next door theirs must
 * match after a win; cash: cards they wait for. Settings come from tools/simulate.js:
 * steady and careful win more, bold still wins its share.
 */
export const TEMPER = {
  bold: { min: 0.55, hold: 0, cash: 3 },
  steady: { min: 0.75, hold: 0.4, cash: 4 },
  careful: { min: 0.8, hold: 1.2, cash: 5 },
};
const temper = (g, p) => TEMPER[g.players[p].temper] ?? TEMPER.steady;
const easy = (g, p) => g.players[p].level === 'easy';

/** The biggest army that could strike t, leaving out one land. */
const danger = (g, t, but = -1) => Math.max(0, ...E.enemiesNear(g, t).filter((e) => e !== but).map((e) => g.armies[e] - 1));
const armiesOf = (g, p) => E.landsOf(g, p).reduce((n, t) => n + g.armies[t], 0);

/** The continent this player is closest to owning. */
function targetContinent(g, p) {
  let best = null;
  for (const c of CONTINENTS) {
    const lands = CONTINENT_LANDS[c.id];
    const mine = lands.filter((t) => g.owner[t] === p);
    if (mine.length === lands.length) continue;
    const sum = (list) => list.reduce((n, t) => n + g.armies[t], 0);
    const score = (sum(mine) + 3) / (sum(lands) + 3) + mine.length / lands.length + (c.bonus / lands.length) * 0.4;
    if (!best || score > best.score) best = { id: c.id, score };
  }
  return best?.id;
}

/** Whoever wins next unless stopped, soonest first; -1 if nobody. */
function claimant(g, p) {
  const n = g.players.length;
  for (let i = 1; i < n; i++) if (E.isClaiming(g, (p + i) % n)) return (p + i) % n;
  return -1;
}

/** How much taking `to` is worth. supply: each player's connected lands. */
function prize(g, p, to, target, supply) {
  const foe = g.owner[to];
  const c = CONTINENTS.find((k) => k.id === LANDS[to].continent);
  const foeLands = E.landsOf(g, foe).length;
  const goal = E.landGoal(g);
  let v = 1;
  if (c.id === target) v += 3;
  if (CONTINENT_LANDS[c.id].filter((t) => g.owner[t] !== p).length === 1) v += c.bonus * 1.5;
  if (E.holdsContinent(g, foe, c.id)) v += c.bonus * 1.3;
  if (!g.captured) v += 2;
  if (foeLands <= 4 && armiesOf(g, foe) <= 14) v += 3 + g.players[foe].cards * 2.5; // finish them, take their cards
  if (foeLands >= goal - 5) v += 3; // hold back the leader
  if (E.isFresh(g, to)) v += 2; // strike while it is weak
  if (E.landsOf(g, p).length >= goal - 4) v += 2; // the goal is close
  const [mine, theirs] = [supply[p], supply[foe]];
  if (!NEIGHBOURS[to].some((n) => mine.has(n))) v -= 1; // pays nothing out there
  else if (NEIGHBOURS[to].some((n) => g.owner[n] === p && !mine.has(n))) v += 1.5; // joins my lands up
  if (theirs.has(to) && NEIGHBOURS[to].filter((n) => theirs.has(n)).length === 2) v += 0.7; // may cut them in two
  return v;
}

/** The attack worth making now, with `extra` armies still to place. */
function bestAttack(g, p, extra = 0) {
  const t = temper(g, p);
  const rival = easy(g, p) ? -1 : claimant(g, p);
  const target = targetContinent(g, p);
  const supply = g.players.map((_, q) => new Set(E.supplied(g, q)));
  let best = null;
  for (const from of E.landsOf(g, p)) {
    const a = g.armies[from] + extra;
    if (a < 2) continue;
    for (const to of E.enemiesNear(g, from)) {
      const odds = E.chance(g, a, to);
      const urgent = g.owner[to] === rival;
      const value = prize(g, p, to, target, supply) + (urgent ? 30 : 0);
      if (!extra && !urgent) {
        const big = value >= 8;
        if (odds < t.min - (big ? 0.08 : 0)) continue;
        // Will the army that arrives stand up to what is next door?
        const left = a - 1 - g.armies[to] * 0.85;
        if (left < danger(g, to, from) * t.hold * (!g.captured || big ? 0.6 : 1)) continue;
        // Do not walk off the gate to a continent we hold.
        const home = LANDS[from].continent;
        if (t.hold && LANDS[to].continent !== home && E.holdsContinent(g, p, home) && left < danger(g, from, to) * t.hold) continue;
      }
      if (urgent && !extra && odds < 0.25) continue;
      const score = value * odds + (a - g.armies[to]) * 0.05;
      if (!best || score > best.score) best = { from, to, score };
    }
  }
  return best;
}

function place(g, t, n) {
  E.place(g, t, n);
  return { type: 'place', to: t, n };
}

function reinforce(g, p) {
  const t = temper(g, p);
  const urgent = !easy(g, p) && claimant(g, p) >= 0;
  if (E.cashValue(g)) {
    // Cash in when the hand is big enough, when someone must be stopped, or when others may come for it.
    const fair = g.armies.reduce((a, b) => a + b, 0) / g.players.filter((q) => q.alive).length;
    if (g.players[p].cards >= t.cash || urgent || armiesOf(g, p) < 0.7 * fair) E.cashIn(g);
  }
  if (g.pool === 0) {
    E.startAttack(g);
    return { type: 'phase' };
  }
  const borders = E.landsOf(g, p).filter((l) => E.enemiesNear(g, l).length);
  if (easy(g, p)) return place(g, borders[g.pool % borders.length], Math.min(g.pool, 2));
  return place(g, bestAttack(g, p, g.pool)?.from ?? borders[0], g.pool);
}

/** The turn's one move: the biggest idle army to the front that needs it most. */
function regroup(g, p) {
  const from = E.landsOf(g, p).filter((t) => g.armies[t] > 1 && !E.enemiesNear(g, t).length).sort((a, b) => g.armies[b] - g.armies[a])[0];
  if (from === undefined) return null;
  const need = (t) => danger(g, t) - g.armies[t] + (E.holdsContinent(g, p, LANDS[t].continent) ? 4 : 0);
  const to = [...E.connected(g, from)].filter((t) => E.enemiesNear(g, t).length).sort((a, b) => need(b) - need(a))[0];
  if (to === undefined) return null;
  const n = g.armies[from] - 1;
  E.fortify(g, from, to, n);
  return { type: 'march', from, to, n };
}

function attack(g, p) {
  const plan = easy(g, p) && g.captured && g.seed % 2 ? null : bestAttack(g, p);
  if (!plan) {
    const moved = regroup(g, p);
    E.endTurn(g);
    return moved ?? { type: 'end' };
  }
  const { from, to } = plan;
  return { type: 'attack', from, to, foe: g.owner[to], ...E.blitz(g, from, to) };
}

function occupy(g, p) {
  const { from, to, min, max } = g.occupy;
  const { hold } = temper(g, p);
  const back = hold && danger(g, from);
  let n = max;
  // Armies win by staying together: split only to keep a gate shut, or turn back from a dead end.
  if (back && !danger(g, to)) n = min;
  else if (back && E.holdsContinent(g, p, LANDS[from].continent)) n = max - Math.min(Math.ceil(back * hold), Math.floor(max / 2));
  E.occupy(g, n);
  return { type: 'occupy', from, to, n };
}

export function conquestStep(g) {
  const p = g.turn;
  if (g.phase === 'reinforce') return reinforce(g, p);
  if (g.phase === 'attack') return attack(g, p);
  if (g.phase === 'occupy') return occupy(g, p);
  return { type: 'over' };
}
