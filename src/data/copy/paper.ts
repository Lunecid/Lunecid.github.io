// src/data/copy/paper.ts — the paper pages' own words, both versions: the parts of a page, the rows of a paper's record,
// the way to the other papers and, for each paper, what its picture shows and what it did in one sentence. What is said
// here is said by the paper's own abstract or summary; numbers are fact tokens.
import type { PublicationFrontmatter } from '../../content/schemas';
import type { Localized } from '../../i18n/utils';

export interface PaperWords {
  /** What the picture at the top shows; its number comes from its alt text. */
  caption: string;
  /** The one sentence on the general version's label. */
  say: string;
  /** How it was done, read after the paper's summary. */
  how?: string;
  /** What the result chart shows, read before it. */
  found?: string;
}

export interface PaperCopy {
  did: string;
  about: string;
  /** The general version: the paper's first page as a print on the wall. */
  sheet: string;
  /** The English abstract of a paper written in Korean, which comes second. */
  abstractEn: string;
  terms: string;
  rows: {
    title: string;
    affiliation: string;
    place: Record<PublicationFrontmatter['format'], string>;
    talk: string;
    degree: string;
    state: string;
  };
  roles: { first: string; advisor: string };
  /** The way to a text that is not posted. */
  request: string;
  ways: { ways: string; all: string; previous: string; next: string };
  papers: Record<string, PaperWords>;
}

export const paperCopy: Localized<PaperCopy> = {
  ko: {
    did: '무엇을 했나',
    about: '논문 정보',
    sheet: '논문 첫 장',
    abstractEn: '영문 초록',
    terms: '색인어',
    rows: {
      title: '논문',
      affiliation: '소속',
      place: { Oral: '학회', Poster: '학회', Workshop: '학회', Journal: '학술지', Thesis: '학위논문' },
      talk: '발표',
      degree: '학위',
      state: '상태',
    },
    roles: { first: '제1저자', advisor: '지도교수' },
    request: '이메일로 전문 요청',
    ways: { ways: '다른 논문', all: '연구 전체', previous: '이전 논문', next: '다음 논문' },
    papers: {
      'cog-2026-engagement': {
        caption: '논문에서 교전 구간을 찾는 과정과 예측 설정입니다.',
        say: '공개 경기 기록만으로 교전 결과를 어디까지 예측할 수 있는지 쟀습니다.',
        how: 'Riot API는 선수 상태를 {case.snapshot-adj}에 한 번만 남기고, 킬 같은 사건만 밀리초 단위로 적습니다. 그래서 모든 한타를 찾으려 하지 않고, 킬이 일어난 시각과 위치를 기준으로 교전을 정의했습니다.',
        found: '시간 요약 통계로 설계한 표 입력을 쓴 LightGBM이 AUC {pub.cog-2026-engagement.fact.bestAuc}로 가장 높았습니다. 경기 후반과 자원이 한쪽으로 기운 상태에서는 성능이 올랐지만, 팽팽한 교전은 여전히 어려웠습니다.',
      },
      'sac-2027-evaluation-units': {
        caption: '한 경기의 점수를 모두 똑같이 올리면 경기 안의 순서는 그대로지만, 다른 경기 팀과의 순서는 틀어집니다.',
        say: '평가 지표가 비교하는 쌍이 결정이 비교하는 쌍과 다르면, 모델 설계의 결론이 달라진다는 것을 보였습니다.',
      },
      'ms-thesis-engagement-value': {
        caption: '연구 질문과 장별 분석 단계입니다.',
        say: '결과가 기록되지 않는 사건의 가치를 승리\u00A0확률의 변화로 정하고, 그 방향을 예측했습니다.',
      },
      'dbr-counseling-keywords': {
        caption: '상담 기록에서 집단별 특징어를 고르고, 전체 어휘의 대응분석과 연결해 단어별로 해석하는 과정입니다.',
        say: '아동 상담 기록의 특징어가 어떤 집단 간 차이를 반영하는지 구분하는 분석 틀을 제안했습니다.',
      },
    },
  },
  en: {
    did: 'What I did',
    about: 'About the paper',
    sheet: 'First page',
    abstractEn: 'English abstract',
    terms: 'Index terms',
    rows: {
      title: 'Paper',
      affiliation: 'Affiliation',
      place: { Oral: 'Conference', Poster: 'Conference', Workshop: 'Conference', Journal: 'Journal', Thesis: 'Thesis' },
      talk: 'Talk',
      degree: 'Degree',
      state: 'Status',
    },
    roles: { first: 'first author', advisor: 'advisor' },
    request: 'Request the full text by email',
    ways: { ways: 'Other papers', all: 'All research', previous: 'Previous paper', next: 'Next paper' },
    papers: {
      'cog-2026-engagement': {
        caption: 'How the paper locates an engagement, and the prediction setting.',
        say: 'Measures how far public match records alone can predict the outcome of a fight.',
        how: 'The Riot API stores each player’s state only {case.snapshot-every} and times only events such as kills to the millisecond. So I did not try to find every teamfight, and defined an engagement by when and where its kills happened.',
        found: 'LightGBM on engineered tabular summaries over time scored highest, with an AUC of {pub.cog-2026-engagement.fact.bestAuc}. Performance rose late in the game and when one side held more resources, but close engagements stayed difficult.',
      },
      'sac-2027-evaluation-units': {
        caption: 'Raising every score of one match by the same amount keeps the order within the match, but breaks the order against teams of another match.',
        say: 'Shows that design conclusions change when a metric compares other pairs than the decision it serves.',
      },
      'ms-thesis-engagement-value': {
        caption: 'The research questions and the analysis steps by chapter (labels in Korean).',
        say: 'Values an event whose outcome the records do not state by the change in win probability, and predicts its direction.',
      },
      'dbr-counseling-keywords': {
        caption: 'Keywords are selected for each group of counseling records and linked to a correspondence analysis of the full vocabulary, to read them word by word (labels in Korean).',
        say: 'Proposes a way to tell which difference between groups each keyword of child counseling records reflects.',
      },
    },
  },
};
