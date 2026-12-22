// Raster site icons built from public/favicon.svg at build time (final fix 2 item 21), for what does not render SVG
// icons: iOS "Add to Home Screen" (apple-touch-icon, which otherwise falls back to a page screenshot) and link-preview
// crawlers and older browsers that probe /favicon.ico (a 404 page on GitHub Pages until now).
// The mark is the opening in one square: S on the night side, B on the museum side. Its letters are outlines (Pretendard
// Black, Gowun Batang Bold), so it looks the same wherever it is drawn and needs no font here.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

/**
 * The mark as a PNG of `size` px. `square: true` fills the whole square (the apple-touch-icon: iOS draws its own
 * rounded mask, and transparent corners would show as black); otherwise the SVG's own rounded corners stay transparent.
 */
export function faviconPng(size: number, { square = false }: { square?: boolean } = {}): Buffer {
  // the file the pages link as the SVG icon; the build and the tests run in the repo root
  const mark = readFileSync(join(process.cwd(), 'public', 'favicon.svg'), 'utf8');
  const svg = square ? mark.replace(/\srx="[^"]*"/, '') : mark;
  return new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } }).render().asPng();
}

/** A .ico file holding the given PNGs (PNG-in-ICO, read by every browser since IE Vista-era), smallest first. */
export function icoFromPngs(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * images.length;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 = 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // no palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}
