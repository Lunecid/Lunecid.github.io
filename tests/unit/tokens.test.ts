// The token sheets and base.css: every text and control colour of the night, of a lit plate, of the museum and of print
// holds its contrast; sizes follow the reader's own text size; the scripts wait as long as the motion they start; and no
// rule paints with a name nobody defines.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NAV_HEIGHT_PX, NAV_HEIGHT_WIDE_PX } from '../../src/config';
import { contrast, parseRules, splitSelectors } from '../helpers/css';

const url = (rel: string) => new URL(`../../${rel}`, import.meta.url);
const read = (rel: string) => readFileSync(url(rel), 'utf8').replace(/\r\n/g, '\n');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const squash = (v: string | undefined) => (v ?? '').replace(/\s+/g, '');
const SHEETS = ['src/styles/tokens.css', 'src/styles/game-tokens.css', 'src/styles/museum.css'] as const;

/** The custom properties of every rule of the three sheets whose selector list holds this selector. */
function declsOf(selector: string, media: string | null = null): Map<string, string> {
  const out = new Map<string, string>();
  for (const sheet of SHEETS) for (const r of parseRules(read(sheet))) {
    if (r.media !== media || !splitSelectors(r.selector).includes(selector)) continue;
    for (const [k, v] of r.decls) out.set(k, v);
  }
  return out;
}
const ROOT = ':root';
const GAME = ':root[data-variant="game"]';
const LIT = `${GAME} .lit`;
const DATA = ':root[data-variant="data"]';
const NEUTRAL = ':root[data-variant="neutral"]';
const MUSEUM = ':root:is([data-variant="data"], [data-variant="neutral"])';
const PRINT = '@media print';

type Scope = { names: Map<string, string>; hex: (name: string) => string };
/** What a name resolves to where these blocks apply, the last one winning. */
function scope(...blocks: Map<string, string>[]): Scope {
  const names = new Map(blocks.flatMap((b) => [...b]));
  const hex = (name: string): string => {
    const value = names.get(name);
    if (value === undefined) throw new Error(`${name} is not defined`);
    const ref = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    return ref ? hex(ref) : value;
  };
  return { names, hex };
}
const night = () => scope(declsOf(ROOT), declsOf(GAME));
const lit = () => scope(declsOf(ROOT), declsOf(GAME), declsOf(LIT));
const museum = () => scope(declsOf(ROOT), declsOf(DATA), declsOf(MUSEUM));
const neutral = () => scope(declsOf(ROOT), declsOf(NEUTRAL), declsOf(MUSEUM));

function expectPairs(s: Scope, texts: string[], grounds: string[], floor: number): void {
  for (const text of texts) for (const ground of grounds) {
    expect(contrast(s.hex(text), s.hex(ground)), `${text} on ${ground}`).toBeGreaterThanOrEqual(floor);
  }
}
const TEXT = ['--hud-text', '--hud-strong', '--hud-muted', '--hud-label', '--read-text', '--read-muted', '--read-label', '--accent-deep', '--gold', '--gold-deep', '--hl2', '--page-ink', '--page-muted'];
const CONTROL = ['--hud-line', '--hud-line-strong', '--read-line-strong', '--page-focus'];

