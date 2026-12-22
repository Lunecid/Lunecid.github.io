import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { preloadImage, type IslandImage } from '../../src/lib/island-image';
import { playSfx } from '../../src/lib/sound';

vi.mock('../../src/lib/island-image', () => ({ preloadImage: vi.fn(() => Promise.resolve()) }));
vi.mock('../../src/lib/sound', () => ({ playSfx: vi.fn(() => Promise.resolve()) }));

import FavoriteGames, { type FavoriteCharacter, type FavoriteGame, type FavoriteGamesProps } from '../../src/islands/FavoriteGames';

const img = (id: string): IslandImage => ({ src: `/${id}.webp`, srcSet: `/${id}-480.webp 480w`, avifSrcSet: `/${id}-480.avif 480w`, sizes: '90rem', width: 1600, height: 900 });
const who = (id: FavoriteCharacter['id'], name: string, favorite = true): FavoriteCharacter => ({ id, name, art: img(id), favorite });

const GAMES: FavoriteGame[] = [
  { id: 'zzz', name: '젠레스 존 제로', from: 'Zenless Zone Zero · HoYoverse', why: '도시 판타지 세계관을 좋아합니다.', facts: [{ label: '플레이', value: '2024 –' }], icon: { src: '/i1.webp', srcSet: '/i1@2.webp 2x' }, characters: [who('remielle', '레미엘')], sign: null },
  { id: 'genshin', name: '원신', from: 'Genshin Impact · HoYoverse', why: '열린 세계를 탐험합니다.', facts: [], icon: { src: '/i2.webp' }, characters: [who('eula', '유라'), who('mona', '모나')], sign: null },
  { id: 'lol', name: '리그 오브 레전드', from: 'League of Legends · Riot Games', why: null, facts: [{ label: '포지션', value: '원딜' }], icon: { src: '/i3.webp' }, characters: [who('ezreal', '이즈리얼', false)], sign: null },
  { id: 'dnf', name: '던전앤파이터', from: 'Dungeon & Fighter · Neople', why: '타격감을 좋아합니다.', facts: [], icon: { src: '/i5.svg' }, characters: [], sign: '/i5.svg' },
];
const props = (over: Partial<FavoriteGamesProps> = {}): FavoriteGamesProps => ({
  games: GAMES,
  labels: { list: '좋아하는 게임 목록', characters: '최애 캐릭터' },
  credit: '캐릭터 이미지 © COGNOSPHERE · 팬 콘텐츠',
  ...over,
});

const tabs = () => screen.getAllByRole('tab');
const words = (root: ParentNode) => root.querySelector('.fg__game[data-on="true"] h3')?.textContent;
/** Who stands on the stage: a character's id, "sign", or nothing yet. */
const onStage = (root: ParentNode) => [...root.querySelectorAll('.fg__arts > [data-on="true"]')].map((el) => el.getAttribute('data-who') ?? 'sign');

beforeEach(() => {
  vi.mocked(playSfx).mockClear();
  vi.mocked(preloadImage).mockReset();
  vi.mocked(preloadImage).mockImplementation(() => Promise.resolve());
});

describe('FavoriteGames: what the server sends', () => {
  const html = renderToString(<FavoriteGames {...props()} />);
  const doc = new DOMParser().parseFromString(html, 'text/html');

  it('has every game’s words: name, English name and studio, why, facts', () => {
    const games = [...doc.querySelectorAll('.fg__game')];
    expect(games.map((el) => el.querySelector('h3')?.textContent)).toEqual(GAMES.map((game) => game.name));
    expect(games.map((el) => el.querySelector('.fg__from[lang="en"]')?.textContent)).toEqual(GAMES.map((game) => game.from));
    expect(games.map((el) => el.querySelector('.fg__why')?.textContent ?? null)).toEqual(GAMES.map((game) => game.why));
    expect([...games[0].querySelectorAll('dt, dd')].map((el) => el.textContent)).toEqual(['플레이', '2024 –']);
  });

  it('names no panel after a tab that is hidden without JavaScript, and offers no control that does nothing', () => {
    expect(doc.querySelector('[role="tabpanel"], .fg__game[tabindex], .fg__game[aria-labelledby]')).toBeNull();
    const cast = [...doc.querySelectorAll('.fg__who')];
    expect(cast.map((el) => el.textContent?.replace(/<[^>]*>/g, ''))).toEqual(['레미엘 젠레스 존 제로', '유라 원신', '모나 원신']); // each with the game it is from
    for (const el of cast) {
      expect(el.hasAttribute('disabled')).toBe(true);
      expect(el.hasAttribute('aria-pressed')).toBe(false);
    }
  });

  it('keeps the characters out of the first load: their pictures are in <noscript> only, the stage is empty', () => {
    expect(doc.querySelector('.fg__arts')?.childElementCount).toBe(0);
    expect(html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '')).not.toMatch(/remielle\.webp|eula\.webp|mona\.webp|ezreal\.webp/);
    expect(html.match(/<noscript>/g)).toHaveLength(3);
  });

  it('is what the first client render draws, and hydration replaces no words', async () => {
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const panel = host.querySelector('.fg__game');
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(host, <FavoriteGames {...props()} />, { onRecoverableError: (e) => errors.push(e) });
      });
      expect(errors).toEqual([]);
      expect(consoleError).not.toHaveBeenCalled();
      expect(within(host).getByRole('tabpanel', { name: '젠레스 존 제로' })).toBe(panel);
    } finally {
      consoleError.mockRestore();
      act(() => root?.unmount());
      host.remove();
    }
  });
});

