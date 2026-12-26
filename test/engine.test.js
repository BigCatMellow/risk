import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDS, NEIGHBOURS, CONTINENTS, CONTINENT_LANDS } from '../src/world.js';
import { SHAPES } from '../src/map-data.js';
import * as E from '../src/engine.js';
import { aiStep } from '../src/ai.js';

const id = (s) => LANDS.findIndex((l) => l.id === s);
const game = (n = 3, seed = 1) => E.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, level: 'normal' })), seed });
/** A tidy board: player 1 owns everything with 1 army except what you hand out. */
function board(mine, extra = {}) {
  const g = game(3, 5);
  g.crowns = [];
  g.turn = g.first = 0;
  g.owner.fill(1);
  g.armies.fill(1);
  g.owner[id('argentina')] = 2;
  for (const [land, n] of Object.entries(mine)) [g.owner[id(land)], g.armies[id(land)]] = [0, n];
  return Object.assign(g, extra);
}
const total = (g) => g.armies.reduce((a, b) => a + b, 0) + g.pool;

test('board: 42 lands, 6 continents, two-way borders, a shape each', () => {
  assert.equal(LANDS.length, 42);
  assert.deepEqual(CONTINENTS.map((c) => CONTINENT_LANDS[c.id].length), [9, 4, 7, 6, 12, 4]);
  NEIGHBOURS.forEach((list, a) => list.forEach((b) => assert.ok(b >= 0 && NEIGHBOURS[b].includes(a), `${LANDS[a].id}-${LANDS[b]?.id}`)));
  assert.equal(NEIGHBOURS.flat().length / 2, 83);
  assert.ok(SHAPES.length === 42 && SHAPES.every((s) => s.d.length > 20));
});

test('set-up deals every land and the right number of armies', () => {
  for (let n = 2; n <= 6; n++) {
    const g = game(n, n);
    for (let p = 0; p < n; p++) {
      const lands = E.landsOf(g, p);
      assert.ok(Math.abs(lands.length - 42 / n) < 1);
      const extra = lands.reduce((s, t) => s + g.armies[t], 0) - E.START_ARMIES[n];
      const late = (p - g.first + n) % n; // later players start with more
      assert.equal(extra, late * ({ 2: 6, 3: 2 }[n] ?? 0));
    }
  }
});

test('income: minimum 3, one per 3 lands, plus continents', () => {
  assert.equal(E.income(board({ japan: 1 }), 0).total, 3);
  const oz = Object.fromEntries(CONTINENT_LANDS.au.map((t) => [LANDS[t].id, 1]));
  assert.equal(E.income(board(oz), 0).total, 5);
  assert.equal(E.income(board(oz), 1).total, Math.floor(37 / 3) + 5 + 5 + 3 + 7);
});

test('placing: own lands only, all of it, and undo gives it back', () => {
  const g = board({ japan: 1 }, { pool: 3 });
  assert.throws(() => E.place(g, id('china')));
  assert.throws(() => E.startAttack(g));
  E.place(g, id('japan'), 3);
  E.undoPlace(g);
  assert.equal(g.pool, 3);
  E.place(g, id('japan'), 3);
  E.startAttack(g);
  assert.equal(g.armies[id('japan')], 4);
});

test('attack: legality, losses, capture and earning a card', () => {
  const g = board({ japan: 20, brazil: 1 }, { phase: 'attack' });
  assert.throws(() => E.blitz(g, id('japan'), id('china')), /Cannot attack/);
  assert.throws(() => E.blitz(g, id('brazil'), id('peru')), /2 or more/);
  g.armies[id('kamchatka')] = 2;
  const r = E.blitz(g, id('japan'), id('kamchatka'));
  assert.equal(r.lostD, 2);
  assert.equal(g.phase, 'occupy');
  assert.equal(g.occupy.max, g.armies[id('japan')] - 1);
  assert.throws(() => E.occupy(g, g.occupy.min - 1));
  E.occupy(g, g.occupy.max);
  assert.equal(g.armies[id('japan')], 1);
  E.endTurn(g);
  assert.equal(g.players[0].cards, 1);
  assert.equal(g.turn, 1);
});

