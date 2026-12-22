// The notes of the game version's growth picture: Escape puts an open one away until the pointer or the focus has left it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initGrowthNotes } from '../../src/scripts/growth-notes';

const escape = (): boolean => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

describe('growth notes', () => {
  let first: HTMLAnchorElement;
  let second: HTMLAnchorElement;
  /** The quest whose note is open: under the pointer or focused by the keyboard (jsdom has neither state). */
  let open: Element | null;
  beforeEach(() => {
    document.body.innerHTML = '<ol><li><a class="grow-tube__quest" href="#a">a</a></li><li><a class="grow-tube__quest" href="#b">b</a></li></ol>';
    [first, second] = [...document.querySelectorAll('a')] as [HTMLAnchorElement, HTMLAnchorElement];
    open = null;
    for (const quest of [first, second]) vi.spyOn(quest, 'matches').mockImplementation(() => quest === open);
    initGrowthNotes();
  });

  it('Escape hushes the open note only', () => {
    open = second;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(second.hasAttribute('data-hush')).toBe(false);
    escape();
    expect([first, second].map((quest) => quest.hasAttribute('data-hush'))).toEqual([false, true]);
  });

  it.each(['pointerleave', 'blur'])('it can open again once %s has left it closed', (type) => {
    open = first;
    escape();
    first.dispatchEvent(new Event(type));
    expect(first.hasAttribute('data-hush'), 'the other of the two still holds it').toBe(true);
    open = null;
    first.dispatchEvent(new Event(type));
    expect(first.hasAttribute('data-hush')).toBe(false);
  });

  it('a page without the picture needs nothing', () => {
    expect(() => initGrowthNotes(document.createElement('div'))).not.toThrow();
  });
});
