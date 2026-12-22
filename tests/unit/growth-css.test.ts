// The two sheets of the growth picture (src/components/{game,museum}/Growth*.astro): each belongs to one version, stays
// inside its section, paints with tokens, and waits for its light only where the light can come on.
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { walk } from '../helpers/fs';

const read = (rel: string) => readFileSync(rel, 'utf8').replace(/\r\n/g, '\n');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
type Rule = { selector: string; body: string; at: string[] };

/** Every style rule with the at-rules around it; the frames of a @keyframes are no rules. */
function rules(css: string, at: string[] = []): Rule[] {
  const out: Rule[] = [];
  for (let i = 0; ;) {
    const open = css.indexOf('{', i);
    if (open < 0) return out;
    const prelude = css.slice(i, open).trim().replace(/\s+/g, ' ');
    let depth = 1;
    let end = open + 1;
    for (; depth > 0; end++) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    const body = css.slice(open + 1, end - 1);
    if (!prelude.startsWith('@')) out.push({ selector: prelude, body, at });
    else if (!prelude.startsWith('@keyframes')) out.push(...rules(body, [...at, prelude]));
    i = end;
  }
}

const GAME = 'src/styles/growth-game.css';
const DATA = 'src/styles/growth-data.css';
const TABLE = 'src/components/research/GrowthTable.astro';
const FULL = '@media screen and (prefers-reduced-motion: no-preference)';

describe('the sheets of the growth picture', () => {
  it('each is loaded by its own version alone: the game’s by its section, the general one with the data-site sheet', () => {
    expect(read('src/components/game/Growth.astro')).toContain("from '../../styles/growth-game.css?url'");
    expect(read('src/styles/data-site.css')).toContain("@import './growth-data.css';");
    const users = (name: string) => walk('src').filter((f) => /\.(css|astro|ts|tsx)$/.test(f)).filter((f) => new RegExp(`(?:@import|from) ['"][^'"]*${name}`).test(read(f))).map((f) => relative('.', f).replaceAll('\\', '/'));
    // the old drawings of src/components/research/ may name them until they are deleted
    expect(users('growth-game.css').filter((f) => !f.startsWith('src/components/research/'))).toEqual(['src/components/game/Growth.astro']);
    expect(users('growth-data.css')).toEqual(['src/styles/data-site.css']);
  });

  for (const file of [GAME, DATA]) {
    const css = strip(read(file));
    const all = rules(css);

    it(`${file}: every rule stays inside the picture; colours come from tokens`, () => {
      for (const { selector } of all) {
        let depth = 0;
        const parts = [...selector].reduce<string[]>((list, ch) => {
          depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
          if (ch === ',' && depth === 0) list.push('');
          else list[list.length - 1] += ch;
          return list;
        }, ['']);
        for (const part of parts) expect(part, selector).toMatch(/\.grow-|#growth/);
      }
      expect(css.match(/#[0-9a-f]{3,8}\b(?=[^{]*[;}])|\brgba?\(|\bhsla?\(/gi) ?? []).toEqual([]);
    });

    it(`${file}: whatever hides or moves a part waits for a script, full motion and a screen, so without any of them all is there`, () => {
      const moving = all.filter(({ selector, body }) => !selector.includes('__tip') && /(?:^|[\s;])(?:transition|animation)\s*:|opacity: 0|scale[XY]?\(0\)|translateX\(-?100%|translateX\(calc\(100%/.test(body));
      expect(moving.length).toBeGreaterThan(2);
      for (const { selector, at } of moving) {
        expect(at, selector).toContain(FULL);
        expect(selector).toMatch(/^:root\.js\[data-motion="full"\] /);
      }
      // the tip under the pointer fades, which is all it does: it needs no script and stays with reduced motion
      for (const { selector, body } of all.filter((rule) => rule.selector.includes('__tip'))) expect(/transition: ([^;]+);/.exec(body)?.[1] ?? 'opacity var(--dur-fade) linear', selector).toBe('opacity var(--dur-fade) linear');
    });

    it(`${file}: hover only for a pointer that can hover, each with its twin for a press`, () => {
      const hovers = all.filter((rule) => rule.selector.includes(':hover'));
      expect(hovers.length).toBeGreaterThan(0);
      for (const { selector, at } of hovers) expect(at, selector).toContain('@media (hover: hover)');
      expect(all.some((rule) => rule.selector.includes(':active'))).toBe(true);
    });
  }

  it('in forced colours a plane keeps the colour the key explains, and the lines of the levels are borders the system repaints', () => {
    const forced = (file: string) => rules(strip(read(file))).filter((rule) => rule.at.includes('@media (forced-colors: active)'));
    const planes = forced(DATA).find((rule) => rule.selector.includes('.grow-is-award'))!;
    for (const kind of ['award', 'talk', 'rank', 'other']) expect(planes.selector).toContain(`.grow-is-${kind}`);
    expect(planes.body).toMatch(/forced-color-adjust: none; border: 1px solid CanvasText;/);
    const line = (file: string, selector: string) => rules(strip(read(file))).find((rule) => rule.selector === selector && rule.at.every((media) => media.includes('min-width')))!.body;
    expect(line(GAME, '.grow-tube__levels li::after')).toContain('border-top: 1px solid');
    expect(line(DATA, '.grow-years__levels li')).toContain('border-bottom: 1px solid');
  });

  it('on paper the game’s chart of light stays out and its list says everything', () => {
    const print = rules(strip(read(GAME))).filter((rule) => rule.at.includes('@media print'));
    expect(print.find((rule) => rule.selector === '.grow-tube')?.body).toContain('display: none');
    expect(print.find((rule) => rule.selector.includes('.grow-quest--open'))?.body).toContain('display: grid');
  });

  it('over a point the name of a venue stays whole where its column is narrow (the body would break a word anywhere)', () => {
    const won = rules(strip(read(GAME))).find((rule) => rule.selector === '.grow-tube__won')!.body;
    // it reaches past its box to both sides alike, so it stays over its point
    for (const declaration of ['overflow-wrap: normal;', 'justify-content: center;', 'justify-items: center;']) expect(won).toContain(declaration);
  });

  it('the table: a column is as wide as its longest word, and what names a row stays while the rest is pulled past it', () => {
    const css = read(TABLE);
    // the body breaks a word anywhere, which would squeeze a column to syllables
    expect(css).toMatch(/:is\(th, td\) \{[^}]*overflow-wrap: break-word;/);
    // the head of that column goes with the names, or a name would stand under the head of another column
    expect(css).toMatch(/ th:nth-child\(2\) \{ position: sticky; left: 0; background: var\(--page-bg\) padding-box; \}/);
    // the fold is a control: base.css keeps every [data-screen-only] off the paper
    expect(css).toMatch(/<details data-screen-only>/);
  });
});
