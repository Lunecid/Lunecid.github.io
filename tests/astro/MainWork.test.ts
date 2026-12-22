import { describe, expect, it } from 'vitest';
import MainWork from '../../src/components/museum/MainWork.astro';
import map from '../../src/assets/projects/school-zone-blindspots/risk-heatmap.webp';
import { renderAstro } from './helpers';

const props = { href: '/data/projects/school-zone-blindspots/', title: '사각지대를 예측하다', picture: { src: map, alt: '히트맵' }, lines: ['2025 · 4인 팀', '예측한 지점', '내 역할'], sizes: '58vw' };

describe('MainWork.astro', () => {
  it('hangs the picture in a frame with its label after it; one link, by the title', async () => {
    const html = await renderAstro(MainWork, { props: { ...props, award: '최우수상(부산광역시장상)' } });
    expect(html).toMatch(/<span class="frame"[^>]*><picture[\s\S]*<\/picture><\/span>\s*<div class="label"/);
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).toMatch(/<h3[^>]*><a class="mainwork__link" href="\/data\/projects\/school-zone-blindspots\/"[^>]*>사각지대를 예측하다<\/a><\/h3>/);
    expect([...html.matchAll(/<p[^>]*>([^<]*)<\/p>/g)].map((m) => m[1])).toEqual([...props.lines, '최우수상(부산광역시장상)']);
    expect(html).toMatch(/<p class="ach"[^>]*>최우수상/);
  });

  it("is the page's first picture: it loads at once, at high priority", async () => {
    const html = await renderAstro(MainWork, { props });
    expect(html).toMatch(/<img[^>]*alt="히트맵"[^>]*loading="eager"[^>]*fetchpriority="high"/);
    expect(html).not.toContain('class="ach"');
  });
});
