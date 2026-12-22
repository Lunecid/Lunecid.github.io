import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import Medal from '../../src/components/player-log/Medal.astro';
import { MEDAL_EMBLEMS, MEDAL_QUESTION, MEDAL_STATES } from '../../src/lib/medals';
import { parseRules, splitSelectors } from '../helpers/css';
import { readSource, renderAstro } from './helpers';

// jsdom ships no type declarations; the node project only needs its parser here.
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new (html: string) => { window: { document: Document } } };

const render = (props: { id: string; state: string }) => renderAstro(Medal, { props });
const parse = async (props: { id: string; state: string }) => new JSDOM(await render(props)).window.document;

/** The component's <style>, comments removed. */
const css = (/<style>([\s\S]*?)<\/style>/.exec(readSource('src/components/player-log/Medal.astro'))?.[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = parseRules(css);
/** Declarations of the rule that lists this selector, at the top level (media null) or inside that @media. */
const decls = (selector: string, media: string | null = null) =>
  rules.find((r) => r.media === media && splitSelectors(r.selector).includes(selector))?.decls;
/** The stops of @keyframes name with their declarations. */
function keyframeStops(name: string): { stop: string; decls: Record<string, string> }[] {
  const open = css.indexOf('{', css.indexOf(`@keyframes ${name} `));
  expect(css.indexOf(`@keyframes ${name} `), `@keyframes ${name}`).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let end = open;
  for (; end < css.length; end++) {
    if (css[end] === '{') depth++;
    if (css[end] === '}' && --depth === 0) break;
  }
  return [...css.slice(open + 1, end).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, stop, body]) => ({
    stop: stop!.trim(),
    decls: Object.fromEntries(body!.split(';').map((d) => d.split(':').map((s) => s.trim().replace(/\s+/g, ' '))).filter(([p, v]) => p && v)),
  }));
}

describe('Medal.astro: a small neon sign', () => {
  it('an aria-hidden, unfocusable svg: ribbon, ring, emblem and question mark; the state in data-state', async () => {
    for (const state of MEDAL_STATES) {
      const medal = (await parse({ id: 'konami', state })).querySelector('span.medal');
      expect(medal?.getAttribute('data-medal'), state).toBe('konami');
      expect(medal?.getAttribute('data-state'), state).toBe(state);
      expect(medal?.getAttribute('aria-hidden'), state).toBe('true');
      // the server never makes it flicker: a page load does not celebrate (the client sets data-pop on a live unlock)
      expect(medal?.hasAttribute('data-pop'), state).toBe(false);
      const svg = medal?.querySelector(':scope > svg');
      expect(svg?.getAttribute('focusable'), state).toBe('false');
      expect([...(svg?.children ?? [])].map((el) => el.classList[0]), state).toEqual(['medal__ribbon', 'medal__ring', 'medal__emblem', 'medal__q']);
      expect(svg?.querySelector('.medal__emblem')?.getAttribute('d'), state).toBe(MEDAL_EMBLEMS.konami);
      expect(svg?.querySelector('.medal__q')?.getAttribute('d'), state).toBe(MEDAL_QUESTION);
      // nothing to read or reach: no text, no title, no focus target
      expect(medal?.textContent?.trim(), state).toBe('');
      expect(medal?.querySelector('title, desc, text, a, button, [tabindex]'), state).toBeNull();
    }
    // every emblem renders under its own id; an unknown id fails the build rather than drawing an empty sign
    for (const [id, d] of Object.entries(MEDAL_EMBLEMS)) {
      expect((await parse({ id, state: 'unlocked' })).querySelector('.medal__emblem')?.getAttribute('d'), id).toBe(d);
    }
    await expect(render({ id: 'no-such-achievement', state: 'locked' })).rejects.toThrow(/no emblem/);
  });

  it('no colour in the markup and no colour literal in the styles; the light is on an unlocked sign only', async () => {
    for (const state of MEDAL_STATES) {
      const html = await render({ id: 'certificate-checked', state });
      expect(html, state).not.toMatch(/\s(?:fill|stroke|color|style)[\w-]*=/i);
    }
    expect(css.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? []).toEqual([]);
    // unlit: an outline in the quiet line colour
    expect(decls('.medal')?.get('color')).toBe('var(--hud-line)');
    expect(decls('.medal path')?.get('fill')).toBe('none');
    expect(decls('.medal path')?.get('stroke')).toBe('currentColor');
    // lit: every use of the achievements' cyan names the unlocked state
    const lit = rules.flatMap((r) => [...r.decls].filter(([, v]) => v.includes('--hl2')).map(() => r.selector));
    expect(lit.length).toBeGreaterThanOrEqual(2);
    for (const selector of lit) for (const s of splitSelectors(selector)) expect(s).toContain('[data-state="unlocked"]');
  });

  it('hidden: the "?" and no emblem; every other state the emblem and no "?"', () => {
    expect(decls('.medal[data-state="hidden"] .medal__emblem')?.get('display')).toBe('none');
    expect(decls('.medal:not([data-state="hidden"]) .medal__q')?.get('display')).toBe('none');
  });

  it('it flickers on only under [data-pop]: opacity only, once', () => {
    const animated = rules.filter((r) => [...r.decls.keys()].some((p) => p.startsWith('animation')));
    expect(animated.length).toBeGreaterThanOrEqual(4); // the flicker, two reduce paths, print
    for (const r of animated) for (const s of splitSelectors(r.selector)) expect(s, `${r.media ?? ''} ${r.selector}`).toContain('[data-pop]');
    expect(decls('.medal[data-pop]')?.get('animation')).toBe('medal-on var(--dur-medal) linear both');
    for (const stop of keyframeStops('medal-on')) expect(Object.keys(stop.decls)).toEqual(['opacity']);
    expect(css).not.toMatch(/\binfinite\b|\btransition\b/);
  });

  it('both reduce paths replace the flicker with one fade; paper has no animation', () => {
    const FADE = /^medal-fade var\(--dur-fade\) [\w(),.\s-]*both$/;
    expect(decls(':global(:root[data-motion="reduce"]) .medal[data-pop]')?.get('animation')).toMatch(FADE);
    expect(decls('.medal[data-pop]', '@media (prefers-reduced-motion: reduce)')?.get('animation')).toMatch(FADE);
    // the media rule has the flicker's specificity, so it comes after it
    expect(css.indexOf('@media (prefers-reduced-motion: reduce)')).toBeGreaterThan(css.indexOf('animation: medal-on'));
    expect(keyframeStops('medal-fade')).toEqual([{ stop: 'from', decls: { opacity: '0' } }]);
    // !important: the print rule must also beat the more specific :root[data-motion="reduce"] path
    expect(decls('.medal[data-pop]', '@media print')?.get('animation')).toBe('none !important');
  });

  it('forced colours draw the sign in CanvasText, after the state rules', () => {
    const FORCED = '@media (forced-colors: active)';
    expect(decls('.medal[data-state] path', FORCED)?.get('stroke')).toBe('CanvasText');
    expect(decls('.medal[data-state] svg', FORCED)?.get('filter')).toBe('none');
    expect(css.indexOf(FORCED)).toBeGreaterThan(css.lastIndexOf('[data-state="unlocked"]'));
  });
});
