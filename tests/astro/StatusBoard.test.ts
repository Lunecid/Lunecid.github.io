import { describe, expect, it } from 'vitest';
import StatusBoard from '../../src/components/game/StatusBoard.astro';
import type { RecordsPerson } from '../../src/lib/records-page';
import { renderAstro } from './helpers';

const person: RecordsPerson = {
  name: '백성은',
  headline: '게이머 & 게임 데이터 분석가',
  status: ['2027년 2월 석사 졸업 예정', '2027년 3월 박사과정 진학 예정'],
  tagline: '이해하는 데이터를 만듭니다.',
  about: '석사과정에서 게임 데이터를 연구합니다.',
  documents: [
    { id: 'resume-ko', label: '국문 이력서 (2쪽)', href: '/cv/ko.pdf' },
    { id: 'resume-en', label: '영문 이력서 (1쪽)', href: '/cv/en.pdf' },
  ],
  contacts: [{ label: 'me@example.org', href: 'mailto:me@example.org' }],
};

describe('StatusBoard.astro', () => {
  it('section#profile, named by the name: the photo, the role, one line an event, the sentence, the PDFs, the contacts', async () => {
    const html = await renderAstro(StatusBoard, { props: { lang: 'ko', person } });
    expect(html).toMatch(/<section id="profile"[^>]*aria-labelledby="profile-title"/);
    expect(html).toMatch(/<h2 id="profile-title"[^>]*>백성은<\/h2>/);
    const order = ['<img', '백성은</h2>', '게임 데이터 분석가', '2027년 2월 석사 졸업 예정</span>', '2027년 3월 박사과정 진학 예정</span>', person.tagline, '/cv/ko.pdf', '/cv/en.pdf', 'mailto:me@example.org'].map((text) => html.indexOf(text));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('the photo has a text of its own and does not wait for scrolling', async () => {
    expect(await renderAstro(StatusBoard, { props: { lang: 'en', person } })).toMatch(/<img(?=[^>]*alt="[^"]+")(?=[^>]*loading="eager")(?=[^>]*width="\d+")(?=[^>]*height="\d+")/);
  });

  it('the first PDF is the one filled button', async () => {
    const html = await renderAstro(StatusBoard, { props: { lang: 'ko', person } });
    expect([...html.matchAll(/<a class="btn btn--fill" href="([^"]+)"/g)].map((m) => m[1])).toEqual(['/cv/ko.pdf']);
  });
});
