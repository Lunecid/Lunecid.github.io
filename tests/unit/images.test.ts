import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARD_WIDTHS, CARTRIDGE_SIZES, DETAIL_FIGURE_SIZES, FIGURE_SIZES, INTEREST_FIGURE_SIZES, besideWideSizes, fitWidths } from '../../src/lib/images';

describe('fitWidths (P2-38)', () => {
  it('adds the source width only when it lies strictly between two ladder steps', () => {
    expect(fitWidths([720, 1080, 1440], 877)).toEqual([720, 877]); // spatial-cv-blocks: was [720] (upscaled at 4K)
    expect(fitWidths([720, 1080, 1440], 1061)).toEqual([720, 1061]); // cluster-zscore-heatmap
    expect(fitWidths([560, 840, 1120], 762)).toEqual([560, 762]); // parking-stand-detection on its project page
    expect(fitWidths(CARD_WIDTHS, 762)).toEqual([320, 480, 640, 762]);
  });

  it('keeps the ladder as it is when the source is at least as wide as the whole ladder', () => {
    expect(fitWidths([720, 1080, 1440], 1600)).toEqual([720, 1080, 1440]);
    expect(fitWidths([720, 1080, 1440], 1440)).toEqual([720, 1080, 1440]);
    expect(fitWidths(CARD_WIDTHS, 1600)).toEqual([320, 480, 640, 960]); // label-horizon on the card ladder
    expect(fitWidths(CARD_WIDTHS, 960)).toEqual([320, 480, 640, 960]);
  });

  it('never adds a duplicate or anything wider than the source; a source below the first step keeps its width', () => {
    expect(fitWidths([720, 1080, 1440], 1080)).toEqual([720, 1080]);
    expect(fitWidths([720, 1080, 1440], 500)).toEqual([500]);
    for (const w of [300, 500, 877, 1600]) expect(Math.max(...fitWidths(CARD_WIDTHS, w))).toBe(Math.min(w, 960));
  });
});

/** The two photo covers of the game home: the widest and the squarest source a narrow card crops. */
const MAP = { width: 1600, height: 784 };
const SCOOTER = { width: 762, height: 711 };

/** Desktop container and gutter of the game pages from a width up, read from tokens.css. */
function step(min: number): { container: number; gutter: number } {
  const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
  const block = new RegExp(String.raw`@media \(min-width: ${min}px\) \{\s*:root \{([^}]*)\}`).exec(css)?.[1] ?? '';
  const px = (name: string, from = block): number => Number(new RegExp(String.raw`${name}:\s*(\d+)px`).exec(from)?.[1]);
  // the XL steps widen the HUD container; before them it is --container
  return { container: min < 1600 ? px('--container', css) : px('--container-hud'), gutter: px('--gutter') };
}

