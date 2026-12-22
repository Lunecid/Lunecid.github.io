// The growth pictures come on once (src/scripts/growth-reveal.ts), with an observer that reports what the test says.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initGrowthReveal } from '../../src/scripts/growth-reveal';

type Entry = { target: Element; intersectionRatio: number; intersectionRect: { height: number } };
let watch: FakeObserver;
class FakeObserver {
  readonly seen = new Set<Element>();
  constructor(private readonly report: (entries: Entry[]) => void) {
    watch = this;
  }
  observe(el: Element): void { this.seen.add(el); }
  unobserve(el: Element): void { this.seen.delete(el); }
  /** `ratio` of a part is on screen, `height` pixels of it. */
  show(id: string, ratio: number, height = 100): void {
    this.report([{ target: document.getElementById(id)!, intersectionRatio: ratio, intersectionRect: { height } }]);
  }
}
const lit = (): string[] => [...document.querySelectorAll('[data-lit]')].map((el) => el.id);

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal('innerHeight', 800);
  document.body.innerHTML = '<div id="chart" data-grow></div><ol data-grow-run><li id="a" data-grow></li><li id="b" data-grow></li><li id="c" data-grow></li></ol><p id="words"></p>';
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('initGrowthReveal', () => {
  it('a part comes on when a third of it is on screen, once', () => {
    initGrowthReveal();
    expect([...watch.seen].map((el) => el.id)).toEqual(['chart', 'a', 'b', 'c']);
    watch.show('chart', 0);
    watch.show('chart', 0.2);
    expect(lit()).toEqual([]);
    watch.show('chart', 0.3);
    expect(lit()).toEqual(['chart']);
    expect(watch.seen.has(document.getElementById('chart')!)).toBe(false);
  });

  it('a part taller than the screen comes on when it fills half of it', () => {
    initGrowthReveal();
    watch.show('chart', 0.2, 399);
    expect(lit()).toEqual([]);
    watch.show('chart', 0.2, 400);
    expect(lit()).toEqual(['chart']);
  });

  it('a list that is one line comes on up to the part on screen: a jump into it leaves no dark piece behind', () => {
    initGrowthReveal();
    watch.show('b', 1);
    expect(lit()).toEqual(['a', 'b']);
    watch.show('c', 1);
    expect(lit()).toEqual(['a', 'b', 'c']);
    expect([...watch.seen].map((el) => el.id)).toEqual(['chart']);
  });

  it('a browser without the observer shows everything at once', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    initGrowthReveal();
    expect(lit()).toEqual(['chart', 'a', 'b', 'c']);
  });
});
