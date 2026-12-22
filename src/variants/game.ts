// src/variants/game.ts — the game data analyst version (the published site). Copy moved here from resume.yaml profile,
// ui.ts site.title and pages.ts (R-3); facts are tokens (R-4). The research page's lab note (formerly research-page.ts
// forLabs, then identity.labNote) left both versions on 2026-12-11 (owner: "블록 없애").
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
  github: fromUi('section.github'),
  figures: fromUi('section.figures'),
  links: fromUi('section.links'),
  projectDetails: fromUi('section.projectDetails'),
  researchContribution: fromUi('section.researchContribution'),
  pageResearch: same('RESEARCH'),
  pageProjects: same('SELECT YOUR PROJECT'),
  pageRecords: same('RECORDS'),
  heroLabel: same(''), // the hero opens with the job title lettering, not with a label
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
    // owner 2026-12-10: the ACM SAC 2027 paper (accepted, regular paper) follows the CoG talk; owner 2026-12-11: told the
    // game way here (PUBG, pooled across matches vs within a match), the general implication on the general version
    about: {
      ko: '부산대학교 데이터사이언스전문대학원 석사과정에서 게임 데이터를 연구하고 있습니다. 리그 오브 레전드의 공개 경기 기록(Riot API)으로 교전 결과를 예측한 연구를 {pub.cog-2026-engagement.venueShort}에서 구두 발표했습니다. PUBG 탈락 예측에서 여러 경기를 합친 평가와 한 경기 안의 평가가 모델 설계에 대해 서로 다른 결론을 낸다는 연구는 {pub.sac-2027-evaluation-units.venueShort} 정규 논문으로 채택되었습니다. 공공데이터 경진대회와 팀 프로젝트에서는 공간 데이터 분석과 예측 모델을 맡았습니다.',
      en: 'I am an M.S. student at the Graduate School of Data Science, Pusan National University, working on game data. I presented a study that predicts the outcome of kill-conditioned engagements in League of Legends from public match records (Riot API) as an oral paper at {pub.cog-2026-engagement.venueShort}. A study showing that in PUBG elimination prediction an evaluation pooled across matches and one within a match lead to different conclusions about model design was accepted to {pub.sac-2027-evaluation-units.venueShort} as a regular paper. In public-data competitions and team projects, I worked on spatial data analysis and predictive models.',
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
