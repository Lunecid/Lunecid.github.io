import { describe, expect, it } from 'vitest';
import PublicationItem from '../../src/components/research/PublicationItem.astro';
import thumb from '../../src/assets/research/cog-2026/label-horizon.webp';
import type { AbstractSheet, PaperCardData } from '../../src/lib/publications';
import { readSource, renderAstro } from './helpers';

const english: AbstractSheet = {
  lang: 'en', running: { text: '2026 IEEE Conference on Games (CoG)', lang: 'en' }, title: 'A title', inKorean: false, authors: [], label: 'Abstract',
  text: ['We study how much pre-engagement signal is recoverable from the public Riot API.'], terms: null, translated: false,
};
const korean: AbstractSheet = { ...english, lang: 'ko', title: null, label: '국문 초록', text: ['공개 Riot API에서 교전 결과 예측에 쓸 수 있는 교전 전 신호가 얼마나 복원되는지 살펴본다.'], translated: true };

const ko: PaperCardData = {
  id: 'cog-2026-engagement',
  href: '/game/research/cog-2026-engagement/',
  caseId: 'cog-2026-engagement',
  title: 'Kill-Conditioned Engagement Outcome Prediction in League of Legends Under Minute-Resolution Public Telemetry',
  titleGloss: '1분 해상도 공개 텔레메트리에서의 리그 오브 레전드 킬 조건부 교전 결과 예측',
  authors: [
    { name: 'Seongeun Baek', me: true },
    { name: 'Joonho Kwon', me: false },
  ],
  venue: 'IEEE Conference on Games (CoG 2026)',
  venueShort: 'IEEE CoG 2026',
  year: 2026,
  talk: '구두 발표',
  tldr: '교전 직전 30초의 공개 Riot 기록만으로 교전 뒤 어느 팀이 이득을 볼지 예측했습니다.',
  sheets: [english, korean],
  bibtex: '@inproceedings{baek2026killconditioned,\n  author    = {Baek, Seongeun and Kwon, Joonho},\n  year      = {2026}\n}',
  pdf: null,
  doi: null,
  code: 'https://github.com/Lunecid/LOL_teamfight_Lab/tree/v1.0-cog2026',
  statusNote: 'IEEE Xplore 게재 예정',
  thumb,
  thumbAlt: '논문 그림 1. 킬 사건과 60초 타임라인 프레임이 하나의 교전이 된다.',
};

const en: PaperCardData = {
  ...ko,
  href: '/en/game/research/cog-2026-engagement/',
  titleGloss: null,
  tldr: 'Predicts which team gains from a fight using only 30 seconds of public telemetry.',
  sheets: [english],
  talk: 'Oral presentation',
  statusNote: 'To appear in IEEE Xplore',
  thumbAlt: 'Figure 1 of the paper.',
};

const render = (props: Record<string, unknown>) => renderAstro(PublicationItem, { props });

