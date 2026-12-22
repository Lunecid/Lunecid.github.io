// On the neon street yellow means "press me" and cyan means data and achievements. An achievement cannot be pressed, so
// everything about one is cyan and nothing is yellow. The two drawings of game ranks keep the colours of their own games.
import { readFileSync } from 'node:fs';
import type { Locator } from '@playwright/test';
import { test, expect, openAt } from './helpers';

const CYAN = 'rgb(0, 229, 255)';
const WHITE = 'rgb(255, 255, 255)';
const PLAYER_LOG = '/game/player-log/';

const style = (locator: Locator, property: string): Promise<string> => locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

test.describe('achievements on the game palette', () => {
  test('an unlocked achievement is lit in cyan, its word and the progress bar too; nothing in the list is yellow', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sb:achievements', JSON.stringify({ 'abstract-reader': '2026-01-01T00:00:00.000Z' })));
    await openAt(page, PLAYER_LOG, 1440);
    const list = page.locator('#site-achievements');
    const unlocked = list.locator('[data-ach-id="abstract-reader"]');
    const locked = list.locator('[data-ach-id="certificate-checked"]');
    await expect(unlocked.locator('.medal')).toHaveAttribute('data-state', 'unlocked');
    await expect(locked.locator('.medal')).toHaveAttribute('data-state', 'locked');
    // the sign is a pale tube in cyan light; an unlit one throws none
    expect(await style(unlocked.locator('.medal svg'), 'filter')).toContain(CYAN);
    expect(await style(locked.locator('.medal svg'), 'filter')).toBe('none');
    const word = unlocked.locator('[data-ach-state="unlocked"]');
    await expect(word).toBeVisible();
    expect(await style(word, 'color')).toBe(CYAN);
    expect(await style(list.locator('[data-ach-bar]'), 'background-color')).toBe(CYAN);

    const { looked, yellow } = await list.evaluate((section) => {
      const ctx = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
      const isYellow = (color: string): boolean => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return a! > 0 && r! > 180 && g! > 160 && b! < 150;
      };
      const all = [...section.querySelectorAll('*')].filter((el) => el.checkVisibility());
      return {
        looked: all.length,
        yellow: all.flatMap((el) => {
          const s = getComputedStyle(el);
          return [s.color, s.backgroundColor, s.borderTopColor, ...(el.closest('svg') ? [s.fill, s.stroke] : [])].filter((c) => c !== 'none' && isYellow(c)).map((c) => `${el.tagName}.${el.getAttribute('class') ?? ''} ${c}`);
        }),
      };
    });
    expect(looked, 'elements looked at').toBeGreaterThan(30);
    expect(yellow).toEqual([]);
  });

  test('the note of a new achievement is cyan, and the ring on its close button is the page\'s white one', async ({ page }) => {
    await openAt(page, '/game/records/', 1440);
    await page.locator('#awards a[data-cert-id]').first().click();
    await page.keyboard.press('Escape');
    const toast = page.locator('.ach-toast');
    await expect(toast).toBeVisible();
    expect(await style(toast.locator('.ach-toast__kicker'), 'color')).toBe(CYAN);
    expect(await style(toast.locator('.ach-toast__mark'), 'color')).toBe(CYAN);
    // a key first: the ring is for people who use the keyboard
    await page.keyboard.press('Tab');
    const close = toast.locator('.ach-toast__close');
    await close.focus();
    expect([await style(close, 'outline-style'), await style(close, 'outline-width'), await style(close, 'outline-color')]).toEqual(['solid', '3px', WHITE]);
  });

  test('the games\' own colours stay as they are, and the two drawings are painted with them', async ({ page }) => {
    // the literals of tokens.css: the night palette must not re-point any of them
    const tokens = readFileSync('src/styles/tokens.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const root = tokens.slice(tokens.indexOf(':root {'), tokens.indexOf('\n}', tokens.indexOf(':root {')));
    const expected = [...root.matchAll(/(--(?:gm|skin)-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim().replace(/\s+/g, ' ')] as const);
    expect(expected.length).toBeGreaterThan(40);
    await openAt(page, PLAYER_LOG, 1440);
    // resolved colours are compared, not source text (the build minifies the literals); the hex board is a picture
    const moved = await page.evaluate((pairs) => {
      const probe = document.createElement('i');
      document.body.append(probe);
      const resolve = (value: string): string => {
        probe.style.color = '';
        probe.style.color = value;
        return getComputedStyle(probe).color;
      };
      const out = pairs.filter(([name, literal]) => (literal.startsWith('url(') ? !getComputedStyle(document.documentElement).getPropertyValue(name).includes('svg') : resolve(`var(${name})`) !== resolve(literal)));
      probe.remove();
      return out.map(([name]) => name);
    }, expected);
    expect(moved).toEqual([]);

    const painted = {
      'TFT crown': await style(page.locator('.gm__emblem .crown'), 'fill'),
      'TFT tier': await style(page.locator('.gm .rec__tier'), 'color'),
      'Hearthstone rim': await style(page.locator('.hsq__medal .rim'), 'fill'),
      'Hearthstone gem': await style(page.locator('.hsq__medal .face'), 'fill'),
      'Hearthstone tier': await style(page.locator('.hsq .rec__tier'), 'color'),
    };
    expect(painted).toEqual({
      'TFT crown': 'rgb(251, 175, 81)', // --gm-amber
      'TFT tier': 'rgb(251, 175, 81)',
      'Hearthstone rim': 'rgb(203, 174, 110)', // --skin-hs-rim-mid
      'Hearthstone gem': 'rgb(240, 160, 64)', // --skin-hs-gem-light
      'Hearthstone tier': 'rgb(236, 206, 175)', // --skin-hs-parch-2
    });
  });
});
