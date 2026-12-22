import { test, expect, settle } from './helpers';

test('the title menu: arrow keys move the one yellow cursor and Enter follows', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'keyboard check runs on desktop');
  await page.goto('/game/', { waitUntil: 'load' });
  await settle(page);
  const items = page.locator('#main-menu li');
  const links = page.locator('#main-menu a');
  await expect(links).toHaveCount(4);
  const hrefs = await links.evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href') ?? ''));

  await links.nth(0).focus();
  await expect(items.nth(0)).toHaveAttribute('data-selected', '');
  await page.keyboard.press('ArrowDown');
  await expect(links.nth(1)).toBeFocused();
  await expect(items.nth(1)).toHaveAttribute('data-selected', '');
  await expect(items.nth(0)).not.toHaveAttribute('data-selected');
  await page.keyboard.press('ArrowUp');
  await expect(links.nth(0)).toBeFocused();
  await page.keyboard.press('End');
  await expect(links.nth(3)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(links.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(links.nth(2)).toBeFocused();

  const target = new URL(hrefs[2], page.url()).href;
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(target);
});

// A mouse at rest sends pointer events too when the focus or the page moves under it: they must not take the cursor back.
test('the title menu: Tab order is stable with the mouse parked over a later row', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'keyboard check runs on desktop');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/game/', { waitUntil: 'load' });
  await settle(page);
  const links = page.locator('#main-menu a');
  await expect(links).toHaveCount(4);
  const parked = (await links.nth(2).boundingBox())!;
  await page.mouse.move(parked.x + parked.width / 2, parked.y + parked.height / 2);
  await page.locator('body').focus();
  // Tab from the page top through the four rows in order.
  const focusedHrefs: string[] = [];
  for (let i = 0; i < 40 && focusedHrefs.length < 4; i++) {
    await page.keyboard.press('Tab');
    const href = await page.evaluate(() => {
      const el = document.activeElement;
      return el instanceof HTMLAnchorElement && el.closest('#main-menu') ? el.getAttribute('href') : null;
    });
    if (href && (focusedHrefs.length === 0 || focusedHrefs[focusedHrefs.length - 1] !== href)) {
      focusedHrefs.push(href);
    }
  }
  const expected = await links.evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href') ?? ''));
  expect(focusedHrefs).toEqual(expected);
  await links.nth(0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(links.nth(1)).toBeFocused();
});

test('the skip link lands on the page, on a work\'s page past the list of works beside it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the list stands beside the work on a wide window');
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [route, target] of [['/game/records/', 'main'], ['/data/projects/kickick-park/', 'main'], ['/game/projects/kickick-park/', 'work'], ['/en/game/research/cog-2026-engagement/', 'work']] as const) {
    await page.goto(route, { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link'), route).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator(`#${target}`), route).toBeFocused();
    await page.keyboard.press('Tab');
    const next = await page.evaluate((id) => ({ inside: !!document.activeElement?.closest(`#${id}`), list: !!document.activeElement?.closest('.lib__list, .lib__work') }), target);
    expect(next, route).toEqual({ inside: true, list: false });
  }
});

test('certificate modal opens with Enter, traps Tab, closes with Esc and restores focus', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'keyboard check runs on desktop');
  await page.goto('/game/records/', { waitUntil: 'load' });
  await settle(page);
  // Before hydration the trigger is a plain link to the image (no-JS fallback); wait for the island.
  await expect(page.locator('astro-island:not([ssr]) dialog.image-viewer')).toHaveCount(1);
  const dialog = page.locator('dialog.image-viewer');
  const trigger = page.locator('#awards a[data-cert-id]').first();
  const focusInDialog = () =>
    page.evaluate(() => {
      const active = document.activeElement;
      return !!active && active !== document.body && active.closest('dialog.image-viewer') !== null;
    });

  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveAttribute('open', '');
  await expect.poll(focusInDialog).toBe(true);
  expect(await page.evaluate(() => document.activeElement?.tagName), 'focus starts on the close button').toBe('BUTTON');

  await page.keyboard.press('Tab');
  expect(await focusInDialog(), 'Tab stays inside the dialog').toBe(true);
  await page.keyboard.press('Shift+Tab');
  expect(await focusInDialog(), 'Shift+Tab stays inside the dialog').toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/\/game\/records\/$/);
});

test('the list of favourite games: arrow keys move along it, Enter picks', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'keyboard check runs on desktop');
  await page.goto('/game/player-log/', { waitUntil: 'load' });
  await settle(page);
  const section = page.locator('#favorite-games');
  await section.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:not([ssr]) [role="tablist"]')).toHaveCount(1);
  const tabs = section.getByRole('tab');
  await expect(tabs).toHaveCount(9);

  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  await tabs.nth(0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(0), 'arrows move focus only (manual activation)').toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'false');

  await page.keyboard.press('Home');
  await expect(tabs.nth(0)).toBeFocused();
  await page.keyboard.press('End');
  await expect(tabs.nth(8)).toBeFocused();
});

