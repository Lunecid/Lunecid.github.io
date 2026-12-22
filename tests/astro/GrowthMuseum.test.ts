// The growth picture of the general version (src/components/museum/Growth*.astro): the years in flat planes, the size of
// the data, and who did what in three stages.
import { describe, expect, it, vi } from 'vitest';
import Growth from '../../src/components/museum/Growth.astro';
import { GROWTH_LEVELS } from '../../src/data/growth';
import type { Lang } from '../../src/i18n/ui';
import { buildGrowth } from '../../src/lib/growth';
import { loadGrowthInputs } from '../helpers/growth-inputs';
import { readSource, renderAstro } from './helpers';

// vitest has no content collections: the page's reader gets the model of the committed files instead
vi.mock('../../src/lib/portfolio', async () => {
  const { buildGrowth: build } = await import('../../src/lib/growth');
  const { loadGrowthInputs: load } = await import('../helpers/growth-inputs');
  return { getGrowth: async (lang: Lang) => build(load(lang), lang) };
});

const model = { ko: buildGrowth(loadGrowthInputs('ko'), 'ko'), en: buildGrowth(loadGrowthInputs('en'), 'en') };
const render = (lang: Lang) => renderAstro(Growth, { props: { lang } });
/** The words as they are read: no tags, and the characters that only hold a line together as plain ones. */
const read = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/\u2060/g, '').replace(/\u00a0|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const yearsOf = (html: string): string => /<figure class="grow-years"[\s\S]*?<\/figure>/.exec(html)![0];
const sizesOf = (html: string): string => /<section class="grow-sizes"[\s\S]*?<\/section>/.exec(html)![0];
const partOf = (html: string, id: string): string => new RegExp(`<li class="grow-part" id="gr-c-${id}"[^>]*>([\\s\\S]*?)</li>`).exec(html)![1]!;
/** 'my part' and the like → what stands under it, in one project. */
const rowsOf = (part: string): Record<string, string> => Object.fromEntries([...part.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => [read(m[1]!), read(m[2]!)]));
/** The planes in their order: the custom properties of the row, and the link in it. */
const planesOf = (html: string) =>
  [...yearsOf(html).matchAll(/<li style="(--i:[^"]+)"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => ({
    is: Object.fromEntries(m[1]!.split(';').map((rule) => rule.split(':').map((side) => side.trim()))) as Record<string, string>,
    href: /href="([^"]+)"/.exec(m[2]!)![1],
    colour: /<i class="grow-work__plane grow-is-(\w+)"[^>]*><\/i>/.exec(m[2]!)![1],
    said: read(m[2]!),
  }));

