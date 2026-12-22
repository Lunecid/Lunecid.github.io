// Where the site is read rather than looked at: the patch notes, the figures in the text of a work (both versions), the works
// without a picture, the head of the game version's records and the bars of the paper's results.
import { test, expect, box, dataPath, gamePath, openAt } from './helpers';
import { gameVariant } from '../../src/variants/game';

const LANGS = ['ko', 'en'] as const;
/** The words without the joiners that keep a line together, every kind of space as one plain space. */
const plain = (text: string | null | undefined): string => (text ?? '').replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();

for (const lang of LANGS) {
  const route = gamePath('/', lang);
  test(`${route}: the patch notes say their version once; every title starts on one line, beside its date from 768px and under it on a phone; one link a row, the newest first`, async ({ page }) => {
    for (const width of [375, 768, 1440]) {
      await openAt(page, route, width);
      await expect(page.locator('#patch-notes .notes__v')).toHaveText(/^v\d{4}\.\d{2}(\.\d+)?$/);
      const rows = await page.locator('#patch-notes li').evaluateAll((items) => items.map((li) => {
        const [when, title] = ['.notes__when', 'h3'].map((selector) => li.querySelector(selector)!.getBoundingClientRect());
        return { date: li.querySelector('time')!.dateTime, links: li.querySelectorAll('a').length, x: Math.round(title!.left), beside: when!.right <= title!.left && Math.abs(when!.top - title!.top) <= 4, under: title!.top >= when!.bottom - 1 };
      }));
      expect(rows.length, `${width}`).toBeGreaterThan(1);
      expect(new Set(rows.map((row) => row.x)).size, `${width}: where the titles start`).toBe(1);
      expect(rows.filter((row) => !(width < 768 ? row.under : row.beside)), `${width}: a title out of its place`).toEqual([]);
      expect(rows.filter((row) => row.links > 1), `${width}: rows with more than one link`).toEqual([]);
      expect(rows.map((row) => row.date)).toEqual(rows.map((row) => row.date).sort().reverse());
    }
  });
}

test.describe('the figures of a work', () => {
  for (const route of [gamePath('/projects/school-zone-blindspots/'), dataPath('/projects/school-zone-blindspots/')]) {
    test(`${route}: each figure stands right after the text that cites it, as wide as the column, at 375 and 1440`, async ({ page }) => {
      for (const width of [375, 1440]) {
        await openAt(page, route, width);
        const figures = await page.locator('.sect__in > figure').evaluateAll((els) => els.map((el) => {
          let text = el.previousElementSibling;
          while (text?.matches('figure')) text = text.previousElementSibling; // two figures of one passage follow each other
          const [figure, column] = [el, el.parentElement!].map((part) => part.getBoundingClientRect());
          return { number: el.querySelector('figcaption b')!.textContent, cites: text?.textContent, off: Math.max(Math.abs(figure!.left - column!.left), Math.abs(figure!.right - column!.right)) };
        }));
        expect(figures.map((figure) => plain(figure.number)), `${width}`).toEqual(['그림 1', '그림 2', '그림 3', '그림 4']);
        for (const { number, cites, off } of figures) {
          expect(plain(cites), `${width}: ${number} follows the text that cites it`).toContain(plain(number));
          expect(off, `${width}: ${number} out of its column`).toBeLessThanOrEqual(1);
        }
        await expect(page.locator('#figures')).toHaveCount(0); // none is left over for a list at the end
      }
    });
  }

  for (const route of LANGS.flatMap((lang) => [gamePath('/projects/youth-startup-location/', lang), dataPath('/projects/youth-startup-location/', lang)])) {
    test(`${route}: the picture at the top is figure 1: numbered, captioned and not shown again below`, async ({ page }) => {
      await openAt(page, route, 1440);
      const label = route.startsWith('/en/') ? 'Figure 1' : '그림 1';
      const figure = page.locator('main figure#figure-1');
      await expect(figure.locator('figcaption b')).toHaveText(label);
      expect(plain(await figure.locator('figcaption p').textContent()).length).toBeGreaterThan(label.length + 20);
      const described = await page.locator('main img[alt]:not([alt=""])').evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).src).filter((src) => src.includes('cluster-zscore-heatmap')));
      expect(described).toHaveLength(1);
      await expect(page.locator('.sect__in figure, #figures')).toHaveCount(0);
    });
  }
});

