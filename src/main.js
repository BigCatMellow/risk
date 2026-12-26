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
const ONE_TAP = 'risk.onetap';
const AUTO_SKIP = 'risk.autoskip';

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
};

let g; // the game
let ui; // what is selected; never saved
let run = 0; // bumping this stops any computer turns still playing out
let pace = 'quick'; // how rivals' turns play out: 'slow', 'quick' or 'instant'
let watching = false;
let autoSkip = store.get(AUTO_SKIP) ?? true; // rivals' turns fly by
let oneTap = store.get(ONE_TAP) ?? true; // attack: tap an enemy and it is fought out
const freshUi = () => ({ from: null, to: null, n: 0, last: null, dice: null, note: '', sure: null, hit: null });

const map = createMap($('map'), { onPress: press, onHold: hold, onZoom });
const name = (t) => LANDS[t].name;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const myTurn = () => g.turn === ME && g.phase !== 'over' && g.players[ME].alive;

function onZoom(close) {
  $('stage').classList.toggle('close', close);
  const b = document.querySelector('[data-act=zoom]');
  if (b) b.outerHTML = zoomButton();
}

// --- What can be tapped right now ----------------------------------------------
function choices() {
  if (!myTurn()) return { can: new Set() };
  const mine = E.landsOf(g, ME);
  if (g.phase === 'reinforce') return { can: new Set(g.pool ? mine : []), from: ui.last };
  if (g.phase === 'attack') {
    const { from, to } = ui;
    const ready = mine.filter((t) => E.canAttackFrom(g, t));
    if (oneTap) {
      const can = new Set((from === null ? ready : [from]).flatMap((t) => E.enemiesNear(g, t)));
      const risky = new Set([...can].filter((t) => !goodOdds(from ?? strongest(t), t)));
      return { can, risky, tap: new Set([...ready, ...ready.flatMap((t) => E.enemiesNear(g, t))]), strict: true, from, to: ui.sure };
    }
    // Any attacker or reachable enemy answers a tap, so near misses land well.
    const tap = new Set(ready.flatMap((t) => [t, ...E.enemiesNear(g, t)]));
    if (from === null) return { can: new Set(ready), tap };
    return { can: new Set(E.enemiesNear(g, from)), tap, from, to, focus: true };
  }
  if (g.phase === 'occupy') return { can: new Set(), from: g.occupy.from, to: g.occupy.to, focus: true };
  if (g.phase === 'fortify') {
    const { from, to } = ui;
    if (g.supply && from === null) {
      const linked = mine.filter((t) => E.connected(g, t).size);
      return { can: new Set(linked.filter((t) => g.armies[t] > 1 || E.lineFrom(g, t))), tap: new Set(linked) };
    }
    if (from === null) return { can: new Set(mine.filter((t) => g.armies[t] > 1 && E.connected(g, t).size)) };
    const can = E.connected(g, from);
    return { can, tap: new Set([from, ...can]), from, to, focus: true };
  }
  return { can: new Set() };
}

function press(t) {
  if (!myTurn() || !$('sheet').hidden || performance.now() < tapAt) return;
  ui.note = '';
  if (g.phase === 'reinforce') {
    if (t === null || !g.pool) return;
    if (g.owner[t] !== ME) ui.note = 'Place armies on your own lands.';
    else placeOne(t);
  } else if (g.phase === 'attack') pressAttack(t);
  else if (g.phase === 'fortify') pressFortify(t);
  update();
  showReach();
}

/** Close up, keep the chosen land and everywhere it can go in sight. */
function showReach() {
  if (g.phase === 'attack' && ui.from !== null) map.reveal([ui.from, ...(ui.to === null ? E.enemiesNear(g, ui.from) : [ui.to])]);
}

function hold(t) {
  if (!myTurn() || g.phase !== 'reinforce' || !g.pool || g.owner[t] !== ME) return false;
  placeOne(t);
  update();
  return true;
}
function placeOne(t) {
  E.place(g, t);
  ui.last = t;
  whenPlaced();
}
/** The last army is down: go straight to attacking, unless cards must be traded. */
function whenPlaced() {
  if (g.pool || E.mustTrade(g)) return;
  E.startAttack(g);
  ui = freshUi();
  // Someone tapping fast to place must not attack or press a new button by accident.
  readyAt = tapAt = performance.now() + 450;
}

