// Screen flow: whose turn it is, what a tap means now, and what the rail shows.
import { LANDS, NEIGHBOURS } from './world.js';
import * as E from './engine.js';
import { aiStep } from './ai.js';
import { createMap, PIECES, CROWN } from './map-view.js';
import { refreshIfStale } from './fresh.js';

const $ = (id) => document.getElementById(id);
const ME = 0;
const NAMES = ['You', 'Blue', 'Gold', 'Green', 'Violet', 'Stone'];
const SAVE = 'risk.save';
const PREFS = 'risk.prefs';
const LENGTHS = [[0.75, 'Short'], [1, 'Normal'], [1.4, 'Long']]; // Strategy: how far to play, times the usual goal
const LANDS_GOALS = { 24: 6, 28: 10, 34: 14 }; // Conquest: lands to hold, and the last round before that falls
const GOALS = [[12, '12, quick'], [20, '20'], [30, '30, long']]; // crown points to win

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
};

let g; // the game
let ui; // what is selected; never saved
let run = 0; // bumping this stops any computer turns still playing out
let pace = 'quick'; // how rivals' turns play out: 'slow', 'quick' or 'instant'
let watching = false;
// spread: your lands sharing this turn's armies; lead: lands those armies attack from;
// from: chosen attacker; sure: a long shot tapped once
const freshUi = () => ({ spread: [], lead: [], from: null, note: '', sure: null, hit: null });

const map = createMap($('map'), { onPress: press, onZoom });
const name = (t) => LANDS[t].name;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ground = () => E.isGround(g); // Conquest or Strategy
const strategy = () => E.isStrategy(g);
const myTurn = () => g.turn === ME && g.phase !== 'over' && g.players[ME].alive;
const placing = () => g.phase === 'reinforce';

function onZoom(close) {
  $('stage').classList.toggle('close', close);
  const b = document.querySelector('[data-act=zoom]');
  if (b) b.outerHTML = zoomButton();
}

// --- What can be tapped right now ----------------------------------------------
/** Enemy lands you can reach. Before armies are placed, they count as going where you attack from. */
const ready = (t) => E.enemiesNear(g, t).length > 0 && g.armies[t] + g.pool > 1;
function choices() {
  if (!myTurn()) return { can: new Set() };
  const mine = E.landsOf(g, ME);
  if (ui.moving) {
    // The one move: a land with armies to spare, then anywhere it is connected to.
    const at = ui.moving.from;
    const can = at === null ? new Set(mine.filter((t) => g.armies[t] > 1 && E.connected(g, t).size)) : E.connected(g, at);
    return { can, tap: new Set(LANDS.keys()), strict: true, from: at };
  }
  if (g.move && !strategy() || g.orders === 0) return { can: new Set(), tap: new Set(LANDS.keys()), strict: true, from: g.move?.from ?? null, picked: g.move ? [g.move.to] : [] };
  if (ground() && g.pool) return { can: new Set(mine), tap: new Set(LANDS.keys()), strict: true, picked: ui.spread };
  const from = attacker();
  // Next-door enemies, and any crown you would probably reach.
  const near = new Set((from === null ? mine.filter(ready) : [from]).flatMap((t) => E.enemiesNear(g, t)));
  const crowns = g.crowns.filter((t) => g.owner[t] !== ME && plan(t)?.odds >= 0.5);
  const can = new Set([...(strategy() ? [...near].filter((t) => plan(t)?.odds >= HOPELESS) : near), ...crowns]);
  const risky = new Set([...near].filter((t) => plan(t).odds < 0.5));
  // Strategy always shows the odds: your best attack on each land, or that of the land you chose.
  const odds = strategy() || ground() && from !== null ? new Map([...near].map((t) => [t, Math.max(1, Math.min(99, Math.round(plan(t).odds * 100)))])) : null;
  return { can, risky, odds, tap: new Set(LANDS.keys()), strict: true, from: ui.from, picked: placing() ? ui.spread : [], to: ui.sure };
}

function press(t) {
  if (!myTurn() || !$('sheet').hidden || performance.now() < tapAt) return;
  ui.note = '';
  if (t !== ui.sure) ui.sure = null;
  if (ui.moving) pressMove(t);
  else if (t === null) ui.from = null;
  else if (g.orders === 0) ui.note = 'No orders left this turn.';
  else if (g.move && !strategy()) ui.note = 'You have moved, so no more attacks. Undo the move to fight on.';
  else if (g.owner[t] !== ME) pressEnemy(t);
  else if (placing()) share(t);
  else if (strategy()) t === ui.from ? raise(t) : (ui.from = t);
  else if (t === ui.from) ui.from = null;
  else if (ready(t)) ui.from = t;
  else {
    ui.from = null;
    ui.note = g.armies[t] < 2 ? `${name(t)} needs 2+ armies to attack.` : `${name(t)} has no enemy next to it.`;
  }
  update();
  showReach();
}

/** Strategy: a second tap on your own land is an order for fresh armies there. */
function raise(t) {
  E.raise(g, t);
  ui.lead = [t];
}
/** The land you chose to attack from. In Strategy you can choose one with nobody to spare, to arm it. */
const attacker = () => (ui.from !== null && g.armies[ui.from] + g.pool > 1 ? ui.from : null);

