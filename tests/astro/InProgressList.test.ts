import { describe, expect, it } from 'vitest';
import InProgressList from '../../src/components/research/InProgressList.astro';
import { RESEARCH_STATUS, researchPage, type OngoingItem } from '../../src/data/research-page';
import { resolveLocalizedDeep } from '../../src/lib/facts';
import { loadFactSource } from '../helpers/fact-source';
import { renderAstro } from './helpers';

const ongoing: readonly OngoingItem[] = resolveLocalizedDeep(researchPage.ongoing, loadFactSource());
const render = (lang: 'ko' | 'en', items: readonly OngoingItem[] = ongoing) => renderAstro(InProgressList, { props: { lang, items } });
const rowsOf = (html: string) => html.split(/<li(?=[^>]*data-item=)/).slice(1);
const planned: OngoingItem = {
  id: 'next-paper', state: 'planned', status: RESEARCH_STATUS.planned, href: null,
  title: { ko: '다음 논문', en: 'The next paper' }, body: { ko: '한 줄 설명입니다.', en: 'One line about it.' },
};

describe('InProgressList.astro: what is still being written', () => {
  it('names the section and shows each item with its state in the page language only', async () => {
    for (const [lang, other, title] of [['ko', 'en', '진행 중인 연구'], ['en', 'ko', 'Work in progress']] as const) {
      const html = await render(lang, [...ongoing, planned]);
      expect(html).toMatch(/<section id="in-progress" aria-labelledby="in-progress-title"/);
      expect(html).toMatch(new RegExp(`<h2 id="in-progress-title"[^>]*>${title}</h2>`));
      const rows = rowsOf(html);
      expect(rows).toHaveLength(ongoing.length + 1);
      [...ongoing, planned].forEach((item, i) => {
        expect(rows[i]).toContain(`data-item="${item.id}"`);
        for (const words of [item.status, item.title, item.body]) {
          expect(rows[i]).toContain(`>${words[lang]}<`);
          expect(rows[i]).not.toContain(`>${words[other]}<`);
        }
      });
    }
  });

  it('links an item where the view says, and leaves one without a page as text', async () => {
    const [linked, plain] = rowsOf(await render('en', [{ ...planned, href: '/en/game/research/x/' }, planned]));
    expect(linked).toMatch(/<h3[^>]*><a\b[^>]*href="\/en\/game\/research\/x\/"[^>]*>The next paper<\/a><\/h3>/);
    expect(plain).toMatch(/<h3[^>]*>The next paper<\/h3>/);
    expect(plain).not.toMatch(/<a\b/);
  });

  // owner 2026-10-06: a title that may still change says so
  it('marks a tentative title as one, and only that', async () => {
    const titled = (tentative: boolean): OngoingItem => ({ ...planned, workTitle: { tentative, text: { ko: '가칭', en: 'A Tentative Name' } } });
    expect(await render('ko', [titled(true)])).toContain('가제: 가칭');
    expect(await render('en', [titled(true)])).toContain('Working title: A Tentative Name');
    expect(await render('en', [titled(false)])).not.toMatch(/Working title|A Tentative Name/);
  });

  // owner 2026-12-10 and 2026-12-20: the accepted PUBG paper and the approved thesis are listed with the papers
  it('holds no accepted paper and no thesis', async () => {
    expect(await render('ko')).not.toMatch(/PUBG|석사 학위논문|가제/);
    expect(await render('en')).not.toMatch(/PUBG|M\.S\. thesis|Working title/);
  });
});
