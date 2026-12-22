import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import AwardList from '../../src/components/records/AwardList.astro';
import { awardSchema } from '../../src/content/schemas';
import { parseYamlList } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import type { Certificate } from '../../src/lib/certificates';
import { awardItems } from '../../src/lib/records';
import type { CertificateId } from '../../src/types';
import { renderAstro } from './helpers';

const IDS: CertificateId[] = ['busan-mayor-award', 'cds-encouragement-award', 'multicampus-grand-award'];
// the CDS prize has no project here, whatever the file says
const prizes = parseYamlList(readFileSync('src/data/awards.yaml', 'utf8'))
  .map((item) => awardSchema.parse(item))
  .map((award) => (award.id === 'cds-encouragement-award' ? { ...award, project: null } : award));
const certificate = (id: CertificateId): Certificate => ({ id, src: `/${id}.webp`, fullSrc: `/${id}.webp`, srcSet: `/${id}-640.webp 640w`, sizes: '88vw', width: 1280, height: 1810, alt: `the picture of ${id}`, caption: `the caption of ${id}` });
const certificates = Object.fromEntries(IDS.map((id) => [id, certificate(id)]));
const render = (lang: Lang, pictures: Partial<Record<CertificateId, Certificate>> = certificates) =>
  renderAstro(AwardList, { props: { lang, awards: awardItems(IDS.map((ref) => ({ ref })), prizes, { lang, variant: 'game' }, {}), certificates: pictures } });
const rowOf = (html: string, id: CertificateId): string => html.split('<li').find((row) => row.includes(`data-award="${id}"`)) ?? '';
/** The words as they are read: no tags, and the characters that only hold a line together as plain ones. */
const read = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\u2060/g, '').replace(/\u00a0|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

describe('AwardList.astro', () => {
  it('each prize in the order of the résumé: its day, its name, the contest and who gave it', async () => {
    const html = await render('ko');
    expect([...html.matchAll(/data-award="([^"]+)"/g)].map((m) => m[1])).toEqual(IDS);
    const busan = rowOf(html, 'busan-mayor-award');
    expect(busan).toMatch(/<time datetime="2025-07-11"[^>]*>2025\.07\.11<\/time>/);
    expect(busan).toMatch(/<h3[^>]*>최우수상\(부산광역시장상\)<\/h3>/);
    expect(read(busan)).toContain('2025 Big Data 활용 대회 · 빅데이터 분석 부문 부산광역시');
    expect(read(rowOf(html, 'cds-encouragement-award'))).toContain('장려상 제5회 CDS빅데이터 경진대회 한국연구재단 주최 · CDS빅데이터 대학연합 주관');
  });

  it('상장 보기 opens the certificate in the viewer; without JavaScript it is a link to the picture', async () => {
    const html = await render('ko');
    const links = [...html.matchAll(/<a\b[^>]*data-cert-id="([^"]+)"[^>]*>/g)];
    expect(links.map((m) => m[1])).toEqual(IDS);
    for (const [tag, id] of links) {
      expect(tag).toContain(`href="/${id}.webp"`);
      expect(tag).toContain('aria-haspopup="dialog"');
      expect(tag).toContain('data-viewer="certificates"');
      expect(tag).toContain(`data-viewer-caption="the caption of ${id}"`);
      expect(tag).toContain(`data-viewer-alt="the picture of ${id}"`);
    }
    expect(html).not.toContain('↗'); // it stays on the page
  });

  it("the links' names say which contest they belong to", async () => {
    const html = await render('ko');
    const names = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => read(m[1]!));
    expect(names.filter((name) => name.startsWith('상장 보기'))).toHaveLength(3);
    expect(names.filter((name) => name.startsWith('프로젝트 보기'))).toHaveLength(2);
    expect(new Set(names).size).toBe(5);
    expect(html).toMatch(/상장 보기<span class="sr-only"[^>]*> · 제5회 CDS빅데이터 경진대회<\/span><\/a>/);
  });

  it('a prize leads to its project where it has one', async () => {
    const ko = await render('ko');
    expect(rowOf(ko, 'busan-mayor-award')).toContain('href="/game/projects/school-zone-blindspots/"');
    expect(rowOf(ko, 'multicampus-grand-award')).toContain('href="/game/projects/kickick-park/"');
    expect(rowOf(ko, 'cds-encouragement-award')).not.toContain('/projects/');
    const en = rowOf(await render('en'), 'multicampus-grand-award');
    expect(en).toMatch(/<a[^>]*href="\/en\/game\/projects\/kickick-park\/"[^>]*>View project</);
  });

  it('says what was hidden on a certificate, and nothing where nothing was', async () => {
    const html = await render('ko');
    expect(read(rowOf(html, 'cds-encouragement-award'))).toContain('생년월일을 가렸습니다.');
    expect(read(rowOf(html, 'multicampus-grand-award'))).toContain('다른 팀원의 이름을 가렸습니다.');
    expect(rowOf(html, 'busan-mayor-award')).not.toContain('가렸');
  });

  it('no certificate link without a picture', async () => {
    const html = await render('en', {});
    expect(html).not.toContain('data-cert-id');
    expect(html).not.toContain('View certificate');
    expect(html).toContain('View project');
  });

  it('the sign of a prize is decorative: its name is the heading', async () => {
    const html = await render('ko');
    expect(html.match(/<span class="ach won__mark" aria-hidden="true"/g)).toHaveLength(3);
  });
});
