import { describe, expect, it } from 'vitest';
import { keepMarks } from '../../src/lib/records';

describe('keepMarks', () => {
  it('no line begins with a middot: it hangs on the word before it', () => {
    expect(keepMarks('부산광역시 · 4인 팀')).toBe('부산광역시\u00a0· 4인 팀');
    expect(keepMarks('선정·데이터 처리')).toBe('선정\u2060·데이터 처리');
  });

  it("an '&' without spaces joins its two words; one with spaces stays as it is", () => {
    expect(keepMarks('분석&엔지니어')).toBe('분석\u2060&\u2060엔지니어');
    expect(keepMarks('Cognition & Intelligence')).toBe('Cognition & Intelligence');
  });
});
