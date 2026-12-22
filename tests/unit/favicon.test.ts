import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { faviconPng, icoFromPngs } from '../../src/lib/favicon';

const token = (sheet: string, name: string): string => new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(readFileSync(`src/styles/${sheet}.css`, 'utf8'))![1]!.toUpperCase();
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Raster icons built from public/favicon.svg: the opening's two roads in one square.
describe('site icons', () => {
  it('the apple-touch-icon is a full, opaque 180px square; the favicon PNGs keep the rounded corners transparent', async () => {
    const apple = faviconPng(180, { square: true });
    const meta = await sharp(apple).metadata();
    expect([meta.width, meta.height]).toEqual([180, 180]);
    expect((await sharp(apple).stats()).isOpaque).toBe(true);
    const small = faviconPng(32);
    expect((await sharp(small).metadata()).width).toBe(32);
    const { data } = await sharp(small).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(data[3], 'top-left corner pixel is transparent').toBe(0);
  });

  it('the colours are the two versions\' own: the arcade\'s letter on its night, the museum\'s on its wall', async () => {
    const { data, info } = await sharp(faviconPng(180, { square: true })).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const count = (hex: string, half: 0 | 1): number => {
      const want = rgb(hex);
      let n = 0;
      for (let y = 0; y < info.height; y++) for (let x = half * 90; x < 90 + half * 90; x++) if (want.every((v, c) => Math.abs(data[(y * info.width + x) * 4 + c]! - v) <= 2)) n++;
      return n / (90 * 180);
    };
    for (const [half, ground, letter] of [[0, token('game-tokens', '--gp-k0'), token('game-tokens', '--gp-y')], [1, token('tokens', '--ed-bg'), token('tokens', '--ed-blue')]] as const) {
      expect(count(ground, half), `ground of half ${half}`).toBeGreaterThan(0.5);
      expect(count(letter, half), `letter of half ${half}`).toBeGreaterThan(0.12);
      expect(count(letter, half === 0 ? 1 : 0), 'only on its own side').toBe(0);
    }
  });

  it('the letters are outlines: no font decides how the mark looks', () => {
    const svg = readFileSync('public/favicon.svg', 'utf8');
    expect(svg).not.toMatch(/<text|font-family|@font-face/);
    expect(faviconPng(32).equals(faviconPng(32))).toBe(true);
  });

  it('icoFromPngs writes an ICONDIR with one PNG entry per size', () => {
    const pngs = [16, 32].map((size) => ({ size, png: faviconPng(size) }));
    const ico = icoFromPngs(pngs);
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 2]);
    let offset = 6 + 16 * 2;
    pngs.forEach(({ size, png }, i) => {
      const entry = 6 + 16 * i;
      expect(ico.readUInt8(entry)).toBe(size);
      expect(ico.readUInt8(entry + 1)).toBe(size);
      expect(ico.readUInt32LE(entry + 8)).toBe(png.length);
      expect(ico.readUInt32LE(entry + 12)).toBe(offset);
      expect(ico.subarray(offset, offset + 8).toString('latin1')).toBe('\x89PNG\r\n\x1a\n');
      offset += png.length;
    });
    expect(ico.length).toBe(offset);
  });
});