/** This turn's armies are split evenly between the lands you tap; tap one again to drop it. */
function share(t) {
  spread(ui.spread.includes(t) ? ui.spread.filter((l) => l !== t) : [...ui.spread, t]);
}
function spread(list) {
  while (g.placed.length) E.undoPlace(g);
  const lands = list.slice(-g.pool);
  const total = g.pool;
  lands.forEach((l, i) => E.place(g, l, Math.floor(total / lands.length) + (i < total % lands.length ? 1 : 0)));
  ui.spread = lands;
}

/** Close up, keep the chosen land and everywhere it can go in sight. */
function showReach() {
  if (ui.from !== null) map.reveal([ui.from, ...E.enemiesNear(g, ui.from)]);
}

/** How to take an enemy land: { path, odds }. Straight from next door if you can, or fighting through. */
function plan(t, from = attacker()) {
  const next = from !== null ? (NEIGHBOURS[from].includes(t) ? from : undefined) : strongest(t);
  if (next === undefined && ground()) return null; // there, every step is its own decision
  const path = next !== undefined ? [next, t] : E.pathTo(g, ME, t, g.pool, from)?.path;
  if (!path) return null;
  const odds = E.pathChance(g, path, g.pool);
  return odds < 0.005 && path.length > 2 ? null : { path, odds };
}
/**
 * Which of your lands attacks an enemy next door: one you just armed, else one that
 * is not a crown, as long as it should win. Otherwise your biggest army there.
 */
function strongest(t) {
  const near = NEIGHBOURS[t].filter((n) => g.owner[n] === g.turn && ready(n)).sort((a, b) => g.armies[b] - g.armies[a]);
  const good = near.filter((n) => E.chance(g, g.armies[n] + g.pool, t) >= 0.5);
  if (strategy() && !good.some((n) => ui.lead.includes(n))) {
    // Send whoever is least needed where they stand, if they are likely enough to win.
    const sure = good.filter((n) => E.chance(g, g.armies[n], t) >= 0.7);
    const needed = (n) => E.enemiesNear(g, n).reduce((k, e) => (e === t ? k : k + g.armies[e]), 0);
    return (sure.length ? sure : good).sort((a, b) => needed(a) - needed(b))[0] ?? near[0];
  }
  return good.find((n) => ui.lead.includes(n)) ?? good.find((n) => !g.crowns.includes(n)) ?? near[0];
}
const percent = (odds) => {
  const n = Math.round(odds * 100);
  return `${n > 99 ? 'Over 99' : n < 1 ? 'Under 1' : n}%`;
};

/** One tap, one attack: fight to the end, or all the way to a land further off, moving in without asking. */
async function rush({ path, odds }) {
  const goal = path.at(-1);
  const sure = ui.sure === goal;
  ui.sure = null;
  if (odds < 0.5 && !sure) {
    ui.sure = goal;
    ui.note = `${name(goal)}: ${percent(odds)} to win. Tap again to attack anyway.`;
    return;
  }
  if (placing()) {
    // Nothing placed yet: every army joins this attack.
    if (g.pool) E.place(g, path[0], g.pool);
    E.startAttack(g);
    ui.lead = ui.spread;
    ui.spread = [];
  }
  const mine = run;
  for (let i = 1; i < path.length; i++) {
    if (i > 1) {
      tapAt = readyAt = performance.now() + STEP + 100;
      update();
      await wait(STEP);
      if (mine !== run) return;
    }
    if (!fight(path[i - 1], path[i], path[i + 1] !== undefined) || g.phase === 'over') break;
  }
  if (path.length > 2) update();
}
const STEP = 260; // ms between battles on the way to a far-off land

function fight(from, to, goingOn) {
  const sides = `${g.armies[from]} against ${g.armies[to]}`;
  const r = E.blitz(g, from, to);
  map.loss(from, r.lostA);
  map.loss(to, r.lostD);
  ui.from = null;
  tapAt = performance.now() + 250; // a double tap is one attack
  const hit = (ui.hit = { from, to });
  setTimeout(() => {
    if (ui.hit !== hit) return;
    ui.hit = null;
    update();
  }, 900);
  const cost = strategy() ? `${sides}: lost ${r.lostA}, killed ${r.lostD}.` : `Lost ${r.lostA}, killed ${r.lostD}.`;
  if (!r.captured) {
    ui.note = `${name(to)} held. ${cost}`;
    return false;
  }
  navigator.vibrate?.(30);
  if (g.phase === 'over') {
    ui.note = `Took ${name(to)}.`;
    finish();
    return true;
  }
  // The army moves on, unless the only enemies left are behind it.
  const stay = !goingOn && !E.enemiesNear(g, to).length && E.enemiesNear(g, from).length;
  const n = E.advance(g);
  E.occupy(g, stay ? g.occupy.min : n);
  ui.note = `Took ${name(to)}. ${cost}${r.eliminated !== null ? ` ${g.players[r.eliminated].name} is out! You take their cards.` : ''}`;
  if (ui.lead.includes(from)) ui.lead = [...ui.lead, to]; // the push goes on from here
  map.reveal([to, ...E.enemiesNear(g, to)]);
  return true;
}

/** Conquest's one move a turn: tap where from, then where to. All but one go; the rail can change that. */
function pressMove(t) {
  const { from } = ui.moving;
  if (t === null || t === from) ui.moving = t === null && from === null ? null : { from: null };
  else if (g.owner[t] !== ME) ui.note = 'Armies move between your own connected lands.';
  else if (from !== null && E.connected(g, from).has(t)) {
    E.fortify(g, from, t, g.armies[from] - 1);
    map.convoy([{ path: [from, t], n: g.move.n }], 350);
    ui.moving = null;
  } else if (g.armies[t] > 1) ui.moving = { from: t };
  else ui.note = `${name(t)} has no army to spare.`;
}

