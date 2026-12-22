import { describe, expect, it } from 'vitest';
import { paperSheetHtml } from '../../scripts/fonts/glyphs.mjs';
import PageTurner from '../../src/components/research/PageTurner.astro';
import PaperEnd from '../../src/components/research/PaperEnd.astro';
import PaperSheet from '../../src/components/research/PaperSheet.astro';
import Phrases from '../../src/components/research/Phrases.astro';
import Unbroken from '../../src/components/research/Unbroken.astro';
import type { AbstractSheet } from '../../src/lib/publications';
import { readSource, renderAstro } from './helpers';

// A paper's abstract as prints on the museum's wall: what a paper's first page has, and nothing the page around it already
// says (links, talk, state, BibTeX). The English sheet lies on top, on Korean pages the Korean one is under it.

const TITLE = 'Kill-Conditioned Engagement Outcome Prediction in League of Legends Under Minute-Resolution Public Telemetry';
const TITLE_KO = '1분 해상도 공개 텔레메트리에서의 리그 오브 레전드 킬 조건부 교전 결과 예측';
const ABSTRACT = 'We study how much pre-engagement signal is recoverable from the public Riot API.';
const ABSTRACT_KO = '공개 Riot API에서 교전 전 신호가 얼마나 복원되는지 살펴본다.';

const en: AbstractSheet = {
  lang: 'en',
  running: { text: '2026 IEEE Conference on Games (CoG)', lang: 'en' },
  title: TITLE,
  inKorean: false,
  authors: [
    { name: 'Seongeun Baek', me: true, affiliation: ['Pusan National University', 'South Korea'] },
    { name: 'Joonho Kwon', me: false, affiliation: ['Pusan National University', 'South Korea'] },
  ],
  label: 'Abstract',
  text: [ABSTRACT],
  terms: { label: 'Index Terms', items: ['League of Legends', 'esports analytics', 'engagement-outcome prediction', 'public game telemetry'] },
  translated: false,
};
const ko: AbstractSheet = { ...en, lang: 'ko', title: TITLE_KO, authors: [], label: '국문 초록', text: [ABSTRACT_KO], terms: null, translated: true };

const render = (lang: 'ko' | 'en', sheets: AbstractSheet[]) => renderAstro(PaperSheet, { props: { lang, id: 'cog-2026-engagement', sheets } });
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
/** The headings in order: 'h3 …', 'h4 Abstract—'. */
const headings = (html: string) => [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => `h${m[1]} ${text(m[2]!).trim()}`);
/** Each sheet's own HTML, in the order they stand in the markup. */
const sheetsOf = (html: string) => html.split(/(?=<div class="paper__sheet")/).slice(1);

