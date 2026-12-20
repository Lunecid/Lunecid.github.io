import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { z } from 'astro/zod';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { publicationSchema } from '../../src/content/schemas';
import { figureCopy } from '../../src/data/research/cog-2026';
import { tagLabel } from '../../src/content/tags';
import { CASE_IDS, bibtexField, koreanView, paragraphs, talkPhrase, toPaperCard, toPaperCartridge, toPaperPage } from '../../src/lib/publications';
import { readFrontmatter } from '../content/helpers';

const file = fileURLToPath(new URL('../../src/content/publications/cog-2026-engagement.md', import.meta.url));
const parsed = publicationSchema(z.string()).parse(readFrontmatter(file));
const thumb = { src: '/thumb.webp', width: 1600, height: 873, format: 'webp' } as ImageMetadata;

/** The paper before IEEE Xplore had it (pdf and doi null, the "to appear" note): the pending rule's fixture. */
const PENDING: Partial<typeof parsed> = { pdf: null, doi: null, statusNote: { ko: 'IEEE Xplore 게재 예정', en: 'To appear in IEEE Xplore' } };

function entry(overrides: Partial<typeof parsed> = {}): CollectionEntry<'publications'> {
  return {
    id: 'cog-2026-engagement',
    collection: 'publications',
    data: { ...parsed, ...overrides, thumbnail: { ...parsed.thumbnail, src: thumb } },
  } as unknown as CollectionEntry<'publications'>;
}

describe('toPaperCard', () => {
  it('toPaperCard picks gloss, abstract language, thumb alt and localized case-study href per lang', () => {
    const ko = toPaperCard(entry(), { lang: 'ko', variant: 'game' });
    expect(ko.id).toBe('cog-2026-engagement');
    expect(ko.title).toBe(parsed.title);
    expect(ko.titleGloss).toBe(parsed.titleKo);
    expect(ko.abstract).toBe(parsed.abstractKo);
    expect(ko.abstractLang).toBe('ko');
    expect(ko.thumb).toBe(thumb);
    expect(ko.thumbAlt).toBe(parsed.thumbnail.altKo);
    expect(ko.href).toBe('/game/research/cog-2026-engagement/');
    expect(ko.tldr).toBe(parsed.tldr.ko);
    expect(ko.authors).toEqual([
      { name: 'Seongeun Baek', me: true },
      { name: 'Joonho Kwon', me: false },
    ]);
    expect(ko.oral).toBe(true);
    expect(ko.venueShort).toBe('IEEE CoG 2026');
    expect(ko.year).toBe(2026);
    expect(ko.code).toBe('https://github.com/Lunecid/lol-engagement-cog2026');
    expect(ko.bibtex.startsWith('@inproceedings{baek2026killconditioned,')).toBe(true);
    expect(ko.bibtex.endsWith('}')).toBe(true);

    const en = toPaperCard(entry(), { lang: 'en', variant: 'game' });
    expect(en.titleGloss).toBeNull();
    expect(en.abstract).toBe(parsed.abstract);
    expect(en.abstractLang).toBe('en');
    expect(en.thumbAlt).toBe(parsed.thumbnail.alt);
    expect(en.href).toBe('/en/game/research/cog-2026-engagement/');
    expect(en.tldr).toBe(parsed.tldr.en);
    expect(en.authors.map((a) => a.name)).toEqual(ko.authors.map((a) => a.name));
  });

  // owner 2026-12-11: "논문이 일반버전에서 강조해야할 점(일반화된 함의)와 게임버전에서 강조해야할 점을 나눠서 설명 분화"
  it('the summary by version: tldrData on the general version where the paper has one, tldr otherwise', () => {
    const sacFile = fileURLToPath(new URL('../../src/content/publications/sac-2027-evaluation-units.md', import.meta.url));
    const sac = publicationSchema(z.string()).parse(readFrontmatter(sacFile));
    const sacEntry = { id: 'sac-2027-evaluation-units', collection: 'publications', data: { ...sac, thumbnail: { ...sac.thumbnail, src: thumb } } } as unknown as CollectionEntry<'publications'>;
    for (const lang of ['ko', 'en'] as const) {
      expect(toPaperCard(sacEntry, { lang, variant: 'game' }).tldr).toBe(sac.tldr[lang]);
      expect(toPaperCard(sacEntry, { lang, variant: 'data' }).tldr).toBe(sac.tldrData?.[lang]);
      // the game version reads it as PUBG match review; the general one by its implication, naming no game
      expect(sac.tldr[lang]).toMatch(/PUBG/);
      expect(sac.tldrData?.[lang]).not.toMatch(/PUBG/);
      expect(sac.tldrData?.[lang]).toMatch(lang === 'ko' ? /그룹 안/ : /within groups?/);
      // the CoG paper has no general summary of its own: the same line on both versions
      expect(toPaperCard(entry(), { lang, variant: 'data' }).tldr).toBe(parsed.tldr[lang]);
    }
    expect(parsed.tldrData).toBeUndefined();
    // honest scope: the decomposition applies to other grouped tasks, the evidence is one game (the paper, §8.1 and §9)
    expect(sac.tldrData?.ko).toContain('실증은 게임 하나에서 했습니다');
    expect(sac.tldrData?.en).toContain('the evidence comes from one game');
  });

  it('statusNote shown only while pdf and doi are null; the CoG paper has its DOI (IEEE Xplore 11778554)', () => {
    expect(toPaperCard(entry(PENDING), { lang: 'ko', variant: 'game' }).statusNote).toBe('IEEE Xplore 게재 예정');
    expect(toPaperCard(entry(PENDING), { lang: 'en', variant: 'game' }).statusNote).toBe('To appear in IEEE Xplore');
    const withDoi = toPaperCard(entry({ ...PENDING, doi: '10.1109/CoG00000.2026.0000000' }), { lang: 'ko', variant: 'game' });
    expect(withDoi.statusNote).toBeNull();
    expect(withDoi.doi).toBe('10.1109/CoG00000.2026.0000000');
    const real = toPaperCard(entry(), { lang: 'ko', variant: 'game' });
    expect(real.statusNote).toBeNull();
    expect(real.doi).toBe('10.1109/CoG67430.2026.11778554');
    expect(toPaperCard(entry({ caseStudy: undefined }), { lang: 'en', variant: 'game' }).href).toBeNull();
  });
});

