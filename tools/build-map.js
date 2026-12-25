// Turns Natural Earth country outlines (public domain, via world-atlas) into
// the simplified 42-land board. Output: src/map-data.js.
//   npm install && npm run build:map
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { LANDS, NEIGHBOURS } from '../src/world.js';

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json')));

// --- Projection -----------------------------------------------------------
// Piecewise-linear: [degree, output scale up to the next knot]. Europe is
// stretched so its seven lands are big enough to tap; oceans are squeezed.
const LON = [[-170, 0.8], [-125, 1.0], [-36, 0.4], [-25, 1.4], [-12, 2.2], [40, 1.15], [60, 0.95], [95, 1.15], [150, 0.7], [191, 0]];
const LAT = [[81, 0.9], [72, 1.65], [58, 2.5], [36, 1.3], [20, 1.55], [-12, 1.25], [-38, 0.6], [-55, 0]];
const cumulative = (knots) => {
  const out = [];
  let total = 0;
  knots.forEach(([deg, scale], i) => {
    out.push({ deg, scale, at: total });
    if (knots[i + 1]) total += Math.abs(knots[i + 1][0] - deg) * scale;
  });
  return { steps: out, total };
};
const invert = ({ steps }, v, sign) => {
  let s = steps[0];
  for (const k of steps) if (k.at <= v && k.scale) s = k;
  return s.deg + (sign * (v - s.at)) / s.scale;
};
const lonAxis = cumulative(LON);
const latAxis = cumulative(LAT);

const H = 340;
const W = Math.round(H * 1.78);
const PAD = 5;
const toLon = (cx) => invert(lonAxis, ((cx - PAD) / (W - 2 * PAD)) * lonAxis.total, 1);
const toLat = (cy) => invert(latAxis, ((cy - PAD) / (H - 2 * PAD)) * latAxis.total, -1);

// --- Which land does a point belong to? -----------------------------------
const byCountry = {};
const assign = (land, names) => names.split(',').forEach((n) => (byCountry[n.trim()] = land));
assign('centralam', 'Mexico,Guatemala,Belize,Honduras,El Salvador,Nicaragua,Costa Rica,Panama,Cuba,Haiti,Dominican Rep.,Jamaica');
assign('greenland', 'Greenland');
assign('venezuela', 'Venezuela,Colombia,Guyana,Suriname');
assign('peru', 'Peru,Bolivia,Ecuador');
assign('brazil', 'Brazil');
assign('argentina', 'Argentina,Chile,Uruguay,Paraguay');
assign('iceland', 'Iceland');
assign('britain', 'United Kingdom,Ireland');
assign('scandinavia', 'Norway,Sweden,Finland');
assign('neurope', 'Germany,Poland,Czechia,Netherlands,Belgium,Luxembourg,Denmark,Austria,Switzerland,Slovakia,Liechtenstein');
assign('weurope', 'France,Spain,Portugal,Andorra');
assign('seurope', 'Italy,Slovenia,Croatia,Bosnia and Herz.,Serbia,Montenegro,Kosovo,Albania,Macedonia,Greece,Bulgaria,Romania,Hungary,San Marino,Vatican');
assign('ukraine', 'Ukraine,Belarus,Moldova,Lithuania,Latvia,Estonia');
assign('nafrica', "Morocco,W. Sahara,Algeria,Tunisia,Mauritania,Mali,Niger,Senegal,Gambia,Guinea-Bissau,Guinea,Sierra Leone,Liberia,Côte d'Ivoire,Burkina Faso,Ghana,Togo,Benin,Nigeria");
assign('egypt', 'Egypt,Libya');
assign('eafrica', 'Sudan,S. Sudan,Ethiopia,Eritrea,Djibouti,Somalia,Somaliland,Kenya,Uganda,Tanzania,Chad,Rwanda,Burundi');
assign('congo', 'Dem. Rep. Congo,Congo,Gabon,Eq. Guinea,Cameroon,Central African Rep.');
assign('safrica', 'Angola,Zambia,Zimbabwe,Mozambique,Malawi,Namibia,Botswana,South Africa,Lesotho,eSwatini');
assign('madagascar', 'Madagascar');
assign('japan', 'Japan');
assign('afghanistan', 'Uzbekistan,Turkmenistan,Afghanistan,Kyrgyzstan,Tajikistan,Baikonur');
assign('mideast', 'Turkey,Syria,Lebanon,Israel,Palestine,Jordan,Iraq,Iran,Saudi Arabia,Yemen,Oman,United Arab Emirates,Qatar,Kuwait,Georgia,Armenia,Azerbaijan,Cyprus,N. Cyprus');
assign('india', 'India,Pakistan,Nepal,Bangladesh,Bhutan,Sri Lanka,Siachen Glacier');
assign('siam', 'Myanmar,Thailand,Laos,Vietnam,Cambodia');
assign('mongolia', 'Mongolia,North Korea,South Korea');
assign('newguinea', 'Papua New Guinea');
assign('indonesia', 'Philippines,Brunei,Timor-Leste');

