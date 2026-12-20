import { describe, expect, it } from 'vitest';
import PublicationItem from '../../src/components/research/PublicationItem.astro';
import thumb from '../../src/assets/research/cog-2026/label-horizon.webp';
import type { PaperCardData } from '../../src/lib/publications';
import { readSource, renderAstro } from './helpers';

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
  oral: true,
  tldr: '교전 직전 30초의 공개 Riot 기록만으로 교전 뒤 어느 팀이 이득을 볼지 예측했습니다.',
  abstract: '공개 Riot API에서 교전 결과 예측에 쓸 수 있는 교전 전 신호가 얼마나 복원되는지 살펴본다.',
  abstractLang: 'ko',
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
  abstract: 'We study how much pre-engagement signal is recoverable from the public Riot API.',
  abstractLang: 'en',
  statusNote: 'To appear in IEEE Xplore',
  thumbAlt: 'Figure 1 of the paper.',
};

// P2-8: PublicationItem takes the version; every existing case renders the game markup.
const render = (props: Record<string, unknown>) => renderAstro(PublicationItem, { props: { variant: 'game', ...props } });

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

  it('ORAL badge', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html.match(/class="pub__oral"/g)).toHaveLength(1);
    expect(html).toMatch(/<span(?=[^>]*class="pub__oral")(?=[^>]*lang="en")[^>]*>ORAL<\/span>/);
    const poster = await render({ lang: 'ko', paper: { ...ko, oral: false } });
    expect(poster).not.toContain('pub__oral');
  });

  it('abstract is a real button (aria-expanded/aria-controls) carrying data-trigger=open-abstract, panel below the row, open by default (works without JS)', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html.match(/data-trigger="open-abstract"/g)).toHaveLength(1);
    // Fix round 2 item 5: aria-expanded starts "false" — the actual state once JS runs, which now collapses the
    // panel pre-paint via CSS instead of a deferred script (no open-then-collapse flash/CLS). The panel itself
    // still has no `hidden` attribute, so a no-JS visitor (who never gets the `html.js` class the CSS keys on)
    // still reads it inline, unaffected.
    expect(html).toMatch(
      /<button(?=[^>]*type="button")(?=[^>]*aria-expanded="false")(?=[^>]*aria-controls="cog-2026-engagement-abstract")(?=[^>]*data-trigger="open-abstract")(?=[^>]*data-disclosure)[^>]*>\s*초록\s*<\/button>/,
    );
    expect(html).toMatch(
      /<div(?=[^>]*id="cog-2026-engagement-abstract")(?=[^>]*class="pub__panel")(?![^>]*hidden)(?![^>]*data-open)[^>]*>\s*<p[^>]*class="pub__panel-label"[^>]*>초록<\/p>\s*<p(?=[^>]*class="pub__abstract")(?=[^>]*lang="ko")[^>]*>공개 Riot API/,
    );
    // The disclosure-trigger module is bundled with the shared link row (PaperLinks.astro, final review fix 1 item 4).
    expect(html).toMatch(/<script(?=[^>]*type="module")(?=[^>]*src="[^"]*type=script)/);
    const enHtml = await render({ lang: 'en', paper: en });
    expect(enHtml).toMatch(/>\s*Abstract\s*<\/button>/);
    expect(enHtml).toMatch(/<p[^>]*class="pub__panel-label"[^>]*>Abstract<\/p>/);
    expect(enHtml).toMatch(/<p(?=[^>]*lang="en")[^>]*>We study/);
  });

  it('fix round 3 item 3: disclosure toggles stay hidden without JS and show under html.js', async () => {
    // Whitespace-tolerant check of the CSS intent (not exact source formatting). Live behaviour is in e2e/nojs.
    const src = readSource('src/components/research/PaperLinks.astro').replace(/\s+/g, ' ');
    expect(src).toMatch(/\.pub__btn\[data-disclosure\]\s*\{\s*display:\s*none\s*;?\s*\}/);
    expect(src).toMatch(/html\.js\)\s*\.pub__btn\[data-disclosure\]\s*\{\s*display:\s*inline-flex\s*;?\s*\}/);
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(/data-disclosure/);
  });

  it('BibTeX button has no data-trigger and its panel reuses BibtexBlock (P2-9: wraps, has a copy button, no heading)', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(
      /<button(?=[^>]*type="button")(?=[^>]*aria-expanded="false")(?=[^>]*aria-controls="cog-2026-engagement-bibtex")(?![^>]*data-trigger)(?=[^>]*data-disclosure)[^>]*>\s*BibTeX\s*<\/button>/,
    );
    expect(html).toMatch(
      /<div(?=[^>]*id="cog-2026-engagement-bibtex")(?=[^>]*class="pub__panel")(?![^>]*hidden)[^>]*>\s*<p[^>]*class="pub__panel-label"[^>]*>BibTeX<\/p>/,
    );
    // BibtexBlock.astro embedded with heading={false} square (fix round 1 item 7): a plain <div> (not <section
    // aria-labelledby>, no nested <h2> under this article's h3/h4), the copy button named directly instead, and
    // square corners (P1-9) instead of the paper page's rounded ones.
    expect(html).toMatch(/<div(?=[^>]*id="cog-2026-engagement-bib")(?=[^>]*class="bib bib--square")[^>]*data-bib/);
    expect(html).not.toMatch(/<h2[^>]*>BibTeX<\/h2>/);
    expect(html).not.toContain('aria-labelledby="cog-2026-engagement-bib-title"');
    // Fix round 2 item 6: no fixed aria-label — the accessible name comes from whichever visible-state span is
    // showing (idle/done/fail), never a stale "BibTeX 복사" once the text has moved on.
    expect(html).toMatch(/<button(?=[^>]*class="bib__copy")(?![^>]*aria-label)[^>]*>/);
    expect(html).toMatch(/<span(?=[^>]*class="bib__line")[^>]*>@inproceedings\{baek2026killconditioned,<\/span>/);
    expect(html).toContain('author    = {Baek, Seongeun and Kwon, Joonho}');
  });

  it('pending label instead of PDF/DOI', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(/<span(?=[^>]*class="pub__pending")[^>]*>PDF · IEEE Xplore 게재 예정<\/span>/);
    // 2026-12-11 (named change, the SAC row gained Code): the dashed note follows every button of the row, Code included
    const row = html.slice(html.indexOf('class="pub__links"'), html.indexOf('class="pub__panel"'));
    expect(row.indexOf('class="pub__pending"')).toBeGreaterThan(row.lastIndexOf('class="pub__btn"'));
    expect(html).not.toMatch(/<a[^>]*>PDF<\/a>/);
    expect(html).not.toContain('doi.org');

    const published = await render({ lang: 'ko', paper: { ...ko, pdf: '/papers/cog-2026.pdf', doi: '10.1109/CoG.2026.1' } });
    expect(published).not.toContain('pub__pending');
    // owner 2026-11-28: visible "PDF", named for its file (one name, one destination on /records/)
    expect(published).toMatch(/<a[^>]*href="\/papers\/cog-2026\.pdf"[^>]*type="application\/pdf"[^>]*>PDF<span class="sr-only"[^>]*> \(논문 저자 최종본\)<\/span><\/a>/);
    expect(published).toMatch(/<a[^>]*href="https:\/\/doi\.org\/10\.1109\/CoG\.2026\.1"[^>]*>DOI<\/a>/);
  });

  it('Code link to the tag', async () => {
    const html = await render({ lang: 'ko', paper: ko });
    expect(html).toMatch(/<a[^>]*href="https:\/\/github\.com\/Lunecid\/LOL_teamfight_Lab\/tree\/v1\.0-cog2026"[^>]*>Code/);
    // owner 2026-12-11 (named change): both papers link their code since PUBG_Lab joined, so the paper's venue names the
    // link for assistive technology (one name, one destination, F-058); the visible label stays "Code ↗" (label in name)
    expect(html).toMatch(/<a[^>]*href="https:\/\/github\.com\/Lunecid\/LOL_teamfight_Lab\/tree\/v1\.0-cog2026"[^>]*>Code<span class="sr-only"[^>]*> \(IEEE CoG 2026\)<\/span> <span aria-hidden="true"[^>]*>↗<\/span><\/a>/);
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

  it('owner decision 2026-10-05 (Fig. 1 is the cover, reverses F-045): the thumbnail is contained in its 16:9 box, never cropped', () => {
    const src = readSource('src/components/research/PublicationItem.astro');
    expect(src).toMatch(/\.pub__media :global\(img\) \{[^}]*aspect-ratio: 16 \/ 9;[^}]*object-fit: contain;/);
    expect(src).not.toMatch(/\.pub__media :global\(img\) \{[^}]*object-fit: cover;/);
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

  it('DS-7: one badge per view — records uses the ink-boxed tag', async () => {
    const html = await render({ variant: 'data', lang: 'ko', paper: ko, compact: true });
    expect(html).toMatch(/<span class="pub__oral-ed ed-tbox"[^>]*>구두 발표<\/span>/);
    expect(html).not.toMatch(/ed-stamp|data-paint-text/);
    const css = (await import('node:fs')).readFileSync('src/styles/editorial.css', 'utf8');
    expect(css).toMatch(/\.ed-tbox \{[^}]*box-shadow: inset 0 0 0 2px var\(--ed-ink\)/);
  });
});

describe('PublicationItem: the case-study trigger (D1)', () => {
  it('the title link carries data-case on both versions and renders the trigger script; a paper without a case does not', async () => {
    for (const variant of ['game', 'data'] as const) {
      const html = await render({ variant, lang: 'ko', paper: ko });
      expect(html).toMatch(/<a\b[^>]*href="\/game\/research\/cog-2026-engagement\/"[^>]*data-case="cog-2026-engagement"/);
      expect(html).toMatch(/<script\b/);
      const plain = await render({ variant, lang: 'ko', paper: { ...ko, caseId: null } });
      expect(plain).not.toContain('data-case');
    }
  });
});

// owner 2026-12-20 (named change, a paper written in Korean): its Korean row shows the Korean title, names and venue with
// the English title as the gloss (영문 제목); its English row shows the English record marked "(in Korean)". The mark hangs
// on the title's last word by a no-break space, except after the general version's inline-block title link (base.css
// a.hit), where it always starts the next line and a plain space collapses there.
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
    oral: false,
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

  it('en: the English title marked (in Korean), bound to its last word on the game row, after a plain space on the general row', async () => {
    const game = await render({ lang: 'en', paper: enPaper });
    expect(game).toMatch(new RegExp(`<h3(?=[^>]*lang="en")[^>]*><a[^>]*>${TITLE_EN}</a><span class="pub__lang"[^>]*>\u00A0\\(in Korean\\)</span></h3>`));
    expect(game).not.toContain('pub__gloss');
    const data = await render({ variant: 'data', lang: 'en', paper: { ...enPaper, href: '/en/data/research/dbr-counseling-keywords/' } });
    expect(data).toMatch(/<a class="hit"[^>]*>Group-Level [^<]*Utterances<\/a><span class="pub__lang"[^>]*> \(in Korean\)<\/span>/);
    // without a link the title is plain text again, so the no-break space returns
    const unlinked = await render({ variant: 'data', lang: 'en', paper: { ...enPaper, href: null } });
    expect(unlinked).toMatch(/Utterances<span class="pub__lang"[^>]*>\u00A0\(in Korean\)<\/span>/);
    const koRow = await render({ lang: 'ko', paper: koPaper });
    expect(koRow).not.toContain('in Korean');
  });

  it('a thesis row carries data-thesis (the general plate counts it apart from the papers); a paper row does not', async () => {
    const thesisRow = await render({ variant: 'data', lang: 'ko', paper: { ...koPaper, id: 'ms-thesis-engagement-value', thesis: true } });
    expect(thesisRow).toMatch(/<article(?=[^>]*data-paper="ms-thesis-engagement-value")(?=[^>]*data-thesis)[^>]*>/);
    expect(await render({ variant: 'data', lang: 'ko', paper: koPaper })).not.toContain('data-thesis');
  });
});
