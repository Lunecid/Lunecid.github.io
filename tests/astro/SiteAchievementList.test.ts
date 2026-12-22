import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import SiteAchievementList from '../../src/components/player-log/SiteAchievementList.astro';
import { achievementSchema } from '../../src/content/schemas';
import { parseYamlList } from '../../src/content/yaml-loader';
import { ui } from '../../src/i18n/ui';
import { readSource, renderAstro } from './helpers';

const defs = parseYamlList(readFileSync(join(process.cwd(), 'src/data/achievements.yaml'), 'utf8')).map((a) => achievementSchema.parse(a));
const item = (html: string, id: string) => html.match(new RegExp(`<li[^>]*data-ach-id="${id}"[^>]*>([\\s\\S]*?)</li>`))?.[1] ?? '';
const withoutTemplate = (s: string) => s.replace(/<template[\s\S]*?<\/template>/g, '');

describe('SiteAchievementList', () => {
  it('one item per achievement; hidden ones show ??? and keep real text in a template; progress counter and storage note', async () => {
    const html = await renderAstro(SiteAchievementList, { props: { lang: 'ko', defs } });
    expect(html).toMatch(/<section[^>]*id="site-achievements"/);
    expect(html.match(/data-ach-id="/g)).toHaveLength(defs.length);

    const konami = item(html, 'konami');
    expect(withoutTemplate(konami)).toContain(ui.ko['achievement.hiddenTitleSr']);
    expect(withoutTemplate(konami)).toContain('고전 게임의 비밀 커맨드를 키보드로 입력해 보세요.');
    expect(withoutTemplate(konami)).not.toContain('↑↑↓↓←→←→BA');
    // a hidden row's description is its hint, so base.css hides it without JS like .site-ach__hint
    expect(withoutTemplate(konami)).toMatch(/class="[^"]*\bsite-ach__desc--hint\b/);
    expect(konami).toMatch(/<template[^>]*data-ach-real[^>]*>[\s\S]*↑↑↓↓←→←→BA[\s\S]*코나미 커맨드를 입력했습니다\.[\s\S]*<\/template>/);

    expect(withoutTemplate(konami)).not.toContain('코나미 커맨드를 입력했습니다.');
    expect(item(html, 'game-over')).toBe('');

    const reader = item(html, 'abstract-reader');
    expect(reader).toContain('초록 펼치기');
    expect(reader).toContain('논문 초록을 펼쳐 읽었습니다.');
    expect(reader).not.toContain('<template');

    expect(html).toMatch(new RegExp(`data-ach-progress[^>]*>0 \\/ ${defs.length} 달성<`));
    expect(html).toContain('data-template="{n} / {total} 달성"');
    expect(html).toContain('달성 기록은 이 브라우저에만 저장됩니다.');
    expect(html.match(/data-ach-state="locked"/g)).toHaveLength(defs.length);
    expect(html).toMatch(/<script[^>]*type="module"/);
  });

  it('the abstract achievement names no single page (it fires on /, /research/ and /records/)', () => {
    const reader = defs.find((d) => d.id === 'abstract-reader');
    expect(reader).toBeDefined();
    for (const lang of ['ko', 'en'] as const) {
      for (const text of [reader!.description[lang], reader!.hint[lang]]) {
        expect(text, `${lang}: ${text}`).not.toMatch(/연구 페이지|연구 목록|기록 페이지|홈|Research page|research list|Records page|home/i);
      }
    }
  });

  it('Hangul inside English achievement text is marked lang="ko"', async () => {
    const html = await renderAstro(SiteAchievementList, { props: { lang: 'en', defs } });
    expect(item(html, 'bilingual')).toMatch(/<span(?=[^>]*\blang="ko")[^>]*>한국어<\/span>/);
    const untagged = html
      .replace(/<span(?=[^>]*\blang="ko")[^>]*>[^<]*<\/span>/g, '')
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<style[\s\S]*?<\/style>/g, '');
    expect(untagged.match(/\p{Script=Hangul}+/gu)).toBeNull();
    // Korean pages are lang="ko" already: no extra spans there.
    const ko = await renderAstro(SiteAchievementList, { props: { lang: 'ko', defs } });
    expect(ko).not.toMatch(/<span(?=[^>]*\blang="ko")/);
  });

  it('each item has its sign: unlit, or "?" for the secret one; the way to reach it is in words', async () => {
    const html = await renderAstro(SiteAchievementList, { props: { lang: 'ko', defs } });
    expect(defs.some((d) => d.hidden), 'the list has a secret entry').toBe(true);
    for (const d of defs) {
      const row = withoutTemplate(item(html, d.id));
      const medals = row.match(/<span[^>]*class="medal"[^>]*>/g) ?? [];
      expect(medals, d.id).toHaveLength(1);
      expect(medals[0]).toContain(`data-medal="${d.id}"`);
      expect(medals[0]).toContain(`data-state="${d.hidden ? 'hidden' : 'locked'}"`);
      expect(medals[0]).toContain('aria-hidden="true"');
      expect(row, d.id).toContain(d.hint.ko);
    }
  });

  it('a hidden title reads as its sentence: the "???" is for the eye only', async () => {
    const html = await renderAstro(SiteAchievementList, { props: { lang: 'ko', defs } });
    expect(withoutTemplate(item(html, 'konami'))).toMatch(/<h3[^>]*><span aria-hidden="true"[^>]*>\?\?\?<\/span><span class="sr-only"[^>]*>[^<]+<\/span><\/h3>/);
  });

  it('while locked a row shows the way there, unlocked what was done; without JavaScript what there is to do', () => {
    const src = readSource('src/components/player-log/SiteAchievementList.astro');
    // hidden with JavaScript only: base.css hides the hints without it, so a row never loses both lines
    expect(src).toMatch(/:global\(html\.js\) \.site-ach__item\[data-unlocked="false"\] \.site-ach__desc:not\(\.site-ach__desc--hint\) \{ display: none; \}/);
    expect(readSource('src/styles/base.css')).toMatch(/html:not\(\.js\) \.site-ach__hint, html:not\(\.js\) \.site-ach__desc--hint/);
  });

  it('the script draws the stored state at load without an entrance; only an unlock on this page makes a sign flicker', () => {
    const src = readSource('src/components/player-log/SiteAchievementList.astro');
    expect(src).toMatch(/window\.addEventListener\(UNLOCK_EVENT, \(\) => sync\(true\)\)/);
    expect(src).toMatch(/^\s*sync\(\);$/m);
    expect(src).toContain("addEventListener('animationend'");
    // the bar follows the same count as the words
    expect(src).toMatch(/setProperty\('--ach-p', String\(n \/ items\.length\)\)/);
    expect(src).toMatch(/transform: scaleX\(var\(--ach-p, 0\)\)/);
  });

  it('English page uses English copy', async () => {
    const html = await renderAstro(SiteAchievementList, { props: { lang: 'en', defs } });
    expect(html).toContain('Abstract Opened');
    expect(html).toMatch(new RegExp(`data-ach-progress[^>]*>0 \\/ ${defs.length} unlocked<`));
    expect(html).toContain('Progress is saved only in this browser.');
  });
});