test('mobile menu opens and closes with Esc (375px)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-375', 'the menu button exists below 60rem');
  await page.goto('/game/', { waitUntil: 'load' });
  await settle(page);
  const toggle = page.locator('button[aria-controls="hud-menu"]');
  const firstLink = page.locator('#hud-menu a').first();
  const html = page.locator('html');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toHaveText('메뉴');
  await expect(firstLink).toBeHidden();
  await expect(html).not.toHaveClass(/is-scroll-locked/);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  // the sign is as wide as the word it replaces, so the bar keeps its line; a screen reader hears what it does
  await expect(toggle.locator('[aria-hidden="true"]')).toHaveText('×');
  await expect(toggle).toHaveAccessibleName('닫기');
  await expect(firstLink).toBeVisible();
  await expect(html).toHaveClass(/is-scroll-locked/);

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toHaveText('메뉴');
  await expect(firstLink).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(html, 'scroll is restored on close').not.toHaveClass(/is-scroll-locked/);
});

test('mobile menu: a scrim sits behind the panel and closes it on click (375px)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-375', 'the menu button exists below 60rem');
  await page.goto('/game/', { waitUntil: 'load' });
  await settle(page);
  const toggle = page.locator('button[aria-controls="hud-menu"]');
  const scrim = page.locator('[data-nav-scrim]');
  await expect(scrim).toBeHidden();

  await toggle.click();
  await expect(scrim).toBeVisible();
  const box = (await scrim.boundingBox())!;
  expect(box.height, 'the scrim reaches the bottom of the viewport').toBeGreaterThan(400);

  // Click near the scrim's bottom edge: the panel (opaque, painted above the scrim) covers its own top portion.
  await scrim.click({ position: { x: 5, y: box.height - 5 } });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(scrim).toBeHidden();
  await expect(toggle, 'focus returns to the toggle button, same as Escape').toBeFocused();
});

test('mobile menu: focus is trapped in [toggle, ...panel links] while open; Escape always closes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-375', 'the menu button exists below 60rem');
  await page.goto('/game/', { waitUntil: 'load' });
  await settle(page);
  const toggle = page.locator('button[aria-controls="hud-menu"]');
  const panelLinks = page.locator('#hud-menu a');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const count = await panelLinks.count();
  expect(count, 'at least the 4 section links').toBeGreaterThanOrEqual(4);

  await toggle.focus();
  // Shift+Tab from the toggle (first in the trap) wraps to the last panel link, not out to the rest of the bar.
  await page.keyboard.press('Shift+Tab');
  await expect(panelLinks.nth(count - 1)).toBeFocused();
  // Tab from the last panel link wraps forward to the toggle.
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  // Tab from the toggle re-enters the panel at its first link (a full closed loop).
  await page.keyboard.press('Tab');
  await expect(panelLinks.nth(0)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panelLinks.nth(1)).toBeFocused();

  // Escape closes regardless of where focus is inside the trap, and returns it to the toggle.
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

// Focus Not Obscured (WCAG 2.2, 2.4.11): walking backwards brings each stop in at the top edge of the window, where the bar
// and, on the records pages, the strip of jump links lie over the page.
for (const route of ['/game/records/', '/en/game/records/', '/data/records/', '/credits/']) {
  test(`Shift+Tab never leaves the focused element under the bar or the jump links (${route})`, async ({ page }, testInfo) => {
    test.skip(!['desktop', 'mobile-375'].includes(testInfo.project.name), 'desktop and phone only');
    test.setTimeout(90_000);
    await page.goto(route, { waitUntil: 'load' });
    await settle(page);
    // Start from the last tab stop of the page (the footer), then walk backwards up to the bar.
    await page.evaluate(() => {
      const stops = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, summary, [tabindex="0"]')).filter(
        (el) => el.getClientRects().length > 0 && !el.closest('[inert], [hidden]'),
      );
      stops.at(-1)?.focus();
    });
    let checked = 0;
    for (let i = 0; i < 150; i += 1) {
      await page.keyboard.press('Shift+Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement;
        const bar = document.querySelector('.hud-nav, .data-nav, .nt-header')!;
        const strip = document.querySelector('[data-section-jump]');
        if (!el || el === document.body) return null;
        if (bar.contains(el) || el.classList.contains('skip-link')) return 'bar' as const;
        const r = el.getBoundingClientRect();
        const s = strip && !strip.contains(el) ? strip.getBoundingClientRect() : null;
        return {
          // the bar of /credits/ scrolls away with the page: there the top edge of the window is the limit
          top: r.top - Math.max(0, bar.getBoundingClientRect().bottom),
          height: r.height,
          underStrip: s !== null && Math.min(s.right, r.right) - Math.max(s.left, r.left) > 1 && Math.min(s.bottom, r.bottom) - Math.max(s.top, r.top) > 1,
          label: `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`,
        };
      });
      if (stop === 'bar') break;
      if (stop === null || stop.height === 0) continue;
      expect(stop.top, `${stop.label} sits below the bar`).toBeGreaterThanOrEqual(-1);
      expect(stop.underStrip, `${stop.label} is under the jump links`).toBe(false);
      checked += 1;
    }
    expect(checked, 'walked through the page').toBeGreaterThan(10);
  });
}

