// How the parts a visitor presses answer: the note of an achievement, a paper's folded panels, the certificate viewer, press
// areas and focus rings, the legal tables on a phone, the music button, hover under a mouse and under a finger, a picked game.
import { devices } from '@playwright/test';
import type { Page } from '@playwright/test';
import { box, expect, settle, test } from './helpers';

test.describe('achievement note', () => {
  test('a dark sign at the lower right on desktop, clear of the title, with a 44x44 close button', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/game/records/', { waitUntil: 'networkidle' });
    await settle(page);
    const trigger = page.locator('#awards a[data-cert-id]').first();
    const dialog = page.locator('dialog.image-viewer');
    await trigger.click();
    await expect(dialog).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toHaveAttribute('open');

    const toast = page.locator('.ach-toast');
    await expect(toast).toBeVisible();
    // Wait for entrance animation to finish (state, not wall clock) so close hit-target is stable under parallel load.
    await expect
      .poll(async () =>
        toast.evaluate((el) => {
          const anims = el.getAnimations?.() ?? [];
          if (anims.length === 0) return getComputedStyle(el).opacity === '1';
          return anims.every((a) => a.playState === 'finished');
        }),
      )
      .toBe(true);
    await expect(toast.locator('.ach-toast__kicker')).toHaveText('ACHIEVEMENT UNLOCKED');
    await expect(toast).toContainText('상장 확인');
    // --gp-k2, the darker glass of the street: not a light pill over the page
    expect(await toast.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(18, 21, 39)');
    const note = await box(toast);
    const viewport = page.viewportSize()!;
    expect(note.x + note.width, 'sits toward the right edge').toBeGreaterThan(viewport.width - 420);
    expect(note.y + note.height, 'sits toward the bottom edge, clear of the H1').toBeGreaterThan(viewport.height - 200);

    const close = await box(page.locator('.ach-toast__close'));
    expect(close.width, 'close button width >= 44px').toBeGreaterThanOrEqual(44);
    expect(close.height, 'close button height >= 44px').toBeGreaterThanOrEqual(44);
  });

  test('never shows while the certificate <dialog> is open; appears only after it closes', async ({ page }) => {
    await page.goto('/game/records/', { waitUntil: 'networkidle' });
    await settle(page);
    const trigger = page.locator('#awards a[data-cert-id]').first();
    const dialog = page.locator('dialog.image-viewer');
    await trigger.click();
    await expect(dialog).toHaveAttribute('open', '');
    // The achievement note (open-certificate -> "상장 확인") must not exist while the dialog is open.
    await expect(page.locator('.ach-toast')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(dialog).not.toHaveAttribute('open');
    await expect(page.locator('.ach-toast')).toBeVisible();
    await expect(page.locator('.ach-toast')).toContainText('상장 확인');
  });

  test('on a phone it sits at the bottom, and no animation plays under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/game/records/', { waitUntil: 'networkidle' });
    await settle(page);
    await page.locator('#awards a[data-cert-id]').first().click();
    await page.keyboard.press('Escape');
    const toast = page.locator('.ach-toast');
    await expect(toast).toBeVisible();
    const note = await box(toast);
    expect(note.y + note.height, 'reaches near the bottom of the 812px viewport').toBeGreaterThan(700);
    expect(await toast.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  });
});

