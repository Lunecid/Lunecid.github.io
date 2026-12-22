// src/lib/compositions.ts — the clean pictures of the general version: charts of this site's own data laid out as flat
// planes, each by the rule of one painter around Mondrian. Numbers in, rectangles out; Composition.astro draws them as
// SVG, so they stay sharp at every size, print, and follow the data when it changes. Only the rules are borrowed
// (diagonal, separate bars, squares, sliding planes, a plane cut again and again), never a painting.
export type Hue = 'red' | 'blue' | 'yellow' | 'ink' | 'slate' | 'stone' | 'mist' | 'white';
export interface Plane {
  x: number;
  y: number;
  w: number;
  h: number;
  c: Hue;
}
export interface Composition {
  w: number;
  h: number;
  planes: Plane[];
  /** Turns every plane about one point (degrees, x, y): the diagonal of Van Doesburg's counter-compositions. */
  turn?: readonly [number, number, number];
}

const W = 400;
const H = 500;
const round = (n: number): number => Math.round(n * 100) / 100;
const plane = (x: number, y: number, w: number, h: number, c: Hue): Plane => ({ x: round(x), y: round(y), w: round(w), h: round(h), c });

/**
 * The time axis of the CoG 2026 paper, turned by 45 degrees (Van Doesburg): six five-second steps are observed (blue),
 * then the fight begins (black), and what happens after it decides the label (red). One second is 6 units long.
 */
export function timeAxis(): Composition {
  const s = 6;
  const [ox, oy] = [170, 282];
  const at = (t0: number, t1: number, v0: number, v1: number, c: Hue): Plane => plane(ox + t0 * s, oy + v0, (t1 - t0) * s, v1 - v0, c);
  const steps = Array.from({ length: 6 }, (_, i) => at(-30 + 5 * i, -25.7 + 5 * i, -8, 84, 'blue'));
  return {
    w: W,
    h: H,
    turn: [-45, ox, oy],
    planes: [
      at(-90, 14, -560, -140, 'mist'),
      at(33, 110, -560, -140, 'stone'),
      at(-90, -14, 96, 560, 'yellow'),
      at(-90, -33, -128, -8, 'mist'),
      ...steps,
      at(-3.4, -.7, -128, -20, 'ink'),
      at(0, 32, -128, 84, 'red'),
      at(-13, 110, 96, 132, 'mist'),
    ],
  };
}

/**
 * A table of z-scores as squares (the "Hinton diagram" of a weight matrix): the area is the distance from the average,
 * red lies above it, blue below. Rows are measures, columns groups.
 */
export function signedSquares(rows: readonly (readonly number[])[]): Composition {
  const cols = rows[0]?.length ?? 0;
  const max = Math.max(...rows.flat().map(Math.abs));
  const [u, v] = [W / (cols + .3), H / (rows.length + .3)];
  const side = Math.min(u, v) * .98;
  return {
    w: W,
    h: H,
    planes: rows.flatMap((row, j) =>
      row.map((z, i) => {
        const a = side * Math.sqrt(Math.abs(z) / max);
        return plane((i + .65) * u - a / 2, (j + .65) * v - a / 2, a, a, z >= 0 ? 'red' : 'blue');
      }),
    ),
  };
}

/** Months since year 0, from 'YYYY-MM' or 'YYYY-MM-DD'. */
const month = (iso: string): number => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

/**
 * Years running down the canvas (Rietveld's sliding planes): a plane is as tall as the time it took, and planes that
 * share a time slide over one another. Degrees are the large planes, projects the grey ones, a prize is a red square,
 * a paper a yellow one.
 */
export function yearPlanes(data: {
  from: string;
  to: string;
  degrees: readonly { start: string; end?: string }[];
  projects: readonly { start: string; end: string }[];
  awards: readonly string[];
  papers: readonly string[];
}): Composition {
  const [t0, t1] = [month(data.from), month(data.to) + 1];
  const y = (m: number): number => ((m - t0) / (t1 - t0)) * H;
  const slots: readonly { x: number; w: number; c: Hue }[] = [{ x: 0, w: 204, c: 'stone' }, { x: 84, w: 166, c: 'blue' }, { x: 0, w: 204, c: 'ink' }];
  const degrees = data.degrees.map((d, i) => {
    const slot = slots[i % slots.length]!;
    const [a, b] = [y(month(d.start)), d.end ? y(month(d.end) + 1) : H];
    return plane(slot.x, a + (i ? 2.5 : 0), slot.w, b - a - (i ? 2.5 : 0) - (d.end ? 2.5 : 0), slot.c);
  });
  /** Puts each piece in the first lane that is free where it starts, so pieces of the same months stand side by side. */
  const inLanes = (pieces: readonly { top: number; h: number }[], x: (lane: number) => number, w: number, c: Hue): Plane[] => {
    const free: number[] = [];
    return [...pieces].sort((p, q) => p.top - q.top).map((p) => {
      let lane = free.findIndex((end) => end <= p.top);
      if (lane < 0) lane = free.length;
      free[lane] = p.top + p.h + 3;
      return plane(x(lane), p.top, w, p.h, c);
    });
  };
  const marks = (dates: readonly string[]) => dates.map((iso) => ({ top: y(month(iso)), h: 24 }));
  return {
    w: W,
    h: H,
    planes: [
      ...degrees,
      ...inLanes(data.projects.map((p) => ({ top: y(month(p.start)), h: y(month(p.end) + 1) - y(month(p.start)) })), (lane) => 262 + 33 * lane, 29, 'slate'),
      ...inLanes(marks(data.awards), (lane) => 376 - 28 * lane, 24, 'red'),
      ...inLanes(marks(data.papers), (lane) => 376 - 28 * lane, 24, 'yellow'),
    ],
  };
}

/** One region of the map as a regression tree cut it: place and size as shares of the picture, mean risk, share of sea. */
export type Leaf = readonly [x: number, y: number, w: number, h: number, risk: number, sea: number];

/**
 * A map cut again and again by straight lines (Mondrian's planes; the leaves of a regression tree): the redder a plane,
 * the higher the mean predicted risk in it; the sea is blue. The gaps between planes are the wall.
 */
export function treePlanes(leaves: readonly Leaf[], w: number, h: number, gap = 7): Composition {
  const hue = (risk: number, sea: number): Hue => (sea > .5 ? 'blue' : risk > .78 ? 'red' : risk > .5 ? 'yellow' : risk > .25 ? 'stone' : sea > .3 ? 'mist' : 'white');
  return {
    w,
    h,
    planes: leaves.map(([x, y, dx, dy, risk, sea]) => {
      const [l, t] = [x > 0 ? gap / 2 : 0, y > 0 ? gap / 2 : 0];
      return plane(x * w + l, y * h + t, dx * w - l - (x + dx < .999 ? gap / 2 : 0), dy * h - t - (y + dy < .999 ? gap / 2 : 0), hue(risk, sea));
    }),
  };
}