describe('contrast', () => {
  it('the night: text ≥ 4.5 on the street, a surface, a slab and a slab under the pointer; control edges and the focus ring ≥ 3', () => {
    const s = night();
    const grounds = ['--hud-bg', '--hud-panel', '--read-bg', '--read-card', '--gp-k2', '--gp-k3', '--gp-list'];
    expectPairs(s, TEXT, grounds, 4.5);
    expectPairs(s, CONTROL, grounds, 3);
    expectPairs(s, ['--accent-ink'], ['--accent', '--accent-hover'], 4.5);
    expectPairs(s, ['--gold-ink'], ['--gold'], 4.5);
    expectPairs(s, ['--gp-y-ink-2'], ['--gp-y'], 4.5);
  });

  it('a lit plate: every name a child paints text with is re-pointed (yellow and cyan are near 1.2 on white), and reads ≥ 4.5', () => {
    const s = lit();
    const own = declsOf(LIT);
    for (const name of [...TEXT.filter((n) => !n.startsWith('--page-')), '--paper-ink', '--paper-muted']) expect(own.has(name), name).toBe(true);
    const grounds = ['--read-bg', '--read-card', '--hud-bg', '--hud-panel'];
    expectPairs(s, [...TEXT.filter((n) => !n.startsWith('--page-')), '--paper-ink', '--paper-muted', '--code-block-ink'], grounds, 4.5);
    expectPairs(s, CONTROL, grounds, 3);
    expectPairs(s, ['--code-block-ink'], ['--code-block-bg', '--code-bg', '--paper-code-bg'], 4.5);
    expect(contrast(s.hex('--gp-y'), s.hex('--read-bg'))).toBeLessThan(1.5);
    expect(contrast(s.hex('--gp-cy'), s.hex('--read-bg'))).toBeLessThan(1.6);
  });

  it('the museum and the pages outside both versions: text ≥ 4.5 on the wall, on paper and on a tinted field; the button, the yellow bar and control edges', () => {
    for (const s of [museum(), neutral()]) {
      const grounds = ['--ed-bg', '--ed-lit', '--ed-n-100', '--page-bg', '--read-card'];
      expectPairs(s, [...TEXT, '--ed-ink', '--ed-ink-2', '--ed-red-deep', '--page-link', '--code-block-ink', '--num-ink'], grounds, 4.5);
      expectPairs(s, [...CONTROL, '--ed-rule-strong', '--page-rule-strong', '--ed-red'], grounds, 3);
      expectPairs(s, ['--ed-fill-ink', '--page-fill-ink', '--accent-ink'], ['--ed-blue', '--page-fill', '--accent', '--ed-ink'], 4.5);
      expectPairs(s, ['--ed-ink'], ['--ed-yellow'], 4.5);
    }
  });

  it('print: every text name of the game version is ≥ 4.5 on white paper, and so is the paper page', () => {
    const s = scope(declsOf(ROOT), declsOf(GAME), declsOf(LIT), declsOf(ROOT, PRINT), declsOf(':root:not([data-variant="data"])', PRINT), declsOf(GAME, PRINT));
    for (const name of [...TEXT.filter((n) => !n.startsWith('--page-')), '--accent', '--hl2-deep', '--num-ink', '--bar-on', '--paper-ink', '--paper-muted']) {
      expect(contrast(s.hex(name), '#FFFFFF'), name).toBeGreaterThanOrEqual(4.5);
    }
    for (const name of ['--hud-bg', '--hud-panel', '--read-bg', '--read-card', '--paper-bg']) expect(s.hex(name), name).toBe('#FFFFFF');
    // same weight as the block above it, so it has to stand after it
    const css = strip(read('src/styles/game-tokens.css'));
    expect(css.lastIndexOf(`${GAME},`)).toBeGreaterThan(css.lastIndexOf('@media print'));
    expect(css.lastIndexOf('@media print')).toBeGreaterThan(css.indexOf(`${LIT} {`));
  });

  it('the paper page (black on white) keeps ≥ 7', () => {
    const s = scope(declsOf(ROOT));
    expectPairs(s, ['--paper-ink', '--paper-muted'], ['--paper-bg', '--paper-code-bg'], 7);
  });
});