function classify(country, lon, lat) {
  switch (country) {
    case 'United States of America':
      if (lon < -141 || lat > 54) return 'alaska';
      if (lon < -130) return null; // Hawaii
      return lon < -98 ? 'westus' : 'eastus';
    case 'Canada':
      if (lon < -128 && lat < 64.5) return 'alberta';
      if (lat > 60 && !(lon > -79 && lat < 62.6)) return 'nwt';
      return lon < -104 ? 'alberta' : lon < -79 ? 'ontario' : 'quebec';
    case 'France':
      return lon < -30 ? 'venezuela' : 'weurope';
    case 'Russia':
      if (lon > 141) return 'kamchatka';
      if (lon < 57) return 'ukraine';
      if (lon < 79) return 'ural';
      if (lon < 104) return 'siberia';
      if (lat > 59) return 'yakutsk';
      return lon < 122 ? 'irkutsk' : 'kamchatka';
    case 'Kazakhstan':
      return lon > 74 ? 'china' : 'afghanistan';
    case 'China':
      return lat > 41 && lon > 111 ? 'mongolia' : 'china';
    case 'Malaysia':
      return lon < 105 ? 'siam' : 'indonesia';
    case 'Indonesia':
      return lon > 130.5 ? 'newguinea' : 'indonesia';
    case 'Australia':
      return lon < 134 ? 'waustralia' : 'eaustralia';
    case 'Norway':
      return lat > 73 ? null : 'scandinavia'; // skip Svalbard
    default:
      return byCountry[country] ?? null;
  }
}

