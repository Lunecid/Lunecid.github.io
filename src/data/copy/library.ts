// src/data/copy/library.ts — the words of the game version's library: every work of the site (papers and projects) shown
// the way a game launcher shows what you own. A project brings its own sentence, tools and team from its content file;
// a paper says here in one sentence what it did, how large its data is and what it earned. Numbers are fact tokens.
import type { TagKey } from '../../content/tags';
import type { Localized } from '../../i18n/utils';

export interface PaperShelfCopy {
  /** The line under the title; absent: the venue and the talk, from the frontmatter. */
  from?: string;
  /** One sentence for the screen; absent: the paper's own summary (tldr), where that is one sentence. */
  line?: string;
  /** What it was done with, for a paper whose frontmatter has no `card` (tags, tools). */
  method?: string;
  tags?: TagKey[];
  scale: string;
  feat: string;
}

export interface LibraryCopy {
  title: string;
  tabs: { label: string; all: string; research: string; project: string };
  /** The labels of the facts under a work's title. */
  terms: { genre: string; tools: string; method: string; scale: string; team: string; role: string; feat: string; period: string };
  open: string;
  pdf: string;
  code: string;
  shelf: string;
  /** What a screen reader hears after a cover was pressed (%t is the work's title); a work with a page of its own adds the
   *  second sentence. */
  shown: string;
  again: string;
  /** On a work's page: the way to the next one. */
  next: string;
  papers: Record<string, PaperShelfCopy>;
  /** A project's result other than a prize. */
  results: Record<string, string>;
  /** The owner's own part in each team project, in a few words: a row beside the big screen, and what a work without a
   *  picture says on its tile. The project's page tells it in full. */
  parts: Record<string, string>;
}