describe('PaperSheet.astro', () => {
  it('en: running head, the true title as the sheet’s heading, the authors with their affiliation, no e-mail, nothing to turn', async () => {
    const html = await render('en', [en]);
    expect(html).toMatch(/<p class="paper__running"[^>]*lang="en"[^>]*>2026 IEEE Conference on Games \(CoG\)<\/p>/);
    expect(html).toMatch(/<article\b(?=[^>]*aria-labelledby="paper-title-en")(?=[^>]*data-paper="cog-2026-engagement")/);
    expect(html).toMatch(new RegExp(`<h3(?=[^>]*id="paper-title-en")[^>]*>${TITLE}</h3>`));
    expect(headings(html)).toEqual([`h3 ${TITLE}`, 'h4 Abstract—', 'h4 Index Terms—']);
    expect(html).toMatch(/<ul(?=[^>]*class="paper__authors")(?=[^>]*aria-label="Authors")[^>]*>/);
    expect(html.match(/class="paper__author-name"[^>]*>(Seongeun Baek|Joonho Kwon)</g)).toHaveLength(2);
    expect(html.match(/class="paper__affil"[^>]*>Pusan National University</g)).toHaveLength(2);
    expect(html).not.toMatch(/mailto:|[a-z0-9]@[a-z]/i);
    expect(html).not.toMatch(/data-turn|<button\b|[가-힣]/);
    expect(sheetsOf(html)).toHaveLength(1);
  });

  it('"Abstract—" and "Index Terms—" are headings run into the text of their parts, which are no regions of their own', async () => {
    const html = await render('en', [en]);
    expect(html).toMatch(/<div class="paper__block"[^>]*>\s*<h4[^>]*id="abstract-en"[^>]*>Abstract<span aria-hidden="true"[^>]*>—<\/span><\/h4><p class="paper__text"[^>]*>We study/);
    expect(html).toMatch(/<div class="paper__block paper__block--terms"[^>]*>\s*<h4[^>]*id="terms-en"[^>]*>Index Terms<span aria-hidden="true"[^>]*>—<\/span><\/h4><p class="paper__text"[^>]*>League of Legends, esports analytics/);
    expect(html).not.toContain('<section'); // the page's own section is called Abstract already
    expect(await render('en', [{ ...en, terms: null }])).not.toContain('Index Terms');
  });

  it('ko: the English sheet on top, the Korean title and abstract on the one under it, the button that turns to it before both', async () => {
    const html = await render('ko', [en, ko]);
    const [first, second, ...more] = sheetsOf(html);
    expect(more).toEqual([]);
    expect(first).toMatch(/^<div class="paper__sheet"(?=[^>]*lang="en")(?=[^>]*data-sheet)/);
    expect(headings(first!)).toEqual([`h3 ${TITLE}`, 'h4 Abstract—', 'h4 Index Terms—']);
    expect(first).not.toMatch(/[가-힣]/);
    expect(second).toMatch(/^<div class="paper__sheet"(?=[^>]*lang="ko")(?=[^>]*data-sheet)/);
    expect(headings(second!)).toEqual([`h3 ${TITLE_KO}`, 'h4 국문 초록—']);
    expect(second).toContain(ABSTRACT_KO);
    expect(second).not.toContain('paper__authors'); // the names are on the sheet before it
    expect(html.indexOf('data-turn-go')).toBeLessThan(html.indexOf('class="paper__sheet"'));
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a translation without a title of its own starts with its text', async () => {
    expect(headings(sheetsOf(await render('ko', [en, { ...ko, title: null }]))[1]!)).toEqual(['h4 국문 초록—']);
  });

  it('is one article the font build finds, with all the Hangul of the sheets inside', async () => {
    const html = await render('ko', [en, ko]);
    expect(html.match(/<article\b/g)).toHaveLength(1);
    for (const words of [TITLE_KO, '국문 초록', ABSTRACT_KO]) expect(paperSheetHtml(html), words).toContain(words);
  });

  it('is set like print: Times-like serif, English justified on a full column only, Korean in its own serif and upright', () => {
    const src = readSource('src/components/research/PaperSheet.astro');
    const tokens = readSource('src/styles/tokens.css');
    expect(tokens).toMatch(/--font-paper: "Times New Roman", Times, "TeX Gyre Termes", "Nimbus Roman", "Liberation Serif",\s*"Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", "Batang", serif;/);
    expect(tokens).toMatch(/--font-paper-ko: "SB Serif KR", var\(--font-paper\);/);
    expect(src).toMatch(/\.paper \{[^}]*font-family: var\(--font-paper\);[^}]*font-size: var\(--fs-body\);[^}]*line-height: 1\.5;/);
    // a justified line on a phone opens wide gaps between its words
    expect(src).toMatch(/@media \(min-width: 40rem\) \{ \.paper__block:lang\(en\) \{ text-align: justify; \} \}/);
    expect(src.match(/text-align: justify/g)).toHaveLength(1);
    expect(src).toMatch(/\.paper__block:lang\(en\) \{ hyphens: auto;/);
    expect(src).toMatch(/\.paper__sheet:lang\(ko\)[^{]*\{ font-family: var\(--font-paper-ko\); \}/);
    expect(src).toMatch(/\.paper \.paper__runin:lang\(ko\) \{ font-style: normal; \}/);
    expect(src).not.toMatch(/@import|@font-face|fonts\.googleapis/);
  });
});