const HOPELESS = 0.05; // Strategy: attacks below this are not offered
function pressEnemy(t) {
  if (ground() && g.pool) {
    ui.note = 'Place your armies first.';
    return;
  }
  const next = plan(t);
  const way = next ?? plan(t, null);
  if (way && strategy()) {
    const [a] = way.path;
    if (way.odds < HOPELESS) {
      ui.from = a;
      ui.note = `No attack: ${name(a)} has ${Math.round(way.odds * 100) || 'under 1'}% to take ${name(t)}.`;
      return;
    }
    // Ask when it is a gamble, or when another land than the one you chose would go.
    if (ui.sure !== t && (way.odds < 0.5 || !next)) {
      Object.assign(ui, { from: a, sure: t, note: `${name(a)} has ${percent(way.odds)} to take ${name(t)}. Tap it again to attack.` });
      tapAt = performance.now() + 600; // a double tap is not a yes
      return;
    }
    ui.sure = t;
  }
  const { from } = ui;
  ui.from = null;
  if (way) {
    rush(way);
    if (ui.sure === t) ui.from = from; // only warned: the land you chose is still the one to go
  }
  else ui.note = ground() ? NEIGHBOURS[t].some((n) => g.owner[n] === ME) ? `Your lands next to ${name(t)} need 2+ armies to attack.` : `${name(t)} is not next to a land of yours.` : `You can't reach ${name(t)} now.`;
}

// --- Buttons -----------------------------------------------------------------------
let readyAt = 0; // buttons ignore taps for a moment after your turn starts
let tapAt = 0; // and so does the map after a battle, so a double tap is one attack

const actions = {
  end() {
    if (placing()) {
      if (g.pool) E.place(g, E.crownsOf(g, ME)[0], g.pool); // only when ending the turn wins
      E.startAttack(g);
    }
    const moved = E.endTurn(g);
    if (g.phase === 'over') {
      ui.note = '';
      return finish();
    }
    ui = freshUi();
    playOthers(moved);
  },
  cash() {
    const lands = ui.spread;
    E.cashIn(g);
    if (lands.length) spread(lands);
  },
  move() {
    if (placing()) E.startAttack(g);
    Object.assign(ui, { spread: [], from: null, sure: null, note: '', moving: { from: strategy() && ui.from !== null && g.armies[ui.from] > 1 && E.connected(g, ui.from).size ? ui.from : null } });
  },
  stop() {
    if (ui.moving) return (ui.moving = null); // cancelling a move leaves the order before it alone
    if (strategy() && g.raised !== null) E.undoRaise(g);
    else if (g.move) E.undoFortify(g);
  },
  less: () => step(-1),
  more: () => step(1),
  skip() { pace = 'instant'; },
  zoom() {
    if (map.isZoomed()) return map.wholeMap();
    // Zoom to what you are doing, or else to your strongest front.
    const front = E.landsOf(g, ME).filter((t) => E.enemiesNear(g, t).length).sort((a, b) => g.armies[b] - g.armies[a])[0];
    map.zoomTo(ui.from ?? ui.spread.at(-1) ?? front);
  },
  menu: showMenu,
  again: () => playAgain(),
};

$('stage').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || performance.now() < readyAt) return;
  actions[b.dataset.act]();
  update();
});

// --- Keyboard ------------------------------------------------------------------------
// A key presses the button it stands for, so it can only do what the rail offers now.
const KEYS = { ' ': 'end', m: 'move', u: 'stop', c: 'cash', s: 'skip', z: 'zoom', '+': 'more', '=': 'more', '-': 'less' };
let tabbing = false; // moving around with Tab: Space and Enter then belong to what has focus
addEventListener('pointerdown', () => (tabbing = false), true);
addEventListener('keydown', (e) => {
  if (e.key === 'Tab') tabbing = true;
  const key = e.key.toLowerCase();
  const undo = key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey;
  if ((e.ctrlKey || e.metaKey || e.altKey) && !undo) return;
  const focus = document.activeElement;
  if (!$('sheet').hidden) {
    const b = key === 'escape' ? '[data-do=close]' : key === 'enter' && focus.tagName !== 'BUTTON' ? '.go' : null;
    if (!b || e.repeat) return;
    e.preventDefault();
    $('sheet').querySelector(b)?.click();
    return;
  }
  const act = undo ? 'stop' : KEYS[key];
  if (!act && key !== 'escape') return;
  if (key === ' ' && tabbing && focus !== document.body) return;
  // The last thing clicked still has focus, and must not take the key as well.
  e.preventDefault();
  e.stopPropagation();
  if (!tabbing) focus.blur();
  if (e.repeat && act !== 'more' && act !== 'less') return;
  const button = (a) => $('rail').querySelector(`[data-act=${a}]`);
  if (key === 'escape') {
    if (ui.moving) button('stop').click();
    else if (myTurn() && (ui.from !== null || ui.sure !== null)) press(null);
    else button('menu').click();
  } else if (act === 'end' && button('end')?.disabled) {
    ui.note = 'Place your armies first.';
    update();
  } else button(act)?.click();
}, true);