/** Your biggest army beside an enemy land, if any can attack it. */
const strongest = (t) => NEIGHBOURS[t].filter((n) => g.owner[n] === g.turn && g.armies[n] > 1).sort((a, b) => g.armies[b] - g.armies[a])[0];
const goodOdds = (from, to) => E.winChance(g.armies[from], g.armies[to]) >= 0.5;
const percent = (from, to) => {
  const odds = Math.round(E.winChance(g.armies[from], g.armies[to]) * 100);
  return `${odds > 99 ? 'Over 99' : odds < 1 ? 'Under 1' : odds}%`;
};

/** One tap, one battle: fight to the end and move in without asking. */
function rush(from, to) {
  const sure = ui.sure === to;
  ui.sure = null;
  if (!goodOdds(from, to) && !sure) {
    ui.sure = to;
    ui.note = `${name(to)}: ${percent(from, to)} to win. Tap again to attack anyway.`;
    return;
  }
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
  const cost = `Lost ${r.lostA}, killed ${r.lostD}.`;
  if (!r.captured) return void (ui.note = `${name(to)} held. ${cost}`);
  navigator.vibrate?.(30);
  if (g.phase === 'over') return finish();
  // The army moves on, unless the only enemies left are behind it.
  const stay = !E.enemiesNear(g, to).length && E.enemiesNear(g, from).length;
  E.occupy(g, stay ? g.occupy.min : g.occupy.max);
  ui.note = `Took ${name(to)}. ${cost}${r.eliminated !== null ? ` ${g.players[r.eliminated].name} is out! You take their cards.` : ''}`;
  map.reveal([to, ...E.enemiesNear(g, to)]);
}

function pressAttack(t) {
  ui.dice = null;
  if (t !== ui.sure) ui.sure = null;
  if (t === null) return void (ui.from = ui.to = null);
  if (g.owner[t] === ME) {
    ui.to = null;
    if (t === ui.from) ui.from = null;
    else if (E.canAttackFrom(g, t)) ui.from = t;
    else {
      ui.from = null;
      ui.note = g.armies[t] < 2 ? `${name(t)} needs 2+ armies to attack.` : `${name(t)} has no enemy next to it.`;
    }
    return;
  }
  if (ui.from !== null && NEIGHBOURS[ui.from].includes(t)) return oneTap ? rush(ui.from, t) : void (ui.to = t);
  // Tapped an enemy first: attack from the strongest land beside it.
  const best = strongest(t);
  if (best === undefined) {
    ui.from = ui.to = null;
    ui.note = `You can't reach ${name(t)} yet.`;
  } else if (oneTap) rush(best, t);
  else [ui.from, ui.to] = [best, t];
}

function pressFortify(t) {
  if (t === null || t === ui.from) return void (ui.from = ui.to = null);
  if (ui.from !== null && E.connected(g, ui.from).has(t)) {
    if (g.supply) {
      E.setLine(g, ui.from, t);
      ui.note = `Line set: ${name(ui.from)} to ${name(t)}. It runs every time you end your turn.`;
      ui.from = null;
      return;
    }
    ui.to = t;
    ui.n = g.armies[ui.from] - 1;
    return;
  }
  ui.from = ui.to = null;
  if (g.owner[t] !== ME) ui.note = 'Pick one of your own lands.';
  else if (!g.supply && g.armies[t] < 2) ui.note = `${name(t)} has no spare armies.`;
  else if (!E.connected(g, t).size) ui.note = `${name(t)} isn't linked to your other lands.`;
  else ui.from = t;
}

// --- Buttons -----------------------------------------------------------------------
const limits = () => (g.phase === 'occupy' ? [g.occupy.min, g.occupy.max] : [1, g.armies[ui.from] - 1]);

// Buttons share one spot under the thumb, so a double tap could spill into the
// next phase. Ignore taps for a moment after the phase changes.
let readyAt = 0;
let tapAt = 0; // the same guard for map taps, after a one-tap battle

