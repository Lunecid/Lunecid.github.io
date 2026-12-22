import type { Locator, Page } from '@playwright/test';
import { dataPath, expect, gamePath, openAt, test } from './helpers';

// owner 2026-12-22: an abstract is read a page at a time, the English one first; a press on the button at its foot turns the
// page to the Korean one (src/components/research/PageTurner.astro). On the paper pages and in the lists of both versions.

const PAPER = '/research/cog-2026-engagement/';
const PLACES = [
  { place: 'the general paper page', path: dataPath(PAPER), second: '국문 번역' },
  { place: 'the game paper page', path: gamePath(PAPER), second: '국문 번역' },
  { place: 'the general page of a thesis written in Korean', path: dataPath('/research/ms-thesis-engagement-value/'), second: '국문 초록' },
  { place: 'the general list', path: dataPath('/research/'), second: '국문 번역' },
  { place: 'the game list', path: gamePath('/research/'), second: '국문 번역' },
] as const;

interface Sheets { pile: Locator; en: Locator; ko: Locator; go: Locator }

/** The page's abstract, in a list the CoG paper's once its panel is open. */
async function sheetsOf(page: Page): Promise<Sheets> {
  const row = page.locator('#publications article[data-paper="cog-2026-engagement"]');
  if (await row.count()) await row.locator('[data-trigger="open-abstract"]').click();
  const pile = (await row.count()) ? row.locator('[data-turn]') : page.locator('#abstract [data-turn]');
  return { pile, en: pile.locator('[data-sheet][lang="en"]'), ko: pile.locator('[data-sheet][lang="ko"]'), go: pile.locator('[data-turn-go]') };
}
/** The turn has ended and this is the sheet that can be read. */
async function expectAt({ pile, en, ko }: Sheets, at: 1 | 2): Promise<void> {
  await expect(pile).toHaveAttribute('data-at', String(at));
  await expect(pile).not.toHaveAttribute('data-turning');
  await expect(at === 1 ? en : ko).toBeVisible();
  await expect(at === 1 ? ko : en).toBeHidden();
}

for (const { place, path, second } of PLACES) {
  test(`${place}: English first; a press turns the page to the Korean one and back, and nothing else on the page moves`, async ({ page }) => {
    await openAt(page, path, 1280, 900);
    const sheets = await sheetsOf(page);
    const { pile, go } = sheets;
    await expectAt(sheets, 1);
    await expect(go).toHaveAccessibleName(new RegExp(`^다음 장 · ${second}`));
    await go.scrollIntoViewIfNeeded();
    const measure = () => page.evaluate(() => {
      const foot = document.querySelector('[data-turn][data-at] .turn__foot')!.getBoundingClientRect();
      return { height: document.documentElement.scrollHeight, foot: [foot.top + scrollY, foot.height] };
    });
    const before = await measure();
    const right = (await go.boundingBox())!;

    await go.click();
    await expectAt(sheets, 2);
    await expect(go).toHaveAccessibleName(/^← 앞 장 · 영문 초록$|^앞 장 · 영문 초록$/);
    await expect(go).toBeFocused();
    await expect(pile.getByRole('status')).toHaveText(new RegExp(`^2\\s/\\s2, ${second}$`));
    expect(await measure()).toEqual(before);
    const after = (await go.boundingBox())!;
    expect(Math.abs(after.x + after.width - right.x - right.width), 'the button keeps its right edge').toBeLessThan(1);

    await go.click();
    await expectAt(sheets, 1);
    await expect(pile.getByRole('status')).toHaveText(/^1\s\/\s2, 영문 초록$/);
    expect(await measure()).toEqual(before);
  });
}

