// Draws the general home's Figure 1 (src/assets/projects/school-zone-blindspots/risk-map.svg) from the project's own map
// (risk-heatmap.webp beside it, a QGIS picture over OpenStreetMap's standard tiles), in the site's inks.
//   read from the picture: the predicted probability, as five steps in the order of the picture's own colour scale
//     (green, yellow, orange-red, dark red, black), and the recorded accidents (each red dot; touching dots are split by
//     their size, so a pile of dots is read as at least that many)
//   traced over it by eye: what the heat, the boundary lines and the ferry route cover (North Port, the Yeongdo channel,
//     the Nakdong and West Nakdong rivers, Jodo)
//   left out: the scale's faint teal end, roads, boundaries, place names (they are real text on the page, RiskMap.astro),
//     the sandbars and rocks of the estuary
// No value is added or changed: a step says where the picture's colour sits in its scale, not a probability.
//   node scripts/assets/risk-map.mjs
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { RISK_STEPS } from '../../src/data/risk-map.ts';

const DIR = fileURLToPath(new URL('../../src/assets/projects/school-zone-blindspots/', import.meta.url));
export const SOURCE = join(DIR, 'risk-heatmap.webp');
export const OUT = join(DIR, 'risk-map.svg');

const INK = { sea: '#D9DBD8', land: '#F6F6F3', coast: '#B4B6B1', dot: '#141414', ring: '#FFFFFF' };
/** Where the steps start on the picture's colour scale (0 = no colour, 1 = black): green, yellow, orange, dark red, black. */
const CUTS = [0.13, 0.42, 0.62, 0.82, 0.93];
const DOT = { radius: 3.1, size: 7.5, minArea: 6 };

/** Open water in the picture, to flood the sea from. */
const SEA_SEEDS = [[1500, 400], [900, 700], [70, 712], [10, 610], [260, 740], [660, 750], [730, 765], [412, 725], [700, 560], [640, 640], [590, 765], [545, 690], [940, 600]];
/** Traced water: closed shapes, then river lines with their width. */
const HARBOUR = [
  [[701, 524], [707, 535], [715, 543], [722, 550], [723, 558], [717, 566], [712, 574], [714, 580], [712, 586], [722, 592], [732, 597], [767, 597], [769, 584], [775, 584], [777, 606], [780, 621], [788, 631], [800, 634], [812, 660], [800, 700], [757, 692], [750, 672], [742, 655], [735, 643], [727, 634], [720, 622], [712, 612], [703, 606], [694, 603], [688, 606], [680, 612], [668, 615], [655, 615], [645, 610], [640, 606], [646, 600], [650, 592], [655, 584], [660, 574], [664, 566], [668, 562], [676, 562], [684, 554], [692, 545], [697, 535]],
  [[645, 607], [655, 613], [668, 615], [655, 621], [645, 623], [639, 627], [635, 635], [635, 645], [638, 655], [646, 667], [658, 678], [664, 692], [620, 696], [605, 690], [608, 676], [613, 664], [616, 650], [618, 637], [623, 626], [630, 616], [637, 607]],
];
const RIVERS = [
  { width: 15, line: [[487, -4], [500, 22], [520, 38], [545, 52], [561, 80], [562, 100], [554, 133], [541, 167], [534, 197], [533, 227], [529, 253], [521, 293], [503, 315], [480, 335], [455, 352], [446, 380], [452, 398], [447, 430], [444, 470], [441, 500], [434, 523]] },
  { width: 16, line: [[434, 523], [415, 548], [394, 570], [381, 590], [371, 617], [362, 640], [350, 672]] },
  { width: 25, line: [[436, 520], [429, 545], [425, 575], [426, 605], [424, 635], [416, 668]] },
  { width: 5, line: [[533, 219], [500, 233], [433, 238], [387, 233], [367, 250], [343, 263]] },
  { width: 11, line: [[343, 263], [333, 283], [311, 307], [307, 333], [311, 360], [309, 387], [303, 423], [303, 457], [305, 490], [307, 523], [298, 556]] },
  { width: 22, line: [[298, 556], [288, 590], [283, 625], [277, 655], [276, 680]] },
];
const JODO = [[757, 683], [764, 674], [772, 666], [780, 664], [784, 668], [776, 679], [768, 687], [760, 688]];

