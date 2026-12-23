// Server-only (imports the art through import.meta.glob). Character art is optional: every caller renders correctly when
// src/assets/characters/ is empty.
import type { ImageMetadata } from 'astro';
import { CHARACTER_IDS, type CharacterId, type NoticeKey } from '../types';
import type { Lang } from '../i18n/ui';
import { t } from '../i18n/utils';

/** The widths the play log's stage offers of a character; art whose source is narrower has its own steps, up to the source. */
export const SHOWCASE_WIDTHS = [480, 800, 1000, 1200, 1520];
export const SHOWCASE_ART: Partial<Record<CharacterId, { widths: number[] }>> = {
  ezreal: { widths: [480, 800, 930, 1070, 1280] },
  pengu: { widths: [480, 660, 760, 1000, 1232] },
};
/** Characters that stand on the stage for their game and are not named as favourites (owner ruling 2026-10-06). */
export const SHOWCASE_ONLY: readonly CharacterId[] = ['ezreal', 'pengu'];
/**
 * Who is on the billboard of the game home's street, in the order they come up. The first is part of the street picture, the
 * others are laid over it: src/assets/scene/lights/board-2.avif and so on.
 */
export const BILLBOARD: readonly CharacterId[] = ['remielle', 'eula', 'mona', 'ezreal'];
/**
 * Art file stem per character when it is not the id: Riot art keeps a neutral name (showcase-<n>), so no game or
 * character name reaches a built asset URL. Provenance: src/assets/characters/sources.json.
 */
export const ART_FILES: Partial<Record<CharacterId, string>> = { ezreal: 'showcase-1', pengu: 'showcase-2' };
const ZZZ_CREDIT = ' · © miHoYo (Zenless Zone Zero)';
const RIOT_CREDIT = ' · © Riot Games';
const HOYO_IDS: readonly CharacterId[] = ['remielle', 'eula', 'mona'];
const RIOT_IDS: readonly CharacterId[] = ['ezreal', 'pengu'];

function idFromPath(path: string): CharacterId | null {
  const stem = (path.split('/').pop() ?? '').replace(/\.png$/i, '');
  const mapped = CHARACTER_IDS.find((id) => ART_FILES[id] === stem);
  if (mapped) return mapped;
  // a character with a neutral file name is found only by that name
  return (CHARACTER_IDS as readonly string[]).includes(stem) && ART_FILES[stem as CharacterId] === undefined ? (stem as CharacterId) : null;
}

/** Factory over an import.meta.glob map of '../assets/characters/*.png' (tests pass a plain object). */
export function createCharacterLookup(files: Record<string, ImageMetadata>): {
  art(id: CharacterId): ImageMetadata | undefined;
  available(ids: readonly CharacterId[]): CharacterId[];
  notices(ids: readonly CharacterId[]): NoticeKey[];
} {
  const byId = new Map<CharacterId, ImageMetadata>();
  for (const [path, image] of Object.entries(files)) {
    const id = idFromPath(path);
    if (id !== null && image) byId.set(id, image);
  }
  const available = (ids: readonly CharacterId[]): CharacterId[] => ids.filter((id) => byId.has(id));
  return {
    art: (id) => byId.get(id),
    available,
    notices(ids) {
      const shown = available(ids);
      const hoyo: NoticeKey[] = !shown.some((id) => HOYO_IDS.includes(id))
        ? []
        : shown.includes('remielle')
          ? ['cognosphere', 'zzz-fan-guide', 'fan-content']
          : ['cognosphere', 'fan-content'];
      // Riot's Legal Jibber Jabber notice goes wherever Riot art shows
      return shown.some((id) => RIOT_IDS.includes(id)) ? [...hoyo, 'riot-assets'] : hoyo;
    },
  };
}

/**
 * Test-only build switch for the no-art layouts (batch 4, D-1). `SB_NO_ART=1` (or `all`) builds every page as if no
 * character PNG existed; a comma list of ids (`SB_NO_ART=eula`) drops only those characters, i.e. one missing slot.
 * The e2e run builds `dist-no-art/` with it (playwright.config.ts); the deploy workflow never sets it.
 */
export function withoutArt<T>(files: Record<string, T>, setting: string | undefined): Record<string, T> {
  const value = (setting ?? '').trim();
  if (value === '' || value === '0') return files;
  if (value === '1' || value === 'all') return {};
  const drop = new Set(value.split(',').map((id) => id.trim()));
  return Object.fromEntries(Object.entries(files).filter(([path]) => !drop.has(idFromPath(path) ?? '')));
}

/** Default instance over the committed art (empty when the user did not approve the downloads in Task 2). */
export const characters = createCharacterLookup(
  withoutArt(import.meta.glob<ImageMetadata>('../assets/characters/*.png', { eager: true, import: 'default' }), process.env.SB_NO_ART),
);

/** Visible credit line for art on a page; null when none of `ids` has art. */
export function characterCredit(
  ids: readonly CharacterId[],
  lang: Lang,
  lookup: ReturnType<typeof createCharacterLookup> = characters,
): string | null {
  const shown = lookup.available(ids);
  if (shown.length === 0) return null;
  const riot = shown.some((id) => RIOT_IDS.includes(id)) ? RIOT_CREDIT : '';
  // the line opens with the COGNOSPHERE credit; Riot art alone relies on the footer's Legal Jibber Jabber notice
  if (!shown.some((id) => HOYO_IDS.includes(id))) return null;
  const credit = t(lang, 'favorites.characterCredit');
  return `${credit}${shown.includes('remielle') ? ZZZ_CREDIT : ''}${riot}`;
}
