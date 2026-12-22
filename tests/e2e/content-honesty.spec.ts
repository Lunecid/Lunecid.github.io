import { DOCUMENTS, GOATCOUNTER } from '../../src/config';
import { getVariant } from '../../src/variants';
import { statsMetaFor } from '../../src/data/copy/pages';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'js-yaml';
import { availableAchievements, type AchievementDef } from '../../src/lib/achievements';
import { goatcounterDashboardUrl } from '../../src/lib/analytics';
import { soundAvailability } from '../../src/lib/public-assets';
import { test, expect, basePathOf, realAccountStatus } from './helpers';
import { t } from '../../src/i18n/utils';

/** achievements.yaml minus bgm-on when the BGM file is absent: the same rule as the play log's list (availableAchievements). */
const ACHIEVEMENT_COUNT = availableAchievements(
  load(readFileSync(join(process.cwd(), 'src/data/achievements.yaml'), 'utf8')) as Pick<AchievementDef, 'trigger'>[],
  soundAvailability(),
).length;

// What the pages show is what there is: the document a button names, the games and achievements that exist, the works
// that have a page, and captions that say what their figure shows.

test.describe('the CV button of the bar opens the document that fits the page', () => {
  const navCv = (route: string): string => (basePathOf(route).variant === 'data' ? 'a.data-nav__cv' : 'a.hud-nav__cv');
  const academic = [
    '/game/research/', '/en/game/research/', '/game/research/cog-2026-engagement/', '/en/game/research/cog-2026-engagement/',
    '/data/research/', '/en/data/research/cog-2026-engagement/',
  ];
  const resume = [
    '/game/', '/en/game/', '/game/projects/', '/en/game/projects/', '/game/records/', '/en/game/records/', '/game/player-log/', '/en/game/player-log/',
    '/data/', '/en/data/', '/data/projects/', '/data/records/',
  ];

  for (const route of academic) {
    test(`${route} → Academic CV`, async ({ page }) => {
      await page.goto(route);
      const cv = page.locator(navCv(route));
      await expect(cv).toHaveAttribute('href', DOCUMENTS['cv-academic']);
      await expect(cv).toHaveAttribute('title', 'Academic CV (PDF)');
      await expect(cv).toHaveAccessibleName('Academic CV (PDF)');
    });
  }

  for (const route of resume) {
    test(`${route} → résumé in the page language`, async ({ page }) => {
      await page.goto(route);
      const { lang, variant } = basePathOf(route);
      const name = lang === 'en' ? 'Résumé (PDF)' : '이력서 (PDF)';
      const cv = page.locator(navCv(route));
      await expect(cv).toHaveAttribute('href', DOCUMENTS[getVariant(variant!).documents.resume[lang]]);
      await expect(cv).toHaveAttribute('title', name);
      await expect(cv).toHaveAccessibleName(name);
    });
  }

  for (const route of ['/game/research/', '/en/game/research/']) {
    test(`${route} offers the Academic CV under its title too, and lists no counselling project as ongoing work`, async ({ page }) => {
      await page.goto(route);
      const headerCv = page.locator(`main a[href="${DOCUMENTS['cv-academic']}"]`);
      await expect(headerCv).toHaveCount(1);
      await expect(headerCv).toBeVisible();
      await expect(headerCv).toHaveText(/^Academic CV \(PDF\)/);
      // a real download, not a same-tab navigation to the PDF viewer
      await expect(headerCv).toHaveAttribute('download', '');
      // the course project behind a paper under review stays off the site
      await expect(page.locator('#in-progress li').first()).toBeVisible();
      await expect(page.locator('#in-progress')).not.toContainText(/상담|counsel/i);
    });
  }
});

test.describe('the play log shows only what exists', () => {
  for (const route of ['/game/player-log/', '/en/game/player-log/']) {
    test(route, async ({ page }) => {
      await page.goto(route, { waitUntil: 'load' });
      // the nine favourites with an introduction; a game without one stays out of the list
      await expect(page.locator('#favorite-games [role="tab"]')).toHaveCount(9);
      await expect(page.locator('#favorite-games [role="tab"][aria-disabled="true"]')).toHaveCount(0);
      await page.locator('#favorite-games').scrollIntoViewIfNeeded();
      await expect(page.locator('#favorite-games .fg__art[data-on="true"]')).toHaveCount(1);
      // each of the owner's three records comes with the screenshot that proves it
      await expect(page.locator('#game-achievements [data-viewer="game-records"]')).toHaveCount(3);
      // one tile per linked account the build shows (none locally; on CI the owner's ACCOUNT_* variables)
      const shown = realAccountStatus().platforms.filter((p) => p.state === 'shown').length;
      await expect(page.locator('#membership .acct-tile')).toHaveCount(shown);
      await expect(page.locator('#membership')).toBeVisible();
      await expect(page.locator('.phead__lead')).not.toContainText(/파이프라인|pipeline/i);
      // The BGM file ships, so the sound achievement is reachable and listed (every entry of achievements.yaml).
      await expect(page.locator('#site-achievements')).toBeVisible();
      await expect(page.locator('#site-achievements [data-ach-id="sound-on"]')).toHaveCount(1);
      await expect(page.locator('#site-achievements [data-ach-id]')).toHaveCount(ACHIEVEMENT_COUNT);
      const hint = route.startsWith('/en/') ? 'Menu → 한국어' : '메뉴 → English';
      await expect(page.locator('#site-achievements [data-ach-id="bilingual"]')).toContainText(hint);
      // the line for visitors without JavaScript stays hidden when it runs
      await expect(page.locator('#site-achievements .site-ach__nojs')).toBeHidden();
    });
  }
});

