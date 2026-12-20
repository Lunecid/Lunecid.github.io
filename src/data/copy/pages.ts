import { GOATCOUNTER } from '../../config';
import type { Lang } from '../../i18n/ui';
import type { Localized } from '../../i18n/utils';

export type PageKey =
  | 'chooser'
  | 'home'
  | 'research'
  | 'research-story'
  | 'projects'
  | 'records'
  | 'player-log'
  | 'stats'
  | 'privacy'
  | 'credits'
  | 'not-found';

export type CommonPageKey = Exclude<PageKey, 'home' | 'records'>;

/**
 * The paper pages' meta (/research/<id>/), one entry per publication with a page (variants/index.ts paperMetaFor).
 * Owner 2026-12-10: the ACM SAC 2027 paper is the second paper page, so the page meta moved here from the single
 * 'research-story' entry (which stays the CoG paper's, below). Titles never name a game: they become the <title> and
 * the OG card title (§5.11, og-pages.ts). A paper without a PDF says so (no "PDF" in its description).
 */
export const PAPER_META = {
  'cog-2026-engagement': {
    ko: {
      title: '교전 결과 예측 논문 · 백성은',
      description: '교전 직전 {pub.cog-2026-engagement.fact.window}의 공개 경기 기록으로 교전 뒤 이득을 예측한 {pub.cog-2026-engagement.venueShort} 구두 발표 논문의 초록, BibTeX, PDF.',
    },
    en: {
      title: 'Engagement Outcome Prediction Paper · Seongeun Baek',
      description: 'Abstract, BibTeX and PDF of an {pub.cog-2026-engagement.venueShort} oral paper that predicts engagement outcomes from {pub.cog-2026-engagement.fact.window} of public match records.',
    },
  },
  'sac-2027-evaluation-units': {
    ko: {
      title: '탈락 예측의 평가 단위 논문 · 백성은',
      description: '배틀로얄 경기의 팀 탈락 예측에서 AUC가 비교하는 팀 쌍에 따라 손실 함수와 모델 구조의 결론이 달라짐을 보인 {pub.sac-2027-evaluation-units.venueShort} 논문(구두 발표 예정)의 초록과 BibTeX.',
    },
    en: {
      title: 'Evaluation Units in Elimination Prediction Paper · Seongeun Baek',
      // short enough for four lines on the OG card, like the CoG description (the title names the task)
      description: 'Abstract and BibTeX of an {pub.sac-2027-evaluation-units.venueShort} oral paper (to appear) showing that the team pairs an AUC compares change design conclusions.',
    },
  },
  // owner 2026-12-20: the Database Research paper (accepted, issue to come; written in Korean) and the M.S. thesis
  // (approved 2026-12-18); neither posts a PDF, so the descriptions say abstract and BibTeX only
  'dbr-counseling-keywords': {
    ko: {
      title: '아동 상담 발화 특징어 논문 · 백성은',
      description: '아동 상담 기록의 학대의심 유형별 특징어가 의심 여부의 차이와 유형 간 차이 중 무엇을 반영하는지 대응분석으로 가려낸 {pub.dbr-counseling-keywords.venueShort} 게재 예정 논문의 초록과 BibTeX.',
    },
    en: {
      title: 'Child Counseling Keywords Paper · Seongeun Baek',
      description: 'Abstract and BibTeX of a {pub.dbr-counseling-keywords.venueShort} paper (in Korean, to appear) on which group contrast each keyword of child counseling records reflects.',
    },
  },
  'ms-thesis-engagement-value': {
    ko: {
      title: '교전 가치 석사 학위논문 · 백성은',
      description: '교전 전후 추정 승리 확률의 변화로 교전 가치를 정의하고 교전 직전 상태로 그 방향을 예측한 석사 학위논문의 초록과 BibTeX.',
    },
    en: {
      title: 'M.S. Thesis on Engagement Value · Seongeun Baek',
      description: 'Abstract and BibTeX of an M.S. thesis (in Korean) that defines engagement value as the change in estimated win probability and predicts its direction.',
    },
  },
} as const satisfies Record<string, Localized<{ title: string; description: string }>>;
export type PaperMetaId = keyof typeof PAPER_META;

/**
 * The general version's description of a paper page where it reads the paper by its general implication (owner
 * 2026-12-11: "일반버전에서 강조해야할 점(일반화된 함의)"); the title stays PAPER_META's. Others use PAPER_META on both.
 */
export const PAPER_META_DATA: Partial<Record<PaperMetaId, Localized<{ description: string }>>> = {
  'sac-2027-evaluation-units': {
    ko: { description: '평가 지표가 비교하는 쌍이 결정이 비교하는 쌍과 다르면 모델 설계의 결론이 바뀐다는 것을 보인 {pub.sac-2027-evaluation-units.venueShort} 논문(구두 발표 예정)의 초록과 BibTeX.' },
    en: { description: 'Abstract and BibTeX of an {pub.sac-2027-evaluation-units.venueShort} oral paper (to appear) showing that design conclusions change when a metric compares other pairs than the decision does.' },
  },
  // owner 2026-12-20: the thesis read by its general implication (its tldrData)
  'ms-thesis-engagement-value': {
    ko: { description: '기록에 결과 척도가 없는 사건의 가치를 추정 승리 확률의 변화로 정의하고 그 방향을 사건 직전 상태로 예측한 뒤, 위약 구간과 분포 이동으로 한계까지 잰 석사 학위논문의 초록과 BibTeX.' },
    en: { description: 'Abstract and BibTeX of an M.S. thesis (in Korean) that values events with no recorded outcome by the change in estimated win probability and tests its limits.' },
  },
};