/** One more or one fewer: armies in the move, or armies left behind after a win. */
function step(by) {
  const { from, to, n } = g.move ?? {};
  if (g.move) E.fortify(g, from, to, n + by);
  else E.leave(g, g.armies[g.trail.from] + by);
}

// --- Computer turns -------------------------------------------------------------------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PAUSE = {
  slow: { step: 60, place: 300, attack: 620, occupy: 180, march: 450 },
  quick: { step: 0, place: 100, attack: 150, march: 130 },
  instant: { step: 0 },
};
const LONG_ROUND = 20; // battles after which quick turns speed up again

const CONVOY = 550; // ms to watch your own supply arrive

/** Everyone who could win on their next turn, and how to stop them. */
function warning() {
  if (ground()) return claims();
  const n = g.players.length;
  const order = Array.from({ length: n - 1 }, (_, i) => (ME + 1 + i) % n).filter((p) => g.players[p].alive);
  const closing = order.filter((p) => E.isClosing(g, p));
  const say = closing.map((p) => {
    const crowns = E.crownsOf(g, p);
    const spare = g.players[p].score + crowns.length - g.crownGoal; // crowns they can lose and still win
    const which = spare >= crowns.length ? '' : ` Take ${spare ? `${spare + 1} of ` : ''}${crowns.map(name).join(spare ? ', ' : ' or ')}.`;
    return `${g.players[p].name} wins next turn!${which}`;
  });
  const close = order.map((p) => g.players[p]).filter((p) => oneOff(p) && !closing.includes(g.players.indexOf(p)));
  if (close.length) say.push(`${close.map((p) => p.name).join(' and ')} can win by taking one more crown.`);
  return say.join(' ');
}
function claims() {
  const say = g.players.flatMap((p, i) => {
    if (i === ME || !E.isClaiming(g, i)) return [];
    const need = g.scoreGoal - p.score; // lands in a group that are enough
    if (strategy()) return `${p.name} wins next turn! ${need > 1 ? `Cut their group to under ${need} lands.` : 'Only knocking them out stops it.'}`;
    return `${p.name} wins next turn! Take ${plural(E.landsOf(g, i).length - E.nextGoal(g, i) + 1, 'land', 'lands')} back.`;
  });
  return say.join(' ');
}
const oneOff = (p) => ground() ? E.isClaiming(g, g.players.indexOf(p)) : p.alive && p.score + E.crownsOf(g, g.players.indexOf(p)).length + 1 >= g.crownGoal;

async function playOthers(moved = []) {
  const mine = ++run;
  const held = new Set(E.landsOf(g, ME));
  pace = watching ? 'slow' : 'quick';
  let battles = 0;
  map.wholeMap(); // rivals can strike anywhere
  if (moved.length) {
    update();
    map.convoy(moved, CONVOY);
    await wait(CONVOY);
    if (mine !== run) return;
  }
  while (g.phase !== 'over' && !(g.turn === ME && g.players[ME].alive)) {
    await wait(PAUSE[pace].step);
    while (!$('sheet').hidden && mine === run) await wait(120); // paused by a menu
    if (mine !== run) return;
    const who = g.turn;
    const s = aiStep(g);
    if (pace !== 'slow' && g.phase === 'occupy') aiStep(g); // take and move in as one beat
    if (s.type === 'attack') {
      ui.note = `${s.captured ? 'Took' : 'Attacked'} ${name(s.to)}`;
      battles++;
      if (pace !== 'instant') { map.loss(s.from, s.lostA); map.loss(s.to, s.lostD); }
    } else if (s.type === 'place') ui.note = `Placed ${s.n} in ${name(s.to)}`;
    else if (s.type === 'march') ui.note = `Moved ${s.n} to ${name(s.to)}`;
    ui.show = { who, from: s.from ?? null, to: s.to ?? null };
    if (s.eliminated === ME) {
      update();
      showOut();
      continue;
    }
    if (pace === 'instant') continue;
    if (s.type !== 'phase' && g.phase !== 'over') update();
    const pause = PAUSE[pace][s.type] ?? 0;
    if (pause) await wait(pace === 'quick' && battles > LONG_ROUND ? pause / 2 : pause);
  }
  if (mine !== run) return;
  if (g.phase === 'over') {
    if (ground() && g.players.filter((p) => p.alive).length > 1) {
      const who = g.winner === ME ? 'You' : g.players[g.winner].name;
      ui.note = strategy() ? `${who} reached ${g.players[g.winner].score} points.` : `${who} held ${E.landsOf(g, g.winner).length} lands for a round.`;
      return finish(`${ui.note} `);
    }
    const { from, to } = ui.show;
    ui.note = to !== null && g.crowns.includes(to) ? `${g.players[g.winner].name} took ${name(to)}.` : '';
    ui.hit = { from, to };
    return finish(ui.note && `${ui.note} `);
  }
  ui = freshUi();
  const lost = [...held].filter((t) => g.owner[t] !== ME);
  ui.note = warning() || (lost.length ? `Lost ${lost.slice(0, 2).map(name).join(', ')}${lost.length > 2 ? ` and ${lost.length - 2} more` : ''}.` : '');
  readyAt = tapAt = performance.now() + 350;
  update();
}