describe('museum/Growth.astro: the years as a picture of flat planes', () => {
  it('section#growth, named by its title, with this version’s lead', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<section(?=[^>]*\bid="growth")(?=[^>]*aria-labelledby="growth-title")[^>]*>/);
    expect(html).toMatch(/<h2[^>]*id="growth-title"[^>]*>성장하는 데이터 분석가<\/h2>/);
    expect(html).toContain(model.ko.copy.ledeData);
    expect([...html.matchAll(/<h([2-5])\b/g)].map((m) => Number(m[1])).every((level, i, all) => i === 0 || level <= all[i - 1]! + 1)).toBe(true);
  });

  it('one plane a project: as wide as its months, in the row of its role level, its name beside it and a link to its part', async () => {
    const html = await render('ko');
    const planes = planesOf(html);
    expect(planes.map((plane) => plane.href)).toEqual(model.ko.steps.map((step) => `#gr-c-${step.id}`));
    const lanes = Number(/--lanes: (\d+)/.exec(html)![1]);
    model.ko.steps.forEach((step, i) => {
      const { is, said } = planes[i]!;
      const month = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5));
      expect(Number(is['--len']), step.id).toBe(month(step.end) - month(step.start) + 1);
      expect(Number(is['--level']), step.id).toBe(step.role.level);
      expect(GROWTH_LEVELS.length - Math.ceil(Number(is['--row']) / lanes) + 1, step.id).toBe(step.role.level);
      for (const words of [step.title, step.role.name, step.start.slice(0, 4)]) expect(said, step.id).toContain(words);
      expect(html.split(`id="gr-c-${step.id}"`), step.id).toHaveLength(2);
    });
    expect(planes.at(-1)!.said).toContain('ACM SAC 2027 구두 발표 예정');
  });

  it('the colour of a plane is what the project earned, and the key names every colour', async () => {
    const html = await render('ko');
    expect(planesOf(html).map((plane) => plane.colour)).toEqual(model.ko.steps.map((step) => step.award?.kind ?? 'other'));
    const key = [...yearsOf(html).matchAll(/<li[^>]*><i class="grow-is-(\w+)"[^>]*><\/i>([^<]+)<\/li>/g)].map((m) => [m[1], m[2]]);
    expect(key).toEqual([['award', '수상'], ['talk', '학회 발표'], ['rank', '대회 순위'], ['other', '그 밖의 프로젝트'], ['step', '그때까지 맡은 가장 큰 역할']]);
  });

  it('the axes are for the eye; the picture has a name', async () => {
    const years = yearsOf(await render('ko'));
    expect(years).toMatch(/^<figure[^>]*aria-label="역할 단계 계단 그래프"/);
    expect(years).toMatch(/<ul class="grow-years__levels" aria-hidden="true"/);
    expect(years).toMatch(/<ol class="grow-years__axis"[^>]*aria-hidden="true"/);
    expect([...years.matchAll(/<li data-serif[^>]*>(\d{4})<\/li>/g)].map((m) => m[1])).toEqual(['2023', '2024', '2025', '2026']);
  });

  it('the size of the data: only what the site states, as the site writes it, a dot a quantity further right the larger it is', async () => {
    for (const lang of ['ko', 'en'] as const) {
      const sizes = sizesOf(await render(lang));
      const rows = [...sizes.matchAll(/<span class="grow-sizes__unit"[^>]*>([^<]+)<\/span>\s*<span class="grow-sizes__value"[^>]*>([^<]+)<\/span>[\s\S]*?style="--at: ([\d.]+)%"/g)].map((m) => ({ unit: m[1], label: m[2], at: Number(m[3]) }));
      const points = model[lang].steps.flatMap((step) => step.scale);
      expect(rows.map(({ unit, label }) => ({ unit, label })), lang).toEqual(points.map(({ unit, label }) => ({ unit, label })));
      const order = (list: number[]) => list.map((_, i) => i).sort((a, b) => list[a]! - list[b]!);
      expect(order(rows.map((row) => row.at)), lang).toEqual(order(points.map((point) => point.value)));
      expect([...sizes.matchAll(/<li style="--at:[^"]+"[^>]*>([^<]+)<\/li>/g)].map((m) => m[1]), lang).toEqual(model[lang].scaleTicks.map((tick) => tick.label));
    }
    expect(read(sizesOf(await render('ko')))).toContain('약 100만');
  });

  it('who did what, in three stages: my part and the others’ part each under its own label', async () => {
    const html = await render('ko');
    const heads = [...html.matchAll(/<h4[^>]*>([\s\S]*?)<\/h4>/g)].map((m) => read(m[1]!));
    expect(heads).toEqual(model.ko.stages.map((stage) => `${stage.years} ${stage.head}`));
    expect([...html.matchAll(/id="gr-c-([\w-]+)"/g)].map((m) => m[1])).toEqual(model.ko.stages.flatMap((stage) => stage.items.map((step) => step.id)));
    for (const step of model.ko.steps) expect(rowsOf(partOf(html, step.id))['내 담당'], step.id).toBe(step.role.text);
    expect(rowsOf(partOf(html, 'kickick-park'))['팀원 담당']).toBe('주차 판정 모델 (YOLOv8 · PyTorch)');
    expect(rowsOf(partOf(html, 'youth-startup-location'))['팀원 담당']).toMatch(/\(scikit-learn · LightGBM · XGBoost · QGIS · Streamlit\)$/);
    expect(rowsOf(partOf(html, 'kbo-attendance'))['팀 작업']).toBe('구단 성적과 관중 수의 통계 검정');
    // owner 2026-10-08: the project page of the hackathon states a team of three
    expect(read(partOf(html, 'lg-aimers-7'))).toContain('3인 팀');
    // owner 2026-12-11: the SAC study was done alone, the advisor is its co-author
    expect(read(partOf(html, 'sac-2027-evaluation-units'))).toContain('단독 수행 · 지도교수 공저');
    expect(rowsOf(partOf(html, 'sac-2027-evaluation-units'))['공저자']).toBe('권준호 교수');
    expect(rowsOf(partOf(html, 'cog-2026-engagement'))['공저자']).toBe('권준호 교수');
  });

  it('a title leads to the page of its work in this version; the one without a page is only a name', async () => {
    const titles = [...(await render('ko')).matchAll(/<h5[^>]*>([\s\S]*?)<\/h5>/g)].map((m) => /href="([^"]+)"/.exec(m[1]!)?.[1] ?? null);
    expect(titles).toEqual([null, '/data/projects/kickick-park/', '/data/projects/kbo-attendance/', '/data/projects/youth-startup-location/', '/data/projects/resort-menu-demand/', '/data/projects/school-zone-blindspots/', '/data/research/cog-2026-engagement/', '/data/research/sac-2027-evaluation-units/']);
  });

  it('the folded table holds every step and what is under way, which has no place on the years yet', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<details[^>]*>\s*<summary[^>]*>표로 보기<\/summary>/);
    const table = /<table[\s\S]*<\/table>/.exec(html)![0];
    expect(table.match(/<th scope="row"/g)).toHaveLength(model.ko.steps.length + model.ko.future.length);
    expect(read(table)).toContain(`진행 중${model.ko.future[0]!.title}`);
    expect(yearsOf(html)).not.toContain(model.ko.future[0]!.title);
  });

  // owner 2026-12-20: the thesis left with its approval; the journal slot has no title of its own yet
  it('no working title is left; a level is named once; English has no Korean', async () => {
    const [ko, en] = [await render('ko'), await render('en')];
    expect(ko).not.toMatch(/가제:|Surviving a Shrinking Habitat|석사 학위논문|리그오브레전드/);
    expect(`${read(ko)} ${read(en)}`).not.toMatch(/제1저자 — 제1저자|First author — First author/);
    for (const words of ['Growing as a data analyst', 'My part', 'Team’s part', '~1M', 'View as table']) expect(en).toContain(words);
    expect(en).not.toMatch(/[가-힣]/);
  });

  it('one module script, no inline handler, nothing of the game version', () => {
    const parts = ['Growth', 'GrowthYears', 'GrowthSizes', 'GrowthParts'].map((name) => readSource(`src/components/museum/${name}.astro`));
    expect(parts[0]).toMatch(/<script>\s*import \{ initGrowthReveal \} from '..\/..\/scripts\/growth-reveal';/);
    expect(parts.join('').match(/<script\b/g)).toHaveLength(1);
    expect(parts.join('')).not.toMatch(/\son[a-z]+=|\/game\//);
  });
});