const actions = {
  rest() { E.place(g, ui.last, g.pool); whenPlaced(); },
  undo() {
    const last = E.undoPlace(g);
    ui = { ...freshUi(), last };
  },
  trade() {
    const r = E.trade(g);
    ui.note = `Traded: +${r.armies} armies${r.bonusLand !== null ? `, +2 in ${name(r.bonusLand)}` : ''}.`;
  },
  attack() { E.startAttack(g); ui = freshUi(); },
  roll() { fight(E.roll(g, ui.from, ui.to)); },
  blitz() { fight(E.blitz(g, ui.from, ui.to)); },
  back() { ui.from = ui.to = ui.dice = ui.sure = null; },
  oneTap() {
    oneTap = !oneTap;
    store.set(ONE_TAP, oneTap);
    ui = freshUi();
  },
  doneAttack() { E.endAttack(g); ui = freshUi(); },
  less() { ui.n = Math.max(limits()[0], ui.n - 1); },
  more() { ui.n = Math.min(limits()[1], ui.n + 1); },
  min() { ui.n = limits()[0]; },
  max() { ui.n = limits()[1]; },
  occupy() {
    const { from, to } = g.occupy;
    const { note: news } = ui;
    E.occupy(g, ui.n);
    ui = { ...freshUi(), note: news };
    // Keep the push going from wherever can still attack.
    if (g.phase === 'attack') ui.from = [to, from].find((t) => E.canAttackFrom(g, t)) ?? null;
  },
  fortify() { E.fortify(g, ui.from, ui.to, ui.n); passOn(); },
  dropLine() {
    E.dropLine(g, ui.from);
    ui = freshUi();
    ui.note = 'Line removed.';
  },
  end() { passOn(E.endTurn(g)); },
  skip() { pace = 'instant'; },
  autoSkip() {
    autoSkip = !autoSkip;
    store.set(AUTO_SKIP, autoSkip);
    if (!myTurn()) pace = autoSkip ? 'quick' : 'slow';
  },
  zoom() {
    if (map.isZoomed()) return map.wholeMap();
    // Zoom to what you are doing, or else to your strongest front.
    const front = E.landsOf(g, ME).filter((t) => E.enemiesNear(g, t).length).sort((a, b) => g.armies[b] - g.armies[a])[0];
    map.zoomTo(ui.from ?? ui.last ?? front);
  },
  menu: showMenu,
};

function fight(r) {
  const { from, to } = ui;
  map.loss(from, r.lostA);
  map.loss(to, r.lostD);
  ui.dice = r;
  if (r.captured) {
    navigator.vibrate?.(30);
    if (g.phase === 'over') return finish();
    ui.note = r.eliminated !== null ? `${g.players[r.eliminated].name} is out! You take their cards.` : '';
    ui.n = g.occupy.max;
    if (g.occupy.min === g.occupy.max) actions.occupy(); // nothing to choose
  } else if (g.armies[from] < 2) {
    ui.from = ui.to = null;
    ui.note = `The attack on ${name(to)} failed.`;
  }
}

$('stage').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || performance.now() < readyAt) return;
  const before = g.phase;
  actions[b.dataset.act]();
  if (b.dataset.act === 'occupy') showReach();
  if (g.phase !== before) readyAt = performance.now() + 350;
  update();
});

// --- Computer turns -------------------------------------------------------------------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PAUSE = {
  slow: { step: 60, place: 300, trade: 350, attack: 620, occupy: 180, fortify: 450 },
  quick: { step: 0, place: 100, trade: 80, attack: 150, fortify: 130 },
  instant: { step: 0 },
};
const LONG_ROUND = 20; // battles after which quick turns speed up again

const CONVOY = 550; // ms to watch your own supply arrive

function passOn(moved = []) {
  ui = freshUi();
  playOthers(moved);
}
const myCuts = () => E.linesOf(g, ME).filter((l) => E.isCut(g, l)).map((l) => l.path[0]);

