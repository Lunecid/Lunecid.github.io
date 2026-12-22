// src/data/copy/chooser.ts — the words of the opening: two roads, one to the arcade, one to the museum. The line under each
// title is that version's own tagline (src/variants), so it is not repeated here.
import type { Localized } from '../../i18n/utils';
import type { VariantId } from '../../variants/ids';

export interface RoadCopy {
  /** The two halves of the title; a narrow road breaks between them. */
  role: readonly [string, string];
  cta: string;
}

export const chooserCopy: Localized<Readonly<Record<VariantId, RoadCopy>>> = {
  ko: {
    game: { role: ['게이머', '& 게임 데이터 분석가'], cta: '게임 버전 보기' },
    data: { role: ['데이터 사이언티스트', '& 분석가'], cta: '일반 버전 보기' },
  },
  en: {
    game: { role: ['Gamer', '& Game Data Analyst'], cta: 'View game version' },
    data: { role: ['Data Scientist', '& Analyst'], cta: 'View general version' },
  },
};
