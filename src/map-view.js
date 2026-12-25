// Draws the board and turns taps into land choices.
import { LANDS, CONTINENTS, CONTINENT_LANDS } from './world.js';
import { VIEW, SHAPES, LANES } from './map-data.js';
import { holdsContinent } from './engine.js';

const NS = 'http://www.w3.org/2000/svg';
// One badge shape per player, so ownership never depends on colour alone.
export const PIECES = [
  'M-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z', // disc
  'M-9-9H9V9H-9Z', // square
  'M0-12.5 12.5 0 0 12.5-12.5 0Z', // diamond
  'M-6-10H6L11.5 0 6 10H-6L-11.5 0Z', // hexagon
  'M0-12 10.5-4 8.5 9.5H-8.5L-10.5-4Z', // house
  'M-10-9.5H10V2L0 12.5-10 2Z', // shield
];
const LABEL_AT = { na: [186, 118], sa: [212, 284], eu: [207, 66], af: [260, 244], as: [432, 222], au: [462, 296] };

const node = (tag, attrs = {}, parent) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent?.append(el);
  return el;
};

/** onPress(land) fires on touch down, onHold(land) repeats while held. */
export function createMap(svg, { onPress, onHold }) {
  svg.setAttribute('viewBox', `0 0 ${VIEW.w} ${VIEW.h}`);
  const lanes = node('g', {}, svg);
  for (const [a, b] of LANES) {
    const [p, q] = [SHAPES[a], SHAPES[b]];
    if (Math.abs(p.x - q.x) > VIEW.w / 2) {
      // Alaska to Kamchatka runs off one side and back on the other.
      const [l, r] = p.x < q.x ? [p, q] : [q, p];
      node('path', { class: 'lane', d: `M${l.x} ${l.y}H0M${r.x} ${r.y}H${VIEW.w}` }, lanes);
    } else node('path', { class: 'lane', d: `M${p.x} ${p.y}L${q.x} ${q.y}` }, lanes);
  }

  const lands = [];
  const labels = {};
  for (const c of CONTINENTS) {
    // A wide sea-coloured rim sets each continent apart whoever owns it.
    const g = node('g', {}, svg);
    for (const t of CONTINENT_LANDS[c.id]) node('path', { class: 'halo', d: SHAPES[t].d }, g);
    for (const t of CONTINENT_LANDS[c.id]) lands[t] = node('path', { d: SHAPES[t].d, 'data-land': t, role: 'button' }, g);
  }
  for (const c of CONTINENTS) {
    const [x, y] = LABEL_AT[c.id];
    const text = node('text', { x, y }, svg);
    node('tspan', {}, text).textContent = c.name;
    const bonus = node('tspan', { x, dy: 11, class: 'bonus' }, text);
    bonus.textContent = `+${c.bonus}`;
    labels[c.id] = text;
  }
  const edgeLayer = node('g', {}, svg);
  const edges = SHAPES.map((s) => node('path', { class: 'edge', d: s.d }, edgeLayer));
  const arrowLayer = node('g', {}, svg);
  const badgeLayer = node('g', {}, svg);
  const badges = SHAPES.map((s) => {
    const spot = node('g', { transform: `translate(${s.x} ${s.y})` }, badgeLayer);
    const g = node('g', { class: 'badge' }, spot);
    return { g, piece: node('path', {}, g), text: node('text', { y: 4.4 }, g) };
  });
  const fxLayer = node('g', {}, svg);

  let actionable = new Set();

  function render(g, { can = new Set(), from = null, to = null, focus = false } = {}) {
    actionable = can;
    svg.classList.toggle('focus', focus);
    for (let t = 0; t < LANDS.length; t++) {
      const state = `${can.has(t) ? ' can' : ''}${t === from ? ' from' : ''}${t === to ? ' to' : ''}`;
      const owner = g.owner[t];
      const el = lands[t];
      el.setAttribute('class', 'land' + state);
      el.style.setProperty('--c', `var(--p${owner})`);
      el.setAttribute('aria-label', `${LANDS[t].name}, ${g.players[owner].name}, ${g.armies[t]} ${g.armies[t] === 1 ? 'army' : 'armies'}`);
      el.setAttribute('tabindex', can.has(t) ? 0 : -1);
      el.setAttribute('aria-disabled', !can.has(t));
      edges[t].setAttribute('class', 'edge' + state + (document.activeElement === el && el.matches(':focus-visible') ? ' key' : ''));
      const b = badges[t];
      b.piece.setAttribute('d', PIECES[owner]);
      const n = String(g.armies[t]);
      if (b.text.textContent !== n) {
        if (b.text.textContent) {
          b.g.classList.remove('bump');
          b.g.getBoundingClientRect(); // restart the animation
          b.g.classList.add('bump');
        }
        b.text.textContent = n;
        b.text.style.fontSize = n.length > 2 ? '9.5px' : '';
      }
    }
    for (const c of CONTINENTS) {
      const holder = g.players.findIndex((_, p) => holdsContinent(g, p, c.id));
      labels[c.id].setAttribute('class', holder >= 0 ? 'continent held' : 'continent');
      if (holder >= 0) labels[c.id].style.setProperty('--c', `var(--p${holder})`);
    }
  }

  function arrow(from, to) {
    arrowLayer.replaceChildren();
    if (from == null || to == null) return;
    const p = SHAPES[from];
    const q = { ...SHAPES[to] };
    const wraps = Math.abs(p.x - q.x) > VIEW.w / 2;
    if (wraps) q.x += p.x < q.x ? -VIEW.w : VIEW.w;
    const draw = (dx) => {
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const [ux, uy] = [(q.x - p.x) / len, (q.y - p.y) / len];
      const [x1, y1] = [p.x + dx + ux * 11, p.y + uy * 11];
      const [x2, y2] = [q.x + dx - ux * 17, q.y - uy * 17];
      if (len > 32) {
        node('path', { class: 'arrow under', d: `M${x1} ${y1}L${x2} ${y2}` }, arrowLayer);
        node('path', { class: 'arrow', d: `M${x1} ${y1}L${x2} ${y2}` }, arrowLayer);
      }
      const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
      node('path', { class: 'arrow-head', d: 'M7 0-4-6V6Z', transform: `translate(${x2} ${y2}) rotate(${angle})` }, arrowLayer);
    };
    draw(0);
    if (wraps) draw(q.x < 0 ? VIEW.w : -VIEW.w);
  }

  function loss(t, n) {
    if (!n) return;
    const el = node('text', { class: 'loss', x: SHAPES[t].x, y: SHAPES[t].y - 12 }, fxLayer);
    el.textContent = `−${n}`;
    setTimeout(() => el.remove(), 1000);
  }

  // --- Input ---------------------------------------------------------------
  function toMap(e) {
    // The stage may be turned on its side, so undo that before scaling.
    const r = svg.getBoundingClientRect();
    const turned = getComputedStyle(document.getElementById('stage')).transform !== 'none';
    const [px, py, w, h] = turned
      ? [e.clientY - r.top, r.right - e.clientX, r.height, r.width]
      : [e.clientX - r.left, e.clientY - r.top, r.width, r.height];
    const k = Math.min(w / VIEW.w, h / VIEW.h);
    return { x: (px - (w - VIEW.w * k) / 2) / k, y: (py - (h - VIEW.h * k) / 2) / k, k };
  }
  function landAt(e) {
    const hit = e.target.dataset?.land;
    if (hit !== undefined && actionable.has(+hit)) return +hit;
    // Fat-finger help: a near miss snaps to the closest land you can use.
    const { x, y, k } = toMap(e);
    let best = null;
    for (const t of actionable) {
      const d = Math.hypot(SHAPES[t].x - x, SHAPES[t].y - y) * k;
      if (d < 26 && (!best || d < best.d)) best = { t, d };
    }
    if (best) return best.t;
    return hit === undefined ? null : +hit;
  }
  let timer;
  const release = () => clearTimeout(timer);
  svg.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button) return;
    e.preventDefault();
    release();
    const t = landAt(e);
    onPress(t);
    if (t === null) return;
    const again = () => {
      if (onHold(t)) timer = setTimeout(again, 75);
    };
    timer = setTimeout(again, 380);
  });
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, release);
  svg.addEventListener('contextmenu', (e) => e.preventDefault());
  svg.addEventListener('keydown', (e) => {
    const t = e.target.dataset?.land;
    if (t === undefined) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPress(+t);
    }
  });
  svg.addEventListener('focusin', (e) => {
    const t = e.target.dataset?.land;
    if (t !== undefined && e.target.matches(':focus-visible')) edges[t].classList.add('key');
  });
  svg.addEventListener('focusout', (e) => {
    const t = e.target.dataset?.land;
    if (t !== undefined) edges[t].classList.remove('key');
  });

  return { render, arrow, loss };
}