export const libraryCopy: Localized<LibraryCopy> = {
  ko: {
    title: '라이브러리',
    tabs: { label: '보여 줄 작업', all: '전체', research: '연구', project: '프로젝트' },
    terms: { genre: '장르', tools: '도구', method: '방법', scale: '규모', team: '인원', role: '맡은 일', feat: '업적', period: '기간' },
    open: '자세히 보기',
    pdf: '논문 PDF',
    code: '코드',
    shelf: '작업 고르기',
    shown: '%t: 큰 화면에 보입니다.',
    again: '한 번 더 누르면 페이지가 열립니다.',
    next: '다음 작업',
    papers: {
      'cog-2026-engagement': {
        scale: '한국 서버 마스터 이상 {pub.cog-2026-engagement.fact.matches}경기',
        feat: '{pub.cog-2026-engagement.venueShort} {pub.cog-2026-engagement.format}',
      },
      'sac-2027-evaluation-units': {
        line: '같은 경기 안에서 AUC를 재면 손실 함수와 팀 간 어텐션의 이득은 {pub.sac-2027-evaluation-units.fact.lossGain} 이하로 줄고, 자기장·이동·경쟁 입력의 이득은 그대로 남았습니다.',
        scale: '{pub.sac-2027-evaluation-units.fact.matches}경기 · 팀-단계 표본 {pub.sac-2027-evaluation-units.fact.samples}개',
        feat: '{pub.sac-2027-evaluation-units.venueShort} 정규 논문 채택',
      },
      'ms-thesis-engagement-value': {
        from: '부산대학교 · {pub.ms-thesis-engagement-value.fact.approved} 인준',
        line: '교전 전후 승리 확률의 변화로 교전의 가치를 정하고, 교전 직전 상태로 그 방향을 예측했습니다.',
        method: 'LightGBM · 승리 확률 모델',
        tags: ['ml'],
        scale: '{pub.ms-thesis-engagement-value.fact.matches}경기 · 교전 {pub.ms-thesis-engagement-value.fact.engagements}개',
        feat: '석사 학위논문 인준',
      },
      'dbr-counseling-keywords': {
        from: '학술지 논문 · {pub.dbr-counseling-keywords.year}',
        line: '공개 아동 상담 기록의 특징어 선정에 대응분석과 집단별 사용 비율 대조를 결합해, 각 특징어가 어떤 차이를 반영하는지 구분했습니다.',
        method: '한국어 형태소 분석 · 대응분석',
        tags: ['nlp', 'stats'],
        scale: '학습용 상담 기록 {pub.dbr-counseling-keywords.fact.records}건',
        feat: '데이타베이스연구 게재 예정',
      },
    },
    results: { 'resort-menu-demand': '{project.resort-menu-demand.fact.teams}팀 중 {project.resort-menu-demand.fact.rank}위' },
    parts: {
      'school-zone-blindspots': '문제 정의, 공공데이터 구축, XGBoost 모델, 공간 교차검증',
      'kickick-park': '주제 선정, 전처리, Tableau 시각화, 웹사이트 구축',
      'resort-menu-demand': '예측 파이프라인 전체 설계와 구현',
      'youth-startup-location': '데이터 탐색, 데이터 엔지니어링',
      'kbo-attendance': '웹 크롤링, 전처리',
      'seoul-apartment-automl': '주제 선정, 데이터 처리, 시각화',
    },
  },
  en: {
    title: 'Library',
    tabs: { label: 'Works to show', all: 'All', research: 'Research', project: 'Projects' },
    terms: { genre: 'Genre', tools: 'Tools', method: 'Methods', scale: 'Scale', team: 'Team', role: 'My part', feat: 'Achievement', period: 'Period' },
    open: 'Open',
    pdf: 'Paper PDF',
    code: 'Code',
    shelf: 'Pick a work',
    shown: '%t is on the big screen.',
    again: 'Press again to open its page.',
    next: 'Next work',
    papers: {
      'cog-2026-engagement': {
        scale: '{pub.cog-2026-engagement.fact.matches} Korean-server matches, Master tier and above',
        feat: '{pub.cog-2026-engagement.venueShort} oral presentation',
      },
      'sac-2027-evaluation-units': {
        line: 'Measured within matches, the gains from the loss and from attention across teams shrink to {pub.sac-2027-evaluation-units.fact.lossGain} AUC or less, while zone, movement and competition inputs keep theirs.',
        scale: '{pub.sac-2027-evaluation-units.fact.matches} matches · {pub.sac-2027-evaluation-units.fact.samples} team-phase samples',
        feat: '{pub.sac-2027-evaluation-units.venueShort} regular paper, accepted',
      },
      'ms-thesis-engagement-value': {
        from: 'Pusan National University · approved {pub.ms-thesis-engagement-value.fact.approved}',
        line: 'Defines the value of an engagement as the change in win probability across it, and predicts its direction from the state just before.',
        method: 'LightGBM · win-probability model',
        tags: ['ml'],
        scale: '{pub.ms-thesis-engagement-value.fact.matches} matches · {pub.ms-thesis-engagement-value.fact.engagements} engagements',
        feat: 'M.S. thesis approved',
      },
      'dbr-counseling-keywords': {
        from: 'Journal paper · {pub.dbr-counseling-keywords.year}',
        line: 'Combines keyword selection in public child counseling records with correspondence analysis and usage rates per group, to tell which difference each keyword reflects.',
        method: 'Korean morphological analysis · correspondence analysis',
        tags: ['nlp', 'stats'],
        scale: '{pub.dbr-counseling-keywords.fact.records} training records',
        feat: 'To appear in Database Research',
      },
    },
    results: { 'resort-menu-demand': '{project.resort-menu-demand.fact.rank}nd of {project.resort-menu-demand.fact.teams} teams' },
    parts: {
      'school-zone-blindspots': 'Problem framing, public-data pipeline, XGBoost model, spatial cross-validation',
      'kickick-park': 'Topic, preprocessing, Tableau visualizations, website',
      'resort-menu-demand': 'The whole forecasting pipeline',
      'youth-startup-location': 'Data exploration, data engineering',
      'kbo-attendance': 'Web crawling, data cleaning',
      'seoul-apartment-automl': 'Topic, data processing, visualization',
    },
  },
};
