// src/styles/game.css, the sheet every game page shares: a neon street at night. Who loads it, what a press looks like,
// where a figure may stand on white, and what print and forced colours keep. Colours: tests/unit/tokens.test.ts.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRules, splitSelectors } from '../helpers/css';

const url = (rel: string) => new URL(`../../${rel}`, import.meta.url);
const read = (rel: string) => readFileSync(url(rel), 'utf8').replace(/\r\n/g, '\n');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const src = readdirSync(url('src/'), { recursive: true, encoding: 'utf8' }).map((f) => `src/${f.replace(/\\/g, '/')}`).filter((f) => /\.(css|astro|tsx?)$/.test(f)).sort();
const rules = (rel = 'src/styles/game.css') => parseRules(read(rel));
const ruleOf = (selector: string, media: string | null = null, rel?: string) => rules(rel).find((r) => r.media === media && splitSelectors(r.selector).includes(selector))?.decls;

describe('who loads a version\'s sheet', () => {
  it('the street\'s sheet is linked by the game layout only, the museum\'s by the general layout and the pages outside both', () => {
    const users = (sheet: string) => src.filter((f) => new RegExp(`^\\s*(import\\b[^;]*|@import )['"][^'"]*styles/${sheet}(\\?url)?['"]`, 'm').test(read(f)));
    expect(users('game\\.css')).toEqual(['src/layouts/BaseLayout.astro']);
    expect(users('data-site\\.css')).toEqual(['src/layouts/DataLayout.astro', 'src/layouts/NeutralLayout.astro']);
    // as one external file, not inlined with a page's own styles
    expect(read('src/layouts/BaseLayout.astro')).toContain("import gameCss from '../styles/game.css?url';");
    expect(read('src/layouts/DataLayout.astro')).toContain("import dataSiteCss from '../styles/data-site.css?url';");
  });

  it('both sheets give the shared parts under the same names, so a content component carries no rule for either version', () => {
    const classes = (rel: string) => new Set([...strip(read(rel)).matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1]!));
    const [game, museum] = [classes('src/styles/game.css'), classes('src/styles/museum.css')];
    const SHARED = ['wrap', 'sec', 'sec__hd', 'sec__t', 'sec__sub', 't3', 't4', 'soft', 'num', 'ach', 'btn', 'btn--fill', 'btn--line', 'actions', 'go', 'tabs', 'panel', 'lit', 'facts', 'sect', 'sect__in', 'rows', 'chips', 'chip', 'badge'];
    for (const name of SHARED) expect([game.has(name), museum.has(name)], `.${name}`).toEqual([true, true]);
  });
});

describe('game.css', () => {
  it('text stands on dark glass: a board is the night\'s surface lit by a tube, and only .lit (figures, charts) is white', () => {
    const board = ruleOf('.board')!;
    expect(board.get('background')).toMatch(/var\(--gp-k1\)$/);
    expect(board.get('--tube')).toBe('var(--gp-mg)');
    expect(ruleOf('.board--right')!.get('--tube')).toBe('var(--gp-cy)');
    const white = rules().filter((r) => r.media !== '@media print' && /--gp-w-(panel|card)\)/.test(r.decls.get('background') ?? ''));
    expect(white.map((r) => r.selector)).toEqual(['.lit']);
  });

  it('what you can press answers a press as well as the pointer: buttons, links of their own line, links in the text', () => {
    const all = rules();
    const has = (selector: string) => all.some((r) => r.media === null && splitSelectors(r.selector).includes(selector));
    for (const selector of ['.btn:active', '.go:active', 'main a:not([class]):active', '.lit a:not([class]):active']) expect(has(selector), selector).toBe(true);
    for (const r of all) if (r.selector.includes(':hover')) expect(r.media, r.selector).toBe('@media (hover: hover)');
  });

  it('yellow is the one filled button and the bar under a chosen tab; a link in the text is also underlined', () => {
    expect(ruleOf('.btn--fill')!.get('background')).toBe('var(--accent)');
    expect(ruleOf('.tabs > :is([aria-current], [aria-pressed="true"], [aria-selected="true"])')!.get('box-shadow')).toBe('inset 0 -3px var(--accent)');
    expect(ruleOf('main a:not([class])')!.get('text-decoration')).toBe('underline');
    for (const mark of ['.ach', '.badge']) expect(ruleOf(mark)!.get('color'), mark).toMatch(/^var\(--(hl2|gold-deep)\)$/);
  });

  it('the figure a link of the text leads to is marked as picked, the big one at the top too: its number in yellow in the game, on the yellow of "you are here" in the museum; no motion', () => {
    const target = (rel: string) => parseRules(read(rel)).filter((r) => r.selector.includes(':target')).map((r) => [r.media, r.selector, [...r.decls].join(' ')]);
    // forced colours drop a shadow, so the number is underlined there; on paper nothing has been picked
    const marks = (big: string, colour: string) => [
      [null, `:is(.fig, ${big}):target figcaption b`, `box-shadow,0 .2em ${colour}`],
      ['@media (forced-colors: active)', `:is(.fig, ${big}):target figcaption b`, 'text-decoration,underline text-decoration-thickness,.2em'],
      ['@media print', `:is(.fig, ${big}):target figcaption b`, 'box-shadow,none'],
    ];
    expect(target('src/styles/game.css')).toEqual(marks('.stage', 'var(--accent)'));
    expect(target('src/styles/museum.css')).toEqual(marks('.ww', 'var(--ed-yellow)'));
  });

  it('forced colours: a chosen tab keeps the system\'s highlight, a plate and a panel keep an edge', () => {
    const FORCED = '@media (forced-colors: active)';
    expect(ruleOf('.lit', FORCED)!.get('border')).toBe('1px solid CanvasText');
    expect(ruleOf('.panel', FORCED)!.get('border')).toBe('1px solid CanvasText');
    const tab = ruleOf('.tabs > :is([aria-current], [aria-pressed="true"], [aria-selected="true"])', FORCED)!;
    expect([tab.get('forced-color-adjust'), tab.get('background'), tab.get('color')]).toEqual(['none', 'Highlight', 'HighlightText']);
  });

  it('print: no dark board, no tube, no plate; a button prints as the text it is', () => {
    const PRINT = '@media print';
    expect(ruleOf('.board', PRINT)!.get('background')).toBe('none');
    expect(ruleOf('.board::before', PRINT)!.get('display')).toBe('none');
    expect(ruleOf('.lit', PRINT)!.get('background')).toBe('none');
    expect(ruleOf('.btn', PRINT)!.get('background')).toBe('none');
    // after the rules they undo: the same weight, so the order decides
    const css = strip(read('src/styles/game.css'));
    expect(css.lastIndexOf('@media print')).toBeGreaterThan(css.lastIndexOf('.badge {'));
  });
});

describe('achievements on the street', () => {
  it('a medal\'s rim and ribbon take --ach-rim, its disc --gold; the account dialog\'s rule is decoration in cyan', () => {
    expect(read('src/islands/AccountLinks.css')).toMatch(/\.acct-dlg__rule \{[^}]*background: var\(--hl2\)/);
  });
});

describe('sheets the browser can read', () => {
  it('no pseudo-element inside :is() or :where() (the whole rule would be dropped)', () => {
    for (const f of src.filter((x) => x.endsWith('.css'))) for (const r of parseRules(read(f))) expect(r.selector, `${f}: ${r.selector}`).not.toMatch(/:(is|where)\([^)]*::/);
  });
});
