import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { favoriteGameSchema } from '../../src/content/schemas';
import { parseYamlList } from '../../src/content/yaml-loader';

const yaml = readFileSync(join(process.cwd(), 'src/data/favorites.yaml'), 'utf8');
const games = parseYamlList(yaml, 'games').map((game) => favoriteGameSchema.parse(game));
const by = (id: string) => games.find((game) => game.id === id)!;
const facts = (id: string, lang: 'ko' | 'en') => by(id).meta.map((fact) => `${fact.label[lang]} ${fact.value[lang]}`);

describe('favorites.yaml: the games the owner named, in the owner\'s words', () => {
  it('nine games in the owner\'s order, then Steam, which stays closed until its account shows', () => {
    expect(games.map((game) => game.id)).toEqual(['zzz', 'genshin', 'lol', 'tft', 'dnf', 'cyphers', 'eternal-return', 'hearthstone', 'football-manager', 'steam']);
    expect(games.filter((game) => game.locked).map((game) => game.id)).toEqual(['steam']);
  });

  it('each open game has the start year, the genre or the reason the owner gave, and nothing in place of what was not given', () => {
    expect(by('zzz').why?.ko).toContain('레미엘');
    expect(facts('zzz', 'ko')[0]).toMatch(/^플레이 \d{4}/);
    // owner 2026-09-30: League of Legends since 2012, no sentence; TFT and Hearthstone with genre and reason; Eternal
    // Return since 2024
    expect(by('lol').why).toBeNull();
    expect(facts('lol', 'ko')).toEqual(['플레이 2012 –', '장르 MOBA']);
    expect(facts('tft', 'ko')).toEqual(['장르 전략 · 오토배틀러']);
    expect(by('hearthstone').why?.ko).toContain('최적의 판단');
    expect(facts('eternal-return', 'ko')).toEqual(['플레이 2024 –', '장르 배틀로얄 · MOBA']);
    // 2026-10-09 (owner): Dungeon & Fighter and Cyphers with the reasons the owner picked and their public genre; no start
    // year or favourite character was given
    expect(by('dnf').why?.ko).toContain('타격감 있는 횡스크롤 액션');
    expect([facts('dnf', 'ko'), facts('dnf', 'en')]).toEqual([['장르 횡스크롤 액션 RPG'], ['Genre Side-scrolling action RPG']]);
    expect(by('cyphers').why?.ko).toContain('5대5로 맞붙는 팀 교전');
    expect([facts('cyphers', 'ko'), facts('cyphers', 'en')]).toEqual([['장르 액션 AOS'], ['Genre Action MOBA']]);
    // 2026-10-10 (owner): Football Manager with the owner's reasons and real-life team
    expect(by('football-manager').why?.ko).toContain('스카우팅');
    expect(facts('football-manager', 'ko')).toEqual(['장르 축구 경영 시뮬레이션', '응원 팀 아틀레티코 마드리드']);
  });

  // Published permission was found for these games' art alone (owner 2026-10-06, 2026-10-09, 2026-10-10)
  it('characters stand only for the games whose holders allow it', () => {
    expect(Object.fromEntries(games.filter((game) => game.characters.length > 0).map((game) => [game.id, game.characters.map((c) => c.id)]))).toEqual({
      zzz: ['remielle'], genshin: ['eula', 'mona'], lol: ['ezreal'], tft: ['pengu'],
    });
  });

  it('FavoriteGames.tsx imports no value from the generated data', () => {
    const src = readFileSync(join(process.cwd(), 'src/islands/FavoriteGames.tsx'), 'utf8');
    for (const line of src.match(/^import[^;]*from\s+['"][^'"]*lib\/generated['"];?/gm) ?? []) expect(line).toMatch(/^import type /);
  });
});

describe('favorites.yaml account switches (AL-10; owner answers 2026-10-01, OQ-1 and OQ-2)', () => {
  it('the five tile games are on, dnf, Cyphers, Eternal Return, Hearthstone and Football Manager off; LoL and TFT both read the Riot ID; account stays null', () => {
    expect(Object.fromEntries(games.map((g) => [g.id, g.integration.enabled]))).toEqual({
      zzz: true, genshin: true, lol: true, tft: true, dnf: false, cyphers: false, 'eternal-return': false, hearthstone: false, 'football-manager': false, steam: true,
    });
    expect(games.filter((g) => g.id === 'lol' || g.id === 'tft').map((g) => g.integration.platform)).toEqual(['riot', 'riot']);
    for (const g of games) expect(g.account).toBeNull();
  });

  it('the header comment states the switch, the variables, the data folders and the repository rule', () => {
    const header = yaml.split(/\r?\n/).filter((l) => l.startsWith('#')).join('\n');
    for (const part of ['ACCOUNT_', 'src/lib/account-config.ts', 'src/data/generated/accounts/', 'src/data/generated/links/', '계정 아이콘 배경']) expect(header).toContain(part);
    expect(header).not.toMatch(/@[a-z0-9.-]+\.[a-z]{2,}/i); // no e-mail login in the repository
  });
});