async function playOthers(moved = []) {
  const mine = ++run;
  const before = { cuts: myCuts(), lines: E.linesOf(g, ME).length };
  const held = new Set(E.landsOf(g, ME));
  pace = autoSkip && !watching ? 'quick' : 'slow';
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
    else if (s.type === 'trade') ui.note = `Traded cards for ${s.armies}`;
    else if (s.type === 'fortify') ui.note = `Moved ${s.n} to ${name(s.to)}`;
    ui.show = { who, from: s.from ?? null, to: s.to ?? null };
    if (s.eliminated === ME) {
      update();
      showOut();
      continue;
    }
    if (pace === 'instant') continue;
    if (s.type !== 'phase') update();
    const pause = PAUSE[pace][s.type] ?? 0;
    if (pause) await wait(pace === 'quick' && battles > LONG_ROUND ? pause / 2 : pause);
  }
  if (mine !== run) return;
  ui = freshUi();
  if (g.phase === 'over') return finish();
  const lost = [...held].filter((t) => g.owner[t] !== ME);
  const near = g.players.findIndex((p, i) => i !== ME && E.isClosing(g, i));
  if (near >= 0) ui.note = `${g.players[near].name} wins next turn! Take ${E.crownsOf(g, near).map(name).join(' or ')}.`;
  else if (lost.length) ui.note = `Lost ${lost.slice(0, 2).map(name).join(', ')}${lost.length > 2 ? ` and ${lost.length - 2} more` : ''}.`;
  if (myCuts().some((t) => !before.cuts.includes(t)) || E.linesOf(g, ME).length < before.lines) ui.note += ' Supply line cut!';
  update();
}

// --- Drawing -----------------------------------------------------------------------------
const btn = (act, label, kind = '', off = false) => `<button class="btn ${kind}" data-act="${act}"${off ? ' disabled' : ''}>${label}</button>`;
const toggle = (act, label, on) => `<button class="btn quiet switch" data-act="${act}" role="switch" aria-checked="${on}">${label}<i></i></button>`;
const zoomButton = () => `<button class="icon" data-act="zoom" aria-label="${map.isZoomed() ? 'Show whole map' : 'Zoom in'}"><svg viewBox="0 0 22 22"><circle cx="9" cy="9" r="7.5"/><path d="M14.5 14.5 21 21M5.5 9H12.5${map.isZoomed() ? '' : 'M9 5.5V12.5'}"/></svg></button>`;
const note = () => (ui.note ? `<p>${ui.note}</p>` : '');

function diceView(r) {
  if (!r || r.rolls > 1) return r ? `<p class="dim">Lost ${r.lostA}, killed ${r.lostD}.</p>` : '';
  const row = (label, own, foe, colour, attacker) =>
    `<span>${label}</span><div style="--c:${colour}">${own
      .map((v, i) => `<i class="${i < foe.length && (attacker ? v <= foe[i] : v < foe[i]) ? 'lost' : ''}">${v}</i>`)
      .join('')}</div>`;
  return `<div class="dice">${row('You', r.attack, r.defend, 'var(--p0)', true)}${row('Them', r.defend, r.attack, 'var(--text-2)', false)}</div>`;
}

function cardsLine() {
  const n = g.players[ME].cards.length;
  return n ? `<p class="dim">${plural(n, 'card', 'cards')}${E.findSet(g, ME) ? '' : ', no set yet'}</p>` : '';
}
const stepper = () => {
  const [lo, hi] = limits();
  return `<div class="stepper">${btn('less', '<span aria-label="One fewer">−</span>', '', ui.n <= lo)}<b aria-live="polite">${ui.n}</b>${btn('more', '<span aria-label="One more">+</span>', '', ui.n >= hi)}</div>
  <div class="pair">${btn('min', `Min ${lo}`, 'quiet')}${btn('max', `Max ${hi}`, 'quiet')}</div>`;
};
const duel = (from, to) => `<div class="duel" style="--ca:var(--p${g.owner[from]});--cd:var(--p${g.owner[to]})">
  <span class="a">${name(from)}</span><span class="a">${g.armies[from]}</span><span class="d">${name(to)}</span><span class="d">${g.armies[to]}</span></div>`;

const CROWNLET = `<svg class="crown" viewBox="-12 -9 24 16" role="img" aria-label="crown"><path d="${CROWN}"/></svg>`;

