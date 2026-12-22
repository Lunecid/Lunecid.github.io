import { test, expect, dataPath, settle } from './helpers';

const HUD_CLASSES = ['read', 'read-sec', 'read-section', 'read-column', 'lh-rows', 'lh-row', 'lh-idx', 'lh-chip', 'lh-chips', 'lh-tag', 'lh-table', 'lh-frame', 'bracket', 'btn', 'cut', 'badge', 'hud-label', 'hud-grid', 'ghost-art'];
const FORBIDDEN_COLOURS = ['rgb(79, 107, 0)', 'rgb(245, 179, 1)', 'rgb(200, 240, 60)']; // accent-deep, gold, lime

for (const route of [dataPath('/records/'), dataPath('/records/', 'en'), dataPath('/research/'), dataPath('/research/', 'en')]) {
  test(`${route}: editorial markup only, and no HUD, gold or green colour on any element of main`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'networkidle' });
    const found = await page.locator('main').evaluate((main, classes) => {
      const hits: string[] = [];
      for (const el of Array.from(main.querySelectorAll('*'))) for (const c of classes) if (el.classList.contains(c)) hits.push(`${el.tagName.toLowerCase()}.${c}`);
      return hits.slice(0, 10);
    }, HUD_CLASSES);
    expect(found).toEqual([]);
    const colours = await page.locator('main').evaluate((main, forbidden) => {
      const hits: string[] = [];
      for (const el of Array.from(main.querySelectorAll('*'))) {
        const s = getComputedStyle(el);
        for (const value of [s.color, s.backgroundColor, s.borderTopColor, s.borderBottomColor, s.fill]) if (forbidden.includes(value)) hits.push(`${el.tagName.toLowerCase()}.${el.className}: ${value}`);
      }
      return hits.slice(0, 10);
    }, FORBIDDEN_COLOURS);
    expect(colours).toEqual([]);
  });
}

// owner 2026-11-28 (named change): the job-fit section left the page, so the last check is that it is not there
test('general records: the page-language data résumé is the one filled button; no job-fit section', async ({ page }) => {
  await page.goto(dataPath('/records/'), { waitUntil: 'networkidle' });
  await expect(page.locator('main .ed-btn--fill')).toHaveCount(1);
  await expect(page.locator('#profile .ed-btn--fill')).toHaveAttribute('href', /seongeun-baek-resume-data-ko\.pdf$/);
  await expect(page.locator('#job-fit')).toHaveCount(0);
});

// owner 2026-12-11 (named change, "블록 없애"): the lab block left both versions; the Academic CV stays under the header
test('general research: no lab block; the Academic CV link under the header', async ({ page }) => {
  await page.goto(dataPath('/research/'), { waitUntil: 'networkidle' });
  await expect(page.locator('#for-labs')).toHaveCount(0);
  await expect(page.locator('.research-cv a[href$="seongeun-baek-cv-academic.pdf"]')).toHaveCount(1);
});