describe('what a colour means', () => {
  const night0 = () => declsOf(ROOT);
  it('the street: yellow is what you can press, cyan is data and achievements, magenta only light', () => {
    const d = night0();
    expect([d.get('--gp-y'), d.get('--gp-cy'), d.get('--gp-mg')]).toEqual(['#FFE600', '#00E5FF', '#FF2E93']);
    const g = declsOf(GAME);
    expect([g.get('--accent'), g.get('--gold'), g.get('--hl2'), g.get('--num-ink')]).toEqual(['var(--gp-y)', 'var(--gp-cy)', 'var(--gp-cy)', 'var(--gp-cy)']);
    for (const name of [...declsOf(GAME).values(), ...declsOf(LIT).values()]) expect(name).not.toContain('--gp-mg');
    const asText = /(?<![-\w])color\s*:[^;}]*--gp-mg/;
    for (const f of sources()) expect(asText.test(strip(read(f))), `${f}: magenta is never a text colour`).toBe(false);
    expect(asText.test('.x{color: var(--gp-mg)}')).toBe(true);
    expect(asText.test('.x{background-color: var(--gp-mg)}')).toBe(false);
  });

  it('the museum: blue is the way on, yellow where you are, red an award; the wall is a warm white and never the game palette', () => {
    const d = declsOf(MUSEUM);
    expect([d.get('--accent'), d.get('--hl2'), d.get('--gold')]).toEqual(['var(--ed-blue)', 'var(--ed-red-deep)', 'var(--ed-red-deep)']);
    for (const [name, value] of d) expect(value, name).not.toMatch(/--gp-|#[0-9a-f]{3}/i);
    for (const block of [declsOf(DATA), declsOf(NEUTRAL)]) for (const name of block.keys()) if (name.startsWith('--')) expect(name).toMatch(/^--(page|hud|accent|gold|read|hl2|chip|code|paper|num|bar)/);
  });

  it('character tints and account tints keep their values; the account tints are never a text colour', () => {
    const d = declsOf(ROOT);
    const tints = Object.fromEntries([...d].filter(([k]) => /^--(tint|acct-tint)-/.test(k)).map(([k, v]) => [k, squash(v)]));
    expect(tints).toEqual({
      '--tint-remielle': 'rgba(255,79,139,.18)', '--tint-eula': 'rgba(80,160,255,.16)', '--tint-mona': 'rgba(122,108,240,.16)',
      // the Riot showcases and the football club's red and white (2026-10-10: the team's colours, no crest) are game-only
      '--tint-ezreal': 'rgba(200,155,60,.16)', '--tint-pengu': 'rgba(105,87,255,.16)',
      '--tint-red-white': 'rgba(203,53,36,.16)', '--tint-red-white-stripe': 'rgba(203,53,36,.13)', '--tint-white-stripe': 'rgba(255,255,255,.045)',
      '--acct-tint-steam': 'rgba(139,147,161,.16)', '--acct-tint-riot': 'rgba(232,234,237,.16)',
    });
    for (const f of sources()) expect(/(?<![-\w])color\s*:[^;}]*--acct-tint/.test(read(f)), f).toBe(false);
  });
});

/** Every stylesheet and component of the site. */
function sources(): string[] {
  const files = readdirSync(url('src/'), { recursive: true, encoding: 'utf8' }).map((f) => `src/${f.replace(/\\/g, '/')}`).filter((f) => /\.(css|astro|tsx)$/.test(f));
  expect(files.length).toBeGreaterThan(60);
  return files.sort();
}

