import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../src/config';
import { HEAD_INIT_SCRIPT } from '../../src/lib/head-init';
import { MOTION_EVENT } from '../../src/lib/motion-pref';

const root = document.documentElement;
const run = (): void => { new Function(HEAD_INIT_SCRIPT)(); };
const reduced = (reduce: boolean): void => {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: reduce && query.includes('prefers-reduced-motion'), media: query })));
};

describe('HEAD_INIT_SCRIPT', () => {
  beforeEach(() => reduced(false));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    root.className = '';
    root.removeAttribute('data-motion');
  });

  it('marks JavaScript and leaves the motion on by default', () => {
    run();
    expect(root.classList.contains('js')).toBe(true);
    expect(root.getAttribute('data-motion')).toBe('full');
  });

  it('the site\'s own switch or the device\'s preference turns the motion off', () => {
    localStorage.setItem(STORAGE_KEYS.motion, 'off');
    run();
    expect(root.getAttribute('data-motion')).toBe('reduce');
    localStorage.clear();
    reduced(true);
    run();
    expect(root.getAttribute('data-motion')).toBe('reduce');
  });

  it('works when storage throws and when matchMedia is missing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('storage denied'); });
    vi.stubGlobal('matchMedia', undefined);
    expect(run).not.toThrow();
    expect(root.classList.contains('js')).toBe(true);
    expect(root.getAttribute('data-motion')).toBe('full');
  });

  it('a page that comes back from the page cache takes over what was switched on the page between, and says so', () => {
    const told = vi.fn();
    window.addEventListener(MOTION_EVENT, told);
    run();
    localStorage.setItem(STORAGE_KEYS.motion, 'off');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    expect([root.getAttribute('data-motion'), told.mock.calls.length], 'an ordinary load').toEqual(['full', 0]);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(root.getAttribute('data-motion')).toBe('reduce');
    expect(told).toHaveBeenCalled();
    window.removeEventListener(MOTION_EVENT, told);
    localStorage.clear();
  });

  it('is self-contained: the storage key is a literal, nothing is imported', () => {
    expect(HEAD_INIT_SCRIPT).toContain(`'${STORAGE_KEYS.motion}'`);
    expect(HEAD_INIT_SCRIPT).toContain(`'${MOTION_EVENT}'`);
    expect(HEAD_INIT_SCRIPT).not.toMatch(/\b(import|export|require)\b/);
    expect(HEAD_INIT_SCRIPT.trim().startsWith('(function')).toBe(true);
  });

  it('no page plays anything at its start: the script sets the motion and nothing else', () => {
    const before = root.getAttributeNames();
    run();
    expect(root.getAttributeNames().filter((name) => !before.includes(name)).sort()).toEqual(['data-motion']);
    expect(sessionStorage.length + localStorage.length).toBe(0);
  });
});
