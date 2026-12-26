// Turns real outlines (Natural Earth 1:10m, public domain) into the 42-land
// board. Coasts, lakes and borders are the real ones: lands are whole countries,
// states and provinces joined together. Output: src/map-data.js.
//   npm install && npm run build:map
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mergeArcs } from 'topojson-client';
import { LANDS, NEIGHBOURS } from '../src/world.js';

const require = createRequire(import.meta.url);
const load = (path) => JSON.parse(readFileSync(require.resolve(`@motionscript/geography/data/v1/${path}.json`)));
const ids = LANDS.map((l) => l.id);

// --- What each land is made of ------------------------------------------------
// Country codes, or code-region codes where a country is shared between lands.
const PARTS = {
  alaska: 'US-AK',
  nwt: 'CA-YT CA-NT CA-NU',
  alberta: 'CA-BC CA-AB CA-SK',
  ontario: 'CA-MB CA-ON',
  quebec: 'CA-QC CA-NB CA-NS CA-PE CA-NL',
  westus: 'US-WA US-OR US-CA US-NV US-ID US-MT US-WY US-UT US-CO US-AZ US-NM US-ND US-SD US-NE US-KS',
  eastus: 'US-*',
  centralam: 'MX GT BZ HN SV NI CR PA CU HT DO JM PR BS',
  greenland: 'GL',
  venezuela: 'VE CO GY SR TT GF',
  peru: 'PE BO EC',
  brazil: 'BR',
  argentina: 'AR CL UY PY FK',
  iceland: 'IS',
  britain: 'GB IE IM',
  scandinavia: 'NO SE FI AX',
  neurope: 'DE PL CZ NL BE LU DK AT CH SK LI',
  weurope: 'FR ES PT AD MC',
  seurope: 'IT SI HR BA RS ME XK AL MK GR BG RO HU SM VA',
  ukraine: 'UA BY MD LT LV EE RU-*',
  nafrica: 'MA EH DZ TN MR ML NE SN GM GW GN SL LR CI BF GH TG BJ NG',
  egypt: 'EG LY',
  eafrica: 'SD SS ET ER DJ SO XS KE UG TZ TD RW BI',
  congo: 'CD CG GA GQ CM CF',
  safrica: 'AO ZM ZW MZ MW NA BW ZA LS SZ',
  madagascar: 'MG',
  ural: 'RU-SVE RU-CHE RU-KGN RU-TYU RU-KHM RU-YAN RU-OMS',
  siberia: 'RU-TOM RU-NVS RU-ALT RU-AL RU-KEM RU-KK RU-KYA RU-TY',
  yakutsk: 'RU-SA',
  kamchatka: 'RU-AMU RU-KHA RU-PRI RU-YEV RU-MAG RU-CHU RU-KAM RU-SAK',
  irkutsk: 'RU-IRK RU-BU RU-ZAB',
  mongolia: 'MN KP KR CN-NM CN-HL CN-JL CN-LN',
  japan: 'JP',
  afghanistan: 'AF UZ TM KG TJ KZ-*',
  china: 'CN-* TW HK MO KZ-PAV KZ-VOS KZ-ALA',
  mideast: 'TR SY LB IL PS JO IQ IR SA YE OM AE QA KW BH GE AM AZ CY XN',
  india: 'IN PK NP BD BT LK',
  siam: 'MM TH LA VN KH MY-*',
  indonesia: 'ID-* PH BN TL SG MY-12 MY-13 MY-15',
  newguinea: 'PG ID-PA ID-PB SB',
  waustralia: 'AU-WA AU-NT',
  eaustralia: 'AU-* NZ',
};
const SKIP = new Set(['US-HI']);

const owner = {};
for (const [land, list] of Object.entries(PARTS)) for (const code of list.split(' ')) owner[code] = land;
const split = new Set(Object.keys(owner).filter((c) => c.includes('-')).map((c) => c.slice(0, 2)));

// --- Projection -----------------------------------------------------------------
// Miller, the familiar wall-map look, cut through the Bering Strait, a little
// taller to fill the screen. Gentle magnifiers sit over the crowded corners.
const RAD = Math.PI / 180;
const CUT = -169.2;
const TALL = 1.08;
const miller = (lon, lat) => [lon, (-1.25 * TALL * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * RAD))) / RAD];
// [longitude, latitude, extra size, reach in degrees]
const LENSES = [
  [12, 51, 0.5, 34], // Europe
  [122, 2, 0.45, 28], // the East Indies
  [-86, 15, 0.35, 22], // Central America
  [137, 37, 0.45, 15], // Japan
].map(([lon, lat, power, reach]) => ({ at: miller(lon, lat), power, reach }));
function project(lon, lat) {
  const p = miller(lon, lat);
  let [x, y] = p;
  for (const { at, power, reach } of LENSES) {
    const [dx, dy] = [p[0] - at[0], p[1] - at[1]];
    const f = power * Math.exp(-(dx * dx + dy * dy) / reach ** 2);
    x += dx * f;
    y += dy * f;
  }
  return [x, y];
}

