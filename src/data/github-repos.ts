// Site-side view of the GitHub section on /projects/ (P1-17). The daily CI fetch (scripts/fetch-github.mjs) still
// writes every public repository to src/data/generated/github.json; src/lib/github.ts applies these lists at build
// time, so repositories that appear or disappear on GitHub need no change here.
import type { Localized } from '../i18n/utils';

/**
 * Never shown in the section.
 * - AudioSync: unrelated to this portfolio.
 * - Child_Abuse: code behind the Database Research paper; it was hidden while the manuscript was under double-anonymised
 *   review, and owner 2026-12-20 keeps it hidden now that the paper is accepted (the paper prints no code URL).
 * - TIL: owner decision 17 (F-096) — hide from the public GitHub list.
 * owner 2026-12-11 (named change, "홈페이지에 추가하고 연결하자"): PUBG_Lab, the ACM SAC 2027 paper's code, left this list.
 */
export const GITHUB_EXCLUDED: readonly string[] = ['AudioSync', 'Child_Abuse', 'TIL'];

/**
 * Shown first, in this order, when present in the fetched data: the papers' code, newest paper first like every paper
 * list on the site (CA-10: year descending) — PUBG_Lab (ACM SAC 2027, owner 2026-12-11), then lol-engagement-cog2026
 * (IEEE CoG 2026; was LOL_teamfight_Lab until 2026-11-08).
 */
export const GITHUB_FIRST: readonly string[] = ['PUBG_Lab', 'lol-engagement-cog2026'];

/**
 * Descriptions written on the site from facts on the pages the repositories belong to (the GitHub descriptions are
 * partly Korean-only or empty). /en/ never shows Hangul: a repository without an entry here shows its GitHub
 * description on /en/ only when that description has no Hangul.
 */
export const GITHUB_DESCRIPTIONS: Readonly<Record<string, Localized>> = {
  PUBG_Lab: {
    ko: 'ACM SAC 2027 논문 코드',
    en: 'Code for the ACM SAC 2027 paper',
  },
  // the new repository has no v1.0-cog2026 tag (only main), so the description names none
  'lol-engagement-cog2026': {
    ko: 'IEEE CoG 2026 논문 코드',
    en: 'Code for the IEEE CoG 2026 paper',
  },
  'busan-school-zone-blindspots': {
    ko: '사각지대를 예측하다 · 2025 Big Data 활용 대회 최우수상(부산광역시장상) · XGBoost와 공간 교차검증',
    en: 'Predicting the Blind Spots · Top Excellence Award (Mayor of Busan Award), 2025 Big Data Utilization Contest · XGBoost with spatial cross-validation',
  },
  // The KickKick page: the public repository's Django service takes return-photo uploads and keeps a cumulative-score
  // ranking (fixed points per photo); the judgment model was trained separately. Say only that.
  MultiCamp_Final: {
    ko: '킥킥파크 · 멀티캠퍼스 최우수상 · 반납 사진 업로드와 누적 점수 랭킹을 갖춘 Django 웹 서비스',
    en: 'KickKick Park · Multicampus Top Excellence Award · a Django web service with return-photo uploads and a cumulative-score ranking',
  },
  'busan-youth-startup-location': {
    ko: '청년 창업가를 위한 부산 상권 입지 제안 · 상권 유형화(K-Means)와 음식점 매출 예측(LightGBM)',
    en: 'Restaurant locations for young founders in Busan · commercial-area types (K-Means) and restaurant sales prediction (LightGBM)',
  },
};
