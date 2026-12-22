import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import GameAchievements from '../../src/components/player-log/GameAchievements.astro';
import { favoriteGameSchema, gameRecordSchema } from '../../src/content/schemas';
import { parseYamlList } from '../../src/content/yaml-loader';
import { ui, type Lang } from '../../src/i18n/ui';
import { recordViews } from '../../src/lib/game-records';
import { containsTrademark } from '../../src/lib/seo';
import { readSource, renderAstro } from './helpers';

const ROOT = process.cwd();
const records = parseYamlList(readFileSync(join(ROOT, 'src/data/game-records.yaml'), 'utf8'), 'records').map((r) => gameRecordSchema.parse(r));
const games = parseYamlList(readFileSync(join(ROOT, 'src/data/favorites.yaml'), 'utf8'), 'games').map((g) => favoriteGameSchema.parse(g));

/** The records as PlayerLogView passes them: the views plus evidence images shaped like createEvidenceLookup's. */
function props(lang: Lang) {
  const views = recordViews(records, games, lang, { tier: ui[lang]['gameRecords.tier'], rank: ui[lang]['gameRecords.rank'] });
  return {
    lang,
    records: views.map((view, i) => {
      const stem = records[i].image.replace(/\.\w+$/, '');
      return {
        ...view,
        evidence: {
          thumb: { src: `/_astro/${stem}.240w.webp`, srcSet: `/_astro/${stem}.240w.webp 240w, /_astro/${stem}.480w.webp 480w`, sizes: '240px', width: 240, height: 135 },
          full: { src: `/_astro/${stem}.1280w.webp`, srcSet: `/_astro/${stem}.640w.webp 640w, /_astro/${stem}.1280w.webp 1280w`, sizes: '92vw', width: 1280, height: 720 },
        },
      };
    }),
  };
}
const render = (lang: Lang) => renderAstro(GameAchievements, { props: props(lang) });
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const triggers = (html: string) => html.match(/<a\b[^>]*data-viewer="[^"]*"[^>]*>/g) ?? [];
const attr = (tag: string | undefined, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag ?? '')?.[1];

