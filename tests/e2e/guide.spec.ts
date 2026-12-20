import { test, expect, dataPath, gamePath, settle } from './helpers';
import { ui } from '../../src/i18n/ui';

// Owner 2026-11-28 ("게임 포트폴리오는 Game UI UX, 일반 포트폴리오는 미술관 소개서 같은 느낌"; the skeleton stays):
// the general version's label block is a guide plate (what the page shows, counted from the site's data), each work
// card carries a wall-label line and a case study's label block is the work's wall label; the game home's player card
// is a status window with the owner's ranked tiers. Every count here is checked against the pages themselves.
const LANGS = ['ko', 'en'] as const;
const plateOf = (page: import('@playwright/test').Page) => page.locator('main .ed-tblock__meta li').allTextContents();
const UPDATED = { ko: /^마지막 업데이트 \d{4}\.\d{2}\.\d{2}$/, en: /^Last updated [A-Z][a-z]{2} \d{1,2}, \d{4}$/ };
const WORDS = {
  ko: { works: (n: number) => `작업 ${n}점`, awards: (n: number) => `수상 ${n}회`, papers: (n: number) => `논문 ${n}편`, theses: (n: number) => `학위논문 ${n}편`, education: (n: number) => `학력 ${n}건`, documents: (n: number) => `문서 ${n}종` },
  en: { works: (n: number) => `Works ${n}`, awards: (n: number) => `Awards ${n}`, papers: (n: number) => `Papers ${n}`, theses: (n: number) => `Theses ${n}`, education: (n: number) => `Education ${n}`, documents: (n: number) => `Documents ${n}` },
};