const W = 620;
const PAD = 6;
const NORTH = 83.7;
const SOUTH = -56;
const left = project(CUT, 60)[0];
const S = (W - 2 * PAD) / (project(CUT + 359.99, 60)[0] - left);
const top = project(-30, NORTH)[1];
const H = Math.ceil((project(-70, SOUTH)[1] - top) * S + 2 * PAD);
const toBoard = (lon, lat) => {
  const [x, y] = project(lon, lat);
  return [PAD + (x - left) * S, PAD + (y - top) * S];
};

// --- One shared set of arcs -----------------------------------------------------
// Every outline is a list of numbered arcs, and neighbours use the same arc for
// their common border, so simplifying arcs keeps lands fitting exactly.
const TOLERANCE = 0.22;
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
const arcs = [];
function read(path) {
  const file = load(path);
  const { scale, translate } = file.transform;
  file.arcs.forEach((flat, i) => {
    const id = file.arcIds[i];
    if (arcs[id]) return;
    let [x, y] = [0, 0];
    const pts = [];
    for (let k = 0; k < flat.length; k += 3) {
      x += flat[k];
      y += flat[k + 1];
      const lon = x * scale[0] + translate[0];
      // Russia's far east lies past 180 degrees, on the right-hand edge.
      pts.push(toBoard(lon < 0 && file.features[0].code.startsWith('RU') ? lon + 360 : lon, y * scale[1] + translate[1]));
    }
    arcs[id] = simplify(pts, TOLERANCE);
  });
  const id = (i) => (i < 0 ? ~file.arcIds[~i] : file.arcIds[i]);
  return file.features.map((f) => ({ ...f, polygons: f.polygons.map((p) => p.map((r) => r.map(id))) }));
}

const members = LANDS.map(() => []);
for (const country of new Set(Object.keys(owner).map((c) => c.slice(0, 2)))) {
  if (country === 'GF') continue; // read with France
  const found = split.has(country) ? read(`states/${country}`).filter((f) => f.first) : read(`countries/${country}`).filter((f) => f.code === country);
  if (!found.length) throw new Error(`Nothing for ${country}`);
  for (const f of found) {
    if (SKIP.has(f.code)) continue;
    const land = owner[f.code] ?? owner[`${country}-*`];
    if (!land) throw new Error(`No land for ${f.code}`);
    for (const p of f.polygons) {
      const [x] = arcs[p[0][0] < 0 ? ~p[0][0] : p[0][0]][0];
      // French Guiana comes with France; other far-off islands are left out.
      const to = country === 'FR' && x < toBoard(-30, 5)[0] ? 'venezuela' : land;
      members[ids.indexOf(to)].push({ type: 'Polygon', arcs: p });
    }
  }
}

const area = (r) => r.reduce((n, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return n + x * v - u * y; }, 0) / 2;
const ISLET = 1.8; // smallest island or lake kept, in square board units

/** Sew together rings cut by the date line, which runs through Chukotka. */
function sew(rings) {
  const on = ([x, y]) => Math.abs(x - toBoard(180, 66)[0]) < 0.3 && y < 120;
  const out = [];
  const cut = [];
  for (const ring of rings) {
    const r = ring.slice(0, -1);
    const i = r.findIndex((p, k) => on(p) && on(r[(k + 1) % r.length]));
    if (i < 0) { out.push(ring); continue; }
    let run = [...r.slice(i + 1), ...r.slice(0, i + 1)]; // starts and ends on the line
    while (on(run[1])) run = run.slice(1);
    while (on(run.at(-2))) run = run.slice(0, -1);
    cut.push(run);
  }
  while (cut.length) {
    const a = cut.pop();
    const j = cut.findIndex((b) => Math.abs(b[0][1] - a.at(-1)[1]) < 0.5 && Math.abs(b.at(-1)[1] - a[0][1]) < 0.5);
    const b = j < 0 ? [] : cut.splice(j, 1)[0];
    const whole = [...a, ...b];
    out.push([...whole, whole[0]]);
  }
  return out;
}

const shapes = members.map((geometries, land) => {
  const topology = { type: 'Topology', arcs, objects: {} };
  const { arcs: merged } = mergeArcs(topology, geometries);
  let rings = merged.flatMap((polygon) =>
    polygon.map((ring) => {
      const pts = [];
      for (const i of ring) pts.push(...(i < 0 ? arcs[~i].slice().reverse() : arcs[i]).slice(pts.length ? 1 : 0));
      return pts;
    }),
  );
  if (ids[land] === 'kamchatka') rings = sew(rings);
  rings = rings.filter((r) => Math.abs(area(r)) > ISLET && r.every(([x, y]) => x > 0 && x < W && y > 0 && y < H));
  return rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
});

