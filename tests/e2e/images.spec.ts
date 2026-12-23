import type { Page } from '@playwright/test';
import { test, expect } from './helpers';

// Pictures: the largest one of the first screen loads first, the ones below wait; each file is as sharp as the size it is
// drawn at and not much larger; a figure with words in it is shown whole.

async function scrollThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  });
  await page.waitForLoadState('networkidle');
}

/** Each visible picture: the width of the file the browser picked, of the largest on offer, and the width it is drawn at. */
function drawn(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((imgs) =>
    Promise.all((imgs as HTMLImageElement[]).filter((img) => img.checkVisibility()).map(async (img) => {
      img.loading = 'eager';
      await img.decode();
      const file = new Image(); // naturalWidth of an <img srcset> is corrected by its density; the file's own is not
      file.src = img.currentSrc;
      await file.decode();
      const css = getComputedStyle(img);
      const w = img.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const h = img.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
      const filled = (h * file.naturalWidth) / file.naturalHeight;
      const width = css.objectFit === 'cover' ? Math.max(w, filled) : css.objectFit === 'contain' ? Math.min(w, filled) : w;
      const largest = Math.max(...[...img.srcset.matchAll(/ (\d+)w/g)].map((m) => Number(m[1])));
      return { src: img.currentSrc.split('/').pop()!, file: file.naturalWidth, largest, width };
    })),
  );
}

for (const device of [
  { name: 'phone 412px at 1.75x', viewport: { width: 412, height: 915 }, deviceScaleFactor: 1.75 },
  { name: 'desktop 1350px', viewport: { width: 1350, height: 940 }, deviceScaleFactor: 1 },
  { name: '4K at 1.5x', viewport: { width: 2560, height: 1300 }, deviceScaleFactor: 1.5 },
]) {
  test.describe(`${device.name}`, () => {
    test.use({ viewport: device.viewport, deviceScaleFactor: device.deviceScaleFactor });

    // The works that are not picked keep their large picture in a <template>: nothing hidden is downloaded, except what the
    // street's signs show next (street-lights.spec.ts).
    test('/game/ shows the paper\'s Fig. 1 on the library\'s screen and on its tile, and fetches no picture it does not show', async ({ page }) => {
      const fetched = new Set<string>();
      page.on('request', (request) => { if (request.resourceType() === 'image') fetched.add(request.url()); });
      await page.goto('/game/', { waitUntil: 'networkidle' });
      await scrollThrough(page);
      for (const place of ['#research-highlight .screen__face', '.shelf .tile[data-work="cog-2026-engagement"]']) {
        await expect(page.locator(`${place} img[src*="label-horizon"]`), place).toBeVisible();
      }
      const shown = await page.evaluate(() => [
        ...[...document.images].filter((img) => img.closest('[data-street]') || (img.checkVisibility() && img.clientWidth > 0)).map((img) => img.currentSrc),
        ...[...document.querySelectorAll('body, body *')].flatMap((el) => [...getComputedStyle(el).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]!)),
      ]);
      expect(fetched.size).toBeGreaterThan(5);
      expect([...fetched].filter((url) => !url.startsWith('data:') && !shown.includes(url))).toEqual([]);
    });

    // The largest picture of the first screen is what a visitor waits for: on a slow phone, marking it as urgent brings it
    // about a quarter sooner. A page without a picture there (/data/research/) has nothing to hurry.
    test('the largest picture of the first screen loads first, and what lies below the screen waits', async ({ page }) => {
      const wrong: string[] = [];
      for (const route of [
        '/', '/game/', '/game/projects/', '/game/projects/kickick-park/', '/game/research/', '/game/research/cog-2026-engagement/', '/game/records/', '/game/player-log/',
        '/data/', '/data/projects/', '/data/projects/kickick-park/', '/data/research/cog-2026-engagement/', '/data/records/',
      ]) {
        await page.goto(route, { waitUntil: 'load' });
        const pictures = await page.evaluate(() => [...document.images].filter((img) => img.checkVisibility()).map((img) => {
          const r = img.getBoundingClientRect();
          const seen = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
          return { name: img.currentSrc.split('/').pop()!.split('.')[0]!, seen, below: r.top >= innerHeight, lazy: img.loading === 'lazy', urgent: img.fetchPriority === 'high' };
        }));
        const largest = pictures.reduce((a, b) => (b.seen > a.seen ? b : a));
        expect(largest.seen, `${route}: a picture on the first screen`).toBeGreaterThan(0);
        if (largest.lazy || !largest.urgent) wrong.push(`${route} ${largest.name}: ${largest.lazy ? 'waits until it is near' : 'not marked as urgent'}`);
        for (const p of pictures.filter(({ below, lazy, urgent }) => below && (!lazy || urgent))) wrong.push(`${route} ${p.name}: loaded at once although it is below`);
      }
      expect(wrong).toEqual([]);
    });
  });
}