describe('FavoriteGames: the list is a tab list', () => {
  it('one tab a game, the first one picked, one tab stop, each tab bound to its panel', () => {
    const { container } = render(<FavoriteGames {...props()} />);
    expect(screen.getByRole('tablist', { name: '좋아하는 게임 목록' })).toHaveAttribute('aria-orientation', 'vertical');
    expect(tabs().map((tab) => tab.textContent)).toEqual(GAMES.map((game) => game.name));
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false']);
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1]);
    for (const tab of tabs()) {
      const panel = container.querySelector(`#${CSS.escape(tab.getAttribute('aria-controls') ?? '')}`);
      expect(panel).toHaveAttribute('role', 'tabpanel');
      expect(panel).toHaveAttribute('aria-labelledby', tab.id);
    }
    // only the picked game's panel is a tab stop
    expect([...container.querySelectorAll('[role="tabpanel"]')].map((el) => el.getAttribute('tabindex'))).toEqual(['0', null, null, null]);
  });

  it.each([
    ['?game=2', '원신', '1'],
    ['?game=4', '던전앤파이터', '3'],
    ['?game=99', '젠레스 존 제로', '0'],
    ['?game=x', '젠레스 존 제로', '0'],
    ['', '젠레스 존 제로', '0'],
  ])('a tile of the home opens its game by its place in the list: "%s" shows %s', (search, name, place) => {
    window.history.replaceState(null, '', `/game/player-log/${search}#favorite-games`);
    const { container } = render(<FavoriteGames {...props()} />);
    expect(words(container)).toBe(name);
    expect(tabs().findIndex((tab) => tab.getAttribute('aria-selected') === 'true')).toBe(Number(place));
    expect(tabs().findIndex((tab) => tab.tabIndex === 0), 'the arrow keys start there').toBe(Number(place));
    window.history.replaceState(null, '', '/');
  });

  it('the icons are decoration and lazy', () => {
    const { container } = render(<FavoriteGames {...props()} />);
    const icons = [...container.querySelectorAll('.fg__tab img')];
    expect(icons.map((el) => el.getAttribute('src'))).toEqual(GAMES.map((game) => game.icon.src));
    for (const icon of icons) {
      expect(icon).toHaveAttribute('alt', '');
      expect(icon).toHaveAttribute('loading', 'lazy');
      expect(icon).toHaveAttribute('width');
      expect(icon).toHaveAttribute('height');
    }
  });

  it('arrows, Home and End move the focus only, around the ends; Enter picks', async () => {
    const user = userEvent.setup();
    const { container } = render(<FavoriteGames {...props()} />);
    act(() => tabs()[0].focus());
    await user.keyboard('{ArrowDown}');
    expect(tabs()[1]).toHaveFocus();
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([-1, 0, -1, -1]);
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(tabs()[3]).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tabs()[0]).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(tabs()[3]).toHaveFocus();
    await user.keyboard('{Home}{ArrowRight}');
    expect(words(container)).toBe('젠레스 존 제로');
    expect(playSfx).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(tabs()[1]).toHaveAttribute('aria-selected', 'true');
    expect(words(container)).toBe('원신');
    expect(playSfx).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledWith('select');
  });

  it('a game without a character hangs its sign on the stage', async () => {
    const user = userEvent.setup();
    const { container } = render(<FavoriteGames {...props()} />);
    await user.click(tabs()[3]);
    expect(words(container)).toBe('던전앤파이터');
    expect(onStage(container)).toEqual(['sign']);
    expect(container.querySelector('.fg__art--sign img')).toHaveAttribute('src', '/i5.svg');
  });
});