// --- Drawing -----------------------------------------------------------------------------
const HINTS = { end: 'Space', move: 'M', stop: 'U', cash: 'C', skip: 'S' }; // keys shown on buttons, with a mouse only
const btn = (act, label, kind = '', off = false) => `<button class="btn ${kind}" data-act="${act}"${off ? ' disabled' : ''}>${label}${HINTS[act] ? ` <kbd aria-hidden="true">${act === 'stop' && ui.moving ? 'Esc' : HINTS[act]}</kbd>` : ''}</button>`;
const zoomButton = () => `<button class="icon" data-act="zoom" aria-label="${map.isZoomed() ? 'Show whole map' : 'Zoom in'}"><svg viewBox="0 0 22 22"><circle cx="9" cy="9" r="7.5"/><path d="M14.5 14.5 21 21M5.5 9H12.5${map.isZoomed() ? '' : 'M9 5.5V12.5'}"/></svg></button>`;
const note = () => (ui.note ? `<p>${ui.note}</p>` : '');

const CARD = '<svg class="card" viewBox="0 0 7 10" aria-hidden="true"><rect width="7" height="10" rx="1.2"/></svg>';
const CROWNLET = `<svg class="crown" viewBox="-12 -9 24 16" role="img" aria-label="crown"><path d="${CROWN}"/></svg>`;

function railBody() {
  if (g.phase === 'over') return `<div class="say">${note()}<p>${g.winner === ME ? 'You win' : `${g.players[g.winner].name} wins`}.</p></div>${btn('again', 'Play again', 'go')}`;
  if (!myTurn()) return `<div class="say">${note()}</div>${btn('skip', watching ? 'Skip to the end' : 'Skip to my turn', 'quiet', pace === 'instant')}`;
  if (strategy() && !placing()) return ordersRail();
  if (ground()) return conquestRail();
  const me = g.players[ME];
  const crowns = E.crownsOf(g, ME).length;
  const pay = E.income(g, ME);
  const why = [`${pay.base} for lands`, ...pay.continents.map((c) => `${c.bonus} for ${c.name}`), ...(g.traded ? [`${g.traded} for cards`] : [])].join(', ');
  const cards = me.cards + (g.captured ? 1 : 0);
  const say = placing()
    ? `<div class="big"><b>${g.pool || ui.spread.length && total()}</b><span>${total() === 1 ? 'army' : 'armies'}<br>${g.pool ? 'to place' : 'placed'}</span></div>
      ${note()}${ui.note && g.round > 2 ? '' : `<p>${g.pool ? 'Tap your land to place them, or any enemy, near or far, to attack with them all.' : 'Tap more lands to split them, or an enemy to attack.'}</p>`}<p class="dim">${why}</p>`
    : `${note()}${ui.from !== null ? `<p><strong>${name(ui.from)}</strong> attacks. Tap an enemy.</p>` : ''}
      <p class="dim">${cards ? `${plural(cards, 'card', 'cards')}. ` : ''}${g.captured ? `${cards >= E.CARDS_PER_SET ? 'Next turn' : `The ${cards === 2 ? 'next' : 'third'} brings`} +${E.SET_ARMIES}.` : 'Take a land to earn a card.'}</p>`;
  const wins = E.isClosing(g, ME);
  const idle = placing() && g.pool > 0 && !wins; // armies still to place
  return `<div class="say">${say}</div>${btn('end', `End turn${wins ? ' and win' : crowns ? ` <span class="gain">+${crowns}${CROWNLET}</span>` : ''}`, idle ? '' : 'go', idle)}`;
}
const stepper = (n, min, max) => `<div class="step">${btn('less', '−', '', n <= min).replace('>−', ' aria-label="One fewer">−')}<b>${n}</b>${btn('more', '+', '', n >= max).replace('>+', ' aria-label="One more">+')}</div>`;
function conquestRail() {
  const { cards } = g.players[ME];
  const end = (off) => btn('end', 'End turn', off ? '' : 'go', off);
  if (ui.moving)
    return `<div class="say">${note()}<p>${ui.moving.from === null ? 'Tap the land to move from.' : `Move from <strong>${name(ui.moving.from)}</strong>. Tap where to.`}</p><p class="dim">One move a turn, and it ends your attacks.</p></div>${btn('stop', 'Cancel', 'quiet')}`;
  if (g.move) {
    const { from, to, n } = g.move;
    return `<div class="say">${note()}<p>Moving from ${name(from)} to ${name(to)}:</p>${stepper(n, 1, n + g.armies[from] - 1)}</div>${btn('stop', 'Undo move', 'quiet')}${end()}`;
  }
  const move = E.landsOf(g, ME).some((t) => g.armies[t] > 1) ? btn('move', 'Move armies', 'quiet') : '';
  if (placing()) {
    const value = strategy() ? 0 : E.cashValue(g);
    const pay = E.income(g, ME);
    const joined = E.supplied(g, ME).length;
    const adrift = E.landsOf(g, ME).length - joined;
    const why = [`${pay.base} for ${plural(joined, 'joined land', 'joined lands')}`, ...pay.continents.map((c) => `${c.bonus} for ${c.name}`), ...(g.traded ? [`${g.traded} for cards`] : [])].join(', ');
    const saved = strategy() && g.players[ME].saved ? `, ${g.players[ME].saved} for saved orders` : '';
    return `<div class="say"><div class="big"><b>${g.pool || total()}</b><span>${total() === 1 ? 'army' : 'armies'}<br>${g.pool ? 'to place' : 'placed'}</span></div>
      ${note() || `<p>${g.pool ? 'Tap your lands to share them out.' : 'Tap more lands to split them, or an enemy to attack.'}</p>`}
      <p class="dim">${why}${saved}.${adrift ? ` ${plural(adrift, 'land is', 'lands are')} cut off.` : ''}</p></div>
      ${value ? btn('cash', `Cash ${cards} cards: +${value}`, 'quiet') + `<p class="dim">${cards === 3 ? `4 bring ${E.CASH[4]}, 5 bring ${E.CASH[5]}.` : `5 bring ${E.CASH[5]}.`}</p>` : ''}${g.pool ? '' : move}${end(g.pool > 0)}`;
  }
  const claim = E.isClaiming(g, ME) ? `<p><strong>Still hold ${E.nextGoal(g, ME)} lands when your next turn starts and you win.</strong></p>` : '';
  const left = g.trail && g.armies[g.trail.from] + g.armies[g.trail.to] > 2 && ui.from === null
    ? `<p class="dim">Stay behind in ${name(g.trail.from)}:</p>${stepper(g.armies[g.trail.from], 1, g.armies[g.trail.from] + g.armies[g.trail.to] - 1)}` : '';
  return `<div class="say">${note()}${ui.from !== null ? `<p><strong>${name(ui.from)}</strong> attacks. Tap an enemy.</p>` : ''}${claim}${left}
    ${left || claim ? '' : `<p class="dim">${g.captured ? 'You earn a card this turn.' : 'Take a land to earn a card.'}</p>`}</div>${move}${end()}`;
}
/** Strategy: one thing to know at the start of each of your first turns. */
const LESSONS = [
  'Grow <strong>one joined group</strong>. Each land in it scores a point every turn. The % is your chance to take a land.',
  '<strong>Cut a rival in two</strong> and only their bigger part scores. Cut-off lands are weaker.',
  `<strong>Guard your narrow spots.</strong> Tap your land twice for +${E.RAISE} armies.`,
];
/** Strategy: three orders, each fresh armies, an attack or a move. */
function ordersRail() {
  const left = g.orders;
  const end = btn('end', 'End turn', left ? 'quiet' : 'go');
  if (ui.moving)
    return `<div class="say">${note()}<p>${ui.moving.from === null ? 'Tap the land to move from.' : `Move from <strong>${name(ui.moving.from)}</strong>. Tap where to.`}</p></div>${btn('stop', 'Cancel', 'quiet')}`;
  const { from, to, n } = g.move ?? {};
  const [a, b] = g.trail ? [g.trail.from, g.trail.to].map((t) => g.armies[t]) : [0, 0];
  const adjust = ui.from !== null ? '' : g.move
    ? `<p class="dim">${name(from)} to ${name(to)}:</p>${stepper(n, 1, n + g.armies[from] - 1)}`
    : a + b > 2 ? `<p class="dim">Stay behind in ${name(g.trail.from)}:</p>${stepper(a, 1, a + b - 1)}` : '';
  const lesson = left === E.ORDERS && ui.from === null && !ui.note && LESSONS[g.round - 1];
  const tip = E.isClaiming(g, ME) ? '<p><strong>Keep your group this big until your next turn and you win.</strong></p>'
    : lesson ? `<p>${lesson}</p>`
    : ui.sure !== null ? ''
    : left && ui.from !== null ? `<p><strong>${name(ui.from)}</strong>${attacker() === null ? '' : ' attacks'}.<br>Tap it again: +${E.RAISE} armies.</p>`
      : left && !adjust && !ui.note ? `<p>Tap an enemy: attack.<br>Tap your land twice: +${E.RAISE} armies.</p>` : '';
  const move = left && E.landsOf(g, ME).some((t) => g.armies[t] > 1) ? btn('move', 'Move armies', 'quiet') : '';
  return `<div class="say"><div class="big"><b>${left}</b><span>${left === 1 ? 'order' : 'orders'}<br>left</span></div>${note()}${adjust}${tip}</div>
    ${g.move || g.raised !== null ? btn('stop', 'Undo', 'quiet') : ''}${move}${end}`;
}
const total = () => g.pool + g.placed.reduce((n, [, k]) => n + k, 0);