test.describe('general version: guide plates', () => {
  for (const lang of LANGS) {
    test(`${lang}: the projects plate counts the cards below it and spans their years; each card has one wall-label line`, async ({ page }) => {
      await page.goto(dataPath('/projects/', lang), { waitUntil: 'networkidle' });
      const cards = page.locator('#project-list li.ed-card');
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      const plate = await plateOf(page);
      expect(plate).toHaveLength(3);
      expect(plate[0]).toBe(WORDS[lang].works(count));
      expect(plate[2]).toMatch(UPDATED[lang]);
      const credits = await cards.locator('.ed-card__credit').allTextContents();
      expect(credits).toHaveLength(count);
      // a project's line starts with its year(s); a paper's with its venue (whose short name carries the year): IEEE CoG,
      // and since 2026-12-10 ACM SAC
      for (const credit of credits) expect(credit).toMatch(/^(\d{4}(–\d{4})?\s·\s\S|(IEEE\sCoG|ACM\sSAC)\s\d{4}\s·\s\S)/);
      const years = credits.flatMap((credit) => [...credit.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1])));
      expect(plate[1]).toBe(`${Math.min(...years)} — ${Math.max(...years)}`);
      // the line sits between the title and the tags, inside the card
      const order = await cards.first().evaluate((card) => ['.ed-card__title', '.ed-card__credit', '.ed-card__tags'].map((s) => card.querySelector(s)?.getBoundingClientRect().top ?? -1));
      expect(order[0]).toBeGreaterThanOrEqual(0);
      expect(order[1]).toBeGreaterThan(order[0]!);
      expect(order[2]).toBeGreaterThan(order[1]!);
    });

    test(`${lang}: the home plate gives the years, the works of the projects page and the awards of the records page`, async ({ page }) => {
      await page.goto(dataPath('/projects/', lang), { waitUntil: 'networkidle' });
      const works = await page.locator('#project-list li.ed-card').count();
      const years = (await plateOf(page))[1];
      await page.goto(dataPath('/records/', lang), { waitUntil: 'networkidle' });
      const awards = await page.locator('#awards li.ed-cert').count();
      await page.goto(dataPath('/', lang), { waitUntil: 'networkidle' });
      const plate = await plateOf(page);
      expect(plate).toHaveLength(3);
      expect(plate[0]).toBe(years);
      expect(plate[1]).toBe(`${WORDS[lang].works(works)} · ${WORDS[lang].awards(awards)}`);
      expect(plate[2]).toMatch(UPDATED[lang]);
    });

    test(`${lang}: the research plate counts the papers and the ongoing work; the records plate the education rows, awards and documents`, async ({ page }) => {
      await page.goto(dataPath('/research/', lang), { waitUntil: 'networkidle' });
      const research = await plateOf(page);
      expect(research).toHaveLength(3);
      // owner 2026-12-20 (named change): the M.S. thesis is listed with the papers and counted apart ('논문 3편 · 학위논문 1편')
      const listed = await page.locator('#publications article.pub').count();
      const theses = await page.locator('#publications article.pub[data-thesis]').count();
      expect(theses).toBe(1);
      expect(research[0]).toBe(`${WORDS[lang].papers(listed - theses)} · ${WORDS[lang].theses(theses)}`);
      // "진행 중 2건 · 예정 1건": the two counts add up to the rows of the ongoing list
      const ongoing = [...(research[1] ?? '').matchAll(/\d+/g)].map((m) => Number(m[0]));
      expect(ongoing.length).toBeGreaterThan(0);
      expect(ongoing.reduce((a, b) => a + b, 0)).toBe(await page.locator('#in-progress li[data-item]').count());
      expect(research[2]).toMatch(UPDATED[lang]);

      await page.goto(dataPath('/records/', lang), { waitUntil: 'networkidle' });
      const records = await plateOf(page);
      expect(records).toHaveLength(3);
      const education = await page.locator('#education li[data-education]').count();
      const awards = await page.locator('#awards li.ed-cert').count();
      const documents = await page.locator('#documents li[data-document]').count();
      expect(records[0]).toBe(`${WORDS[lang].education(education)} · ${WORDS[lang].awards(awards)}`);
      expect(records[1]).toBe(WORDS[lang].documents(documents));
      expect(records[2]).toMatch(UPDATED[lang]);
    });
  }

  test('a wall-label line wraps only after a middot, or inside a long organisation: never before a middot, never inside an award or a venue', async ({ page }) => {
    for (const width of [375, 768, 1068, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const lang of LANGS) {
        for (const base of ['/', '/projects/']) {
          const route = dataPath(base, lang);
          await page.goto(route, { waitUntil: 'networkidle' });
          await settle(page);
          const lines = await page.locator('li.ed-card .ed-card__credit').evaluateAll((els) => els.map((el) => {
            const node = el.firstChild as Text;
            const text = node.data;
            const top = (i: number): number => { const range = document.createRange(); range.setStart(node, i); range.setEnd(node, i + 1); return Math.round(range.getBoundingClientRect().top); };
            const tops = Array.from({ length: text.length }, (_, i) => top(i));
            // a line starts where a visible character sits lower than the one before it
            const starts = tops.flatMap((t, i) => (i > 0 && text[i] !== ' ' && t > tops[i - 1]! ? [i] : []));
            const box = el.getBoundingClientRect();
            const card = el.closest('li.ed-card')!.getBoundingClientRect();
            return { text, breaks: starts.map((i) => ({ afterMiddot: text.slice(i - 2, i) === '· ', part: text.slice(0, i).split('· ').length - 1, first: text[i] })), inside: box.left >= card.left && box.right <= card.right + 0.5 };
          }));
          expect(lines.length, `${route} @${width}`).toBeGreaterThan(0);
          for (const line of lines) {
            const at = `${route} @${width}: "${line.text}"`;
            expect(line.inside, at).toBe(true);
            const project = /^\d{4}/.test(line.text);
            for (const brk of line.breaks) {
              expect(brk.first, at).not.toBe('·');
              // elsewhere than after a middot, only a project's organisation (its second part) may wrap
              if (!brk.afterMiddot) expect({ project, part: brk.part }, at).toEqual({ project: true, part: 1 });
            }
          }
        }
      }
    }
  });

  test('the plate is a list read aloud, in the label block under the caption, and prints no address', async ({ page }) => {
    for (const lang of LANGS) {
      for (const base of ['/', '/projects/', '/research/', '/records/', '/projects/school-zone-blindspots/']) {
        const route = dataPath(base, lang);
        await page.goto(route, { waitUntil: 'networkidle' });
        const plate = page.locator('main .ed-tblock .ed-tblock__meta');
        await expect(plate, route).toHaveCount(1);
        await expect(plate, route).toHaveAttribute('role', 'list');
        expect(await plate.evaluate((el) => el.closest('[aria-hidden="true"]') !== null), route).toBe(false);
        expect(await plate.evaluate((el) => el.previousElementSibling?.classList.contains('ed-label')), route).toBe(true);
        expect((await plate.textContent()) ?? '', route).not.toMatch(/github\.io|lunecid/i);
      }
    }
  });

  test('a case study: the label block is the work\'s wall label — the period of its overview, the organisation and the award', async ({ page }) => {
    for (const lang of LANGS) {
      await page.goto(dataPath('/projects/school-zone-blindspots/', lang), { waitUntil: 'networkidle' });
      const plate = await plateOf(page);
      expect(plate, lang).toHaveLength(3);
      expect(plate[0], lang).toMatch(lang === 'ko' ? /^\d{4}\.\d{2} – \d{4}\.\d{2}$/ : /\d{4}/);
      // the same organisation and award as the work's card on the projects page ("2025 · 부산광역시 · 최우수상")
      await page.goto(dataPath('/projects/', lang), { waitUntil: 'networkidle' });
      const credit = await page.locator('#project-list li.ed-card', { has: page.locator('a[href$="/projects/school-zone-blindspots/"]') }).locator('.ed-card__credit').textContent();
      expect((credit ?? '').replace(/\u00a0/g, ' ').split(' · ').slice(1), lang).toEqual(plate.slice(1));
      // a work without an award: two lines
      await page.goto(dataPath('/projects/kbo-attendance/', lang), { waitUntil: 'networkidle' });
      expect(await plateOf(page), lang).toHaveLength(2);
    }
  });

  test('the plate fits its block at every width (no clipped line, no page overflow)', async ({ page }) => {
    for (const width of [320, 375, 768, 1068, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of [dataPath('/'), dataPath('/projects/', 'en'), dataPath('/records/', 'en'), dataPath('/projects/school-zone-blindspots/', 'en')]) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        const fit = await page.evaluate(() => {
          const block = document.querySelector('main .ed-tblock')!.getBoundingClientRect();
          const lines = [...document.querySelectorAll('main .ed-tblock__meta li')].map((li) => li.getBoundingClientRect());
          return { inside: lines.every((r) => r.left >= block.left - 0.5 && r.right <= block.right + 0.5 && r.top >= block.top - 0.5 && r.bottom <= block.bottom + 0.5), overflows: document.documentElement.scrollWidth > window.innerWidth };
        });
        expect(fit, `${route} @${width}`).toEqual({ inside: true, overflows: false });
      }
    }
  });
});

