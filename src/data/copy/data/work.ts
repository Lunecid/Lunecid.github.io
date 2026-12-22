// src/data/copy/data/work.ts — the words on a work's own page in the general version: the label beside it and the way on.
import type { Localized } from '../../../i18n/utils';

export const workPageCopy: Localized<{ tools: string; makers: string; award: string; label: string; ways: string; all: string; previous: string; next: string }> = {
  ko: { tools: '재료', makers: '만든 사람', award: '수상', label: '작품 설명', ways: '다른 작품', all: '프로젝트 전체', previous: '이전 작품', next: '다음 작품' },
  en: { tools: 'Materials', makers: 'Made by', award: 'Award', label: 'About this work', ways: 'Other works', all: 'All projects', previous: 'Previous work', next: 'Next work' },
};
