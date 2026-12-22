import { describe, expect, it } from 'vitest';
import { paperSheetHtml } from '../../scripts/fonts/glyphs.mjs';
import PaperEnd from '../../src/components/research/PaperEnd.astro';
import PaperSheet from '../../src/components/research/PaperSheet.astro';
import Phrases from '../../src/components/research/Phrases.astro';
import Unbroken from '../../src/components/research/Unbroken.astro';
import type { PaperPageData } from '../../src/lib/publications';
import { readSource, renderAstro } from './helpers';

// The first page of a paper as a print on the museum's wall: what a paper's first page has, and nothing the page around it
// already says (links, talk, state, BibTeX).

const TITLE = 'Kill-Conditioned Engagement Outcome Prediction in League of Legends Under Minute-Resolution Public Telemetry';
const ABSTRACT = 'We study how much pre-engagement signal is recoverable from the public Riot API.';
const ABSTRACT_KO = '공개 Riot API에서 교전 전 신호가 얼마나 복원되는지 살펴본다.';

const en: PaperPageData = {
  id: 'cog-2026-engagement',
  venueLine: '2026 IEEE Conference on Games (CoG)',
  title: TITLE,
  titleKo: null,
  authors: [
    { name: 'Seongeun Baek', me: true, affiliation: ['Pusan National University', 'South Korea'] },
    { name: 'Joonho Kwon', me: false, affiliation: ['Pusan National University', 'South Korea'] },
  ],
  abstract: ABSTRACT,
  keywords: ['League of Legends', 'esports analytics', 'engagement-outcome prediction', 'public game telemetry'],
  abstractKo: null,
  presentation: 'Oral presentation · Madrid, Spain · Sep 1–4, 2026',
  statusNote: 'To appear in IEEE Xplore',
  code: 'https://github.com/Lunecid/lol-engagement-cog2026',
  doi: '10.1109/CoG00000.2026.0000000',
  pdf: '/papers/cog-2026.pdf',
  bibtex: '@inproceedings{baek2026killconditioned,\n  author    = {Baek, Seongeun and Kwon, Joonho},\n  year      = {2026}\n}',
};

const ko: PaperPageData = {
  ...en,
  titleKo: '1분 해상도 공개 텔레메트리에서의 리그 오브 레전드 킬 조건부 교전 결과 예측',
  abstractKo: ABSTRACT_KO,
};

const render = (lang: 'ko' | 'en', paper: PaperPageData) => renderAstro(PaperSheet, { props: { lang, paper } });
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
/** The sheet's headings in order: 'h2 …', 'h3 Abstract—'. */
const headings = (html: string) => [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => `h${m[1]} ${text(m[2]!).trim()}`);

