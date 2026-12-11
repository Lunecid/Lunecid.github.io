// Batch 5 pins in a real browser: the light HUD reading areas (P1-9), case-study figures in one reading column (P1-7),
// cartridge labels and stickers (P1-6, P2-23), the records head (P2-19) and the re-cropped photo (P2-22).
// P1-11 / P2-18 (the job-fit cards and table) left with the table: owner 2026-11-28.
import { test, expect, box, openAt, builtRoutes } from './helpers';

test.describe('P1-9: the reading bands are light HUD, not rounded card grids', () => {
  for (const route of ['/game/research/', '/game/records/', '/en/game/records/', '/game/projects/', '/game/player-log/']) {
    test(`${route}: no rounded boxes in the light bands`, async ({ page }) => {
      await openAt(page, route, 1440);
      const rounded = await page.evaluate(() => {
        const found: string[] = [];
        for (const el of Array.from(document.querySelectorAll('main .read *, main .read-section *, main .read-sec *'))) {
          const s = getComputedStyle(el);
          if (parseFloat(s.borderTopLeftRadius) > 0 || parseFloat(s.borderBottomRightRadius) > 0) {
            found.push(`${el.tagName.toLowerCase()}.${Array.from(el.classList).join('.')}`);
          }
        }
        return [...new Set(found)];
      });
      // The player log's game-achievement showcases wear their game's skin from the owner-confirmed reference board
      // (2026-10-04): the TFT rank ring and the Hearthstone wood frame and leather inset are round there. Only these.
      const skins = route === '/game/player-log/' ? ['span.plate__ring', 'article.hsq', 'div.hsq__inner'] : [];
      expect(skins.filter((s) => !rounded.includes(s)), 'the skin exemptions still name real elements').toEqual([]);
      expect(rounded.filter((s) => !skins.includes(s))).toEqual([]);
    });
  }

  // owner review 2026-11-28: at 1440 "v2026.09.1" wrapped to two lines in its 76px column and each title started where its
  // row's tag ended (사이트 vs 연구: 11px apart)
  for (const route of ['/game/', '/en/game/']) {
    test(`${route}: PATCH NOTES versions stay on one line and every title starts at the same x (734, 1440)`, async ({ page }) => {
      for (const width of [734, 1440]) {
        await openAt(page, route, width);
        const rows = await page.locator('#patch-notes .pn__item').evaluateAll((items) => items.map((li) => {
          const ver = li.querySelector('.pn__ver')!;
          const lh = parseFloat(getComputedStyle(ver).lineHeight);
          return { verLines: Math.round(ver.getBoundingClientRect().height / lh), titleX: Math.round(li.querySelector('.pn__title')!.getBoundingClientRect().left), tagFits: li.querySelector('.pn__tag')!.scrollWidth <= li.querySelector('.pn__tag')!.clientWidth };
        }));
        expect(rows.length, `${route} @${width}`).toBeGreaterThan(1);
        for (const r of rows) expect(r.verLines, `${route} @${width}`).toBe(1);
        expect(new Set(rows.map((r) => r.titleX)).size, `${route} @${width} title x`).toBe(1);
        expect(rows.every((r) => r.tagFits), `${route} @${width} tag fits`).toBe(true);
      }
    });
  }

  test('/game/: PATCH NOTES is a dark band; ▶ shows on hover; one link per row; the research highlight shows the AUC chart', async ({ page }) => {
    await openAt(page, '/game/', 1440);
    const pn = page.locator('#patch-notes');
    expect(await pn.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(11, 11, 12)'); // --hud-bg (named change GP-1: the game palette's page black)
    const row = pn.locator('.pn__item').first();
    const ptr = row.locator('.pn__ptr');
    expect(await ptr.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
    await row.hover();
    await expect.poll(() => ptr.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    for (const item of await pn.locator('.pn__item').all()) expect(await item.locator('a').count()).toBeLessThanOrEqual(1);
    await expect(pn.locator('.pn__ver').first()).toHaveText(/^v\d{4}\.\d{2}(\.\d+)?$/);
    const rh = page.locator('#research-highlight');
    await expect(rh.locator('img')).toHaveCount(0);
    await expect(rh.locator('.chart__scroll--wide svg')).toBeVisible();
  });
});

test.describe('P1-7: case-study figures in one reading column, after the paragraph that cites them', () => {
  test('school-zone at 1440: each figure right after the block citing it, centred on the column, 760px; one left edge', async ({ page }) => {
    await openAt(page, '/game/projects/school-zone-blindspots/', 1440);
    const figures = page.locator('.prose.read > .figure--inline');
    expect(await figures.count()).toBe(4);
    const pairs = await figures.evaluateAll((els) =>
      els.map((el) => {
        let prev = el.previousElementSibling;
        while (prev && prev.classList.contains('figure--inline')) prev = prev.previousElementSibling;
        return { num: el.querySelector('.figure__num')?.textContent ?? '', prev: prev?.textContent ?? '' };
      }),
    );
    for (const { num, prev } of pairs) expect(prev, `${num} follows the block that cites it`).toContain(num);
    const p = await box(page.locator('.prose.read > p').first());
    for (const fig of await figures.all()) {
      const f = await box(fig);
      expect(f.width).toBeCloseTo(760, 0);
      expect(f.x + f.width / 2, 'centred on the reading column').toBeCloseTo(p.x + p.width / 2, 0);
    }
    await expect(page.locator('#figures')).toHaveCount(0); // every figure is inline
    // F-040 / decision 9 (b): at ≥1068 the audience band breaks out beyond the reading column.
    const audience = await box(page.locator('.audience'));
    expect(audience.x + audience.width / 2, 'audience centred on the reading column').toBeCloseTo(p.x + p.width / 2, 0);
    expect(audience.width, 'audience wider than the prose column').toBeGreaterThan(p.width);
    const pageBox = await box(page.locator('.pd.container, .container.container--hud').first());
    expect(audience.x, 'audience stays inside the page container').toBeGreaterThanOrEqual(pageBox.x - 0.5);
    expect(audience.x + audience.width, 'audience stays inside the page container').toBeLessThanOrEqual(pageBox.x + pageBox.width + 0.5);
    for (const selector of ['#links .sec-head', '#links .plinks__list']) {
      expect((await box(page.locator(selector))).x, `${selector} shares the prose's left edge`).toBeCloseTo(p.x, 0);
    }
  });

  test('school-zone below 1068: audience shares the prose\'s left edge', async ({ page }) => {
    await openAt(page, '/game/projects/school-zone-blindspots/', 1024);
    const p = await box(page.locator('.prose.read > p').first());
    expect((await box(page.locator('#for-game-teams'))).x, '#for-game-teams shares the prose\'s left edge').toBeCloseTo(p.x, 0);
  });

  for (const route of ['/game/projects/youth-startup-location/', '/en/game/projects/youth-startup-location/']) {
    test(`fix round 1 ${route}: the cover that is figure 1 is shown once, numbered and captioned in PROJECT DETAILS`, async ({ page }) => {
      await openAt(page, route, 1440);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const heatmaps = await page.locator('main img').evaluateAll((imgs) =>
        imgs.filter((img) => (img as HTMLImageElement).currentSrc.includes('cluster-zscore-heatmap')).length,
      );
      expect(heatmaps).toBe(1);
      await expect(page.locator('.figure--inline')).toHaveCount(0);
      await expect(page.locator('#figures')).toHaveCount(0);
      await expect(page.locator('.pd__figcap-tag')).toHaveText('FIG');
      await expect(page.locator('.pd__figcap-text')).toContainText(route.startsWith('/en/') ? 'Figure 1' : '그림 1');
      await expect(page.locator('.prose.read')).toContainText(route.startsWith('/en/') ? '(Figure 1)' : '(그림 1)');
    });
  }
});

test.describe('P1-6 / P2-23: cartridge labels and stickers', () => {
  for (const [route, width] of [['/game/projects/', 375], ['/game/projects/', 1440], ['/en/game/projects/', 375], ['/en/game/projects/', 1440], ['/en/game/', 768]] as const) {
    test(`${route} ${width}px: every label has a real figure or a filled plate; stickers stay on the band, inside the card`, async ({ page }) => {
      await openAt(page, route, width);
      for (const label of await page.locator('.cart__label').all()) {
        const hasImg = (await label.locator('img.cart__img').count()) > 0;
        const hasChart = (await label.locator('.auc-label').count()) > 0;
        if (!hasImg && !hasChart) await expect(label.locator('.cart__plate-id')).not.toBeEmpty();
      }
      for (const cart of await page.locator('.cart').all()) {
        const sticker = cart.locator('.cart__sticker');
        if ((await sticker.count()) === 0) continue;
        // Named change (GP-7): on the game palette the 28px sticker band sits on the image's <picture> (so the media
        // frame is the image alone and can lean); the chart label keeps it on itself.
        const [s, c, img] = await Promise.all([box(sticker), box(cart), cart.locator('img.cart__img, .cart__chart').first().evaluate((el) => {
          const band = el.matches('img') && el.parentElement?.tagName === 'PICTURE' ? el.parentElement : el;
          const r = band.getBoundingClientRect();
          return { top: r.top + window.scrollY, pad: parseFloat(getComputedStyle(band).paddingTop) };
        })]);
        // P2-23: the English award words stay inside the card (ORAL and the Korean stickers keep the mockup's 4px overhang)
        if (route.startsWith('/en/') && (await sticker.getAttribute('class'))?.includes('--award')) {
          expect(s.x + s.width, 'the English award sticker stays inside the card').toBeLessThanOrEqual(c.x + c.width + 1);
          expect(await sticker.evaluate((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().height > 30), 'two lines').toBe(true);
        }
        expect(img.pad).toBeGreaterThanOrEqual(28);
        // the sticker's (rotated) box ends within the band above the figure, give or take its tilt
        expect(s.y + s.height).toBeLessThanOrEqual(img.top + img.pad + 6);
      }
    });
  }

  test('the chart labels (CoG and SAC paper Fig. 1, LG Aimers pipeline, KBO chart, youth start-up) are drawn whole (contain), never cropped', async ({ page }) => {
    await openAt(page, '/game/projects/', 1440);
    const imgs = page.locator('img.cart__img--contain');
    const fits = await imgs.evaluateAll((els) => els.map((el) => getComputedStyle(el).objectFit));
    // owner 2026-10-08: + KBO and LG Aimers (fit: contain); owner 2026-12-10: + the ACM SAC 2027 paper's Fig. 1
    expect(fits).toEqual(['contain', 'contain', 'contain', 'contain', 'contain']);
    const srcs = await imgs.evaluateAll((els) => els.map((el) => (el as HTMLImageElement).currentSrc));
    for (const name of ['label-horizon', 'running-example', 'ensemble-pipeline', 'slump-attendance', 'cluster-zscore-heatmap']) {
      expect(srcs.some((src) => src.includes(name)), name).toBe(true);
    }
  });

  // Owner decision 2026-10-05: Fig. 1 is the cover (reverses F-045). The CoG label on home and /projects/ is the paper's
  // Fig. 1 (label-horizon), shown whole as a contained cover; the inline AUC chart is gone from the card (P1-8).
  for (const [route, width] of [['/game/', 320], ['/game/', 375], ['/en/game/', 768], ['/game/', 1068], ['/game/projects/', 1440], ['/en/game/projects/', 1920]] as const) {
    test(`${route} ${width}px: the CoG label is the paper Fig. 1: one visible image, whole in its label, no inline chart`, async ({ page }) => {
      await openAt(page, route, width);
      const cart = page.locator('.cart--wide').first();
      const img = cart.locator('img.cart__img').filter({ visible: true });
      await expect(img).toHaveCount(1);
      await expect(img).toHaveAttribute('src', /label-horizon/);
      await expect(cart.locator('.auc-label svg')).toHaveCount(0);
      const [i, label] = await Promise.all([box(img), box(cart.locator('.cart__label'))]);
      expect(i.x).toBeGreaterThanOrEqual(label.x - 0.5);
      expect(i.y).toBeGreaterThanOrEqual(label.y - 0.5);
      expect(i.x + i.width).toBeLessThanOrEqual(label.x + label.width + 0.5);
      expect(i.y + i.height).toBeLessThanOrEqual(label.y + label.height + 0.5);
      // the figure is loaded and drawn whole (contain), not cropped
      expect(await img.evaluate((el) => (el as HTMLImageElement).naturalWidth > 0 && getComputedStyle(el).objectFit === 'contain')).toBe(true);
      // Fig. 1 is a diagram with text: the srcset candidate the browser picked is never upscaled into the label
      const fill = await img.evaluate((el) => {
        const im = el as HTMLImageElement;
        const cs = getComputedStyle(im);
        const inner = im.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const innerH = im.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        const drawn = Math.min(inner, innerH * (im.naturalWidth / im.naturalHeight)); // contain: the width actually drawn
        return { natural: im.naturalWidth, needed: drawn * devicePixelRatio };
      });
      expect(fill.natural).toBeGreaterThanOrEqual(Math.floor(fill.needed));
    });
  }
});

test.describe('P2-19 / P2-22: the records head and the photo', () => {
  test('375px: the photo (96–120px) sits beside the greeting; the three PDFs and the in-page bar follow', async ({ page }) => {
    await openAt(page, '/game/records/', 375, 812);
    const [photo, hello] = await Promise.all([box(page.locator('.rhead__photo')), box(page.locator('#profile-title'))]);
    expect(photo.width).toBeGreaterThanOrEqual(96);
    expect(photo.width).toBeLessThanOrEqual(120);
    expect(hello.x).toBeGreaterThan(photo.x + photo.width);
    await expect(page.locator('#profile .doc-btns a')).toHaveCount(3);
    await expect(page.locator('#profile .rnav__link')).toHaveText(['학력', '논문', '수상', '기술', 'PDF']); // owner 2026-11-28: the job-fit jump left with its table
    // the head repeats no education list (BACKGROUND below is the only one)
    await expect(page.locator('#profile')).not.toContainText('나노메카트로닉스');
    expect(await page.locator('.rhead__photo').evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('1px');
  });

  // Fix round 1: the PDF buttons' "PDF" affix had opacity .85 (≈4.39:1). axe cannot see the cut-corner buttons' fill
  // (it is drawn on ::before/::after), so the contrast is computed here: the text colour, with every ancestor's opacity,
  // blended over the fill layer, against WCAG AA 4.5:1.
  for (const route of ['/game/records/', '/en/game/records/']) {
    test(`${route}: every text in the PDF buttons meets AA contrast against the button's own fill`, async ({ page }) => {
      await openAt(page, route, 1440);
      const ratios = await page.locator('#profile .doc-btns a, #documents .doc-btns a').evaluateAll((buttons) => {
        const rgb = (c: string): number[] => (c.match(/[\d.]+/g) ?? []).map(Number);
        const lum = ([r, g, b]: number[]): number => {
          const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * ch(r!) + 0.7152 * ch(g!) + 0.0722 * ch(b!);
        };
        const out: { text: string; ratio: number; size: number }[] = [];
        for (const btn of buttons) {
          const line = btn.classList.contains('cut--line');
          const fill = rgb(getComputedStyle(btn, line ? '::after' : '::before').backgroundColor);
          for (const el of [btn, ...Array.from(btn.querySelectorAll('span'))]) {
            const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim() !== '');
            if (!own) continue;
            let alpha = 1;
            for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) alpha *= parseFloat(getComputedStyle(p).opacity);
            const [r, g, b, a = 1] = rgb(getComputedStyle(el).color);
            const k = a * alpha;
            const fg = [r! * k + fill[0]! * (1 - k), g! * k + fill[1]! * (1 - k), b! * k + fill[2]! * (1 - k)];
            const [hi, lo] = [lum(fg), lum(fill)].sort((x, y) => y - x);
            out.push({ text: el.textContent!.trim(), ratio: (hi! + 0.05) / (lo! + 0.05), size: parseFloat(getComputedStyle(el).fontSize) });
          }
        }
        return out;
      });
      expect(ratios.length).toBeGreaterThanOrEqual(6);
      for (const { text, ratio, size } of ratios) {
        expect(ratio, `"${text}" ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
        expect(size, `"${text}" size`).toBeGreaterThanOrEqual(13);
      }
    });
  }

  test('the re-cropped photo file: 354×472, framed with a hairline on the home profile', async ({ page }) => {
    await openAt(page, '/game/', 1440);
    const photo = page.locator('img.hello__photo');
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    expect(await photo.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeLessThanOrEqual(354);
    expect(await photo.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('1px');
  });
});

// GP-5 (game palette v4): the chart highlight is data, so it takes the second highlight (cyan on dark, deep cyan inside a
// white panel), never the link colour; the cartridge card draws one focus ring; no lime, gold or olive is left.
test.describe('GP-5: charts and components in the new roles', () => {
  const lum = (rgb: string): number => {
    const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number).map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
  test('GP-5 /game/: the AUC highlight is cyan on dark (hud tone) and #006F80 inside the paper panel; ≥ 3:1 against its ground', async ({ page }) => {
    for (const [route, scope, expected] of [
      ['/game/', '.rh .paper', 'rgb(0, 111, 128)'],
      ['/game/research/', 'main', 'rgb(0, 229, 255)'],
    ] as const) {
      await openAt(page, route, 1280);
      const marks = await page.locator(`${scope} .chart`).first().evaluate((chart) => {
        let n: Element | null = chart;
        let ground = 'rgb(255, 255, 255)';
        while (n) {
          const bg = getComputedStyle(n).backgroundColor;
          if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') { ground = bg; break; }
          n = n.parentElement;
        }
        const dot = chart.querySelector('.chart__dot--hl')!;
        const ring = chart.querySelector('.chart__ring')!;
        return { dot: getComputedStyle(dot).fill, ring: getComputedStyle(ring).stroke, ground };
      });
      expect(marks.dot, route).toBe(expected);
      expect(marks.ring, route).toBe(expected);
      expect(ratio(marks.dot, marks.ground), `${route} dot on ${marks.ground}`).toBeGreaterThanOrEqual(3);
    }
  });

  test('GP-5: the cartridge title shows one focus ring (the card), not two', async ({ page }) => {
    await openAt(page, '/game/', 1280);
    await page.keyboard.press('Tab');
    const link = page.locator('.cart__link').first();
    await link.evaluate((el) => (el as HTMLElement).focus());
    const rings = await link.evaluate((el) => ({
      self: getComputedStyle(el).outlineStyle,
      card: `${getComputedStyle(el, '::after').outlineStyle} ${getComputedStyle(el, '::after').outlineColor}`,
    }));
    expect(rings.self).toBe('none');
    expect(rings.card).toBe('solid rgb(255, 230, 0)');
  });

  test('GP-5: no computed colour on any game route equals lime, gold or olive', async ({ page }) => {
    const bad = ['rgb(200, 240, 60)', 'rgb(245, 179, 1)', 'rgb(79, 107, 0)', 'rgb(138, 90, 0)'];
    const hits: string[] = [];
    for (const route of builtRoutes({ variant: 'game' })) {
      await openAt(page, route, 1280);
      hits.push(...(await page.evaluate(([b, r]) => {
        const out: string[] = [];
        const props = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
          'outline-color', 'text-decoration-color', 'fill', 'stroke', 'background-image', 'box-shadow', 'text-shadow'];
        for (const el of [document.documentElement, ...Array.from(document.body.querySelectorAll('*'))]) {
          for (const pseudo of [null, '::before', '::after']) {
            const s = getComputedStyle(el, pseudo);
            for (const p of props) { const v = s.getPropertyValue(p); for (const c of b) if (v.includes(c)) out.push(`${r} ${el.tagName}.${el.getAttribute('class') ?? ''}${pseudo ?? ''} ${p} ${c}`); }
          }
        }
        return out;
      }, [bad, route] as const)));
    }
    expect(hits.slice(0, 20)).toEqual([]);
  });
});
