import { test, expect, dataPath, openAt, settle } from './helpers';

const SECTIONS = ['education', 'publications', 'projects', 'awards', 'inventory', 'skills', 'documents'];

for (const lang of ['ko', 'en'] as const) {
  const route = dataPath('/records/', lang);

  test(`${route}: the first and only filled button is the résumé in the page’s language; the other two files stand beside it`, async ({ page }) => {
    await openAt(page, route, 1280);
    const files = page.locator('#profile [data-document] a');
    expect(await files.evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual([
      `/cv/seongeun-baek-resume-data-${lang}.pdf`, `/cv/seongeun-baek-resume-data-${lang === 'ko' ? 'en' : 'ko'}.pdf`, '/cv/seongeun-baek-cv-academic.pdf',
    ]);
    await expect(page.locator('main .btn--fill:visible')).toHaveAttribute('href', `/cv/seongeun-baek-resume-data-${lang}.pdf`); // fails when there are two
    // the portrait is never drawn larger than its file (naturalWidth of the img itself follows `sizes`, not the file)
    const [drawn, file] = await page.locator('#profile .frame img').evaluate(async (img) => {
      const source = new Image();
      source.src = (img as HTMLImageElement).currentSrc;
      await source.decode();
      return [img.clientWidth, source.naturalWidth];
    });
    expect(drawn).toBeGreaterThan(200);
    expect(drawn).toBeLessThanOrEqual(file!);
  });

  test(`${route}: the index says how much each section holds and leads to it, below the bar, at 1280 and 375`, async ({ page }) => {
    for (const width of [1280, 375]) {
      await openAt(page, route, width, 800);
      const index = page.locator('main nav[data-section-jump]');
      expect(await index.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual(SECTIONS.map((id) => `#${id}`));
      for (const id of SECTIONS) {
        const link = index.locator(`a[href="#${id}"]`);
        const entries = await page.locator(`#${id} :is([data-education], .rr, .creds li, .tools dl > div, [data-document])`).count();
        expect(entries, id).toBeGreaterThan(0);
        await expect(link.locator('span'), id).toHaveText(String(entries));
        await link.click();
        // the heading comes to stand under the bar, and on a phone under the index, which stays there
        await expect.poll(() => page.locator(`#${id} > h2`).evaluate((h2) => {
          const nav = document.querySelector('main nav[data-section-jump]')!;
          const over = getComputedStyle(nav).position === 'sticky' ? nav : document.querySelector('.data-nav')!;
          const top = h2.getBoundingClientRect().top - over.getBoundingClientRect().bottom;
          return top >= 0 && h2.getBoundingClientRect().bottom <= innerHeight ? 'in view' : `${Math.round(top)}px below what covers the page`;
        }), { message: `${id} @${width}` }).toBe('in view');
        if (width > 375) continue;
        await expect(link, `${id}: the section being read is marked`).toHaveAttribute('aria-current', 'true');
        await expect(index.locator('[aria-current]')).toHaveCount(1);
        const b = (await link.boundingBox())!;
        expect(b.x >= 0 && b.x + b.width <= width, `${id}: its link has come into sight`).toBe(true);
      }
    }
  });

  // One axis from 1152px on: what the room is, who is in it and what the archive holds start on one line, the picture and
  // the headings on another.
  test(`${route}: the lead, the portrait’s label and every entry share one left edge, the portrait and the headings the other`, async ({ page }) => {
    for (const width of [1152, 1280, 1440]) {
      await openAt(page, route, width);
      const left = (selector: string) => page.locator(selector).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
      const [words, heads] = [await left('main :is(.rhead__say, .sitter .label, .archive .sect__in)'), await left('main :is(.sitter .frame, .archive .sect > h2)')];
      expect(words.length, `${width}`).toBe(SECTIONS.length + 2);
      expect(new Set(words).size, `${width}: ${words}`).toBe(1);
      expect(heads.length, `${width}`).toBe(SECTIONS.length + 1);
      expect(new Set(heads).size, `${width}: ${heads}`).toBe(1);
    }
  });
}

// An address broken inside its domain reads as two, and a skill whose links stand lower than its name reads as two rows.
test('records: the e-mail address breaks after its @ only and stays in its column; a skill and its links share the first baseline', async ({ page }) => {
  for (const lang of ['ko', 'en'] as const) {
    await page.goto(dataPath('/records/', lang), { waitUntil: 'networkidle' });
    await settle(page);
    for (const width of [320, 390, 640, 767, 768, 959, 960, 1152, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const found = await page.evaluate(() => {
        const texts = (el: Element) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const nodes: Text[] = [];
          for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n as Text).data.trim() !== '') nodes.push(n as Text);
          return nodes;
        };
        const lineOf = (node: Text, at = 0) => { const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + 1); return range.getClientRects()[0]!; };
        const address = document.querySelector('#profile a[href^="mailto:"]')!;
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
        const rows = [...document.querySelectorAll('#skills dl > div')].map((row) => [texts(row.querySelector('dt')!)[0]!, texts(row.querySelector('dd a')!)[0]!] as const);
        return {
          lines,
          inside: range.getBoundingClientRect().right <= document.querySelector('#profile .label')!.getBoundingClientRect().right + 0.5,
          rows: rows.length,
          // name and link are set in the same size, so equal text boxes are equal baselines
          uneven: rows.filter(([name, link]) => Math.abs(lineOf(name).bottom - lineOf(link).bottom) > 0.5).map(([name]) => name.data.trim()),
          stacked: rows.filter(([name, link]) => lineOf(name).bottom <= lineOf(link).top).length,
        };
      });
      const at = `${dataPath('/records/', lang)} @${width}`;
      expect(found.lines.length, at).toBeLessThanOrEqual(2);
      if (found.lines.length === 2) expect(found.lines[0], at).toMatch(/^[^@]+@$/);
      expect(found.inside, `${at}: the address stays in its column`).toBe(true);
      expect(found.rows, at).toBeGreaterThan(5);
      if (width >= 768) expect(found.uneven, `${at}: skills off their links' baseline`).toEqual([]);
      else expect(found.stacked, `${at}: on a phone each name stands over its links`).toBe(found.rows);
    }
  }
});

for (const lang of ['ko', 'en'] as const) {
  const route = dataPath('/research/', lang);
  test(`${route}: the Academic CV beside the title, three questions with a numbered figure each, the papers by year, the work in progress with its state`, async ({ page }) => {
    await openAt(page, route, 1280);
    const cv = page.locator('.rhead a[href$="seongeun-baek-cv-academic.pdf"]');
    await expect(cv).toHaveCount(1);
    await expect(cv).toBeInViewport();
    const questions = page.locator('#interests [data-interest]');
    await expect(questions).toHaveCount(3);
    for (const [i, question] of (await questions.all()).entries()) {
      await expect(question.locator('h3')).not.toBeEmpty();
      await expect(question.locator('figure figcaption b')).toHaveText(new RegExp(`^\\D+ ?${i + 1}$`));
    }
    const years = (await page.locator('#publications .years > li > h3').allTextContents()).map(Number);
    expect(years.length).toBeGreaterThan(1);
    expect(years).toEqual([...new Set(years)].sort((a, b) => b - a));
    for (const year of await page.locator('#publications .years > li').all()) expect(await year.locator('article.pub').count()).toBeGreaterThan(0);
    const ongoing = page.locator('#in-progress li');
    await expect(ongoing).toHaveCount(1);
    await expect(ongoing.locator('.progress-list__state')).not.toBeEmpty();
  });
}