function update() {
  const rail = $('rail');
  const focused = rail.contains(document.activeElement) && document.activeElement.dataset.act;
  rail.style.setProperty('--c', `var(--p${g.turn})`);
  rail.innerHTML = `<div class="top"><span class="who">${g.turn === ME ? 'Your turn' : g.players[g.turn].name}</span>
    ${myTurn() ? zoomButton() : ''}<button class="icon" data-act="menu" aria-label="Menu"><svg viewBox="0 0 22 22"><path d="M1 4H21M1 11H21M1 18H21"/></svg></button></div>${railBody()}`;
  if (focused) (rail.querySelector(`[data-act="${focused}"]:not(:disabled)`) ?? rail.querySelector('.go'))?.focus();

  $('players').innerHTML = g.players
    .map((p, i) => `<li class="${i === g.turn ? 'now' : ''}${i !== ME && oneOff(p) ? ' close' : ''}${p.alive ? '' : ' out'}" style="--c:var(--p${i})">
      <svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="${PIECES[i]}"/></svg><span>${p.name}</span><span class="n">${ground() && !strategy() ? E.landsOf(g, i).length : p.score}</span><span>${strategy() ? (p.alive ? `+${E.points(g, i)}` : '') : ground() ? `<span role="img" aria-label="${plural(p.cards, 'card', 'cards')}">${CARD.repeat(p.cards)}</span>` : CROWNLET.repeat(E.crownsOf(g, i).length)}</span></li>`)
    .join('') + `<li class="goal">${strategy() ? `First to ${g.scoreGoal}` : ground() ? `Hold ${E.landGoal(g)} lands${g.round >= g.steady ? ', falling' : ''}` : `First to ${g.crownGoal}`}</li>`;
  if ($('live').textContent !== ui.note) $('live').textContent = ui.note;

  const view = choices();
  const shown = !myTurn() && ui.show ? ui.show : null;
  map.render(g, shown ? { can: new Set(), from: shown.from, to: shown.to } : view);
  if (shown) map.arrow(shown.from, shown.to);
  else if (ui.hit) map.arrow(ui.hit.from, ui.hit.to);
  else map.arrow(null);
  if (g.phase !== 'over') store.set(SAVE, g);
}

