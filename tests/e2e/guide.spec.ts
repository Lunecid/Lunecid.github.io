import type { Page } from '@playwright/test';
import { test, expect, dataPath, gamePath, openAt, settle } from './helpers';
import { ui, type Lang } from '../../src/i18n/ui';

// What a page says of the site is true of its pages: how many papers, works, prizes and games there are, what a work's
// label says beside what its own page says, and the ranks, prizes and schools on the game home.
const LANGS = ['ko', 'en'] as const;

/** A text as it is read: without the joiners that hold its lines together, one space where the source has a no-break one. */
const plain = (text: string | null): string => (text ?? '').replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();

/** What the number beside a word counts. The thesis is not one of the papers; "연구" is both together. */
const COUNTS: Record<Lang, Record<string, RegExp>> = {
  ko: { papers: /논문 (\d+)편/g, research: /연구 (\d+)편/g, works: /(?:작품|프로젝트) (\d+)[점개]/g, prizes: /최우수상 (\d+)회/g, games: /게임 (\d+)개/g },
  en: { papers: /(\d+) papers/g, works: /(\d+) (?:works|projects)/g, prizes: /Top Excellence Award ×(\d+)/g, games: /(\d+) favorite games/g },
};
/** The parts of the records page and what one entry of each is. */
const ENTRIES = { '#education': '[data-education]', '#publications': 'article.pub', '#projects': 'h3', '#awards': '[data-award]', '#inventory': 'li', '#skills': 'dt', '#documents': '[data-document]' };