describe('case-study ids (D1)', () => {
  it('the CoG card and paper card carry the overlay id; a publication without a case does not', () => {
    expect(CASE_IDS).toEqual(['cog-2026-engagement']);
    expect(toPaperCard(entry(), { lang: 'ko', variant: 'game' }).caseId).toBe('cog-2026-engagement');
    expect(toPaperCartridge(entry(), 'en', '/x/').caseId).toBe('cog-2026-engagement');
    const other = { ...entry(), id: 'another-paper' } as CollectionEntry<'publications'>;
    expect(toPaperCard(other, { lang: 'ko', variant: 'data' }).caseId).toBeNull();
    expect(toPaperCartridge(other, 'ko', '/x/').caseId).toBeUndefined();
    // no page, no overlay link: the card is not a link
    expect(toPaperCard(entry({ caseStudy: undefined }), { lang: 'ko', variant: 'game' }).caseId).toBeNull();
  });
});

describe('bibtexField', () => {
  it('reads braced and quoted fields, strips protective braces and does not confuse title with booktitle', () => {
    expect(bibtexField(parsed.bibtex, 'booktitle')).toBe('2026 IEEE Conference on Games (CoG)');
    expect(bibtexField(parsed.bibtex, 'title')).toBe(
      'Kill-Conditioned Engagement Outcome Prediction in League of Legends Under Minute-Resolution Public Telemetry',
    );
    expect(bibtexField('@article{x,\n  journal = "IEEE Trans. Games",\n}', 'journal')).toBe('IEEE Trans. Games');
    expect(bibtexField(parsed.bibtex, 'journal')).toBeNull();
  });
});

