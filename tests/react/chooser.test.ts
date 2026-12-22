// The opening's script: the arrow keys between the two roads, and the walk down the chosen one before its link is followed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { STAY_MS, WALK_MS, initChooser } from '../../src/scripts/chooser';

let natives: string[] = [];
let walks: string[] = [];
// jsdom would try to navigate: note a link that was left to the browser (every listener on the page has had its say)
document.addEventListener('click', (e) => {
  const a = e.target instanceof Element ? e.target.closest('a') : null;
  if (!a) return;
  if (!e.defaultPrevented) natives.push(a.getAttribute('href')!);
  e.preventDefault();
});

/** Media queries that match in this test. */
let media: RegExp = /(?!)/;
const road = (id: string, cv: string) => `<section class="road road--${id}" data-road><picture></picture><h2>${id}</h2>
  <a href="/${id}/" data-choose-variant="${id}">go</a><a class="cv" href="${cv}" download>CV</a></section>`;
function mount(html = `<div data-chooser>${road('game', '/cv/game.pdf')}${road('data', '/cv/data.pdf')}</div>`) {
  document.head.querySelectorAll('link').forEach((l) => l.remove());
  document.body.innerHTML = html;
  initChooser(document, { navigate: (href) => walks.push(href) });
  const get = (sel: string) => document.querySelector<HTMLElement>(sel)!;
  return { fork: get('[data-chooser]'), game: get('[data-choose-variant="game"]'), data: get('[data-choose-variant="data"]'), gameRoad: get('.road--game'), dataRoad: get('.road--data'), cv: get('.road--game .cv') };
}
const key = (el: Element, k: string, init: KeyboardEventInit = {}): boolean => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
const click = (el: Element, init: MouseEventInit = {}): boolean => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }));