for (const lang of LANGS) {
  test(`${lang}: a count in a heading, a menu or on a door is the number of things behind it`, async ({ page }) => {
    const said: { route: string; words: string; what: string; count: number }[] = [];
    const read = async (route: string): Promise<void> => {
      await page.goto(route);
      const text = plain(`${await page.locator('meta[name="description"]').getAttribute('content')} ${await page.locator('main').innerText()}`);
      const found = Object.entries(COUNTS[lang]).flatMap(([what, pattern]) => Array.from(text.matchAll(pattern), (m) => ({ route, words: m[0], what, count: Number(m[1]) })));
      expect(found.length, `${route} states a count`).toBeGreaterThan(0);
      said.push(...found);
    };
    const count = (selector: string) => page.locator(selector).count();

    await read(dataPath('/projects/', lang));
    const works = await count('#project-grid > li');
    await read(dataPath('/research/', lang));
    const [research, theses] = [await count('#publications article.pub'), await count('#publications article.pub[data-thesis]')];
    expect(theses).toBe(1);
    await page.goto(dataPath('/records/', lang));
    const prizes = await page.locator('#awards h3').filter({ hasText: lang === 'ko' ? '최우수상' : 'Top Excellence Award' }).count();
    await page.goto(gamePath('/player-log/', lang));
    const games = await count('#favorite-games [role="tab"]');
    for (const route of [dataPath('/', lang), gamePath('/', lang), gamePath('/projects/', lang), gamePath('/research/', lang)]) await read(route);

    const has: Record<string, number> = { papers: research - theses, research, works, prizes, games };
    for (const [what, n] of Object.entries(has)) expect(n, what).toBeGreaterThan(0);
    expect(said.filter(({ what, count: n }) => n !== has[what]).map(({ route, words, what }) => `${route} says "${words}": ${what} ${has[what]}`)).toEqual([]);
  });

  test(`${lang}: the jump links of the records page and the tabs of the game home's shelf count their entries; the works span the years the room's text names`, async ({ page }) => {
    for (const route of [gamePath('/records/', lang), dataPath('/records/', lang)]) {
      await page.goto(route);
      const jumps = await page.locator('[data-section-jump] a').evaluateAll((links) => links.map((a) => [a.getAttribute('href')!, Number(/\d+$/.exec(a.textContent!.trim())?.[0])]));
      const entries = await page.evaluate((parts) => Object.entries(parts).map(([part, entry]) => [part, document.querySelector(part)!.querySelectorAll(entry).length]), ENTRIES);
      expect(jumps, route).toEqual(entries);
    }

    await page.goto(gamePath('/', lang));
    const shelf = await page.locator('[data-shelf] > li').evaluateAll((items) => items.map((li) => li.getAttribute('data-kind')));
    const tabs = await page.locator('button[data-shelf-kind]').evaluateAll((buttons) => buttons.map((b) => [b.getAttribute('data-shelf-kind')!, Number(/\d+$/.exec(b.textContent!.trim())?.[0])] as const));
    expect(tabs.length).toBe(3);
    for (const [kind, n] of tabs) expect(n, kind).toBe(kind === 'all' ? shelf.length : shelf.filter((k) => k === kind).length);

    await page.goto(dataPath('/projects/', lang));
    const years = (await page.locator('#project-grid .label p:first-of-type').allTextContents()).flatMap((line) => line.split('·')[0]!.match(/20\d\d/g) ?? []).sort();
    expect(plain(await page.locator('main h1 ~ p, main header p').first().textContent()).match(/20\d\d/g)).toEqual([years[0], years.at(-1)]);
  });

  test(`${lang}: a work's label agrees with the work's own page: its years, how many made it, its prize or whose it was`, async ({ page }) => {
    const labels = async () => (await page.locator('#project-grid .label:has(h3 a), #featured-projects .label:has(h3 a)').evaluateAll((els) => els.map((el) => ({
      href: el.querySelector('h3 a')!.getAttribute('href')!,
      lines: Array.from(el.querySelectorAll('p'), (p) => p.textContent),
      prize: el.querySelector('.ach')?.textContent ?? null,
    })))).map(({ href, lines, prize }) => ({ href, lines: lines.map(plain), prize: prize && plain(prize) }));
    await page.goto(dataPath('/projects/', lang));
    const hung = await labels();
    expect(hung).toHaveLength(5);
    await page.goto(dataPath('/', lang));
    const featured = await labels();
    expect(featured).toHaveLength(3);
    for (const label of featured) expect(hung, 'the home hangs the same label').toContainEqual(label);

    for (const { href, lines, prize } of hung) {
      await page.goto(href);
      const facts = (await page.locator('.plate dd').allTextContents()).map(plain);
      const [years, team] = lines[0]!.split(' · ');
      expect([...new Set(facts[0]!.match(/20\d\d/g))].join('–'), href).toBe(years);
      const others = facts.map((fact) => /외 (\d+)인$|and (\d+) others$/.exec(fact)).find(Boolean);
      expect(Number(others?.[1] ?? others?.[2]) + 1, href).toBe(Number(/\d+/.exec(team!)![0]));
      // a work without a prize has no row for one; its label ends with whose it was
      const won = (await page.locator('.plate dd.ach').allTextContents()).map(plain);
      if (prize) expect(prize, href).toMatch(new RegExp(`^${won[0]?.replace(/[()]/g, '\\$&')}( · |$)`));
      else expect([won, facts.some((fact) => fact.includes(lines.at(-1)!.split(' · ')[0]!))], href).toEqual([[], true]);
    }
  });

  test(`${lang}: the ranks, the prizes and the schools on the game home are those of the play log and the records page`, async ({ page }) => {
    // '{tier} 달성' / 'Reached {tier}': the sentence around the tier
    const [before = '', after = ''] = ui[lang]['gameRecords.tier'].split('{tier}');
    await page.goto(gamePath('/', lang));
    const ranks = await page.locator('.neon p').evaluateAll((signs) => signs.map((sign) => ({ value: sign.querySelector('b')!.textContent!, note: sign.lastChild!.textContent! })));
    const feats = await page.locator('.feats b').allTextContents();
    const schools = await page.locator('#hello .schools li').evaluateAll((rows) => rows.map((row) => Array.from(row.children, (part) => part.textContent)));
    expect(ranks).toHaveLength(2);

    await page.goto(gamePath('/player-log/', lang));
    for (const { value, note } of ranks) {
      expect(value.startsWith(before) && value.endsWith(after), value).toBe(true);
      const [game, best = ''] = plain(note).split(' · ');
      const record = page.locator('#game-achievements li[data-records]').filter({ hasText: game });
      await expect(record, game).toContainText(value.slice(before.length, value.length - after.length));
      for (const place of best.match(/\d+/g) ?? []) await expect(record, note).toContainText(place);
    }

    await page.goto(gamePath('/records/', lang));
    const prizes = await page.locator('#awards h3').allTextContents();
    expect(prizes.length).toBeGreaterThan(0);
    expect(feats).toEqual(expect.arrayContaining(prizes));
    expect(schools).toEqual(await page.locator('#education [data-education]').evaluateAll((rows) => rows.map((row) => ['h3', 'h3 + p', '.edu__when'].map((part) => row.querySelector(part)!.textContent))));
  });
}