/** Hue in degrees, saturation and value in 0–1. */
function hsv(r, g, b) {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = 60 * (max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return [h < 0 ? h + 360 : h, max ? d / max : 0, max / 255];
}

/** The place of a colour on the picture's scale: teal to yellow by hue, yellow to red by hue, red to black by value. */
function heatOf([h, s, v]) {
  if (s > 0.42 && h >= 60 && h <= 172 && v > 0.72) return 0.13 + ((172 - h) / 112) * 0.37;
  if (h < 60 && s > 0.6 && v > 0.8) return 0.5 + ((60 - h) / 60) * 0.3;
  if ((h <= 40 || h > 350) && s > 0.7 && v > 0.1) return 0.8 + ((0.8 - Math.min(0.8, v)) / 0.8) * 0.2;
  return 0;
}
const isDot = ([h, s, v]) => (h < 9 || h > 346) && s > 0.74 && v > 0.76;
const isSea = ([h, s, v]) => h > 180 && h < 206 && s > 0.15 && v > 0.78;

/** A picture-sized grid of numbers with the few operations the drawing needs. */
function grid(W, H) {
  const N = W * H;
  const blur = (src, r) => {
    const sum = new Float64Array((W + 1) * (H + 1));
    const out = new Float32Array(N);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) sum[(y + 1) * (W + 1) + x + 1] = src[y * W + x] + sum[y * (W + 1) + x + 1] + sum[(y + 1) * (W + 1) + x] - sum[y * (W + 1) + x];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const [x0, y0, x1, y1] = [Math.max(0, x - r), Math.max(0, y - r), Math.min(W, x + r + 1), Math.min(H, y + r + 1)];
        out[y * W + x] = (sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      }
    return out;
  };
  const around = (p) => [p % W ? p - 1 : -1, p % W < W - 1 ? p + 1 : -1, p - W, p + W].filter((j) => j >= 0 && j < N);
  /** Every cell reached from the seeds through cells that pass; `seen` is filled on the way. */
  const flood = (seeds, passes, seen = new Uint8Array(N)) => {
    const found = [];
    const stack = seeds.filter((p) => !seen[p]);
    for (const p of stack) seen[p] = 1;
    while (stack.length) {
      const p = stack.pop();
      found.push(p);
      for (const j of around(p)) if (!seen[j] && passes(j)) { seen[j] = 1; stack.push(j); }
    }
    return found;
  };
  return { N, blur, flood };
}

/**
 * The probability field: the picture's colour scale, read beside the dots (their dark outlines would read as the top of the
 * scale) and filled in under them from around; and the values at which the five steps start in it.
 */
function heatField(px, { N, blur, flood }) {
  const covered = blur(px.dot, 2);
  const heat = Float32Array.from(px.hsv, (c, i) => (covered[i] ? 0 : heatOf(c)));
  // near-black has no hue to read: joined to dark red it is the top of the scale, elsewhere a line of the map
  const dark = [];
  for (let i = 0; i < N; i++) if (heat[i] > 0.84) dark.push(i);
  for (const i of flood(dark, (j) => px.lum[j] < 0.2 || covered[j])) if (!heat[i] && !covered[i]) heat[i] = 0.98;
  const has = heat.map((v) => (v ? 1 : 0));
  const read = Float32Array.from(covered, (v) => (v ? 0 : 1));
  // the mean of the coloured pixels around, where at least half of what can be read around is coloured
  const mean = (r) => {
    const [seen, coloured, sum] = [blur(read, r), blur(has, r), blur(heat, r)];
    return seen.map((v, i) => (v > 0.12 && coloured[i] / v > 0.5 ? sum[i] / coloured[i] : v > 0.12 ? 0 : -1));
  };
  const [near, wide, widest] = [mean(4), mean(9), mean(16)];
  const filled = near.map((v, i) => Math.max(0, v >= 0 ? v : wide[i] >= 0 ? wide[i] : widest[i]));
  const field = blur(blur(filled, 3), 3);
  // smoothing lowers the peaks, so each step is cut where it covers as many of the pixels read as its colour does
  const drawn = field.filter((_, i) => read[i]).sort();
  return { field, levels: CUTS.map((cut) => drawn[drawn.length - heat.filter((v) => v >= cut).length]) };
}

