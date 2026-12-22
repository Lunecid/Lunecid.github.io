// The case-study overlay's runtime (src/lib/case/overlay.ts) on the paper page's "분석 케이스 보기" button: a native modal
// dialog with its name, a focus trap, Esc/Back/close/scrim, the stepper's keys, figures that end in their final state,
// no overflow, axe-clean, no console or CSP error, reduced motion and print. Entry points on the cards: case-entry.spec.ts.
import type { Page } from '@playwright/test';
import { caseCopy } from '../../src/data/copy/case/cog-2026';
import { collectProblems, collectViolations, expect, expectNoAxeViolations, test, textBelow12px, watchViolations } from './helpers';

const GAME = '/game/research/cog-2026-engagement/';
const DATA_EN = '/en/data/research/cog-2026-engagement/';
const TITLE = { ko: '리그 오브 레전드 교전 결과 예측', en: 'Predicting League of Legends engagement outcomes' };

async function openSheet(page: Page, route = GAME, width = 1280, height = 800): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(route, { waitUntil: 'networkidle' });
  await page.locator('button[data-case]').click();
  await expect(page.locator('dialog.cs.is-open')).toBeVisible();
  await page.waitForFunction(() => {
    const s = document.querySelector('.cs__sheet');
    return !!s && s.getAnimations().length === 0 && getComputedStyle(s).transform === 'none';
  });
}

const inDialog = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('dialog.cs'));