// --- Sheets -----------------------------------------------------------------------------------
let returnTo = null;
function openSheet(html, buttons = {}) {
  const sheet = $('sheet');
  returnTo = document.activeElement?.dataset?.act ?? null;
  sheet.innerHTML = `<div class="panel" tabindex="-1">${html}</div>`;
  sheet.hidden = false;
  $('board').inert = $('rail').inert = true;
  sheet.onclick = (e) => {
    const b = e.target.closest('[data-do]');
    if (b) buttons[b.dataset.do]();
  };
  sheet.firstChild.focus({ preventScroll: true });
}
function closeSheet() {
  $('sheet').hidden = true;
  $('board').inert = $('rail').inert = false;
  if (returnTo) $('rail').querySelector(`[data-act="${returnTo}"]`)?.focus();
}
const sheetBtn = (id, label, kind = '') => `<button class="btn ${kind}" data-do="${id}">${label}</button>`;

function radios(field, label, options, chosen) {
  return `<fieldset><legend>${label}</legend><div class="opts">${options
    .map(([v, text]) => `<label><input type="radio" name="${field}" value="${v}"${String(v) === String(chosen) ? ' checked' : ''}><span>${text}</span></label>`)
    .join('')}</div></fieldset>`;
}

const rule = (goal) => `Hold crowns ${CROWNLET}. Each one scores a point when you end your turn. First to ${goal} wins.`;
const CONQUEST_RULE = 'Slow-burn strategy. Take enough lands, then still hold them when your next turn starts.';
const STRATEGY_RULE = 'Keep your lands joined. Each turn, every land in your biggest joined group scores a point.';
const DEFAULTS = { mode: 'crowns', rivals: 3, level: 'normal', points: 20, hold: 28, length: 1 };
function showSetup(canClose) {
  const p = { ...DEFAULTS, ...store.get(PREFS) };
  openSheet(
    `<div class="head"><h1 id="sheet-title">Risk</h1><div class="opts" role="group" aria-label="Game">${[['crowns', 'Crowns'], ['conquest', 'Conquest'], ['strategy', 'Strategy']]
      .map(([v, text]) => `<label><input type="radio" name="mode" value="${v}"${v === p.mode ? ' checked' : ''}><span>${text}</span></label>`).join('')}</div></div>
    <p data-for="crowns">${rule('the score you pick')}</p><p data-for="conquest">${CONQUEST_RULE}</p><p data-for="strategy">${STRATEGY_RULE}</p>
    ${radios('rivals', 'Opponents', [1, 2, 3, 4, 5].map((n) => [n, n]), p.rivals)}
    ${radios('level', 'Skill', [['easy', 'Easy'], ['normal', 'Normal']], p.level)}
    <div data-for="crowns">${radios('points', 'Play to', GOALS, p.points)}</div>
    <div data-for="conquest">${radios('hold', 'Hold', Object.keys(LANDS_GOALS).map((n) => [n, `${n} lands`]), p.hold)}</div>
    <div data-for="strategy">${radios('length', 'Length', LENGTHS, p.length)}</div>
    <div class="row">${canClose ? sheetBtn('close', 'Back', 'quiet') : ''}${sheetBtn('start', 'Start game', 'go')}</div>`,
    {
      start() {
        const read = (f) => $('sheet').querySelector(`[name=${f}]:checked`).value;
        const prefs = { mode: read('mode'), rivals: +read('rivals'), level: read('level'), points: +read('points'), hold: +read('hold'), length: +read('length') };
        store.set(PREFS, prefs);
        start(prefs);
      },
      ...(canClose && { close: closeSheet }),
    },
  );
  const show = () => {
    const mode = $('sheet').querySelector('[name=mode]:checked').value;
    $('sheet').querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== mode; });
  };
  $('sheet').querySelector('.head').onchange = show;
  show();
}

