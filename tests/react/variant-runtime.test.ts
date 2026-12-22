import { afterEach, describe, expect, it } from 'vitest';
import { currentVariant, moduleOn } from '../../src/lib/variant-runtime';
import { MODULE_IDS } from '../../src/variants/ids';

const root = document.documentElement;
afterEach(() => root.setAttribute('data-variant', 'game'));

describe('variant runtime (§1.8)', () => {
  it('reads <html data-variant>; game has every module, data and neutral none', () => {
    root.setAttribute('data-variant', 'game');
    expect(currentVariant()).toBe('game');
    for (const m of MODULE_IDS) expect(moduleOn(m), m).toBe(true);
    root.setAttribute('data-variant', 'data');
    expect(currentVariant()).toBe('data');
    for (const m of MODULE_IDS) expect(moduleOn(m), m).toBe(false);
    root.setAttribute('data-variant', 'neutral');
    expect(currentVariant()).toBe('neutral');
    expect(moduleOn('achievements')).toBe(false);
    root.removeAttribute('data-variant');
    expect(currentVariant()).toBeNull();
    expect(moduleOn('sfx')).toBe(false);
    root.setAttribute('data-variant', 'en');
    expect(currentVariant()).toBeNull();
  });
});