test.describe('publication panels', () => {
  // one link row (PaperLinks) for every list of papers: a page of each version, a page of each kind
  for (const url of ['/game/research/', '/data/records/']) {
    test(`the button row stays one line; panels open below it, not inside it (${url})`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'networkidle' });
      await settle(page);
      const links = page.locator('.pub__links:has([aria-controls="cog-2026-engagement-abstract"])');
      await links.scrollIntoViewIfNeeded();
      const abstractBtn = links.getByRole('button', { name: '초록' });
      const bibtexBtn = links.getByRole('button', { name: 'BibTeX' });
      const linkTops = () => links.locator('> *').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY)));
      const rowBoxBefore = await box(links);
      const topsBefore = await linkTops();
      expect(rowBoxBefore.height, 'one row of buttons').toBeLessThan(60);

      await expect(abstractBtn).toHaveAttribute('aria-expanded', 'false');
      await abstractBtn.click();
      await expect(abstractBtn).toHaveAttribute('aria-expanded', 'true');
      const rowBoxAfter = await box(links);
      expect(rowBoxAfter.height, 'the row itself does not grow when a panel opens').toBeLessThanOrEqual(rowBoxBefore.height + 2);
      expect(await linkTops(), 'no link moves when the abstract opens').toEqual(topsBefore);

      const abstractPanel = page.locator('#cog-2026-engagement-abstract');
      await expect(abstractPanel).toBeVisible();
      const panelBox = await box(abstractPanel);
      expect(panelBox.y, 'panel renders below the button row').toBeGreaterThanOrEqual(rowBoxAfter.y + rowBoxAfter.height - 2);

      await bibtexBtn.click();
      await expect(bibtexBtn).toHaveAttribute('aria-expanded', 'true');
      expect(await linkTops(), 'no link moves when BibTeX opens too').toEqual(topsBefore);
      const bibtexPanel = page.locator('#cog-2026-engagement-bibtex');
      await expect(bibtexPanel).toBeVisible();
      // BibTeX wraps instead of scrolling sideways (pre-wrap + overflow-wrap: anywhere on .bib__code).
      const style = await bibtexPanel.locator('.bib__code').evaluate((el) => getComputedStyle(el).whiteSpace);
      expect(style).toBe('pre-wrap');
    });
  }

  for (const url of ['/game/research/', '/data/records/']) {
    test(`a reader already at the papers on a phone sees nothing move when the panels' script comes late (${url})`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      // The stylesheet folds the panels before the first paint. Were it the script that folded them, the list would pull
      // together under the reader's eyes: only that script is held back, until the list is on the screen.
      let release: () => void = () => {};
      const listOnScreen = new Promise<void>((resolve) => { release = resolve; });
      let heldBack = 0;
      await page.route(/\/_astro\/(PaperLinks|PageTurner)\.[^/]*\.js$/, async (route) => {
        heldBack += 1;
        await listOnScreen;
        await route.continue();
      });
      await page.addInitScript(() => {
        (window as unknown as { __cls: number[] }).__cls = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
            if (!shift.hadRecentInput) (window as unknown as { __cls: number[] }).__cls.push(shift.value);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      // not 'load': that would wait for the script
      await page.goto(url, { waitUntil: 'commit' });
      await page.locator('#publications .pub__links').first().scrollIntoViewIfNeeded();
      const bound = page.locator('#publications [data-disclosure-bound]');
      await expect.poll(() => heldBack, { message: 'the script is held back' }).toBeGreaterThan(0);
      await expect(bound).toHaveCount(0);
      release();
      await expect(bound.first()).toBeVisible();
      await page.waitForTimeout(500);
      const cls = await page.evaluate(() => (window as unknown as { __cls: number[] }).__cls.reduce((a, b) => a + b, 0));
      expect(cls, `${url} cumulative layout shift`).toBeLessThanOrEqual(0.01);
    });
  }

  test('the BibTeX panel copy button works', async ({ page, context, baseURL }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
    await page.goto('/game/research/', { waitUntil: 'networkidle' });
    await settle(page);
    await page.locator('[aria-controls="cog-2026-engagement-bibtex"]').click();
    const button = page.locator('#cog-2026-engagement-bibtex [data-bib-copy]');
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('data-state', 'done');
    await expect(page.locator('#cog-2026-engagement-bibtex [data-bib-status]')).toHaveText('BibTeX를 클립보드에 복사했습니다.');
  });
});

