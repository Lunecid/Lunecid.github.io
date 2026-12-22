import type { Page } from '@playwright/test';
import { test, expect } from './helpers';

// Batch 2 (DIAGNOSIS P2-39): LCP images load eagerly with high priority, everything below the fold stays lazy.
// Owner decision 2026-10-05: Fig. 1 is the cover (reverses F-045). The CoG cartridge on / shows the paper's Fig. 1
// (label-horizon) as its cover instead of the inline AUC chart; the research highlight keeps its inline AUC chart, so no
// research figure other than label-horizon (e.g. the kill-gap KDE of the /research/ interest row) is fetched on / at any
// size.

async function scrollThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  });
  await page.waitForLoadState('networkidle');
}

for (const device of [
  { name: 'phone 412px at 1.75x', viewport: { width: 412, height: 915 }, deviceScaleFactor: 1.75 },
  { name: 'desktop 1350px', viewport: { width: 1350, height: 940 }, deviceScaleFactor: 1 },
  { name: '4K at 1.5x', viewport: { width: 2560, height: 1300 }, deviceScaleFactor: 1.5 },
]) {
  test.describe(`${device.name}`, () => {
    test.use({ viewport: device.viewport, deviceScaleFactor: device.deviceScaleFactor });

    test('/game/ shows the paper Fig. 1 as the CoG cartridge cover: no other research figure image is fetched', async ({ page }) => {
      const urls: string[] = [];
      page.on('request', (request) => {
        const figure = /\/_astro\/(label-horizon|kill-gap-kde)\./.exec(request.url());
        if (figure && figure[1] !== 'label-horizon') urls.push(request.url());
      });
      await page.goto('/game/', { waitUntil: 'networkidle' });
      await scrollThrough(page);
      expect(urls, urls.join('\n')).toEqual([]);
      // one visible cover img whose src is Fig. 1, in a CoG cartridge that holds no inline .auc-label svg
      await expect(page.locator('#featured-projects .cart--wide:not(:has(.auc-label svg)) img[src*="label-horizon"]').filter({ visible: true })).toHaveCount(1);
    });
  });
}

test('LCP images are eager with fetchpriority high; the other cartridges stay lazy', async ({ page }) => {
  await page.goto('/game/projects/');
  const carts = page.locator('.cart__img');
  expect(await carts.count()).toBeGreaterThan(2);
  await expect(carts.first()).toHaveAttribute('loading', 'eager');
  await expect(carts.first()).toHaveAttribute('fetchpriority', 'high');
  for (const img of (await carts.all()).slice(1)) await expect(img).toHaveAttribute('loading', 'lazy');

  await page.goto('/game/records/');
  await expect(page.locator('img.rhead__photo')).toHaveAttribute('fetchpriority', 'high'); // the short records head (P2-19)
  await expect(page.locator('img.rhead__photo')).toHaveAttribute('loading', 'eager');

  await page.goto('/game/');
  await expect(page.locator('img.hello__photo')).toHaveAttribute('loading', 'lazy'); // bottom of the home page

  await page.goto('/game/player-log/');
  await expect(page.locator('.mcard__photo img')).toHaveAttribute('loading', 'eager');
});