test('end of turn: armies with no enemy beside them march to the nearest front', () => {
  const g = board({}, { phase: 'attack', crowns: [id('siam'), id('peru')] });
  for (const l of [...CONTINENT_LANDS.au.map((t) => LANDS[t].id), 'siam']) g.owner[id(l)] = 0;
  g.armies[id('eaustralia')] = 6;
  g.crowns.push(id('newguinea'));
  g.armies[id('newguinea')] = 5; // a crown land keeps 3
  const moved = E.endTurn(g);
  assert.deepEqual(['eaustralia', 'newguinea', 'siam'].map((l) => g.armies[id(l)]), [1, 3, 8]);
  assert.ok(moved.every((m) => m.path.at(-1) === id('siam')));
});

test('crowns: score as the turn ends, and the one that reaches the goal wins at once', () => {
  const g = board({ japan: 50 }, { phase: 'attack', crowns: [id('japan'), id('mongolia'), id('peru')] });
  g.players[0].score = 9;
  E.endTurn(g);
  assert.equal(g.players[0].score, 10);
  Object.assign(g, { turn: 0, phase: 'attack' });
  E.blitz(g, id('japan'), id('mongolia'));
  assert.deepEqual([g.phase, g.winner, g.players[0].score], ['over', 0, 12]);
  assert.ok(g.armies.every((n) => n > 0));
});

test('crowns: one each (two each for 2 players), 7 armies or more, spread out', () => {
  for (let s = 0; s < 60; s++) {
    const n = 2 + (s % 5);
    const g = game(n, s);
    g.players.forEach((_, p) => assert.equal(E.crownsOf(g, p).length, n === 2 ? 2 : 1));
    assert.ok(g.crowns.every((c) => g.armies[c] >= 7));
    if (n < 5) g.crowns.forEach((a) => g.crowns.forEach((b) => assert.ok(!NEIGHBOURS[a].includes(b))));
  }
});

test('cards: every third brings 5 armies', () => {
  const g = board({ japan: 1 }, { phase: 'attack' });
  g.players[1].cards = 7;
  const base = E.income(g, 1).total;
  E.endTurn(g);
  assert.deepEqual([g.pool, g.traded, g.players[1].cards], [base + 10, 10, 1]);
});

test('knocking a player out takes their cards and skips their turn', () => {
  const g = board({ peru: 50 }, { phase: 'attack' });
  g.players[0].cards = 1;
  g.players[2].cards = 2;
  assert.equal(E.blitz(g, id('peru'), id('argentina')).eliminated, 2);
  assert.equal(g.players[0].cards, 3);
  E.occupy(g, g.occupy.max);
  E.endTurn(g);
  E.place(g, id('china'), g.pool);
  E.startAttack(g); E.endTurn(g);
  assert.equal(g.turn, 0);
});

test('win chance matches played-out attacks', () => {
  assert.equal(E.winChance(1, 3), 0);
  for (const [a, d] of [[4, 2], [8, 6], [10, 14]]) {
    let wins = 0;
    for (let s = 0; s < 4000; s++) {
      const g = board({ japan: a }, { phase: 'attack', seed: s * 1000003 });
      g.armies[id('mongolia')] = d;
      if (E.blitz(g, id('japan'), id('mongolia')).captured) wins++;
    }
    assert.ok(Math.abs(wins / 4000 - E.winChance(a, d)) < 0.03, `${a}v${d}: ${wins / 4000} vs ${E.winChance(a, d)}`);
  }
});

