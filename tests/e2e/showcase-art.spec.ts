// Whose pictures stand on the stage of favourite games. Riot allows its art, so League of Legends has Ezreal and TFT has
// Pengu; for the other games no such permission was found, so they hang a sign instead. Riot's notice stands in the footer
// wherever that art is on the page, and no built file is named after a game or a character.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ui } from '../../src/i18n/ui';
import { containsTrademark } from '../../src/lib/seo';
import { test, expect, openAt, type Box } from './helpers';

const GAMES = {
  ko: { lol: '리그 오브 레전드', tft: '전략적 팀 전투', hearthstone: '하스스톤', er: '이터널 리턴', dnf: '던전앤파이터', cyphers: '사이퍼즈', fm: '풋볼 매니저 시리즈' },
  en: { lol: 'League of Legends', tft: 'Teamfight Tactics', hearthstone: 'Hearthstone', er: 'Eternal Return', dnf: 'Dungeon & Fighter', cyphers: 'Cyphers', fm: 'Football Manager' },
} as const;

for (const [lang, route] of [['ko', '/game/player-log/'], ['en', '/en/game/player-log/']] as const) {
  test(`${route}: Ezreal for League of Legends, Pengu for TFT, a sign and no character for the games without permission; the Riot notice is in the footer`, async ({ page }) => {
    await openAt(page, route, 1280);
    await page.locator('#favorite-games').scrollIntoViewIfNeeded();
    // client:visible: a click before the island runs is lost
    await expect(page.locator('#favorite-games astro-island:not([ssr])')).toHaveCount(1);
    const pick = (name: string) => page.getByRole('tab', { name, exact: true }).click();
    const lit = page.locator('.fg__art[data-on="true"]');
    const drawn = () => lit.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    for (const [key, who, file] of [['lol', 'ezreal', 'showcase-1'], ['tft', 'pengu', 'showcase-2']] as const) {
      await pick(GAMES[lang][key]);
      await expect(lit, key).toHaveCount(1);
      await expect(lit, key).toHaveAttribute('data-who', who);
      await expect(lit.locator('img'), key).toHaveAttribute('src', new RegExp(`/_astro/${file}\\.`));
      await expect(lit.locator('img'), key).toHaveAttribute('alt', '');
      await expect.poll(drawn, { message: key }).toBe(true);
    }
    for (const key of ['hearthstone', 'er', 'dnf', 'cyphers', 'fm'] as const) {
      await pick(GAMES[lang][key]);
      await expect(lit, key).toHaveCount(1);
      await expect(lit, `${key}: a sign, no character`).toHaveClass(/fg__art--sign/);
      await expect(lit.locator('img'), `${key}: an inline drawing, no picture file`).toHaveAttribute('src', /^data:image\/svg\+xml/);
      await expect.poll(drawn, { message: key }).toBe(true);
    }
    // the row of favourites holds the owner's three characters, never the two that only stand for their game
    expect(await page.locator('.fg__who .fg__face').evaluateAll((faces) => faces.map((face) => (face as HTMLElement).dataset.who))).toEqual(['remielle', 'eula', 'mona']);
    await expect(page.locator('.site-footer__notices')).toContainText(ui.en['notice.riotAssets']);
    await expect(page.locator('.fg__credit')).toContainText('© Riot Games');
    // the credit lies over the foot of the art, never over the games, their words or the characters
    const boxOf = async (selector: string): Promise<Box> => (await page.locator(selector).boundingBox())!;
    const credit = await boxOf('.fg__credit');
    for (const selector of ['.fg__list', '.fg__game[data-on="true"]', '.fg__cast']) {
      const other = await boxOf(selector);
      const apart = credit.y >= other.y + other.height || other.y >= credit.y + credit.height || credit.x >= other.x + other.width || other.x >= credit.x + credit.width;
      expect(apart, `the credit stands clear of ${selector}`).toBe(true);
    }
  });
}

test('built showcase art names are neutral: no character, game or trademark name under dist/_astro', () => {
  const names = readdirSync(join(process.cwd(), 'dist/_astro'));
  expect(names.filter((n) => n.startsWith('showcase-')).length, 'the showcase files are built').toBeGreaterThan(0);
  expect(names.filter((n) => /ezreal|pengu/i.test(n) || containsTrademark(n))).toEqual([]);
});
