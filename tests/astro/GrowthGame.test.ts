// The growth picture of the game version (src/components/game/Growth*.astro): a neon tube through the quests, as high as
// the role, and the one list of the quests under it.
import { describe, expect, it, vi } from 'vitest';
import Growth from '../../src/components/game/Growth.astro';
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
const chartOf = (html: string): string => /<div class="grow-tube"[\s\S]*?(?=<ol class="grow-log")/.exec(html)![0];
const listOf = (html: string): string => /<ol class="grow-log"[\s\S]*?(?=<div class="grow-more")/.exec(html)![0];
const questOf = (html: string, id: string): string => new RegExp(`<li class="grow-quest[^"]*" id="gr-q-${id}"[^>]*>([\\s\\S]*?)</li>`).exec(html)![1]!;
/** 'my part' and the like → what stands under it, in one quest. */
const rowsOf = (quest: string): Record<string, string> => Object.fromEntries([...quest.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => [read(m[1]!), read(m[2]!)]));

/** The height of the tube at x, from its path of straight pieces and bends; null where it does not reach. */
function heightAt(path: string, x: number): number | null {
  let [px, py] = [0, 0];
  for (const [, op, args] of path.matchAll(/([MHVQ])([^MHVQ]*)/g)) {
    const n = args!.trim().split(/\s+/).map(Number);
    if (op === 'H' && px <= x && x <= n[0]!) return py;
    if (op === 'H') px = n[0]!;
    else if (op === 'V') py = n[0]!;
    else [px, py] = [n.at(-2)!, n.at(-1)!];
  }
  return null;
}