for (const path of [dataPath(PAPER), gamePath(PAPER)]) {
  test(`${path}: the keyboard turns it, and what follows the button is the page it turned to`, async ({ page }) => {
    await openAt(page, path, 1280, 900);
    const sheets = await sheetsOf(page);
    await sheets.go.focus();
    await page.keyboard.press('Enter');
    await expectAt(sheets, 2);
    await page.keyboard.press('Space');
    await expectAt(sheets, 1);
    // the button stands before the sheets in the markup, as a tab before its panel
    expect(await sheets.pile.evaluate((el) => {
      const [first, ...rest] = [...el.children];
      return first!.querySelector('[data-turn-go]') !== null && rest.every((child) => child.hasAttribute('data-sheet'));
    })).toBe(true);
  });

  test(`${path}: a press in the middle of a turn runs it back`, async ({ page }) => {
    await openAt(page, path, 1280, 900);
    const sheets = await sheetsOf(page);
    await sheets.go.click();
    await expect(sheets.pile).toHaveAttribute('data-turning');
    await page.waitForTimeout(120);
    await sheets.go.click();
    await expectAt(sheets, 1);
    expect(await sheets.en.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  });

  test(`${path}: with less motion the sheet does not swing`, async ({ page }) => {
    await openAt(page, path, 1280, 900, { reducedMotion: true });
    const sheets = await sheetsOf(page);
    const swung = await sheets.go.evaluate((button) => {
      (button as HTMLButtonElement).click();
      const upper = button.closest('[data-turn]')!.querySelector('[data-sheet]')!;
      return { transform: getComputedStyle(upper).transform, moves: upper.getAnimations().map((move) => (move as CSSTransition).transitionProperty) };
    });
    expect(swung.transform).toBe('none');
    expect(swung.moves.every((property) => property === 'opacity')).toBe(true);
    await expectAt(sheets, 2);
  });

  test(`${path}: on a phone the button waits at the window's lower edge, and a press far down starts the new page at its top`, async ({ page }) => {
    await openAt(page, path, 375, 667);
    const sheets = await sheetsOf(page);
    const { pile, go } = sheets;
    await pile.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 200));
    const sheet = (await pile.boundingBox())!;
    expect(sheet.y + sheet.height, 'the sheet is longer than the window').toBeGreaterThan(667 + 100);
    await expect(go).toBeInViewport({ ratio: 1 });
    const { y, height } = (await go.boundingBox())!;
    expect(667 - y - height, 'under the button').toBeLessThan(24);

    await pile.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().bottom + scrollY - 640));
    await go.click();
    await expectAt(sheets, 2);
    const top = (await pile.boundingBox())!.y;
    const bar = await page.evaluate(() => document.querySelector('body > header')!.getBoundingClientRect().bottom);
    expect(top - bar, 'from the bar to the page').toBeGreaterThanOrEqual(0);
    expect(top - bar, 'from the bar to the page').toBeLessThan(40);
    await expect(go).toBeInViewport({ ratio: 1 });
  });

  test(`${path}: without JavaScript and on paper both pages stand one after the other`, async ({ browser, page }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
    const plain = await context.newPage();
    await plain.goto(path);
    await openAt(page, path, 1280, 900);
    await page.emulateMedia({ media: 'print' });
    for (const view of [plain, page]) {
      const pile = view.locator('#abstract [data-turn]');
      const [en, ko] = [pile.locator('[data-sheet][lang="en"]'), pile.locator('[data-sheet][lang="ko"]')];
      await expect(en).toBeVisible();
      await expect(ko).toBeVisible();
      await expect(pile.locator('[data-turn-go]')).toBeHidden();
      const [first, second] = [(await en.boundingBox())!, (await ko.boundingBox())!];
      expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    }
    await context.close();
  });
}

test('English pages have the English sheet alone, nothing to turn', async ({ page }) => {
  for (const path of [dataPath(PAPER, 'en'), gamePath(PAPER, 'en'), dataPath('/research/', 'en'), gamePath('/research/', 'en')]) {
    await openAt(page, path, 1280, 900);
    await expect(page.locator('[data-turn]'), path).toHaveCount(0);
    expect(await page.locator('[data-sheet]').evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute('lang')))]), path).toEqual(['en']);
  }
});

test('the note of an unlocked achievement stands above the button that turns the page', async ({ page }) => {
  await openAt(page, gamePath('/research/'), 375, 667);
  const { pile, go } = await sheetsOf(page);
  const note = page.locator('.ach-toast');
  await expect(note).toBeVisible();
  await pile.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 200));
  const [toast, button] = [(await note.boundingBox())!, (await go.boundingBox())!];
  expect(toast.y + toast.height).toBeLessThanOrEqual(button.y);
});