// A paper written in Korean has a Korean first page of its own: that is its second sheet. Its English page marks the English
// title "(in Korean)". The thesis abstract has three paragraphs: the first runs in after the label, the others are indented.
describe('PaperSheet.astro: a paper written in Korean', () => {
  const THESIS_EN = 'A Study on Defining and Predicting Engagement Value Based on Win Probability Change in League of Legends';
  const THESIS_KO = '리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구';
  const thesisEn: AbstractSheet = {
    ...en,
    running: { text: 'M.S. thesis, Graduate School of Data Science, Pusan National University', lang: 'en' },
    title: THESIS_EN,
    authors: [{ name: 'Seongeun Baek', me: true, affiliation: ['Department of Data Science', 'Graduate School of Data Science', 'Pusan National University'] }],
    text: ['First English paragraph.', 'Second English paragraph.', 'Third English paragraph.'],
    terms: { label: 'Keywords', items: ['League of Legends', 'engagement value'] },
  };
  const thesisKo: AbstractSheet = {
    ...thesisEn,
    lang: 'ko',
    running: { text: '부산대학교 데이터사이언스전문대학원 석사 학위논문', lang: 'ko' },
    title: THESIS_KO,
    authors: [{ name: '백성은', me: true, affiliation: ['부산대학교 데이터사이언스전문대학원 데이터사이언스학과'] }],
    label: '국문 초록',
    text: ['첫째 문단.', '둘째 문단.', '셋째 문단.'],
    terms: { label: '주요어', items: ['리그 오브 레전드', '교전 가치'] },
  };

  it('ko: the second sheet has its Korean venue, title, names and 주요어 line', async () => {
    const [first, second] = sheetsOf(await render('ko', [thesisEn, thesisKo]));
    expect(headings(first!)).toEqual([`h3 ${THESIS_EN}`, 'h4 Abstract—', 'h4 Keywords—']);
    expect(first).not.toMatch(/in Korean|한국어/);
    expect(second).toMatch(/<p class="paper__running"[^>]*lang="ko"[^>]*>부산대학교 데이터사이언스전문대학원 석사 학위논문<\/p>/);
    expect(headings(second!)).toEqual([`h3 ${THESIS_KO}`, 'h4 국문 초록—', 'h4 주요어—']);
    expect(second).toMatch(/<ul(?=[^>]*class="paper__authors")(?=[^>]*aria-label="저자")[^>]*>/);
    expect(second).toMatch(/class="paper__author-name"[^>]*>백성은</);
    expect(second).toMatch(/<h4 id="terms-ko"[^>]*>주요어<span aria-hidden="true"[^>]*>—<\/span><\/h4><p class="paper__text"[^>]*>리그 오브 레전드, 교전 가치<\/p>/);
    // three paragraphs: one runs in, two follow
    expect(second).toMatch(/<p class="paper__text"[^>]*>첫째 문단\.<\/p><p class="paper__text paper__text--more"[^>]*>둘째 문단\.<\/p><p class="paper__text paper__text--more"[^>]*>셋째 문단\.<\/p>/);
  });

  it('en: the English title marked (in Korean) on its last word; no Korean', async () => {
    const html = await render('en', [{ ...thesisEn, inKorean: true }]);
    expect(html).toMatch(new RegExp(`<h3[^>]*>${THESIS_EN}<span class="paper__title-lang"[^>]*>(?:&nbsp;|\u00A0)\\(in Korean\\)</span></h3>`));
    expect(html).not.toMatch(/[가-힣]/);
    expect(html.match(/class="paper__text paper__text--more"/g)).toHaveLength(2);
  });

  it('Korean affiliations stand upright (the English ones are italic), later paragraphs are indented', () => {
    const src = readSource('src/components/research/PaperSheet.astro');
    expect(src).toMatch(/\.paper__affil \{[^}]*font-style: italic;/);
    expect(src).toMatch(/\.paper__affil:lang\(ko\) \{ font-style: normal; \}/);
    expect(src).toMatch(/\.paper__text--more \{[^}]*text-indent:/);
  });
});

