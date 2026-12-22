import { describe, expect, it } from 'vitest';
import HudNav from '../../src/components/hud/HudNav.astro';
import { readSource, renderAstro } from './helpers';

const KO = {
  lang: 'ko',
  variant: 'game',
  altLangHref: '/en/game/research/',
  cvHref: '/cv/seongeun-baek-resume-ko.pdf',
  cvLabel: '이력서 (PDF)',
  bgmAvailable: false,
  base: '/research/',
} as const;

function firstTag(html: string, pattern: RegExp): string {
  const match = html.match(pattern);
  if (!match) throw new Error(`no tag matches ${pattern}`);
  return match[0];
}

function sectionHrefs(html: string): string[] {
  return [...(html.match(/<ul class="hud-nav__list"[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/<a href="([^"]+)"/g)].map((m) => m[1] ?? '');
}

describe('HudNav.astro', () => {
  it('renders 4 localized section links in a labelled nav', async () => {
    const ko = await renderAstro(HudNav, { props: KO });
    expect(firstTag(ko, /<nav[^>]*id="hud-menu"[^>]*>/)).toContain('aria-label="주 메뉴"');
    expect(sectionHrefs(ko)).toEqual(['/game/research/', '/game/projects/', '/game/records/', '/game/player-log/']);
    for (const label of ['연구', '프로젝트', '기록', '플레이 로그']) expect(ko).toContain(label);

    const en = await renderAstro(HudNav, {
      props: { ...KO, lang: 'en', altLangHref: '/game/research/', cvHref: '/cv/seongeun-baek-resume-en.pdf' },
      url: '/en/game/research/',
    });
    expect(firstTag(en, /<nav[^>]*id="hud-menu"[^>]*>/)).toContain('aria-label="Main navigation"');
    expect(sectionHrefs(en)).toEqual(['/en/game/research/', '/en/game/projects/', '/en/game/records/', '/en/game/player-log/']);
    for (const label of ['Research', 'Projects', 'Records', 'Player Log']) expect(en).toContain(label);
    expect(firstTag(en, /<a [^>]*class="hud-nav__brand"[^>]*>/)).toContain('href="/en/game/"');
  });

  it("aria-current is 'page' on the section index and 'true' inside it", async () => {
    const index = await renderAstro(HudNav, { props: { ...KO, current: 'projects', exact: true } });
    expect(firstTag(index, /<a href="\/game\/projects\/"[^>]*>/)).toContain('aria-current="page"');
    expect(firstTag(index, /<a href="\/game\/research\/"[^>]*>/)).not.toContain('aria-current');

    const inner = await renderAstro(HudNav, { props: { ...KO, current: 'projects' } });
    expect(firstTag(inner, /<a href="\/game\/projects\/"[^>]*>/)).toContain('aria-current="true"');

    const none = await renderAstro(HudNav, { props: KO });
    expect(none).not.toContain('aria-current');
  });

  it('language link has hreflang and the given altLangHref, hidden when null', async () => {
    const html = await renderAstro(HudNav, { props: KO });
    const links = html.match(/<a [^>]*hreflang="en"[^>]*>/g) ?? [];
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const tag of links) {
      expect(tag).toContain('href="/en/game/research/"');
      expect(tag).toContain('lang="en"');
    }
    const hidden = await renderAstro(HudNav, { props: { ...KO, altLangHref: null } });
    expect(hidden).not.toContain('hreflang');
    expect(hidden).not.toContain('hud-nav__lang');
  });

  it('the CV link says which document it opens (its visible word is part of its name) and downloads it', async () => {
    const html = await renderAstro(HudNav, { props: KO });
    const link = firstTag(html, /<a [^>]*class="hud-nav__cv"[^>]*>/);
    expect(link).toContain('href="/cv/seongeun-baek-resume-ko.pdf"');
    expect(link).toContain('title="이력서 (PDF)"');
    expect(link).toMatch(/\bdownload\b/);
    expect(html).toMatch(/class="hud-nav__cv"[^>]*><span[^>]*>이력서<\/span><span class="sr-only"[^>]*> \(PDF\)<\/span><\/a>/);
    const academic = await renderAstro(HudNav, { props: { ...KO, cvHref: '/cv/seongeun-baek-cv-academic.pdf', cvLabel: 'Academic CV (PDF)' } });
    expect(firstTag(academic, /<a [^>]*class="hud-nav__cv"[^>]*>/)).toContain('title="Academic CV (PDF)"');
    // the bar says "CV", as long a word as 이력서, so the menu stays where it is on every page: the first word is in the link's name
    expect(academic).toMatch(/class="hud-nav__cv"[^>]*><span[^>]*><span class="sr-only"[^>]*>Academic <\/span>CV<\/span><span class="sr-only"[^>]*> \(PDF\)<\/span></);
  });

  it('menu button controls #hud-menu with aria-expanded=false', async () => {
    const html = await renderAstro(HudNav, { props: KO });
    const button = firstTag(html, /<button[^>]*data-nav-toggle[^>]*>/);
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-expanded="false"');
    expect(button).toContain('aria-controls="hud-menu"');
    expect(html).toMatch(/<button[^>]*data-nav-toggle[^>]*>\s*메뉴\s*<\/button>/);
    expect(html).toMatch(/<nav[^>]*id="hud-menu"/);
  });

  it('BGM button (server markup + script, P1-9b) rendered only when bgmAvailable', async () => {
    const withBgm = await renderAstro(HudNav, { props: { ...KO, bgmAvailable: true } });
    expect(withBgm).not.toContain('<astro-island'); // P-03: no React island for the BGM button
    expect(withBgm.match(/data-bgm-toggle/g)).toHaveLength(1);
    expect(firstTag(withBgm, /<button[^>]*class="bgm"[^>]*>/)).toContain('aria-pressed="false"');
    expect(firstTag(withBgm, /<button[^>]*class="bgm"[^>]*>/)).toContain('data-src="/audio/bgm/');

    const without = await renderAstro(HudNav, { props: KO });
    expect(without).not.toContain('<astro-island');
    expect(without).not.toContain('class="bgm"');
    expect(without).not.toContain('data-bgm-toggle');
  });

  it('mobile panel is hidden only under html.js', async () => {
    const source = readSource('src/components/hud/HudNav.astro');
    expect(source).toMatch(/:global\(html\.js\)[^{]*hud-nav__panel[^{]*\{[^}]*display:\s*none/);
    // never hidden unconditionally: without JS the menu stays reachable (Review Focus 5)
    expect(source).not.toMatch(/(^|\n)\s*\.hud-nav__panel\s*\{[^}]*display:\s*none/);
    const html = await renderAstro(HudNav, { props: KO });
    expect(html).not.toMatch(/<style[^>]*>[^<]*hud-nav__panel/);
  });

  it('the links are the words of the nav, no numbers or brackets beside them; the items come from the version (no Player Log on the general one)', async () => {
    const list = (await renderAstro(HudNav, { props: KO })).match(/<ul class="hud-nav__list"[\s\S]*?<\/ul>/)?.[0] ?? '';
    expect([...list.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((m) => m[1])).toEqual(['연구', '프로젝트', '기록', '플레이 로그']);
    const data = await renderAstro(HudNav, { props: { ...KO, variant: 'data' } });
    expect(sectionHrefs(data)).toEqual(['/data/research/', '/data/projects/', '/data/records/']);
    expect(data).not.toContain('플레이 로그');
  });

  it('on the home the bar lies on the title screen under a veil: marked for the script, solid again without it and while the menu is open', async () => {
    expect(firstTag(await renderAstro(HudNav, { props: { ...KO, over: true } }), /<header[^>]*>/)).toMatch(/ data-over(="")?[ >]/);
    expect(firstTag(await renderAstro(HudNav, { props: KO }), /<header[^>]*>/)).not.toContain('data-over');
    const css = readSource('src/components/hud/HudNav.astro');
    // the bar loses its ground only where the script can give it back (html.js), never while the panel is open
    const over = String.raw`:global\(html\.js\) \.hud-nav\[data-over\]:not\(\[data-ground="true"\], \[data-open="true"\]\)`;
    expect(css).toMatch(new RegExp(String.raw`${over} \{ background: none;`));
    // the veil ends in nothing below the bar: an edge would cross the picture
    expect(css).toMatch(new RegExp(String.raw`${over}::before \{[^}]*inset: 0 0 -1\.75rem; background: linear-gradient\(var\(--gp-veil-2\), var\(--gp-veil-1\) 60%, var\(--gp-veil-0\)\);`));
    expect(css).toMatch(/:global\(html:not\(\.js\)\) \.hud-nav \{ position: relative; margin-bottom: 0; \}/);
    expect(css).toContain("initBarGround('[data-hud-nav][data-over]')");
  });

  it('the current part is underlined as well as yellow, and every link of the bar is a full tap target', () => {
    const css = readSource('src/components/hud/HudNav.astro');
    expect(css).toMatch(/\.hud-nav__list a\[aria-current\] \{ color: var\(--accent-deep\); text-decoration: underline;/);
    expect(css).toMatch(/\.hud-nav__list a, \.hud-nav__lang a, \.hud-nav__cv \{[^}]*min-width: var\(--tap\);\s*min-height: var\(--tap\);/);
    expect(css).toMatch(/\.hud-nav__toggle \{[^}]*min-height: var\(--tap\);/);
  });

  it('§5.5: the switch appears once in the bar and once in the panel, and not without a base', async () => {
    const html = await renderAstro(HudNav, { props: KO });
    expect(html.match(/class="variant-switch variant-switch--bar"/g)).toHaveLength(1);
    expect(html.match(/class="variant-switch variant-switch--panel"/g)).toHaveLength(1);
    expect(html.indexOf('variant-switch--panel')).toBeGreaterThan(html.indexOf('id="hud-menu"'));
    expect(html.indexOf('variant-switch--bar')).toBeGreaterThan(html.indexOf('hud-nav__tools'));
    expect(await renderAstro(HudNav, { props: { ...KO, base: null } })).not.toContain('variant-switch');
    expect(firstTag(html, /<a [^>]*class="hud-nav__brand"[^>]*>/)).toContain('href="/game/"');
  });
});