// A work without a picture must not leave a hole among the pictures: its words stand in that place, whole.
for (const lang of LANGS) {
  test(`${lang}: every work on the home's shelf and in the library shows its picture or, where it has none, words that fit in its place`, async ({ page }) => {
    for (const [route, works] of [[gamePath('/', lang), '.shelf .tile'], [gamePath('/projects/', lang), '#project-grid > li']] as const) {
      await openAt(page, route, 1440);
      await expect(page.locator(works), route).toHaveCount(gameVariant.orders.projectsOrder.length);
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 });
        const holes = await page.locator(works).evaluateAll((els) => Promise.all(els.map(async (el) => {
          const img = el.querySelector('img');
          if (img) {
            img.loading = 'eager';
            return (await img.decode().then(() => img.clientWidth > 0, () => false)) ? [] : [`no picture: ${img.src}`];
          }
          const place = el.querySelector('.tile__pic--none') ?? el;
          const range = document.createRange();
          range.selectNodeContents(place);
          const [frame, words] = [place.getBoundingClientRect(), range.getBoundingClientRect()];
          const whole = words.width > 0 && words.left >= frame.left && words.right <= frame.right && words.top >= frame.top && words.bottom <= frame.bottom;
          return whole ? [] : [`words not whole: ${place.textContent}`];
        })));
        expect(holes.flat(), `${route} @${width}`).toEqual([]);
      }
    }
  });
}

for (const lang of LANGS) {
  const route = gamePath('/records/', lang);
  test(`${route} at 375px: the photo stands beside the name in its own shape, then the three PDFs and the jump links; the schools are listed once, below`, async ({ page }) => {
    await openAt(page, route, 375, 812);
    const image = page.locator('#profile img');
    const files = page.locator('#profile [data-document] a');
    await expect(files).toHaveCount(3);
    const [photo, name, first, last, jump] = await Promise.all([image, page.locator('#profile-title'), files.first(), files.last(), page.locator('nav[data-section-jump]')].map(box));
    expect(photo!.width).toBeGreaterThanOrEqual(96);
    expect(photo!.width).toBeLessThanOrEqual(120);
    const shape = await image.evaluate((img) => (img as HTMLImageElement).naturalWidth / (img as HTMLImageElement).naturalHeight);
    expect(Math.abs(photo!.width / photo!.height - shape), 'the face is not stretched').toBeLessThan(0.02);
    expect(name!.x).toBeGreaterThan(photo!.x + photo!.width);
    expect(name!.y + name!.height).toBeLessThanOrEqual(photo!.y + photo!.height);
    expect(first!.y).toBeGreaterThanOrEqual(photo!.y + photo!.height);
    expect(jump!.y).toBeGreaterThanOrEqual(last!.y + last!.height);
    const school = lang === 'ko' ? '나노메카트로닉스' : 'Nanomechatronics';
    await expect(page.locator('#profile')).not.toContainText(school);
    await expect(page.locator('#education')).toContainText(school);
  });
}

// A bar is read by its length and against its track: all on one scale, the longest for the highest value.
test('the bars of the paper’s results: eight on one scale, the best first and lit in cyan, each at least 3:1 against its track', async ({ page }) => {
  for (const width of [375, 768, 1280]) {
    await openAt(page, gamePath('/research/'), width);
    const rows = await page.locator('#interests-auc .auc li').evaluateAll((items) => items.map((li) => {
      const [track, bar] = [li.querySelector('i')!, li.querySelector('i > i')!];
      return { value: Number(li.querySelector('b')!.textContent), best: li.hasAttribute('data-top'), track: Math.round(track.getBoundingClientRect().width), bar: bar.getBoundingClientRect().width, colour: getComputedStyle(bar).backgroundColor, ground: getComputedStyle(track).backgroundColor };
    }));
    expect(rows, `${width}`).toHaveLength(8);
    expect(new Set(rows.map((row) => row.track)).size, `${width}: tracks of ${rows.map((row) => row.track)}px`).toBe(1);
    expect(rows.map((row) => row.value)).toEqual(rows.map((row) => row.value).sort((a, b) => b - a));
    for (const [i, row] of rows.slice(1).entries()) expect(Math.sign(Math.round(rows[i]!.bar - row.bar)), `${width}: ${rows[i]!.value} and ${row.value}`).toBe(Math.sign(rows[i]!.value - row.value));
    expect(rows.map((row) => row.best)).toEqual(rows.map((_, i) => i === 0));
    expect(rows[0]!.colour).toBe('rgb(0, 229, 255)');
    for (const { value, colour, ground } of rows) expect(contrastOver(colour, ground), `${width}: the bar of ${value}`).toBeGreaterThanOrEqual(3);
  }
});

/** WCAG contrast of a colour, which may be see-through, and the solid ground it lies on. */
function contrastOver(colour: string, ground: string): number {
  const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
  const [r, g, b, alpha = 1] = parse(colour);
  const under = parse(ground);
  const luminance = (rgb: number[]) => {
    const [x, y, z] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!;
  };
  const [hi, lo] = [luminance([r!, g!, b!].map((v, i) => v * alpha + under[i]! * (1 - alpha))), luminance(under.slice(0, 3))].sort((p, q) => q - p);
  return (hi! + 0.05) / (lo! + 0.05);
}
