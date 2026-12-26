// Draws the board and turns taps into land choices.
import { LANDS, CONTINENTS, CONTINENT_LANDS } from './world.js';
import { VIEW, SHAPES, SEAMS, LANES } from './map-data.js';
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
export const CROWN = 'M-9 5.5-11-5.5-4.5-1.5 0-8 4.5-1.5 11-5.5 9 5.5Z';
const LABEL_AT = { na: [214, 150], sa: [262, 262], eu: [290, 40], af: [410, 226], as: [553, 188], au: [452, 276] };

const node = (tag, attrs = {}, parent) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent?.append(el);
  return el;
};

const MAX_ZOOM = 4;
const SNAP = [0, 7, 14, 21, 28, 35]; // px around a touch to search for a land
const TOKEN = 20; // px around an army token that always means its land
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * onPress(land) fires on release, onHold(land) repeats while held,
 * onZoom(zoomed) fires when the view changes between whole map and close up.
 */
export function createMap(svg, { onPress, onHold, onZoom }) {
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
    const g = node('g', {}, svg);
    for (const t of CONTINENT_LANDS[c.id]) lands[t] = node('path', { d: SHAPES[t].d, 'data-land': t, role: 'button' }, g);
  }
  // Heavier borders set continents apart whoever owns them.
  node('path', { class: 'seam', d: SEAMS }, svg);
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
  const supplyLayer = node('g', {}, svg);
  const arrowLayer = node('g', {}, svg);
  const badgeLayer = node('g', {}, svg);
  const badges = SHAPES.map((s) => {
    const spot = node('g', { transform: `translate(${s.x} ${s.y})` }, badgeLayer);
    const g = node('g', { class: 'badge' }, node('g', { class: 'token' }, spot));
    const crown = node('path', { class: 'crown', d: CROWN, transform: 'translate(0 -15)' }, g);
    return { g, crown, piece: node('path', { class: 'piece' }, g), text: node('text', { y: 4.4 }, g) };
  });
  const fxLayer = node('g', {}, svg);

  let tappable = new Set();
  let exact = false;

  function render(g, { can = new Set(), tap = can, risky = new Set(), strict = false, from = null, to = null, focus = false } = {}) {
    tappable = tap;
    exact = strict;
    svg.classList.toggle('focus', focus);
    for (let t = 0; t < LANDS.length; t++) {
      const state = `${can.has(t) ? ' can' : ''}${risky.has(t) ? ' risky' : ''}${t === from ? ' from' : ''}${t === to ? ' to' : ''}`;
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
      b.g.classList.toggle('royal', g.crowns.includes(t));
      b.g.classList.toggle('can', can.has(t));
      b.g.classList.toggle('risky', risky.has(t));
      b.g.classList.toggle('from', t === from);
      b.g.style.setProperty('--c', `var(--p${owner})`);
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
      const [x1, y1] = [p.x + dx + ux * 12, p.y + uy * 12];
      const [x2, y2] = [q.x + dx - ux * 18, q.y - uy * 18];
      if (len > 40) {
        node('path', { class: 'arrow under', d: `M${x1} ${y1}L${x2} ${y2}` }, arrowLayer);
        node('path', { class: 'arrow', d: `M${x1} ${y1}L${x2} ${y2}` }, arrowLayer);
      }
      const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
      node('path', { class: 'arrow-head', d: 'M7 0-4-6V6Z', transform: `translate(${x2} ${y2}) rotate(${angle})` }, arrowLayer);
    };
    draw(0);
    if (wraps) draw(q.x < 0 ? VIEW.w : -VIEW.w);
  }

  /** Straight pieces from one land to the next; two when it runs off the map's side. */
  function legs(a, b) {
    const [p, q] = [SHAPES[a], SHAPES[b]];
    if (Math.abs(p.x - q.x) <= VIEW.w / 2) return [[p.x, p.y, q.x, q.y]];
    const [out, back] = p.x < q.x ? [0, VIEW.w] : [VIEW.w, 0];
    return [[p.x, p.y, out, p.y], [back, q.y, q.x, q.y]];
  }

  /** Supply lines: [{ path, owner, mine, lost: Set of lands on it that fell }]. */
  let drawn = '';
  function supply(lines) {
    const key = JSON.stringify(lines.map((l) => [l.path, l.owner, [...l.lost]]));
    if (key === drawn) return; // leave the moving dashes alone
    drawn = key;
    supplyLayer.replaceChildren();
    for (const { path, owner, mine, lost } of lines) {
      const g = node('g', { class: `supply${mine ? ' mine' : ''}`, style: `--c:var(--p${owner})` }, supplyLayer);
      let crossed = false;
      for (let i = 1; i < path.length; i++) {
        const cut = lost.has(path[i - 1]) || lost.has(path[i]) ? ' cut' : '';
        for (const [x1, y1, x2, y2] of legs(path[i - 1], path[i])) {
          const d = `M${x1} ${y1}L${x2} ${y2}`;
          node('path', { class: 'pipe' + cut, d }, g);
          if (!cut) node('path', { class: 'flow', d }, g);
          else if (!crossed) {
            crossed = true; // one mark, where the line first breaks
            node('path', { class: 'break', d: 'M-4-4 4 4M4-4-4 4', transform: `translate(${(x1 + x2) / 2} ${(y1 + y2) / 2})` }, g);
          }
        }
      }
      // The arrow head sits just short of the last land's token.
      const [x1, y1, x2, y2] = legs(path.at(-2), path.at(-1)).at(-1);
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const back = Math.min(16, len / 2);
      const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      node('path', { class: 'supply-head', d: 'M6 0-4-5.5V5.5Z', transform: `translate(${x2 - ((x2 - x1) / len) * back} ${y2 - ((y2 - y1) / len) * back}) rotate(${angle})` }, g);
    }
  }

  /** Armies running along a line: [{ path, n }]. */
  function convoy(moves, ms) {
    for (const { path, n } of moves) {
      gain(path.at(-1), n);
      if (calm.matches) continue;
      const stops = path.slice(1).flatMap((t, i) => legs(path[i], t));
      const at = (x, y, offset) => ({ transform: `translate(${x}px, ${y}px)`, offset });
      const dot = node('circle', { class: 'convoy', r: 5 }, fxLayer);
      dot.animate(stops.flatMap(([x1, y1, x2, y2], i) => [at(x1, y1, i / stops.length), at(x2, y2, (i + 1) / stops.length)]), ms).onfinish = () => dot.remove();
    }
  }

  const loss = (t, n) => float(t, n, '−');
  const gain = (t, n) => float(t, n, '+');
  function float(t, n, sign) {
    if (!n) return;
    const el = node('text', { class: 'loss', x: SHAPES[t].x, y: SHAPES[t].y - 16 }, fxLayer);
    el.textContent = sign + n;
    setTimeout(() => el.remove(), 1000);
  }

  // --- View: zoom and pan -----------------------------------------------------
  const box = { w: VIEW.w, h: VIEW.h }; // the svg's own size, before any turning
  const view = { k: 1, x: VIEW.w / 2, y: VIEW.h / 2 }; // zoom, and the map point in the middle
  const scale = (k = view.k) => Math.min(box.w / VIEW.w, box.h / VIEW.h) * k; // px per map unit
  let zoomed = false;
  let glide = 0;

  function setView(k, x, y) {
    view.k = Math.max(1, Math.min(MAX_ZOOM, k));
    const w = box.w / scale();
    const h = box.h / scale();
    const keep = (at, size, full) => (size >= full ? full / 2 : Math.max(size / 2, Math.min(full - size / 2, at)));
    view.x = keep(x, w, VIEW.w);
    view.y = keep(y, h, VIEW.h);
    svg.setAttribute('viewBox', `${view.x - w / 2} ${view.y - h / 2} ${w} ${h}`);
    // Tokens grow slower than the land, so more of each land shows close up.
    svg.style.setProperty('--token', 0.98 * view.k ** -0.45);
    if (zoomed !== view.k > 1.05) onZoom((zoomed = !zoomed));
  }
  function glideTo(k, x, y) {
    cancelAnimationFrame(glide);
    if (calm.matches) return setView(k, x, y);
    const a = { ...view };
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / 200));
      const e = 1 - (1 - t) ** 3;
      setView(a.k + (k - a.k) * e, a.x + (x - a.x) * e, a.y + (y - a.y) * e);
      if (t < 1) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  }
  new ResizeObserver(([entry]) => {
    if (!entry.contentRect.width) return;
    box.w = entry.contentRect.width;
    box.h = entry.contentRect.height;
    setView(view.k, view.x, view.y);
  }).observe(svg);

  const wholeMap = () => glideTo(1, VIEW.w / 2, VIEW.h / 2);
  const zoomTo = (t, k = 2.2) => glideTo(k, SHAPES[t].x, SHAPES[t].y);

  /** When close up, move (and if needed back off) until these lands are in sight. */
  function reveal(list) {
    if (!zoomed || !list.length) return;
    const edge = 24;
    const xs = list.map((t) => SHAPES[t].x);
    const ys = list.map((t) => SHAPES[t].y);
    const [l, r, t, b] = [Math.min(...xs) - edge, Math.max(...xs) + edge, Math.min(...ys) - edge, Math.max(...ys) + edge];
    const k = Math.max(1, Math.min(view.k, box.w / scale(1) / (r - l), box.h / scale(1) / (b - t)));
    const w = box.w / scale(k) / 2;
    const h = box.h / scale(k) / 2;
    const x = Math.min(l + w, Math.max(r - w, view.x));
    const y = Math.min(t + h, Math.max(b - h, view.y));
    if (k !== view.k || x !== view.x || y !== view.y) glideTo(k, x, y);
  }

  // --- Input ---------------------------------------------------------------
  function local(e) {
    // The stage may be turned on its side, so undo that first.
    const r = svg.getBoundingClientRect();
    const turned = getComputedStyle(document.getElementById('stage')).transform !== 'none';
    return turned ? { x: e.clientY - r.top, y: r.right - e.clientX } : { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  /** The land under a touch, or the closest one that would do something. */
  function landAt({ clientX, clientY }) {
    const probe = (x, y) => {
      const t = document.elementFromPoint(x, y)?.dataset?.land;
      return t === undefined ? null : +t;
    };
    // The token is what people aim at, so it beats whatever coast or border is under it.
    let close = null;
    let gap = TOKEN;
    badges.forEach(({ g }, t) => {
      const b = g.getBoundingClientRect();
      const d = Math.hypot(b.x + b.width / 2 - clientX, b.y + b.height / 2 - clientY);
      if (d < gap) [close, gap] = [t, d];
    });
    if (close !== null && (exact || tappable.has(close))) return close;
    const direct = probe(clientX, clientY);
    // When a tap commits at once, only taps in the sea may snap.
    if (exact && direct !== null) return direct;
    for (const r of SNAP)
      for (let i = 0; i < (r ? 12 : 1); i++) {
        const t = probe(clientX + r * Math.cos((i * Math.PI) / 6), clientY + r * Math.sin((i * Math.PI) / 6));
        if (t !== null && tappable.has(t)) return t;
      }
    return direct;
  }

  const touches = new Map();
  let press = null; // { land, at, held, panning } while one finger is down
  let timer;
  const mark = (t) => {
    edges.forEach((el, i) => el.classList.toggle('press', i === t));
  };
  function dropPress() {
    clearTimeout(timer);
    press = null;
    mark(null);
  }
  function startHold() {
    clearTimeout(timer);
    const again = () => {
      if (!press || press.land === null || !onHold(press.land)) return;
      press.held = true;
      timer = setTimeout(again, 75);
    };
    timer = setTimeout(again, 380);
  }

  svg.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    cancelAnimationFrame(glide);
    touches.set(e.pointerId, local(e));
    dropPress();
    if (touches.size > 1) return; // a pinch, not a tap
    const land = landAt(e);
    press = { land, at: local(e), held: false, panning: false };
    if (tappable.has(land)) mark(land);
    startHold();
  });
  svg.addEventListener('pointermove', (e) => {
    const was = touches.get(e.pointerId);
    if (!was) return;
    const now = local(e);
    if (touches.size === 2) {
      const other = [...touches].find(([id]) => id !== e.pointerId)[1];
      const gap = (p) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
      const mid = (p) => ({ x: (p.x + other.x) / 2 - box.w / 2, y: (p.y + other.y) / 2 - box.h / 2 });
      const [a, b] = [mid(was), mid(now)];
      const k = Math.max(1, Math.min(MAX_ZOOM, (view.k * gap(now)) / gap(was)));
      // Keep the map point between the fingers under them.
      setView(k, view.x + a.x / scale() - b.x / scale(k), view.y + a.y / scale() - b.y / scale(k));
    } else if (press && !press.held) {
      const far = Math.hypot(now.x - press.at.x, now.y - press.at.y) > 10;
      if (zoomed && (press.panning || far)) {
        if (!press.panning) {
          clearTimeout(timer);
          mark(null);
          press.panning = true;
        }
        setView(view.k, view.x - (now.x - was.x) / scale(), view.y - (now.y - was.y) / scale());
      } else if (!zoomed && far) {
        // Whole map: slide to adjust, lift to choose.
        const land = landAt(e);
        if (land !== press.land) {
          press.land = land;
          mark(tappable.has(land) ? land : null);
          startHold();
        }
      }
    }
    touches.set(e.pointerId, now);
  });
  svg.addEventListener('pointerup', (e) => {
    if (!touches.delete(e.pointerId)) return;
    const done = press;
    dropPress();
    if (done && !done.held && !done.panning) onPress(done.land);
  });
  svg.addEventListener('pointercancel', (e) => {
    touches.delete(e.pointerId);
    dropPress();
  });
  window.addEventListener('blur', () => {
    touches.clear();
    dropPress();
  });
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    const [dx, dy] = [p.x - box.w / 2, p.y - box.h / 2];
    const k = Math.max(1, Math.min(MAX_ZOOM, view.k * Math.exp(-e.deltaY / 400)));
    setView(k, view.x + dx / scale() - dx / scale(k), view.y + dy / scale() - dy / scale(k));
  }, { passive: false });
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

  return { render, arrow, supply, convoy, loss, reveal, zoomTo, wholeMap, isZoomed: () => zoomed };
}
