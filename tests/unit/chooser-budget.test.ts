// Budgets of the opening's first load, read from the built site (skipped without dist): the page fits the first flight,
// its script is small, and the two pictures a window loads stay light.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const DIST = 'dist';
const gz = (b: Buffer | string) => gzipSync(typeof b === 'string' ? Buffer.from(b) : b, { level: 9 }).length;
const path = (href: string) => join(DIST, ...href.split('/').filter(Boolean));

describe.skipIf(!existsSync(join(DIST, 'index.html')))('the opening\'s first load (dist)', () => {
  for (const page of ['index.html', 'en/index.html']) {
    const html = existsSync(join(DIST, page)) ? readFileSync(join(DIST, page), 'utf8') : '';

    it(`${page}: the page with its styles ≤ 14,336 B gz, ≤ 200 elements, its scripts ≤ 4,000 B gz`, () => {
      expect(gz(html)).toBeLessThanOrEqual(14_336);
      expect((html.match(/<[a-zA-Z][\w-]*[\s>/]/g) ?? []).length).toBeLessThanOrEqual(200);
      expect(html.match(/<link rel="stylesheet"/g), 'styles are in the page').toBeNull();
      const seen = new Set<string>();
      const queue = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]!);
      while (queue.length) {
        const src = queue.pop()!;
        if (seen.has(src)) continue;
        seen.add(src);
        for (const m of readFileSync(path(src), 'utf8').matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) queue.push(src.replace(/[^/]+$/, '') + m[1]);
      }
      expect([...seen].reduce((n, src) => n + gz(readFileSync(path(src))), 0)).toBeLessThanOrEqual(4000);
    });

    it(`${page}: each road's picture ≤ 60 KB at 480 px, ≤ 220 KB at its largest (AVIF)`, () => {
      const roads = [...html.matchAll(/<picture[^>]*class="road__pic"[^>]*>\s*<source srcset="([^"]+)" type="image\/avif"/g)].map((m) => m[1]!);
      expect(roads).toHaveLength(2);
      for (const srcset of roads) {
        const files = srcset.split(',').map((part) => part.trim().split(/\s+/)).map(([href, w]) => ({ w: parseInt(w!, 10), size: statSync(path(href!)).size }));
        expect(files.find((f) => f.w === 480)?.size).toBeLessThanOrEqual(60 * 1024);
        expect(Math.max(...files.map((f) => f.size))).toBeLessThanOrEqual(220 * 1024);
      }
    });
  }
});