describe('game/Growth.astro: the growth picture as a quest log in neon', () => {
  it('section#growth, named by its title, with the lead', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<section(?=[^>]*\bid="growth")(?=[^>]*aria-labelledby="growth-title")[^>]*>/);
    expect(html).toMatch(/<h2[^>]*id="growth-title"[^>]*>성장하는 데이터 분석가<\/h2>/);
    expect(html).toContain(model.ko.copy.lede);
  });

  it('eight points in time order, each a link to its quest in the list; the open slot leads nowhere', async () => {
    const html = await render('ko');
    const links = [...chartOf(html).matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    expect(links.map((m) => m[1])).toEqual(model.ko.steps.map((step) => `#gr-q-${step.id}`));
    for (const [i, step] of model.ko.steps.entries()) {
      expect(html.split(`id="gr-q-${step.id}"`)).toHaveLength(2);
      // its name says what, when and how wide the role was; the tip repeats it for the eye only
      const said = read(links[i]![2]!.replace(/<span class="grow-tube__tip" aria-hidden="true"[^>]*>[\s\S]*?<\/span>\s*<\/span>|<span class="grow-tube__tip" aria-hidden="true"[^>]*>[\s\S]*$/, ''));
      expect(said).toContain(step.title);
      expect(said).toContain(step.start.slice(0, 4));
      expect(said).toContain(step.role.name);
      expect(links[i]![2]).toMatch(/class="grow-tube__tip" aria-hidden="true"/);
    }
    const open = /<li class="grow-tube__open[^"]*"[\s\S]*?<\/li>/.exec(html)![0];
    expect(open).not.toMatch(/<a\b/);
    expect(read(open)).toBe(`${model.ko.future[0]!.title} 진행 중`);
  });

  it.each(['ko', 'en'] as const)('the tube (%s): every point stands on it, at the level its quest states; the light ends at the last quest, the glass at the open slot', async (lang) => {
    const chart = chartOf(await render(lang));
    const { steps, copy } = model[lang];
    const lineAt = new Map([...chart.matchAll(/<li style="--y: ([\d.]+)"[^>]*><span[^>]*>([^<]+)<\/span>/g)].map((m) => [m[2]!, Number(m[1])]));
    expect([...lineAt.keys()]).toEqual([...GROWTH_LEVELS].reverse().map((level) => copy.role[level]));
    const [, width, height] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(chart)!.map(Number);
    const [glass, lit] = [...chart.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]!);
    const points = [...chart.matchAll(/style="--x: ([\d.]+); --y: ([\d.]+)/g)].map((m) => ({ x: Number(m[1]) * width!, y: Number(m[2]) }));
    expect(points).toHaveLength(9);
    steps.forEach((step, i) => {
      expect(points[i]!.y, step.id).toBe(lineAt.get(step.role.name));
      expect(heightAt(lit!, points[i]!.x), step.id).toBeCloseTo(points[i]!.y * height!);
    });
    const slot = points.at(-1)!;
    expect(slot.y, 'an open slot has no level: it stays where the last quest stands').toBe(points.at(-2)!.y);
    expect(heightAt(lit!, slot.x)).toBeNull();
    expect(heightAt(glass!, slot.x)).toBeCloseTo(slot.y * height!);
  });

  it('words keep off what stands beside them: a name in a valley has its whole column, every other one a narrower box', async () => {
    const boxes = [...chartOf(await render('ko')).matchAll(/<li(?: class="([^"]*)")? style="--x:/g)].map((m) => m[1] ?? '');
    const under = boxes.map((names) => names.includes('grow-tube__near-under'));
    expect(under).toEqual([true, true, false, true, false, true, true, true, true]);
    expect(model.ko.steps.filter((_, i) => !under[i]).map((step) => step.id)).toEqual(['kbo-attendance', 'youth-startup-location']);
    // beside what the hackathon earned the tube goes up to the first paper, and the two papers stand side by side
    expect(model.ko.steps.filter((step, i) => step.award && boxes[i]!.includes('grow-tube__near-over')).map((step) => step.id)).toEqual(['lg-aimers-7', 'cog-2026-engagement', 'sac-2027-evaluation-units']);
  });

  it('one list in three stages (years and sentence); it says a role sentence once and the chart never says it', async () => {
    const html = await render('ko');
    const heads = [...listOf(html).matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => read(m[1]!));
    expect(heads).toEqual(model.ko.stages.map((stage) => `${stage.years} ${stage.head}`));
    expect([...listOf(html).matchAll(/id="gr-q-([\w-]+)"/g)].map((m) => m[1])).toEqual(model.ko.stages.flatMap((stage) => stage.items.map((step) => step.id)));
    for (const step of model.ko.steps) {
      expect(read(listOf(html)).split(step.role.text), step.id).toHaveLength(2);
      expect(read(chartOf(html)), step.id).not.toContain(step.role.text);
    }
  });

  it('a quest: when, with whom, where, my part, the others’ part under its own label, and what it earned', async () => {
    const html = await render('ko');
    const kickick = questOf(html, 'kickick-park');
    expect(rowsOf(kickick)).toMatchObject({ '내 담당': '주제 선정과 전처리, 자치구별 Tableau 시각화, 웹사이트 구축을 맡았습니다.', '팀원 담당': '주차 판정 모델 (YOLOv8 · PyTorch)' });
    for (const fact of ['2024.01–2024.03', '5인 팀', '멀티캠퍼스', '최우수상', '2024.03.12']) expect(read(kickick)).toContain(fact);
    // the statistics of the attendance project were the team's, not a teammate's alone
    expect(rowsOf(questOf(html, 'kbo-attendance'))['팀 작업']).toBe('구단 성적과 관중 수의 통계 검정');
    // owner 2026-10-08: the project page states a team of three and the role sentence
    const aimers = questOf(html, 'lg-aimers-7');
    expect(read(aimers)).toContain('3인 팀');
    expect(read(aimers)).toContain('817팀 중 32위 · 상위 4%');
    expect(rowsOf(aimers)['내 담당']).toContain('예측 파이프라인 전체');
    expect(rowsOf(aimers)).not.toHaveProperty('팀원 담당');
    expect(rowsOf(questOf(html, 'cog-2026-engagement'))['공저자']).toBe('권준호 교수');
    // owner 2026-12-11: the SAC study was done alone, the advisor is its co-author
    const sac = questOf(html, 'sac-2027-evaluation-units');
    expect(read(sac)).toContain('단독 수행 · 지도교수 공저');
    expect(rowsOf(sac)['공저자']).toBe('권준호 교수');
    expect(read(sac)).toContain('ACM SAC 2027 구두 발표 예정');
  });

  it('role and method reach as many of the four steps as their level; a method that was not mine has none', async () => {
    const html = await render('ko');
    for (const step of model.ko.steps) {
      const meters = [...questOf(html, step.id).matchAll(/<span class="grow-steps" aria-hidden="true"[^>]*>([\s\S]*?)<\/span>\s*([^<]+)/g)];
      expect(meters.map((m) => m[2]!.trim()), step.id).toEqual([step.role.name, ...(step.method ? [step.method.name] : [])]);
      for (const m of meters) expect(m[1]!.match(/<i\b/g), step.id).toHaveLength(4);
      expect(meters.map((m) => m[1]!.match(/class="on"/g)!.length), step.id).toEqual([step.role.level, ...(step.method ? [step.method.level] : [])]);
    }
  });

  it('a quest leads to the page of its work in this version; the one without a page is only a name', async () => {
    const titles = [...listOf(await render('en')).matchAll(/<h4[^>]*>([\s\S]*?)<\/h4>/g)].map((m) => /href="([^"]+)"/.exec(m[1]!)?.[1] ?? null);
    expect(titles).toEqual([null, '/en/game/projects/kickick-park/', '/en/game/projects/kbo-attendance/', '/en/game/projects/youth-startup-location/', '/en/game/projects/resort-menu-demand/', '/en/game/projects/school-zone-blindspots/', '/en/game/research/cog-2026-engagement/', '/en/game/research/sac-2027-evaluation-units/', null]);
  });

  it('every fact stands in one folded table: a row a quest and the open slot, in a region that scrolls by keyboard', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<details[^>]*>\s*<summary[^>]*>표로 보기<\/summary>/);
    expect(html).toMatch(/<div class="grow-more__scroll"[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="성장 기록 표"/);
    const table = /<table[\s\S]*<\/table>/.exec(html)![0];
    expect(read(/<caption[\s\S]*?<\/caption>/.exec(table)![0])).toBe(model.ko.copy.table.caption);
    expect(table.match(/<th scope="col"/g)).toHaveLength(10);
    expect(table.match(/<th scope="row"/g)).toHaveLength(9);
    const said = read(table);
    for (const step of model.ko.steps) {
      for (const fact of [step.period, step.org, step.role.text, step.method?.text, step.data, step.award?.name, step.award?.sub, ...step.scale.map((point) => point.label)]) {
        if (fact) expect(said, `${step.id}: ${fact}`).toContain(read(fact));
      }
    }
  });

  // owner 2026-12-20: the thesis left with its approval; the journal slot has no title of its own yet
  it('no working title is left; English has no Korean', async () => {
    expect(await render('ko')).not.toMatch(/가제:|Surviving a Shrinking Habitat|석사 학위논문|리그오브레전드/);
    const en = await render('en');
    for (const words of ['Growing as a data analyst', 'My part', 'Team’s part', 'Several stages', 'View as table', '~1M']) expect(en).toContain(words);
    expect(en).not.toMatch(/[가-힣]/);
  });

  it('one module script, no inline handler, nothing of the museum', () => {
    const parts = ['Growth', 'GrowthTube', 'GrowthLog'].map((name) => readSource(`src/components/game/${name}.astro`));
    for (const name of ['growth-notes', 'growth-reveal']) expect(parts[0]).toMatch(new RegExp(`<script>[\\s\\S]*from '../../scripts/${name}';[\\s\\S]*</script>`));
    expect(parts.join('').match(/<script\b/g)).toHaveLength(1);
    expect(parts.join('')).not.toMatch(/\son[a-z]+=|\/museum\//);
  });
});