function railBody() {
  if (g.phase === 'over') return `<div class="say"><p>${g.players[g.winner].name === 'You' ? 'You win' : `${g.players[g.winner].name} wins`}.</p></div>${btn('menu', 'New game', 'go')}`;
  if (!myTurn()) return `<div class="say">${note()}</div>${watching ? '' : toggle('autoSkip', 'Quick turns', autoSkip)}${btn('skip', watching ? 'Skip to the end' : 'Skip to my turn', 'quiet', pace === 'instant')}`;

  if (g.phase === 'reinforce') {
    const pay = E.income(g, ME);
    const must = E.mustTrade(g);
    const set = E.findSet(g, ME);
    const why = [`${pay.base} for lands`, ...pay.continents.map((c) => `${c.bonus} for ${c.name}`)].join(', ');
    return `<div class="say">
      <div class="big"><b>${g.pool}</b><span>${g.pool === 1 ? 'army' : 'armies'}<br>to place</span></div>
      ${note() || (g.pool ? '<p>Tap your lands to add armies. Hold to add fast.</p>' : must ? '<p>5+ cards: trade a set to go on.</p>' : '<p>All placed.</p>')}
      ${g.placed.length ? '' : `<p class="dim">${why}</p>`}${cardsLine()}
    </div>
    ${set ? btn('trade', `Trade 3 cards: +${E.setValue(g.trades)}`, must ? 'go' : '') : ''}
    ${g.placed.length ? btn('undo', 'Undo', 'quiet') : ''}
    ${g.pool ? (ui.last !== null ? btn('rest', `Put all ${g.pool} in ${name(ui.last)}`, 'go') : '') : btn('attack', 'Start attacking', must ? '' : 'go', must)}`;
  }

  if (g.phase === 'attack') {
    const { from, to } = ui;
    if (from !== null && to !== null) {
      return `<div class="say">${duel(from, to)}<p>${percent(from, to)} to win</p>${diceView(ui.dice)}</div>
      ${btn('back', 'Cancel', 'quiet')}${btn('roll', 'Roll once')}${btn('blitz', 'Blitz', 'go')}`;
    }
    const any = E.landsOf(g, ME).some((t) => E.canAttackFrom(g, t));
    const say = from !== null
      ? `<p><strong>${name(from)}</strong> attacks. Tap an enemy with a white ring.</p>`
      : `<p>${!any ? 'No attacks left.' : oneTap ? 'Tap an enemy with a white ring to attack.' : 'Tap an enemy to attack, or pick your land first.'}</p>`;
    return `<div class="say">${note()}${oneTap && ui.note && any ? '' : say}${g.captured ? '<p class="dim">Card earned this turn.</p>' : '<p class="dim">Take a land to earn a card.</p>'}</div>
    ${from === null && g.placed.length ? btn('undo', 'Undo placing', 'quiet') : ''}${from !== null ? btn('back', 'Cancel', 'quiet') : toggle('oneTap', 'One-tap attack', oneTap)}${btn('doneAttack', 'Done attacking', from === null ? 'go' : '')}`;
  }

  if (g.phase === 'occupy')
    return `<div class="say">${note()}<p>You took <strong>${name(g.occupy.to)}</strong>. Move in how many?</p>${stepper()}</div>${btn('occupy', `Move ${ui.n} in`, 'go')}`;

  if (g.supply) return supplyBody();

  // fortify
  if (ui.to !== null)
    return `<div class="say"><p>${name(ui.from)} to <strong>${name(ui.to)}</strong></p>${stepper()}</div>${btn('back', 'Cancel', 'quiet')}${btn('fortify', `Move ${ui.n}, end turn`, 'go')}`;
  return `<div class="say">${note()}<p>${ui.from !== null ? `From <strong>${name(ui.from)}</strong>. Tap where to send armies.` : 'One free move between your linked lands. Tap where from.'}</p></div>
  ${ui.from !== null ? btn('back', 'Cancel', 'quiet') : toggle('autoSkip', 'Quick turns', autoSkip)}${btn('end', 'End turn', ui.from === null ? 'go' : '')}`;
}

