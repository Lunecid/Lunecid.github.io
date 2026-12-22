import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { OG_COLORS, OG_HEIGHT, OG_WIDTH, ogSerifFont, ogTitleSize, renderOg, type OgInput, type OgPicture } from '../../src/lib/og';
import { cmapCodePoints, sfntTables } from '../../scripts/fonts/sfnt.mjs';

const file = (rel: string): string => fileURLToPath(new URL(`../../${rel}`, import.meta.url));

/** The custom property each card colour mirrors. */
const TOKEN_OF = {
  night: '--gp-k0',
  strong: '--gp-t0',
  soft: '--gp-t2',
  cyan: '--gp-cy',
  pink: '--gp-mg',
  screen: '--gp-w-panel',
  wall: '--ed-bg',
  lit: '--ed-lit',
  ink: '--ed-ink',
  ink2: '--ed-ink-2',
  mat: '--ed-mat',
  oakTop: '--ed-oak-1',
  oakRight: '--ed-oak-2',
  oakBottom: '--ed-oak-3',
  oakLeft: '--ed-oak-4',
} as const satisfies Record<keyof typeof OG_COLORS, string>;

const squash = (v: string): string => v.replace(/\s+/g, '').toUpperCase();
/** Mean luminance and its standard deviation in a part of a card. */
async function light(card: Buffer, left: number, top: number, width: number, height: number): Promise<{ mean: number; spread: number }> {
  const px = await sharp(card).extract({ left, top, width, height }).greyscale().raw().toBuffer();
  const mean = px.reduce((sum, v) => sum + v, 0) / px.length;
  return { mean, spread: Math.sqrt(px.reduce((sum, v) => sum + (v - mean) ** 2, 0) / px.length) };
}

const heatmap = file('src/assets/projects/school-zone-blindspots/risk-heatmap.webp');
const photo = file('src/assets/photo/photo-id.webp');
const CARDS: Record<string, OgInput> = {
  opening: { look: 'opening', name: '백성은', game: ['게이머', '& 게임 데이터 분석가'], data: ['데이터 사이언티스트', '& 분석가'] },
  'the street': { look: 'game', title: ['게이머', '& 게임 데이터 분석가'], name: '백성은', picture: { kind: 'street', at: 'fork' } },
  "the arcade's door": { look: 'game', title: '플레이 로그', name: '백성은', role: '게이머', picture: { kind: 'street', at: 'door' } },
  'a work on the screen': { look: 'game', title: '어린이보호구역 사각지대 발굴', name: '백성은', role: '게이머', picture: { kind: 'screen', path: heatmap } },
  'the photo on a sign': { look: 'game', title: '기록', name: '백성은', role: '게이머', picture: { kind: 'sign', path: photo } },
  'the first room': { look: 'museum', title: ['데이터 사이언티스트', '& 분석가'], name: '백성은', picture: { kind: 'room' } },
  'a work in a frame': { look: 'museum', title: '어린이보호구역 사각지대 발굴', name: '백성은', role: '분석가', picture: { kind: 'frame', path: heatmap } },
};

describe('share cards', () => {
  it.each(Object.entries(CARDS))('%s: a 1200×630 JPEG under 300 KB with its picture on the right', async (_name, input) => {
    const card = await renderOg(input);
    const meta = await sharp(card).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', OG_WIDTH, OG_HEIGHT]);
    expect(card.length).toBeLessThan(300 * 1024);
    expect((await light(card, 760, 100, 380, 380)).spread, 'a picture, not an empty ground').toBeGreaterThan(12);
  }, 60_000);

  it('the game card is night and the museum card a light wall; the opening is half and half', async () => {
    const [game, museum, opening] = await Promise.all([CARDS['a work on the screen']!, CARDS['a work in a frame']!, CARDS.opening!].map(renderOg));
    expect((await light(game!, 10, 10, 60, 60)).mean).toBeLessThan(20);
    expect((await light(museum!, 10, 10, 60, 60)).mean).toBeGreaterThan(235);
    expect((await light(opening!, 0, 560, 560, 60)).mean).toBeLessThan(70);
    expect((await light(opening!, 660, 580, 500, 40)).mean).toBeGreaterThan(190);
  }, 60_000);

  it('the title is part of the card, in the whole width left of the picture', async () => {
    const at = (title: string, picture: OgPicture = { kind: 'frame', path: heatmap }): Promise<Buffer> => renderOg({ look: 'museum', title, name: '백성은', picture });
    const [short, long] = await Promise.all([at('연구'), at('Evaluation Units in Elimination Prediction Paper')]);
    expect((await light(short, 60, 180, 470, 260)).spread).toBeGreaterThan(8);
    // nothing of a long title reaches the frame (the wall between them stays plain)
    expect((await light(long, 545, 150, 18, 330)).spread).toBeLessThan(6);
  }, 60_000);

  it('a longer title is set smaller', () => {
    const sizes = ['연구', '기록·이력서', '어린이보호구역 사각지대 발굴', 'Evaluation Units in Elimination Prediction Paper'].map(ogTitleSize);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(sizes[0]).toBeGreaterThan(sizes.at(-1)!);
    expect(sizes.at(-1)).toBeGreaterThanOrEqual(46); // still readable when a messenger shows the card at a third of its size
  });

  it('the colours equal their tokens and og.ts has no other colour literal', () => {
    const tokens = ['tokens.css', 'game-tokens.css'].map((f) => readFileSync(file(`src/styles/${f}`), 'utf8')).join('\n');
    for (const [key, name] of Object.entries(TOKEN_OF) as [keyof typeof TOKEN_OF, string][]) {
      const value = new RegExp(`(?<![\\w-])${name}:\\s*([^;]+);`).exec(tokens)?.[1];
      expect(value, `${name} is defined`).toBeDefined();
      expect(squash(OG_COLORS[key]), `OG_COLORS.${key} = ${name}`).toBe(squash(value!));
    }
    const source = readFileSync(file('src/lib/og.ts'), 'utf8');
    const literals = [...new Set((source.match(/#[0-9A-Fa-f]{3,8}\b(?!\))|rgba?\([^)]*\)/g) ?? []).map(squash))].sort();
    expect(literals).toEqual([...new Set(Object.values(OG_COLORS).map(squash))].sort());
  });

  it("ogSerifFont: a static TrueType file of the museum's face with the text's characters", async () => {
    const font = await ogSerifFont('데이터 분석가 & Data');
    expect(font!.readUInt32BE(0)).toBe(0x00010000);
    const tables = sfntTables(font!);
    expect(tables.has('fvar')).toBe(false);
    const cps = cmapCodePoints(tables.get('cmap')!);
    for (const ch of '데이터분석가&Data') expect(cps.has(ch.codePointAt(0)!), ch).toBe(true);
  }, 60_000);
});