describe('type', () => {
  const base = () => declsOf(ROOT);
  /** The ends of a size: "1rem" or "clamp(1rem, .9rem + 1vw, 2rem)" in rem, with the middle term. */
  const size = (name: string, d = base()): { min: number; max: number; rem: number; vw: number } => {
    const value = d.get(name)!;
    const ref = /^var\((--fs-[\w-]+)\)$/.exec(value)?.[1];
    if (ref) return size(ref, d);
    const one = /^(\d*\.?\d+)rem$/.exec(value);
    if (one) return { min: Number(one[1]), max: Number(one[1]), rem: Number(one[1]), vw: 0 };
    const m = /^clamp\((\d*\.?\d+)rem, (\d*\.?\d+)rem \+ (\d*\.?\d+)vw, (\d*\.?\d+)rem\)$/.exec(value);
    expect(m, `${name}: ${value}`).not.toBeNull();
    return { min: Number(m![1]), rem: Number(m![2]), vw: Number(m![3]), max: Number(m![4]) };
  };

  it('every size is rem, or grows between two rem ends with a rem part in the middle, so the reader\'s text size always counts', () => {
    const d = base();
    const names = [...d.keys()].filter((k) => k.startsWith('--fs-'));
    expect(names.length).toBeGreaterThanOrEqual(12);
    for (const name of names) {
      const { min, max, rem } = size(name);
      expect(min, `${name}: the floor is 12px`).toBeGreaterThanOrEqual(0.75);
      expect(max, name).toBeGreaterThanOrEqual(min);
      expect(rem, name).toBeGreaterThan(0);
    }
    // one definition each: no breakpoint steps to keep in line
    for (const sheet of ['src/styles/tokens.css', 'src/styles/game-tokens.css']) {
      for (const r of parseRules(read(sheet))) if (r.media) expect([...r.decls.keys()].filter((k) => k.startsWith('--fs-')), `${sheet} ${r.media}`).toEqual([]);
    }
  });

  it('the scale steps down in order at both ends; running text is 17px, the smallest reading size 14px, 12px only for rights lines', () => {
    const order = ['--fs-hero', '--fs-h1', '--fs-h2', '--fs-h3', '--fs-sub', '--fs-lead', '--fs-body', '--fs-small', '--fs-meta', '--fs-label', '--fs-min'];
    for (const end of ['min', 'max'] as const) {
      const at = order.map((n) => size(n)[end]);
      for (let i = 1; i < at.length; i++) expect(at[i]!, `${order[i]} after ${order[i - 1]} (${end})`).toBeLessThanOrEqual(at[i - 1]!);
    }
    expect([size('--fs-body').min, size('--fs-label').min, size('--fs-min').min].map((v) => v * 16)).toEqual([17, 14, 12]);
  });

  it('lines: 38em (about 46–55 Korean characters) or 36em in English; Korean lines stand further apart; large titles are set a little tighter', () => {
    const d = base();
    const en = declsOf(':lang(en)');
    expect([d.get('--measure'), en.get('--measure')]).toEqual(['38em', '36em']);
    expect(read('src/styles/tokens.css')).toContain('38em ≈ 46–55 Korean characters at 17px');
    for (const name of ['--lh-display', '--lh-h2', '--lh-sub', '--lh-body']) expect(Number(en.get(name)), name).toBeLessThan(Number(d.get(name)));
    expect(Number(d.get('--lh-body'))).toBeGreaterThanOrEqual(1.7);
    for (const name of ['--ls-title', '--ls-serif']) {
      const [ko, latin] = [parseFloat(d.get(name)!), parseFloat(en.get(name)!)];
      expect(ko, name).toBeGreaterThanOrEqual(-0.04);
      expect(latin, name).toBeGreaterThan(ko);
      expect(latin, name).toBeLessThan(0);
    }
  });

  it('fonts: the subset first, Korean always falls to the sans; the museum\'s serif has Korean faces behind it; no size or face of the paper page is downloaded twice', () => {
    const d = base();
    expect(d.get('--font-sans')).toMatch(/^"SB Sans",/); // renamed: "Pretendard" is an OFL Reserved Font Name
    expect(d.get('--font-sans')).not.toMatch(/Pretendard Variable/);
    expect(d.get('--font-mono')).toMatch(/^"JetBrains Mono Variable",[\s\S]*"SB Sans"/);
    expect(d.get('--font-serif')).toMatch(/^"SB Museum", "Nanum Myeongjo", AppleMyungjo, "Noto Serif KR", Batang/);
    expect(d.get('--font-paper-ko')).toBe('"SB Serif KR", var(--font-paper)');
  });
});

describe('motion', () => {
  const s = (name: string) => parseFloat(declsOf(ROOT).get(name)!);
  it('the scripts wait exactly as long as the motion they start', () => {
    const constant = (file: string, name: string) => Number(new RegExp(`const ${name} = ([\\d_]+);`).exec(read(file))?.[1]);
    const PAIRS: [string, string, string][] = [
      ['src/scripts/chooser.ts', 'WALK_MS', '--dur-walk'],
      ['src/scripts/hung-works.ts', 'AWAY_MS', '--dur-hang-out'],
      ['src/scripts/achievement-host.ts', 'OUT_MS', '--dur-toast-out'],
      ['src/islands/ImageViewer.tsx', 'CLOSE_MS', '--dur-panel-out'],
      ['src/islands/ImageViewer.tsx', 'CLOSE_MS_REDUCED', '--dur-fade-out'],
    ];
    for (const [file, name, token] of PAIRS) expect(constant(file, name), `${name} = ${token}`).toBe(Math.round(s(token) * 1000));
  });

  it('things leave faster than they come, and a page turn is a quarter of a second', () => {
    expect(s('--dur-panel-out')).toBeLessThan(s('--dur-panel-in'));
    expect(s('--dur-toast-out')).toBeLessThan(s('--dur-toast-in'));
    expect(s('--dur-hang-out')).toBeLessThan(s('--dur-hang-in'));
    expect(s('--dur-nav-out') + s('--dur-nav-in')).toBeCloseTo(0.25, 10);
    expect(s('--dur-nav-out') / 0.25).toBeGreaterThanOrEqual(0.33);
    expect(s('--dur-nav-out') / 0.25).toBeLessThanOrEqual(0.37);
    // the light of the next page closes over the road before the walk ends
    expect(s('--dur-arrive-wait') + s('--dur-arrive')).toBeLessThan(s('--dur-walk'));
    expect(s('--dur-medal')).toBeLessThanOrEqual(0.4);
    for (const [name, value] of declsOf(ROOT)) if (name.startsWith('--dur-')) expect(parseFloat(value), name).toBeLessThanOrEqual(1.4);
  });
});

