import { describe, expect, it } from 'vitest';
import PageHeadData from '../../src/components/data/PageHeadData.astro';
import { t } from '../../src/i18n/utils';
import { renderAstro } from './helpers';

const GUIDE = ['작업 7점', '2023 — 2026', '마지막 업데이트 2026.11.28'];
const head = (props: Record<string, unknown>, url = '/data/projects/') => renderAstro(PageHeadData, { props: { guide: GUIDE, ...props }, url });
/** The label block's plate: its attributes and its lines. */
function plate(html: string): { attrs: string; lines: string[] } {
  const match = /<ul class="ed-tblock__meta" role="list"([^>]*)>([\s\S]*?)<\/ul>/.exec(html);
  return { attrs: match?.[1] ?? '', lines: [...(match?.[2] ?? '').matchAll(/<li[^>]*>([^<]*)<\/li>/g)].map((m) => m[1] ?? '') };
}

describe('PageHeadData.astro (DS-3)', () => {
  // Named change (owner 2026-11-28, the general version reads like a museum guide): the label block's second line is
  // the guide plate (a list of real text, read aloud), where an aria-hidden job line printed the page's address and the last update.
  // Named change (owner 2026-12-22): an index page's English word stands in white on the red paint, as the home hero's
  // job title, with one yellow cell; the accent line is the case studies' only, and the projects mosaic is gone.
  it('an index page: caption, the guide plate (its lines, read aloud, no address), the aria-hidden English word on the paint, one h1 with its id, the lead', async () => {
    const html = await head({ painted: true, caption: '포트폴리오', title: '프로젝트', display: t('en', 'projects.title'), intro: '소개 문장입니다.' });
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1 id="page-head-title" class="ed-phead__title"[^>]*>프로젝트<\/h1>/);
    expect(html).toMatch(/<div class="ed-tblock"[^>]*>\s*<p class="ed-label"[^>]*>포트폴리오<\/p>\s*<ul class="ed-tblock__meta" role="list"/);
    expect(plate(html).lines).toEqual(GUIDE);
    expect(plate(html).attrs).not.toContain('aria-hidden');
    expect(html.match(/ed-tblock__meta/g)).toHaveLength(1);
    expect(html).not.toMatch(/LUNECID|GITHUB\.IO/i);
    // the word is text on paint (data-paint-text: its frame in forced colours, its ink on paper); the cell beside it is paint only
    expect(html).toMatch(/<div class="ed-phead__word"[^>]*>\s*<p class="ed-display" aria-hidden="true" lang="en" data-display data-paint-text[^>]*>Projects<\/p>\s*<span class="ed-mc ed-mc--word" aria-hidden="true"[^>]*><i class="ed-mc__y"[^>]*><\/i><\/span>\s*<\/div>/);
    expect(html).toMatch(/<p class="ed-phead__lead"[^>]*>소개 문장입니다\.<\/p>/);
    // order: label block, the painted word, h1, lead; no other paint
    const order = ['ed-tblock', 'ed-display', 'ed-mc--word', 'ed-phead__title', 'ed-phead__lead'].map((c) => html.indexOf(c));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html.match(/ed-mc--/g)).toHaveLength(1);
    expect(html).not.toMatch(/data-serif|hud-/);
  });

  it('the English word comes from the English title on Korean pages; the English page has one title, so its h1 is the painted word (never a second, silent copy)', async () => {
    const ko = await head({ painted: true, caption: '포트폴리오', title: '기록·이력서', display: t('en', 'records.title') }, '/data/records/');
    expect(ko).toMatch(/<p class="ed-display" aria-hidden="true" lang="en" data-display data-paint-text[^>]*>Records &amp; CV<\/p>/);
    expect(ko).not.toContain('ed-phead__lead');
    const guide = ['Education 2 · Awards 3', 'Documents 3', 'Last updated Nov 28, 2026'];
    const en = await head({ painted: true, caption: 'Portfolio', title: 'Records & CV', display: t('en', 'records.title'), guide }, '/en/data/records/');
    expect(plate(en).lines).toEqual(guide);
    expect(en.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(en).toMatch(/<div class="ed-phead__word"[^>]*>\s*<h1 id="page-head-title" class="ed-display" data-display data-paint-text[^>]*>Records &amp; CV<\/h1>\s*<span class="ed-mc ed-mc--word"/);
    expect(en.match(/Records &amp; CV/gi)).toHaveLength(1);
    // the capitals are the stylesheet's: the same words in another case are still one title, in the title's own case
    const cased = await head({ painted: true, caption: 'Portfolio', title: 'Records & CV', display: 'RECORDS & CV' }, '/en/data/records/');
    expect(cased).toMatch(/<h1[^>]*>Records &amp; CV<\/h1>/);
    expect(cased.match(/Records &amp; CV/gi)).toHaveLength(1);
  });

  it("a case study: its own h1 id and the work's wall label (period, organisation, award) as the plate; no lines, no plate", async () => {
    const guide = ['2025.05 – 2025.07', '부산광역시', '최우수상'];
    const html = await head({ caption: '프로젝트', title: '사각지대를 예측하다', display: 'Predicting the Blind Spots', titleId: 'pd-title', guide }, '/data/projects/school-zone-blindspots/');
    expect(html).toMatch(/<h1 id="pd-title" class="ed-phead__title"[^>]*>사각지대를 예측하다<\/h1>/);
    // not painted: the accent line, then the English title as plain display type over the h1
    expect(html).toMatch(/<span class="ed-mc ed-mc--aline" aria-hidden="true"[^>]*><i class="ed-mc__r"[^>]*><\/i><i class="ed-mc__y"[^>]*><\/i><\/span>\s*<p class="ed-display" aria-hidden="true" lang="en" data-display(?![^>]*data-paint-text)[^>]*>Predicting the Blind Spots<\/p>\s*<h1/);
    expect(html).not.toMatch(/ed-phead__word|ed-mc--word/);
    expect(plate(html).lines).toEqual(guide);
    expect(html).not.toMatch(/school-zone-blindspots|LUNECID/);
    const en = await head({ caption: 'Project', title: 'Predicting the Blind Spots', display: 'Predicting the Blind Spots', titleId: 'pd-title', guide }, '/en/data/projects/school-zone-blindspots/');
    expect(en).toMatch(/<span class="ed-mc ed-mc--aline"[\s\S]*?<\/span>\s*<h1 id="pd-title" class="ed-display" data-display(?![^>]*data-paint-text)[^>]*>Predicting the Blind Spots<\/h1>/);
    expect(en.match(/Predicting the Blind Spots/g)).toHaveLength(1);
    const bare = await head({ caption: '프로젝트', title: '제목', display: 'Title', guide: [] });
    expect(bare).not.toContain('ed-tblock__meta');
    expect(bare).toMatch(/<div class="ed-tblock"[^>]*>\s*<p class="ed-label"[^>]*>프로젝트<\/p>\s*<\/div>/);
  });
});