// --- Rasterise --------------------------------------------------------------
const polys = [];
for (const f of feature(topo, topo.objects.countries).features) {
  if (f.properties.name === 'Antarctica') continue;
  const list = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const raw of list) {
    // Unwrap rings that cross the antimeridian so they stay in one piece.
    const rings = raw.map((r) => {
      let turn = 0;
      return r.map(([x, y], i) => {
        if (i && x - r[i - 1][0] > 180) turn -= 360;
        if (i && x - r[i - 1][0] < -180) turn += 360;
        return [x + turn, y];
      });
    });
    const xs = rings[0].map((p) => p[0]);
    const ys = rings[0].map((p) => p[1]);
    polys.push({ name: f.properties.name, rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
}
const inside = (rings, x, y) => {
  let hit = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i];
      const [xj, yj] = r[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  return hit;
};

const ids = LANDS.map((l) => l.id);
let grid = new Int8Array(W * H).fill(-1);
for (let cy = PAD; cy < H - PAD; cy++) {
  const lat = toLat(cy + 0.5);
  for (let cx = PAD; cx < W - PAD; cx++) {
    const raw = toLon(cx + 0.5);
    for (const lon of [raw, raw - 360, raw + 360]) {
      const p = polys.find(({ box, rings }) => lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3] && inside(rings, lon, lat));
      if (!p) continue;
      // A slight wobble keeps the made-up borders from looking ruled.
      const cutLon = raw + 1.3 * Math.sin(lat * 0.45);
      const cutLat = lat + 0.8 * Math.sin(raw * 0.3);
      grid[cy * W + cx] = ids.indexOf(classify(p.name, cutLon, cutLat));
      break;
    }
  }
}

// Small island lands and the thin Central American strip would be too fiddly to
// see or tap at true size, so grow them into the sea.
const GROW = { japan: 5, indonesia: 3, newguinea: 3, britain: 2, iceland: 7, madagascar: 4, centralam: 3, siam: 1 };
for (let pass = 0; pass < 7; pass++) {
  const next = grid.slice();
  for (let i = W; i < grid.length - W; i++) {
    if (grid[i] !== -1) continue;
    const ns = [1, -1, W, -W].map((d) => grid[i + d]);
    const grower = ns.find((n) => n >= 0 && (GROW[ids[n]] ?? 0) > pass);
    // Keep a strait open between a growing land and anything else.
    const crowded = [-3, -2, 2, 3].some((k) => [grid[i + k], grid[i + k * W]].some((n) => n >= 0 && n !== grower));
    if (grower !== undefined && !crowded) next[i] = grower;
  }
  grid = next;
}

// --- Clean up: soften coastlines, then drop specks ---------------------------
const near = [];
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5) near.push(y * W + x);
for (let pass = 0; pass < 3; pass++) {
  const next = grid.slice();
  for (let i = 2 * W + 2; i < grid.length - 2 * W - 2; i++) {
    const votes = new Map();
    for (const d of near) votes.set(grid[i + d], (votes.get(grid[i + d]) ?? 0) + 1);
    let best = grid[i];
    for (const [k, v] of votes) if (v > (votes.get(best) ?? 0)) best = k;
    next[i] = best;
  }
  grid = next;
}
const seen = new Uint8Array(W * H);
const MIN_AREA = 45;
for (let s = 0; s < grid.length; s++) {
  if (seen[s]) continue;
  const comp = [s];
  seen[s] = 1;
  const around = new Map();
  for (const c of comp)
    for (const d of [1, -1, W, -W]) {
      const n = c + d;
      if (n < 0 || n >= grid.length) continue;
      if (grid[n] !== grid[s]) around.set(grid[n], (around.get(grid[n]) ?? 0) + 1);
      else if (!seen[n]) { seen[n] = 1; comp.push(n); }
    }
  // Specks (islets, lakes, stray border chips) take on whatever surrounds them.
  if (comp.length < MIN_AREA) {
    const into = [...around].sort((a, b) => b[1] - a[1])[0][0];
    for (const c of comp) grid[c] = into;
  }
}

// --- Trace shared borders so neighbouring lands fit exactly -------------------
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : grid[y * W + x]);
const labelsAround = (x, y) => [at(x - 1, y - 1), at(x, y - 1), at(x, y), at(x - 1, y)];
const isJunction = (x, y) => {
  const l = labelsAround(x, y);
  let changes = 0;
  for (let i = 0; i < 4; i++) if (l[i] !== l[(i + 1) % 4]) changes++;
  return changes > 2;
};
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// Is there an edge leaving (x,y) in direction d with `land` on its right?
const edge = (land, x, y, d) => {
  const right = [at(x, y), at(x - 1, y), at(x - 1, y - 1), at(x, y - 1)][d];
  const left = [at(x, y - 1), at(x, y), at(x - 1, y), at(x - 1, y - 1)][d];
  return right === land && left !== land;
};

function smooth(pts, closed) {
  let p = pts;
  const n = p.length;
  if (n < 4) return p;
  for (let pass = 0; pass < 6; pass++)
    p = p.map((q, i) => {
      if (!closed && (i === 0 || i === n - 1)) return q;
      const a = p[(i - 1 + n) % n];
      const b = p[(i + 1) % n];
      return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4];
    });
  return p;
}
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let worst = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const d = len ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / len : Math.hypot(x - a[0], y - a[1]);
    if (d > worst) [worst, at] = [d, i];
  }
  if (worst <= tol) return [a, b];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