test('computer games stay legal and finish; saves replay identically', () => {
  for (let s = 0; s < 40; s++) {
    let g = game(2 + (s % 5), s);
    for (let i = 0; g.phase !== 'over'; i++) {
      assert.ok(g.round <= 30, 'game never ended');
      const before = total(g);
      const step = aiStep(g);
      if (step.type === 'attack') assert.equal(total(g), before - step.lostA - step.lostD);
      assert.ok(g.pool >= 0 && g.armies.every((n, t) => n > 0 || g.occupy?.to === t));
      if (i % 50 === 0) g = JSON.parse(JSON.stringify(g));
    }
  }
});


test('fighting through to a far-off land: route and odds match played-out games', () => {
  const setUp = (seed) => {
    const g = board({ japan: 12, brazil: 1 }, { phase: 'attack', seed, crowns: [id('japan')] });
    g.armies[id('china')] = 3;
    g.armies[id('kamchatka')] = 5;
    return g;
  };
  const { path } = E.pathTo(setUp(1), 0, id('china'));
  assert.deepEqual(path.map((t) => LANDS[t].id), ['japan', 'mongolia', 'china']);
  let wins = 0;
  for (let s = 0; s < 4000; s++) {
    const g = setUp(s * 1000003);
    const won = path.slice(1).every((to, i) => {
      if (g.armies[path[i]] < 2 || !E.blitz(g, path[i], to).captured) return false;
      E.occupy(g, E.advance(g));
      return true;
    });
    if (won) wins++;
  }
  assert.ok(Math.abs(wins / 4000 - E.pathChance(setUp(1), path)) < 0.03, `${wins / 4000} vs ${E.pathChance(setUp(1), path)}`);
});

// --- Conquest -------------------------------------------------------------------
const conquest = (mine, extra = {}) => board(mine, { mode: 'conquest', fresh: [], trail: null, move: null, lands: 28, steady: 10, traded: 0, ...extra });

test('conquest: homes are dealt fairly and nobody starts with crowns', () => {
  for (let n = 2; n <= 6; n++)
    for (let seed = 0; seed < 8; seed++) {
      const g = E.newGame({ mode: 'conquest', players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, human: i === 0 })), seed });
      const sizes = g.players.map((_, p) => E.landsOf(g, p).length);
      assert.equal(sizes.reduce((a, b) => a + b), 42);
      assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
      assert.ok(g.armies.every((a) => a >= 1));
      assert.deepEqual(g.crowns, []);
      assert.equal(g.players[0].temper, undefined);
      assert.ok(g.players.slice(1).every((p) => E.TEMPERS.includes(p.temper)));
    }
});

test('conquest: a new land is weak until its owner plays again', () => {
  const g = conquest({ japan: 30 }, { phase: 'attack' });
  E.blitz(g, id('japan'), id('mongolia'));
  E.occupy(g, 1);
  assert.ok(E.isFresh(g, id('mongolia')));
  assert.ok(E.winChance(5, 4, 1) > E.winChance(5, 4, 2));
  assert.equal(E.chance(g, 5, id('mongolia')), E.winChance(5, 1, 1));
  E.endTurn(g);
  assert.ok(E.isFresh(g, id('mongolia')));
  Object.assign(g, { turn: 2, phase: 'attack' });
  E.endTurn(g);
  assert.equal(g.turn, 0);
  assert.ok(!E.isFresh(g, id('mongolia')));
});

test('conquest: odds shown for one-die defence match the dice', () => {
  let won = 0;
  const games = 4000;
  for (let seed = 0; seed < games; seed++) {
    const g = conquest({ japan: 5 }, { phase: 'attack', fresh: [id('mongolia')], seed: seed * 7919 });
    g.armies[id('mongolia')] = 5;
    if (E.blitz(g, id('japan'), id('mongolia')).captured) won++;
  }
  assert.ok(Math.abs(won / games - E.winChance(5, 5, 1)) < 0.03);
});

test('conquest: only the biggest joined group brings armies', () => {
  const na = Object.fromEntries(CONTINENT_LANDS.na.map((t) => [LANDS[t].id, 1]));
  const g = conquest({ ...na, japan: 1, siam: 1, congo: 1 });
  assert.equal(E.supplied(g, 0).length, 9);
  assert.equal(E.income(g, 0).total, 3 + 5); // 12 lands would have been 4
});

