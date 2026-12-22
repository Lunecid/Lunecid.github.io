// src/data/copy/player-log.ts — the play log's own words. The status window takes its title, its labels and the role from
// the home's (home.ts), so the two windows say the same.
import type { Localized } from '../../i18n/utils';

interface PlayerLogCopy {
  status: { name: string; favorite: { label: string; value: string }; talk: string };
  accounts: { hint: string };
}

export const playerLogCopy: Localized<PlayerLogCopy> = {
  ko: {
    status: {
      name: '백성은 · Lunecid',
      favorite: { label: '최애 캐릭터', value: '레미엘 · 유라 · 모나' },
      talk: '{pub.cog-2026-engagement.venueShort} {pub.cog-2026-engagement.format}',
    },
    accounts: { hint: '카드를 누르면 계정 정보를 볼 수 있습니다.' },
  },
  en: {
    status: {
      name: 'Seongeun Baek · Lunecid',
      favorite: { label: 'Favorite characters', value: 'Remielle · Eula · Mona' },
      talk: '{pub.cog-2026-engagement.venueShort} {pub.cog-2026-engagement.format}',
    },
    accounts: { hint: 'Press a card to see the account.' },
  },
};