describe('toPaperPage', () => {
  it('ko page: English title and abstract plus the Korean title and abstract; affiliation without e-mail', () => {
    const ko = toPaperPage(entry(), 'ko');
    expect(ko.venueLine).toBe('2026 IEEE Conference on Games (CoG)');
    expect(ko.title).toBe(parsed.title);
    expect(ko.titleKo).toBe(parsed.titleKo);
    expect(ko.abstract).toBe(parsed.abstract);
    expect(ko.abstractKo).toBe(parsed.abstractKo);
    expect(ko.authors).toEqual([
      { name: 'Seongeun Baek', me: true, affiliation: ['Graduate School of Data Science', 'Pusan National University', 'Busan, South Korea'] },
      { name: 'Joonho Kwon', me: false, affiliation: ['Graduate School of Data Science', 'Pusan National University', 'Busan, South Korea'] },
    ]);
    expect(JSON.stringify(ko.authors)).not.toContain('@');
    expect(ko.keywords).toEqual(['League of Legends', 'esports analytics', 'engagement-outcome prediction', 'public game telemetry']);
    expect(ko.presentation).toBe('구두 발표 · 스페인 마드리드 · 2026.09.01–04');
    expect(ko.statusNote).toBeNull(); // published: the DOI link replaces the "to appear" note
    expect(ko.code).toBe('https://github.com/Lunecid/lol-engagement-cog2026');
    expect(ko.doi).toBe('10.1109/CoG67430.2026.11778554');
    expect(ko.pdf).toBe('/papers/cog-2026-engagement.pdf'); // owner 2026-11-28: the accepted manuscript
    expect(ko.bibtex).toBe(parsed.bibtex.trimEnd());
  });

  it('en page: no Korean title or abstract; English presentation line', () => {
    const en = toPaperPage(entry(), 'en');
    expect(en.titleKo).toBeNull();
    expect(en.abstractKo).toBeNull();
    expect(en.abstract).toBe(parsed.abstract);
    expect(en.presentation).toBe('Oral presentation · Madrid, Spain · Sep 1–4, 2026');
    expect(en.statusNote).toBeNull();
  });

  it('falls back when optional data is missing and hides the status note once a DOI exists', () => {
    const bare = toPaperPage(
      entry({ keywords: undefined, presentation: undefined, bibtex: '@misc{x, title = {T}}', authors: [{ name: 'A', me: true }] }),
      'en',
    );
    expect(bare.keywords).toEqual([]);
    expect(bare.presentation).toBeNull();
    expect(bare.venueLine).toBe(parsed.venue);
    expect(bare.authors).toEqual([{ name: 'A', me: true, affiliation: [] }]);
    expect(toPaperPage(entry(PENDING), 'en').statusNote).toBe('To appear in IEEE Xplore');
    expect(toPaperPage(entry({ ...PENDING, doi: '10.1109/CoG00000.2026.0000000' }), 'en').statusNote).toBeNull();
  });
});