// --- Neighbours: which lands share a real border? -------------------------------
const users = new Map();
members.forEach((geometries, land) => geometries.forEach((g) => g.arcs.flat().forEach((i) => {
  const id = i < 0 ? ~i : i;
  if (!users.has(id)) users.set(id, new Set());
  users.get(id).add(land);
})));
const shared = {};
for (const [id, set] of users)
  if (set.size === 2) {
    const key = [...set].sort((a, b) => a - b).join();
    shared[key] = (shared[key] ?? 0) + arcs[id].reduce((n, p, i, a) => n + (i ? Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0);
  }
const lanes = [];
LANDS.forEach((l, i) => {
  for (let j = i + 1; j < LANDS.length; j++) {
    const touch = (shared[[i, j]] ?? 0) > 0.8;
    const near = NEIGHBOURS[i].includes(j);
    if (touch && !near) console.warn(`! ${l.id} touches ${ids[j]} but is not a neighbour (${shared[[i, j]].toFixed(1)})`);
    if (near && !touch) lanes.push([i, j]);
  }
});

// --- Army token spots: roomiest point of the main landmass, then nudged apart ----
const GAP = 28;
const toEdge = (rings, x, y) => {
  let [best, hit] = [Infinity, false];
  for (const r of rings)
    for (let i = 1; i < r.length; i++) {
      const [ax, ay] = r[i - 1];
      const [bx, by] = r[i];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
    }
  return hit ? best : -best;
};
const home = shapes.map((rings) => {
  const xs = rings[0].map((p) => p[0]);
  const ys = rings[0].map((p) => p[1]);
  const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.max(0.5, Math.max(r - l, b - t) / 50);
  let best = [0, 0, -Infinity];
  for (let x = l; x <= r; x += step)
    for (let y = t; y <= b; y += step) {
      // Among roomy points, prefer the middle.
      const score = Math.min(14, toEdge(rings, x, y)) - 0.06 * Math.hypot(x - (l + r) / 2, y - (t + b) / 2);
      if (score > best[2]) best = [x, y, score];
    }
  return best;
});
// Islands a token would hide keep it just offshore: [right, down].
const OFFSHORE = { iceland: [-3, 15], britain: [-19, 1], japan: [15, 7], madagascar: [16, 3], newguinea: [6, -14] };
for (const [id, [dx, dy]] of Object.entries(OFFSHORE)) {
  const h = home[ids.indexOf(id)];
  h[0] += dx;
  h[1] += dy;
}
const spots = home.map(([x, y]) => [x, y]);
for (let round = 0; round < 400; round++) {
  spots.forEach((p, i) => { p[0] += (home[i][0] - p[0]) * 0.02; p[1] += (home[i][1] - p[1]) * 0.02; });
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) {
      const [dx, dy] = [spots[j][0] - spots[i][0], spots[j][1] - spots[i][1]];
      const d = Math.hypot(dx, dy) || 0.01;
      if (d >= GAP) continue;
      const push = (GAP - d) / 2 / d;
      spots[i][0] -= dx * push; spots[i][1] -= dy * push;
      spots[j][0] += dx * push; spots[j][1] += dy * push;
    }
}

// --- Write ------------------------------------------------------------------------
const num = (n) => String(Math.round(n) / 10).replace(/^(-?)0\./, '$1.');
function path(lines, open = false) {
  return lines
    .map((line) => {
      let [px, py] = [0, 0];
      let d = '';
      for (const [x, y] of open ? line : line.slice(0, -1)) {
        const [ix, iy] = [Math.round(x * 10), Math.round(y * 10)];
        if (d && ix === px && iy === py) continue;
        const [a, b] = [num(ix - px), num(iy - py)];
        d += `${d ? (d.includes('l') ? ' ' : 'l') : 'M'}${a}${b[0] === '-' ? '' : ' '}${b}`;
        [px, py] = [ix, iy];
      }
      return open ? d : `${d}Z`;
    })
    .join('');
}
// Land borders between continents, drawn heavier.
const seams = [...users].filter(([, set]) => new Set([...set].map((t) => LANDS[t].continent)).size > 1).map(([id]) => arcs[id]);
const moved = spots.map((p, i) => [ids[i], +Math.hypot(p[0] - home[i][0], p[1] - home[i][1]).toFixed(1)]).filter((m) => m[1] > 3).sort((a, b) => b[1] - a[1]);
console.log(`board ${W} x ${H}; lanes: ${lanes.map(([a, b]) => `${ids[a]}-${ids[b]}`).join(' ')}`);
console.log(`tokens moved: ${moved.join(' ')}`);
const out = `// Generated by tools/build-map.js from Natural Earth (public domain). Do not edit.
export const VIEW = { w: ${W}, h: ${H} };
export const SHAPES = [
${shapes.map((rings, i) => `  { x: ${+spots[i][0].toFixed(1)}, y: ${+spots[i][1].toFixed(1)}, d: '${path(rings)}' },`).join('\n')}
];
// Land borders between continents.
export const SEAMS = '${path(seams, true)}';
// Neighbours that do not touch: drawn as dashed sea lanes.
export const LANES = ${JSON.stringify(lanes)};
`;
console.log(`${Math.round(out.length / 1024)} KB`);
writeFileSync(new URL('../src/map-data.js', import.meta.url), out);