test.describe('/stats/ says whether visits are counted, and it is so', () => {
  for (const route of ['/stats/', '/en/stats/']) {
    test(route, async ({ page }) => {
      const { lang } = basePathOf(route);
      const { code } = GOATCOUNTER;
      await page.goto(route);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', statsMetaFor(code)[lang].description);
      await expect(page.locator('script[data-goatcounter]')).toHaveCount(code === null ? 0 : 1);
      await expect(page.locator('footer a[href$="/stats/"]')).toHaveCount(1);
      const offline = page.locator('[data-stats-offline]');
      if (code === null) {
        await expect(offline).toContainText(t(lang, 'stats.offline'));
        await expect(offline.locator(`a[href="${lang === 'en' ? '/en/privacy/' : '/privacy/'}"]`)).toBeVisible();
      } else {
        await expect(offline).toHaveCount(0);
        await expect(page.locator(`main a[href="${goatcounterDashboardUrl(code)}"]`)).toBeVisible();
      }
    });
  }
});

test.describe('works and their pages', () => {
  for (const route of ['/game/projects/', '/en/game/projects/', '/data/projects/', '/en/data/projects/']) {
    test(`${route}: the one work without a page has no link, and says what the owner did in it`, async ({ page }) => {
      await page.goto(route);
      const { lang } = basePathOf(route);
      const plain = page.locator('#project-grid > li:not(:has(a[href]))');
      await expect(plain).toHaveCount(1);
      await expect(plain.locator('h3')).toHaveText(lang === 'en' ? 'Seoul Apartment Price Prediction' : '서울 아파트 매매가 예측');
      for (const words of lang === 'en' ? ['person team', 'data processing'] : ['4인 팀', '데이터 처리']) await expect(plain).toContainText(words);
      await expect(page.locator('a[href*="seoul-apartment-automl"]')).toHaveCount(0);
      for (const slug of ['kbo-attendance', 'resort-menu-demand']) await expect(page.locator(`#project-grid a[href$="/projects/${slug}/"]`)).toHaveCount(1);
      const github = page.locator('#github');
      if ((await github.count()) > 0) {
        // two repositories the owner keeps out of the list
        await expect(github).not.toContainText(/AudioSync|TIL/);
        if (lang === 'en') expect(await github.innerText()).not.toMatch(/[가-힣]/);
      }
    });
  }

  // each version closes a work's page with the words for its own reader: a game team, or a lab
  for (const route of [
    '/game/projects/school-zone-blindspots/', '/en/game/projects/kickick-park/', '/game/projects/youth-startup-location/',
    '/data/projects/school-zone-blindspots/', '/en/data/projects/kickick-park/', '/data/projects/youth-startup-location/',
  ]) {
    test(`${route}: the text ends with what the work means to this version's reader`, async ({ page }) => {
      await page.goto(route);
      const { lang, variant } = basePathOf(route);
      const last = page.locator('main .sect').last();
      await expect(last.locator('h2')).toHaveText(t(lang, variant === 'game' ? 'project.forGameTeams' : 'project.researchContribution'));
      await expect(last.locator('.prose')).toBeVisible();
      expect((await last.locator('.prose').innerText()).length).toBeGreaterThan(40);
      await expect(page.locator(variant === 'game' ? '#research-contribution' : '#for-game-teams')).toHaveCount(0);
    });
  }

  // the numbers of figure 1 are dashboard totals; an earlier caption called them scores
  for (const route of ['/game/projects/kickick-park/', '/data/projects/kickick-park/']) {
    test(`${route}: the caption of figure 1 says totals, not scores`, async ({ page }) => {
      await page.goto(route);
      const caption = page.locator('#figure-1 figcaption');
      await expect(caption).toBeVisible();
      await expect(caption).toContainText('합계');
      await expect(caption).not.toContainText('점수');
    });
  }
});
