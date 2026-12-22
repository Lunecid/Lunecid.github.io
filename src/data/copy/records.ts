// src/data/copy/records.ts — the records page's own words, for both versions. What the résumé says (schools, dates, prizes,
// tools) comes from src/data/resume.yaml, the names of the sections from the interface texts.
import type { Localized } from '../../i18n/utils';

export interface RecordsCopy {
  /** The sentence beside the room's name (general version). */
  lead: string;
  /** What the links beside a tool are. */
  evidence: string;
}

export const recordsCopy: Localized<RecordsCopy> = {
  ko: {
    lead: '이력서 내용을 한 페이지에 모았습니다. PDF로도 받을 수 있습니다.',
    evidence: '도구 옆의 링크는 그 도구를 쓴 작업입니다.',
  },
  en: {
    lead: 'My whole résumé on one page. It is also available as a PDF.',
    evidence: 'The links beside a tool lead to the work I used it in.',
  },
};
