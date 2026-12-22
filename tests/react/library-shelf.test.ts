// The shelf of the game version's home: a press on a cover puts that work on the big screen and says so; the next press on
// it is the link's own.
import { beforeEach, describe, expect, it } from 'vitest';
import { libraryCopy } from '../../src/data/copy/library';
import { initLibraryShelf } from '../../src/scripts/library-shelf';

const copy = libraryCopy.ko;
const work = (id: string, title: string): string => `<div data-face><picture><img alt="${title} 그림"></picture></div><div data-info><h3>${title}</h3></div>`;

describe('library shelf', () => {
  let root: HTMLElement;
  const $ = (selector: string): HTMLElement => root.querySelector<HTMLElement>(selector)!;
  const press = (el: HTMLElement, init: MouseEventInit = {}): boolean => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => {};
    document.body.innerHTML = `<section>
      <button data-shelf-kind="all" aria-pressed="true"></button><button data-shelf-kind="project" aria-pressed="false"></button>
      <ul data-shelf>
        <li data-kind="research"><a href="#paper" data-work="paper" aria-current="true">논문</a></li>
        <li data-kind="project"><a href="#map" data-work="map">지도</a></li>
        <li data-kind="project"><button type="button" data-work="flat" disabled>아파트</button></li>
      </ul>
      <div data-screen-face><picture><img alt="논문 그림"></picture></div><div data-screen-wet></div><div data-pick-info><h3>논문</h3></div>
      <p data-pick-status data-shown="${copy.shown}" data-again="${copy.again}"></p>
      <template data-work-template="map">${work('map', '지도')}</template><template data-work-template="flat">${work('flat', '아파트')}</template>
    </section>`;
    root = document.querySelector('section')!;
    initLibraryShelf(root);
  });

  it('the first press shows the work and says what the next one does', () => {
    expect(press($('[data-work="map"]')), 'the link is not followed yet').toBe(false);
    expect($('[data-pick-info] h3').textContent).toBe('지도');
    expect($('[data-screen-face] img').getAttribute('alt')).toBe('지도 그림');
    expect($('[data-screen-wet] img').getAttribute('alt'), 'the mirror in the road is no second picture').toBe('');
    expect($('[aria-current]').dataset.work).toBe('map');
    expect($('[data-pick-status]').textContent).toBe(`지도: 큰 화면에 보입니다. ${copy.again}`);
    expect(press($('[data-work="map"]')), 'now it is a link').toBe(true);
  });

  it('a work without a page of its own promises none', () => {
    const cover = $('[data-work="flat"]');
    expect(cover.hasAttribute('disabled'), 'its cover works once the script is there').toBe(false);
    press(cover);
    expect($('[data-pick-status]').textContent).toBe('아파트: 큰 화면에 보입니다.');
  });

  it('a press with a modifier key stays the browser\'s, and a kind that leaves the shown work out shows its first one', () => {
    expect(press($('[data-work="map"]'), { ctrlKey: true })).toBe(true);
    expect($('[data-pick-info] h3').textContent).toBe('논문');
    press($('[data-shelf-kind="project"]'));
    expect([...root.querySelectorAll<HTMLElement>('li')].map((item) => item.hidden)).toEqual([true, false, false]);
    expect($('[data-pick-info] h3').textContent).toBe('지도');
    press($('[data-shelf-kind="all"]'));
    press($('[data-work="paper"]'));
    expect($('[data-pick-info] h3').textContent, 'what left the screen comes back').toBe('논문');
  });
});