test('conquest: win by still holding enough lands when the turn comes back', () => {
  const g = conquest({ japan: 1 }, { phase: 'attack' });
  for (let t = 0; t < 28; t++) g.owner[t] = 0;
  assert.ok(E.isClaiming(g, 0));
  E.endTurn(g);
  assert.notEqual(g.phase, 'over');
  const loss = { ...structuredClone(g), turn: 2, phase: 'attack' };
  loss.owner = loss.owner.map((o, t) => (t < 28 && t > 0 ? 0 : 2));
  E.endTurn(loss);
  assert.equal(loss.phase, 'reinforce');
  Object.assign(g, { turn: 2, phase: 'attack' });
  E.endTurn(g);
  assert.deepEqual([g.phase, g.winner], ['over', 0]);
});

test('conquest: the lands needed fall by one a round, and nextGoal sees it coming', () => {
  const g = conquest({ japan: 1 }, { round: 10 });
  assert.equal(E.landGoal(g), 28);
  assert.equal(E.nextGoal(g, 0), 27); // my next turn is in round 11
  assert.equal(E.nextGoal(g, 1), 28);
  g.round = 13;
  assert.equal(E.landGoal(g), 25);
});

test('conquest: cards are cashed when you like, five at the latest', () => {
  const g = conquest({ japan: 1 }, { pool: 3, lands: 42 }); // player 1 holds nearly everything here
  assert.throws(() => E.cashIn(g), /3 cards/);
  g.players[0].cards = 4;
  E.cashIn(g);
  assert.deepEqual([g.pool, g.players[0].cards], [13, 0]);
  Object.assign(g, { phase: 'attack' });
  g.players[1].cards = 6;
  const base = E.income(g, 1).total;
  E.endTurn(g);
  assert.deepEqual([g.pool, g.players[1].cards], [base + 15, 1]);
});

test('conquest: leaving armies behind and the one move keep every army', () => {
  const g = conquest({ japan: 30, kamchatka: 1 }, { phase: 'attack' });
  E.blitz(g, id('japan'), id('mongolia'));
  E.occupy(g, g.occupy.max);
  const all = total(g);
  E.leave(g, 5);
  assert.equal(g.armies[id('japan')], 5);
  assert.throws(() => E.leave(g, 0));
  E.fortify(g, id('mongolia'), id('kamchatka'), 6);
  E.fortify(g, id('mongolia'), id('kamchatka'), 4); // change of mind
  assert.equal(g.armies[id('kamchatka')], 5);
  assert.equal(total(g), all);
  assert.throws(() => E.fortify(g, id('japan'), id('kamchatka'), 1), /One move/);
  assert.throws(() => E.blitz(g, id('kamchatka'), id('irkutsk')), /Not attacking/);
  E.undoFortify(g);
  assert.equal(g.armies[id('kamchatka')], 1);
  assert.equal(total(g), all);
});

test('conquest: computer games finish at every size and length', () => {
  for (let n = 2; n <= 6; n++)
    for (const [lands, steady] of [[24, 6], [28, 10], [34, 14]])
      for (const level of ['easy', 'normal']) {
        const g = E.newGame({ mode: 'conquest', lands, steady, seed: n * lands, players: Array.from({ length: n }, () => ({ level })) });
        while (g.phase !== 'over') {
          aiStep(g);
          assert.ok(g.phase === 'occupy' || g.armies.every((a) => a >= 1));
          assert.ok(g.round < 50);
        }
      }
});

// --- Strategy -------------------------------------------------------------------

const strategy = (mine, extra = {}) => conquest(mine, { mode: 'strategy', orders: E.ORDERS, scoreGoal: 160, ...extra });

