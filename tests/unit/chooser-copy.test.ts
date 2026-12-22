import { describe, expect, it } from 'vitest';
import { chooserCopy } from '../../src/data/copy/chooser';
import { getVariant } from '../../src/variants';

describe("the opening's words", () => {
  it('each road says who walks it, in two halves a narrow road can break between', () => {
    expect([chooserCopy.ko.game.role, chooserCopy.ko.data.role]).toEqual([['게이머', '& 게임 데이터 분석가'], ['데이터 사이언티스트', '& 분석가']]);
    expect([chooserCopy.en.game.role, chooserCopy.en.data.role]).toEqual([['Gamer', '& Game Data Analyst'], ['Data Scientist', '& Analyst']]);
  });

  it('the general road says the headline that version has everywhere else', () => {
    for (const lang of ['ko', 'en'] as const) expect(chooserCopy[lang].data.role.join(' ')).toBe(getVariant('data').identity.headline[lang]);
  });

  it('the calls to action name the version', () => {
    expect([chooserCopy.ko.game.cta, chooserCopy.ko.data.cta]).toEqual(['게임 버전 보기', '일반 버전 보기']);
    expect([chooserCopy.en.game.cta, chooserCopy.en.data.cta]).toEqual(['View game version', 'View general version']);
  });
});