test.describe('game home: the status window', () => {
  for (const lang of LANGS) {
    test(`${lang}: the player card lists tiers the player log shows, in the log's own words ("reached"); tiers only, never a number`, async ({ page }) => {
      // '{tier} 달성' / 'Reached {tier}': the sentence around the tier, as a pattern that captures the tier
      const [before = '', after = ''] = ui[lang]['gameRecords.tier'].split('{tier}');
      const tierOf = (value: string): string | null => (value.startsWith(before) && value.endsWith(after) && value.length > before.length + after.length ? value.slice(before.length, value.length - after.length) : null);
      await page.goto(gamePath('/', lang), { waitUntil: 'networkidle' });
      const stats = await page.locator('.player-card__stats .player-card__stat').evaluateAll((rows) => rows.map((row) => ({ label: row.querySelector('dt')?.textContent ?? '', value: row.querySelector('dd')?.textContent ?? '' })));
      expect(stats.length).toBeGreaterThan(0);
      for (const stat of stats) {
        expect(stat.label).not.toBe('');
        expect(stat.value).not.toBe('');
        expect(`${stat.label}${stat.value}`).not.toMatch(/\d/);
      }
      expect(new Set(stats.map((stat) => stat.label)).size).toBe(stats.length); // one tier per game
      await page.goto(gamePath('/player-log/', lang), { waitUntil: 'networkidle' });
      const log = (await page.locator('#game-achievements').textContent()) ?? '';
      for (const stat of stats) {
        const tier = tierOf(stat.value);
        expect(tier, `"${stat.value}" is the log's tier sentence`).not.toBeNull();
        expect(log, stat.label).toContain(stat.label);
        expect(log, tier!).toContain(tier!);
      }
    });
  }

  test('the row sits inside the card under the badges; the card stays in the first screen from 1280x720 and never overflows a phone', async ({ page }) => {
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 768, height: 1024 }, { width: 375, height: 812 }, { width: 320, height: 640 }]) {
      await page.setViewportSize(viewport);
      for (const lang of LANGS) {
        const route = gamePath('/', lang);
        await page.goto(route, { waitUntil: 'networkidle' });
        await settle(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        const box = await page.evaluate(() => {
          const rect = (sel: string) => { const r = document.querySelector(sel)!.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY }; };
          const stats = [...document.querySelectorAll('.player-card__stat')].map((el) => el.getBoundingClientRect());
          return { card: rect('.player-card'), badges: rect('.player-card__badges'), row: rect('.player-card__stats'), statsRight: Math.max(...stats.map((r) => r.right)), overflows: document.documentElement.scrollWidth > window.innerWidth };
        });
        const at = `${route} @${viewport.width}x${viewport.height}`;
        expect(box.row.top, at).toBeGreaterThanOrEqual(box.badges.bottom);
        expect(box.row.bottom, at).toBeLessThanOrEqual(box.card.bottom);
        expect(box.row.left, at).toBeGreaterThanOrEqual(box.card.left);
        expect(box.statsRight, at).toBeLessThanOrEqual(box.card.right + 0.5);
        expect(box.overflows, at).toBe(false);
        if (viewport.width >= 1280) expect(box.card.bottom, `${at}: the card is above the fold`).toBeLessThanOrEqual(viewport.height);
      }
    }
  });
});