// A picture's `sizes` names the width it is drawn at in its place; one that says too little gets a small file and is soft.
for (const { deviceScaleFactor, limit } of [{ deviceScaleFactor: 1, limit: 1 }, { deviceScaleFactor: 2, limit: 1.2 }]) {
  test.describe(`pictures of the works at DPR ${deviceScaleFactor}`, () => {
    test.use({ deviceScaleFactor });

    for (const route of ['/game/', '/game/projects/', '/game/projects/youth-startup-location/', '/game/projects/school-zone-blindspots/', '/game/research/', '/data/', '/data/projects/', '/data/projects/school-zone-blindspots/']) {
      test(`${route}: none is drawn more than ${limit}x the file the browser picked while a larger one exists`, async ({ page }) => {
        const soft: string[] = [];
        for (const width of [390, 768, 820, 1068, 1440, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(route, { waitUntil: 'load' });
          const pictures = await drawn(page, ':is(.cover__pic, .tile__pic, .next__pic, .lib__pic, .screen__face, .frame, .fig__pic) img');
          expect(pictures.length, `${width}px`).toBeGreaterThan(0);
          for (const p of pictures) {
            const scale = (p.width * deviceScaleFactor) / p.file;
            if (p.file < p.largest && scale > limit) soft.push(`${width}px ${p.src}: ${Math.round(p.width)}px from a ${p.file}px file, ${scale.toFixed(2)}x`);
          }
        }
        expect(soft).toEqual([]);
      });
    }
  });
}

// A figure has words in it, so its card shows all of it; a photograph fills the frame, cut around the same place on every
// card. Every frame keeps its shape at every width: a card beside it without a picture or with a longer title must not
// stretch it.
for (const [route, frames, shape] of [['/game/', '.shelf .tile__pic', 16 / 9], ['/game/projects/', '#project-grid .cover__pic', 16 / 10]] as const) {
  test(`${route}: the works' pictures: figures whole, photographs filling, every frame of one shape`, async ({ page }) => {
    for (const address of [route, `/en${route}`]) {
      await page.goto(address, { waitUntil: 'load' });
      for (const width of [390, 820, 1068, 1112, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const pictures = await page.locator(frames).filter({ has: page.locator('img') }).evaluateAll((all) => all.map((frame) => {
          const img = frame.querySelector('img')!;
          const { objectFit, objectPosition, objectViewBox } = getComputedStyle(img) as CSSStyleDeclaration & { objectViewBox: string };
          const { width: across, height: tall } = frame.getBoundingClientRect();
          return { name: img.src.split('/').pop()!.split('.')[0]!, look: [objectFit, objectPosition, objectViewBox], shape: across / tall };
        }));
        expect(pictures, `${address} ${width}px: every work but the one without a picture`).toHaveLength(9);
        for (const { name, look, shape: drawn } of pictures) {
          const photo = ['parking-stand-detection', 'risk-heatmap'].includes(name);
          expect(look, `${address} ${name}`).toEqual(photo ? ['cover', '50% 40%', 'none'] : ['contain', '50% 50%', 'none']);
          expect(Math.abs(drawn / shape - 1), `${address} ${width}px ${name}: ${drawn.toFixed(3)} for ${shape.toFixed(3)}`).toBeLessThanOrEqual(0.02);
        }
      }
    }
  });
}

test.describe('research figures', () => {
  test('/game/research/: the paper\'s Fig. 1 is described once; the small pictures beside the papers are decorative', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/research/');
    const alts = await page.locator('img[alt]').evaluateAll((imgs) =>
      imgs.map((img) => img.getAttribute('alt') ?? '').filter((alt) => /Figure 1 of the paper|\uB17C\uBB38 \uADF8\uB9BC 1/.test(alt)),
    );
    expect(alts.length, alts.join(' | ')).toBe(1);
    const thumbs = page.locator('.pub__media img');
    await expect(thumbs).toHaveCount(4); // one per paper
    for (const thumb of await thumbs.all()) await expect(thumb).toHaveAttribute('alt', '');
  });

  test('at 1440px a figure\'s file is at most 1.15x the width it is drawn at', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/research/', { waitUntil: 'load' });
    const figures = await drawn(page, '.interests__fig img');
    expect(figures).toHaveLength(2);
    for (const figure of figures) expect(figure.file / figure.width, JSON.stringify(figure)).toBeLessThanOrEqual(1.15);
  });
});