describe('FavoriteGames: who stands on the stage', () => {
  it('the first game’s character comes once the island runs; a picked one comes when its picture is ready', async () => {
    const user = userEvent.setup();
    let release: () => void = () => undefined;
    vi.mocked(preloadImage).mockImplementation((image) => (image.src === '/eula.webp' ? new Promise<void>((done) => { release = done; }) : Promise.resolve()));
    const { container } = render(<FavoriteGames {...props()} />);
    await waitFor(() => expect(onStage(container)).toEqual(['remielle']));
    await user.click(tabs()[1]);
    // the words are there at once, the picture is still decoding
    expect(words(container)).toBe('원신');
    expect(onStage(container)).toEqual([]);
    await act(async () => release());
    await waitFor(() => expect(onStage(container)).toEqual(['eula']));
    // the character seen before stays mounted, so a second look needs no second decode
    expect(container.querySelector('.fg__art[data-who="remielle"]')).toHaveAttribute('data-on', 'false');
  });

  it('a picture that is ready only after another pick stays off the stage', async () => {
    const user = userEvent.setup();
    let release: () => void = () => undefined;
    vi.mocked(preloadImage).mockImplementation((image) => (image.src === '/eula.webp' ? new Promise<void>((done) => { release = done; }) : Promise.resolve()));
    const { container } = render(<FavoriteGames {...props()} />);
    await user.click(tabs()[1]);
    await user.click(tabs()[2]);
    await act(async () => release());
    await waitFor(() => expect(onStage(container)).toEqual(['ezreal']));
    expect(words(container)).toBe('리그 오브 레전드');
  });

  it('the stage is decoration: the words say who it is', () => {
    const { container } = render(<FavoriteGames {...props()} />);
    expect(container.querySelector('.fg__arts')).toHaveAttribute('aria-hidden', 'true');
  });

  it('the favourite characters: only the favourites, one pressed, and a pick brings its game along', async () => {
    const user = userEvent.setup();
    const { container } = render(<FavoriteGames {...props()} />);
    const cast = within(screen.getByRole('group', { name: '최애 캐릭터' }));
    expect(cast.getAllByRole('button').map((el) => el.textContent)).toEqual(['레미엘 젠레스 존 제로', '유라 원신', '모나 원신']);
    expect(cast.getAllByRole('button').map((el) => el.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    await user.click(cast.getByRole('button', { name: /^모나/ }));
    expect(cast.getAllByRole('button').map((el) => el.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(tabs()[1]).toHaveAttribute('aria-selected', 'true');
    expect(words(container)).toBe('원신');
    await waitFor(() => expect(onStage(container)).toEqual(['mona']));
    // the same game, its other character
    await user.click(cast.getByRole('button', { name: /^유라/ }));
    await waitFor(() => expect(onStage(container)).toEqual(['eula']));
    expect(playSfx).toHaveBeenCalledTimes(2);
    // a second press on the one that is there does nothing
    await user.click(cast.getByRole('button', { name: /^유라/ }));
    expect(playSfx).toHaveBeenCalledTimes(2);
    // a game without a favourite presses none of them
    await user.click(tabs()[2]);
    expect(cast.getAllByRole('button').map((el) => el.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false']);
  });

  it('works without any picture (a build whose art is withheld): no stage, no row of characters', async () => {
    const user = userEvent.setup();
    const bare = GAMES.map((game) => ({ ...game, characters: [] }));
    const { container } = render(<FavoriteGames {...props({ games: bare, credit: null })} />);
    expect(screen.queryByRole('group')).toBeNull();
    expect(onStage(container)).toEqual([]);
    expect(container.querySelector('.fg__credit')).toBeNull();
    await user.click(tabs()[1]);
    expect(words(container)).toBe('원신');
  });
});

describe('FavoriteGames: the credit and the styles', () => {
  it('the credit breaks only between its parts, and "©" stays with its owner', () => {
    const { container } = render(<FavoriteGames {...props()} />);
    const credit = container.querySelector('.fg__credit');
    expect(credit?.textContent?.replace(/\u00a0/g, ' ')).toBe('캐릭터 이미지 © COGNOSPHERE · 팬 콘텐츠');
    expect(credit?.textContent).toContain('©\u00a0COGNOSPHERE');
    expect(credit?.querySelectorAll('.fg__credit-part')).toHaveLength(2);
  });

  const css = readFileSync(join(process.cwd(), 'src/islands/FavoriteGames.css'), 'utf8');

  it('the panels share one cell only with JavaScript and on a screen, so no-JS and paper show every game', () => {
    expect(css).toMatch(/@media screen \{\s*html\.js \.fg__game \{ grid-area: [^}]*\}\s*html\.js \.fg__game\[data-on="false"\] \{ visibility: hidden; \}\s*\}/);
    // beside the panels only the bold copy of a tab's name, which keeps its width, is hidden this way
    expect(css.replace(/\.fg__label::after \{[^}]*\}/, '').match(/visibility: hidden/g)).toHaveLength(1);
    expect(css).toMatch(/html:not\(\.js\) \.fg__arts \{ display: none; \}/);
  });

  it('the pointer never recolours a picked item: its ink belongs to its yellow ground', () => {
    const pointer = css.match(/\.fg__(?:tab|who)[^\s,{]*:(?:hover|active)/g)!;
    expect(pointer.length).toBeGreaterThanOrEqual(6);
    for (const selector of pointer) expect(selector).toMatch(/\[aria-(?:selected|pressed)="false"\]/);
  });

  it('both ways of asking for less motion stop the entrance', () => {
    expect(css).toMatch(/:root\[data-motion="reduce"\] \.fg__art\[data-on\] \{ transition: none; animation: none; \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.fg__art\[data-on\] \{ transition: none; animation: none; \} \}/);
  });
});