describe('PaperSheet.astro', () => {
  it('en: running head, the true title as the sheet’s heading, the authors with their affiliation, no e-mail', async () => {
    const html = await render('en', en);
    expect(html).toMatch(/<p class="paper__running"[^>]*lang="en"[^>]*>2026 IEEE Conference on Games \(CoG\)<\/p>/);
    expect(html).toMatch(/<article\b(?=[^>]*aria-labelledby="paper-title")(?=[^>]*data-paper="cog-2026-engagement")/);
    expect(html).toMatch(new RegExp(`<h2(?=[^>]*id="paper-title")(?=[^>]*lang="en")[^>]*>${TITLE}</h2>`));
    expect(headings(html)).toEqual([`h2 ${TITLE}`, 'h3 Abstract—', 'h3 Index Terms—']);
    expect(html).toMatch(/<ul(?=[^>]*class="paper__authors")(?=[^>]*aria-label="Authors")[^>]*>/);
    expect(html.match(/class="paper__author-name"[^>]*>(Seongeun Baek|Joonho Kwon)</g)).toHaveLength(2);
    expect(html.match(/class="paper__affil"[^>]*>Pusan National University</g)).toHaveLength(2);
    expect(html).not.toMatch(/mailto:|[a-z0-9]@[a-z]/i);
    expect(html).not.toMatch(/paper__gloss|국문/);
  });

  it('"Abstract—" and "Index Terms—" are headings run into the text of their labelled sections', async () => {
    const html = await render('en', en);
    expect(html).toMatch(
      /<section(?=[^>]*id="abstract")(?=[^>]*lang="en")(?=[^>]*aria-labelledby="abstract-label")[^>]*>\s*<h3[^>]*id="abstract-label"[^>]*>Abstract<span aria-hidden="true"[^>]*>—<\/span><\/h3><p class="paper__text"[^>]*>We study/,
    );
    expect(html).toMatch(
      /<section(?=[^>]*lang="en")(?=[^>]*aria-labelledby="index-terms-label")[^>]*>\s*<h3[^>]*id="index-terms-label"[^>]*>Index Terms<span aria-hidden="true"[^>]*>—<\/span><\/h3><p class="paper__text"[^>]*>League of Legends, esports analytics, engagement-outcome prediction, public game telemetry<\/p>/,
    );
    expect(await render('en', { ...en, keywords: [] })).not.toContain('Index Terms');
  });

  it('ko: the Korean title under the English one, marked (국문 제목), and the Korean abstract after the English one', async () => {
    const html = await render('ko', ko);
    expect(html).toMatch(/<p class="paper__gloss"[^>]*lang="ko"[^>]*>1분 해상도[^<]*예측 <span class="paper__mark"[^>]*>\(국문 제목\)<\/span><\/p>/);
    expect(html).toMatch(/<ul(?=[^>]*class="paper__authors")(?=[^>]*aria-label="저자")[^>]*>/);
    expect(headings(html)).toEqual([`h2 ${TITLE}`, 'h3 Abstract—', 'h3 Index Terms—', 'h3 국문 초록—']);
    expect(html).toMatch(/<section(?=[^>]*lang="ko")(?=[^>]*aria-labelledby="abstract-ko-label")[^>]*>[\s\S]*?<p class="paper__text"[^>]*>공개 Riot API/);
    // only the English abstract is an anchor, so the Korean and the English page have the same ones
    expect([...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1])).toEqual(['abstract']);
  });

  it('is one article the font build finds, with all the Hangul of the sheet inside', async () => {
    const html = await render('ko', ko);
    expect(html.match(/<article\b/g)).toHaveLength(1);
    for (const words of ['1분 해상도', '국문 제목', '국문 초록', ABSTRACT_KO]) expect(paperSheetHtml(html), words).toContain(words);
  });

  it('says nothing the label and the page around it say: no links, no talk, no state, no BibTeX', async () => {
    for (const html of [await render('en', en), await render('ko', ko)]) {
      expect(html).not.toMatch(/<a\b|<button\b|<script\b|data-paper-end|doi\.org|\.pdf/);
      for (const words of [en.presentation!, en.statusNote!, '@inproceedings']) expect(text(html)).not.toContain(words);
    }
  });

  it('is set like print: Times-like serif, English justified on a full column only, Korean in its own serif and upright', () => {
    const src = readSource('src/components/research/PaperSheet.astro');
    const tokens = readSource('src/styles/tokens.css');
    expect(tokens).toMatch(/--font-paper: "Times New Roman", Times, "TeX Gyre Termes", "Nimbus Roman", "Liberation Serif",\s*"Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", "Batang", serif;/);
    expect(tokens).toMatch(/--font-paper-ko: "SB Serif KR", var\(--font-paper\);/);
    expect(src).toMatch(/\.paper \{[^}]*font-family: var\(--font-paper\);[^}]*font-size: var\(--fs-body\);[^}]*line-height: 1\.5;/);
    // a justified line on a phone opens wide gaps between its words (fix round 1)
    expect(src).toMatch(/@media \(min-width: 40rem\) \{ \.paper__block:lang\(en\) \{ text-align: justify; \} \}/);
    expect(src.match(/text-align: justify/g)).toHaveLength(1);
    expect(src).toMatch(/\.paper__block:lang\(en\) \{ hyphens: auto;/);
    expect(src).toMatch(/\.paper \[lang="ko"\] \{ font-family: var\(--font-paper-ko\); \}/);
    expect(src).toMatch(/\.paper \.paper__runin:lang\(ko\) \{ font-style: normal; \}/);
    expect(src).not.toMatch(/@import|@font-face|fonts\.googleapis/);
  });
});

