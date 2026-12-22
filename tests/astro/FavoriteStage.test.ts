import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import FavoriteStage from '../../src/components/player-log/FavoriteStage.astro';
import { favoriteGameSchema } from '../../src/content/schemas';
import { parseYamlList } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import { characterCredit } from '../../src/lib/characters';
import { renderAstro } from './helpers';

// jsdom ships no type declarations; the node project only needs its parser here.
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new (html: string) => { window: { document: Document } } };
const games = parseYamlList(readFileSync(join(process.cwd(), 'src/data/favorites.yaml'), 'utf8'), 'games').map((g) => favoriteGameSchema.parse(g));
const shown = games.filter((game) => !game.locked);
const ART = ['remielle', 'eula', 'mona', 'ezreal', 'pengu'] as const;

const render = (lang: Lang) =>
  renderAstro(FavoriteStage, {
    props: { lang, title: lang === 'ko' ? '좋아하는 게임' : 'Favorite games', games: shown, credit: characterCredit(ART, lang) },
    url: lang === 'en' ? '/en/game/player-log/' : '/game/player-log/',
  });
const words = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe('FavoriteStage (좋아하는 게임)', () => {
  let html = '';
  let doc: Document;
  beforeAll(async () => {
    html = await render('ko');
    doc = new JSDOM(html).window.document;
  });

  it('one section named by its h2; the island runs when it comes into view', () => {
    const section = doc.querySelector('section#favorite-games');
    expect(section?.getAttribute('aria-labelledby')).toBe('fg-title');
    expect(words(doc.querySelector('h2#fg-title'))).toBe('좋아하는 게임');
    expect(section?.querySelector('astro-island')?.getAttribute('client')).toBe('visible');
  });

  it('every open game with its own icon, its words and its facts', () => {
    const tabs = [...doc.querySelectorAll('[role="tab"]')];
    expect(tabs.map((tab) => words(tab))).toEqual(shown.map((game) => game.title.ko));
    const icons = tabs.map((tab) => tab.querySelector('img')?.getAttribute('src'));
    expect(new Set(icons).size).toBe(shown.length);
    const panels = [...doc.querySelectorAll('.fg__game')];
    expect(panels.map((el) => words(el.querySelector('h3')))).toEqual(shown.map((game) => game.title.ko));
    expect(panels.map((el) => words(el.querySelector('.fg__from')))).toEqual(shown.map((game) => `${game.title.en} · ${game.studio}`));
    shown.forEach((game, i) => expect(words(panels[i])).toContain(words(new JSDOM(`<p>${game.why?.ko ?? ''}</p>`).window.document.body)));
  });

  it('loses no fact: one that only names the favourite characters is told by their row, each with the game it is from', () => {
    const cast = [...doc.querySelectorAll('.fg__who')];
    const games = cast.map((el) => el.querySelector('small')!.textContent);
    const row = cast.map((el, i) => words(el)!.slice(0, -games[i]!.length).trim());
    expect(row).toEqual(['레미엘', '유라', '모나']);
    expect(games).toEqual(['젠레스 존 제로', '원신', '원신']);
    const panels = [...doc.querySelectorAll('.fg__game')];
    shown.forEach((game, i) => {
      const facts = [...panels[i].querySelectorAll('dl > div')].map((el) => `${words(el.querySelector('dt'))}: ${words(el.querySelector('dd'))}`);
      for (const fact of game.meta) {
        const told = fact.value.ko.split(' · ').every((name) => row.includes(name));
        expect(facts.includes(`${fact.label.ko}: ${fact.value.ko}`), `${game.id} ${fact.label.ko}`).toBe(!told);
      }
    });
  });

  it('no picture of the section loads before it is near: icons and street are lazy, the characters are not in the page yet', () => {
    const images = [...doc.querySelectorAll('img')].filter((img) => !img.closest('noscript'));
    expect(images.length).toBeGreaterThan(shown.length);
    for (const img of images) {
      expect(img.getAttribute('loading'), img.outerHTML.slice(0, 120)).toBe('lazy');
      expect(img.getAttribute('alt')).toBe('');
      expect(Number(img.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(img.getAttribute('height'))).toBeGreaterThan(0);
    }
    expect(doc.querySelector('.fg__arts')?.childElementCount).toBe(0);
  });

  it('our own signs hang on the stage without the square their small tile lies on; an official mark stays the file it is', () => {
    const props = doc.querySelector('astro-island')?.getAttribute('props') ?? '';
    const found = [...props.matchAll(/"id":\[0,"([a-z-]+)"\](?:(?!"sign":).)*"sign":\[0,(null|"[^"]*")\]/g)].map((m) => [m[1], JSON.parse(m[2]) as string | null] as const);
    expect(found.map(([id]) => id)).toEqual(shown.map((game) => game.id));
    const signs = new Map(found.filter(([, sign]) => sign !== null) as [string, string][]);
    expect([...signs.keys()]).toEqual(['dnf', 'cyphers', 'eternal-return', 'hearthstone', 'football-manager']);
    const icon = (id: string) => doc.querySelectorAll('[role="tab"] img')[shown.findIndex((game) => game.id === id)]?.getAttribute('src');
    expect(signs.get('hearthstone')).toBe(icon('hearthstone'));
    signs.delete('hearthstone');
    for (const [id, sign] of signs) {
      expect(sign, id).not.toBe(icon(id));
      const svg = decodeURIComponent(sign.replace('data:image/svg+xml,', ''));
      expect(svg, id).toMatch(/^<svg [^>]*viewBox="-4 -4 108 108"/);
      expect(svg, id).not.toContain('<rect');
    }
  });

  it('the rights holders of the characters are named under them', () => {
    const credit = words(doc.querySelector('.fg__credit'))?.replace(/\u00a0/g, ' ');
    expect(credit).toBe(characterCredit(ART, 'ko'));
    for (const owner of ['COGNOSPHERE', 'miHoYo', 'Riot Games']) expect(credit).toContain(owner);
  });

  it('en: English names and words, the studio alone under the name', async () => {
    const en = new JSDOM(await render('en')).window.document;
    expect([...en.querySelectorAll('[role="tab"]')].map((tab) => words(tab))).toEqual(shown.map((game) => game.title.en));
    expect([...en.querySelectorAll('.fg__from')].map((el) => words(el))).toEqual(shown.map((game) => game.studio));
    expect(en.querySelector('#favorite-games')?.textContent).not.toMatch(/\p{Script=Hangul}/u);
  });
});