/** Every line of the works' labels on the page: its words, the places where it turns, and whether it stays inside its label. */
const labelLines = (page: Page) =>
  page.locator(':is(#featured-projects, #project-grid) .label p').evaluateAll((lines) => lines.map((p) => {
    const range = document.createRange();
    const nodes = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const turns: number[] = [];
    let text = '';
    let last: DOMRect | undefined;
    for (let node = nodes.nextNode() as Text | null; node; node = nodes.nextNode() as Text | null) {
      for (let i = 0; i < node.data.length; i += 1) {
        if (/[\s\u2060]/.test(node.data[i]!)) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const at = range.getClientRects()[0]!;
        if (last && at.top > last.top + last.height / 2) turns.push(text.length + i);
        last = at;
      }
      text += node.data;
    }
    const [box, label] = [p, p.closest('.label')!].map((el) => el.getBoundingClientRect());
    return { text, prize: p.classList.contains('ach'), turns, inside: box!.left >= label!.left - 0.5 && box!.right <= label!.right + 0.5 };
  }));

const WIDTHS = [320, 375, 768, 1068, 1280, 1920] as const;
const LABELLED = LANGS.flatMap((lang) => [dataPath('/', lang), dataPath('/projects/', lang)]);
/** A label's first line up to its second middot: "2025 · 4인 팀 · …". */
const YEAR_AND_TEAM = /^20\d\d[^·]*· [^·]*· /;

test('a label\'s line turns after a middot, never before one, and never between the year and the team', async ({ page }) => {
  for (const route of LABELLED) {
    await openAt(page, route, 1280);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const lines = await labelLines(page);
      expect(lines.filter(({ text }) => YEAR_AND_TEAM.test(text)).length, `${route} @${width}: labels`).toBeGreaterThanOrEqual(3);
      for (const { text, turns, inside } of lines) {
        const at = `${route} @${width}: "${plain(text)}"`;
        expect(inside, at).toBe(true);
        expect(turns.map((i) => text[i]), at).not.toContain('·');
        const whole = YEAR_AND_TEAM.exec(text)?.[0].length ?? 0;
        for (const i of turns) expect(i, at).toBeGreaterThanOrEqual(whole);
      }
    }
  }
});

test('the name of a prize on a label is never cut in two: its line turns before a bracket or after a middot', async ({ page }) => {
  const cut: string[] = [];
  for (const route of LABELLED) {
    await openAt(page, route, 1280);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const prizes = (await labelLines(page)).filter(({ prize }) => prize);
      expect(prizes.length, `${route} @${width}`).toBeGreaterThan(0);
      cut.push(...prizes.flatMap(({ text, turns }) => turns.filter((i) => text[i] !== '(' && !text.slice(0, i).endsWith('· ')).map((i) => `${route} @${width}: ${text.slice(0, i)}/ ${text.slice(i)}`)));
    }
  }
  expect(cut).toEqual([]);
});

test('the label beside the framed work: every fact is read whole inside it, clear of the picture, at every width', async ({ page }) => {
  for (const route of LANGS.flatMap((lang) => [dataPath('/projects/school-zone-blindspots/', lang), dataPath('/projects/kickick-park/', lang)])) {
    await openAt(page, route, 1280);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await settle(page);
      const met = await page.evaluate(() => {
        const [plate, picture] = ['.plate', '.wall figure'].map((selector) => document.querySelector(selector)!.getBoundingClientRect());
        const words = Array.from(document.querySelectorAll('.plate :is(h1, h1 + p, dt, dd)'), (el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return { text: el.textContent!.slice(0, 24), r: range.getBoundingClientRect() };
        });
        const meets = (r: DOMRect) => Math.min(r.right, picture!.right) - Math.max(r.left, picture!.left) > 1 && Math.min(r.bottom, picture!.bottom) - Math.max(r.top, picture!.top) > 1;
        return {
          facts: words.length,
          lost: words.filter(({ r }) => r.width === 0 || r.left < plate!.left - 0.5 || r.right > plate!.right + 0.5 || meets(r)).map(({ text }) => text),
          sideways: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      expect(met.facts, `${route} @${width}`).toBeGreaterThan(8);
      expect(met, `${route} @${width}`).toMatchObject({ lost: [], sideways: false });
    }
  }
});
