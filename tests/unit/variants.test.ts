import { describe, expect, it } from 'vitest';
import { PAGE_META } from '../../src/data/copy/pages';
import {
  CAPTION_KEYS, NEUTRAL_IDENTITY, VARIANTS, VARIANT_IDS, VARIANT_MODULES, VARIANT_PREFIX, captionFor, getVariant, navBase,
  pageMetaFor, resolveIdentity,
} from '../../src/variants';
import { dataVariant } from '../../src/variants/data';
import { gameVariant } from '../../src/variants/game';
import { resolveFacts } from '../../src/lib/facts';
import { t, type UiKey } from '../../src/i18n/utils';
import type { PageKey } from '../../src/data/copy/pages';
import type { Lang } from '../../src/i18n/ui';
import { containsTrademark } from '../../src/lib/seo';
import { loadFactSource } from '../helpers/fact-source';

const facts = loadFactSource();

describe('versions (spec §4.2, contract §1.6–§1.7)', () => {
  it('NEUTRAL_IDENTITY.siteTitle is the resume.yaml name (the neutral header, DataNav and the footers show it without reading the collection)', () => {
    const src = loadFactSource();
    for (const lang of ['ko', 'en'] as const) expect(NEUTRAL_IDENTITY.siteTitle[lang], lang).toBe(resolveFacts('{person.name}', lang, src));
  });

  it('registry, prefixes, modules, layout, theme, nav (owner 2026-11-28: no job-fit id, the table is gone)', () => {
    expect(Object.keys(VARIANTS)).toEqual([...VARIANT_IDS]);
    for (const id of VARIANT_IDS) {
      const v = getVariant(id);
      expect(v.id).toBe(id);
      expect(v.prefix).toBe(VARIANT_PREFIX[id]);
      expect(v.modules).toBe(VARIANT_MODULES[id]); // the same array, never a copy
      expect(v.layout).toBe(id === 'data' ? 'data' : 'base'); // P2-2 flipped data → 'data' (with the layout flip, contract §8.1 F-3)
      expect(v).not.toHaveProperty('jobfit');
    }
    expect(gameVariant.theme).toBe('hud');
    expect(dataVariant.theme).toBe('editorial');
    expect(gameVariant.nav).toEqual([
      { key: 'research', base: '/research/' }, { key: 'projects', base: '/projects/' },
      { key: 'records', base: '/records/' }, { key: 'player-log', base: '/player-log/' },
    ]);
    expect(dataVariant.nav).toEqual(gameVariant.nav.slice(0, 3));
    expect(navBase(dataVariant, 'projects')).toBe('/projects/');
    expect(() => navBase(dataVariant, 'player-log')).toThrow(/no player-log/);
  });

  it('game identity resolves to exactly the strings the site shows today', () => {
    const ko = resolveIdentity(gameVariant, 'ko', facts);
    const en = resolveIdentity(gameVariant, 'en', facts);
    expect(ko.headline).toBe('게임 데이터 분석가 · 연구자');
    expect(en.headline).toBe('Game Data Analyst · Researcher');
    expect(ko.siteTitle).toBe('백성은 · 게임 데이터 분석가·연구자');
    expect(en.siteTitle).toBe('Seongeun Baek · Game Data Analyst & Researcher');
    expect(ko.tagline).toBe('플레이어를 예측하는 데서 멈추지 않고, 이해하는 데이터를 만듭니다.');
    expect(en.tagline).toBe('Beyond predicting players: building data that explains them.');
    // owner 2026-12-10 (named): the Ph.D. is decided — the status names the GIST admission instead of preparing for both
    expect(ko.status).toBe('2027년 2월 석사 졸업 예정 · 2027년 3월 GIST AI학과 박사과정 진학 예정');
    expect(en.status).toBe('M.S. expected February 2027 · Starting a Ph.D. in AI at GIST in March 2027');
    // owner 2026-12-10 (named): the about adds the accepted ACM SAC 2027 paper after the CoG talk
    // owner 2026-12-11 (named): the game version tells it the game way (PUBG; pooled across matches vs within a match)
    expect(ko.about).toBe(
      '부산대학교 데이터사이언스전문대학원 석사과정에서 게임 데이터를 연구하고 있습니다. 리그 오브 레전드의 공개 경기 기록(Riot API)으로 교전 결과를 예측한 연구를 IEEE CoG 2026에서 구두 발표했습니다. PUBG 탈락 예측에서 여러 경기를 합친 평가와 한 경기 안의 평가가 모델 설계에 대해 서로 다른 결론을 낸다는 연구는 ACM SAC 2027 정규 논문으로 채택되었습니다. 공공데이터 경진대회와 팀 프로젝트에서는 공간 데이터 분석과 예측 모델을 맡았습니다.',
    );
    expect(en.about).toBe(
      'I am an M.S. student at the Graduate School of Data Science, Pusan National University, working on game data. I presented a study that predicts the outcome of kill-conditioned engagements in League of Legends from public match records (Riot API) as an oral paper at IEEE CoG 2026. A study showing that in PUBG elimination prediction an evaluation pooled across matches and one within a match lead to different conclusions about model design was accepted to ACM SAC 2027 as a regular paper. In public-data competitions and team projects, I worked on spatial data analysis and predictive models.',
    );
    // owner 2026-12-11 (named): the research page's lab note ("블록 없애") left both versions
    expect(ko).not.toHaveProperty('labNote');
  });

  it('data identity follows B-10, B-12, A-31 and the owner\'s about wording (P2-9)', () => {
    const ko = resolveIdentity(dataVariant, 'ko', facts);
    const en = resolveIdentity(dataVariant, 'en', facts);
    expect([ko.headline, en.headline]).toEqual(['데이터 사이언티스트 & 분석가', 'Data Scientist & Analyst']);
    expect([ko.siteTitle, en.siteTitle]).toEqual(['백성은 · 데이터 사이언티스트 & 분석가', 'Seongeun Baek · Data Scientist & Analyst']);
    expect([ko.tagline, en.tagline]).toEqual(['질문을 데이터로 바꾸고, 결과를 결정으로 잇습니다.', 'I turn questions into data, and results into decisions.']);
    expect([ko.status, en.status]).toEqual(['2027년 2월 석사 졸업 예정', 'M.S. expected February 2027']);
    expect(ko.status).not.toMatch(/박사/);
    expect(ko.about).toContain('IEEE CoG 2026에서 구두 발표했습니다.');
    expect(en.about).toContain('as an oral paper at IEEE CoG 2026.');
    expect(dataVariant.identity).not.toHaveProperty('labNote'); // owner 2026-12-11: the lab note left both versions
    expect(Object.keys(dataVariant.captions)).toEqual([...CAPTION_KEYS]); // A-30 replaced by the §8 table (P2-4)
    expect(Object.keys(gameVariant.captions)).toEqual([...CAPTION_KEYS]);
    expect(captionFor(gameVariant, 'selectProject', 'ko')).toBe('SELECT YOUR PROJECT');
  });

  it('neutral identity (B-11, B-13)', () => {
    expect(NEUTRAL_IDENTITY.headline).toEqual({ ko: '연구자 · 데이터 분석가', en: 'Researcher · Data Analyst' });
    expect(NEUTRAL_IDENTITY.siteTitle).toEqual({ ko: '백성은', en: 'Seongeun Baek' });
    expect(NEUTRAL_IDENTITY.oneLiner).toEqual({
      ko: '데이터로 사람의 행동을 읽는 분석가입니다. 보고 싶은 포트폴리오를 고르세요.',
      en: 'I read human behaviour from data. Choose the portfolio you want to see.',
    });
  });

  it('pageMetaFor: version override first, else the common PAGE_META; tokens resolved', () => {
    expect(pageMetaFor('home', 'ko', 'game', facts)).toEqual({ title: '백성은 · 게임 데이터 분석가·연구자', description: '게임 데이터 분석가·연구자 백성은의 포트폴리오. 연구, 프로젝트, 이력서, 플레이 로그.' });
    expect(pageMetaFor('home', 'en', 'game', facts).title).toBe('Seongeun Baek · Game Data Analyst & Researcher');
    expect(pageMetaFor('records', 'ko', 'game', facts).description).toBe('학력, 수상, 자격, 기술과 이력서 PDF.'); // owner 2026-11-28: the fit table is no longer named
    expect(pageMetaFor('home', 'ko', 'data', facts)).toEqual({ title: '백성은 · 데이터 사이언티스트 & 분석가', description: '데이터 사이언티스트이자 분석가인 백성은의 포트폴리오. 연구, 프로젝트, 이력서.' });
    expect(pageMetaFor('home', 'en', 'data', facts)).toEqual({ title: 'Seongeun Baek · Data Scientist & Analyst', description: 'Portfolio of Seongeun Baek, data scientist and analyst. Research, projects, and résumé.' });
    expect(pageMetaFor('records', 'ko', 'data', facts)).toEqual({ title: '기록·이력서 · 백성은', description: '학력, 수상, 자격, 기술과 이력서 PDF.' });
    expect(pageMetaFor('records', 'en', 'data', facts)).toEqual(pageMetaFor('records', 'en', 'game', facts));
    expect(pageMetaFor('projects', 'ko', 'data', facts).description).toBe('공공데이터 경진대회, 부산시·부산테크노파크 데이토리 랩(Datory Lab) 과제, 멀티캠퍼스 부트캠프 프로젝트와 연구에서 한 데이터 분석 사례 연구입니다. 질문·데이터·방법·결과와 제 역할을 적었습니다.');
    expect(pageMetaFor('projects', 'en', 'data', facts)).toEqual({ title: 'Projects · Seongeun Baek', description: 'Data analysis case studies from a public-data competition, a Busan Technopark Datory Lab task, a Multicampus bootcamp and research, with my role in each.' });
    expect(pageMetaFor('projects', 'ko', 'game', facts)).toEqual(PAGE_META.projects.ko);
    expect(pageMetaFor('research', 'en', 'data', facts)).toEqual({ title: 'Research · Seongeun Baek', description: 'Papers on engagement outcome prediction and on how the evaluation unit changes design conclusions, plus work in progress and research interests.' });
    expect(pageMetaFor('research', 'en', 'game', facts)).toEqual(PAGE_META.research.en);
    expect(pageMetaFor('chooser', 'ko', null, facts)).toEqual({ title: '백성은 · 포트폴리오', description: NEUTRAL_IDENTITY.oneLiner.ko });
    expect(pageMetaFor('chooser', 'en', null, facts).title).toBe('Seongeun Baek · Portfolio');
    expect(() => pageMetaFor('home', 'ko', null, facts)).toThrow(/no meta for 'home'/);
    expect(Object.keys(PAGE_META)).not.toContain('home');
    expect(Object.keys(PAGE_META)).not.toContain('records');
  });
});