test('DS-7: sidebar sticky ≥ 734, stacked on phones; contents links land below the nav; the résumé is the one filled button', async ({ page }) => {
  for (const [lang, file] of [['ko', 'ko'], ['en', 'en']] as const) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(dataPath('/records/', lang), { waitUntil: 'networkidle' });
    await expect(page.locator('main .ed-btn--fill')).toHaveCount(1);
    await expect(page.locator('#profile .ed-btn--fill')).toHaveAttribute('href', new RegExp(`seongeun-baek-resume-data-${file}\\.pdf$`));
    const side = page.locator('main aside.ed-side');
    await expect(side).toHaveCount(1);
    expect(await side.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
    // the sidebar sits left of the main column; the stats are the three award / publication tiles
    const [sideBox, mainBox] = [await side.boundingBox(), await page.locator('#education').boundingBox()];
    expect(sideBox!.x + sideBox!.width).toBeLessThanOrEqual(mainBox!.x + 1);
    await expect(side.locator('.ed-stat')).toHaveCount(3);
    // each contents number equals the section number its target shows in its rail (the page-wide CSS counter counts
    // the openers in DOM order, so the target's number is its opener's position among them)
    const pairs = await side.locator('.ed-toc a').evaluateAll((links) => {
      const openers = Array.from(document.querySelectorAll('main .ed-rail__n'));
      return links.map((a) => {
        const target = document.querySelector((a as HTMLAnchorElement).hash);
        const n = target?.querySelector('.ed-rail__n');
        return { href: (a as HTMLAnchorElement).hash, toc: a.querySelector('.ed-toc__n')?.textContent ?? '', shown: n ? String(openers.indexOf(n) + 1).padStart(2, '0') : 'none' };
      });
    });
    expect(pairs.map((p) => p.href)).toEqual(['#education', '#publications', '#awards', '#skills', '#documents']);
    for (const p of pairs) expect(p.toc, p.href).toBe(p.shown);
    const navH = await page.locator('.data-nav').evaluate((el) => el.getBoundingClientRect().height);
    for (const href of ['#awards', '#documents']) {
      await side.locator(`.ed-toc a[href="${href}"]`).click();
      await expect.poll(() => page.locator(`${href} .ed-head__title`).evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeGreaterThanOrEqual(Math.floor(navH));
    }
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(dataPath('/records/'), { waitUntil: 'networkidle' });
  const side = page.locator('main aside.ed-side');
  expect(await side.evaluate((el) => getComputedStyle(el).position)).not.toBe('sticky');
  const [sideBox, mainBox] = [await side.boundingBox(), await page.locator('#education').boundingBox()];
  expect(sideBox!.y + sideBox!.height).toBeLessThanOrEqual(mainBox!.y + 1); // stacked: the sidebar above the main column
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

// owner 2026-12-22 (named change): the sidebar's e-mail address broke inside its domain ("…@pusa / n.ac.kr"), and a skill's
// name sat 8 to 10 px higher than its links (44 px tall boxes) in the skills table.
test('records: the sidebar\'s e-mail address breaks after its @ only, inside the box; a skill and its links share the first baseline', async ({ page }) => {
  for (const lang of ['ko', 'en'] as const) {
    await page.goto(dataPath('/records/', lang), { waitUntil: 'networkidle' });
    await settle(page);
    for (const width of [320, 390, 734, 768, 820, 1067, 1068, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const found = await page.evaluate(() => {
        const texts = (el: Element) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const nodes: Text[] = [];
          for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n as Text).data.trim() !== '') nodes.push(n as Text);
          return nodes;
        };
        const lineOf = (node: Text, at = 0) => { const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + 1); return range.getClientRects()[0]!; };
        const side = document.querySelector('main .ed-side')!;
        const address = document.querySelector('main .ed-side__links a[href^="mailto:"]')!;
        const lines: string[] = [];
        let last = NaN;
        for (const node of texts(address)) for (let i = 0; i < node.data.length; i += 1) {
          const { top } = lineOf(node, i);
          if (Math.abs(top - last) < 4) lines[lines.length - 1] += node.data[i]!;
          else lines.push(node.data[i]!);
          last = top;
        }
        const range = document.createRange();
        range.selectNodeContents(address);
        return {
          lines,
          inside: range.getBoundingClientRect().right <= side.getBoundingClientRect().right - parseFloat(getComputedStyle(side).paddingRight) + 0.5,
          // name and link are set in the same size, so equal text boxes are equal baselines
          uneven: [...document.querySelectorAll('main .skills-ed tbody tr')].filter((row) => row.querySelector('td a')).flatMap((row) => {
            const [name, link] = [texts(row.querySelector('th')!)[0]!, texts(row.querySelector('td a')!)[0]!];
            return Math.abs(lineOf(name).bottom - lineOf(link).bottom) > 0.5 ? [name.data.trim()] : [];
          }),
        };
      });
      const at = `${dataPath('/records/', lang)} @${width}`;
      expect(found.lines.length, at).toBeLessThanOrEqual(2);
      if (found.lines.length === 2) expect(found.lines[0], at).toMatch(/^[^@]+@$/);
      expect(found.inside, `${at}: the address stays in the sidebar`).toBe(true);
      expect(found.uneven, `${at}: skills off their links' baseline`).toEqual([]);
    }
  }
});

// DS-8: the research index in the v5 frame — folios after the head and between the sections, a rail per section
// (GR: the growth infographic is the first section),
// the interests as plain cards, the ongoing work as 진행 중 bands (status on yellow paint, text cell beside it).
for (const lang of ['ko', 'en'] as const) {
  // owner 2026-12-11 (named): four sections since the lab block left (folios and rails 5 → 4)
  test(`DS-8 ${lang}: /data/research/ — folios between the sections, four rails, interest cards, 진행 중 bands on paint`, async ({ page }) => {
    await page.goto(dataPath('/research/', lang), { waitUntil: 'networkidle' });
    await expect(page.locator('main .ed-folio')).toHaveCount(4);
    await expect(page.locator('footer .ed-folio')).toHaveCount(1);
    await expect(page.locator('main .ed-rail')).toHaveCount(4);
    for (const id of ['growth', 'interests', 'publications', 'in-progress']) {
      // each section follows a folio (the first one closes the page head)
      const prev = await page.locator(`#${id}`).evaluate((el) => el.previousElementSibling?.querySelector('.ed-folio') !== null || el.previousElementSibling?.classList.contains('ed-folio'));
      expect(prev, `#${id} follows a folio`).toBe(true);
    }
    const cards = page.locator('#interests .ed-icard');
    await expect(cards).toHaveCount(3);
    const bands = page.locator('#in-progress .ed-now--row');
    // owner 2026-12-10 (named): two bands (journal extension, M.S. thesis); the planned PUBG study left the list when its
    // paper was accepted at ACM SAC 2027. owner 2026-12-20 (named change): one band (the journal extension); the M.S.
    // thesis was approved and moved to the publication list
    await expect(bands).toHaveCount(1);
    for (const label of await page.locator('#in-progress .ed-now__label').all()) {
      const bg = await label.evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(bg, 'the status sits on the yellow brush tile').toMatch(/paint-yv/);
      expect(await label.getAttribute('data-paint-text')).toBe('');
    }
    await expect(page.locator('main [data-serif]')).toHaveCount(0);
  });
}
