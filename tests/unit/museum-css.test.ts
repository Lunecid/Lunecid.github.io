// src/styles/museum.css, the sheet of the general version: a museum by day. Brush strokes keep to their places, colour
// stands without black lines, the serif is only set on what the build puts into its file. Colours: tokens.test.ts.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRules, splitSelectors } from '../helpers/css';

const url = (rel: string) => new URL(`../../${rel}`, import.meta.url);
const read = (rel: string) => readFileSync(url(rel), 'utf8').replace(/\r\n/g, '\n');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const src = readdirSync(url('src/'), { recursive: true, encoding: 'utf8' }).map((f) => `src/${f.replace(/\\/g, '/')}`).filter((f) => /\.(css|astro|tsx?)$/.test(f)).sort();
const rules = () => parseRules(read('src/styles/museum.css'));
const ruleOf = (selector: string, media: string | null = null) => rules().find((r) => r.media === media && splitSelectors(r.selector).includes(selector))?.decls;
/** The CSS of a sheet, or of a component's style blocks. */
const css = (f: string) => strip(f.endsWith('.css') ? read(f) : [...read(f).matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n'));

describe('two ways of painting, kept apart (owner 2026-12-22)', () => {
  it('a brush touches the first room\'s frame, the oil lettering and the room titles, and nothing else of the general version', () => {
    const PAINTED: Record<string, string[]> = {
      'scene/works/': ['src/components/museum/FirstRoom.astro', 'src/views/data/HomeView.astro'],
      'scene/oil-data\\.webp': ['src/views/data/HomeView.astro'],
      'scene/oil-blue\\.webp': ['src/components/museum/RoomTitle.astro'],
      'scene/room-strokes\\.webp': ['src/components/museum/RoomTitle.astro'],
    };
    // lines that are not comments: a glob's own '/*' would look like the start of one
    const code = (f: string) => read(f).split('\n').filter((l) => !/^\s*(\/\/|\/?\*)/.test(l)).join('\n');
    for (const [picture, users] of Object.entries(PAINTED)) expect(src.filter((f) => new RegExp(picture).test(code(f))), picture).toEqual(users);
  });

  it('no line in the ink colour round a plane of colour', () => {
    for (const f of src.filter((x) => /(museum|\/data\/|common|research|records|neutral|stats)/.test(x) && /\.(css|astro)$/.test(x))) {
      for (const r of parseRules(css(f))) {
        const ground = `${r.decls.get('background') ?? ''} ${r.decls.get('background-color') ?? ''}`;
        const line = `${r.decls.get('border') ?? ''} ${r.decls.get('outline') ?? ''}`;
        if (r.media?.includes('forced-colors') || !/--ed-(blue|red|yellow)/.test(ground)) continue;
        expect(line, `${f}: ${r.selector}`).not.toMatch(/--ed-(ink|black)\)/);
      }
    }
  });
});

describe('museum.css', () => {
  it('the serif is set on headings and [data-serif] only: the build puts exactly their characters into the file', () => {
    // the case sheet (.cs) keeps its own faces
    const heads = ':root:is([data-variant="data"], [data-variant="neutral"]) :is(h1, h2, h3, h4, [data-serif]):where(:not(.cs *))';
    expect(ruleOf(heads)!.get('font-family')).toBe('var(--font-serif)');
    const setters = rules().filter((r) => /--font-serif/.test([...r.decls].filter(([k]) => !k.startsWith('--')).map(([, v]) => v).join(' ')));
    expect(setters.map((r) => r.selector)).toEqual([heads]);
    // a component that sets the face by itself marks the element, or its characters would be missing from the file
    for (const f of src.filter((x) => x.endsWith('.astro') && /var\(--font-serif\)/.test(css(x)))) expect(read(f), f).toMatch(/\bdata-serif\b/);
  });

  it('a plane says something: the main button is blue, the chosen tab stands on a yellow bar, an award starts with a red square', () => {
    expect(ruleOf('.btn--fill')!.get('background')).toBe('var(--ed-blue)');
    expect(ruleOf('.tabs > :is([aria-current], [aria-pressed="true"], [aria-selected="true"])')!.get('background')).toContain('var(--ed-yellow)');
    expect(ruleOf('.ach::before')!.get('background')).toBe('var(--ed-red)');
    expect(ruleOf('.ach::before')!.get('print-color-adjust'), 'the square is on paper too').toBe('exact');
    // colour is never the text's own colour, except white on the button and the red of an award
    const coloured = rules().filter((r) => /--ed-(blue|yellow|red)\)/.test(r.decls.get('color') ?? ''));
    expect(coloured.map((r) => r.selector)).toEqual([]);
  });

  it('a work hangs in light oak round a white mount; print and forced colours keep the works and drop the room', () => {
    const frame = ruleOf('.frame')!;
    expect(frame.get('border-color')).toBe('var(--ed-oak-1) var(--ed-oak-2) var(--ed-oak-3) var(--ed-oak-4)');
    expect(frame.get('background')).toBe('var(--ed-mat)');
    const PRINT = '@media print';
    expect(ruleOf('.frame', PRINT)!.get('border')).toBe('0');
    expect(ruleOf('.floor', PRINT)!.get('display')).toBe('none');
    const tab = ruleOf('.tabs > :is([aria-current], [aria-pressed="true"], [aria-selected="true"])', '@media (forced-colors: active)')!;
    expect([tab.get('background'), tab.get('color')]).toEqual(['Highlight', 'HighlightText']);
  });

  it('what you can press answers a press as well as the pointer', () => {
    const has = (selector: string) => rules().some((r) => r.media === null && splitSelectors(r.selector).includes(selector));
    for (const selector of ['.btn--fill:active', '.btn--line:active', '.go:active', 'main a:not([class]):active']) expect(has(selector), selector).toBe(true);
    for (const r of rules()) if (r.selector.includes(':hover')) expect(r.media, r.selector).toBe('@media (hover: hover)');
  });

  it('a title and a wall label share their words out evenly between their lines; running text never leaves one word alone', () => {
    // one rule for both versions
    const wrapOf = (selector: string) => parseRules(read('src/styles/base.css')).filter((r) => r.media === null && splitSelectors(r.selector).includes(selector) && r.decls.has('text-wrap')).map((r) => r.decls.get('text-wrap'));
    for (const title of ['h1', 'h2', 'h3', 'h4', 'figcaption']) expect(wrapOf(title), title).toEqual(['balance']);
    expect(wrapOf('main :is(p, li, dd)')).toEqual(['pretty']);
    expect(ruleOf('.label p')!.get('text-wrap')).toBe('balance');
  });
});