function supplyBody() {
  const lines = E.linesOf(g, ME);
  if (ui.from !== null) {
    const line = E.lineFrom(g, ui.from);
    return `<div class="say"><p>From <strong>${name(ui.from)}</strong>. Tap where its armies should go.</p>${line ? `<p class="dim">Now feeds ${name(line.path.at(-1))}.</p>` : ''}</div>
    ${line ? btn('dropLine', 'Remove line', 'quiet') : ''}${btn('back', 'Cancel', 'quiet')}`;
  }
  const cut = lines.find((l) => E.isCut(g, l));
  const idle = lines.find((l) => !E.isCut(g, l) && !E.enemiesNear(g, l.path.at(-1)).length && !E.lineFrom(g, l.path.at(-1)));
  const say = note()
    || (cut ? `<p>The line to ${name(cut.path.at(-1))} is cut. Armies wait at the break. Retake it, or tap ${name(cut.path[0])} to reroute.</p>`
      : idle ? `<p>${name(idle.path.at(-1))} is no longer at the front. Tap it to extend the line.</p>`
        : `<p>${lines.length ? 'Tap a land to add or change a line.' : 'Tap a back land, then a front land, to link them.'}</p>`);
  return `<div class="say">${say}<p class="dim">${lines.length ? `${plural(lines.length, 'line', 'lines')} set.` : 'Spare armies then move up every turn.'}</p></div>
  ${toggle('autoSkip', 'Quick turns', autoSkip)}${btn('end', 'End turn', 'go')}`;
}