describe('captions (P2-4, spec §8 editorial table)', () => {
  const TWINS: Partial<Record<(typeof CAPTION_KEYS)[number], UiKey>> = {
    research: 'section.research', publications: 'section.publications', projects: 'section.projects', selectProject: 'section.selectProject',
    patchNotes: 'section.patchNotes', profile: 'section.profile', background: 'section.background', achievements: 'section.achievements',
    inventory: 'section.inventory', skills: 'section.skills', documents: 'section.documents',
    interests: 'section.interests', inProgress: 'section.inProgress', github: 'section.github',
    figures: 'section.figures', links: 'section.links', projectDetails: 'section.projectDetails', researchContribution: 'section.researchContribution',
  };

  it('game captions are today\'s HUD strings (game output unchanged)', () => {
    for (const lang of ['ko', 'en'] as const) {
      for (const [key, uiKey] of Object.entries(TWINS)) expect(captionFor(gameVariant, key as (typeof CAPTION_KEYS)[number], lang), key).toBe(t(lang, uiKey!));
      expect(captionFor(gameVariant, 'pageResearch', lang)).toBe('RESEARCH');
      expect(captionFor(gameVariant, 'pageProjects', lang)).toBe('SELECT YOUR PROJECT');
      expect(captionFor(gameVariant, 'pageRecords', lang)).toBe('RECORDS');
      expect(captionFor(gameVariant, 'heroLabel', lang)).toBe(''); // the hero opens with the job title lettering, not a label
    }
  });

  it('general captions: every key, in the page language, no game vocabulary, no digits, no HUD capitals', () => {
    const GAME_WORDS = /PLAYER|PATCH|SELECT|QUEST|INVENTORY|MODE|GAME|NOW PLAYING|MAIN MENU|ACHIEVEMENT|게임|\[|\]|■/;
    for (const key of CAPTION_KEYS) {
      for (const lang of ['ko', 'en'] as const) {
        const caption = captionFor(dataVariant, key, lang);
        expect(caption.trim(), `${key}.${lang}`).not.toBe('');
        expect(caption, `${key}.${lang}`).not.toMatch(GAME_WORDS);
        expect(caption, `${key}.${lang}`).not.toMatch(/\d/);
        expect(caption, `${key}.${lang}`).not.toMatch(/^[A-Z][A-Z ]+$/);
      }
      expect(captionFor(dataVariant, key, 'ko'), key).toMatch(/[가-힣]/);
    }
  });
});