describe('sizes (P2-39)', () => {
  it('no slot claims the whole viewport: phones get the column width, not 100vw', () => {
    for (const sizes of [FIGURE_SIZES, DETAIL_FIGURE_SIZES, ...Object.values(CARTRIDGE_SIZES), besideWideSizes(MAP), INTEREST_FIGURE_SIZES]) {
      expect(sizes).not.toMatch(/(^|,\s*)100vw\b/);
      expect(sizes).toMatch(/calc\(100vw - \d+px\)$/);
    }
  });

  it('figures sit in the reading column; cards and the detail cover plan for the XL containers', () => {
    // P1-7: figures in the reading column, 760px wide from 900px
    expect(FIGURE_SIZES).toBe('(min-width: 900px) 760px, (min-width: 734px) 646px, calc(100vw - 32px)');
    expect(DETAIL_FIGURE_SIZES).toContain('(min-width: 734px) 600px');
    expect(DETAIL_FIGURE_SIZES).not.toContain('calc(100vw - 66px)');
    for (const sizes of [DETAIL_FIGURE_SIZES, CARTRIDGE_SIZES.normal, CARTRIDGE_SIZES.wide]) {
      expect(sizes).toMatch(/^\(min-width: 1800px\) \d+px, \(min-width: 1600px\) \d+px, \(min-width: 1068px\) \d+px, /);
    }
    // four columns inside 1180 - 2 × 56 = 1068px of content, 26px gaps, 14px card padding
    expect(CARTRIDGE_SIZES.normal).toContain('(min-width: 1068px) 220px');
    expect(CARTRIDGE_SIZES.wide).toContain('(min-width: 1068px) 493px');
  });

  it('D-2: the desktop values follow the tokens.css HUD container and gutter at 1068px, 1600px and 1800px', () => {
    expect(step(1068)).toEqual({ container: 1180, gutter: 56 });
    for (const min of [1068, 1600, 1800]) {
      const { container, gutter } = step(min);
      if (min > 1068) expect(container, `--container-hud at ${min}px`).toBeGreaterThan(1180);
      const content = container - 2 * gutter;
      const column = (content - 3 * 26) / 4; // four cartridge columns, 26px gaps
      const normal = Math.round(column - 28); // 14px card padding each side
      const wide = Math.round(2 * column + 26 - 28);
      const detail = Math.round(((content - 34) * 1.1) / 2.1 - 2); // 1.1fr of the PROJECT DETAILS grid, 1px border each side
      expect(CARTRIDGE_SIZES.normal).toContain(`(min-width: ${min}px) ${normal}px`);
      expect(CARTRIDGE_SIZES.wide).toContain(`(min-width: ${min}px) ${wide}px`);
      expect(DETAIL_FIGURE_SIZES).toContain(`(min-width: ${min}px) ${detail}px`);
      // /projects/: the last two cards take two columns each from 1068px, one column below
      expect(CARTRIDGE_SIZES.double).toContain(`(min-width: ${min}px) ${wide}px`);
      // home: the wide card's 16:9 picture (its label less 8px each side) sets the height of the figure row, and a narrow
      // card's covering picture is drawn at least that high: that height × its own ratio wide, or the card's width
      const high = ((wide - 16) * 9) / 16;
      for (const { width, height } of [MAP, SCOOTER]) {
        const drawn = Math.round(Math.max(column - 44, (high * width) / height));
        expect(besideWideSizes({ width, height }), `${width}×${height}`).toContain(`(min-width: ${min}px) ${drawn}px`);
      }
    }
    // below 1068px these cards sit in the ordinary columns
    const below = CARTRIDGE_SIZES.normal.slice(CARTRIDGE_SIZES.normal.indexOf('(min-width: 734px)'));
    for (const sizes of [CARTRIDGE_SIZES.double, besideWideSizes(MAP)]) expect(sizes.endsWith(`px, ${below}`), sizes).toBe(true);
    // the map is the case that was enlarged most: 548px drawn beside the wide card in a 204px column at 1440px
    expect(besideWideSizes(MAP)).toBe(`(min-width: 1800px) 678px, (min-width: 1600px) 642px, (min-width: 1068px) 548px, ${below}`);
  });

  it('the home crop of the scooter photo leaves its "parking 0.89" label out whole; from 1600px that takes a closer crop', () => {
    const labelEnd = 218; // px from the left of the 762px wide photo
    const section = readFileSync(new URL('../../src/components/home/CartridgeSection.astro', import.meta.url), 'utf8');
    const closer = /@media \(min-width: 1600px\) \{\s*\.cart-grid :global\(\.cart__img\[src\*="parking-stand-detection"\]\) \{ object-view-box: inset\(0 0 0 (\d+)%\); \}/.exec(section)?.[1];
    for (const min of [1068, 1600, 1800]) {
      const { container, gutter } = step(min);
      const column = (container - 2 * gutter - 3 * 26) / 4;
      const high = ((2 * column + 26 - 44) * 9) / 16;
      // the photo covers the tall box by its height and hangs from its right edge (projects.ts: 100% 35%)
      const start = SCOOTER.width - ((column - 44) / high) * SCOOTER.height;
      if (min < 1600) expect(start, `${min}px`).toBeGreaterThan(labelEnd);
      else expect(start, `${min}px: the photo's own edge is not enough`).toBeLessThan(labelEnd);
    }
    expect((Number(closer) / 100) * SCOOTER.width).toBeGreaterThan(labelEnd);
  });

  it('no phone loads a larger card file than the label\'s width asks for', () => {
    for (const sizes of [...Object.values(CARTRIDGE_SIZES), besideWideSizes(MAP), besideWideSizes(SCOOTER)]) expect(sizes).toMatch(/, calc\(100vw - 60px\)$/);
  });
});
