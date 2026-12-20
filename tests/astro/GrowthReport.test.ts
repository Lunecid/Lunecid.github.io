import { describe, expect, it } from 'vitest';
import GrowthReport from '../../src/components/research/GrowthReport.astro';
import { buildGrowth } from '../../src/lib/growth';
import { loadGrowthInputs } from '../helpers/growth-inputs';
import { readSource, renderAstro } from './helpers';

const model = { ko: buildGrowth(loadGrowthInputs('ko'), 'ko'), en: buildGrowth(loadGrowthInputs('en'), 'en') };
const render = (lang: 'ko' | 'en') => renderAstro(GrowthReport, { props: { model: model[lang] } });

describe('GrowthReport.astro (general version)', () => {
  it('section#growth.ed-sec with the editorial head (caption chip, title, lede)', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<section(?=[^>]*\bid="growth")(?=[^>]*class="gd ed-sec")[^>]*>/);
    expect(html).toMatch(/<header class="ed-head ed-sh/);
    expect(html).toMatch(/<h2[^>]*id="growth-title"[^>]*>성장하는 데이터 분석가<\/h2>/);
    expect(html).toContain('성장 기록');
    expect(html).toContain(model.ko.copy.ledeData);
  });

  it('lanes: one head per project, painted results with data-paint-text, role marks that link to their column', async () => {
    const html = await render('ko');
    for (const s of model.ko.steps) {
      expect(html).toContain(`id="gr-c-${s.id}"`);
      expect(html).toMatch(new RegExp(`<a[^>]*class="gd-mk[^"]*"[^>]*href="#gr-c-${s.id}"[^>]*aria-label="${s.title}: 역할 ${s.role.level}, ${s.role.name}"`));
    }
    expect(html.match(/<a[^>]*class="gd-mk/g)).toHaveLength(model.ko.steps.length);
    expect(html.match(/class="gd-tip" aria-hidden="true"/g)).toHaveLength(model.ko.steps.length);
    expect(html).toMatch(/<p class="gd-paint gd-paint--r" data-paint-text>최우수상<small>멀티캠퍼스\u00a0· 2024\.03\.12<\/small><\/p>/);
    expect(html).toMatch(/<p class="gd-paint gd-paint--y" data-paint-text>817팀 중 32위\u00a0· 상위\u00a04%<\/p>/);
    expect(html).toMatch(/class="gd-paint gd-paint--b" data-paint-text/);
    // the scale lane: only the studies with numbers, as the site writes them (owner 2026-12-11: the SAC paper is the third)
    expect(html).toContain('<b>240,064</b> 지점');
    expect(html).toContain('<b>206,442</b> 경기');
    expect(html).toContain('<b>약 100만</b> 교전');
    expect(html).toContain('<b>13,948</b> 경기');
    expect(html).toContain('<b>817,766</b> 표본');
    expect(html).toMatch(/class="gd-dot gd-dot--approx"/);
    // the open slots, statuses as the owner answered. owner 2026-12-10 (named change): the planned PUBG slot left with
    // the ACM SAC 2027 paper, so no 예정 slot is painted. owner 2026-12-20 (named change): the thesis slot left with the
    // approved thesis, so one 진행 중 slot is left (painted twice, as each slot was)
    expect(html.match(/class="gd-paint gd-paint--y gd-paint--s" data-paint-text>진행 중</g)).toHaveLength(2);
    expect(html).not.toMatch(/class="gd-paint gd-paint--y gd-paint--s" data-paint-text>예정</);
  });

  // owner 2026-12-11 (named change, the SAC paper made eight columns): the lanes' result cells write the short form
  // (growth.ts GrowthAward.lane: no parenthesis, a talk's month); the small cards keep the full one
  it('lanes: result cells in the short form, the small cards in the full one; a label beside a neighbour moves above', async () => {
    const html = await render('ko');
    const lanes = /<div class="gd-lanes"[\s\S]*?<div class="gd-vrole">/.exec(html)?.[0] ?? '';
    const cards = /<div class="gd-sm" data-gr-fig>[\s\S]*$/.exec(html)?.[0] ?? '';
    expect(lanes.match(/class="gd-c gd-c--res"/g)).toHaveLength(model.ko.steps.length);
    expect(lanes).toContain('data-paint-text>최우수상<small>부산광역시\u00a0· 2025.07.11</small>');
    expect(lanes).not.toContain('(부산광역시장상)');
    expect(lanes).toContain('data-paint-text>IEEE CoG 2026 구두 발표<small>스페인 마드리드\u00a0· 2026.09</small>');
    expect(lanes).toContain('data-paint-text>ACM SAC 2027 구두 발표 예정<small>대한민국 광주\u00a0· 2027.04</small>');
    expect(cards).toContain('data-paint-text>최우수상(부산광역시장상)<small>부산광역시\u00a0· 2025.07.11</small>');
    expect(cards).toContain('<small>스페인 마드리드\u00a0· 2026.09.01–\u206004</small>');
    expect(cards).toContain('<small>대한민국 광주\u00a0· 2027.04.05–\u206009</small>');
    // the scale lane: the SAC samples sit at the CoG engagements' height in the previous column, so their label moves
    // above the dot (on the left it would lie between the two dots); every other label stays on the left
    for (const lang of ['ko', 'en'] as const) {
      const fig = /<div class="gd-lanes"[\s\S]*?<div class="gd-vrole">/.exec(await render(lang))?.[0] ?? '';
      const moved = [...fig.matchAll(/<span class="gd-dot[^"]*gd-dot--([tb])"[\s\S]*?<b>([^<]+)<\/b>/g)].map((m) => [m[1], m[2]]);
      expect(moved, lang).toEqual([['t', '817,766']]);
      expect(fig.match(/class="gd-dot[^"]*"/g), lang).toHaveLength(5);
    }
  });

  it("team lane and cards keep teammates' tools as 팀원 담당; LG Aimers shows its page's team (owner 2026-10-08)", async () => {
    const html = await render('ko');
    expect(html).toMatch(/<b>팀원 담당<\/b> YOLOv8 · PyTorch/);
    expect(html).toMatch(/<b>팀원 담당<\/b> scikit-learn · LightGBM · XGBoost · QGIS · Streamlit/);
    // every step states its team now, so neither the blank cell nor the footnote about blank cells is shown
    expect(html).not.toContain('팀 구성 기재 없음');
    expect(html).not.toContain('팀 구성이 사이트에 없는 항목은 비워 두었습니다');
    const sm = /<article class="gd-smc" id="gr-sm-lg-aimers-7"[\s\S]*?<\/article>/.exec(html)?.[0] ?? '';
    expect(sm).toMatch(/class="gd-team" role="img" aria-label="3인 팀"/);
    expect(sm).toContain('예측 파이프라인 전체');
  });

  it('phones: vertical role chart (one labelled image) and one card per project plus the open slots; collaboration figure; table', async () => {
    const html = await render('ko');
    expect(html).toMatch(/class="gd-vrole__fig" role="img" aria-label="역할 단계 계단 그래프: 서울 아파트 매매가 예측 여러 단계 담당/);
    expect(html.match(/<article class="gd-smc"/g)).toHaveLength(model.ko.steps.length);
    expect(html).toContain('class="gd-smc gd-smc--fut"');
    expect(html.match(/<li class="gd-cs">/g)).toHaveLength(3);
    const table = /<table[\s\S]*<\/table>/.exec(html)?.[0] ?? '';
    expect(table.match(/<th scope="row">/g)).toHaveLength(model.ko.steps.length + model.ko.future.length);
    expect(html).toMatch(/<details class="gd-tv">\s*<summary>표로 보기<\/summary>/);
  });

  it('the role tooltip and the cards name a level once (no "제1저자 — 제1저자.")', async () => {
    for (const lang of ['ko', 'en'] as const) {
      const html = await render(lang);
      expect(html).not.toMatch(/제1저자 — 제1저자|First author — First author/);
      expect(html).not.toMatch(/제1저자<span class="gd-tm gd-tm--block">제1저자|First author<span class="gd-tm gd-tm--block">First author/);
    }
  });

  // owner 2026-12-10 (named change): the PUBG working title left with the planned slot (now the ACM SAC 2027 paper)
  // owner 2026-12-20 (named change): the thesis slot and its title left with the approved thesis; the journal slot has none
  it('the open slot shows no title under it; no working title is left', async () => {
    const html = await render('ko');
    expect(html).not.toMatch(/class="gd-fut__sub"/);
    expect(html).not.toMatch(/가제:|Surviving a Shrinking Habitat|석사 학위논문|리그오브레전드/);
  });

  it('English strings', async () => {
    const html = await render('en');
    expect(html).toContain('Growing as a data analyst');
    expect(html).toContain('<b>~1M</b> engagements');
    expect(html).toContain('View as table');
    expect(html).not.toMatch(/[가-힣]/);
  });

  it('no scoped <style>; the module script only', () => {
    const src = readSource('src/components/research/GrowthReport.astro');
    expect(src).not.toMatch(/<style/);
    expect(src).not.toMatch(/\son[a-z]+=/);
    expect(src).toMatch(/<script>\s*import \{ initGrowthReveal \} from '..\/..\/scripts\/growth-reveal';/);
  });
});
