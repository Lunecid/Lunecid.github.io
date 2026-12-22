// src/data/copy/outside.ts — words of the pages outside both versions that ui.ts does not have. %n is a number the view counts.
import type { Localized } from '../../i18n/utils';

export const statsCopy: Localized<{ lead: string; most: string }> = {
  ko: { lead: '이 사이트의 방문을 쿠키 없이 GoatCounter로 세어 공개합니다.', most: '하루 최대 %n' },
  en: { lead: 'Visits to this site, counted by GoatCounter without cookies. The numbers are public.', most: '%n on the busiest day' },
};