test.describe('certificate viewer before hydration', () => {
  test('a click on [data-viewer] before the island hydrates opens the viewer instead of navigating away', async ({ page }) => {
    // Delay every JS module response so the click below lands well before ImageViewer's React effect runs,
    // while the head's inline queue script (src/lib/viewer-queue.ts) has already registered its capture listener.
    await page.route('**/*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    });
    await page.goto('/game/records/', { waitUntil: 'domcontentloaded' });
    const trigger = page.locator('#awards a[data-cert-id]').first();
    await trigger.waitFor({ state: 'attached' });
    await trigger.click();
    // Still on /records/ (no navigation to the bare certificate image) once hydration completes.
    await expect(page.locator('dialog.image-viewer')).toHaveAttribute('open', '', { timeout: 5000 });
    await expect(page).toHaveURL(/\/game\/records\/(#view-[^#]+)?$/);
    await expect(page.getByRole('button', { name: '닫기' })).toBeFocused();
  });
});

test.describe('press areas', () => {
  for (const [route, bar] of [['/game/records/', 'hud'], ['/data/records/', 'data']] as const) {
    test(`${route}: the home link, the menu button, the tablet language link and the education links are at least 44x44`, async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto(route, { waitUntil: 'networkidle' });
      await settle(page);
      // on a tablet the language link stands in the menu
      await page.locator('[data-nav-toggle]').click();
      for (const selector of [`.${bar}-nav__brand`, '[data-nav-toggle]', `#${bar}-menu a[hreflang]`, '#education dd a']) {
        const links = await page.locator(selector).all();
        expect(links.length, selector).toBeGreaterThan(0);
        for (const link of links) {
          const { width, height } = await box(link);
          expect(width, `${selector} width`).toBeGreaterThanOrEqual(44);
          expect(height, `${selector} height`).toBeGreaterThanOrEqual(44);
        }
      }
    });
  }
});

/** Focuses every link and button of the page's main part as the keyboard does and names the words its ring runs through;
 *  a word's letters stand in the middle .8em of its line. */
const wordsUnderRings = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main')!;
    const cut: string[] = [];
    let rings = 0;
    for (const el of main.querySelectorAll<HTMLElement>('a[href], button, summary')) {
      el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
      const { outlineStyle, outlineColor, outlineOffset, outlineWidth } = getComputedStyle(el);
      // a part that is not shown takes no focus; a card's ring is drawn by the card
      if (document.activeElement !== el || outlineStyle === 'none' || /, 0\)$/.test(outlineColor)) continue;
      rings += 1;
      const gap = parseFloat(outlineOffset);
      const reach = gap + parseFloat(outlineWidth);
      const link = el.getBoundingClientRect();
      const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const host = texts.currentNode.parentElement!;
        if (!texts.currentNode.textContent!.trim() || host.closest('.sr-only, script, style, svg') || !host.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const range = document.createRange();
        range.selectNodeContents(texts.currentNode);
        const half = parseFloat(getComputedStyle(host).fontSize) * 0.4;
        const crossed = [...range.getClientRects()].some((line) => {
          const top = (line.top + line.bottom) / 2 - half;
          const bottom = top + 2 * half;
          const outside = line.right < link.left - reach + 1 || line.left > link.right + reach - 1 || bottom < link.top - reach + 1 || top > link.bottom + reach - 1;
          const inside = line.left > link.left - gap - 1 && line.right < link.right + gap + 1 && top > link.top - gap - 1 && bottom < link.bottom + gap + 1;
          return !outside && !inside;
        });
        if (crossed) cut.push(`"${el.textContent!.trim()}" over "${texts.currentNode.textContent!.trim().slice(0, 30)}"`);
      }
    }
    return { rings, cut };
  });

test.describe('focus rings', () => {
  // the pages where names and links stand close above and below other lines; English words wrap where Korean ones do not
  for (const route of ['/game/records/', '/en/data/records/', '/en/game/research/', '/data/research/']) {
    test(`${route}: the ring round a focused link runs through no words, its own or its neighbours'`, async ({ page }) => {
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        const { rings, cut } = await wordsUnderRings(page);
        expect(rings, `rings at ${width}`).toBeGreaterThan(20);
        expect(cut, `at ${width}`).toEqual([]);
      }
    });
  }
});

test.describe('legal tables on a phone', () => {
  for (const [route, status] of [['/credits/', /^외부 링크만 사용/], ['/en/credits/', /^Outbound links only/]] as const) {
    test(`${route}: platform, then notice, then status, one column wide, in the page's own face; to a screen reader still a table`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 900 });
      await page.goto(route, { waitUntil: 'networkidle' });
      const table = page.locator('main table').first();
      const cells = table.locator('tbody tr').first().locator('td');
      await expect(cells).toHaveCount(3);
      await expect(cells.last()).toHaveText(status);
      const boxes = await cells.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
      expect(boxes[1]!.top).toBeGreaterThanOrEqual(boxes[0]!.bottom - 1);
      expect(boxes[2]!.top).toBeGreaterThanOrEqual(boxes[1]!.bottom - 1);
      const [scrollWidth, clientWidth] = await table.evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(scrollWidth, 'no sideways scroller').toBeLessThanOrEqual(clientWidth! + 1);
      // no letter-spaced code face on the status
      const type = await cells.last().evaluate((el) => ({ family: getComputedStyle(el).fontFamily, spacing: getComputedStyle(el).letterSpacing }));
      expect(type).toEqual({ family: await page.locator('body').evaluate((el) => getComputedStyle(el).fontFamily), spacing: 'normal' });
      // stacking sets display: block, which takes the table away from a screen reader unless its roles are written out
      await expect(table).toHaveAttribute('role', 'table');
      await expect(table.locator('thead')).toHaveAttribute('role', 'rowgroup');
      await expect(table.locator('tbody')).toHaveAttribute('role', 'rowgroup');
      await expect(table.locator('tr').first()).toHaveAttribute('role', 'row');
      await expect(table.locator('thead th').first()).toHaveAttribute('role', 'columnheader');
      await expect(cells.first()).toHaveAttribute('role', 'cell');
    });
  }
});