const TOL = 0.55;
const arcs = new Map();
const key = (p) => p.join();
function finishArc(pts) {
  // The same arc is met from both sides; cache one direction and flip it.
  const fwd = key(pts[0]) + '|' + key(pts[1]) + '|' + key(pts.at(-2)) + '|' + key(pts.at(-1));
  const rev = key(pts.at(-1)) + '|' + key(pts.at(-2)) + '|' + key(pts[1]) + '|' + key(pts[0]);
  if (arcs.has(rev)) return [...arcs.get(rev)].reverse();
  if (!arcs.has(fwd)) arcs.set(fwd, simplify(smooth(pts, false), TOL));
  return arcs.get(fwd);
}

function tracePath(land) {
  const used = new Set();
  let d = '';
  for (let sy = 0; sy <= H; sy++)
    for (let sx = 0; sx <= W; sx++) {
      if (!edge(land, sx, sy, 0) || used.has(`${sx},${sy},0`)) continue;
      const ring = [];
      let [x, y, dir] = [sx, sy, 0];
      do {
        used.add(`${x},${y},${dir}`);
        ring.push([x, y]);
        x += DIRS[dir][0];
        y += DIRS[dir][1];
        // Turn right first so diagonal touches split into separate rings.
        dir = [1, 0, 3].map((t) => (dir + t) % 4).find((t) => edge(land, x, y, t));
      } while (!(x === sx && y === sy && dir === 0));
      const start = ring.findIndex(([a, b]) => isJunction(a, b));
      let out;
      if (start < 0) {
        const loop = smooth(ring, true);
        const half = loop.length >> 1;
        out = [...simplify(loop.slice(0, half + 1), TOL).slice(0, -1), ...simplify([...loop.slice(half), loop[0]], TOL).slice(0, -1)];
      } else {
        const r = [...ring.slice(start), ...ring.slice(0, start), ring[start]];
        out = [];
        let from = 0;
        for (let i = 1; i < r.length; i++)
          if (isJunction(...r[i])) {
            out.push(...finishArc(r.slice(from, i + 1)).slice(0, -1));
            from = i;
          }
      }
      d += 'M' + out.map(([a, b]) => `${+a.toFixed(1)} ${+b.toFixed(1)}`).join('L') + 'Z';
    }
  return d;
}

// --- Army badge spot: the roomiest point inside each land ----------------------
function centre(land) {
  let best = [0, 0, -1];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (at(x, y) !== land) continue;
      let r = 1;
      grow: for (; r < 40; r++)
        for (let a = 0; a < 16; a++) {
          const t = (a * Math.PI) / 8;
          if (at(Math.round(x + r * Math.cos(t)), Math.round(y + r * Math.sin(t))) !== land) break grow;
        }
      if (r > best[2]) best = [x + 0.5, y + 0.5, r];
    }
  return best;
}

const touching = LANDS.map(() => new Set());
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++)
    for (const o of [at(x + 1, y), at(x, y + 1)]) {
      const c = at(x, y);
      if (c >= 0 && o >= 0 && c !== o) { touching[c].add(o); touching[o].add(c); }
    }

const lands = LANDS.map((l, i) => ({ d: tracePath(i), at: centre(i) }));
const lanes = [];
LANDS.forEach((l, i) => {
  for (const n of touching[i]) if (i < n && !NEIGHBOURS[i].includes(n)) console.warn(`! ${l.id} touches ${ids[n]} but is not a neighbour`);
  for (const n of NEIGHBOURS[i]) if (i < n && !touching[i].has(n)) lanes.push([i, n]);
});
console.log('lanes:', lanes.map(([a, b]) => `${ids[a]}-${ids[b]}`).join(' '));
console.log('tightest badges:', lands.map((l, i) => [ids[i], l.at[2]]).sort((a, b) => a[1] - b[1]).slice(0, 10).join(' '));

writeFileSync(
  new URL('../src/map-data.js', import.meta.url),
  `// Generated by tools/build-map.js from Natural Earth (public domain). Do not edit.
export const VIEW = { w: ${W}, h: ${H} };
export const SHAPES = [
${lands.map((l) => `  { x: ${l.at[0]}, y: ${l.at[1]}, d: '${l.d}' },`).join('\n')}
];
// Neighbours that do not touch: drawn as dashed sea lanes.
export const LANES = ${JSON.stringify(lanes)};
`,
);