describe('layout and base.css', () => {
  const base = () => parseRules(read('src/styles/base.css'));

  it('one column of 96rem for every page; the bar\'s height is the one the scripts and tests use; --edge never counts the scrollbar', () => {
    const d = declsOf(ROOT);
    expect(d.get('--container')).toBe('96rem');
    expect(parseFloat(d.get('--nav-h')!) * 16).toBe(NAV_HEIGHT_PX);
    expect(parseFloat(declsOf(ROOT, '@media (min-width: 60rem)').get('--nav-h')!) * 16).toBe(NAV_HEIGHT_WIDE_PX);
    expect(d.get('--edge')).toBe('max(var(--gutter), 50% - 48rem + var(--gutter))');
    expect(d.get('--tap')).toBe('44px');
    for (const f of sources()) expect(strip(read(f)), `${f}: a full-width box is 100%, not 100vw (that counts the scrollbar)`).not.toMatch(/(?<![-\w])(min-|max-)?(width|inline-size)\s*:\s*100vw/);
  });

  it('Korean words stay whole, long addresses still break, and a jump or keyboard focus lands below the bar', () => {
    const body = base().find((r) => r.selector === 'body')?.decls;
    expect(Object.fromEntries(['word-break', 'overflow-wrap', 'letter-spacing', 'font-size', 'background', 'color'].map((k) => [k, body?.get(k)]))).toEqual({
      'word-break': 'keep-all', 'overflow-wrap': 'anywhere', 'letter-spacing': '0', 'font-size': 'var(--fs-body)', background: 'var(--page-bg)', color: 'var(--page-ink)',
    });
    // WCAG 2.2 2.4.11. A scroll-margin on everything outside the bar serves anchors and focus; a scroll-padding on the
    // root would also move the page when a control inside the always-visible bar is focused.
    const margins = base().filter((r) => r.decls.has('scroll-margin-top'));
    expect(margins).toHaveLength(1);
    expect(margins[0]!.decls.get('scroll-margin-top')).toBe('calc(var(--nav-h) + 16px)');
    expect(splitSelectors(margins[0]!.selector).every((s) => s.startsWith('body > :not(.hud-nav, .data-nav'))).toBe(true);
    expect(base().some((r) => r.decls.has('scroll-padding-top') || r.decls.has('scroll-padding'))).toBe(false);
    expect(base().find((r) => r.selector === ':root')?.decls.get('scroll-behavior')).toBe('auto');
  });

  it('one focus ring in the colour of the ground it stands on: white at night, ink on a lit plate, blue in the museum', () => {
    const ring = base().filter((r) => r.selector.includes(':focus-visible'));
    expect(ring.map((r) => [r.selector, r.decls.get('outline'), r.decls.get('outline-offset')])).toEqual([['html:root :focus-visible', '3px solid var(--page-focus)', '3px']]);
    expect([declsOf(GAME), declsOf(LIT), declsOf(DATA), declsOf(NEUTRAL)].map((d) => d.get('--page-focus'))).toEqual(['var(--gp-t0)', 'var(--gp-w-ink)', 'var(--ed-focus)', 'var(--nt-accent)']);
  });

  it('light pages say so to the browser (form controls, scrollbars), the night says dark', () => {
    expect(base().find((r) => r.selector === 'html')?.decls.get('color-scheme')).toBe('dark');
    expect(base().find((r) => splitSelectors(r.selector).includes(DATA) && splitSelectors(r.selector).includes(NEUTRAL))?.decls.get('color-scheme')).toBe('light');
    expect([declsOf(GAME).get('color-scheme'), declsOf(LIT).get('color-scheme'), declsOf(MUSEUM).get('color-scheme')]).toEqual(['dark', 'light', 'light']);
  });

  it('role names: :root holds them all and each version only re-points them', () => {
    const ROLES = ['--page-bg', '--page-ink', '--page-muted', '--page-focus', '--page-link', '--page-rule', '--page-rule-strong', '--page-fill', '--page-fill-ink'];
    const root = parseRules(read('src/styles/tokens.css')).filter((r) => r.selector === ROOT && r.media === null);
    expect(root).toHaveLength(1);
    for (const role of ROLES) for (const [where, d] of [['root', root[0]!.decls], ['data', declsOf(DATA)], ['neutral', declsOf(NEUTRAL)]] as const) expect(d.get(role), `${role} in ${where}`).toMatch(/^var\(--[\w-]+\)$/);
  });
});

