// What moves in the street picture of the game home (src/components/game/StreetLights.astro, src/scripts/street-lights.ts):
// the pictures fit the street they are laid over, the signs never flash, and the text says who comes up on the billboard.
import { readFileSync, readdirSync } from 'node:fs';
import { load } from 'js-yaml';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { homeCopy } from '../../src/data/copy/home';
import { BILLBOARD } from '../../src/lib/characters';
import { BOARD_MS, DARK_MS, FALTER_AT, FALTER_MS } from '../../src/scripts/street-lights';

const SCENE = 'src/assets/scene';
const LIGHTS = [...BILLBOARD.slice(1).map((_, i) => `board-${i + 2}`), 'dark-board', 'dark-left', 'dark-right'];
const component = readFileSync('src/components/game/StreetLights.astro', 'utf8');
const seconds = (token: string): number => Number(new RegExp(`${token}: ([\\d.]+)s;`).exec(readFileSync('src/styles/tokens.css', 'utf8'))?.[1]);

describe('the pictures laid over the street', () => {
  it('there is one for every light that changes, in both shapes, and no other', () => {
    expect(readdirSync(`${SCENE}/lights`).sort()).toEqual(LIGHTS.flatMap((name) => [`${name}.avif`, `${name}-tall.avif`]).sort());
  });

  // the billboard's face, as shares of the picture: left, top, width, height
  for (const [shape, street, face] of [['', 'street', [0.5533, 0.1233, 0.2338, 0.4113]], ['-tall', 'street-tall', [0.3043, 0.1312, 0.3915, 0.3889]]] as const) {
    it(`${street}: same size, seen through where nothing changes; what changes the billboard covers its whole face, a dark sign none of it`, async () => {
      const { width, height } = await sharp(`${SCENE}/${street}.webp`).metadata();
      for (const name of LIGHTS) {
        const { data, info } = await sharp(`${SCENE}/lights/${name}${shape}.avif`).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
        expect([info.width, info.height], name).toEqual([width, height]);
        const cover = (x: number, y: number): number => data[Math.round(y * (height! - 1)) * info.width + Math.round(x * (width! - 1))]!;
        const [left, top, across, down] = face;
        const inside = [0.05, 0.5, 0.95].flatMap((x) => [0.05, 0.5, 0.95].map((y) => cover(left + across * x, top + down * y)));
        expect(new Set(inside), `${name}: over the face of the billboard`).toEqual(new Set([name.includes('board') ? 255 : 0]));
        expect(data.reduce((sum, a) => sum + (a === 0 ? 1 : 0), 0) / data.length, `${name}: left as it is`).toBeGreaterThan(0.3);
      }
    });
  }
});

describe('the neon falters without flashing', () => {
  const frames = [...component.slice(component.indexOf('@keyframes falter')).matchAll(/([\d%, ]+)\{ opacity: ([\d.]+); \}/g)]
    .flatMap(([, at, dark]) => at!.split(',').map((share) => ({ at: (parseFloat(share) / 100) * seconds('--dur-falter'), dark: Number(dark) })))
    .sort((a, b) => a.at - b.at);

  it('starts and ends lit, and goes dark at most twice: WCAG 2.3.1 allows three flashes in any one second', () => {
    expect([frames[0], frames.at(-1)]).toEqual([{ at: 0, dark: 0 }, { at: seconds('--dur-falter'), dark: 0 }]);
    const dips = frames.filter(({ dark }, i) => i > 0 && dark - frames[i - 1]!.dark > 0.1); // a tenth of the light is a flash
    expect(dips).toHaveLength(2);
  });

  it('a sign falters only while the billboard stands still, and over a second after the last one', () => {
    for (const row of FALTER_AT) {
      const starts = [DARK_MS + seconds('--dur-board-in') * 1000, ...row.map((at) => at + FALTER_MS)];
      for (const [i, at] of [...row, BOARD_MS].entries()) {
        expect(at % 500, 'the clock counts half seconds').toBe(0);
        expect(at - starts[i]!, `${row.join()}: before ${at}`).toBeGreaterThan(1000);
      }
    }
  });
});

describe('the words about the billboard', () => {
  const { games } = load(readFileSync('src/data/favorites.yaml', 'utf8')) as {
    games: { title: Record<'ko' | 'en', string>; characters: { id: string; name: Record<'ko' | 'en', string> }[]; meta: { label: { en: string }; value: { ko: string } }[] }[];
  };

  it('name every game and character that comes up, in its order, and no other game', () => {
    for (const lang of ['ko', 'en'] as const) {
      const { street } = homeCopy[lang];
      const names = BILLBOARD.map((id) => games.flatMap((game) => game.characters).find((character) => character.id === id)!.name[lang]);
      expect(names.map((name) => street.indexOf(name)), names.join()).toEqual(names.map((name) => street.indexOf(name)).filter((at) => at > 0).sort((a, b) => a - b));
      const shown = games.filter((game) => game.characters.some(({ id }) => (BILLBOARD as readonly string[]).includes(id)));
      for (const game of games) expect(street.includes(game.title[lang]), game.title[lang]).toBe(shown.includes(game));
      // "now playing": the play log says since when, with no end
      for (const game of shown) expect(game.meta.find(({ label }) => label.en === 'Playing since')?.value.ko, game.title.en).toMatch(/^\d{4} –$/);
    }
  });
});
