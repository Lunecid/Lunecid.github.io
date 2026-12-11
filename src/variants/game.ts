// src/variants/game.ts — the game data analyst version (the published site). Copy moved here from resume.yaml profile,
// ui.ts site.title, research-page.ts forLabs and pages.ts (R-3); facts are tokens (R-4).
import { ui } from '../i18n/ui';
import type { Localized } from '../i18n/utils';
import { BASE_PATH, VARIANT_MODULES, VARIANT_PREFIX } from './ids';
import type { CaptionKey, Variant } from './types';

const fromUi = (key: keyof typeof ui.ko): Localized => ({ ko: ui.ko[key], en: ui.en[key] });
const same = (text: string): Localized => ({ ko: text, en: text });

/** Today's HUD captions (A-30: the data version copies them until P2-4). */
const GAME_CAPTIONS: Readonly<Record<CaptionKey, Localized>> = {
  research: fromUi('section.research'),
  publications: fromUi('section.publications'),
  projects: fromUi('section.projects'),
  selectProject: fromUi('section.selectProject'),
  patchNotes: fromUi('section.patchNotes'),
  profile: fromUi('section.profile'),
  background: fromUi('section.background'),
  achievements: fromUi('section.achievements'),
  inventory: fromUi('section.inventory'),
  skills: fromUi('section.skills'),
  documents: fromUi('section.documents'),
  interests: fromUi('section.interests'),
  inProgress: fromUi('section.inProgress'),
  forLabs: fromUi('section.forLabs'),
  github: fromUi('section.github'),
  figures: fromUi('section.figures'),
  links: fromUi('section.links'),
  projectDetails: fromUi('section.projectDetails'),
  researchContribution: fromUi('section.researchContribution'),
  pageResearch: same('RESEARCH'),
  pageProjects: same('SELECT YOUR PROJECT'),
  pageRecords: same('RECORDS'),
  heroLabel: same('[ PLAYER PROFILE ]'),
  nowPlaying: same('[ NOW PLAYING ]'),
};

