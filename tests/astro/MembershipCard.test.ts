import { describe, expect, it } from 'vitest';
import MembershipCard from '../../src/components/player-log/MembershipCard.astro';
import { renderAstro } from './helpers';

const FIELDS = [
  { label: 'NAME', value: '백성은 · Lunecid' },
  { label: 'CLASS', value: '게임 데이터 분석가 · 연구자' },
  { label: 'FAVORITE', value: '레미엘 · 유라 · 모나' },
];
const props = { fields: FIELDS, sticker: 'CoG 2026 ORAL', memberSince: 'MEMBER SINCE 2025', photoAlt: '백성은 증명사진' };
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

describe('MembershipCard', () => {
  it('a dark board named after its title, with the fields as a dl, the sticker and the year', async () => {
    const html = await renderAstro(MembershipCard, { props: { ...props, headingLevel: 2 } });
    expect(html).toMatch(/<article[^>]*class="mcard board"[^>]*aria-label="Player Data Lab Membership Card"/);
    expect(html).toMatch(/<h2[^>]*class="mcard__title"[^>]*lang="en"[^>]*>Player Data Lab\s*<small[^>]*>Membership Card<\/small><\/h2>/);
    expect([...html.matchAll(/<dt[^>]*lang="en"[^>]*>([^<]*)<\/dt>/g)].map((m) => m[1])).toEqual(FIELDS.map((field) => field.label));
    expect([...html.matchAll(/<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => text(m[1]))).toEqual(FIELDS.map((field) => field.value));
    expect(text(/<p[^>]*class="mcard__foot"[\s\S]*?<\/p>/.exec(html)?.[0] ?? '')).toBe('MEMBER SINCE 2025 CoG 2026 ORAL');
    // the sticker's mark is decoration
    expect(html).toMatch(/class="mcard__sticker ach"[^>]*><svg[^>]*aria-hidden="true"/);
  });

  it('a value breaks only between its parts', async () => {
    const html = await renderAstro(MembershipCard, { props });
    expect([...html.matchAll(/class="mcard__part"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual([
      '백성은 ·', 'Lunecid', '게임 데이터 분석가 ·', '연구자', '레미엘 ·', '유라 ·', '모나',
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

  it('defaults to an h3 heading', async () => {
    const html = await renderAstro(MembershipCard, { props });
    expect(html).toMatch(/<h3[^>]*class="mcard__title"/);
    expect(html).not.toMatch(/<h2[\s>]/);
  });
});
