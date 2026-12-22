import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import MembershipRow from '../../src/components/player-log/MembershipRow.astro';
import { homeCopy } from '../../src/data/copy/home';
import { playerLogCopy } from '../../src/data/copy/player-log';
import { resolveDeep } from '../../src/lib/facts';
import { loadFactSource } from '../helpers/fact-source';
import { readSource, renderAstro } from './helpers';

// jsdom ships no type declarations; the node project only needs its parser here.
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new (html: string) => { window: { document: Document } } };

async function render(lang: 'ko' | 'en', slots?: Record<string, string>): Promise<Document> {
  const own = resolveDeep(playerLogCopy[lang], lang, loadFactSource()).status;
  const { role, status } = homeCopy[lang];
  const props = { lang, title: status.title, fields: [{ label: status.name, value: own.name }, { label: status.job, value: role }, own.favorite], talk: own.talk };
  return new JSDOM(await renderAstro(MembershipRow, { props, slots, url: lang === 'en' ? '/en/game/player-log/' : '/game/player-log/' })).window.document;
}
const row = (doc: Document) => doc.querySelector('section#membership');
const words = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('MembershipRow (the first row of the play log)', () => {
  it('a section named by the window: name, class and favourite characters, and the talk from the fact source', async () => {
    const ko = row(await render('ko'));
    expect(ko?.getAttribute('aria-labelledby')).toBe('status-title');
    expect(words(ko?.querySelector('#status-title'))).toBe('Status');
    expect([...(ko?.querySelectorAll('dt') ?? [])].map(words)).toEqual(['이름', '직업', '최애 캐릭터']);
    expect([...(ko?.querySelectorAll('dd') ?? [])].map(words)).toEqual(['백성은 · Lunecid', '게이머 & 게임 데이터 분석가', '레미엘 · 유라 · 모나']);
    expect(words(ko?.querySelector('.mcard__talk'))).toBe('IEEE CoG 2026 구두 발표');

    const en = row(await render('en'));
    expect([...(en?.querySelectorAll('dd') ?? [])].map(words)).toEqual(['Seongeun Baek · Lunecid', 'Gamer & Game Data Analyst', 'Remielle · Eula · Mona']);
    expect(words(en?.querySelector('.mcard__talk'))).toBe('IEEE CoG 2026 oral presentation');
    expect(en?.textContent).not.toMatch(/\p{Script=Hangul}/u);
  });

  it('the page takes the title, the labels and the role from the home, so the two windows say the same', () => {
    expect(readSource('src/views/game/PlayerLogView.astro')).toMatch(/const \{ role, status \} = homeCopy\[lang\];[\s\S]*title=\{status\.title\}[\s\S]*value: role \}/);
  });

  it('the linked accounts stand beside the window, as its next sibling', async () => {
    const section = row(await render('ko', { accounts: '<div class="acct-links">accounts</div>' }));
    expect([...(section?.children ?? [])].map((el) => el.classList[0])).toEqual(['mcard', 'acct-links']);
  });

  it('without accounts the window is alone: no empty wrapper', async () => {
    expect(row(await render('ko'))?.children).toHaveLength(1);
  });
});
