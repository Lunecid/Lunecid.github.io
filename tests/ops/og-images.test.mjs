// The built share cards (dist/og, one per route): size, weight, a picture on the right, the look of the version they lead
// to. Run after `npm run build`: npm run test:ops.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import sharp from 'sharp';
import { allRoutes, parseRoute } from '../../src/lib/routes.ts';

const DIST = process.env.DIST_DIR ?? 'dist';
const OG = join(DIST, 'og');
const MAX_BYTES = 300 * 1024;

/** ogSlugFor (src/lib/seo.ts): '/' → home, '/en/' → en/home, else the path without slashes. */
const slugOf = (route) => {
  const path = route.replace(/^\/+|\/+$/g, '');
  return path === '' ? 'home' : path === 'en' ? 'en/home' : path;
};
/** @param {string} dir @returns {string[]} */
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const cards = () => {
  assert.ok(existsSync(OG), `${OG} missing: run npm run build first`);
  return walk(OG);
};
const key = (file) => relative(OG, file).split(sep).join('/').replace(/\.jpg$/, '');
/** Mean and spread of the luminance in a part of a card. */
async function light(file, left, top, width, height) {
  const px = await sharp(file).extract({ left, top, width, height }).greyscale().raw().toBuffer();
  const mean = px.reduce((sum, v) => sum + v, 0) / px.length;
  return { mean, spread: Math.sqrt(px.reduce((sum, v) => sum + (v - mean) ** 2, 0) / px.length) };
}

test('one 1200×630 JPEG per route, each under 300 KB, each with a picture', async () => {
  const files = cards();
  assert.deepEqual(files.map(key).sort(), allRoutes().map(slugOf).sort());
  const bad = [];
  for (const file of files) {
    const meta = await sharp(file).metadata();
    if (`${meta.format} ${meta.width}x${meta.height}` !== 'jpeg 1200x630') bad.push(`${key(file)}: ${meta.format} ${meta.width}x${meta.height}`);
    if (statSync(file).size >= MAX_BYTES) bad.push(`${key(file)}: ${Math.round(statSync(file).size / 1024)} KB`);
    if ((await light(file, 760, 100, 380, 380)).spread < 12) bad.push(`${key(file)}: no picture on the right`);
  }
  assert.deepEqual(bad, [], bad.join('\n'));
});

test('a card of the game version is night, one of the general version a light wall, the opening has both', async () => {
  const bad = [];
  for (const route of allRoutes()) {
    const { kind, variant } = parseRoute(route);
    const file = join(OG, `${slugOf(route)}.jpg`);
    const left = (await light(file, 0, 570, 500, 50)).mean;
    if (kind === 'chooser') {
      const right = (await light(file, 660, 580, 500, 40)).mean;
      if (left > 70 || right < 190) bad.push(`${route}: left ${left.toFixed(0)}, right ${right.toFixed(0)}`);
    } else if (variant === 'game' ? left > 40 : left < 170) bad.push(`${route}: ${left.toFixed(0)}`);
  }
  assert.deepEqual(bad, [], bad.join('\n'));
});

test('every page names a card that exists', () => {
  const missing = [];
  for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
    const url = /<meta property="og:image" content="https?:\/\/[^/"]+\/([^"]+)"/.exec(readFileSync(file, 'utf8'))?.[1];
    if (url && !existsSync(join(DIST, url))) missing.push(`${relative(DIST, file)} → ${url}`);
  }
  assert.deepEqual(missing, [], missing.join('\n'));
});