// The music remembers its position across same-origin navigations, and its button keeps one width in every state.
test.describe('music button', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const audios: HTMLAudioElement[] = [];
      (window as unknown as { __sbBgmAudios: HTMLAudioElement[] }).__sbBgmAudios = audios;
      const OrigAudio = window.Audio;
      window.Audio = class extends OrigAudio {
        constructor(src?: string) {
          super(src);
          audios.push(this);
        }
      } as typeof Audio;
      HTMLMediaElement.prototype.play = async function play() {
        Object.defineProperty(this, 'paused', { configurable: true, get: () => false });
        return undefined;
      };
    });
  });

  test('button width is equal across off, on and waiting at 375', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/game/', { waitUntil: 'networkidle' });
    await settle(page);
    const button = page.locator('button.bgm');
    await expect(button).toBeVisible();
    const offWidth = (await box(button)).width;

    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).not.toHaveAttribute('data-state', 'waiting');
    const onWidth = (await box(button)).width;

    await page.evaluate(() => {
      localStorage.setItem('sb:sound', 'on');
      sessionStorage.setItem('sb:bgm-t', JSON.stringify({ t: 20, at: Date.now() }));
    });
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = async function play() {
        throw new DOMException('NotAllowedError');
      };
    });
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page);
    const waiting = page.locator('button.bgm');
    await expect(waiting).toHaveAttribute('data-state', 'waiting');
    await expect(waiting).toHaveAttribute('aria-pressed', 'true');
    const waitingWidth = (await box(waiting)).width;
    expect(Math.abs(onWidth - offWidth), 'on vs off').toBeLessThanOrEqual(1);
    expect(Math.abs(waitingWidth - onWidth), 'waiting vs on').toBeLessThanOrEqual(1);
  });

  test('after navigation, playback resumes within ±2s of the saved time', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/game/', { waitUntil: 'networkidle' });
    await settle(page);
    const button = page.locator('button.bgm');
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');

    const savedAt = 47;
    await page.waitForFunction(() => (window as unknown as { __sbBgmAudios: HTMLAudioElement[] }).__sbBgmAudios?.length > 0);
    await page.evaluate((t) => {
      const audio = (window as unknown as { __sbBgmAudios: HTMLAudioElement[] }).__sbBgmAudios[0]!;
      audio.currentTime = t;
      sessionStorage.setItem('sb:bgm-t', JSON.stringify({ t, at: Date.now() }));
    }, savedAt);

    await page.locator('#main-menu a[href="/game/records/"]').click();
    await page.waitForURL('**/game/records/');
    await settle(page);

    const nextButton = page.locator('button.bgm');
    await expect(nextButton).toHaveAttribute('aria-pressed', 'true');
    await page.waitForFunction(() => (window as unknown as { __sbBgmAudios: HTMLAudioElement[] }).__sbBgmAudios?.length > 0);
    // Autoplay may be blocked → waiting; a non-link gesture resumes from the saved position.
    const state = await nextButton.getAttribute('data-state');
    if (state === 'waiting') {
      await page.locator('main').click({ position: { x: 20, y: 20 } });
    }
    await expect.poll(async () =>
      page.evaluate(() => (window as unknown as { __sbBgmAudios: HTMLAudioElement[] }).__sbBgmAudios.at(-1)?.currentTime ?? -1),
    ).toBeGreaterThan(0);
    const time = await page.evaluate(
      () => (window as unknown as { __sbBgmAudios: HTMLAudioElement[] }).__sbBgmAudios.at(-1)?.currentTime ?? 0,
    );
    expect(Math.abs(time - savedAt), `resumed at ${time}, expected ~${savedAt}`).toBeLessThanOrEqual(2);
    expect(time, 'must not restart at 0').toBeGreaterThan(2);
  });
});