describe('PageTurner.astro: the sheets of an abstract, one at a time', () => {
  const slots = { default: '<p data-sheet>one</p><p data-sheet>two</p>' };
  const button = (html: string) => text(/<button\b[^>]*data-turn-go[^>]*>([\s\S]*?)<\/button>/.exec(html)?.[1] ?? '').replace(/&nbsp;|\u00A0/g, ' ').trim();

  it('says which page is read and what the other one is: a translation of an English paper, the own abstract of a Korean one', async () => {
    const html = await renderAstro(PageTurner, { props: { lang: 'ko', sheets: [en, ko] }, slots });
    expect(html).toMatch(/<div class="turn"(?=[^>]*data-turn)(?=[^>]*data-at="1")/);
    expect(button(html)).toBe('다음 장 · 국문 번역 → ← 앞 장 · 영문 초록');
    expect(text(/<p[^>]*role="status"[^>]*>([\s\S]*?)<\/p>/.exec(html)![1]!).replace(/&nbsp;|\u00A0/g, ' ')).toBe('1 / 2, 영문 초록');
    expect(button(await renderAstro(PageTurner, { props: { lang: 'ko', sheets: [en, { ...ko, translated: false }] }, slots }))).toBe('다음 장 · 국문 초록 → ← 앞 장 · 영문 초록');
    expect(html).toMatch(/class="turn__foot"[^>]*data-screen-only/); // a button does nothing on paper
  });

  it('one sheet needs no button', async () => {
    const html = await renderAstro(PageTurner, { props: { lang: 'en', sheets: [en] }, slots });
    expect(html).toContain('<p data-sheet>one</p>');
    expect(html).not.toMatch(/data-turn/);
  });

  it('the sheets lie on each other only on a screen with JavaScript; paper and a page without it show both', () => {
    const css = /<style>([\s\S]*)<\/style>/.exec(readSource('src/components/research/PageTurner.astro'))![1]!;
    const from = css.indexOf('@media screen {');
    const screen = css.slice(from, css.indexOf('\n  }\n', from));
    // the live behaviour is in e2e/abstract-turn; here every rule that hides, stacks or turns asks for the script
    const rules = screen.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((rule) => rule.split('{').at(-2)?.trim() ?? '').filter((selector) => selector && !selector.startsWith('@media'));
    expect(rules.length).toBeGreaterThan(12);
    for (const selector of rules.flatMap((list) => list.split(/,\n/))) expect(selector.trim()).toMatch(/^:global\(html\.js/);
    expect(css.replace(screen, '')).not.toMatch(/visibility|grid-area|rotateY/);
  });
});

describe('Unbroken.astro: running text whose lines never turn at a joint (src/lib/whole.ts)', () => {
  it('wraps each joint by itself and leaves the text as it is', async () => {
    const text = '한국 상위 솔로 랭크 209,999경기(교전 652,286개)를 패치순으로 나누어';
    const html = await renderAstro(Unbroken, { props: { text } });
    expect([...html.matchAll(/<span class="whole"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])).toEqual([')를']);
    expect(html.replace(/<[^>]+>/g, ''), 'a copy of the text is exact').toBe(text);
  });

  it('marks a Korean word on an English page as Korean', async () => {
    const text = 'ranked by the dashboard total (합계). The horizontal axis';
    const html = await renderAstro(Unbroken, { props: { text, lang: 'en' } });
    expect(html).toContain('(<span lang="ko">합계</span>).');
    expect(await renderAstro(Unbroken, { props: { text } })).not.toContain('lang=');
  });
});

describe('Phrases.astro: a line that turns between its phrases', () => {
  it.each([
    ['구두 발표 · 스페인 마드리드 · 2026.09.01–04', ['구두 발표 ·', '스페인 마드리드 ·', '2026.09.01–04']],
    // a line with middots never turns at a comma: the comma belongs to a place or a date
    ['Oral presentation · Madrid, Spain · Sep 1–4, 2026', ['Oral presentation ·', 'Madrid, Spain ·', 'Sep 1–4, 2026']],
    ['13,948경기\u00A0· 팀-단계 샘플 817,766개', ['13,948경기\u00A0·', '팀-\u2060단계 샘플 817,766개']],
    ['Department of Data Science, Pusan National University', ['Department of Data Science,', 'Pusan National University']],
    ['학위 수여 뒤 도서관 등록 예정', ['학위 수여 뒤 도서관 등록 예정']],
  ])('%s', async (text, phrases) => {
    const html = await renderAstro(Phrases, { props: { text } });
    expect([...html.matchAll(/<span class="phrase"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])).toEqual(phrases);
    expect(html.replace(/<[^>]+>|\u2060/g, ''), 'nothing visible is added').toBe(text);
  });
});

describe('PaperEnd.astro: the reader has reached the end of the paper', () => {
  it('is a mark without content that says so once, under the trigger name the stored progress knows', async () => {
    const html = await renderAstro(PaperEnd);
    expect(html).toMatch(/<div class="end" data-paper-end aria-hidden="true"[^>]*><\/div>/);
    const src = readSource('src/components/research/PaperEnd.astro');
    expect(src.match(/emitTrigger\('finish-cog-story'\)/g)).toHaveLength(1);
    expect(src).toContain('observer.disconnect()');
    // it takes room, or it would never come into view
    expect(src).toMatch(/\.end \{ height: 1px; \}/);
  });

  it('closes the text of both versions, before the way on', () => {
    for (const [view, way] of [['game', '<NextWork'], ['data', '<Ways']] as const) {
      const src = readSource(`src/views/${view}/PaperView.astro`);
      expect(src.match(/<PaperEnd \/>/g), view).toHaveLength(1);
      expect(src.indexOf('<PaperEnd />'), view).toBeGreaterThan(src.indexOf('<BibtexBlock'));
      expect(src.indexOf('<PaperEnd />'), view).toBeLessThan(src.indexOf(way));
    }
  });
});