describe('the general version\'s final copy (P2-9, spec §10.1)', () => {
  const facts = loadFactSource();

  // owner 2026-12-11 (named change): the owner's wording plus one sentence on the ACM SAC 2027 paper in its general
  // implication ("일반버전에서 강조해야할 점(일반화된 함의)"); no game name, unlike the game version's sentence
  it('about: the owner\'s wording, facts only, 합니다체, with the venue through its token', () => {
    expect(dataVariant.identity.about.ko).toBe('부산대학교 데이터사이언스전문대학원 석사과정에 재학하고 있습니다. 공공데이터 경진대회에서 주제 제안부터 데이터 처리, 예측 모델, 공간 매핑, 시각화까지 전 과정을 함께했고, 팀 프로젝트에서는 주제 선정과 데이터 수집·전처리, 시각화, 웹페이지 구현을 맡았습니다. 공개 경기 기록으로 교전 결과를 예측한 연구를 {pub.cog-2026-engagement.venueShort}에서 구두 발표했습니다. 평가 지표가 비교하는 쌍이 결정이 비교하는 쌍과 다르면 모델 설계의 결론이 바뀐다는 연구는 {pub.sac-2027-evaluation-units.venueShort} 정규 논문으로 채택되었습니다.');
    expect(dataVariant.identity.about.en).toBe('I am an M.S. student at the Graduate School of Data Science, Pusan National University. In a public-data competition I took part in the whole process, from proposing the topic to data processing, the predictive model, spatial mapping and visualization; in team projects I handled topic selection, data collection and preprocessing, visualization and building a website. I presented a study that predicts engagement outcomes from public match records as an oral paper at {pub.cog-2026-engagement.venueShort}. A study showing that design conclusions change when a metric compares other pairs than the decision it serves was accepted to {pub.sac-2027-evaluation-units.venueShort} as a regular paper.');
    expect(resolveIdentity(getVariant('data'), 'ko', facts).about).toContain('IEEE CoG 2026에서 구두 발표했습니다.');
    expect(resolveIdentity(getVariant('data'), 'ko', facts).about).toContain('ACM SAC 2027 정규 논문으로 채택되었습니다.');
    for (const lang of ['ko', 'en'] as const) {
      expect(resolveIdentity(getVariant('data'), lang, facts).about, lang).not.toMatch(/PUBG|배틀로얄|battle-royale/i);
      expect(resolveIdentity(getVariant('game'), lang, facts).about, lang).toMatch(/PUBG/);
    }
  });

  it('page meta: home, records, projects and research are general; titles and descriptions name no trademark and stay ≤ 160 characters', () => {
    const expected = {
      home: { ko: ['백성은 · 데이터 사이언티스트 & 분석가', '데이터 사이언티스트이자 분석가인 백성은의 포트폴리오. 연구, 프로젝트, 이력서.'], en: ['Seongeun Baek · Data Scientist & Analyst', 'Portfolio of Seongeun Baek, data scientist and analyst. Research, projects, and résumé.'] },
      records: { ko: ['기록·이력서 · 백성은', '학력, 수상, 자격, 기술과 이력서 PDF.'] },
      projects: { ko: ['프로젝트 · 백성은', '공공데이터 경진대회, 부산시·부산테크노파크 데이토리 랩(Datory Lab) 과제, 멀티캠퍼스 부트캠프 프로젝트와 연구에서 한 데이터 분석 사례 연구입니다. 질문·데이터·방법·결과와 제 역할을 적었습니다.'], en: ['Projects · Seongeun Baek', 'Data analysis case studies from a public-data competition, a Busan Technopark Datory Lab task, a Multicampus bootcamp and research, with my role in each.'] },
      // owner 2026-12-11 (named): both papers, the SAC one by its general implication
      research: { ko: ['연구 · 백성은', '공개 경기 기록으로 교전 결과를 예측한 논문, 평가 단위가 모델 설계의 결론을 바꾼다는 논문, 진행 중인 연구와 연구 관심사입니다.'], en: ['Research · Seongeun Baek', 'Papers on engagement outcome prediction and on how the evaluation unit changes design conclusions, plus work in progress and research interests.'] },
    } as const;
    for (const [key, langs] of Object.entries(expected)) {
      for (const [lang, [title, description]] of Object.entries(langs)) {
        const meta = pageMetaFor(key as PageKey, lang as Lang, 'data', facts);
        expect(meta, `${key}.${lang}`).toEqual({ title, description });
        expect(containsTrademark(`${meta.title} ${meta.description}`), `${key}.${lang}`).toBe(false);
        expect(meta.description.length).toBeLessThanOrEqual(160);
      }
    }
  });
});