function showMenu() {
  if (g.phase === 'over') return showSetup(false);
  const full = document.fullscreenEnabled;
  openSheet(
    `<h1 id="sheet-title">Paused</h1>
    ${strategy() ? strategyHelp() : ground() ? conquestHelp() : `<ul>
      <li>${rule(g.crownGoal)} Take the crown that gets you there and you win on the spot.</li>
      <li><strong>Place:</strong> tap your lands and armies split between them. Lands, continents and every third card bring more.</li>
      <li><strong>Attack:</strong> tap any enemy, near or far. Each battle is rolled three times and the middle result counts. A dashed ring means poor odds, so it asks for a second tap.</li>
      <li><strong>End turn:</strong> armies with no enemy beside them march to the front.</li>
      <li>Pinch to zoom, drag to look around.</li>
    </ul>`}
    <p class="keys"><kbd>Space</kbd> end turn, ${ground() ? '<kbd>M</kbd> move armies, <kbd>U</kbd> undo, <kbd>+</kbd> <kbd>−</kbd> change armies, ' : ''}${ground() && !strategy() ? '<kbd>C</kbd> cash cards, ' : ''}<kbd>S</kbd> skip rivals, <kbd>Z</kbd> zoom, <kbd>Esc</kbd> cancel or menu</p>
    <div class="row">${sheetBtn('new', 'New game', 'quiet')}${full ? sheetBtn('full', document.fullscreenElement ? 'Exit full screen' : 'Full screen', 'quiet') : ''}${sheetBtn('close', 'Resume', 'go')}</div>`,
    {
      close: closeSheet,
      new: () => showSetup(true),
      full() {
        const flip = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        flip.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
        closeSheet();
      },
    },
  );
}

const tempers = () => g.players.filter((p, i) => i !== ME && p.alive).map((p) => `${p.name} is ${p.temper}`).join(', ');
function strategyHelp() {
  return `<ul>
    <li><strong>Score:</strong> as your turn starts, a point for each land in your biggest joined group. Faded lands are cut off. First to ${g.scoreGoal} wins.</li>
    <li><strong>${E.ORDERS} orders a turn:</strong> each one adds ${E.RAISE} armies to a land, attacks next door, or moves armies through joined lands.</li>
    <li><strong>Cut-off lands</strong> (faded, white die) score nothing and defend with one die. So cut rivals in two, and guard your own narrow spots.</li>
    <li><strong>Dice:</strong> you roll 3, they roll 2. Odds show round the land you tap.</li>
  </ul>`;
}
function conquestHelp() {
  return `<ul>
    <li><strong>Win:</strong> hold ${E.landGoal(g)} lands as your turn starts. ${g.round >= g.steady ? 'That falls by one a round.' : `From round ${g.steady + 1} that falls by one a round.`}</li>
    <li><strong>New ground</strong> (white die) defends with just one die for a round.</li>
    <li><strong>Supply:</strong> only your biggest joined group pays. Faded lands are cut off.</li>
    <li><strong>Cards:</strong> take a land, earn one. 3 bring ${E.CASH[3]}, 4 bring ${E.CASH[4]}, 5 bring ${E.CASH[5]}. Knock a rival out to take theirs.</li>
    <li><strong>Move:</strong> once a turn, after attacking, between joined lands.</li>
    <li>${tempers()}.</li>
  </ul>`;
}

function showOut() {
  openSheet(
    `<h1 id="sheet-title">You're out</h1><p>You lost your last land in round ${g.round}.</p>
    <div class="row">${sheetBtn('watch', 'Watch the rest', 'quiet')}${sheetBtn('again', 'New game', 'go')}</div>`,
    { watch() { watching = true; pace = 'slow'; closeSheet(); update(); }, again: playAgain },
  );
}

const REVEAL = 1300; // ms to see the winning move before the result covers it
function finish(last = '') {
  store.set(SAVE, null);
  update();
  const won = g.winner === ME;
  const mine = run;
  setTimeout(() => mine === run && g.phase === 'over' && openSheet(
    `<h1 id="sheet-title">${won ? 'You win' : `${g.players[g.winner].name} wins`}</h1>
    <p>${last}${g.players.map((p, i) => `${p.name} ${ground() && !strategy() ? E.landsOf(g, i).length : p.score}`).join(', ')}${ground() && !strategy() ? ' lands' : ''}. ${plural(g.round, 'round', 'rounds')}.</p>
    <div class="row">${sheetBtn('look', 'See the map', 'quiet')}${sheetBtn('again', 'Play again', 'go')}</div>`,
    { look: closeSheet, again: playAgain },
  ), REVEAL);
}

// --- Start -------------------------------------------------------------------------------------
const playAgain = () => start({ ...DEFAULTS, ...store.get(PREFS) });
function deal({ mode, rivals, level, points, hold, length }) {
  return E.newGame({
    players: Array.from({ length: rivals + 1 }, (_, i) => ({ name: NAMES[i], level, human: i === ME })),
    mode,
    crowns: points,
    points: Math.round((E.GOAL[rivals + 1] * length) / 10) * 10,
    lands: hold,
    steady: LANDS_GOALS[hold],
  });
}
function start(prefs) {
  g = deal(prefs);
  resume();
}
function resume() {
  run++;
  watching = !g.players[ME].alive;
  ui = freshUi();
  // Armies already shared out but not yet used go back in hand.
  if (myTurn() && placing()) while (g.placed.length) E.undoPlace(g);
  if (myTurn()) ui.note = warning();
  closeSheet();
  update();
  if (!myTurn()) playOthers();
}

const saved = store.get(SAVE);
if (saved?.v === 2 && (saved.mode !== 'strategy' || saved.raised !== undefined)) {
  g = saved;
  resume();
} else {
  // Show a dealt board behind the set-up sheet, without saving it.
  g = deal(DEFAULTS);
  ui = freshUi();
  update();
  store.set(SAVE, null);
  showSetup(false);
}

// The save is already on disk, so a reload here loses nothing.
addEventListener('load', refreshIfStale);
