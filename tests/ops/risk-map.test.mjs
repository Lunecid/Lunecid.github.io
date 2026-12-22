// The general home's map (src/assets/projects/school-zone-blindspots/risk-map.svg) is what scripts/assets/risk-map.mjs
// draws from the project's own picture, and nothing but shapes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { OUT, SOURCE, drawRiskMap } from '../../scripts/assets/risk-map.mjs';
import { RISK_STEPS } from '../../src/data/risk-map.ts';

const W = 1600;
const pixels = (input) => sharp(input).resize(W, 784).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer();
const committed = await readFile(OUT, 'utf8');

test('the committed map holds shapes only (no text, script, style, link or picture inside), light enough for the first screen', () => {
  assert.match(committed, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1600 784"/);
  assert.deepEqual([...new Set([...committed.matchAll(/<([a-z]+)/gi)].map((m) => m[1]))].sort(), ['circle', 'g', 'path', 'svg']);
  assert.doesNotMatch(committed, /href|url\(|style=| on[a-z]+=/i);
  assert.ok(Buffer.byteLength(committed) < 48 * 1024, `${Buffer.byteLength(committed)} bytes`);
});

test('the script draws the committed map (compared as pictures: path numbers may round differently on another machine)', async () => {
  const { svg, dots } = await drawRiskMap();
  assert.equal(dots, committed.match(/<circle /g).length);
  const [a, b] = await Promise.all([pixels(Buffer.from(svg)), pixels(Buffer.from(committed))]);
  let far = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) far++;
  assert.ok(far / (a.length / 3) < 0.001, `${far} pixels differ`);
});

test('a step stands where the picture has that part of its colour scale: teal and yellow never drawn dark, black never drawn light', async () => {
  const [source, map] = await Promise.all([pixels(SOURCE), pixels(Buffer.from(committed))]);
  const ink = RISK_STEPS.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const stepAt = (i) => ink.findIndex((c) => Math.hypot(...c.map((v, k) => v - map[i + k])) < 24) + 1; // 0 = no step
  // the dots have a black outline of their own: nothing within 3 px of a dot is read
  const dot = Float32Array.from({ length: source.length / 3 }, (_, p) => (source[p * 3] > 190 && source[p * 3 + 1] < 60 && source[p * 3 + 2] < 60 ? 1 : 0));
  const nearDot = (p) => [-3, -2, -1, 0, 1, 2, 3].some((dy) => [-3, -2, -1, 0, 1, 2, 3].some((dx) => dot[p + dy * W + dx]));
  const seen = { teal: [0, 0], yellow: [0, 0], black: [0, 0] }; // [pixels, drawn far from their step]
  for (let i = 0; i < source.length; i += 3) {
    const [r, g, b] = source.subarray(i, i + 3);
    if (nearDot(i / 3)) continue;
    const step = stepAt(i);
    if (r < 120 && g > 235 && b > 120 && b < 200) { seen.teal[0]++; if (step > 2) seen.teal[1]++; }
    if (r > 235 && g > 225 && b < 60) { seen.yellow[0]++; if (step === 0 || step > 3) seen.yellow[1]++; }
    if (r < 70 && r > 2 * g + 8 && g < 10 && b < 10) { seen.black[0]++; if (step < 4) seen.black[1]++; }
  }
  for (const [name, [n, wrong]] of Object.entries(seen)) {
    assert.ok(n > 200, `${name}: ${n} pixels read`);
    assert.ok(wrong / n < 0.05, `${name}: ${wrong} of ${n} drawn in another part of the scale`);
  }
});

test('open water in the picture is water on the map', async () => {
  const [source, map] = await Promise.all([pixels(SOURCE), pixels(Buffer.from(committed))]);
  const near = (i, [r, g, b]) => Math.hypot(source[i] - r, source[i + 1] - g, source[i + 2] - b) < 14;
  let open = 0;
  const land = [];
  for (let y = 4; y < 780; y += 8)
    for (let x = 4; x < W; x += 8) {
      const around = [-4, 0, 4].flatMap((dy) => [-4, 0, 4].map((dx) => ((y + dy) * W + Math.min(W - 1, x + dx)) * 3));
      if (!around.every((i) => near(i, [170, 211, 223]))) continue; // the picture's water blue
      open++;
      if (map[(y * W + x) * 3] > 235) land.push(`${x},${y}`);
    }
  assert.ok(open > 5000, `${open} places read`);
  assert.deepEqual(land, []);
});

test('no recorded accident stands in water', async () => {
  const ground = await pixels(Buffer.from(committed.replace(/<circle[^>]*\/>/g, '')));
  const dots = [...committed.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [Math.round(+m[1]), Math.round(+m[2])]);
  assert.ok(dots.length > 500, `${dots.length} dots`);
  const wet = dots.filter(([x, y]) => { const i = (y * W + x) * 3; return Math.hypot(ground[i] - 217, ground[i + 1] - 219, ground[i + 2] - 216) < 10; }); // the sea's ink
  assert.deepEqual(wet, []);
});

test('the study\'s captions and alts name the accident dots and the school-zone lines only where the picture shows them', async () => {
  // the hospital signs of the base map are a darker red than the dots; its road signs share the lines' pink, in few pixels
  const MARKS = [
    { words: /빨간 점|red dots/i, is: (r, g, b) => r > 215 && g < 50 && b < 50, least: 1000 },
    { words: /분홍 선|pink (school-zone )?lines/i, is: (r, g, b) => Math.hypot(r - 250, g - 207, b - 243) < 24, least: 8000 },
  ];
  for (const lang of ['ko', 'en']) {
    const text = await readFile(new URL(`../../src/content/projects/${lang}/school-zone-blindspots.md`, import.meta.url), 'utf8');
    const maps = text.slice(0, text.indexOf('\n---', 4)).split(/(?=\n {2}(?:- )?src: )/).slice(1).filter((block) => /히트맵|heatmap/i.test(block));
    assert.equal(maps.length, 4, lang);
    for (const block of maps) {
      const file = /[\w-]+\.webp/.exec(block)[0];
      const data = await sharp(join(dirname(SOURCE), file)).removeAlpha().raw().toBuffer();
      for (const { words, is, least } of MARKS) {
        let n = 0;
        for (let i = 0; i < data.length; i += 3) if (is(data[i], data[i + 1], data[i + 2])) n++;
        assert.equal(words.test(block), n > least, `${lang} ${file}: ${words}, ${n} pixels of that colour`);
      }
    }
  }
});