describe('PublicationItem.astro', () => {
  it('English title, gloss only on ko', async () => {
    const koHtml = await render({ lang: 'ko', paper: ko });
    expect(koHtml).toMatch(
      /<h3(?=[^>]*class="pub__title")(?=[^>]*lang="en")[^>]*>\s*<a[^>]*href="\/game\/research\/cog-2026-engagement\/"[^>]*>Kill-Conditioned Engagement Outcome Prediction/,
    );
    expect(koHtml).toMatch(/<p(?=[^>]*class="pub__gloss")[^>]*>1분 해상도 공개 텔레메트리/);
    // P2-28: the Korean title is marked "(국문 제목)", never "한국어 풀이".
    expect(koHtml).toMatch(/<span class="pub__gloss-mark"[^>]*>\(국문 제목\)<\/span><\/p>/);
    expect(koHtml).not.toContain('풀이');

    // Even if a caller forgets to drop the gloss, English pages never show it.
    const enHtml = await render({ lang: 'en', paper: { ...en, titleGloss: 'GLOSS MUST NOT RENDER' } });
    expect(enHtml).toContain('Kill-Conditioned Engagement Outcome Prediction');
    expect(enHtml).not.toContain('pub__gloss');
    expect(enHtml).not.toContain('GLOSS MUST NOT RENDER');
  });

  it('own name in strong', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(/<strong[^>]*>Seongeun Baek<\/strong>/);
    expect(html).toContain('Joonho Kwon');
    expect(html).not.toMatch(/<strong[^>]*>Joonho Kwon/);
  });

  it('the paper\'s talk stands beside its venue in words, the icon hidden from assistive technology; no talk, no mark', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html.match(/pub__talk/g)).toHaveLength(1);
    expect(html).toMatch(/<span class="ach pub__talk"[^>]*><svg(?=[^>]*aria-hidden="true")[\s\S]*?<\/svg>구두 발표<\/span>/);
    expect(await render({ lang: 'en', paper: en })).toMatch(/<\/svg>Oral presentation<\/span>/);
    expect(await render({ lang: 'ko', paper: { ...ko, talk: null } })).not.toContain('pub__talk');
  });

  it('abstract is a real button (aria-expanded/aria-controls) carrying data-trigger=open-abstract, panel below the row, open by default (works without JS)', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html.match(/data-trigger="open-abstract"/g)).toHaveLength(1);
    // aria-expanded starts "false", the state once JavaScript runs: the CSS folds the panel before the first paint. The
    // panel has no `hidden` attribute, so a visitor without JavaScript (no html.js class) reads it in place.
    expect(html).toMatch(
      /<button(?=[^>]*type="button")(?=[^>]*aria-expanded="false")(?=[^>]*aria-controls="cog-2026-engagement-abstract")(?=[^>]*data-trigger="open-abstract")(?=[^>]*data-disclosure)[^>]*>\s*초록\s*<\/button>/,
    );
    expect(html).toMatch(/<div(?=[^>]*id="cog-2026-engagement-abstract")(?=[^>]*class="pub__panel")(?![^>]*hidden)(?![^>]*data-open)[^>]*>\s*<p[^>]*class="pub__panel-label"[^>]*>초록<\/p>/);
    // the English abstract first, the Korean one a turn of the page away
    const sheets = [...html.matchAll(/<div(?=[^>]*class="pub__abstract")(?=[^>]*data-sheet)[^>]*lang="(ko|en)"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]!.replace(/<[^>]+>/g, '').trim()]);
    expect(sheets).toEqual([['en', english.text[0]], ['ko', korean.text[0]]]);
    expect(html).toMatch(/<script(?=[^>]*type="module")(?=[^>]*src="[^"]*type=script)/);
    const enHtml = await render({ lang: 'en', paper: en });
    expect(enHtml).toMatch(/>\s*Abstract\s*<\/button>/);
    expect(enHtml).toMatch(/<p[^>]*class="pub__panel-label"[^>]*>Abstract<\/p>/);
    expect(enHtml).toMatch(/<div(?=[^>]*class="pub__abstract")(?=[^>]*lang="en")[^>]*><p[^>]*>We study/);
    expect(enHtml).not.toMatch(/data-turn/);
  });

  it('the two fold buttons exist only with JavaScript, and so does the fold', async () => {
    // Whitespace-tolerant check of the CSS intent (not exact source formatting). Live behaviour is in e2e/nojs.
    const src = readSource('src/components/research/PaperLinks.astro').replace(/\s+/g, ' ');
    expect(src).toMatch(/ \.pub__btn\[data-disclosure\] \{ display: none;/);
    expect(src).toMatch(/html\.js\)\s*\.pub__btn\[data-disclosure\]\s*\{\s*display:\s*inline-flex\s*;?\s*\}/);
    expect(src).toMatch(/:global\(html\.js\) \.pub__panel:not\(\[data-open\]\) \{ display: none; \}/);
    const html = await render({ lang: 'ko', paper: ko });
    expect(html.match(/data-disclosure/g)).toHaveLength(2);
  });

  it('BibTeX button has no data-trigger and its panel reuses BibtexBlock (wrapped lines, a copy button, no heading of its own)', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(
      /<button(?=[^>]*type="button")(?=[^>]*aria-expanded="false")(?=[^>]*aria-controls="cog-2026-engagement-bibtex")(?![^>]*data-trigger)(?=[^>]*data-disclosure)[^>]*>\s*BibTeX\s*<\/button>/,
    );
    expect(html).toMatch(
      /<div(?=[^>]*id="cog-2026-engagement-bibtex")(?=[^>]*class="pub__panel")(?![^>]*hidden)[^>]*>\s*<p[^>]*class="pub__panel-label"[^>]*>BibTeX<\/p>/,
    );
    // BibtexBlock with heading={false}: a plain <div> (no <section aria-labelledby>, no <h2> under this article's h3/h4)
    expect(html).toMatch(/<div(?=[^>]*id="cog-2026-engagement-bib")(?=[^>]*class="bib")[^>]*data-bib/);
    expect(html).not.toMatch(/<h2[^>]*>BibTeX<\/h2>/);
    expect(html).not.toContain('aria-labelledby="cog-2026-engagement-bib-title"');
    // no fixed aria-label: the name is the label on show (idle/done/fail), never a stale "BibTeX 복사"
    expect(html).toMatch(/<button(?=[^>]*class="bib__copy btn btn--line")(?![^>]*aria-label)[^>]*>/);
    expect(html).toMatch(/<span(?=[^>]*class="bib__line")[^>]*>@inproceedings\{baek2026killconditioned,<\/span>/);
    expect(html).toContain('author    = {Baek, Seongeun and Kwon, Joonho}');
  });

  it('pending label instead of PDF/DOI', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(/<span(?=[^>]*class="pub__pending")[^>]*>PDF · IEEE Xplore 게재 예정<\/span>/);
    // 2026-12-11 (named change, the SAC row gained Code): the dashed note follows every button of the row, Code included
    const row = html.slice(html.indexOf('class="pub__links"'), html.indexOf('class="pub__panel"'));
    expect(row.indexOf('class="pub__pending"')).toBeGreaterThan(row.lastIndexOf('class="pub__btn go"'));
    expect(html).not.toMatch(/<a[^>]*>PDF<\/a>/);
    expect(html).not.toContain('doi.org');

    const published = await render({ lang: 'ko', paper: { ...ko, pdf: '/papers/cog-2026.pdf', doi: '10.1109/CoG.2026.1' } });
    expect(published).not.toContain('pub__pending');
    // owner 2026-11-28: visible "PDF", named for its file (one name, one destination on /records/)
    const links = [...published.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ tag: m[1]!, text: m[2]!.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').trim() }));
    const to = (href: string) => links.find((link) => link.tag.includes(`href="${href}"`));
    expect(to('/papers/cog-2026.pdf')!.tag).toContain('type="application/pdf"');
    expect(to('/papers/cog-2026.pdf')!.text).toBe('PDF (논문 저자 최종본) ↗');
    expect(to('https://doi.org/10.1109/CoG.2026.1')!.text).toBe('DOI ↗');
  });

  it('Code link to the tag', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    // owner 2026-12-11 (named change): both papers link their code since PUBG_Lab joined, so the paper's venue names the
    // link for assistive technology (one name, one destination, F-058); the visible label stands first (label in name)
    const code = /<a[^>]*href="https:\/\/github\.com\/Lunecid\/LOL_teamfight_Lab\/tree\/v1\.0-cog2026"[^>]*>([\s\S]*?)<\/a>/.exec(html)![1]!;
    expect(code.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').trim()).toBe('코드 (IEEE CoG 2026) ↗');
    expect(code).toMatch(/<span aria-hidden="true"[^>]*>↗<\/span>/);
    const noCode = await render({ lang: 'ko', paper: { ...ko, code: null } });
    expect(noCode).not.toContain('LOL_teamfight_Lab');
  });

  it('compact variant has no thumbnail; full row uses empty alt (F-057: Fig. 1 alt is on the interest figure only)', async () => {
    const full = await render({ lang: 'ko', paper: ko });
    expect(full).toMatch(/<img[^>]*\salt(?:="")?[\s>]/);
    expect(full).not.toMatch(/alt="논문 그림 1/);
    const compact = await render({ lang: 'ko', paper: ko, compact: true });
    expect(compact).not.toMatch(/<img\b/);
    expect(compact).not.toContain('pub__media');
    expect(compact).toContain('pub__title');
  });

  it('owner decision 2026-10-05 (the paper\'s own figure is its picture): shown whole on its white, never cropped', () => {
    const src = readSource('src/components/research/PublicationItem.astro');
    expect(src).toMatch(/\.pub__media :global\(img\) \{[^}]*aspect-ratio: 16 \/ 10;[^}]*object-fit: contain;[^}]*background: var\(--paper-bg\);/);
    expect(src).not.toMatch(/object-fit: cover/);
  });

  it('links the paper page only when href is set', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html.match(/href="\/game\/research\/cog-2026-engagement\/"/g)).toHaveLength(2); // title + 논문 페이지 button
    // the paper's venue names the link for assistive technology (two papers since 2026-12-10: one name, one destination)
    expect(html).toMatch(/<a[^>]*href="\/game\/research\/cog-2026-engagement\/"[^>]*>논문 페이지<span class="sr-only"[^>]*> \(IEEE CoG 2026\)<\/span><\/a>/);
    const plain = await render({ lang: 'ko', paper: { ...ko, href: null } });
    expect(plain).not.toContain('/research/cog-2026-engagement/');
    expect(plain).toMatch(/<h3[^>]*class="pub__title"[^>]*>Kill-Conditioned/);
  });

  it('renders the requested heading level', async () => {
    const html = await render({ lang: 'ko', paper: ko, headingLevel: 4 });
    expect(html).toMatch(/<h4[^>]*class="pub__title"/);
    expect(html).not.toMatch(/<h3\b/);
  });
});

