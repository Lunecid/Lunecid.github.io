import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ImageMetadata } from 'astro';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

import { SHOWCASE_ART, SHOWCASE_ONLY, SHOWCASE_WIDTHS, characterCredit, createCharacterLookup, withoutArt } from '../../src/lib/characters';
import { CHARACTER_IDS } from '../../src/types';

const meta = (width: number, height: number): ImageMetadata =>
  ({ src: '/_astro/source.png', width, height, format: 'png' }) as ImageMetadata;

const both = createCharacterLookup({
  '../assets/characters/remielle.png': meta(1600, 854),
  '../assets/characters/eula.png': meta(1600, 937),
});
const eulaOnly = createCharacterLookup({ '../assets/characters/eula.png': meta(1600, 937) });
const none = createCharacterLookup({});

describe('character art lookup', () => {
  it('available keeps order and drops missing art', () => {
    expect(both.available(['mona', 'eula', 'remielle'])).toEqual(['eula', 'remielle']);
    expect(both.available(['remielle', 'eula'])).toEqual(['remielle', 'eula']);
    expect(none.available(['remielle', 'eula', 'mona'])).toEqual([]);
    expect(both.art('mona')).toBeUndefined();
    expect(both.art('eula')?.height).toBe(937);
    // an old/unknown file name is ignored instead of becoming a character
    expect(createCharacterLookup({ '../assets/characters/remiel.png': meta(10, 10) }).available(['remielle'])).toEqual([]);
  });

  it('SB_NO_ART build switch (tests only): unset/0 keeps the art, 1/all drops it, an id list drops those slots', () => {
    const files = {
      '../assets/characters/remielle.png': meta(1600, 854),
      '../assets/characters/eula.png': meta(1600, 937),
      '../assets/characters/mona.png': meta(1600, 900),
    };
    expect(withoutArt(files, undefined)).toBe(files);
    expect(withoutArt(files, '')).toBe(files);
    expect(withoutArt(files, '0')).toBe(files);
    expect(withoutArt(files, '1')).toEqual({});
    expect(withoutArt(files, 'all')).toEqual({});
    const noEula = createCharacterLookup(withoutArt(files, 'eula'));
    expect(noEula.available(['remielle', 'eula', 'mona'])).toEqual(['remielle', 'mona']);
    expect(createCharacterLookup(withoutArt(files, ' eula , mona ')).available(['remielle', 'eula', 'mona'])).toEqual(['remielle']);
    // The deploy workflow never sets it.
    const workflow = readFileSync(join(process.cwd(), '.github/workflows/deploy.yml'), 'utf8');
    expect(workflow).not.toContain('SB_NO_ART');
  });

  it('notices: remielle → cognosphere, zzz-fan-guide, fan-content; eula only → cognosphere, fan-content; none → []', () => {
    expect(both.notices(['eula', 'remielle'])).toEqual(['cognosphere', 'zzz-fan-guide', 'fan-content']);
    expect(eulaOnly.notices(['remielle', 'eula'])).toEqual(['cognosphere', 'fan-content']);
    expect(both.notices(['mona'])).toEqual([]);
    expect(none.notices(['remielle', 'eula', 'mona'])).toEqual([]);
  });

  it('Riot art: neutral file names map to ezreal/pengu, a character-named file is ignored, and it adds the riot-assets notice', () => {
    const riot = createCharacterLookup({
      '../assets/characters/eula.png': meta(1600, 937),
      '../assets/characters/showcase-1.png': meta(1280, 720),
      '../assets/characters/showcase-2.png': meta(1232, 978),
    });
    expect(riot.available(['eula', 'ezreal', 'pengu'])).toEqual(['eula', 'ezreal', 'pengu']);
    expect(riot.art('pengu')?.width).toBe(1232);
    expect(createCharacterLookup({ '../assets/characters/ezreal.png': meta(10, 10) }).available(['ezreal'])).toEqual([]);
    expect(createCharacterLookup({ '../assets/characters/showcase-1.png': meta(10, 10) }).available(['remielle', 'eula', 'mona', 'pengu'])).toEqual([]);
    expect(riot.notices(['eula', 'ezreal', 'pengu'])).toEqual(['cognosphere', 'fan-content', 'riot-assets']);
    expect(riot.notices(['ezreal'])).toEqual(['riot-assets']);
    expect(riot.notices(['eula'])).toEqual(['cognosphere', 'fan-content']);
    expect(withoutArt({ '../assets/characters/showcase-1.png': 1, '../assets/characters/eula.png': 2 }, 'ezreal')).toEqual({ '../assets/characters/eula.png': 2 });
    expect(characterCredit(['eula', 'ezreal'], 'ko', riot)).toBe('캐릭터 이미지 © COGNOSPHERE · 팬 콘텐츠, 공식 제휴 아님 · © Riot Games');
    expect(characterCredit(['eula'], 'en', riot)).toBe('Character art © COGNOSPHERE · Fan content, not officially affiliated');
    expect(characterCredit(['ezreal', 'pengu'], 'en', riot)).toBeNull();
  });

  it('characterCredit: null without art; COGNOSPHERE credit; adds © miHoYo when remielle is available', () => {
    expect(characterCredit(['remielle', 'eula'], 'ko', none)).toBeNull();
    expect(characterCredit(['eula'], 'ko', eulaOnly)).toBe('캐릭터 이미지 © COGNOSPHERE · 팬 콘텐츠, 공식 제휴 아님');
    expect(characterCredit(['remielle', 'eula'], 'ko', eulaOnly)).toBe('캐릭터 이미지 © COGNOSPHERE · 팬 콘텐츠, 공식 제휴 아님');
    expect(characterCredit(['remielle', 'eula'], 'en', both)).toBe(
      'Character art © COGNOSPHERE · Fan content, not officially affiliated · © miHoYo (Zenless Zone Zero)',
    );
  });

  it('favorites.yaml names each character once, in both languages; the two that only stand for their game are no favourites', () => {
    const doc = load(readFileSync(join(process.cwd(), 'src/data/favorites.yaml'), 'utf8')) as {
      games: { id: string; characters: { id: string; name: { ko: string; en: string } }[]; meta: { label: { en: string }; value: { en: string } }[] }[];
    };
    const cast = doc.games.flatMap((game) => game.characters.map((c) => ({ ...c, game: game.id })));
    expect(cast.map((c) => c.id)).toEqual([...CHARACTER_IDS]);
    expect(Object.fromEntries(cast.map((c) => [c.id, c.name]))).toEqual({
      remielle: { ko: '레미엘', en: 'Remielle' },
      eula: { ko: '유라', en: 'Eula' },
      mona: { ko: '모나', en: 'Mona' },
      ezreal: { ko: '이즈리얼', en: 'Ezreal' },
      pengu: { ko: '펭구', en: 'Pengu' },
    });
    expect(SHOWCASE_ONLY).toEqual(cast.filter((c) => c.game === 'lol' || c.game === 'tft').map((c) => c.id));
  });

  it('no character is asked for wider than its source, and each ladder reaches the source or nearly so', () => {
    const files = { remielle: 'remielle', eula: 'eula', mona: 'mona', ezreal: 'showcase-1', pengu: 'showcase-2' };
    for (const id of CHARACTER_IDS) {
      // the width a PNG states in its first chunk
      const source = readFileSync(join(process.cwd(), 'src/assets/characters', `${files[id]}.png`)).readUInt32BE(16);
      const widths = SHOWCASE_ART[id]?.widths ?? SHOWCASE_WIDTHS;
      expect(widths, id).toEqual([...widths].sort((a, b) => a - b));
      expect(Math.max(...widths), id).toBeLessThanOrEqual(source);
      expect(Math.max(...widths) / source, id).toBeGreaterThanOrEqual(0.95);
    }
  });
});
