import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import MembershipRow from '../../src/components/player-log/MembershipRow.astro';
import { membershipCard, playerLogCopy } from '../../src/data/copy/player-log';
import { resolveDeep } from '../../src/lib/facts';
import { loadFactSource } from '../helpers/fact-source';
import { renderAstro } from './helpers';

// jsdom ships no type declarations; the node project only needs its parser here.
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new (html: string) => { window: { document: Document } } };
const HEADLINE = { ko: '게임 데이터 분석가 · 연구자', en: 'Game Data Analyst · Researcher' };

async function render(lang: 'ko' | 'en', slots?: Record<string, string>): Promise<Document> {
  const card = membershipCard(resolveDeep(playerLogCopy[lang], lang, loadFactSource()).membership, HEADLINE[lang]);
  return new JSDOM(await renderAstro(MembershipRow, { props: { lang, card }, slots, url: lang === 'en' ? '/en/game/player-log/' : '/game/player-log/' })).window.document;
}
const row = (doc: Document) => doc.querySelector('section#membership');

describe('MembershipRow (the first row of the play log)', () => {
  it('a named section with the card: name, class, favourites, the oral and the year from the fact source', async () => {
    const ko = row(await render('ko'));
    expect(ko?.getAttribute('aria-label')).toBe('회원 카드');
    expect([...(ko?.querySelectorAll('dd') ?? [])].map((el) => el.textContent)).toEqual(['백성은 · Lunecid', HEADLINE.ko, '레미엘 · 유라 · 모나']);
    expect(ko?.querySelector('.mcard__sticker')?.textContent?.trim()).toBe('CoG 2026 ORAL');
    expect(ko?.querySelector('.mcard__since')?.textContent).toBe('MEMBER SINCE 2025');
    expect(ko?.querySelector('h2')?.textContent).toContain('Player Data Lab');

    const en = row(await render('en'));
    expect(en?.getAttribute('aria-label')).toBe('Membership card');
    expect([...(en?.querySelectorAll('dd') ?? [])].map((el) => el.textContent)).toEqual(['Seongeun Baek · Lunecid', HEADLINE.en, 'Remielle · Eula · Mona']);
    expect(en?.textContent).not.toMatch(/\p{Script=Hangul}/u);
  });

  it('the linked accounts stand beside the card, as its next sibling', async () => {
    const section = row(await render('ko', { accounts: '<div class="acct-links">accounts</div>' }));
    expect([...(section?.children ?? [])].map((el) => el.classList[0])).toEqual(['mcard', 'acct-links']);
  });

  it('without accounts the card is alone: no empty wrapper', async () => {
    expect(row(await render('ko'))?.children).toHaveLength(1);
  });
});
