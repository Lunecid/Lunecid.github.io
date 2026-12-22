import { describe, expect, it } from 'vitest';
import { EN_404_SCRIPT } from '../../src/lib/en-404';
import NotFound from '../../src/pages/404.astro';
import { renderAstro } from './helpers';

const render = () => renderAstro(NotFound, { url: '/404.html' });

describe('404', () => {
  it('stands outside both versions: neutral, noindex, no canonical or hreflang link, no game module', async () => {
    const html = await render();
    const root = html.match(/<html[^>]*>/)?.[0] ?? '';
    expect(root).toContain('data-variant="neutral"');
    expect(root).toContain('data-page="not-found"');
    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toMatch(/<link rel="alternate"/);
    expect(html).toContain('<meta property="og:image" content="https://lunecid.github.io/og/home.jpg"');
    expect(html).toMatch(/<title>페이지를 찾을 수 없습니다 · 백성은<\/title>/);
    for (const absent of ['hud-nav', 'class="crt"', 'astro-island', 'visit-404', 'GAME OVER', 'CONTINUE?', 'emitTrigger', 'mailto:']) expect(html, absent).not.toContain(absent);
  });

  it('an empty frame without a word, and its label: the title, one sentence, both versions as equal buttons', async () => {
    const html = await render();
    const frame = html.slice(html.indexOf('class="nf__work'), html.indexOf('class="nf__label"'));
    expect(frame).toMatch(/^class="nf__work lamp" aria-hidden="true"/);
    expect(frame.replace(/<[^>]*>/g, '').replace(/^[^>]*>|<.*$/gs, '').trim()).toBe('');
    // the last three words never part: a narrow label breaks the title before them
    expect(html).toMatch(/<h1 id="nf-title" data-nf-title[^>]*>페이지를 찾을\u00a0수\u00a0없습니다\.<\/h1>/);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<p data-nf-message[^>]*>[^<]+\.<\/p>/);
    const ways = [...html.matchAll(/<a href="([^"]+)" data-nf-home="(\w+)" class="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => m.slice(1));
    expect(ways).toEqual([
      ['/game/', 'game', 'btn btn--line', '게임 버전 홈'],
      ['/data/', 'data', 'btn btn--line', '일반 버전 홈'],
    ]);
  });

  it('carries every hook the English script looks for once, and the script stands behind them', async () => {
    const html = await render();
    const before = html.slice(0, html.indexOf(EN_404_SCRIPT));
    expect(before.length).toBeLessThan(html.length);
    const hooks = [
      'class="skip-link"', 'data-nf-title', 'data-nf-message', 'data-nf-home="game"', 'data-nf-home="data"', 'data-nt-brand', 'data-nt-lang', 'class="nt-footer__nav"',
      ...['stats', 'privacy', 'credits', 'chooser'].map((key) => `data-nt-footer-link="${key}"`), 'data-year="',
    ];
    for (const hook of hooks) expect(before.split(hook).length - 1, hook).toBe(1);
    expect(html).toMatch(/<a href="\/en\/" hreflang="en" lang="en" data-nt-lang/);
  });
});