/** The recorded accidents: connected parts of the dot red, split by the size of one dot. */
function accidents(px, W, { N, flood }) {
  const seen = new Uint8Array(N);
  const dots = [];
  for (let i = 0; i < N; i++) {
    if (!px.dot[i] || seen[i]) continue;
    const part = flood([i], (j) => px.dot[j], seen);
    if (part.length < DOT.minArea) continue;
    const xs = part.map((p) => p % W);
    const ys = part.map((p) => Math.floor(p / W));
    const [x0, y0] = [xs.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.min(a, b))];
    const [w, h] = [xs.reduce((a, b) => Math.max(a, b)) - x0 + 1, ys.reduce((a, b) => Math.max(a, b)) - y0 + 1];
    const [cols, rows] = [Math.max(1, Math.round(w / DOT.size)), Math.max(1, Math.round(h / DOT.size))];
    if (cols * rows === 1) dots.push([xs.reduce((a, b) => a + b) / part.length, ys.reduce((a, b) => a + b) / part.length]);
    else
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const [x, y] = [x0 + ((c + 0.5) * w) / cols, y0 + ((r + 0.5) * h) / rows];
          if (px.dot[Math.round(y) * W + Math.round(x)]) dots.push([x, y]);
        }
  }
  return dots;
}

/** 1 = water. The sea is flooded over a closed mask, so boundary and ferry lines on it disappear; then the traced water. */
async function water(px, W, H, { N, blur, flood }) {
  const closed = blur(px.sea, 5);
  const wet = new Uint8Array(N);
  for (const p of flood(SEA_SEEDS.map(([x, y]) => y * W + x).filter((p) => closed[p] > 0.5), (j) => closed[j] > 0.5)) wet[p] = 1;
  // land thinner than about 9 px in the sea is a line of the picture, land under 1,500 px a rock or a label
  const core = Float32Array.from(blur(Float32Array.from(wet, (v) => 1 - v), 5), (v) => (v > 0.995 ? 1 : 0));
  const land = blur(core, 6);
  for (let i = 0; i < N; i++) if (land[i] <= 0) wet[i] = 1;
  const seen = Uint8Array.from(wet);
  for (let i = 0; i < N; i++) {
    if (seen[i]) continue;
    const island = flood([i], (j) => !wet[j], seen);
    if (island.length < 1500) for (const p of island) wet[p] = 1;
  }
  const points = (line) => line.map((p) => p.join()).join(' ');
  const traced = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}"/>
    ${HARBOUR.map((shape) => `<polygon points="${points(shape)}" fill="#f00"/>`).join('')}
    ${RIVERS.map(({ width, line }) => `<polyline points="${points(line)}" fill="none" stroke="#f00" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    <polygon points="${points(JODO)}" fill="#00f"/></svg>`)).resize(W, H).removeAlpha().raw().toBuffer();
  for (let i = 0; i < N; i++) if (traced[i * 3] > 127) wet[i] = 1; else if (traced[i * 3 + 2] > 127) wet[i] = 0;
  return blur(blur(Float32Array.from(wet), 1), 1);
}

/**
 * The closed outlines of `field` ≥ level (marching squares on every second pixel). The field is repeated a little past the
 * picture's edge and then dropped to 0, so a shape that leaves the picture closes outside it.
 */
function outlines(field, W, H, level) {
  const G = 2;
  const PAD = 3;
  const cols = Math.floor((W - 1) / G) + 1 + 2 * PAD;
  const rows = Math.floor((H - 1) / G) + 1 + 2 * PAD;
  const at = (c, r) => (c === 0 || r === 0 || c === cols - 1 || r === rows - 1 ? 0 : field[Math.max(0, Math.min(H - 1, (r - PAD) * G)) * W + Math.max(0, Math.min(W - 1, (c - PAD) * G))]);
  const cut = (c0, r0, c1, r1) => {
    const [a, b] = [at(c0, r0), at(c1, r1)];
    const t = (level - a) / (b - a);
    return [(c0 + (c1 - c0) * t - PAD) * G, (r0 + (r1 - r0) * t - PAD) * G];
  };
  const next = new Map(); // edge → [next edge, its point]: every outline runs with the shape on its right
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const corner = [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)].map((v) => v >= level);
      const kind = corner.reduce((k, on, i) => k | (on ? 1 << i : 0), 0);
      if (kind === 0 || kind === 15) continue;
      const edge = [`h${c},${r}`, `v${c + 1},${r}`, `h${c},${r + 1}`, `v${c},${r}`];
      const point = [() => cut(c, r, c + 1, r), () => cut(c + 1, r, c + 1, r + 1), () => cut(c, r + 1, c + 1, r + 1), () => cut(c, r, c, r + 1)];
      // an outline enters a cell where the corners change from off to on (clockwise) and leaves at the next change back
      const ins = [0, 1, 2, 3].filter((i) => !corner[i] && corner[(i + 1) % 4]);
      const outs = [0, 1, 2, 3].filter((i) => corner[i] && !corner[(i + 1) % 4]);
      for (const i of ins) {
        const o = outs.length === 1 ? outs[0] : outs.find((e) => e === (i + 1) % 4);
        next.set(edge[i], [edge[o], point[o]()]);
      }
    }
  const rings = [];
  while (next.size) {
    const [start] = next.keys();
    const ring = [];
    for (let e = start; next.has(e); ) {
      const [to, p] = next.get(e);
      next.delete(e);
      ring.push(p);
      e = to;
    }
    rings.push(ring);
  }
  return rings;
}