describe('names', () => {
  const TOKEN_SHEETS = ['src/styles/tokens.css', 'src/styles/game-tokens.css', 'src/styles/case-tokens.css'];

  it('no rule paints with a name nobody defines (it would fall back to black, nothing or the parent\'s colour without a word)', () => {
    const files = [...sources(), ...readdirSync(url('src/'), { recursive: true, encoding: 'utf8' }).map((f) => `src/${f.replace(/\\/g, '/')}`).filter((f) => /\.(ts|mjs)$/.test(f))];
    const defined = new Set<string>();
    const used = new Map<string, string[]>();
    for (const f of files) {
      const text = strip(read(f));
      for (const m of text.matchAll(/(--[a-zA-Z][\w-]*)\s*['"`]?\s*\]?\s*:/g)) defined.add(m[1]!);
      for (const m of text.matchAll(/setProperty\(\s*['"`](--[\w-]+)/g)) defined.add(m[1]!);
      for (const m of text.matchAll(/cssVariable\s*[:=]\s*['"`](--[\w-]+)/g)) defined.add(m[1]!);
      for (const m of text.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) used.set(m[1]!, [...(used.get(m[1]!) ?? []), f]);
    }
    expect(used.size).toBeGreaterThan(80);
    expect(Object.fromEntries([...used].filter(([name]) => !defined.has(name)).map(([name, where]) => [name, [...new Set(where)]]))).toEqual({});
  });

  it('colour literals live in the token sheets only', () => {
    // the résumé PDFs and the membership card carry a scoped palette of their own; a mask's black is a shape, not a colour
    const OWN_PALETTE = ['src/components/player-log/MembershipCard.astro'];
    const found: string[] = [];
    for (const f of sources()) {
      if (TOKEN_SHEETS.includes(f) || OWN_PALETTE.includes(f) || !/\.(css|astro)$/.test(f)) continue;
      const css = f.endsWith('.css') ? read(f) : [...read(f).replace(/^---\n[\s\S]*?\n---(\n|$)/, '').matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
      for (const part of strip(css).split(/[;{}]/)) {
        if (/^\s*(-webkit-)?mask/.test(part)) continue;
        if (/:[\s\S]*(#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\bokl(ch|ab)\()/.test(part)) found.push(`${f}: ${part.trim().replace(/\s+/g, ' ').slice(0, 90)}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('tokens.css is in every page; the night palette only in game pages', () => {
    expect(strip(read('src/styles/tokens.css'))).not.toMatch(/--gp-[\w-]+\s*:/);
    expect(read('src/styles/game.css')).toMatch(/^@import '\.\/game-tokens\.css';/m);
    for (const f of sources()) if (f !== 'src/styles/game.css') expect(read(f), f).not.toMatch(/@import ['"][^'"]*game-tokens\.css/);
    for (const f of ['src/styles/museum.css', 'src/styles/prose.css', 'src/styles/base.css', 'src/styles/growth-data.css']) if (existsSync(url(f))) expect(strip(read(f)), f).not.toMatch(/--gp-/);
  });
});
