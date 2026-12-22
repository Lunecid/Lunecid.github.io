import { describe, expect, it } from 'vitest';
import { sectionAt } from '../../src/scripts/section-jump';

describe('sectionAt: the section being read', () => {
  const tops = [-900, -100, 300, 2000];

  it('is the last one whose top has passed the line', () => {
    expect(sectionAt(tops, 360, false)).toBe(2);
    expect(sectionAt(tops, 200, false)).toBe(1);
    expect(sectionAt(tops, 300, false)).toBe(2);
  });

  it('is none above the first section', () => {
    expect(sectionAt([500, 1500], 360, false)).toBe(-1);
  });

  it('is the last one at the end of the page, however short that section is', () => {
    expect(sectionAt(tops, 360, true)).toBe(3);
  });
});
