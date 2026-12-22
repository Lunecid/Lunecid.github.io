// src/data/copy/works.ts — the words of the two pages that show every work: the lead of the library (game version), the
// lead of the exhibition room and the labels of its works (general version). The three works that also hang on the general
// home have their labels there (data/home.ts). Facts are tokens; %papers, %works, %from and %to are counted by the view.
import type { Localized } from '../../i18n/utils';
import type { ProjectSlug } from '../../lib/routes';
import type { WorkLabel } from './data/home';

export interface WorksCopy {
  /** The library's page: its name (the menu says 프로젝트), the name of its list, its lead. */
  title: string;
  list: string;
  library: string;
  room: string;
  labels: Partial<Record<ProjectSlug, WorkLabel>>;
}

export const worksCopy: Localized<WorksCopy> = {
  ko: {
    title: '프로젝트 라이브러리',
    list: '작업 목록',
    library: '논문 %papers편과 석사 학위논문, 프로젝트 %works개입니다.',
    room: '%from년부터 %to년까지 만든 작품 %works점입니다.',
    labels: {
      'resort-menu-demand': { made: '메뉴별 판매 기록, BiGRU·LightGBM', about: '리조트 메뉴의 다음 한 주 수요 예측', role: '전처리부터 후처리까지 파이프라인 전체' },
      'kbo-attendance': { made: 'KBO 정규 시즌 경기·관중 기록', about: '부진할 때 홈 관중이 줄어드는지 구단별로 본 통계 검정', role: '정규 시즌 데이터 웹 크롤링과 전처리' },
      'seoul-apartment-automl': { made: 'Python, AutoML, Tableau', about: 'AutoML로 고른 서울 아파트 매매가 예측 모델', role: '주제 선정·데이터 처리·시각화 (모델링 제외)' },
    },
  },
  en: {
    title: 'Project library',
    list: 'Work list',
    library: '%papers papers, the M.S. thesis and %works projects.',
    room: '%works works made between %from and %to.',
    labels: {
      'resort-menu-demand': { made: 'Daily menu sales, BiGRU and LightGBM', about: 'Next week’s demand for each menu item of a resort’s restaurants', role: 'the whole pipeline, from preprocessing to post-processing' },
      'kbo-attendance': { made: 'KBO regular-season games and attendance', about: 'A test of whether each club’s home crowd shrinks in a slump', role: 'web crawling and cleaning' },
      'seoul-apartment-automl': { made: 'Python, AutoML, Tableau', about: 'A sale-price model for Seoul apartments, chosen with AutoML', role: 'topic, data processing, visualization (not the modeling)' },
    },
  },
};
