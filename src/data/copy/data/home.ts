// src/data/copy/data/home.ts — the general version's home copy: the first room, the featured works' labels, the research
// chart and the three rooms. Facts appear only as fact tokens (resolveDeep in the view); %n, and %q beside it, are
// numbers the view fills in; hrefs are base form (pageHref).
import type { ProjectSlug } from '../../../lib/routes';
import type { Localized } from '../../../i18n/utils';

/** A work's label under its frame: what it is made of, what it is, and the owner's own part in a team's work. */
export interface WorkLabel {
  made: string;
  about: string;
  role: string;
}

export interface DataHomeCopy {
  /** The line under the tagline: when the degree comes and what has been recognised. */
  status: string;
  cta: { projects: { label: string; href: string }; cv: string };
  /** The works that take turns in the first room's frame, in this order: how to read each picture, what it shows in words
      (alt), whose data its ground is; and the words of the marks beside the frame. */
  hung: { works: { slug: ProjectSlug; alt: string; shows: string; credit?: string }[]; choose: string; stop: string; go: string };
  featured: { title: string; more: string };
  works: Partial<Record<ProjectSlug, WorkLabel>>;
  research: { title: string; more: string; talk: string; text: string; data: string; cells: string; read: string };
  /** Each room's name comes from the menu; its line says what hangs there. */
  rooms: { title: string; research: string; projects: string; records: string };
  news: string;
  education: string;
}