// The sticky bar is always in view, so focusing or using its controls must never scroll the page (a scroll-padding on the
// root would make the browser "reveal" the focused control by scrolling up).
for (const [route, bar] of [['/game/records/', '.hud-nav'], ['/data/records/', '.data-nav']] as const) {
  test(`focusing or using the bar's controls never scrolls the page (${route})`, async ({ page }, testInfo) => {
    test.skip(!['desktop', 'mobile-375'].includes(testInfo.project.name), 'desktop and phone only');
    await page.goto(route, { waitUntil: 'load' });
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 1200));
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
    const start = await scrollY();
    expect(start).toBeGreaterThan(1000);

    // Every visible control in the bar takes focus without moving the page.
    const controls = page.locator(bar).locator('a, button').filter({ visible: true });
    const count = await controls.count();
    expect(count).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < count; i += 1) {
      const label = await controls.nth(i).evaluate((el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().replace(/\s+/g, ' ')}"`);
      await controls.nth(i).focus();
      expect(await scrollY(), `focus ${label}`).toBe(start);
    }
    // The music switch of the game version turns on and off by click without moving the page.
    const music = page.locator('[data-bgm-toggle]');
    await expect(music).toHaveCount(bar === '.hud-nav' ? 1 : 0);
    for (const pressed of bar === '.hud-nav' ? ['true', 'false'] : []) {
      await music.click();
      await expect(music).toHaveAttribute('aria-pressed', pressed);
      expect(await scrollY(), `music switch pressed: ${pressed}`).toBe(start);
    }
    // Phone: the menu toggle, Tab through the open panel, Escape.
    const toggle = page.locator('[data-nav-toggle]');
    if (testInfo.project.name === 'mobile-375') {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(await scrollY(), 'menu open').toBe(start);
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('Tab');
        expect(await scrollY(), `Tab ${i + 1} in the open menu`).toBe(start);
      }
      await page.keyboard.press('Escape');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(await scrollY(), 'menu closed with Escape').toBe(start);
    }
  });
}

test('mobile menu: Escape closes even when focus has landed on <body>', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-375', 'the menu button exists below 60rem');
  await page.goto('/game/', { waitUntil: 'load' });
  await settle(page);
  const toggle = page.locator('button[aria-controls="hud-menu"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  // a key pressed there never passes through the bar, so a listener on the bar alone would not hear it
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(page.locator(':focus')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

// One rule draws the ring (base.css) in the colour of the ground it stands on: white on the night, ink on a lit plate, blue
// in the museum. A control that hides it, or whose own rule wins with a paler one, is found here.
for (const [route, ground] of [['/game/', 'the night'], ['/game/records/', 'the night'], ['/data/', 'the wall'], ['/data/records/', 'the wall']] as const) {
  test(`${route}: every control shows a focus ring of 3px and at least 3:1 to what is around it (${ground})`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'computed focus style, one width');
    await page.goto(route, { waitUntil: 'load' });
    await settle(page);
    await page.keyboard.press('Tab'); // keyboard modality, so programmatic focus matches :focus-visible
    const { measured, weak } = await page.evaluate(() => {
      const parse = (c: string) => c.match(/[\d.]+/g)!.map(Number);
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const found: string[] = [];
      let measured = 0;
      for (const el of document.querySelectorAll<HTMLElement>('a[href], button, summary, input, [tabindex="0"]')) {
        if (!el.checkVisibility({ visibilityProperty: true }) || el.closest('dialog:not([open]), [inert]') || el.matches(':disabled')) continue;
        el.focus({ preventScroll: true });
        if (document.activeElement !== el) continue;
        // a work or a door is one link stretched over its box: the ring stands round the box
        const holder = [el, el.parentElement, el.parentElement?.parentElement, el.parentElement?.parentElement?.parentElement].find((e) => e && getComputedStyle(e).outlineStyle === 'solid') ?? el;
        const s = getComputedStyle(holder);
        const name = `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent ?? '').trim().slice(0, 24)}"`;
        if (s.outlineStyle === 'none' || parseFloat(s.outlineWidth) < 3) { found.push(`${name}: ${s.outlineStyle} ${s.outlineWidth}`); continue; }
        // the ring stands outside the control: its ground is the first filled box around it, unless a picture is there
        let ground: number[] | null = null;
        for (let p = holder.parentElement; p && !ground; p = p.parentElement) {
          const c = parse(getComputedStyle(p).backgroundColor);
          if ((c[3] ?? 1) > 0.9) ground = c;
          else if (p.querySelector(':scope > picture')) break;
        }
        if (!ground) continue;
        measured += 1;
        const [a, b] = [lum(parse(s.outlineColor)), lum(ground)];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 3) found.push(`${name}: ${s.outlineColor} on ${ground.join()} = ${ratio.toFixed(2)}`);
      }
      return { measured, weak: found };
    });
    expect(weak).toEqual([]);
    expect(measured, 'rings measured').toBeGreaterThan(20);
  });
}
