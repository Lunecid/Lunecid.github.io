import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRules, splitSelectors } from '../helpers/css';

const read = (rel: string): string => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SCOPE = ':root[data-variant="data"]';

describe('src/styles/editorial.css (P2-1, spec §8)', () => {
  const rules = parseRules(read('src/styles/editorial.css'));
  /** The cascade's answer: the last rule (in source order) for the selector that sets the property. */
  const decl = (selector: string, prop: string, media: string | null = null): string | undefined =>
    rules.filter((r) => r.media === media && splitSelectors(r.selector).includes(selector) && r.decls.has(prop)).at(-1)?.decls.get(prop);

  it('scopes every selector to the general version (defence in depth: a data rule must never style a game page)', () => {
    expect(rules.length).toBeGreaterThan(0);
    // DS-3: the scope may be compounded on the root itself (html.js, the page's motion setting) — still the general version only;
    // @keyframes preludes are names, not selectors
    const unscoped = rules
      .filter((r) => !r.selector.startsWith('@keyframes '))
      .flatMap((r) => splitSelectors(r.selector))
      .filter((s) => s !== SCOPE && !s.startsWith(`${SCOPE} `) && !/^:root\[data-variant="data"\](\.js|\[data-motion="reduce"\]) /.test(s));
    expect(unscoped).toEqual([]);
  });

  it('uses editorial (or paper) tokens only: no colour literal, no HUD, accent, gold or read token; DS-2: the paint tokens of paint.css (--tex-*, --ed-paint-*, --ed-rag*) are allowed', () => {
    const css = read('src/styles/editorial.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? []).toEqual([]);
    expect(css.match(/var\(--(hud|accent|gold|read)[a-z0-9-]*\)/g) ?? []).toEqual([]);
    const vars = [...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]!);
    const allowed = /^--(ed-|font-|fs-|lh-|dur-|ease-|nav-h$|tap$|measure$|section-pad-y$|gutter$|container|paper-|tex-[rby][hv]$|scrim$)/;
    expect(vars.filter((v) => !allowed.test(v))).toEqual([]);
    // DS-2: links and focus rings take the link tokens on data pages; --ed-accent stays the neutral pages' navy
    expect(css.match(/var\(--ed-accent\)/g) ?? []).toEqual([]);
  });

  // Named change (DS-8): no data markup carries data-serif any more, so the transitional [data-serif] rule is gone.
  it('defines the editorial building blocks; DS-8: no [data-serif] rule is left (the attribute is gone from data markup)', () => {
    const selectors = rules.map((r) => r.selector).join('\n');
    const classes = ['ed-sec', 'ed-list', 'ed-item', 'ed-item__title', 'ed-meta', 'ed-body', 'ed-tag', 'ed-links', 'ed-link', 'ed-btn', 'ed-btn--fill', 'ed-figure', 'ed-figcap', 'ed-figcap__num', 'ed-table', 'ed-prose'];
    for (const c of classes) expect(selectors, `.${c}`).toMatch(new RegExp(`\\.${c}(?![\\w-])`));
    expect(selectors).not.toContain('[data-serif]');
    // DS-8: the research index's plain interest cards and 진행 중 bands (the band's label sits on the yellow paint)
    for (const c of ['ed-icards', 'ed-icard', 'ed-icard__n', 'ed-nows', 'ed-now--row']) expect(selectors, `.${c}`).toMatch(new RegExp(`\\.${c}(?![\\w-])`));
  });

  it('DS-3: the v5 frame — grid, rail and chip, page head, folio, paint marks, display face, one-time reveal with both reduce paths and print', () => {
    const selectors = rules.flatMap((r) => splitSelectors(r.selector));
    for (const c of ['ed-g', 'ed-rail', 'ed-rail__in', 'ed-rail__n', 'ed-chip', 'ed-sh', 'ed-phead', 'ed-phead__word', 'ed-tblock', 'ed-display', 'ed-folio', 'ed-folio__n', 'ed-mc', 'ed-mc--aline', 'ed-mc--fmark', 'ed-mc--hero', 'ed-mc--word', 'ed-mc--photo', 'ed-mc--cv']) {
      expect(selectors.join('\n'), `.${c}`).toMatch(new RegExp(`\\.${c}(?![\\w-])`));
    }
    expect(decl(`${SCOPE} [data-display]`, 'font-family')).toBe('var(--font-ed-display)');
    expect(decl(`${SCOPE} .ed-rail__n::before`, 'content')).toBe('counter(ed-sec, decimal-leading-zero) / ""');
    expect(decl(`${SCOPE} .ed-folio__n::before`, 'content')).toBe('"- " counter(ed-folio) " -" / ""');
    // reveal: transform/opacity only, durations from tokens, both reduce paths drop the transform, print shows all
    const waiting = rules.filter((r) => r.selector.includes('is-waiting')).flatMap((r) => [...r.decls.keys()]);
    expect([...new Set(waiting)].sort()).toEqual(['opacity', 'transform']);
    expect(rules.some((r) => r.selector.includes('.ed-sh.is-in') && r.decls.get('transition') === 'transform var(--dur-rise) var(--ease-out), opacity var(--dur-fade) linear')).toBe(true);
    const reduceJs = rules.filter((r) => r.media === null && r.selector.includes('[data-motion="reduce"]'));
    const reduceOs = rules.filter((r) => r.media === '@media (prefers-reduced-motion: reduce)' && r.selector.includes('.ed-sh'));
    for (const set of [reduceJs, reduceOs]) expect(set.some((r) => r.decls.get('transform') === 'none !important' && r.selector.includes('.ed-stamp'))).toBe(true);
    expect(rules.some((r) => r.media === '@media print' && r.selector.includes('.ed-sh') && r.decls.get('opacity') === '1 !important')).toBe(true);
    expect(rules.some((r) => r.media === '@media print' && r.selector.includes('.ed-folio') && r.decls.get('display') === 'none !important')).toBe(true);
    // links: v5.1 ink with the underline tokens; the stroke is paint
    expect(decl(`${SCOPE} .ed-link`, 'color')).toBe('var(--ed-link)');
    expect(decl(`${SCOPE} .ed-link`, 'text-underline-offset')).toBe('var(--ed-ul-off)');
  });

  // owner 2026-12-22: the grey label ground, the plain display word and the two equal titles of a case study are gone
  it('page heads: the label block is an ink rule over its lines; the index word takes the paint of the home hero\'s job title; one title leads a case study', () => {
    expect(decl(`${SCOPE} .ed-tblock`, 'border-top')).toBe('2px solid var(--ed-ink)');
    const tblock = rules.filter((r) => splitSelectors(r.selector).some((s) => s.endsWith('.ed-tblock')));
    expect(tblock.flatMap((r) => [...r.decls.keys()]).filter((k) => /^(background|min-height)/.test(k))).toEqual([]);

    const word = `${SCOPE} .ed-phead__word > .ed-display`;
    for (const [prop, value] of [['background', 'var(--ed-paint-rh)'], ['-webkit-mask-box-image', 'var(--ed-rag)'], ['color', 'var(--ed-on-color)']] as const) {
      expect(decl(word, prop), prop).toBe(value);
      expect(decl(`${SCOPE} .ed-hero__bars`, prop), `hero ${prop}`).toBe(value);
    }
    expect(decl(`${SCOPE} .ed-phead__word`, 'align-items'), 'the yellow cell stands on the word\'s foot').toBe('flex-end');
    expect(decl(`${SCOPE} .ed-phead__title`, 'font-size')).toBe('var(--fs-ed-h2)');

    // the h1 is the big one: in SB Sans over a Korean page, in the display face on an English one (there with a phone size
    // of its own); the English title over a Korean h1 is a small line
    expect(decl(`${SCOPE} .ed-case .ed-phead__title`, 'font-size')).toBe('var(--fs-ed-h1)');
    expect(decl(`${SCOPE} .ed-case .ed-display`, 'font-size')).toMatch(/^clamp\(.+, var\(--fs-ed-h1\)\)$/);
    expect(decl(`${SCOPE} .ed-case p.ed-display`, 'font-size')).toBe('var(--fs-sub)');
    expect(decl(`${SCOPE} .ed-case p.ed-display`, 'text-wrap')).toBe('balance'); // no lone last word where it wraps
  });

  // owner 2026-12-22: no frame round a card; the hairline is the picture's own, the words start at its left edge
  it('cards: no frame and no ground; a hairline round the picture or, without one, a rule on top; the hover wash and the focus ring stand 8 px outside', () => {
    const card = rules.filter((r) => splitSelectors(r.selector).some((s) => s === `${SCOPE} .ed-card` || s === `${SCOPE} .ed-card--lead`));
    expect(card.flatMap((r) => [...r.decls.keys()]).filter((k) => /^(background|border)/.test(k))).toEqual([]);
    expect(decl(`${SCOPE} .ed-card__img`, 'border')).toBe('1px solid var(--ed-line)');
    expect(decl(`${SCOPE} .ed-card__body`, 'padding')).toBe('16px 0 0');
    // on the body, not on the card: the hover wash (::before, z-index -1) is painted over the card's own border
    expect(decl(`${SCOPE} .ed-card--plain > .ed-card__body`, 'border-top')).toBe('1px solid var(--ed-line)');
    expect(decl(`${SCOPE} .ed-card--plain`, 'background')).toBeUndefined();
    expect(decl(`${SCOPE} .ed-card::before`, 'inset')).toBe('-8px');
    expect(decl(`${SCOPE} .ed-card:has(.hit:focus-visible)`, 'outline-offset')).toBe('8px');
    expect(decl(`${SCOPE} .ed-card__credit`, 'text-wrap')).toBe('pretty'); // no lone last word ("… School of Data / Science")
  });

  // the browser's text size scales the words but not the map: the phone layout starts where the words stop fitting
  it('the map\'s words and tab follow the text size: the phone layout is asked for in rem, the tab hangs from the map\'s edge', () => {
    const query = rules.find((r) => splitSelectors(r.selector).includes(`${SCOPE} .ed-map__place--gimhae`) && r.media !== null)?.media;
    expect(query).toBe('@container (max-width: 33.6875rem)'); // 539px at the default size
    expect(decl(`${SCOPE} .ed-spread__tab`, 'top')).toBe('calc(100% - 14px)');
    expect(decl(`${SCOPE} .ed-spread__tab`, 'bottom')).toBeUndefined();
    expect(decl(`${SCOPE} .ed-map .ed-map__credit`, 'color')).toBe('var(--ed-link)'); // a link outside a sentence: ink, 44 px (.hit)
  });

  it('forced colours: the pressed filter paints its own Highlight, or the browser backs its label with the page\'s colour', () => {
    const pressed = rules.filter((r) => r.media === '@media (forced-colors: active)' && splitSelectors(r.selector).includes(`${SCOPE} .tag-filter__btn[aria-pressed="true"]`));
    expect(pressed.some((r) => r.decls.get('forced-color-adjust') === 'none' && r.decls.get('color') === 'HighlightText')).toBe(true);
  });

  it('records: a skill and its links share the first baseline (the links are 44 px tall boxes)', () => {
    expect(decl(`${SCOPE} .skills-ed :is(th, td)`, 'vertical-align')).toBe('baseline');
  });

  it('gives the case-study body (article.ed-prose) a complete Markdown typography of its own; wide tables and code scroll in their own box (no read.css on general pages from Task 9)', () => {
    const selectors = rules.flatMap((r) => splitSelectors(r.selector));
    const BODY = `${SCOPE} article.ed-prose`;
    for (const el of ['h2', 'h3', 'ul', 'ol', 'li + li', 'li::marker', 'strong', 'blockquote', 'code', 'pre', 'pre code', '.prose-table', 'table', 'th', 'td', 'thead th', 'figcaption', 'hr', '.footnote', '.footnotes', '[data-footnotes]']) {
      expect(selectors, el).toContain(`${BODY} ${el}`);
    }
    const decl = (selector: string, prop: string): string | undefined =>
      rules.find((r) => splitSelectors(r.selector).includes(selector))?.decls.get(prop);
    expect(decl(`${BODY} .prose-table`, 'overflow-x')).toBe('auto');
    expect(decl(`${BODY} .prose-table`, 'max-width')).toBe('100%');
    expect(decl(`${BODY} pre`, 'overflow-x')).toBe('auto');
    expect(decl(`${SCOPE} .ed-prose a:not(.ed-btn)`, 'text-decoration')).toBe('underline');
  });

  it('is imported by DataLayout only, and DataLayout imports neither hud.css nor read.css', () => {
    const data = read('src/layouts/DataLayout.astro');
    // Named change (data CSS external): DataLayout links data-site.css (?url), which bundles editorial.css + paint.css.
    expect(data).toMatch(/import dataSiteCss from '\.\.\/styles\/data-site\.css\?url';/);
    expect(data).toMatch(/<link rel="stylesheet" href=\{dataSiteCss\} \/>/);
    expect(read('src/styles/data-site.css')).toMatch(/@import '\.\/editorial\.css';/);
    expect(data).not.toMatch(/styles\/(hud|read)\.css/);
    for (const f of ['BaseLayout', 'NeutralLayout']) {
      expect(read(`src/layouts/${f}.astro`), f).not.toContain('editorial.css');
      expect(read(`src/layouts/${f}.astro`), f).not.toContain('data-site.css');
    }
  });

  it('re-colours the plain research components on general pages (P2-5)', () => {
    const selectors = rules.flatMap((r) => splitSelectors(r.selector));
    for (const s of [
      `${SCOPE} .paper[data-paper] a`,
      `${SCOPE} .paper[data-paper] :focus-visible`,
      `${SCOPE} .pub__btn:hover`,
      `${SCOPE} .pub__btn[aria-expanded="true"]`,
      `${SCOPE} .bib__copy:hover`,
      `${SCOPE} .ed-figure img`,
    ]) expect(selectors, s).toContain(s);
  });

  it('figures (P2-5, P-06 F-065): the image has no frame (read.css frames .prose figure img until Task 9) and a cited figure lands below the nav', () => {
    const decls = (selector: string) => rules.filter((r) => splitSelectors(r.selector).includes(selector)).map((r) => r.decls);
    expect(decls(`${SCOPE} .ed-figure img`).map((d) => d.get('border'))).toContain('0');
    expect(decls(`${SCOPE} .ed-figure`).map((d) => d.get('scroll-margin-top'))).toContain('calc(var(--nav-h) + 16px)');
    const hover = rules.filter((r) => r.media === '@media (hover: hover)').flatMap((r) => splitSelectors(r.selector));
    expect(hover, 'colour hovers only on hover-capable pointers (N13)').toEqual(expect.arrayContaining([`${SCOPE} .pub__btn:hover`, `${SCOPE} .bib__copy:hover`]));
  });

  it('every hover sits inside @media (hover: hover) and has a matching :active press state (N13, Global Constraints)', () => {
    const hover = rules.filter((r) => r.media === '@media (hover: hover)').flatMap((r) => splitSelectors(r.selector));
    const outside = rules.filter((r) => r.media === null).flatMap((r) => splitSelectors(r.selector));
    expect(outside.filter((s) => s.includes(':hover'))).toEqual([]);
    for (const s of hover.filter((h) => h.endsWith(':hover'))) expect(outside, s).toContain(s.replace(/:hover$/, ':active'));
  });

  it('re-colours the tag filter and the image viewer on general pages (P2-6)', () => {
    const selectors = rules.flatMap((r) => splitSelectors(r.selector));
    for (const s of [
      `${SCOPE} .tag-filter__btn`,
      `${SCOPE} .tag-filter__btn[aria-pressed="true"]`,
      `${SCOPE} .image-viewer__cap`,
      `${SCOPE} .image-viewer__close`,
      `${SCOPE} .image-viewer__close:focus-visible`,
      `${SCOPE} .image-viewer__strip`,
      `${SCOPE} .image-viewer__nav`,
      `${SCOPE} .image-viewer__counter`,
      `${SCOPE} .image-viewer__corner`,
    ]) expect(selectors, s).toContain(s);
  });
});
