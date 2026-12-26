import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDS, NEIGHBOURS, CONTINENTS, CONTINENT_LANDS } from '../src/world.js';
import { SHAPES } from '../src/map-data.js';
import * as E from '../src/engine.js';
import { aiStep } from '../src/ai.js';

const id = (s) => LANDS.findIndex((l) => l.id === s);
const game = (n = 3, seed = 1, goal) => E.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, level: 'normal' })), seed, goal });
/** A tidy board: player 1 owns everything with 1 army except what you hand out. */
function board(mine, extra = {}) {
  const g = game(3, 5);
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
      assert.equal(lands.reduce((s, t) => s + g.armies[t], 0), E.START_ARMIES[n]);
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
  // Still undoable after the jump to attacking, but not once a battle is fought.
  E.undoPlace(g);
  assert.deepEqual([g.phase, g.pool, g.armies[id('japan')]], ['reinforce', 3, 1]);
  E.place(g, id('japan'), 3);
  E.startAttack(g);
  E.roll(g, id('japan'), id('kamchatka'));
  assert.throws(() => E.undoPlace(g));
});

test('attack: legality, dice counts, losses and capture', () => {
  const g = board({ japan: 20, brazil: 1 }, { phase: 'attack' });
  assert.throws(() => E.roll(g, id('japan'), id('china')), /Cannot attack/);
  assert.throws(() => E.roll(g, id('brazil'), id('peru')), /2 or more/);
  g.armies[id('kamchatka')] = 2;
  const r = E.roll(g, id('japan'), id('kamchatka'));
  assert.equal(r.attack.length, 3);
  assert.equal(r.defend.length, 2);
  assert.equal(r.lostA + r.lostD, 2);
  if (!r.captured) E.blitz(g, id('japan'), id('kamchatka'));
  assert.equal(g.phase, 'occupy');
  assert.equal(g.occupy.max, g.armies[id('japan')] - 1);
  assert.throws(() => E.occupy(g, g.occupy.min - 1));
  E.occupy(g, g.occupy.max);
  assert.equal(g.armies[id('japan')], 1);
  E.endAttack(g);
  E.endTurn(g);
  assert.equal(g.players[0].cards.length, 1);
  assert.equal(g.turn, 1);
});

test('fortify only along connected lands, leaving one behind', () => {
  const g = board({ japan: 5, mongolia: 1, china: 1, brazil: 1 }, { phase: 'fortify' });
  assert.throws(() => E.fortify(g, id('japan'), id('brazil'), 1));
  assert.throws(() => E.fortify(g, id('japan'), id('china'), 5));
  E.fortify(g, id('japan'), id('china'), 4);
  assert.equal(g.armies[id('china')], 5);
  assert.equal(g.turn, 1);
});

test('cards: sets, wilds, rising value and the +2 land bonus', () => {
  const g = board({ japan: 1 });
  const c = (symbol, land = null) => ({ symbol, land });
  const hand = (...cards) => { g.players[0].cards = cards; return E.findSet(g, 0); };
  assert.equal(hand(c(0), c(0), c(1)), null);
  assert.ok(hand(c(0), c(0), c(0)));
  assert.ok(hand(c(0), c(1), c(2)));
  assert.ok(hand(c(0), c(0), c(-1)));
  hand(c(0, id('japan')), c(1, id('china')), c(2, id('peru')));
  const pool = g.pool;
  assert.deepEqual(E.trade(g), { armies: 4, bonusLand: id('japan') });
  assert.equal(g.pool, pool + 4);
  assert.equal(g.armies[id('japan')], 3);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(E.setValue), [4, 6, 8, 10, 12, 15, 20, 25]);
  // Any five cards hold a set, so being forced to trade can never get stuck.
  for (let i = 0; i < 3 ** 5; i++) assert.ok(hand(...[0, 1, 2, 3, 4].map((k) => c(Math.floor(i / 3 ** k) % 3))));
});

test('knocking a player out takes their cards and forces a trade at 6', () => {
  const g = board({ peru: 50 }, { phase: 'attack' });
  g.players[0].cards = [0, 0, 1].map((symbol) => ({ symbol, land: null }));
  g.players[2].cards = [1, 2, 2].map((symbol) => ({ symbol, land: null }));
  const r = E.blitz(g, id('peru'), id('argentina'));
  assert.equal(r.eliminated, 2);
  E.occupy(g, g.occupy.max);
  assert.equal(g.phase, 'reinforce');
  assert.throws(() => E.startAttack(g), /army|card/);
  E.trade(g);
  E.place(g, id('argentina'), g.pool);
  E.startAttack(g);
  assert.equal(g.captured, true);
  E.endAttack(g);
  E.endTurn(g);
  assert.equal(g.turn, 1);
  E.place(g, id('china'), g.pool);
  E.startAttack(g); E.endAttack(g); E.endTurn(g);
  assert.equal(g.turn, 0, 'skips the player who is out');
});