// owner 2026-12-20: a paper written in Korean leads its Korean page with the Korean title, names, abstract and 주요어 line,
// the English ones second; its English page marks the English title "(in Korean)". The thesis abstract has three
// paragraphs: the first runs in after the label, the others are indented.
describe('PaperSheet.astro: a paper written in Korean', () => {
  const TITLE_EN = 'A Study on Defining and Predicting Engagement Value Based on Win Probability Change in League of Legends';
  const TITLE_KO = '리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구';
  const thesisEn: PaperPageData = {
    ...en,
    id: 'ms-thesis-engagement-value',
    venueLine: 'M.S. thesis, Graduate School of Data Science, Pusan National University',
    title: TITLE_EN,
    inKorean: true,
    authors: [{ name: 'Seongeun Baek', me: true, affiliation: ['Department of Data Science', 'Graduate School of Data Science', 'Pusan National University'] }],
    abstract: 'First English paragraph.\nSecond English paragraph.\nThird English paragraph.',
    keywords: ['League of Legends', 'engagement value'],
    keywordsRunIn: 'Keywords',
    presentation: null,
    statusNote: 'To be deposited in the library after the degree',
    code: null,
    doi: null,
    pdf: null,
  };
  const thesisKo: PaperPageData = {
    ...thesisEn,
    venueLine: '부산대학교 데이터사이언스전문대학원 석사 학위논문',
    venueLang: 'ko',
    title: TITLE_KO,
    titleLang: 'ko',
    titleEn: TITLE_EN,
    inKorean: false,
    authors: [{ name: '백성은', me: true, affiliation: ['부산대학교 데이터사이언스전문대학원 데이터사이언스학과'] }],
    authorsLang: 'ko',
    abstractKo: '첫째 문단.\n둘째 문단.\n셋째 문단.',
    keywordsKo: { runIn: '주요어', items: ['리그 오브 레전드', '교전 가치'] },
    koreanFirst: true,
    statusNote: '학위 수여 뒤 도서관 등록 예정',
  };

  it('ko: Korean title and names, the English title marked (영문 제목), the Korean parts before the English ones', async () => {
    const html = await render('ko', thesisKo);
    expect(html).toMatch(/<p class="paper__running"[^>]*lang="ko"[^>]*>부산대학교 데이터사이언스전문대학원 석사 학위논문<\/p>/);
    expect(html).toMatch(new RegExp(`<h2(?=[^>]*id="paper-title")(?=[^>]*lang="ko")[^>]*>${TITLE_KO}</h2>`));
    expect(html).toMatch(new RegExp(`<p class="paper__gloss"[^>]*lang="en"[^>]*>${TITLE_EN} <span class="paper__mark"[^>]*lang="ko"[^>]*>\\(영문 제목\\)</span></p>`));
    expect(html).toMatch(/<ul(?=[^>]*class="paper__authors")(?=[^>]*lang="ko")[^>]*>/);
    expect(html).toMatch(/class="paper__author-name"[^>]*>백성은</);
    expect(html).not.toMatch(/국문 제목|in Korean/);
    expect(headings(html)).toEqual([`h2 ${TITLE_KO}`, 'h3 국문 초록—', 'h3 주요어—', 'h3 Abstract—', 'h3 Keywords—']);
    expect(html).toMatch(/<h3 id="keywords-ko-label"[^>]*>주요어<span aria-hidden="true"[^>]*>—<\/span><\/h3><p class="paper__text"[^>]*>리그 오브 레전드, 교전 가치<\/p>/);
    // three paragraphs a language: one runs in, two follow
    expect(html).toMatch(/<p class="paper__text"[^>]*>첫째 문단\.<\/p><p class="paper__text paper__text--more"[^>]*>둘째 문단\.<\/p><p class="paper__text paper__text--more"[^>]*>셋째 문단\.<\/p>/);
    expect(html.match(/class="paper__text paper__text--more"/g)).toHaveLength(4);
  });

  it('en: the English title marked (in Korean) on its last word; no Korean block', async () => {
    const html = await render('en', thesisEn);
    expect(html).toMatch(new RegExp(`<h2(?=[^>]*lang="en")[^>]*>${TITLE_EN}<span class="paper__title-lang"[^>]*>(?:&nbsp;|\u00A0)\\(in Korean\\)</span></h2>`));
    expect(html).toMatch(/<p class="paper__running"[^>]*lang="en"[^>]*>M\.S\. thesis, Graduate School of Data Science, Pusan National University<\/p>/);
    expect(headings(html).slice(1)).toEqual(['h3 Abstract—', 'h3 Keywords—']);
    expect(html).not.toMatch(/[가-힣]/);
    expect(html.match(/class="paper__text paper__text--more"/g)).toHaveLength(2);
  });

  it('Korean affiliations stand upright (the English ones are italic), later paragraphs are indented', () => {
    const src = readSource('src/components/research/PaperSheet.astro');
    expect(src).toMatch(/\.paper__affil \{[^}]*font-style: italic;/);
    expect(src).toMatch(/\.paper__authors:lang\(ko\) \.paper__affil \{ font-style: normal; \}/);
    expect(src).toMatch(/\.paper__text--more \{[^}]*text-indent:/);
  });
});

describe('Unbroken.astro: running text whose lines never turn before a particle or inside a range or a pair of words', () => {
  const kept = (html: string) => [...html.matchAll(/<span class="whole"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);
  const plain = (html: string) => html.replace(/<[^>]+>/g, '');

  it('keeps a closing bracket or a percent sign with the Korean particle after it, and ranges and joined words in one piece', async () => {
    for (const [text, whole] of [
      ['한국 상위 솔로 랭크 209,999경기(교전 652,286개)를 패치순으로 나누어', ['652,286개)를']],
      ['같은 경기에 속한 쌍이 3% 미만이고, 세 팀 안의 비율은 1%도 달라지지 않는다.', ['1%도']],
      ['(95% CI 0.004–0.012; nine cohorts of matches)', ['0.004–0.012;']],
      ['여섯 승리 확률 모델 간 93.5–94.7% 일치한다.', ['93.5–94.7%']],
      ['자기장·이동·경쟁 입력의 이득은 (승리 확률·경기 시간) 그대로', ['자기장·이동·경쟁', '확률·경기']],
      ['Python · scikit-learn, AUC 0.675 (paper) reported', []],
    ] as const) {
      const html = await renderAstro(Unbroken, { props: { text } });
      expect(kept(html), text).toEqual(whole);
      expect(plain(html), 'a copy of the text is exact').toBe(text);
    }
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
