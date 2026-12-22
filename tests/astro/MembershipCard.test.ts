import { describe, expect, it } from 'vitest';
import MembershipCard from '../../src/components/player-log/MembershipCard.astro';
import { renderAstro } from './helpers';

const FIELDS = [
  { label: '이름', value: '백성은 · Lunecid' },
  { label: '직업', value: '게이머 & 게임 데이터 분석가' },
  { label: '최애 캐릭터', value: '레미엘 · 유라 · 모나' },
];
const props = { title: 'Status', fields: FIELDS, talk: 'IEEE CoG 2026 구두 발표', photoAlt: '백성은 증명사진' };
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

describe('MembershipCard (the status window of the play log)', () => {
  it('a dark board under its title, with the fields as a dl and the talk below them', async () => {
    const html = await renderAstro(MembershipCard, { props });
    expect(html).toMatch(/<div class="mcard board"/);
    expect(html).toMatch(/<h2 id="status-title"[^>]*lang="en"[^>]*>Status<\/h2>/);
    expect([...html.matchAll(/<dt[^>]*>([^<]*)<\/dt>/g)].map((m) => m[1])).toEqual(FIELDS.map((field) => field.label));
    expect([...html.matchAll(/<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => text(m[1]!))).toEqual(FIELDS.map((field) => field.value));
    const talk = /<p[^>]*class="mcard__talk ach"[^>]*>([\s\S]*?)<\/p>/.exec(html)![1]!;
    expect(text(talk)).toBe(props.talk);
    expect(talk).toMatch(/<svg[^>]*aria-hidden="true"/); // the mark is decoration
  });

  it('a value breaks only between its parts', async () => {
    const html = await renderAstro(MembershipCard, { props });
    expect([...html.matchAll(/class="mcard__part"[^>]*>([^<]*)</g)].map((m) => text(m[1]!))).toEqual([
      '백성은 ·', 'Lunecid', '게이머 & 게임 데이터 분석가', '레미엘 ·', '유라 ·', '모나',
    ]);
  });

  it('the photo loads at once (it is near the top of the page) and keeps its size', async () => {
    const photo = /<img[^>]*>/.exec(await renderAstro(MembershipCard, { props }))?.[0] ?? '';
    expect(photo).toMatch(/alt="백성은 증명사진"/);
    expect(photo).toMatch(/loading="eager"/);
    expect(photo).toMatch(/\swidth="\d+"/);
    expect(photo).toMatch(/\sheight="\d+"/);
    expect(photo).toMatch(/\ssizes="[^"]+"/);
  });
});