describe('the fork', () => {
  let m: ReturnType<typeof mount>;
  beforeEach(() => {
    natives = [];
    walks = [];
    media = /(?!)/;
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({ matches: media.test(q), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    document.documentElement.removeAttribute('data-motion');
    m = mount();
  });
  afterEach(() => {
    vi.useRealTimers();
    window.getSelection()?.removeAllRanges();
  });

  it('the arrow keys move between the two roads, side by side or one above the other', () => {
    m.game.focus();
    expect(key(m.game, 'ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(m.data);
    key(m.data, 'ArrowUp');
    expect(document.activeElement).toBe(m.game);
    key(m.game, 'ArrowDown');
    expect(document.activeElement).toBe(m.data);
    key(m.data, 'ArrowLeft');
    expect(document.activeElement).toBe(m.game);
    expect(key(m.game, 'ArrowRight', { shiftKey: true }), 'a modified key stays the browser\'s').toBe(true);
    m.cv.focus();
    expect(key(m.cv, 'ArrowRight'), 'a résumé link is not a road').toBe(true);
    expect(document.activeElement).toBe(m.cv);
  });

  it('choosing walks down that road, fetches its page meanwhile and follows the link at the end', () => {
    expect(click(m.data)).toBe(false);
    expect(m.fork.hasAttribute('data-walk')).toBe(true);
    expect([m.gameRoad, m.dataRoad].map((r) => r.hasAttribute('data-walking'))).toEqual([false, true]);
    expect(document.head.querySelector<HTMLLinkElement>('link[rel="prefetch"]')?.getAttribute('href')).toBe('/data/');
    vi.advanceTimersByTime(WALK_MS - 1);
    expect(walks).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(walks).toEqual(['/data/']);
    expect(natives).toEqual([]);
    expect(localStorage.length, 'a choice is not remembered').toBe(0);
  });

  it('the walk lasts as long as its animation (--dur-walk)', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    expect(Number(/--dur-walk:\s*([\d.]+)s/.exec(css)?.[1]) * 1000).toBe(WALK_MS);
  });

  it('the whole road can be pressed, not only its button', () => {
    click(m.gameRoad.querySelector('h2')!);
    vi.advanceTimersByTime(WALK_MS);
    expect(walks).toEqual(['/game/']);
  });

  it('a press that only ends a text selection chooses nothing', () => {
    vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'game', removeAllRanges() {} } as unknown as Selection);
    click(m.gameRoad.querySelector('h2')!);
    vi.advanceTimersByTime(WALK_MS);
    expect(walks).toEqual([]);
    vi.restoreAllMocks();
  });

  it('a résumé link stays a download, a modified or middle click stays the browser\'s', () => {
    click(m.cv);
    click(m.game, { ctrlKey: true });
    click(m.game, { metaKey: true });
    click(m.data, { button: 1 });
    expect(natives).toEqual(['/cv/game.pdf', '/game/', '/game/', '/data/']);
    expect(m.fork.hasAttribute('data-walk')).toBe(false);
  });

  it('on the way nothing else can be chosen', () => {
    click(m.game);
    click(m.data);
    click(m.dataRoad);
    vi.advanceTimersByTime(WALK_MS * 2);
    expect(walks).toEqual(['/game/']);
    expect(natives).toEqual([]);
  });

  it.each([
    ['the device asks for reduced motion', () => { media = /prefers-reduced-motion/; }],
    ['the site\'s own switch is off', () => { document.documentElement.dataset.motion = 'reduce'; }],
    ['forced colours hide the picture', () => { media = /forced-colors/; }],
  ])('no walk when %s: the link is followed at once', (_when, set) => {
    set();
    click(m.game);
    expect(natives, 'the button is a plain link').toEqual(['/game/']);
    click(m.dataRoad.querySelector('h2')!);
    expect(walks, 'the road follows its link').toEqual(['/data/']);
    expect(m.fork.hasAttribute('data-walk')).toBe(false);
  });

  it('back from the next page through the page cache you stand at the crossing again', () => {
    click(m.game);
    vi.advanceTimersByTime(WALK_MS);
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    window.dispatchEvent(back);
    expect(m.fork.hasAttribute('data-walk')).toBe(false);
    expect(m.gameRoad.hasAttribute('data-walking')).toBe(false);
    click(m.data);
    vi.advanceTimersByTime(WALK_MS);
    expect(walks).toEqual(['/game/', '/data/']);
  });

  it('a page that is still here long after the walk stands at the crossing again', () => {
    click(m.game);
    vi.advanceTimersByTime(WALK_MS + STAY_MS - 1);
    expect(m.fork.hasAttribute('data-walk')).toBe(true);
    vi.advanceTimersByTime(1);
    expect([m.fork.hasAttribute('data-walk'), m.gameRoad.hasAttribute('data-walking')]).toEqual([false, false]);
    click(m.data);
    vi.advanceTimersByTime(WALK_MS);
    expect(walks).toEqual(['/game/', '/data/']);
  });

  it('a page left during the walk does not walk on when it returns', () => {
    click(m.game);
    window.dispatchEvent(new Event('pagehide'));
    vi.advanceTimersByTime(WALK_MS + STAY_MS);
    expect(walks).toEqual([]);
  });

  it('the signpost goes when a reader\'s own text settings make the words reach its arms, and comes back', async () => {
    const at = (el: Element, top: number, height = 0): void => { el.getBoundingClientRect = () => ({ top, height }) as DOMRect; };
    let measure = (): void => {};
    vi.stubGlobal('ResizeObserver', class { constructor(done: () => void) { measure = done; } observe(): void {} });
    m = mount(`<div data-chooser>${['game', 'data'].map((id) => road(id, `/cv/${id}.pdf`).replace('<h2>', '<div class="road__txt"></div><h2>')).join('')}<div class="fork__sign"></div></div>`);
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } });
    initChooser(document, { navigate: () => {} });
    await Promise.resolve();
    const [left, right] = [...document.querySelectorAll('.road__txt')];
    at(document.querySelector('.fork__sign')!, 100, 1000); // its arms end at 456
    at(left!, 470);
    at(right!, 480);
    measure();
    expect(m.fork.hasAttribute('data-crowded')).toBe(false);
    at(right!, 440);
    measure();
    expect(m.fork.hasAttribute('data-crowded')).toBe(true);
    at(right!, 480);
    measure();
    expect(m.fork.hasAttribute('data-crowded')).toBe(false);
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
  });

  it('the script and the sheet place the arms of the signpost by one number', () => {
    const share = Number(/const ARMS = ([\d.]+);/.exec(readFileSync('src/scripts/chooser.ts', 'utf8'))?.[1]);
    const below = Number(/var\(--txt\) \/ ([\d.]+)/.exec(readFileSync('src/styles/chooser.css', 'utf8'))?.[1]);
    expect(share + below).toBeCloseTo(1, 6);
  });

  it('wires nothing without exactly two roads', () => {
    m = mount(`<div data-chooser>${road('game', '/cv/game.pdf')}</div>`);
    expect(click(m.game)).toBe(false); // prevented by this file's own listener only
    expect(natives).toEqual(['/game/']);
    expect(() => mount('<p>no fork</p>')).not.toThrow();
  });
});
