// The copy of the two homes: what the words claim must be what the data says, and every place the views fill must be there.
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dataHomeCopy } from '../../src/data/copy/data/home';
import { homeCopy } from '../../src/data/copy/home';
import { AUC_CELL, CHANCE_AUC, overallAuc } from '../../src/data/research/cog-2026';
import { resolveDeep } from '../../src/lib/facts';
import { PROJECT_PAGE_SLUGS } from '../../src/lib/routes';
import { dataVariant } from '../../src/variants/data';
import { BASE_PATH } from '../../src/variants/ids';
import { loadFactSource } from '../helpers/fact-source';

const facts = loadFactSource();
const LANGS = ['ko', 'en'] as const;
const data = { ko: resolveDeep(dataHomeCopy.ko, 'ko', facts), en: resolveDeep(dataHomeCopy.en, 'en', facts) };
const game = { ko: resolveDeep(homeCopy.ko, 'ko', facts), en: resolveDeep(homeCopy.en, 'en', facts) };

describe('general home copy', () => {
  it('the status line: when the degree comes and what was recognised, from the common facts', () => {
    expect(data.ko.status).toBe('2027년 2월 석사 졸업 예정 · 최우수상 2회 · IEEE CoG 2026 구두 발표');
    expect(data.en.status).toBe('M.S. expected February 2027 · Top Excellence Award ×2 · oral presentation at IEEE CoG 2026');
  });

  it('the frame shows every project that has a page, once, in the same order in both languages', () => {
    const slugs = data.ko.hung.works.map((work) => work.slug);
    expect([...slugs].sort()).toEqual([...PROJECT_PAGE_SLUGS].sort());
    expect(data.en.hung.works.map((work) => work.slug)).toEqual(slugs);
    for (const lang of LANGS) {
      for (const { slug, alt, shows } of data[lang].hung.works) {
        expect(alt.length, `${lang} ${slug}: the alt says more than the line beside the frame`).toBeGreaterThan(shows.length);
      }
      // the first work is part of the rendered room; each of the others is a painting laid over the frame's bare canvas
      expect(readdirSync('src/assets/scene/works').sort()).toEqual(['canvas.webp', ...data[lang].hung.works.slice(1).map((work) => `${work.slug}.webp`)].sort());
      // the one painting whose ground is someone else's map names it
      expect(data[lang].hung.works.filter((work) => work.credit).map((work) => [work.slug, work.credit])).toEqual([['school-zone-blindspots', expect.stringContaining('© OpenStreetMap')]]);
    }
  });

  it('every work on the home wall has its label in both languages', () => {
    const wall = (dataVariant.orders.homeFeatured ?? []).map((item) => item.replace('project:', ''));
    expect(wall).toHaveLength(3);
    for (const lang of LANGS) expect(Object.keys(data[lang].works).sort()).toEqual([...wall].sort());
  });

  it('the research text counts the models as the chart draws them', () => {
    const others = overallAuc.filter((row) => !row.highlight);
    expect(overallAuc.find((row) => row.highlight)!.auc).toBeGreaterThan(Math.max(...others.map((row) => row.auc)));
    expect([others.length, others.filter((row) => row.group === 'neural').length]).toEqual([7, 6]);
    expect(data.ko.research.text).toContain('신경망 일곱 개보다 높은 AUC');
    expect(data.ko.research.cells).toContain('파랑은 나머지 신경망 여섯 개');
    expect(data.en.research.text).toContain('a higher AUC than all seven neural networks');
    expect(data.en.research.cells).toContain('blue are the other six neural networks');
    // eight cells reach the end of the scale, and no bar passes it
    expect(Math.max(...overallAuc.map((row) => row.auc))).toBeLessThanOrEqual(CHANCE_AUC + 8 * AUC_CELL);
  });

  it('the places the view fills with counted numbers are there', () => {
    for (const lang of LANGS) {
      const { featured, research, rooms } = data[lang];
      for (const text of [featured.more, research.more, research.cells, rooms.research, rooms.projects]) expect(text.match(/%n/g), text).toHaveLength(1);
      expect(research.cells.match(/%q/g)).toHaveLength(1);
      expect(data[lang].cta.projects.href).toBe(BASE_PATH.projects);
    }
  });
});

describe('game home copy', () => {
  it('the title menu leads to the four pages of the version, numbered in order', () => {
    for (const lang of LANGS) {
      const { items } = game[lang].menu;
      expect(items.map((item) => item.href)).toEqual([BASE_PATH.research, BASE_PATH.projects, BASE_PATH.records, BASE_PATH.playerLog]);
      expect(items.map((item) => item.num)).toEqual(['01', '02', '03', '04']);
      expect(items[3]!.caption).toContain('%n');
    }
    expect(game.ko.menu.items[1]!.caption).toBe('최우수상 2회');
  });

  it('the achievements are the same six in both languages, each from the content', () => {
    expect(game.ko.feats.items.map((item) => item.icon)).toEqual(['mic', 'book', 'cup', 'cup', 'medal', 'card']);
    expect(game.en.feats.items.map((item) => item.icon)).toEqual(game.ko.feats.items.map((item) => item.icon));
    expect(game.ko.feats.items[2]).toMatchObject({ title: '최우수상(부산광역시장상)', note: expect.stringMatching(/· 2025$/) });
    expect(game.en.feats.items[0]).toMatchObject({ title: 'IEEE CoG 2026' });
  });

  it('the status window is called Status, in the owner\'s word, in both languages', () => {
    for (const lang of LANGS) expect(game[lang].status.title).toBe('Status');
    expect(JSON.stringify(homeCopy)).not.toMatch(/플레이어 카드|player card/i);
  });
});