export const dataHomeCopy: Localized<DataHomeCopy> = {
  ko: {
    status: '{person.graduation} 석사 졸업 예정 · {awards.name:top} {awards.count:top}회 · {pub.cog-2026-engagement.venueShort} {pub.cog-2026-engagement.format}',
    cta: { projects: { label: '프로젝트 보기', href: '/projects/' }, cv: '이력서 (PDF)' },
    hung: {
      works: [
        {
          slug: 'school-zone-blindspots',
          alt: '부산 전역 도로 지점의 어린이 보행자 사고 예측 확률을 유화처럼 그린 지도. 색이 붉고 진할수록 예측 확률이 높고, 어두운 점은 실제 사고 지점입니다.',
          shows: '어린이 보행자 사고 예측 확률. 붉을수록 높고, 점은 실제 사고입니다.',
          credit: '지도 © OpenStreetMap',
        },
        {
          slug: 'youth-startup-location',
          alt: '상권 유형별 지표 히트맵을 색면으로 그린 그림. 세로 네 줄이 상권 유형, 가로 일곱 줄이 지표이고, 붉을수록 평균보다 높고 푸를수록 낮습니다.',
          shows: '세로줄은 상권 유형, 가로줄은 지표입니다. 붉을수록 평균보다 높고, 푸를수록 낮습니다.',
        },
        {
          slug: 'kickick-park',
          alt: '밤에 찍은 킥보드 반납 사진을 유화처럼 그린 그림. 빨간 사각형은 모델이 찾은 주차구역, 주황 사각형 두 개는 서 있는 킥보드입니다.',
          shows: '밤 사진에서 모델이 찾은 주차구역(빨강)과 서 있는 킥보드(주황)입니다.',
        },
        {
          slug: 'resort-menu-demand',
          alt: '메뉴 수요 예측 과정을 작은 색면으로 그린 그림. 한 줄이 일주일이고, 회색 네 줄은 지난 판매, 파랑과 황토는 두 모델의 예측, 남색은 최종 예측입니다.',
          shows: '네 주의 판매(회색)로 두 모델(파랑·황토)이 다음 주(남색)를 예측합니다.',
        },
        {
          slug: 'kbo-attendance',
          alt: '구단별 홈경기 평균 관중을 두 점과 선으로 그린 그림. 오른쪽일수록 관중이 많고, 남색 점은 슬럼프 때, 하늘색 점은 그 밖의 경기입니다. 노란 선은 차이가 통계적으로 뚜렷한 구단입니다.',
          shows: '구단별 홈 관중. 남색은 슬럼프 때, 하늘색은 그 밖의 경기이고, 노란 선은 차이가 뚜렷한 구단입니다.',
        },
      ],
      choose: '걸린 작품 고르기',
      stop: '작품 넘김 멈추기',
      go: '작품 넘김 다시 시작',
    },
    featured: { title: '대표 프로젝트', more: '작품 %n점 모두 보기' },
    works: {
      'school-zone-blindspots': {
        made: '공공데이터 {project.school-zone-blindspots.fact.sources}종, XGBoost',
        about: '어린이 보행자 사고 위험을 예측한 {project.school-zone-blindspots.fact.points}개 지점',
        role: '문제 정의 주도, 데이터·XGBoost·히트맵',
      },
      'youth-startup-location': { made: '생활인구·소비매출·음식점 데이터', about: '부산 행정동 상권을 네 유형으로 나눈 입지 제안', role: '데이터 탐색과 엔지니어링' },
      'kickick-park': { made: 'Python, Tableau, Django', about: '킥보드 반납 사진을 올리면 점수가 쌓이는 웹 서비스', role: '주제 선정·전처리·시각화·웹사이트' },
    },
    research: {
      title: '연구',
      more: '연구 %n편 모두 보기',
      talk: '{pub.cog-2026-engagement.venueShort} {pub.cog-2026-engagement.format}',
      text: '교전 직전 {pub.cog-2026-engagement.fact.window}의 공개 경기 기록만으로 교전 뒤 어느 팀이 이득을 볼지 예측했습니다. 직접 설계한 표 형식 입력에 LightGBM을 쓴 조합이 신경망 일곱 개보다 높은 AUC를 냈습니다.',
      data: '한국 서버 마스터 이상 솔로 랭크 {pub.cog-2026-engagement.fact.matches}경기 · 테스트 AUC, 세 시드 평균',
      cells: '한 칸은 AUC %n이고, 왼쪽 끝은 우연 수준인 %q입니다. 빨강은 LightGBM, 노랑은 같은 표 입력을 쓴 MLP, 파랑은 나머지 신경망 여섯 개입니다.',
      read: '논문 읽기',
    },
    rooms: {
      title: '전시실',
      research: '논문 %n편, 석사 학위논문',
      projects: '작품 %n점, {awards.name:top} {awards.count:top}회',
      records: '학력, 수상, 자격, 이력서',
    },
    news: '소식',
    education: '학력',
  },
  en: {
    status: 'M.S. expected {person.graduation} · {awards.name:top} ×{awards.count:top} · {pub.cog-2026-engagement.format} at {pub.cog-2026-engagement.venueShort}',
    cta: { projects: { label: 'See projects', href: '/projects/' }, cv: 'Résumé (PDF)' },
    hung: {
      works: [
        {
          slug: 'school-zone-blindspots',
          alt: 'A map of Busan painted like an oil painting: the predicted probability of a child-pedestrian accident at each road point. The redder and darker, the higher; dark dots are recorded accidents.',
          shows: 'Predicted risk of child-pedestrian accidents: redder is higher, dots are real accidents.',
          credit: 'Map © OpenStreetMap',
        },
        {
          slug: 'youth-startup-location',
          alt: 'A heatmap painted in planes of color: four columns are types of commercial district, seven rows are indicators. Redder is above the average, bluer is below it.',
          shows: 'Columns are district types, rows are indicators: red is above average, blue below.',
        },
        {
          slug: 'kickick-park',
          alt: 'A night photo of a returned kick scooter, painted like an oil painting. The red box is the parking area the model found, the two orange boxes are standing scooters.',
          shows: 'A night photo as the model saw it: the parking area (red) and standing scooters (orange).',
        },
        {
          slug: 'resort-menu-demand',
          alt: 'The menu-demand forecast painted in small planes of color. A row is a week: four gray rows are past sales, blue and ochre are the two models’ forecasts, navy is the final one.',
          shows: 'From four weeks of sales (gray), two models (blue, ochre) forecast the next week (navy).',
        },
        {
          slug: 'kbo-attendance',
          alt: 'Average home crowds of the KBO clubs, painted as two dots and a line per club. Further right is a larger crowd; navy dots are games in a slump, light blue dots the others. Yellow lines mark clubs with a statistically clear difference.',
          shows: 'Home crowds per club: navy in a slump, light blue otherwise; yellow marks a clear difference.',
        },
      ],
      choose: 'Choose the work in the frame',
      stop: 'Pause the changing works',
      go: 'Resume the changing works',
    },
    featured: { title: 'Selected projects', more: 'See all %n works' },
    works: {
      'school-zone-blindspots': {
        made: '{project.school-zone-blindspots.fact.sources} public datasets, XGBoost',
        about: 'Child-pedestrian accident risk at {project.school-zone-blindspots.fact.points} road points',
        role: 'led the problem definition; data, XGBoost, heatmaps',
      },
      'youth-startup-location': { made: 'Foot traffic, spending and restaurant data', about: 'Busan’s commercial districts in four types, for young founders', role: 'data exploration and engineering' },
      'kickick-park': { made: 'Python, Tableau, Django', about: 'A web service that gives points for photos of returned kick scooters', role: 'topic, preprocessing, charts, website' },
    },
    research: {
      title: 'Research',
      more: 'See all %n studies',
      talk: '{pub.cog-2026-engagement.venueShort}, {pub.cog-2026-engagement.format}',
      text: 'I predicted which team gains from a fight using only the {pub.cog-2026-engagement.fact.window} of public match records before it. LightGBM on engineered tabular input reached a higher AUC than all seven neural networks.',
      data: '{pub.cog-2026-engagement.fact.matches} Korean Master+ ranked solo/duo matches · test AUC, mean of three seeds',
      cells: 'One cell is %n AUC, and the left edge is chance (%q). Red is LightGBM, yellow the MLP on the same tabular input, blue the other six neural networks.',
      read: 'Read the paper',
    },
    rooms: {
      title: 'Rooms',
      research: '%n papers and the M.S. thesis',
      projects: '%n works, {awards.name:top} ×{awards.count:top}',
      records: 'Education, awards, certificates, résumé',
    },
    news: 'News',
    education: 'Education',
  },
};
