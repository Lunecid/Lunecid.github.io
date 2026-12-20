// src/data/copy/home.ts — home-only copy (hero and MAIN MENU copy live in ./hero.ts).
// Hrefs are never stored here; views build them with pageHref.
// The CoG card comes from the publication's frontmatter card (toPaperCartridge, A-16).
import type { Localized } from '../../i18n/utils';

interface HomeCopy {
  moreProjects: string;
  researchNowPlaying: string;
  helloRecords: string[];
}

export const homeCopy: Localized<HomeCopy> = {
  ko: {
    moreProjects: '프로젝트 전체 보기',
    // owner 2026-12-10: the planned PUBG study became the accepted ACM SAC 2027 paper (oral presentation in April 2027)
    // owner 2026-12-20: the M.S. thesis was approved (2026-12-18), so it left the in-progress part
    researchNowPlaying: '진행 중: CoG 논문 저널 확장 / 발표 예정: {pub.sac-2027-evaluation-units.venueShort} 정규 논문',
    // owner 2026-12-10: the papers line names the accepted ACM SAC 2027 paper next to the CoG talk
    helloRecords: ['{pub.cog-2026-engagement.venueShort} 구두 발표 · {pub.sac-2027-evaluation-units.venueShort} 논문 채택', '{awards.name:top} ×{awards.count:top} · {awards.name:encouragement} ×{awards.count:encouragement}', '{cert.adsp.short} · {cert.cds-bigdata-2.short}'],
  },
  en: {
    moreProjects: 'See all projects',
    researchNowPlaying: 'In progress: journal extension of the CoG paper / Upcoming talk: {pub.sac-2027-evaluation-units.venueShort} regular paper',
    helloRecords: ['{pub.cog-2026-engagement.venueShort} oral presentation · {pub.sac-2027-evaluation-units.venueShort} paper accepted', '{awards.name:top} ×{awards.count:top} · {awards.name:encouragement} ×{awards.count:encouragement}', '{cert.adsp.short} · {cert.cds-bigdata-2.short}'],
  },
};