// owner 2026-12-20 (named change, a paper written in Korean): the Database Research paper and the M.S. thesis are written in
// Korean. Their Korean pages lead with the Korean title, names, venue and abstract (the English title is the gloss, 영문
// 제목); their English pages keep the English record and mark the title "(in Korean)". The thesis abstract has three
// paragraphs, a blank line apart in the frontmatter.
describe('a paper written in Korean (koreanView)', () => {
  const load = (id: string): CollectionEntry<'publications'> => {
    const data = publicationSchema(z.string()).parse(readFrontmatter(fileURLToPath(new URL(`../../src/content/publications/${id}.md`, import.meta.url))));
    return { id, collection: 'publications', data: { ...data, thumbnail: { ...data.thumbnail, src: thumb } } } as unknown as CollectionEntry<'publications'>;
  };
  const dbr = load('dbr-counseling-keywords');
  const thesis = load('ms-thesis-engagement-value');

  it('koreanView holds only for a paper in Korean on a Korean page; paragraphs splits on blank lines', () => {
    expect(koreanView({ language: 'ko' }, 'ko')).toBe(true);
    expect(koreanView({ language: 'ko' }, 'en')).toBe(false);
    expect(koreanView({ language: 'en' }, 'ko')).toBe(false);
    expect(parsed.language).toBe('en'); // the CoG paper keeps the default
    expect(paragraphs('one\n\ntwo\nthree\n')).toEqual(['one', 'two', 'three']);
    expect(paragraphs(parsed.abstract)).toHaveLength(1);
    expect(paragraphs(thesis.data.abstract)).toHaveLength(3);
    expect(paragraphs(thesis.data.abstractKo)).toHaveLength(3);
    expect(paragraphs(dbr.data.abstractKo)).toHaveLength(1);
  });

  it('card, ko: the Korean title, names and venue, the English title as the gloss', () => {
    const ko = toPaperCard(dbr, { lang: 'ko', variant: 'game' });
    expect(ko.title).toBe('아동 상담 발화의 집단별 특징어 선정과 다차원 어휘 구조 분석');
    expect(ko.titleLang).toBe('ko');
    expect(ko.titleGloss).toBe(dbr.data.title);
    expect(ko.glossLang).toBe('en');
    expect(ko.inKorean).toBe(false);
    expect(ko.authors).toEqual([
      { name: '백성은', me: true },
      { name: '권준호', me: false },
    ]);
    expect(ko.authorsLang).toBe('ko');
    expect([ko.venue, ko.venueShort, ko.venueLang]).toEqual(['데이타베이스연구', '데이타베이스연구', 'ko']);
    expect(ko.statusNote).toBe('데이타베이스연구 게재 예정');
    expect(ko.oral).toBe(false);
    expect(ko.thesis).toBe(false);
    expect(toPaperCard(thesis, { lang: 'en', variant: 'data' }).thesis).toBe(true); // the general plate counts it apart
    expect(toPaperCard(entry(), { lang: 'ko', variant: 'game' }).thesis).toBe(false);
  });

  it('card, en: the English record marked (in Korean), no gloss', () => {
    const en = toPaperCard(dbr, { lang: 'en', variant: 'data' });
    expect(en.title).toBe(dbr.data.title);
    expect(en.titleLang).toBe('en');
    expect(en.titleGloss).toBeNull();
    expect(en.inKorean).toBe(true);
    expect(en.authors).toEqual([
      { name: 'Seongeun Baek', me: true },
      { name: 'Joonho Kwon', me: false },
    ]);
    expect([en.venue, en.venueLang]).toEqual(['Database Research', 'en']);
    expect(en.statusNote).toBe('To appear in Database Research');
    expect(en.href).toBe('/en/data/research/dbr-counseling-keywords/');
  });

  it('paper page, ko: Korean first, the English title as 영문 제목, Korean affiliations and the 주요어 line', () => {
    const ko = toPaperPage(thesis, 'ko');
    expect(ko.venueLine).toBe('부산대학교 데이터사이언스전문대학원 석사 학위논문');
    expect(ko.venueLang).toBe('ko');
    expect(ko.title).toBe('리그 오브 레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구');
    expect(ko.titleLang).toBe('ko');
    expect(ko.titleEn).toBe(thesis.data.title);
    expect(ko.titleKo).toBeNull(); // 국문 제목 is for an English paper's Korean title
    expect(ko.koreanFirst).toBe(true);
    expect(ko.inKorean).toBe(false);
    expect(ko.authors).toEqual([{ name: '백성은', me: true, affiliation: ['부산대학교 데이터사이언스전문대학원 데이터사이언스학과'] }]);
    expect(ko.abstractKo).toBe(thesis.data.abstractKo);
    expect(ko.keywordsKo?.runIn).toBe('주요어');
    expect(ko.keywordsRunIn).toBe('Keywords');
    expect(ko.presentation).toBe('지도교수 권준호 · 2026.12.18 인준 · 2027년 2월 학위 수여 예정');
  });

  it('paper page, en: the English title marked (in Korean); the venue line is the venue (no booktitle) or the journal', () => {
    const en = toPaperPage(thesis, 'en');
    expect(en.title).toBe(thesis.data.title);
    expect(en.inKorean).toBe(true);
    expect([en.titleEn, en.titleKo, en.abstractKo, en.keywordsKo]).toEqual([null, null, null, null]);
    expect(en.koreanFirst).toBe(false);
    expect(en.venueLine).toBe('M.S. thesis, Graduate School of Data Science, Pusan National University');
    expect(en.authors[0]?.affiliation).toEqual(['Department of Data Science', 'Graduate School of Data Science', 'Pusan National University']);
    expect(toPaperPage(dbr, 'en').venueLine).toBe('Database Research');
    expect(toPaperPage(dbr, 'ko').keywordsKo?.runIn).toBe('주제어');
  });
});