export const gameVariant: Variant = {
  id: 'game',
  prefix: VARIANT_PREFIX.game,
  modules: VARIANT_MODULES.game,
  layout: 'base',
  theme: 'hud',
  identity: {
    headline: { ko: '게임 데이터 분석가 · 연구자', en: 'Game Data Analyst · Researcher' },
    siteTitle: { ko: '백성은 · 게임 데이터 분석가·연구자', en: 'Seongeun Baek · Game Data Analyst & Researcher' },
    tagline: { ko: '플레이어를 예측하는 데서 멈추지 않고, 이해하는 데이터를 만듭니다.', en: 'Beyond predicting players: building data that explains them.' },
    // owner 2026-12-10: the Ph.D. is decided (GIST, Department of AI, from March 2027), so the line that prepared for
    // both a job and a Ph.D. gives way to the admission (resume.yaml admission; {person.admission})
    status: {
      ko: '{person.graduation} 석사 졸업 예정 · {person.admission} GIST AI학과 박사과정 진학 예정',
      en: 'M.S. expected {person.graduation} · Starting a Ph.D. in AI at GIST in {person.admission}',
    },
    // owner 2026-12-10: the ACM SAC 2027 paper (accepted, regular paper) follows the CoG talk
    about: {
      ko: '부산대학교 데이터사이언스전문대학원 석사과정에서 게임 데이터를 연구하고 있습니다. 리그 오브 레전드의 공개 경기 기록(Riot API)으로 교전 결과를 예측한 연구를 {pub.cog-2026-engagement.venueShort}에서 구두 발표했습니다. 배틀로얄 경기의 탈락 예측에서 평가 단위가 설계 결론을 바꾼다는 연구는 {pub.sac-2027-evaluation-units.venueShort} 정규 논문으로 채택되었습니다. 공공데이터 경진대회와 팀 프로젝트에서는 공간 데이터 분석과 예측 모델을 맡았습니다.',
      en: 'I am an M.S. student at the Graduate School of Data Science, Pusan National University, working on game data. I presented a study that predicts the outcome of kill-conditioned engagements in League of Legends from public match records (Riot API) as an oral paper at {pub.cog-2026-engagement.venueShort}. A study showing that the evaluation unit changes design conclusions in battle-royale elimination prediction was accepted to {pub.sac-2027-evaluation-units.venueShort} as a regular paper. In public-data competitions and team projects, I worked on spatial data analysis and predictive models.',
    },
    // owner 2026-12-10: the body's closing sentences say where the Ph.D. starts (CILab, GIST) instead of "preparing to
    // apply"; the title stays the contract's
    labNote: {
      title: { ko: '게임 연구실 교수님께', en: 'For game research labs' },
      body: {
        ko: '공개 게임 데이터로 재현할 수 있는 벤치마크를 만들고, 무엇을 예측할 수 있고 무엇은 할 수 없는지까지 재는 연구를 이어 가고 싶습니다. 대규모 경기 로그의 수집과 정제, 시간 순서를 지킨 평가, 결과의 한계를 글로 정리하는 일을 직접 해 왔고, 그 결과를 {pub.cog-2026-engagement.venueShort}에서 구두 발표했습니다. {person.graduation} 석사 졸업 후 {person.admission}부터 GIST AI학과 CILab(김경중 교수 연구실)에서 박사과정을 시작합니다. 공동 연구나 질문은 이메일로 연락해 주세요.',
        en: 'I want to keep building reproducible benchmarks from public game data and measuring what can be predicted and what cannot. I have done the large-scale match log collection and cleaning, the time-ordered evaluation, and the write-up of limitations myself, and gave an oral presentation of the results at {pub.cog-2026-engagement.venueShort}. After my master’s ({person.graduation}), I will start a Ph.D. at CILab (Prof. Kyung-Joong Kim), Department of AI, GIST, in {person.admission}. Please email me about collaboration or questions.',
      },
    },
  },
  orders: {
    homeFeatured: ['pub:cog-2026-engagement', 'project:school-zone-blindspots', 'project:kickick-park'],
    // P2 Task 6 (P-07 F-062, owner decision 13, audit 2026-09-29): the page-less card comes before youth-startup-location,
    // so a linked case study closes the grid. Owner 2026-12-10: the ACM SAC 2027 paper is the second wide card. At four
    // columns the two papers share the first row, then a row of four projects and a row of two double-width cards
    // (ProjectCartridge: two wide cards first → the last two span two columns); a double slot holds a linked case study
    // (F-062), so the page-less card moves before kbo-attendance and youth-startup-location. At two columns the six
    // projects fill three rows without a span.
    projectsOrder: ['pub:cog-2026-engagement', 'pub:sac-2027-evaluation-units', 'project:school-zone-blindspots', 'project:kickick-park', 'project:resort-menu-demand', 'project:seoul-apartment-automl', 'project:kbo-attendance', 'project:youth-startup-location'],
    recordsProjectsOrder: ['project:school-zone-blindspots', 'project:kickick-park', 'project:youth-startup-location', 'project:resort-menu-demand', 'project:kbo-attendance', 'project:seoul-apartment-automl'],
    // A-17: equals today's end-month sort (tests/unit/resume-model.test.ts pins that).
    pdfProjectOrder: ['pub:cog-2026-engagement', 'project:youth-startup-location', 'project:school-zone-blindspots', 'project:kickick-park'],
  },
  documents: { resume: { ko: 'resume-ko', en: 'resume-en' }, academic: 'cv-academic', list: ['resume-ko', 'resume-en', 'cv-academic'] },
  nav: [
    { key: 'research', base: BASE_PATH.research },
    { key: 'projects', base: BASE_PATH.projects },
    { key: 'records', base: BASE_PATH.records },
    { key: 'player-log', base: BASE_PATH.playerLog },
  ],
  captions: GAME_CAPTIONS,
  pageMeta: {
    home: {
      ko: { title: '백성은 · 게임 데이터 분석가·연구자', description: '게임 데이터 분석가·연구자 백성은의 포트폴리오. 연구, 프로젝트, 이력서, 플레이 로그.' },
      en: { title: 'Seongeun Baek · Game Data Analyst & Researcher', description: 'Portfolio of Seongeun Baek, game data analyst and researcher. Research, projects, résumé, and player log.' },
    },
    records: {
      // owner 2026-11-28: the job-fit table left the page, so the description no longer names it
      ko: { title: '기록·이력서 · 백성은', description: '학력, 수상, 자격, 기술과 이력서 PDF.' },
      en: { title: 'Records & CV · Seongeun Baek', description: 'Education, awards, certifications, skills, and résumé PDFs.' },
    },
  },
};