// A card's `sizes` names the width its picture is drawn at in that place (src/lib/images.ts): the narrow home cards are as
// tall as the wide one, the last two cards of /projects/ take two columns, the next-project card has its own column.
for (const { deviceScaleFactor, limit } of [{ deviceScaleFactor: 1, limit: 1 }, { deviceScaleFactor: 2, limit: 1.2 }]) {
  test.describe(`game card pictures at DPR ${deviceScaleFactor}`, () => {
    test.use({ deviceScaleFactor });

    test(`none is drawn more than ${limit}x the file the browser picked while a larger one exists`, async ({ page }) => {
      test.slow();
      for (const route of ['/game/', '/game/projects/', '/game/projects/youth-startup-location/', '/game/projects/school-zone-blindspots/']) {
        for (const width of [390, 820, 1068, 1440, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(route, { waitUntil: 'load' });
          const pictures = await page.locator('.cart__img').evaluateAll((imgs) =>
            Promise.all((imgs as HTMLImageElement[]).map(async (img) => {
              img.loading = 'eager';
              await img.decode();
              const file = new Image(); // naturalWidth of an <img srcset> is corrected by its density; the file's own is not
              file.src = img.currentSrc;
              await file.decode();
              const ratio = file.naturalWidth / file.naturalHeight;
              const { clientWidth: w, clientHeight: h } = img;
              const drawn = getComputedStyle(img).objectFit === 'cover' ? Math.max(w, h * ratio) : Math.min(w, h * ratio);
              const largest = Math.max(...[...img.srcset.matchAll(/ (\d+)w/g)].map((m) => Number(m[1])));
              return { file: file.naturalWidth, largest, scale: (drawn * devicePixelRatio) / file.naturalWidth, src: img.currentSrc };
            })),
          );
          expect(pictures.length, route).toBeGreaterThan(0);
          for (const p of pictures) if (p.file < p.largest) expect(p.scale, `${route} ${width}px ${p.src}`).toBeLessThanOrEqual(limit);
        }
      }
    });
  });
}

// The scooter project's detection photo has labels drawn into it. Every game card crops the photo to its own box, so a
// label is shown whole or left out, never cut.
test('the labels drawn into the scooter photo are whole or out of the picture on every game card', async ({ page }) => {
  const source = { width: 762, height: 711 };
  const labels = { 'stand 0.85': [316, 133, 488, 152], 'stand 0.96': [351, 180, 522, 199], 'parking 0.89': [17, 344, 218, 366] }; // left, top, right, bottom
  for (const route of ['/game/', '/game/projects/', '/game/projects/school-zone-blindspots/']) {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(route, { waitUntil: 'load' });
    const photo = page.locator('.cart__img[src*="parking-stand-detection"]');
    await expect(photo).toHaveCount(1);
    for (const width of [390, 820, 1068, 1440, 1600, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const cut = await photo.evaluate((img, { source, labels }) => {
        const css = getComputedStyle(img);
        const [px, py] = css.objectPosition.split(' ').map((v) => parseFloat(v) / 100) as [number, number];
        const left = (Number(/([\d.]+)%\)$/.exec(css.getPropertyValue('object-view-box'))?.[1] ?? 0) / 100) * source.width;
        const scale = Math.max(img.clientWidth / (source.width - left), img.clientHeight / source.height);
        const [w, h] = [img.clientWidth / scale, img.clientHeight / scale];
        const [x, y] = [left + (source.width - left - w) * px, (source.height - h) * py];
        return Object.entries(labels)
          .filter(([, [l, t, r, b]]) => {
            const whole = l! >= x && r! <= x + w && t! >= y && b! <= y + h;
            const out = r! <= x || l! >= x + w || b! <= y || t! >= y + h;
            return !whole && !out;
          })
          .map(([name]) => name);
      }, { source, labels });
      expect(cut, `${route} ${width}px`).toEqual([]);
    }
  }
});

// N06 code parts: duplicate alt cleared; caption inset; srcset ladders near 1x slot.
test.describe('N06: research figures code parts (F-057, F-066, F-081)', () => {
  test('/game/research/: Fig. 1 alt appears once (pub thumb is decorative)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/research/');
    const alts = await page.locator('img[alt]').evaluateAll((imgs) =>
      imgs
        .map((img) => img.getAttribute('alt') ?? '')
        .filter((a) => /Figure 1 of the paper|\uB17C\uBB38 \uADF8\uB9BC 1/.test(a)),
    );
    // Publication thumb is alt=""; the interest-row label-horizon keeps the long alt once.
    expect(alts.length, alts.join(' | ')).toBe(1);
    // one thumb per paper (two since the ACM SAC 2027 paper, owner 2026-12-10; four since the Database Research paper
    // and the M.S. thesis, owner 2026-12-20, named change), each decorative
    const thumbs = page.locator('.pub__media img');
    await expect(thumbs).toHaveCount(4);
    for (const thumb of await thumbs.all()) await expect(thumb).toHaveAttribute('alt', '');
  });

  test('at 375 chart caption starts 12px inside the frame', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/game/research/');
    const report = await page.evaluate(() => {
      const fig = document.querySelector('.interests__fig--chart');
      const cap = fig?.querySelector('.chart__caption');
      if (!fig || !cap) return { ok: false, reason: 'missing' };
      const fr = fig.getBoundingClientRect();
      const text = cap.querySelector('.chart__caption-text') ?? cap;
      const cr = text.getBoundingClientRect();
      const inset = Math.round(cr.left - fr.left);
      return { ok: inset >= 11 && inset <= 14, inset };
    });
    expect(report.ok, JSON.stringify(report)).toBe(true);
  });

  test('at 1440 DPR1 figure currentSrc natural width / slot <= 1.15', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/game/research/', { waitUntil: 'networkidle' });
    const report = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll('.interests__fig img')] as HTMLImageElement[];
      await Promise.all(
        imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = () => r(null); }))),
      );
      return imgs.map((img) => {
        const slot = img.getBoundingClientRect().width;
        const natural = img.naturalWidth;
        return { slot, natural, ratio: slot > 0 ? natural / slot : 0, src: img.currentSrc };
      });
    });
    for (const row of report) {
      expect(row.ratio, JSON.stringify(row)).toBeLessThanOrEqual(1.15);
    }
  });
});