describe('toPaperCartridge', () => {
  it('builds the CoG card as the old hand-built HomeView/ProjectsView card (tags, tools, sticker)', () => {
    for (const lang of ['ko', 'en'] as const) {
      const card = toPaperCartridge(entry(), lang, '/x/');
      expect(card).toEqual({
        href: '/x/',
        title: parsed.shortTitle?.[lang],
        meta: 'Python · LightGBM · PyTorch',
        tagKeys: ['ml', 'collection'],
        tags: [tagLabel('ml', lang), tagLabel('collection', lang)],
        cover: thumb,
        coverFit: 'contain',
        sticker: { text: 'ORAL', sr: lang === 'ko' ? '구두 발표' : 'oral presentation', kind: 'oral' },
        // owner 2026-11-28: the wall-label line; each part is one unbroken unit (no-break spaces), the break follows the middot
        credit: lang === 'ko' ? 'IEEE\u00a0CoG\u00a02026\u00a0· 구두\u00a0발표' : 'IEEE\u00a0CoG\u00a02026\u00a0· Oral\u00a0presentation',
        wide: true,
        caseId: 'cog-2026-engagement',
      });
    }
    expect(toPaperCartridge(entry(), 'ko', '/x/').title).toBe('리그 오브 레전드 교전 결과 예측');
    expect(toPaperCartridge(entry(), 'en', '/x/').title).toBe('Predicting League of Legends engagement outcomes');
    expect(toPaperCartridge(entry({ format: 'Poster' }), 'ko', null)).not.toHaveProperty('sticker');
    expect(toPaperCartridge(entry(), 'ko', null)).not.toHaveProperty('href');
    expect(() => toPaperCartridge(entry({ card: undefined }), 'ko', '/x/')).toThrow(/has no card/);
    // Owner decision 2026-10-05: Fig. 1 is the cover (reverses F-045). The cover is the publication thumbnail, the
    // paper's Fig. 1 (label-horizon), with the approved Fig. 1 alt texts (figureCopy.labelHorizon), never a manuscript crop
    expect(parsed.thumbnail.src).toBe('../../assets/research/cog-2026/label-horizon.webp');
    expect(parsed.thumbnail.alt).toBe(figureCopy.labelHorizon.alt.en);
    expect(parsed.thumbnail.altKo).toBe(figureCopy.labelHorizon.alt.ko);
  });

  // 2026-12-10: an accepted paper's talk is still ahead (ACM SAC 2027, April 2027), so its card line says so
  it('says a talk is upcoming while the paper is accepted, as the paper page does', () => {
    const accepted = (format: 'Oral' | 'Poster' | 'Journal') => entry({ status: 'accepted', format });
    expect(toPaperCartridge(accepted('Oral'), 'ko', '/x/').credit).toBe('IEEE\u00a0CoG\u00a02026\u00a0· 구두\u00a0발표\u00a0예정');
    expect(toPaperCartridge(accepted('Oral'), 'en', '/x/').credit).toBe('IEEE\u00a0CoG\u00a02026\u00a0· Oral\u00a0presentation\u00a0(upcoming)');
    expect(talkPhrase({ status: 'accepted', format: 'Poster' }, 'en')).toBe('poster presentation (upcoming)');
    // not a talk, or the talk is given: the format alone
    expect(talkPhrase({ status: 'accepted', format: 'Journal' }, 'ko')).toBe('학술지 논문');
    expect(talkPhrase({ status: 'presented', format: 'Oral' }, 'ko')).toBe('구두 발표');
    expect(talkPhrase({ status: 'published', format: 'Oral' }, 'en')).toBe('oral presentation');
  });
});
