// The schools' official marks in the education lineup (owner 2026-12-10: "학교들 아이콘을 나타내고 라인업을 만들어야", and
// asked which marks: "두 학교 공식 심벌 사용"). Each src/assets/emblems/<id>.svg is the school's own vector file (an Adobe
// Illustrator file with PDF compatibility, from the download link below) converted with poppler (pdftocairo -svg) and
// cropped to the mark's bounding box through the viewBox: nothing redrawn, recoloured, rotated or distorted. The GIST file
// also held its minimum-size guide beside the mark; those paths, outside the mark, were dropped.
// tests/unit/emblems.test.ts pins the two files (sha256) and that they hold nothing but filled paths.
//
// Terms, as read on 2026-12-10:
// - PNU, pusan.ac.kr 학교소개 > 상징 & UI (mCode=MN154), 심벌마크 기본형 AI: "부산대학교 상징 코너의 모든 이미지는 부산대학교
//   교직원 및 학생의 교육·행정 목적에 한하여 제공됩니다 … 그 외 상업적인 목적으로 도용 및 사용은 금하여, 필요시에는 아래의
//   담당부서로 문의하시기 바랍니다. - 비영리 로고사용 문의(디자인 관련) : 홍보실". The owner (a PNU student and graduate)
//   chose to show it after reading this: non-commercial, unaltered, beside the degree it names; it comes down at once if the
//   university asks.
// - GIST, gist.ac.kr About GIST > UI/브랜드 > UI, 심볼마크 AI 다운로드: published for download; the rules are the designated
//   colours, no background colour in principle, and no alteration.
import type { Localized } from '../i18n/utils';
import type { EmblemId } from '../types';

export interface EmblemInfo {
  /** The school the mark stands for (alt text where the mark is not next to the name). */
  name: Localized;
  /** viewBox width / height, for the img's width and height attributes (no layout shift). */
  aspect: number;
  /** Where the source file was downloaded (provenance, see above). */
  source: string;
}

export const EMBLEMS: Readonly<Record<EmblemId, EmblemInfo>> = {
  pnu: {
    name: { ko: '부산대학교 심벌마크', en: 'Pusan National University symbol mark' },
    aspect: 181.96 / 176.92,
    source: 'https://www.pusan.ac.kr/kor/CMS/Contents/Contents.do?mCode=MN154',
  },
  gist: {
    name: { ko: '광주과학기술원(GIST) 심볼마크', en: 'GIST symbol mark' },
    aspect: 253.48 / 236.44,
    source: 'https://www.gist.ac.kr/kr/html/sub01/01030301.html',
  },
};