describe('PublicationItem: the case-study trigger (D1)', () => {
  it('the title link carries data-case and renders the trigger script; a paper without a case does not', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(/<a\b[^>]*href="\/game\/research\/cog-2026-engagement\/"[^>]*data-case="cog-2026-engagement"/);
    expect(html).toMatch(/<script\b/);
    expect(await render({ lang: 'ko', paper: { ...ko, caseId: null } })).not.toContain('data-case');
  });
});

// owner 2026-12-20 (a paper written in Korean): its Korean row shows the Korean title, names and venue with the English
// title as the gloss (영문 제목); its English row shows the English record marked "(in Korean)", the mark bound to the
// title's last word by a no-break space.
describe('PublicationItem: a paper written in Korean', () => {
  const TITLE_EN = 'Group-Level Keyword Selection and Multidimensional Lexical Structure Analysis of Korean Child Counseling Utterances';
  const koPaper: PaperCardData = {
    ...ko,
    id: 'dbr-counseling-keywords',
    href: '/game/research/dbr-counseling-keywords/',
    caseId: null,
    title: '아동 상담 발화의 집단별 특징어 선정과 다차원 어휘 구조 분석',
    titleLang: 'ko',
    titleGloss: TITLE_EN,
    glossLang: 'en',
    inKorean: false,
    authors: [
      { name: '백성은', me: true },
      { name: '권준호', me: false },
    ],
    authorsLang: 'ko',
    venue: '데이타베이스연구',
    venueLang: 'ko',
    venueShort: '데이타베이스연구',
    talk: null,
    code: null,
    statusNote: '데이타베이스연구 게재 예정',
  };
  const enPaper: PaperCardData = {
    ...koPaper,
    href: '/en/game/research/dbr-counseling-keywords/',
    title: TITLE_EN,
    titleLang: 'en',
    titleGloss: null,
    inKorean: true,
    authors: [
      { name: 'Seongeun Baek', me: true },
      { name: 'Joonho Kwon', me: false },
    ],
    authorsLang: 'en',
    venue: 'Database Research',
    venueLang: 'en',
    venueShort: 'Database Research',
    statusNote: 'To appear in Database Research',
  };

  it('ko: the Korean title heads the row, the English title is the gloss marked (영문 제목), Korean names and venue', async () => {
    const html = await render({ lang: 'ko', paper: koPaper });
    expect(html).toMatch(/<h3(?=[^>]*class="pub__title")(?=[^>]*lang="ko")[^>]*><a[^>]*href="\/game\/research\/dbr-counseling-keywords\/"[^>]*>아동 상담 발화의 집단별 특징어 선정과 다차원 어휘 구조 분석<\/a><\/h3>/);
    expect(html).toMatch(new RegExp(`<p class="pub__gloss"[^>]*><span lang="en"[^>]*>${TITLE_EN}</span> <span class="pub__gloss-mark"[^>]*>\\(영문 제목\\)</span></p>`));
    expect(html).toMatch(/<p(?=[^>]*class="pub__authors")(?=[^>]*lang="ko")[^>]*>\s*<strong[^>]*>백성은<\/strong>, 권준호/);
    expect(html).toMatch(/<span lang="ko"[^>]*>데이타베이스연구<\/span>/);
    expect(html).not.toContain('pub__lang');
    expect(html).not.toContain('국문 제목');
  });

  it('en: the English title marked (in Korean) in the same box, bound to its last word, with or without a link', async () => {
    const html = await render({ lang: 'en', paper: enPaper });
    expect(html).toMatch(new RegExp(`<h3(?=[^>]*lang="en")[^>]*><a[^>]*>${TITLE_EN}<span class="pub__lang"[^>]*>(?:\u00A0|&nbsp;)\\(in Korean\\)</span></a></h3>`));
    expect(html).not.toContain('pub__gloss');
    const unlinked = await render({ lang: 'en', paper: { ...enPaper, href: null } });
    expect(unlinked).toMatch(/Utterances<span class="pub__lang"[^>]*>(?:\u00A0|&nbsp;)\(in Korean\)<\/span>/);
    expect(await render({ lang: 'ko', paper: koPaper })).not.toContain('in Korean');
  });

  it('a thesis row carries data-thesis (it is counted apart from the papers); a paper row does not', async () => {
    const thesisRow = await render({ lang: 'ko', paper: { ...koPaper, id: 'ms-thesis-engagement-value', thesis: true } });
    expect(thesisRow).toMatch(/<article(?=[^>]*data-paper="ms-thesis-engagement-value")(?=[^>]*data-thesis)[^>]*>/);
    expect(await render({ lang: 'ko', paper: koPaper })).not.toContain('data-thesis');
  });
});