function update() {
  const step = { reinforce: 0, attack: 1, occupy: 1, fortify: 2 }[g.phase];
  const rail = $('rail');
  const focused = rail.contains(document.activeElement) && document.activeElement.dataset.act;
  rail.style.setProperty('--c', `var(--p${g.turn})`);
  rail.innerHTML = `<div class="top"><span class="who">${g.turn === ME ? 'Your turn' : g.players[g.turn].name}</span>
    ${myTurn() ? zoomButton() : ''}<button class="icon" data-act="menu" aria-label="Menu"><svg viewBox="0 0 22 22"><path d="M1 4H21M1 11H21M1 18H21"/></svg></button></div>
    <ol class="steps">${['Place', 'Attack', g.supply ? 'Supply' : 'Move'].map((s, i) => `<li${i === step ? ' aria-current="step"' : ''}>${s}</li>`).join('')}</ol>${railBody()}`;
  if (focused) (rail.querySelector(`[data-act="${focused}"]:not(:disabled)`) ?? rail.querySelector('.go'))?.focus();

  $('players').innerHTML = g.players
    .map((p, i) => `<li class="${i === g.turn ? 'now' : ''}${p.alive ? '' : ' out'}" style="--c:var(--p${i})">
      <svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="${PIECES[i]}"/></svg><span>${p.name}</span><span class="n">${p.score}</span><span>${CROWNLET.repeat(E.crownsOf(g, i).length)}</span></li>`)
    .join('') + `<li class="goal">First to ${g.crownGoal}</li>`;
  if ($('live').textContent !== ui.note) $('live').textContent = ui.note;

  const view = choices();
  const shown = !myTurn() && ui.show ? ui.show : null;
  // While choosing how many to move in, the map previews the split.
  let board = g;
  if (g.phase === 'occupy' && myTurn()) {
    board = { ...g, armies: [...g.armies] };
    board.armies[g.occupy.from] -= ui.n;
    board.armies[g.occupy.to] = ui.n;
  }
  map.render(board, shown ? { can: new Set(), from: shown.from, to: shown.to } : view);
  map.supply((g.lines ?? []).map((l) => ({ path: l.path, owner: l.p, mine: l.p === ME, lost: new Set(l.path.filter((t) => g.owner[t] !== l.p)) })));
  if (shown) map.arrow(shown.from, shown.to);
  else if (myTurn() && ui.hit) map.arrow(ui.hit.from, ui.hit.to);
  else map.arrow(view.focus ? view.from : null, view.focus ? view.to : null);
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
  sheet.onkeydown = (e) => {
    if (e.key === 'Escape' && buttons.close) buttons.close();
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

function showSetup(canClose) {
  const p = { rivals: 3, level: 'normal', mode: 'classic', ...store.get(PREFS) };
  openSheet(
    `<h1 id="sheet-title">Risk</h1>
    ${radios('rivals', 'Opponents', [1, 2, 3, 4, 5].map((n) => [n, n]), p.rivals)}
    ${radios('level', 'Skill', [['easy', 'Easy'], ['normal', 'Normal']], p.level)}
    ${radios('mode', 'Armies move', [['classic', 'Classic'], ['supply', 'Supply lines']], p.mode)}
    <div class="row">${canClose ? sheetBtn('close', 'Back', 'quiet') : ''}${sheetBtn('start', 'Start game', 'go')}</div>`,
    {
      start() {
        const read = (f) => $('sheet').querySelector(`[name=${f}]:checked`).value;
        const prefs = { rivals: +read('rivals'), level: read('level'), mode: read('mode') };
        store.set(PREFS, prefs);
        start(prefs);
      },
      ...(canClose && { close: closeSheet }),
    },
  );
}

function showMenu() {
  if (g.phase === 'over') return showSetup(false);
  const full = document.fullscreenEnabled;
  openSheet(
    `<h1 id="sheet-title">Paused</h1>
    <ul>
      <li>Your turn begins: score 1 for each crown you hold. First to ${g.crownGoal} wins.</li>
      <li>Pinch to zoom, drag to look around. The magnifier does both in one tap.</li>
      <li><strong>Place:</strong> lands and whole continents earn armies each turn.</li>
      <li><strong>Attack:</strong> highest dice win, ties go to the defender. With one-tap attack, tap an enemy to fight it out. A dashed ring means poor odds, so it asks for a second tap.</li>
      <li>${g.supply
        ? '<strong>Supply:</strong> link a back land to a front land. Spare armies move up every time you end your turn. Stops beside an enemy keep theirs. If a rival takes a land on the line, armies wait at the break. Cut rivals\' lines too.'
        : '<strong>Move:</strong> shift armies once, then your turn ends.'} Turn off quick turns there to watch rivals play slowly.</li>
      <li>Take a land to earn a card. Three alike or three different trade for armies.</li>
    </ul>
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

function showOut() {
  openSheet(
    `<h1 id="sheet-title">You're out</h1><p>You lost your last land in round ${g.round}.</p>
    <div class="row">${sheetBtn('watch', 'Watch the rest', 'quiet')}${sheetBtn('again', 'New game', 'go')}</div>`,
    { watch() { watching = true; pace = 'slow'; closeSheet(); update(); }, again: () => showSetup(false) },
  );
}

function finish() {
  store.set(SAVE, null);
  update();
  const won = g.winner === ME;
  openSheet(
    `<h1 id="sheet-title">${won ? 'You win' : `${g.players[g.winner].name} wins`}</h1>
    <p>${won ? 'You' : 'They'} scored ${g.players[g.winner].score} for crowns by round ${g.round}.</p>
    <div class="row">${sheetBtn('look', 'See the map', 'quiet')}${sheetBtn('again', 'Play again', 'go')}</div>`,
    { look: closeSheet, again: () => showSetup(false) },
  );
}

// --- Start -------------------------------------------------------------------------------------
function deal({ rivals, level, mode }) {
  return E.newGame({
    players: Array.from({ length: rivals + 1 }, (_, i) => ({ name: NAMES[i], level })),
    crowns: 10,
    supply: mode === 'supply',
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
  if (g.phase === 'occupy' && g.turn === ME) ui.n = g.occupy.max;
  closeSheet();
  update();
  if (!myTurn()) playOthers();
}

const saved = store.get(SAVE);
if (saved?.v === 1) {
  g = saved;
  resume();
} else {
  // Show a dealt board behind the set-up sheet, without saving it.
  g = deal({ rivals: 3, level: 'normal' });
  ui = freshUi();
  update();
  store.set(SAVE, null);
  showSetup(false);
}

// The save is already on disk, so a reload here loses nothing.
addEventListener('load', refreshIfStale);