describe('GameAchievements (내 게임 업적)', () => {
  it('always renders section#game-achievements with the three records in data order: one panel a game', async () => {
    const html = await render('ko');
    expect(html).toMatch(/<section[^>]*id="game-achievements"[^>]*aria-labelledby="game-ach-title"/);
    expect(html).toMatch(/<h2[^>]*id="game-ach-title"[^>]*>내 게임 업적<\/h2>/);
    expect(html).toMatch(/<ol[^>]*class="game-ach__list[^"]*"[^>]*role="list"/);
    expect([...html.matchAll(/data-records="([^"]*)"/g)].map((m) => m[1])).toEqual(['gm-2026 gm-2025', 'rank-2018']);
    expect(triggers(html).map((tag) => attr(tag, 'data-viewer-id'))).toEqual(['gm-2026', 'gm-2025', 'rank-2018']);
    // a panel is named by its heading
    const names = [...html.matchAll(/<article[^>]*aria-labelledby="([^"]*)"/g)].map((m) => m[1]);
    expect(names).toHaveLength(2);
    for (const id of names) expect(html).toMatch(new RegExp(`<h3[^>]*id="${id}"`));
  });

  it('each panel says what was reached and in which game; each screenshot its account and its labelled date', async () => {
    const html = await render('ko');
    const body = text(html);
    // a title that wraps breaks after its dot, never before it
    expect([...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1])).toEqual(['그랜드마스터 달성', '정규전 전설\u00a0· 최고 293위']);
    // the queue is named once: Hearthstone's is in its title already
    expect([...html.matchAll(/<p[^>]*class="rec__game"[^>]*>([^<]*)<\/p>/g)].map((m) => m[1])).toEqual(['전략적 팀 전투 · 랭크 게임', '하스스톤']);
    expect(body).toContain('루네시드#Lune 본계정 스크린샷 날짜 2026.05.15');
    expect(body).toContain('하트눈#KR1 부계정 스크린샷 저장일 2025.01.02');
    // the only account of a game needs no word about being the main one
    expect(body).toContain('SEK#31221 스크린샷 저장일 2018.12.11');
    expect(html).toMatch(/<b[^>]*lang="en"[^>]*>SEK#31221<\/b>/);
    // a name says which language it is in, on the English page too
    expect(html).toMatch(/<b[^>]*lang="ko"[^>]*>루네시드#Lune<\/b>/);
    expect(html.match(/<time datetime="(\d{4}-\d{2}-\d{2})"/g)).toHaveLength(3);
  });

  it('each panel hangs under its neon sign, which is decoration: the words under it say what it stands for', async () => {
    const html = await render('ko');
    const signs = [...html.matchAll(/<div class="rec__sign" data-sign="(\w+)"[^>]*>\s*<img\b([^>]*)>\s*<\/div>\s*<h3/g)];
    expect(signs.map((m) => m[1])).toEqual(['crown', 'wreath']);
    for (const [, , img] of signs) {
      expect(img).toMatch(/\salt(?:=""|\s|$)/);
      expect(img).toMatch(/loading="lazy"/);
    }
    expect(html).not.toMatch(/rec__tier|<text\b/);
  });

  it('a game without a sign stops the build', async () => {
    const all = props('ko');
    await expect(renderAstro(GameAchievements, { props: { ...all, records: [{ ...all.records[0]!, game: 'lol' }] } })).rejects.toThrow(/no sign for game 'lol'/);
  });

  it('the trigger: data-viewer="game-records", data-viewer-id = the record id, no data-cert-id; no-JS href = a /_astro/ WebP', async () => {
    const html = await render('ko');
    const tags = triggers(html);
    expect(tags).toHaveLength(3);
    for (const tag of tags) {
      expect(attr(tag, 'data-viewer')).toBe('game-records');
      expect(attr(tag, 'href')).toMatch(/^\/_astro\/[a-z0-9-]+\.1280w\.webp$/);
      expect(tag).not.toMatch(/data-cert-id/);
      expect(attr(tag, 'aria-haspopup')).toBe('dialog');
      expect(attr(tag, 'data-viewer-label')).toBe('기록 스크린샷');
      expect(Number(attr(tag, 'data-viewer-w'))).toBeGreaterThan(0);
      expect(Number(attr(tag, 'data-viewer-h'))).toBeGreaterThan(0);
      expect(attr(tag, 'data-viewer-srcset')).toMatch(/ 640w, /);
      expect(attr(tag, 'data-viewer-alt')).toBeTruthy();
    }
    expect(attr(tags[0], 'data-viewer-caption')).toBe('그랜드마스터 달성 · 루네시드#Lune · 2026.05.15');
    expect(attr(tags[2], 'data-viewer-caption')).toBe('정규전 전설 · 최고 293위 · SEK#31221 · 2018.12.11');
    // only the screenshots are links: no other anchor or button in the section
    expect(html.match(/<a\b/g)).toHaveLength(3);
    expect(html).not.toMatch(/<button\b/);
    // three links with the same words are told apart by the record and its account
    expect([...html.matchAll(/class="ev__label"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => text(m[1]))).toEqual([
      '스크린샷 보기 · 그랜드마스터 달성 · 루네시드#Lune', '스크린샷 보기 · 그랜드마스터 달성 · 하트눈#KR1', '스크린샷 보기 · 정규전 전설 · 최고 293위 · SEK#31221',
    ]);
  });

  it('the screenshots are lazy with width and height, inside the trigger, alt = what the screenshot shows', async () => {
    const html = await render('ko');
    const imgs = (html.match(/<img\b[^>]*>/g) ?? []).filter((img) => attr(img, 'alt')); // the signs have no text
    expect(imgs).toHaveLength(3);
    imgs.forEach((img, i) => {
      expect(attr(img, 'loading')).toBe('lazy');
      expect(attr(img, 'decoding')).toBe('async');
      expect(Number(attr(img, 'width'))).toBeGreaterThan(0);
      expect(Number(attr(img, 'height'))).toBeGreaterThan(0);
      expect(attr(img, 'alt')).toBe(records[i].imageAlt.ko.replace(/'/g, '&#39;'));
    });
    // each one sits inside its own trigger, inside a <figure> (the viewer's origin)
    expect(html.match(/<figure class="ev"[^>]*>\s*<a\b[^>]*data-viewer="game-records"[^>]*>\s*<img\b/g)).toHaveLength(3);
  });

  it('no trademark in ids, data-viewer-ids or image URLs; game names only as text', async () => {
    for (const lang of ['ko', 'en'] as const) {
      const html = await render(lang);
      const names = [
        ...[...html.matchAll(/\s(?:id|data-viewer-id|data-records|class)="([^"]*)"/g)].map((m) => m[1]),
        ...[...html.matchAll(/\s(?:href|src|srcset|data-viewer-srcset)="([^"]*)"/g)].map((m) => m[1]),
      ];
      expect(names.length).toBeGreaterThan(20);
      for (const name of names) expect(containsTrademark(name), name).toBe(false);
      expect(text(html)).toContain(lang === 'ko' ? '전략적 팀 전투' : 'Teamfight Tactics');
    }
  });

  it('en renders English titles and labels, the same accounts', async () => {
    const html = await render('en');
    const body = text(html);
    expect(html).toMatch(/<h2[^>]*id="game-ach-title"[^>]*>My game achievements<\/h2>/);
    expect([...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1])).toEqual(['Reached Grandmaster', 'Standard Legend\u00a0· best rank 293']);
    expect(body).toContain('Teamfight Tactics · Ranked');
    expect(body).toContain('루네시드#Lune main account Screenshot date May 15, 2026');
    expect(body).toContain('하트눈#KR1 alt account Screenshot saved Jan 2, 2025');
    expect(body).toContain('SEK#31221 Screenshot saved Dec 11, 2018');
    expect(body.match(/View screenshot/g)).toHaveLength(3);
    expect(body).not.toMatch(/스크린샷|달성|본계정|부계정|정규전|전설|그랜드마스터/);
  });

  it('colours are tokens only, nothing moves by itself, and the signs stay off paper', () => {
    const src = readSource('src/components/player-log/GameAchievements.astro');
    const css = src.slice(src.indexOf('<style>'));
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    expect(css).not.toMatch(/animation|@keyframes/);
    expect(css).toMatch(/@media print \{[\s\S]*\.rec__sign, \.ev__label \{ display: none; \}/);
  });
});