test('strategy: dice come from position', () => {
  const g = strategy({ ukraine: 5 });
  assert.ok(NEIGHBOURS[id('ural')].includes(id('ukraine')));
  assert.deepEqual(E.diceFor(g, id('ural')), [1, 2]);
  const [a, b, c] = NEIGHBOURS[id('ural')].filter((t) => t !== id('ukraine'));
  g.owner[a] = 0;
  assert.deepEqual(E.diceFor(g, id('ural')), [2, 2]);
  g.owner[b] = g.owner[c] = 0;
  assert.equal(E.diceFor(g, id('ural'))[0], 3); // never more than 3
  for (const n of NEIGHBOURS[id('ural')]) g.owner[n] = 0;
  assert.deepEqual(E.diceFor(g, id('ural')), [3, 1]); // cut off from friends
  assert.ok(E.winChance(6, 5, 2, 3) > E.winChance(6, 5, 2, 2));
  assert.ok(E.winChance(6, 5, 2, 2) > E.winChance(6, 5, 2, 1));
});

test('strategy: odds shown match the dice', () => {
  let won = 0;
  const games = 4000;
  for (let seed = 0; seed < games; seed++) {
    const g = strategy({ japan: 8 }, { phase: 'attack', seed: seed * 7919 });
    g.armies[id('mongolia')] = 2;
    if (E.blitz(g, id('japan'), id('mongolia')).captured) won++;
  }
  assert.ok(Math.abs(won / games - E.winChance(8, 2, 2, 1)) < 0.03);
});

test('strategy: three orders, attacks and moves alike, and saved ones pay', () => {
  const g = strategy({ japan: 40, siam: 5, india: 1 }, { phase: 'attack' });
  E.blitz(g, id('japan'), id('mongolia'));
  if (g.phase === 'occupy') E.occupy(g, 1);
  assert.equal(g.orders, 2);
  E.fortify(g, id('siam'), id('india'), 3);
  E.fortify(g, id('siam'), id('india'), 2); // changing the amount is free
  assert.equal(g.orders, 1);
  E.undoFortify(g);
  assert.deepEqual([g.orders, g.armies[id('siam')]], [2, 5]);
  E.endTurn(g);
  assert.equal(g.orders, E.ORDERS);
  Object.assign(g, { turn: 2, phase: 'attack', scoreGoal: 999 });
  E.endTurn(g);
  assert.deepEqual([g.turn, g.pool], [0, E.income(g, 0).total + 2]);
  Object.assign(g, { phase: 'attack', orders: 0 });
  assert.throws(() => E.blitz(g, id('siam'), id('china')), /Not attacking/);
  assert.throws(() => E.fortify(g, id('siam'), id('india'), 1), /No orders/);
});

test('strategy: leading a continent scores, all of it scores double, a tie nothing', () => {
  const g = strategy({ japan: 1 });
  g.owner.fill(1);
  const au = CONTINENT_LANDS.au;
  g.owner[au[0]] = g.owner[au[1]] = 0;
  assert.equal(E.points(g, 0), 0);
  g.owner[au[2]] = 0;
  assert.equal(E.points(g, 0), 2);
  g.owner[au[3]] = 0;
  assert.equal(E.points(g, 0), 4);
  assert.deepEqual(E.income(g, 0).continents, []);
  Object.assign(g, { turn: 2, phase: 'attack' });
  g.players[0].score = 156;
  assert.ok(E.isClaiming(g, 0));
  E.endTurn(g);
  assert.deepEqual([g.phase, g.winner, g.players[0].score], ['over', 0, 160]);
});

test('strategy: computer games finish at every size and length', () => {
  for (let n = 2; n <= 6; n++)
    for (const points of [120, 200])
      for (const level of ['easy', 'normal']) {
        const g = E.newGame({ mode: 'strategy', points, seed: n * points, players: Array.from({ length: n }, () => ({ level })) });
        while (g.phase !== 'over') {
          aiStep(g);
          assert.ok(g.phase === 'occupy' || g.armies.every((a) => a >= 1));
          assert.ok(g.orders >= 0 && g.round < 80);
        }
      }
});