test.describe('case overlay runtime', () => {
  test('the paper-page button opens a modal dialog named by the case title; focus starts on the sheet', async ({ page }) => {
    const problems = collectProblems(page);
    await watchViolations(page);
    await openSheet(page);
    const dialog = page.getByRole('dialog', { name: TITLE.ko });
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => (document.querySelector('dialog.cs') as HTMLDialogElement).matches(':modal'))).toBe(true);
    expect(await page.evaluate(() => document.activeElement?.classList.contains('cs__sheet'))).toBe(true);
    expect(page.url()).toMatch(/#case$/);
    await expect(page.locator('a[data-case-paper]')).toHaveAttribute('href', new RegExp(`${GAME}$`));
    expect(await page.title()).not.toMatch(/case/i);
    expect(problems).toEqual([]);
    expect(await collectViolations(page)).toEqual([]);
  });

  test('focus never leaves the dialog over 30 Tabs and 30 Shift+Tabs', async ({ page }) => {
    await openSheet(page);
    for (let i = 0; i < 30; i++) { await page.keyboard.press('Tab'); expect(await inDialog(page), `Tab ${i + 1}`).toBe(true); }
    for (let i = 0; i < 30; i++) { await page.keyboard.press('Shift+Tab'); expect(await inDialog(page), `Shift+Tab ${i + 1}`).toBe(true); }
  });

  test('Esc closes and focuses the opener; the hash goes back', async ({ page }) => {
    await openSheet(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.activeElement?.matches('button[data-case]'))).toBe(true);
    await expect.poll(() => new URL(page.url()).hash).toBe('');
  });

  test('Back closes and focuses the opener; the close button and the scrim close it too', async ({ page }) => {
    await openSheet(page);
    await page.goBack();
    await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.activeElement?.matches('button[data-case]'))).toBe(true);
    await page.locator('button[data-case]').click();
    await expect(page.locator('dialog.cs.is-open')).toBeVisible();
    await page.locator('.cs__close').click();
    await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
    await page.locator('button[data-case]').click();
    await expect(page.locator('dialog.cs.is-open')).toBeVisible();
    await page.mouse.click(20, 400); // the scrim, left of the side sheet
    await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
  });

  test('<paper page>#case opens the sheet on load', async ({ page }) => {
    await page.goto(`${DATA_EN}#case`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('dialog', { name: TITLE.en })).toBeVisible();
    await expect(page.locator('dialog.cs')).toHaveAttribute('lang', 'en');
  });

  test('the stepper moves focus with ←/→/Home/End (roving tabindex) and jumps to a chapter on click', async ({ page }) => {
    await openSheet(page);
    const steps = page.locator('.cs-steps button');
    await expect(steps).toHaveCount(5);
    await steps.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(steps.nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(steps.nth(4)).toBeFocused();
    await page.keyboard.press('Home');
    await expect(steps.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(steps.nth(4)).toBeFocused();
    expect(await steps.evaluateAll((bs) => bs.map((b) => (b as HTMLElement).tabIndex).filter((t) => t === 0).length)).toBe(1);
    await steps.nth(3).click();
    await expect(page.locator('#cs-ch4-t')).toBeFocused();
    await expect(steps.nth(3)).toHaveAttribute('aria-current', 'step');
  });

  for (const [width, route] of [[375, GAME], [375, DATA_EN], [1280, GAME], [1280, DATA_EN]] as const) {
    test(`${width} ${route}: every figure ends in its final state after scrolling; labels inside the plot and never overlapping`, async ({ page }) => {
      await openSheet(page, route, width, 812);
      await page.evaluate(() => { for (const d of document.querySelectorAll('dialog.cs details')) (d as HTMLDetailsElement).open = true; });
      const body = page.locator('.cs__body');
      const height = await body.evaluate((b) => b.scrollHeight);
      for (let y = 0; y <= height; y += 300) {
        await body.evaluate((b, top) => b.scrollTo(0, top), y);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(2600);
      expect(await page.locator('.cs-viz.is-pre').count()).toBe(0);
      expect(await page.locator('[data-plot] svg').count()).toBe(11);
      const problems = await page.evaluate(() => {
        const out: string[] = [];
        for (const svg of document.querySelectorAll('dialog.cs [data-plot] svg')) {
          const viz = svg.closest('.cs-viz')!.getAttribute('data-viz');
          const frame = svg.getBoundingClientRect();
          // ink boxes: the text box without the font's line-gap padding above the cap height and below the descenders
          const ink = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top + r.height * 0.18, bottom: r.bottom - r.height * 0.12 });
          const boxes = [...svg.querySelectorAll('text')].filter((t) => getComputedStyle(t).opacity !== '0' && !t.closest('[data-s]:not([data-s="5"])')).map((t) => ({ t: t.textContent, r: ink(t.getBoundingClientRect()) }));
          for (const b of boxes) if (b.r.left < frame.left - 1 || b.r.right > frame.right + 1) out.push(`${viz}: "${b.t}" clipped (${Math.round(b.r.left - frame.left)}…${Math.round(b.r.right - frame.left)} of ${Math.round(frame.width)})`);
          for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!.r, c = boxes[j]!.r;
            if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push(`${viz}: "${boxes[i]!.t}" overlaps "${boxes[j]!.t}"`);
          }
        }
        return out;
      });
      expect(problems).toEqual([]);
      expect(await textBelow12px(page)).toEqual([]);
    });

    test(`${width} ${route}: no horizontal overflow in the sheet or the page`, async ({ page }) => {
      await openSheet(page, route, width, 812);
      await page.evaluate(() => { for (const d of document.querySelectorAll('dialog.cs details')) (d as HTMLDetailsElement).open = true; });
      const over = await page.evaluate(() => {
        const body = document.querySelector('.cs__body')!;
        const out: string[] = [];
        const right = body.getBoundingClientRect().left + body.clientLeft + body.clientWidth; // the content box, not the scrollbar
        for (const el of body.querySelectorAll('*')) {
          if (el.closest('.cs-tbl-wrap, .cs-eq, svg')) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right > right + 1) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} (+${Math.round(r.right - right)})`);
        }
        return { scroll: body.scrollWidth - body.clientWidth, out: out.slice(0, 5), page: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
      });
      expect(over).toEqual({ scroll: 0, out: [], page: 0 });
    });
  }

  test('axe finds no violation with the sheet open (Korean game page, English general page)', async ({ page }) => {
    await openSheet(page);
    await expectNoAxeViolations(page, 'ko game');
    await openSheet(page, DATA_EN, 375, 812);
    await expectNoAxeViolations(page, 'en data 375');
  });

  test('reduced motion: no transform in flight 60 ms after the click, counts final at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(GAME, { waitUntil: 'networkidle' });
    await page.locator('button[data-case]').click();
    await expect(page.locator('dialog.cs.is-open')).toBeVisible();
    await page.waitForTimeout(60);
    const state = await page.evaluate(() => {
      const s = document.querySelector('.cs__sheet')!;
      return { transform: getComputedStyle(s).transform, running: document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.('dialog.cs')).length, count: document.querySelector('[data-cover] [data-count]')!.textContent };
    });
    expect(state).toEqual({ transform: 'none', running: 0, count: '1,115,123' });
  });

  test('print: only the sheet, every "details" open, charts and numbers final; closed again after printing', async ({ page }) => {
    await openSheet(page);
    await page.evaluate(() => {
      const charts = new Set<Node>();
      Object.assign(window, { __emptied: charts });
      const watch = new MutationObserver((changes) => { for (const { target } of changes) if ((target as Element).matches('.cs-viz.is-pre')) charts.add(target); });
      watch.observe(document.querySelector('dialog.cs')!, { subtree: true, attributes: true, attributeFilter: ['class'] });
      dispatchEvent(new Event('beforeprint'));
    });
    await page.waitForTimeout(300);
    // the print layout has no scroll box: every chart is in view at once
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(300);
    const emptied = await page.evaluate(() => (window as unknown as { __emptied: Set<Node> }).__emptied.size);
    expect(emptied, 'charts emptied after the sheet was made ready for paper').toBe(0);
    const printed = await page.evaluate(() => ({
      sheet: getComputedStyle(document.querySelector('dialog.cs')!).display,
      count: document.querySelector('[data-cover] [data-count]')!.textContent,
      others: [...document.body.children].filter((el) => !el.matches('dialog.cs') && getComputedStyle(el).display !== 'none').map((el) => el.tagName),
      closed: document.querySelectorAll('dialog.cs details:not([open])').length,
      armed: document.querySelectorAll('dialog.cs .cs-viz.is-pre').length,
      steps: getComputedStyle(document.querySelector('.cs-steps')!).display,
    }));
    expect(printed).toEqual({ sheet: 'block', count: '1,115,123', others: [], closed: 0, armed: 0, steps: 'none' });
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    expect(await page.locator('dialog.cs details[open]').count()).toBe(0);
  });

  test('printed while the pipeline still plays: its last stage with that stage\'s sentence, and it stays there', async ({ page }) => {
    await openSheet(page);
    const pipe = page.locator('dialog.cs .cs-viz[data-viz="pipe"]');
    const now = () => pipe.evaluate((viz: HTMLElement) => ({ stage: viz.dataset.stage, sentence: viz.querySelector('[data-say]')!.textContent }));
    // printed from inside the page as soon as the second stage is there: from outside a slow machine could miss it
    const atSecond = pipe.evaluate((viz: HTMLElement) => new Promise<void>((resolve) => {
      new MutationObserver((_, watch) => {
        if (viz.dataset.stage !== '2') return;
        watch.disconnect();
        dispatchEvent(new Event('beforeprint'));
        resolve();
      }).observe(viz, { attributeFilter: ['data-stage'] });
    }));
    await pipe.scrollIntoViewIfNeeded();
    await atSecond;
    const printed = await now();
    await page.waitForTimeout(1500); // longer than one step of the pipeline
    // read once, not polled: a pipeline that plays on comes to its last stage again a moment later
    expect(await now(), 'still at the stage it was printed at').toEqual(printed);
    await pipe.locator('button[data-stage="5"]').evaluate((b: HTMLButtonElement) => b.click());
    expect(printed, 'the last stage and its sentence').toEqual({ ...(await now()), stage: '5' });
  });

  test('print keeps the colour of marks and chips with background graphics off, without the sheet\'s ground or a focus ring', async ({ page }) => {
    await openSheet(page);
    // the keyboard's focus on a part that is printed too
    await page.keyboard.press('Tab');
    const focused = page.locator('dialog.cs summary').first();
    await focused.focus();
    await expect(focused).toHaveCSS('outline-style', 'solid');
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });
    await expect(focused).toBeVisible();
    const paper = await page.evaluate(() => {
      const css = (sel: string) => getComputedStyle(document.querySelector(`dialog.cs ${sel}`)!);
      return {
        chip: css('.cs-badge--real').getPropertyValue('print-color-adjust') || css('.cs-badge--real').getPropertyValue('-webkit-print-color-adjust'),
        dot: css('.cs-dot').getPropertyValue('print-color-adjust') || css('.cs-dot').getPropertyValue('-webkit-print-color-adjust'),
        sheet: css('.cs__sheet').backgroundColor,
        ring: getComputedStyle(document.activeElement!).outlineStyle,
      };
    });
    expect(paper).toEqual({ chip: 'exact', dot: 'exact', sheet: 'rgba(0, 0, 0, 0)', ring: 'none' });
  });

  test('BibTeX copy announces its result in a live region', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openSheet(page);
    await page.locator('dialog.cs details:has(.cs-bib) summary').click();
    await page.locator('[data-copy]').click();
    await expect(page.locator('[data-copy-status]')).toHaveText(caseCopy.ko.chrome.copyDone);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('@inproceedings{baek2026killconditioned');
  });

  test('click → sheet visible within 500 ms at 4× CPU once cached', async ({ page }) => {
    await openSheet(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    // measured in the page (Playwright's own scripts are throttled too): the click event → the sheet shown and sliding in
    await page.evaluate(() => {
      const w = window as unknown as { __case: { click?: number; shown?: number } };
      w.__case = {};
      document.addEventListener('click', () => { w.__case.click = performance.now(); }, { capture: true, once: true });
      const dialog = document.querySelector('dialog.cs')!;
      new MutationObserver(() => { if (dialog.classList.contains('is-open')) w.__case.shown ??= performance.now(); }).observe(dialog, { attributes: true, attributeFilter: ['class'] });
    });
    await page.locator('button[data-case]').click();
    await page.waitForSelector('dialog.cs[open].is-open', { state: 'attached' });
    const t = await page.evaluate(() => (window as unknown as { __case: { click: number; shown: number } }).__case);
    expect(t.shown - t.click).toBeLessThanOrEqual(500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  });

  for (const [width, route] of [[375, GAME], [1280, DATA_EN]] as const) {
    test(`${width} ${route}: every text of the sheet keeps 4.5:1 against its ground (details open)`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openSheet(page, route, width, 812);
      await page.evaluate(() => { for (const d of document.querySelectorAll('dialog.cs details')) (d as HTMLDetailsElement).open = true; });
      await page.waitForTimeout(200);
      const result = await page.evaluate(() => {
        const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
        const lum = ([r, g, b]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
        const bgOf = (el: Element | null): number[] => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3]! > 0.9)) return c; } return [255, 255, 255]; };
        const ratio = (fg: number[], bg: number[]) => { const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return (a! + 0.05) / (b! + 0.05); };
        const out: { cr: number; t: string }[] = [];
        const sheet = document.querySelector('.cs__sheet')!;
        const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
        const seen = new Set<Element>();
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement;
          if (!el || !n.textContent?.trim() || seen.has(el) || !el.getClientRects().length || el.closest('.sr-only')) continue;
          seen.add(el);
          const svg = el.closest('svg');
          if (svg && el.closest('.cs-on')) continue; // white numerals on a filled mark: the palette test checks those pairs
          const fg = parse(getComputedStyle(el).getPropertyValue(svg ? 'fill' : 'color'));
          out.push({ cr: Math.round(ratio(fg, bgOf(svg ?? el)) * 100) / 100, t: n.textContent.trim().slice(0, 30) });
        }
        out.sort((a, b) => a.cr - b.cr);
        return { n: out.length, low: out.slice(0, 3) };
      });
      expect(result.n).toBeGreaterThan(300);
      expect(result.low[0]!.cr, JSON.stringify(result.low)).toBeGreaterThanOrEqual(4.5);
    });
  }

  test('forced colours: the dialog keeps a visible edge and works', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await openSheet(page);
    const edge = await page.locator('.cs__sheet').evaluate((s) => { const c = getComputedStyle(s); return { width: c.borderLeftWidth, style: c.borderLeftStyle }; });
    expect(edge).toEqual({ width: '2px', style: 'solid' });
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.cs')).not.toHaveAttribute('open', '');
  });
});