/** /stats/ meta for both states: 'offline' while GOATCOUNTER.code is null (nothing collected), else 'collecting'. */
export const STATS_META: Record<'offline' | 'collecting', Localized<{ title: string; description: string }>> = {
  offline: {
    ko: {
      title: '방문 통계 · 백성은',
      description: '방문 통계는 GoatCounter를 연결한 뒤 이 페이지에 공개합니다. 아직 방문 기록을 모으지 않습니다.',
    },
    en: {
      title: 'Visitor Stats · Seongeun Baek',
      description: 'Visitor statistics will be published here once GoatCounter is connected. No visits are recorded yet.',
    },
  },
  collecting: {
    ko: {
      title: '방문 통계 · 백성은',
      description: '쿠키 없이 모은 이 사이트의 방문 수, 인기 페이지, 유입 경로.',
    },
    en: {
      title: 'Visitor Stats · Seongeun Baek',
      description: 'Visits, top pages, and referrers for this site, collected without cookies.',
    },
  },
};

/** /stats/ meta for a GoatCounter site code: 'offline' while it is null, 'collecting' once it is set (P2-33). */
export function statsMetaFor(code: string | null): Localized<{ title: string; description: string }> {
  return STATS_META[code === null ? 'offline' : 'collecting'];
}

/**
 * Exact <title> and meta description per page. Neither titles nor descriptions (which are also og:description and
 * the OG card subtitle) contain game trademarks such as Riot (tests/unit/page-meta.test.ts); body text may.
 */
export const PAGE_META: Record<CommonPageKey, Localized<{ title: string; description: string }>> = {
  // CA-19: the chooser (spec §6). The description is the owner-approved B-13 sentence.
  chooser: {
    ko: { title: '백성은 · 포트폴리오', description: '데이터로 사람의 행동을 읽는 분석가입니다. 보고 싶은 포트폴리오를 고르세요.' },
    en: { title: 'Seongeun Baek · Portfolio', description: 'I read human behaviour from data. Choose the portfolio you want to see.' },
  },
  research: {
    ko: {
      title: '연구 · 백성은',
      description: '게임 로그로 플레이어의 선택과 팀 플레이를 연구합니다. 논문, 진행 중인 연구, 연구 관심사.',
    },
    en: {
      title: 'Research · Seongeun Baek',
      description: 'Research on player decisions and team play from game logs: publications, ongoing work, and interests.',
    },
  },
  // the first paper page's meta (each paper page reads its own: PAPER_META above, variants/index.ts paperMetaFor)
  'research-story': PAPER_META['cog-2026-engagement'],
  projects: {
    ko: {
      title: '프로젝트 · 백성은',
      description: '게임 로그 연구와 공공데이터 경진대회에서 한 데이터 분석 사례 연구입니다. 질문·데이터·방법·결과와 제 역할을 적었습니다.',
    },
    en: {
      title: 'Projects · Seongeun Baek',
      description: 'Data analysis case studies from game log research and public-data competitions, with the question, data, method, results and my role in each.',
    },
  },
  'player-log': {
    ko: {
      title: '플레이 로그 · 백성은',
      description: '회원 카드, 좋아하는 게임과 캐릭터, 이 사이트에서 모을 수 있는 업적.',
    },
    en: {
      title: 'Player Log · Seongeun Baek',
      description: 'A membership card, the games and characters I like, and the achievements you can collect on this site.',
    },
  },
  // P2-33: the description follows GOATCOUNTER.code (see STATS_META below), like the page itself.
  stats: statsMetaFor(GOATCOUNTER.code),
  privacy: {
    ko: {
      title: '개인정보 처리방침 · 백성은',
      description: '이 사이트가 모으는 정보와 모으지 않는 정보.',
    },
    en: {
      title: 'Privacy Policy · Seongeun Baek',
      description: 'What this site collects and what it does not.',
    },
  },
  credits: {
    ko: {
      title: '출처·고지 · 백성은',
      description: '이 사이트에 쓴 이미지, 데이터, 글꼴 등의 출처와 권리 고지.',
    },
    en: {
      title: 'Credits · Seongeun Baek',
      description: 'Sources and rights notices for the images, data, fonts and other media on this site.',
    },
  },
  'not-found': {
    ko: {
      title: '페이지를 찾을 수 없습니다 · 백성은',
      description: '페이지를 찾을 수 없습니다. Page not found.',
    },
    en: {
      title: 'Page not found · Seongeun Baek',
      description: 'Page not found. 페이지를 찾을 수 없습니다.',
    },
  },
};

/** Project case-study <title>/description: `${title} · 백성은` / `${title} · Seongeun Baek`, description = summary. */
export function projectPageMeta(title: string, summary: string, lang: Lang): { title: string; description: string } {
  return { title: `${title} · ${lang === 'ko' ? '백성은' : 'Seongeun Baek'}`, description: summary };
}
