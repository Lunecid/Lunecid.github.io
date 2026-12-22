import { describe, expect, it } from 'vitest';
import BaseLayout from '../../src/layouts/BaseLayout.astro';
import DataLayout from '../../src/layouts/DataLayout.astro';
import { FONT_URL, MUSEUM_FAMILY, SANS_FAMILY } from '../../src/lib/fonts';
import { HEAD_INIT_SCRIPT } from '../../src/lib/head-init';
import { VIEWER_QUEUE_SCRIPT } from '../../src/lib/viewer-queue';
import { renderAstro, type AstroComponent } from './helpers';

const props = { lang: 'ko', variant: 'data', title: '기록·이력서 · 백성은', description: '설명', page: 'records', section: 'records', sectionIndex: true } as const;
const render = (component: AstroComponent): Promise<string> =>
  renderAstro(component, { props, slots: { default: '<p id="probe">본문</p>' }, url: '/data/records/' });
const headOf = (html: string): string => html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? '';
/** meta, link and title tags of a head, fonts and scripts left out, in order. */
const metaTags = (head: string): string[] =>
  head
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<link rel="preload"[^>]*>/g, '')
    .replace(/<link rel="stylesheet"[^>]*>/g, '') // DataLayout's own data sheet (tested below)
    .match(/<title>[^<]*<\/title>|<(?:meta|link)\b[^>]*>/g) ?? [];

describe('DataLayout.astro', () => {
  it('marks the page as the general version and carries no game module', async () => {
    const html = await render(DataLayout);
    const open = html.match(/<html[^>]*>/)?.[0] ?? '';
    for (const attr of ['lang="ko"', 'data-variant="data"', 'data-page="records"', 'data-section="records"', 'data-motion="full"']) expect(open).toContain(attr);
    expect(open).not.toContain('data-sfx');
    expect(html).not.toMatch(/data-achievement-host|class="ach-toast|class="bgm"/);
    expect(html).toMatch(/<a class="skip-link" href="#main">/);
    expect(html).toMatch(/<main id="main" tabindex="-1"><p id="probe">본문<\/p><\/main>/);
    expect(html).toMatch(/<footer class="data-footer"/);
  });

  it('runs the init script first, right after <meta charset>', async () => {
    const head = headOf(await render(DataLayout));
    expect(head.trimStart().startsWith('<meta charset="utf-8">')).toBe(true);
    const scripts = [...head.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(scripts[0]).toBe(HEAD_INIT_SCRIPT);
    expect(scripts[1]).toBe(VIEWER_QUEUE_SCRIPT);
  });

  it('declares the sans and the museum\'s heading face, both preloaded, and no other', async () => {
    const head = headOf(await render(DataLayout));
    expect([...new Set([...head.matchAll(/@font-face\{font-family:"([^"]+)"/g)].map((m) => m[1]))]).toEqual([SANS_FAMILY, MUSEUM_FAMILY]);
    expect([...head.matchAll(/<link rel="preload" href="([^"]+)" as="font" type="font\/woff2" crossorigin>/g)].map((m) => m[1])).toEqual([FONT_URL.sans, FONT_URL.museum]);
  });

  it('on the home the bar lies on the first room\'s wall, elsewhere on the page\'s own ground', async () => {
    const home = await renderAstro(DataLayout, { props: { ...props, page: 'home', section: undefined, sectionIndex: undefined }, slots: { default: '<p>본문</p>' }, url: '/data/' });
    expect(home.match(/<header class="data-nav"[^>]*>/)?.[0]).toContain('data-over');
    expect((await render(DataLayout)).match(/<header class="data-nav"[^>]*>/)?.[0]).not.toContain('data-over');
  });

  it('has the same meta, title, canonical, hreflang, Open Graph and icon tags as BaseLayout for the same page', async () => {
    const [data, base] = await Promise.all([render(DataLayout), render(BaseLayout)]);
    expect(metaTags(headOf(data))).toEqual(metaTags(headOf(base)));
  });

  // Named change (GP-2): BaseLayout links its own game palette sheet, never the data sheet.
  it('links its one shared data stylesheet in <head>; BaseLayout links only the game sheet', async () => {
    const [data, base] = await Promise.all([render(DataLayout), render(BaseLayout)]);
    expect(headOf(data).match(/<link rel="stylesheet"[^>]*>/g)).toHaveLength(1);
    expect(headOf(base).match(/<link rel="stylesheet"[^>]*>/g)).toHaveLength(1);
    expect(headOf(base)).not.toMatch(/data-site/);
  });
});
