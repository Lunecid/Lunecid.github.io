import { describe, expect, it } from 'vitest';
import GrowthQuestLog from '../../src/components/research/GrowthQuestLog.astro';
import { buildGrowth } from '../../src/lib/growth';
import { loadGrowthInputs } from '../helpers/growth-inputs';
import { readSource, renderAstro } from './helpers';

const model = { ko: buildGrowth(loadGrowthInputs('ko'), 'ko'), en: buildGrowth(loadGrowthInputs('en'), 'en') };
const render = (lang: 'ko' | 'en') => renderAstro(GrowthQuestLog, { props: { model: model[lang] } });
const cards = (html: string) => html.split(/<article\b/).slice(1);
/** The desktop path's stars as built: x in % of the map, y in px inside the band. */
const nodesOf = (html: string) => [...html.matchAll(/<a class="gq-node[^"]*"[^>]*style="--x: ([\d.]+); --y: ([\d.]+)/g)].map((m) => ({ x: m[1]!, y: m[2]! }));

describe('GrowthQuestLog.astro (game version)', () => {
  it('section#growth with the QUEST LOG head, the title and the lede', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<section(?=[^>]*\bid="growth")(?=[^>]*aria-labelledby="growth-title")[^>]*>/);
    expect(html).toMatch(/<h2[^>]*id="growth-title"[^>]*>성장하는 데이터 분석가<\/h2>/);
    expect(html).toContain('QUEST LOG');
    expect(html).toContain(model.ko.copy.lede);
  });

  // owner 2026-12-10 (named change): three locked slots → two (the planned PUBG slot left with the ACM SAC 2027 paper)
  // owner 2026-12-11 (named change): the SAC paper is the eighth quest card
  // owner 2026-12-20 (named change): two locked slots → one (the M.S. thesis slot left with the approved thesis)
  it('eight quest cards and one locked slot, each with a focusable node that links to its card', async () => {
    const html = await render('ko');
    const all = cards(html);
    expect(all.filter((c) => /class="[^"]*gq-q--lock/.test(c))).toHaveLength(1);
    expect(all.filter((c) => /class="gq-q gq-q--(top|bot)/.test(c))).toHaveLength(8);
    for (const s of model.ko.steps) {
      expect(html).toMatch(new RegExp(`<a[^>]*class="gq-node[^"]*"[^>]*href="#gr-q-${s.id}"`));
      expect(html).toContain(`id="gr-q-${s.id}"`);
    }
    for (const f of model.ko.future) expect(html).toMatch(new RegExp(`href="#gr-q-${f.id}"[^>]*aria-label="${f.title}, ${f.status}"`));
    // every node has a visible tooltip twin (hover and keyboard focus) and an accessible name
    const nodes = [...html.matchAll(/<a[^>]*class="gq-node[^"]*"[^>]*>([\s\S]*?)<\/a>/g)];
    expect(nodes).toHaveLength(9);
    for (const n of nodes) {
      expect(n[0]).toMatch(/aria-label="[^"]+"/);
      expect(n[1]).toMatch(/class="gq-tip"[^>]*aria-hidden="true"/);
    }
    // a star whose next star stands higher opens its tooltip downwards, off that star
    const down = nodes.map((n) => /gq-node--down/.test(n[0]));
    expect(down).toEqual([...model.ko.steps.map((s, i) => (model.ko.steps[i + 1]?.role.level ?? 0) > s.role.level), false]);
    expect(down).toContain(true);
  });

  it('a card shows the role badge and level pips, the party, my part and the team’s part, and the achievement', async () => {
    const html = await render('ko');
    const kick = cards(html).find((c) => c.includes('id="gr-q-kickick-park"')) ?? '';
    expect(kick).toContain('Lv.2');
    expect(kick).toContain('여러 단계 담당');
    expect(kick).toMatch(/class="gq-party"[^>]*role="img"[^>]*aria-label="5인 팀"/);
    expect(kick.match(/<use href="#gq-pp"/g)).toHaveLength(1);
    expect(kick.match(/<use href="#gq-po"/g)).toHaveLength(4);
    expect(kick).toMatch(/<dt>내 담당<\/dt><dd>주제 선정과 전처리, 자치구별 Tableau 시각화, 웹사이트 구축을 맡았습니다\.<\/dd>/);
    expect(kick).toMatch(/<dt>팀원 담당<\/dt><dd>YOLOv8 · PyTorch<\/dd>/);
    expect(kick).toMatch(/class="gq-ach"[\s\S]*최우수상/);
    const lg = cards(html).find((c) => c.includes('id="gr-q-lg-aimers-7"')) ?? '';
    // owner 2026-10-08: the project page states a team of three and the role sentence
    expect(lg).toMatch(/class="gq-party"[^>]*role="img"[^>]*aria-label="3인 팀"/);
    expect(lg).toMatch(/class="gq-ach gq-ach--rank"[\s\S]*817팀 중 32위\u00a0· 상위\u00a04%/);
    expect(lg).toContain('예측 파이프라인 전체');
    const cog = cards(html).find((c) => c.includes('id="gr-q-cog-2026-engagement"')) ?? '';
    expect(cog).toContain('Lv.4');
    expect(cog).toMatch(/<dt>공저자<\/dt><dd>권준호 교수<\/dd>/);
    // owner 2026-12-11: the SAC study was done alone — one person in its party, the advisor as the co-author
    const sac = cards(html).find((c) => c.includes('id="gr-q-sac-2027-evaluation-units"')) ?? '';
    expect(sac).toMatch(/class="gq-party"[^>]*role="img"[^>]*aria-label="단독 수행 · 지도교수 공저"/);
    expect(sac.match(/<use href="#gq-pp"/g)).toHaveLength(1);
    expect(sac).not.toContain('#gq-po');
    expect(sac).toMatch(/<dt>공저자<\/dt><dd>권준호 교수<\/dd>/);
    expect(sac).toMatch(/class="gq-ach"[\s\S]*ACM SAC 2027 구두 발표 예정/);
  });

  // owner 2026-12-11: with eight steps the alternation counts back from the last card, which hangs above the band so the
  // open slots stack under it; the grid has one column per step plus one
  it('desktop grid: one column per step plus one; the last card above the band; the first card below, START beside its stem', async () => {
    const html = await render('ko');
    expect(html).toMatch(/class="gq-map"[^>]*style="--gq-band: 168px; --gq-cols: 9"/);
    const steps = cards(html).filter((c) => /class="gq-q gq-q--(top|bot)/.test(c));
    const sides = steps.map((c) => (/class="gq-q gq-q--top/.test(c) ? 'top' : 'bot'));
    expect(sides).toEqual(['bot', 'top', 'bot', 'top', 'bot', 'top', 'bot', 'top']);
    expect(steps.at(-1)).toMatch(/gq-q--pre/);
    // the first stem runs down to its card: START shares its x and sits between the Lv.1 line (142) and the card (168)
    const start = /<span class="gq-mark gq-mark--start" aria-hidden="true" style="--x: ([\d.]+); --y: ([\d.]+)">START 2023\.09<\/span>/.exec(html);
    expect(start?.[1]).toBe(nodesOf(html)[0]!.x);
    expect(start?.[2]).toBe('155');
    const css = readSource('src/styles/growth-game.css');
    expect(css).toContain('grid-template-columns: repeat(var(--gq-cols, 8), minmax(0, 1fr))');
    expect(css).toMatch(/\.gq-q--lock \{[^}]*grid-column: var\(--gq-cols, 8\)/);
  });

  // The path draws what the cards state: a star stands on the line of its card's role level (2, 2, 1, 3, 1, 2, 4, 4), so the
  // path goes down where a later role was smaller. The open slot has no level: it stays at the last step's height.
  it.each(['ko', 'en'] as const)('constellation (%s): every star, stem and segment is drawn at the level its card states', async (lang) => {
    const html = await render(lang);
    const lineY = new Map([...html.matchAll(/<span class="gq-lvl" style="--y: ([\d.]+)">Lv\.(\d)<\/span>/g)].map((m) => [m[2], m[1]]));
    expect([...lineY.keys()]).toEqual(['1', '2', '3', '4']);
    const ys = [...lineY.values()].map(Number);
    for (const i of [1, 2, 3]) expect(ys[i - 1]! - ys[i]!, `equal steps, Lv.${i} to Lv.${i + 1}`).toBeCloseTo((ys[0]! - ys[3]!) / 3, 0);

    const stated = cards(html).filter((c) => /class="gq-q gq-q--(top|bot)/.test(c)).map((c) => /<span class="gq-badge"><b>Lv\.(\d)<\/b>/.exec(c)![1]!);
    expect(stated).toEqual(model[lang].steps.map((s) => String(s.role.level)));
    const nodes = nodesOf(html);
    expect(nodes.slice(0, stated.length).map((n) => n.y)).toEqual(stated.map((lv) => lineY.get(lv)));
    expect(nodes.slice(stated.length).map((n) => n.y), 'the open slot stays at the last step’s height').toEqual(model[lang].future.map(() => nodes[stated.length - 1]!.y));

    const line = (kind: string) => [...html.matchAll(new RegExp(`<line class="${kind}[^>]* y1="([\\d.]+)"[^>]* y2="([\\d.]+)"`, 'g'))].map((m) => [m[1], m[2]]);
    expect(line('gq-stem').map(([y1]) => y1)).toEqual(nodes.slice(0, stated.length).map((n) => n.y));
    expect(line('gq-seg')).toEqual(nodes.slice(1).map((n, i) => [nodes[i]!.y, n.y]));
  });

  it('the level lines are decoration: hidden from assistive technology, named by the cards’ own word, outside the drawn path and its reveal', async () => {
    for (const [lang, name] of [['ko', '역할'], ['en', 'Role']] as const) {
      const html = await render(lang);
      const axis = /<div class="gq-axis" aria-hidden="true">([\s\S]*?)<\/div>/.exec(html);
      expect(axis?.[1]).toMatch(new RegExp(`^\\s*<span class="gq-axis__name"[^>]*>${name}</span>`));
      expect(axis?.[1]!.match(/class="gq-lvl"/g)).toHaveLength(4);
      expect(axis?.[1]).not.toMatch(/data-gr/);
      expect(html.indexOf('class="gq-axis"'), 'before the path, so the path paints over it').toBeLessThan(html.indexOf('class="gq-path"'));
      expect(/<svg class="gq-path"[\s\S]*?<\/svg>/.exec(html)?.[0]).not.toContain('gq-axis');
    }
  });

  it('the party log is a white panel grouping the steps by stage; the table view lists every step', async () => {
    const html = await render('ko');
    expect(html).toMatch(/class="gq-plog"/);
    expect(html.match(/class="gq-stage gq-stage--\d"/g)).toHaveLength(3);
    expect(html).toMatch(/<details class="gq-tv"[^>]*>\s*<summary[^>]*>[\s\S]*표로 보기/);
    const table = /<table[\s\S]*<\/table>/.exec(html)?.[0] ?? '';
    // owner 2026-12-11 (named change): 8 steps + 2 open slots; owner 2026-12-20 (named change): + 1 open slot (the thesis left)
    expect(table.match(/<th scope="row">/g)).toHaveLength(9);
    expect(table).toContain('<caption>');
    expect(html).toMatch(/class="gq-tv__scroll"[^>]*tabindex="0"[^>]*role="region"/);
  });

  // owner 2026-12-10 (named change): the PUBG working title left with the planned slot (now the ACM SAC 2027 paper)
  // owner 2026-12-20 (named change): the thesis slot and its title left with the approved thesis; the journal slot has none
  it('the open slot shows no title under it; no working title is left', async () => {
    const html = await render('ko');
    const locked = cards(html).filter((c) => /class="[^"]*gq-q--lock/.test(c));
    expect(locked).toHaveLength(1);
    for (const card of locked) expect(card).not.toMatch(/class="gq-q__sub"/);
    expect(html).not.toMatch(/가제:|Surviving a Shrinking Habitat|석사 학위논문|리그오브레전드/);
  });

  it('English: the same structure in English strings', async () => {
    const html = await render('en');
    expect(html).toMatch(/<h2[^>]*>Growing as a data analyst<\/h2>/);
    expect(html).toContain('View as table');
    expect(html).toContain('Team’s part');
    expect(html).toContain('Several stages');
    expect(html).not.toMatch(/[가-힣]/);
  });

  it('client code: one module script; no inline handlers; the component has no scoped <style> (rules live in growth-game.css)', () => {
    const src = readSource('src/components/research/GrowthQuestLog.astro');
    expect(src).not.toMatch(/<style/);
    expect(src).not.toMatch(/\son[a-z]+=/);
    expect(src).toMatch(/<script>\s*import \{ initGrowthReveal \} from '..\/..\/scripts\/growth-reveal';/);
  });
});
