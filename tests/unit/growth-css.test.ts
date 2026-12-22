// The growth infographic's sheets: scoped to their version, tokens only, hover in @media (hover: hover), the draw-on's
// hidden state undone by both reduce paths and print, imported by their version's external sheet only.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(rel, 'utf8').replace(/\r\n/g, '\n');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Every selector of every rule (at-rule preludes excluded; commas inside :is() stay). */
function selectors(css: string): string[] {
  const out: string[] = [];
  const re = /([^{};]+)\{/g;
  for (const m of strip(css).matchAll(re)) {
    const prelude = (m[1] ?? '').trim();
    if (prelude.startsWith('@')) continue;
    let depth = 0;
    let cur = '';
    for (const ch of prelude) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}

const SHEETS = [
  { file: 'src/styles/growth-game.css', scope: ':root[data-variant="game"]', host: 'src/components/research/GrowthQuestLog.astro', wait: [/\.gq-q\.gr-wait/, /\.gq-node\.gr-wait \.gq-node__pop/, /line\.gr-wait/] },
  { file: 'src/styles/growth-data.css', scope: ':root[data-variant="data"]', host: 'src/styles/data-site.css', wait: [/\.gd-line\.gr-wait/, /\.gd-mk\.gr-wait/, /\.gd-dot\.gr-wait/, /\.gd-smc\.gr-wait/] },
] as const;

describe('growth infographic sheets (GR-2, GR-3)', () => {
  for (const sheet of SHEETS) {
    const css = read(sheet.file);
    const body = strip(css);

    it(`${sheet.file}: every selector starts with ${sheet.scope}; no colour literal; imported by ${sheet.host} only`, () => {
      const bad = selectors(css).filter((s) => !s.startsWith(sheet.scope) && !/^(from|to|\d+%)$/.test(s));
      expect(bad).toEqual([]);
      expect(body.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? []).toEqual([]);
      const name = sheet.file.split('/').pop()!;
      expect(read(sheet.host)).toMatch(sheet.host.endsWith('.css') ? `@import './${name}';` : `/styles/${name}?url'`);
      for (const other of ['src/styles/tokens.css', 'src/styles/base.css', 'src/styles/hud.css', 'src/styles/read.css', 'src/styles/game.css']) expect(read(other)).not.toContain(name);
    });

    it(`${sheet.file}: a table column is never narrower than its longest word (the body's overflow-wrap: anywhere squeezed it to syllables)`, () => {
      expect(body).toMatch(/-tv table \{[^}]*overflow-wrap: break-word/);
    });

    it(`${sheet.file}: :hover only inside @media (hover: hover), each with an :active twin`, () => {
      const outside = body.replace(/@media \(hover: hover\) \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
      expect(outside).not.toMatch(/:hover/);
      expect(body).toMatch(/:active/);
    });

    it(`${sheet.file}: the hidden draw-on state is undone under data-motion="reduce", prefers-reduced-motion and print`, () => {
      const reduceAttr = /\[data-motion="reduce"\][^{]*\{[^}]*opacity: 1; transform: none; transition: none;/;
      expect(body).toMatch(reduceAttr);
      for (const media of ['@media (prefers-reduced-motion: reduce)', '@media print']) {
        const at = body.indexOf(media);
        expect(at, media).toBeGreaterThan(-1);
        const block = body.slice(at, body.indexOf('}\n}', at) + 3);
        for (const w of sheet.wait) expect(block, `${media} ${w}`).toMatch(w);
        expect(block).toMatch(/opacity: 1; transform: none; transition: none;/);
      }
      // the hidden state animates transform and opacity only, with --dur-* tokens
      for (const m of body.matchAll(/transition: ([^;]+);/g)) {
        for (const part of (m[1] ?? '').split(',')) expect(part.trim(), part).toMatch(/^none$|^(opacity|transform|background-color) var\(--dur-[a-z-]+\)/);
      }
    });
  }

  // The role levels of the desktop band: a border draws each line, so forced colours repaint it instead of dropping it
  it('src/styles/growth-game.css: the level lines show from 1000px only, are borders that never take the pointer, and stay in forced colours', () => {
    const body = strip(read('src/styles/growth-game.css'));
    expect(body).toMatch(/\.gq-path, [^{]*\.gq-axis \{ display: none; \}/);
    const desktop = body.slice(body.indexOf('@media (min-width: 1000px)'));
    expect(desktop).toMatch(/\.gq-axis \{\s*display: grid; grid-row: 2; grid-column: 1 \/ -2;/); // not under the open slot: it has no level
    expect(desktop).toMatch(/\.gq-lvl::after \{ content: ""; [^}]*border-top: 1px dotted var\(--hud-line-dash\);[^}]*pointer-events: none;/);
    const forced = body.slice(body.indexOf('@media (forced-colors: active)'), body.indexOf('@media print'));
    expect(forced).not.toMatch(/gq-axis|gq-lvl/);
  });
});