test.describe('under a mouse', () => {
  test('/game/projects/: a cover lifts its picture, never the card itself, so the hover holds with the pointer at the foot of either', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/projects/', { waitUntil: 'networkidle' });
    await settle(page);
    const cover = page.locator('.cover').first();
    const picture = cover.locator('.cover__pic');
    const lift = () => picture.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
    await cover.scrollIntoViewIfNeeded();
    const card = await box(cover);
    const art = await box(picture);
    expect(await lift()).toBe(0);
    for (const y of [art.y + art.height - 2, card.y + card.height - 4]) {
      // a card that rose with its picture would slip out from under the pointer, fall back and rise again
      for (let i = 0; i < 20; i += 1) {
        await page.mouse.move(card.x + 10 + i, y);
        const state = await cover.evaluate((el) => ({ hovered: el.matches(':hover'), top: el.getBoundingClientRect().top }));
        expect(state.hovered, `sample ${i} at ${Math.round(y - card.y)}px`).toBe(true);
        expect(state.top, 'the card stays put').toBeCloseTo(card.y, 0);
      }
      await expect.poll(lift, { message: 'the picture rises .35rem' }).toBeCloseTo(-5.6, 1);
    }
  });

  test('/game/projects/ without JavaScript, the OS asking for less motion: the cover answers with its frame, not with a move', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/projects/', { waitUntil: 'networkidle' });
    const cover = page.locator('.cover').first();
    await cover.hover();
    const look = () => cover.locator('.cover__pic').evaluate((el) => ({ frame: getComputedStyle(el).outlineColor, move: getComputedStyle(el).transform }));
    await expect.poll(look).toEqual({ frame: 'rgb(255, 230, 0)', move: 'none' });
    await context.close();
  });

  test('/game/records/: the CV button changes its yellow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/records/', { waitUntil: 'networkidle' });
    await settle(page);
    const button = page.locator('#profile .btn--fill');
    const fill = () => button.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await fill()).toBe('rgb(255, 230, 0)'); // --accent
    await button.hover();
    await expect.poll(fill).toBe('rgb(255, 240, 107)'); // --accent-hover
  });
});

test.describe('under a finger', () => {
  test('tag filter: tap on then off gives the button its idle look back', async ({ browser }) => {
    // Chromium only sets (hover: none) when isMobile is true; also tap away so sticky :hover cannot linger.
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto('/game/projects/', { waitUntil: 'networkidle' });
    await settle(page);
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'touch context must not claim hover:hover').toBe(false);
    const buttons = page.locator('[data-tag-filter] button');
    await expect(buttons.first()).toBeVisible();
    const second = buttons.nth(1);
    const look = (el: Element) => `${getComputedStyle(el).color} ${getComputedStyle(el).boxShadow}`;
    const idle = await buttons.nth(2).evaluate(look);
    await second.tap();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => second.evaluate(look), { message: 'a picked tag looks picked' }).not.toBe(idle);
    await second.tap();
    await expect(second).toHaveAttribute('aria-pressed', 'false');
    await page.locator('h1').tap();
    await expect.poll(() => second.evaluate(look), { timeout: 2000 }).toBe(idle);
    await context.close();
  });

  test('a tapped link or button keeps no hover colour (patch notes, the status window, BibTeX copy)', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], baseURL });
    const page = await context.newPage();
    // Taps must not navigate or copy: a capturing listener swallows the click, so only :hover/:active can change colour.
    await page.addInitScript(() => {
      window.addEventListener('click', (e) => {
        if ((e.target as Element | null)?.closest?.('#patch-notes a, #hello .btn, [data-bib-copy]')) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }, true);
    });
    const look = (el: Element) => `${getComputedStyle(el).color} ${getComputedStyle(el).backgroundColor} ${getComputedStyle(el).borderTopColor}`;
    const tapKeepsLook = async (selector: string) => {
      const el = page.locator(selector).first();
      await el.scrollIntoViewIfNeeded();
      await expect(el).toBeVisible();
      // the resting colour, read once it stops changing: the BibTeX copy button is mid-transition right after its block opens
      let before = await el.evaluate(look);
      await expect.poll(async () => {
        await page.waitForTimeout(300);
        const now = await el.evaluate(look);
        const steady = now === before;
        before = now;
        return steady;
      }, { timeout: 5000, message: `${selector} settles before the tap` }).toBe(true);
      // Right after the tap the element still matches :hover on a touch screen (sticky hover); the colour must not follow.
      await el.tap();
      expect(await el.evaluate((node) => node.matches(':hover')), `${selector} keeps :hover after the tap`).toBe(true);
      await expect.poll(() => el.evaluate(look), { timeout: 2000, message: `${selector} after the tap` }).toBe(before);
      await page.locator('h1').first().tap();
      await expect.poll(() => el.evaluate(look), { timeout: 2000, message: `${selector} after tapping away` }).toBe(before);
    };

    await page.goto('/game/', { waitUntil: 'networkidle' });
    await settle(page);
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'Pixel 7 must not claim hover:hover').toBe(false);
    await tapKeepsLook('#patch-notes h3 a');
    await tapKeepsLook('#hello .btn--fill');
    await tapKeepsLook('#hello .btn--line');

    await page.goto('/game/research/', { waitUntil: 'networkidle' });
    await settle(page);
    await page.locator('[aria-controls="cog-2026-engagement-bibtex"]').tap();
    await tapKeepsLook('#cog-2026-engagement-bibtex [data-bib-copy]');
    await context.close();
  });
});

