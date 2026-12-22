import { describe, expect, it } from 'vitest';
import DataNav from '../../src/components/data/DataNav.astro';
import { DOCUMENTS } from '../../src/config';
import { t } from '../../src/i18n/utils';
import { dataVariant } from '../../src/variants/data';
import { readSource, renderAstro } from './helpers';

const cvKo = { cvHref: DOCUMENTS[dataVariant.documents.resume.ko], cvLabel: t('ko', 'nav.cvResume') };
const listHrefs = (html: string): string[] =>
  [...(html.match(/<ul class="data-nav__list"[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/href="([^"]+)"/g)].map((m) => m[1] ?? '');

describe('DataNav.astro', () => {
  it('the name in the museum\'s serif (home), the three rooms by their words, no player log', async () => {
    const ko = await renderAstro(DataNav, { props: { lang: 'ko', current: 'records', exact: true, altLangHref: '/en/data/records/', ...cvKo }, url: '/data/records/' });
    expect(ko).toMatch(/<a class="data-nav__brand" href="\/data\/"/);
    // The accessible name is the sr-only '백성은 홈' once, not the name twice; the visible name is part of it (WCAG 2.5.3).
    expect(ko).toMatch(/<span aria-hidden="true" data-serif[^>]*>백성은<\/span><span class="sr-only"[^>]*>백성은 홈<\/span>/);
    expect(listHrefs(ko)).toEqual(['/data/research/', '/data/projects/', '/data/records/']);
    expect(ko).toMatch(/<a href="\/data\/records\/" aria-current="page"/);
    const list = ko.match(/<ul class="data-nav__list"[\s\S]*?<\/ul>/)?.[0] ?? '';
    expect([...list.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((m) => m[1])).toEqual(['연구', '프로젝트', '기록']);
    expect(ko).not.toMatch(/player-log|플레이 로그|\[SB\]|GAME DATA ANALYST|hud-nav/);
    const en = await renderAstro(DataNav, { props: { lang: 'en', altLangHref: '/data/', cvHref: DOCUMENTS[dataVariant.documents.resume.en], cvLabel: t('en', 'nav.cvResume') }, url: '/en/data/' });
    expect(en).toMatch(/<a class="data-nav__brand" href="\/en\/data\/"/);
    expect(listHrefs(en)).toEqual(['/en/data/research/', '/en/data/projects/', '/en/data/records/']);
  });

  it('language switch in the bar and in the panel, the version switch in both, the CV link, the menu toggle', async () => {
    const ko = await renderAstro(DataNav, { props: { lang: 'ko', altLangHref: '/en/data/records/', ...cvKo }, url: '/data/records/' });
    expect(ko.match(/<a href="\/en\/data\/records\/" hreflang="en" lang="en"/g)).toHaveLength(2);
    expect(ko.match(/data-switch-variant="game"/g)).toHaveLength(2);
    expect(ko).toMatch(new RegExp(`<a class="data-nav__cv[^"]*" href="${cvKo.cvHref}" title="이력서 \\(PDF\\)" download`));
    expect(ko).toMatch(/<button class="data-nav__toggle" type="button" aria-expanded="false" aria-controls="data-menu" data-nav-toggle/);
    expect(ko).toMatch(/<nav id="data-menu" class="data-nav__panel" aria-label="주 메뉴"/);
  });

  it('the current room carries aria-current and stands on a yellow bar; with forced colours it is underlined', async () => {
    const html = await renderAstro(DataNav, { props: { lang: 'ko', current: 'projects', altLangHref: '/en/data/projects/', ...cvKo }, url: '/data/projects/school-zone-blindspots/' });
    expect(html.match(/aria-current=/g)).toHaveLength(1);
    expect(html).toMatch(/<a href="\/data\/projects\/" aria-current="true"/);
    const css = readSource('src/components/data/DataNav.astro');
    expect(css).toMatch(/\.data-nav__list a\[aria-current\] \{ background: linear-gradient\(var\(--ed-yellow\), var\(--ed-yellow\)\)/);
    expect(css).toMatch(/@media \(forced-colors: active\) \{\s*\.data-nav__list a\[aria-current\] \{ text-decoration: underline;/);
  });

  it('on the home the bar lies on the first room\'s wall; without JavaScript it is an ordinary solid bar', async () => {
    const home = await renderAstro(DataNav, { props: { lang: 'ko', altLangHref: '/en/data/', ...cvKo, over: true }, url: '/data/' });
    expect(home.match(/<header[^>]*>/)?.[0]).toMatch(/ data-over(="")?[ >]/);
    const css = readSource('src/components/data/DataNav.astro');
    expect(css).toMatch(/:global\(html\.js\) \.data-nav\[data-over\]:not\(\[data-ground="true"\], \[data-open="true"\]\) \{ background: none;/);
    expect(css).toMatch(/:global\(html:not\(\.js\)\) \.data-nav \{ position: relative; margin-bottom: 0; \}/);
  });

  it('no language switch when the page has no other-language twin', async () => {
    const html = await renderAstro(DataNav, { props: { lang: 'ko', altLangHref: null, ...cvKo }, url: '/data/' });
    expect(html).not.toMatch(/hreflang=/);
  });
});