/** Douglas–Peucker on a closed ring, from its first point and the point farthest from it. */
function simplify(ring, tolerance) {
  const dist = ([x, y], [ax, ay], [bx, by]) => {
    const [dx, dy] = [bx - ax, by - ay];
    const len = Math.hypot(dx, dy);
    return len ? Math.abs(dy * (x - ax) - dx * (y - ay)) / len : Math.hypot(x - ax, y - ay);
  };
  const walk = (pts) => {
    let [far, at] = [0, 0];
    for (let i = 1; i < pts.length - 1; i++) {
      const d = dist(pts[i], pts[0], pts.at(-1));
      if (d > far) [far, at] = [d, i];
    }
    return far > tolerance ? [...walk(pts.slice(0, at + 1)).slice(0, -1), ...walk(pts.slice(at))] : [pts[0], pts.at(-1)];
  };
  const half = ring.reduce((best, p, i) => (dist(p, ring[0], ring[0]) > dist(ring[best], ring[0], ring[0]) ? i : best), 0);
  return [...walk(ring.slice(0, half + 1)).slice(0, -1), ...walk([...ring.slice(half), ring[0]]).slice(0, -1)];
}

/** Path data of rings: smooth curves through the middles of the sides, in relative whole or half units. */
function pathData(rings, { tolerance, minPoints = 4 }) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const half = (v) => Math.round(v * 2) / 2;
  const num = (v) => String(v).replace(/^(-?)0\./, '$1.');
  const pair = ([x, y], [fx, fy]) => `${num(x - fx)}${y - fy < 0 ? '' : ' '}${num(y - fy)}`;
  return rings
    .map((ring) => simplify(ring, tolerance))
    .filter((ring) => ring.length >= minPoints)
    .map((ring) => {
      let from = mid(ring.at(-1), ring[0]).map(half);
      let d = `M${from.join(' ')}q`;
      ring.forEach((p, i) => {
        const [c, to] = [p.map(half), mid(p, ring[(i + 1) % ring.length]).map(half)];
        d += `${i && c[0] >= from[0] ? ' ' : ''}${pair(c, from)}${to[0] < from[0] ? '' : ' '}${pair(to, from)}`;
        from = to;
      });
      return `${d}z`;
    })
    .join('');
}

export async function drawRiskMap() {
  const { data, info } = await sharp(SOURCE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const g = grid(W, H);
  const px = { hsv: new Array(g.N), lum: new Float32Array(g.N), dot: new Uint8Array(g.N), sea: new Float32Array(g.N) };
  for (let i = 0; i < g.N; i++) {
    const [r, gr, b] = data.subarray(i * 3, i * 3 + 3);
    px.hsv[i] = hsv(r, gr, b);
    px.lum[i] = (r * 77 + gr * 150 + b * 29) / 65280;
    if (isDot(px.hsv[i])) px.dot[i] = 1;
    else if (isSea(px.hsv[i])) px.sea[i] = 1;
  }
  const { field, levels } = heatField(px, g);
  const dots = accidents(px, W, g);
  const wet = await water(px, W, H, g);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<path fill="${INK.land}" d="M0 0h${W}v${H}H0z"/>
<path fill="${INK.sea}" stroke="${INK.coast}" stroke-width="1.6" d="${pathData(outlines(wet, W, H, 0.5), { tolerance: 0.6 })}"/>
${levels.map((level, i) => `<path fill="${RISK_STEPS[i]}" d="${pathData(outlines(field, W, H, level), { tolerance: 0.6 })}"/>`).join('\n')}
<g fill="${INK.dot}" stroke="${INK.ring}" stroke-width="1.1">
${dots.map(([x, y]) => `<circle cx="${Math.round(x * 2) / 2}" cy="${Math.round(y * 2) / 2}" r="${DOT.radius}"/>`).join('')}
</g>
</svg>
`;
  return { svg, dots: dots.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { svg, dots } = await drawRiskMap();
  await writeFile(OUT, svg);
  console.log(`${OUT}: ${svg.length} bytes, ${dots} accidents`);
}