test.describe('favourite games', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const [width, height] of [[1280, 720], [390, 844]] as const) test(`${width}×${height}: a tile of the home opens its own game in the play log`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const home of ['/game/', '/en/game/']) {
      for (const at of [0, 4, 8]) {
        await page.goto(home, { waitUntil: 'networkidle' });
        const tile = page.locator('.favs a').nth(at);
        const game = (await tile.textContent())!.replace(/\s+/g, ' ').trim();
        await tile.click();
        await expect(page).toHaveURL(new RegExp(`/game/player-log/\\?game=${at + 1}#favorite-games$`));
        const picked = page.locator('#favorite-games [role="tab"][aria-selected="true"]');
        await expect(picked, `${home} tile ${at + 1}`).toHaveText(game);
        const words = page.locator('.fg__game:visible');
        await expect(words).toHaveCount(1);
        // beside the list its large name, on a phone (where the words follow the picture) its icon in the strip
        await expect(page.viewportSize()!.width < 768 ? picked : words.locator('.fg__name'), 'what opened is named in sight').toBeInViewport({ ratio: 1 });
      }
    }
  });

  test('a picked game: its words stand there at once, its picture stands still within 0.85 s of the press, so games can be compared quickly', async ({ page }) => {
    await page.goto('/game/player-log/', { waitUntil: 'networkidle' });
    await page.locator('#favorite-games').scrollIntoViewIfNeeded();
    // hydrated: Astro removes the ssr attribute from the island once React has taken over
    await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
    const tab = page.locator('#favorite-games [role="tab"]').nth(1);
    // Timed in the page, frame by frame from the press on: the picture is shown only once it is decoded, and styles say
    // nothing about that wait. A game's words and picture stand when they are opaque and none of their parts moves.
    await tab.evaluate((el) => {
      const seen: { words?: number; picture?: number } = {};
      Object.assign(window, { seen });
      const stands = (part: Element | null | undefined): boolean => !!part && getComputedStyle(part).opacity === '1'
        && !part.getAnimations({ subtree: true }).some((animation) => animation.playState === 'running');
      el.addEventListener('click', () => {
        const pressed = performance.now();
        const frame = (): void => {
          const now = Math.round(performance.now() - pressed);
          const own = document.querySelector(`.fg__game[aria-labelledby="${el.id}"]`);
          if (seen.words === undefined && own?.checkVisibility({ visibilityProperty: true }) && stands(own)) seen.words = now;
          if (seen.picture === undefined && el.getAttribute('aria-selected') === 'true' && stands(document.querySelector('.fg__art[data-on="true"]'))) seen.picture = now;
          if ((seen.words === undefined || seen.picture === undefined) && now < 5000) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }, { capture: true, once: true });
    });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.fg__game:visible')).toHaveCount(1);
    await expect(page.locator('.fg__game:visible h3')).toHaveText((await tab.locator('.fg__label').textContent())!);
    const seen = () => page.evaluate(() => (window as unknown as { seen: { words?: number; picture?: number } }).seen);
    await expect.poll(async () => (await seen()).picture, { timeout: 6_000 }).toBeDefined();
    const { words, picture } = await seen();
    expect(words, 'the words, in ms after the press').toBeLessThanOrEqual(120);
    expect(picture, 'the picture fades in').toBeGreaterThan(300);
    expect(picture, 'and stands, in ms after the press').toBeLessThanOrEqual(850);
  });
});
