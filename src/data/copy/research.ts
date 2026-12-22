// src/data/copy/research.ts — the research page's own words, both versions. %n is a number the view counts.
import type { Localized } from '../../i18n/utils';

export interface ResearchCopy {
  /** What the list of papers holds. */
  count: string;
  /** What the colours of the general version's AUC chart group: the input each model reads. */
  colours: string;
}

export const researchCopy: Localized<ResearchCopy> = {
  ko: {
    count: '논문 %n편, 석사 학위논문',
    colours: '빨강은 설계한 표 형식 입력을 쓴 LightGBM, 노랑은 같은 입력을 쓴 MLP, 파랑은 다른 입력을 쓴 신경망입니다.',
  },
  en: {
    count: '%n papers and the M.S. thesis',
    colours: 'Red is LightGBM on engineered tabular input, yellow the MLP on the same input, blue the neural networks on other inputs.',
  },
};