test('reaching the goal ends the game', () => {
  const g = board({ peru: 50 }, { phase: 'attack', goal: 2 });
  E.blitz(g, id('peru'), id('argentina'));
  assert.equal(g.phase, 'over');
  assert.equal(g.winner, 0);
  assert.ok(g.armies.every((n) => n > 0));
});

test('win chance matches played-out blitzes', () => {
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
    let g = game(2 + (s % 5), s, s % 2 ? 28 : 42);
    for (let i = 0; g.phase !== 'over'; i++) {
      assert.ok(i < 20000, 'game never ended');
      const before = total(g);
      const step = aiStep(g);
      if (step.type === 'attack') assert.equal(total(g), before - step.lostA - step.lostD);
      assert.ok(g.pool >= 0 && g.armies.every((n, t) => n > 0 || g.occupy?.to === t));
      const cards = g.deck.length + g.discard.length + g.players.reduce((n, p) => n + p.cards.length, 0);
      assert.equal(cards, 44);
      if (i % 50 === 0) g = JSON.parse(JSON.stringify(g));
    }
  }
});

// --- Supply lines ---
const supplied = (mine) => board(mine, { phase: 'fortify', supply: true });
const at = (g, ...lands) => lands.map((l) => g.armies[id(l)]);
/** Bring play round to player 1's Supply step again without anything else happening. */
const again = (g) => Object.assign(g, { turn: 0, phase: 'fortify' });
const chain = { japan: 5, mongolia: 3, china: 4, india: 1 };

test('supply: a line runs every turn, through your own lands only', () => {
  const g = supplied({ ...chain, brazil: 3 });
  assert.throws(() => E.setLine(g, id('japan'), id('brazil')), /not connected/);
  assert.throws(() => E.fortify(g, id('japan'), id('china'), 1));
  E.setLine(g, id('japan'), id('india'));
  const moved = E.endTurn(g);
  // Mongolia and China have enemies beside them, so they keep their garrisons.
  assert.deepEqual(at(g, 'japan', 'mongolia', 'china', 'india'), [1, 3, 4, 5]);
  assert.deepEqual(moved.map((m) => m.n), [4]);
  g.armies[id('japan')] = 3;
  E.endTurn(again(g));
  assert.deepEqual(at(g, 'japan', 'india'), [1, 7]);
});

test('supply: armies wait at a break and go on once it is retaken', () => {
  const g = supplied(chain);
  E.setLine(g, id('japan'), id('india'));
  g.owner[id('china')] = 1;
  E.endTurn(g);
  assert.deepEqual(at(g, 'japan', 'mongolia', 'india'), [1, 7, 1]);
  g.owner[id('china')] = 0;
  E.endTurn(again(g));
  assert.deepEqual(at(g, 'japan', 'mongolia', 'china', 'india'), [1, 3, 4, 5]);
});

test('supply: stops with no enemy beside them send their armies too', () => {
  const g = supplied({ japan: 1 });
  g.owner.fill(0);
  g.owner[id('argentina')] = 1;
  g.armies.fill(3);
  const line = E.setLine(g, id('venezuela'), id('brazil'));
  assert.equal(line.path.length, 2);
  E.setLine(g, id('japan'), id('venezuela')); // feeds the first line in the same turn
  const before = total(g) - g.pool;
  E.endTurn(g);
  assert.equal(g.armies.reduce((a, b) => a + b), before);
  assert.equal(g.armies[id('venezuela')], 1);
  assert.ok(g.armies[id('brazil')] > 3 + 2 + 2);
});

test('supply: one line per start, no circles, and losing the start ends it', () => {
  const g = supplied(chain);
  E.setLine(g, id('japan'), id('china'));
  E.setLine(g, id('japan'), id('india'));
  assert.equal(g.lines.length, 1);
  E.setLine(g, id('india'), id('japan'));
  assert.deepEqual(g.lines.map((l) => l.path[0]), [id('india')]);
  E.setLine(g, id('japan'), id('china'));
  Object.assign(g, { turn: 1, phase: 'attack' });
  g.armies[id('kamchatka')] = 500;
  E.blitz(g, id('kamchatka'), id('japan'));
  assert.deepEqual(g.lines.map((l) => l.path[0]), [id('india')]);
  assert.ok(E.isCut(g, g.lines[0]));
});

test('supply: computer games finish with every line and army legal', () => {
  for (let s = 0; s < 40; s++) {
    const g = E.newGame({ players: Array.from({ length: 2 + (s % 5) }, () => ({ level: s % 3 ? 'normal' : 'easy' })), goal: 28, seed: s, supply: true });
    while (g.phase !== 'over' && g.round < 300) {
      const [turn, sum] = [g.turn, total(g)];
      const s = aiStep(g);
      if (s.type === 'fortify') assert.equal(total(g) - g.pool, sum);
      assert.ok(g.armies.every((n, t) => n >= 1 || g.occupy?.to === t), `turn ${turn}`);
      for (const l of g.lines) assert.equal(g.owner[l.path[0]], l.p);
    }
    assert.equal(g.phase, 'over');
  }
});
