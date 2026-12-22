import { describe, expect, it } from 'vitest';
import Cover from '../../src/components/game/Cover.astro';
import figure from '../../src/assets/projects/kbo-attendance/slump-attendance.webp';
import photo from '../../src/assets/projects/kickick-park/parking-stand-detection.webp';
import type { LibraryWork } from '../../src/lib/library';
import { renderAstro } from './helpers';

type CoverWork = LibraryWork & { picture: NonNullable<LibraryWork['picture']> };
const NBSP = '\u00a0';
const work = (overrides: Partial<CoverWork> = {}): CoverWork => ({
  id: 'kickick-park', kind: 'project', title: '킥킥파크', from: `2024${NBSP}· 멀티캠퍼스`, year: '2024', line: '한 줄', part: null, href: '/game/projects/kickick-park/',
  picture: { src: photo, alt: '반납 사진', fit: 'cover' }, tagKeys: ['cv'], tags: ['컴퓨터 비전'], feat: { text: '최우수상 · 멀티캠퍼스', icon: 'cup' }, prize: '최우수상', role: null, rows: [], pdf: null,
  ...overrides,
});
const cover = (overrides: Partial<CoverWork> = {}, priority?: boolean): Promise<string> =>
  renderAstro(Cover, { props: { work: work(overrides), sizes: '25vw', ...(priority === undefined ? {} : { priority }) } });
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe('Cover.astro', () => {
  it('is one link, by the title, over the whole cover; the picture keeps its alt text', async () => {
    const html = await cover();
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).toMatch(/<h3 class="t4"[^>]*><a class="cover__link" href="\/game\/projects\/kickick-park\/"[^>]*><span[^>]*>킥킥파크<\/span>/);
    expect(html).toMatch(/<img[^>]*alt="반납 사진"/);
  });

  it('a photograph fills the panel, a figure stays whole', async () => {
    expect(await cover()).toMatch(/class="cover__pic cover__pic--fill"/);
    expect(await cover({ picture: { src: figure, alt: '점 그래프', fit: 'contain' } })).toMatch(/<span class="cover__pic"/);
  });

  it('says nothing twice: the quiet line leaves out what the feat names, as a whole word only', async () => {
    expect(words(await cover())).toBe('킥킥파크 2024 최우수상 · 멀티캠퍼스');
    const city = await cover({ from: `2025${NBSP}· 부산광역시`, feat: { text: '최우수상(부산광역시장상)', icon: 'cup' } });
    expect(words(city)).toBe('킥킥파크 2025 · 부산광역시 최우수상(부산광역시장상)');
    const talk = await cover({ from: `IEEE${NBSP}CoG${NBSP}2026${NBSP}· oral${NBSP}presentation`, feat: { text: 'IEEE CoG 2026 oral presentation', icon: 'mic' } });
    expect(words(talk)).toBe('킥킥파크 IEEE CoG 2026 oral presentation');
  });

  it('what is left of the quiet line starts with a capital, and a date in it never breaks', async () => {
    const html = await cover({ from: `ACM${NBSP}SAC${NBSP}2027${NBSP}· oral presentation (upcoming)`, feat: { text: 'ACM SAC 2027 regular paper, accepted', icon: 'book' } });
    expect(words(html)).toContain('Oral presentation (upcoming)');
    expect(await cover({ from: 'Pusan National University · approved Dec 18, 2026', feat: null })).toContain(`approved${NBSP}Dec${NBSP}18,${NBSP}2026`);
  });

  it('a title turns after its colon', async () => {
    expect(await cover({ title: '석사 학위논문: 교전 가치의 정의와 예측' })).toMatch(/<span[^>]*>석사 학위논문:<\/span> <span[^>]*>교전 가치의 정의와 예측<\/span>/);
  });

  it("only the page's first picture loads at once", async () => {
    expect(await cover({}, true)).toMatch(/<img[^>]*loading="eager"[^>]*fetchpriority="high"/);
    const later = await cover();
    expect(later).toMatch(/<img[^>]*loading="lazy"/);
    expect(later).not.toContain('fetchpriority="high"');
  });
});
