// Rules every stylesheet keeps: what may move and for how long, the smallest text, tracking, hover, layers. Scans every
// src/**/*.css file whole and the <style> blocks and style="…" attributes of every src/**/*.astro file present when the
// test runs. .ts/.tsx files are not scanned (Motion transition objects are JS; island CSS lives in sibling .css files).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const GLOBAL_STYLES = ['src/styles/tokens.css', 'src/styles/base.css', 'src/styles/game.css', 'src/styles/museum.css'];
/** The two places that set large headings a little tighter than their faces' own spacing (values: tests/unit/tokens.test.ts). */
const TIGHT_HEADINGS = new Set(['var(--ls-title)', 'var(--ls-serif)']);
const ALLOWED_TRANSITIONS = new Set(['transform', 'opacity', 'color', 'background-color', 'border-color', 'outline-color', 'text-decoration-color']);
const KEYFRAME_PROPS = new Set(['transform', 'opacity']);
const TIMING = /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|allow-discrete|normal)$/;
const TIME = /^-?[\d.]+m?s$/;

type Violation = { file: string; rule: string; detail: string };
type Decl = { prop: string; value: string };

const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .map(String)
    .map((f) => relative(ROOT, join(dir, f)).replace(/\\/g, '/'))
    .sort();
}

/** CSS that the rules apply to. */
function scannedCss(file: string, text: string): string {
  if (file.endsWith('.css')) return stripComments(text);
  if (file.endsWith('.astro')) {
    // Never the frontmatter or <script> bodies: only <style> blocks and style="…" attributes of the markup.
    const markup = text.replace(/^---\n[\s\S]*?\n---(\n|$)/, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    const blocks = [...markup.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
    const tags = markup.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '');
    const attrs = [...tags.matchAll(/\sstyle=(?:"([^"]*)"|'([^']*)')/g)].map((m) => `[style-attr] { ${m[1] ?? m[2]} }`);
    return stripComments([...blocks, ...attrs].join('\n'));
  }
  return '';
}

/** Declarations of every innermost {…} body (rules, keyframe frames, style attributes). */
function declarations(css: string): Decl[] {
  const out: Decl[] = [];
  for (const m of css.matchAll(/\{([^{}]*)\}/g)) {
    for (const part of m[1].split(';')) {
      const i = part.indexOf(':');
      if (i < 0) continue;
      const prop = part.slice(0, i).trim().toLowerCase();
      const value = part.slice(i + 1).trim().replace(/\s*!important$/, '');
      if (/^-?-?[a-z][a-z0-9-]*$/.test(prop) && value) out.push({ prop, value });
    }
  }
  return out;
}

/** Splits on commas and whitespace that are not inside parentheses. */
function splitTop(value: string, sep: ',' | ' '): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of value) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth === 0 && (sep === ',' ? ch === ',' : /\s/.test(ch))) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

let tokenCache: Map<string, string[]> | null = null;
/** Token sheets: the site's (inlined everywhere), the game version's and the case overlay's scoped scale (lazy, src/lib/case/overlay.css). */
const TOKEN_SHEETS = ['src/styles/tokens.css', 'src/styles/game-tokens.css', 'src/styles/case-tokens.css'];
/** Every custom property defined in the token sheets (all breakpoints) → its values. */
function tokens(): Map<string, string[]> {
  if (tokenCache) return tokenCache;
  const map = new Map<string, string[]>();
  for (const sheet of TOKEN_SHEETS.filter((f) => existsSync(join(ROOT, f)))) {
    for (const d of declarations(stripComments(read(sheet)))) {
      if (d.prop.startsWith('--')) map.set(d.prop, [...(map.get(d.prop) ?? []), d.value]);
    }
  }
  tokenCache = map;
  return map;
}

/** Smallest px value a length expression can take; null when it cannot be known (%, vw, keywords). */
function minPx(expr: string, depth = 0): number | null {
  const v = expr.trim();
  if (depth > 8) return null;
  const varM = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)$/.exec(v);
  if (varM) {
    const defs = tokens().get(varM[1]);
    const vals = (defs ?? (varM[2] ? [varM[2]] : [])).map((d) => minPx(d, depth + 1)).filter((n): n is number => n !== null);
    return vals.length ? Math.min(...vals) : null;
  }
  const fn = /^(clamp|min|max)\(([\s\S]*)\)$/.exec(v);
  if (fn) {
    const vals = splitTop(fn[2], ',').map((a) => minPx(a, depth + 1)).filter((n): n is number => n !== null);
    return vals.length ? Math.min(...vals) : null;
  }
  const calc = /^calc\(([\s\S]*)\)$/.exec(v);
  if (calc) {
    let unknown = false;
    const arith = calc[1]
      .replace(/var\([^()]*\)/g, (m) => {
        const n = minPx(m, depth + 1);
        if (n === null) unknown = true;
        return String(n ?? 0);
      })
      .replace(/(-?[\d.]+)(px|rem|em|pt|%|vw|vh|ch)?/g, (_, n: string, unit?: string) => {
        if (!unit) return n;
        const px = minPx(`${n}${unit}`, depth + 1);
        if (px === null) unknown = true;
        return String(px ?? 0);
      });
    if (unknown || !/^[\d\s.+\-*/()]+$/.test(arith)) return null;
    return Number(Function(`return (${arith});`)());
  }
  const len = /^(-?[\d.]+)(px|rem|em|pt)?$/.exec(v);
  if (len) {
    const n = Number(len[1]);
    if (!len[2]) return n === 0 ? 0 : null;
    return len[2] === 'px' ? n : len[2] === 'pt' ? (n * 4) / 3 : n * 16;
  }
  return null;
}

/** Index of a '/' outside parentheses, or -1. */
function topSlash(token: string): number {
  let depth = 0;
  for (let i = 0; i < token.length; i++) {
    if (token[i] === '(') depth++;
    else if (token[i] === ')') depth--;
    else if (token[i] === '/' && depth === 0) return i;
  }
  return -1;
}

/** The size part of a `font:` shorthand (the token before a top-level '/', else the first length-like token). */
function shorthandSize(value: string): string | null {
  const toks = splitTop(value, ' ');
  const withSlash = toks.find((t) => topSlash(t) >= 0);
  if (withSlash) return withSlash.slice(0, topSlash(withSlash));
  return toks.find((t) => /^(-?[\d.]+(px|rem|em|pt|%)|(clamp|min|max|calc)\(.+\)|var\(--(?:cs-)?fs[\w-]*\))$/.test(t)) ?? null;
}

function shorthandWeight(value: string): number | null {
  const size = shorthandSize(value);
  for (const t of splitTop(value, ' ')) {
    if (size && t.startsWith(size)) break;
    if (/^\d{1,4}$/.test(t)) return Number(t);
  }
  return null;
}

function transitionProps(value: string): string[] {
  return splitTop(value, ',').map((item) => {
    let s = item;
    while (/[\w-]+\([^()]*\)/.test(s)) s = s.replace(/[\w-]+\([^()]*\)/g, ' ');
    const words = s.split(/\s+/).filter(Boolean);
    return words.find((w) => !TIME.test(w) && !TIMING.test(w)) ?? '(unresolved)';
  });
}

/** Keyframe blocks with their full bodies. */
function keyframeBodies(css: string): { name: string; body: string }[] {
  const out: { name: string; body: string }[] = [];
  const re = /@keyframes\s+([\w-]+)\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    let depth = 1;
    let j = re.lastIndex;
    for (; j < css.length && depth > 0; j++) {
      if (css[j] === '{') depth++;
      if (css[j] === '}') depth--;
    }
    out.push({ name: m[1], body: css.slice(re.lastIndex, j - 1) });
  }
  return out;
}

function scanSource(file: string, text: string): Violation[] {
  const css = scannedCss(file, text);
  if (!css.trim()) return [];
  const v: Violation[] = [];
  const add = (rule: string, detail: string) => v.push({ file, rule, detail });
  const decls = declarations(css);
  for (const { prop, value } of decls) {
    if (prop === 'transition' || prop === 'transition-property') {
      const props = prop === 'transition' ? transitionProps(value) : splitTop(value, ',');
      for (const p of props) {
        if (p === 'all') add('transition-all', `${prop}: ${value}`);
        else if (p !== 'none' && !ALLOWED_TRANSITIONS.has(p)) add('transition-property', `${prop}: ${value}`);
      }
    }
    if (prop === 'font-size' || prop === 'font') {
      const size = prop === 'font' ? shorthandSize(value) : value;
      const px = size === null ? null : minPx(size);
      if (px !== null && px < 12 - 1e-9) add('font-size', `${prop}: ${value} (${Math.round(px * 100) / 100}px)`);
    }
    if (prop === 'letter-spacing') {
      const px = value.startsWith('var(') ? minPx(value) : null;
      if (!TIGHT_HEADINGS.has(value) && (value.startsWith('-') || /^calc\(\s*-/.test(value) || (px !== null && px < 0))) add('letter-spacing', `${prop}: ${value}`);
    }
    if (prop === 'font-weight' || prop === 'font') {
      const w = prop === 'font' ? shorthandWeight(value) : /^\d+$/.test(value) ? Number(value) : value === 'lighter' ? 100 : null;
      if (w !== null && w <= 300) add('font-weight', `${prop}: ${value}`);
    }
  }
  if (/\binfinite\b/.test(css)) add('infinite', 'animation repeats forever');
  for (const kf of keyframeBodies(css)) {
    for (const d of declarations(kf.body)) if (!KEYFRAME_PROPS.has(d.prop)) add('keyframes', `@keyframes ${kf.name}: ${d.prop}`);
  }
  return v;
}

let repoCache: { files: string[]; violations: Violation[] } | null = null;
function repo() {
  if (repoCache) return repoCache;
  const files = walk(join(ROOT, 'src')).filter((f) => /\.(css|astro)$/.test(f));
  const violations = files.flatMap((f) => scanSource(f, read(f)));
  repoCache = { files, violations };
  return repoCache;
}

function violationsOf(rule: string): Violation[] {
  const { files, violations } = repo();
  expect(files).toEqual(expect.arrayContaining(GLOBAL_STYLES)); // the four global stylesheets are always scanned
  return violations.filter((x) => x.rule === rule);
}


// Type sizes come from the rem tokens of tokens.css (--fs-*) or are rem themselves, so the reader's own text size scales
// them; a px literal in a font-size or font declaration never does. tokens.css itself is not read here.
const PX_FONT_EXEMPT_FILES = new Set(['src/styles/tokens.css']);
/** "<selector> | <size>" for every font-size / font declaration of a file whose size carries a px literal. */
function pxFontSizes(file: string, text: string): string[] {
  if (PX_FONT_EXEMPT_FILES.has(file)) return [];
  const css = scannedCss(file, text);
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const selector = m[1].trim().replace(/\s+/g, ' ');
    for (const { prop, value } of declarations(`{${m[2]}}`)) {
      if (prop !== 'font-size' && prop !== 'font') continue;
      const size = prop === 'font' ? shorthandSize(value) : value;
      if (size && /(^|[^\w.-])\d*\.?\d+px\b/.test(size)) out.push(`${selector} | ${size}`);
    }
  }
  return out.sort();
}

type NestedRule = { selector: string; body: string; at: string[] };
/** Every style rule with the preludes of the at-rules around it (@media, @supports, …); @keyframes bodies are skipped. */
function nestedRules(css: string): NestedRule[] {
  const out: NestedRule[] = [];
  const visit = (text: string, at: string[]) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      const prelude = text.slice(i, open).split(';').pop()!.trim().replace(/\s+/g, ' ');
      let depth = 1;
      let j = open + 1;
      for (; j < text.length && depth > 0; j++) {
        if (text[j] === '{') depth++;
        if (text[j] === '}') depth--;
      }
      const body = text.slice(open + 1, j - 1);
      if (/^@(-[a-z]+-)?keyframes\b/.test(prelude)) {
        // frames are not rules
      } else if (prelude.startsWith('@') && body.includes('{')) visit(body, [...at, prelude]);
      else out.push({ selector: prelude, body, at });
      i = j;
    }
  };
  visit(css, []);
  return out;
}

// Hover styles belong to hover-capable pointers: on a touch screen a :hover rule outside @media (hover: hover) sticks
// after a tap.
const HOVER_PROPS = new Set(['color', 'background', 'background-color', 'border', 'border-color', 'outline-color', 'text-decoration', 'text-decoration-color', 'transform']);
const HOVER_MEDIA = /\(\s*hover\s*:\s*hover\s*\)/;
/** Selectors of the :hover rules of a file that change colour, border, transform or a custom property outside (hover: hover). */
function hoverOutsideMedia(file: string, text: string): string[] {
  const out: string[] = [];
  for (const r of nestedRules(scannedCss(file, text))) {
    if (!r.selector.includes(':hover')) continue;
    if (r.at.some((a) => a.startsWith('@media') && HOVER_MEDIA.test(a))) continue;
    if (declarations(`{${r.body}}`).some((d) => HOVER_PROPS.has(d.prop) || d.prop.startsWith('--'))) out.push(r.selector);
  }
  return out.sort();
}

// Durations come from the --dur-* tokens. DURATION_LITERAL_BASELINE lists the literal durations that remain; it only
// shrinks. Delays are not checked (staggers are local choreography); 0s/0ms is not a duration to tokenise.
const DURATION_PROPS = new Set(['transition', 'transition-duration', 'animation', 'animation-duration']);
/** "<selector> | <literal>" for each comma item whose duration is a time literal other than 0. */
function literalDurations(file: string, text: string): string[] {
  const out: string[] = [];
  for (const r of nestedRules(scannedCss(file, text))) {
    for (const { prop, value } of declarations(`{${r.body}}`)) {
      if (!DURATION_PROPS.has(prop)) continue;
      for (const item of splitTop(value, ',')) {
        const words = splitTop(item, ' ');
        const dur = prop.endsWith('-duration') ? item : words.find((w) => TIME.test(w) || (/^(var|calc)\(/.test(w) && !/^var\(\s*--ease/.test(w)));
        if (dur && TIME.test(dur) && !/^-?0+(\.0+)?m?s$/.test(dur)) out.push(`${r.selector} | ${dur}`);
      }
    }
  }
  return out.sort();
}
// What remains is the account dialog's own timeline.
const DURATION_LITERAL_BASELINE_MAX = 8;
const DURATION_LITERAL_BASELINE: Record<string, string[]> = {
  'src/islands/AccountLinks.css': [
    '.acct-dlg | 150ms',
    '.acct-dlg::backdrop, .acct-dlg[data-state="closing"]::backdrop | 150ms',
    '.acct-dlg[data-state="closing"] .acct-dlg__panel | 80ms',
    '.acct-dlg[data-state="open"] .acct-dlg__panel | 120ms',
    '.acct-dlg__card--out | 180ms',
    '.acct-dlg__card[data-anim="switch"] | 180ms',
    ':root[data-motion="reduce"] .acct-dlg | 150ms',
    ':root[data-motion="reduce"] .acct-dlg::backdrop, :root[data-motion="reduce"] .acct-dlg[data-state="closing"]::backdrop | 150ms',
  ],
};

/** A per-file list that only shrinks: no new entry, no entry gone without being deleted. */
function expectShrinkingBaseline(name: string, actual: Record<string, string[]>, baseline: Record<string, string[]>, max: number, hint: string) {
  for (const file of new Set([...Object.keys(actual), ...Object.keys(baseline)])) {
    const got = actual[file] ?? [];
    const allowed = [...(baseline[file] ?? [])].sort();
    const count = (list: string[], x: string) => list.filter((y) => y === x).length;
    const extra = got.filter((x, i) => got.indexOf(x) === i && count(got, x) > count(allowed, x));
    const gone = allowed.filter((x, i) => allowed.indexOf(x) === i && count(allowed, x) > count(got, x));
    expect(extra, `${file}: ${hint}`).toEqual([]);
    expect(gone, `${file}: entries gone; delete them from ${name} (it only shrinks)`).toEqual([]);
  }
  const total = Object.values(baseline).reduce((n, list) => n + list.length, 0);
  expect(total, `${name}_MAX only goes down`).toBeLessThanOrEqual(max);
}

function scanAll(fn: (file: string, text: string) => string[]): Record<string, string[]> {
  const files = walk(join(ROOT, 'src')).filter((f) => /\.(css|astro)$/.test(f));
  expect(files).toEqual(expect.arrayContaining(GLOBAL_STYLES));
  return Object.fromEntries(files.map((f) => [f, fn(f, read(f))] as const).filter(([, list]) => list.length > 0));
}

describe('style rules over src/**', () => {
  it('no transition: all', () => {
    expect(violationsOf('transition-all')).toEqual([]);
  });

  it('transitions animate only allowed properties', () => {
    expect(violationsOf('transition-property')).toEqual([]);
  });

  it('no will-change: a layer kept in memory for a movement that lasts a moment', () => {
    const found = repo().files.filter((f) => nestedRules(scannedCss(f, read(f))).some((r) => /(^|[;\s])will-change\s*:\s*(?!auto)/.test(r.body)));
    expect(found).toEqual([]);
  });

  it('keyframes use only transform and opacity', () => {
    expect(violationsOf('keyframes')).toEqual([]);
  });

  it('no infinite animations', () => {
    expect(violationsOf('infinite')).toEqual([]);
  });

  it('no font-size below 12px (px, rem/em, pt converted)', () => {
    expect(violationsOf('font-size')).toEqual([]);
  });

  it('no px font size: every text follows the reader\'s own text size', () => {
    expect(scanAll(pxFontSizes)).toEqual({});
  });

  it('hover colour, border and transform rules sit inside @media (hover: hover)', () => {
    expect(scanAll(hoverOutsideMedia)).toEqual({});
  });

  it('transition and animation durations are var(--dur-*) or 0 (shrinking baseline)', () => {
    const actual = scanAll(literalDurations);
    if (process.env.PRINT_DURATION_BASELINE) console.log(JSON.stringify(actual, null, 2));
    expectShrinkingBaseline('DURATION_LITERAL_BASELINE', actual, DURATION_LITERAL_BASELINE, DURATION_LITERAL_BASELINE_MAX, 'new literal durations; use a --dur-* token');
  });

  it('no letter-spacing below zero except the two heading values', () => {
    expect(violationsOf('letter-spacing')).toEqual([]);
  });

  it('no font-weight 100–300', () => {
    expect(violationsOf('font-weight')).toEqual([]);
  });

  it('running text keeps the reading measure (38em, in English 36em), in one place for both versions', () => {
    const css = stripComments(read('src/styles/prose.css'));
    expect(css).toMatch(/(^|\n)\.prose\s*\{[^}]*max-width:\s*var\(--measure\)/);
    for (const sheet of ['src/styles/game.css', 'src/styles/museum.css']) expect(read(sheet), sheet).toMatch(/^@import '\.\/prose\.css';/m);
    const stale = repo().files.filter((f) => /max-width:\s*\d+ch/.test(read(f)));
    expect(stale).toEqual([]);
  });
});

describe('style scanner fixtures', () => {
  it('motion transition objects in TSX are ignored', () => {
    const tsx = "const t = { transition: 'all 1s' };\nexport const X = () => <motion.div transition={{ duration: 0.6, repeat: Infinity }} style={{ fontSize: 8, letterSpacing: -1 }} />;";
    expect(scanSource('src/islands/Fixture.tsx', tsx)).toEqual([]);
    expect(scanSource('src/lib/fixture.ts', "export const css = 'transition: all 1s; font-size: 8px';")).toEqual([]);
  });

  it('px font-size scan: px literals in font-size and the font shorthand; tokens and rem pass', () => {
    const css = [
      '.a { font-size: 14px; }',
      '.b { font: 700 15px/1.3 var(--font-mono); }',
      '.c { font-size: clamp(28px, 5vw, 56px); }',
      '.d { font: 600 var(--fs-label, 12px)/1.5 var(--font-mono); }',
      '.e { font-size: var(--fs-sub); padding: 14px; }',
      '.f { font: 600 var(--fs-label)/1.5 var(--font-mono); }',
      '.g { font-size: .875rem; line-height: 20px; }',
      '@media (min-width: 734px) { .a { font-size: 16px; } }',
    ].join('\n');
    expect(pxFontSizes('fixture.css', css)).toEqual(['.a | 14px', '.a | 16px', '.b | 15px', '.c | clamp(28px, 5vw, 56px)', '.d | var(--fs-label, 12px)']);
    expect(pxFontSizes('src/styles/tokens.css', ':root { --x: 1px; } .a { font-size: 14px; }')).toEqual([]);
    expect(pxFontSizes('src/components/Fixture.astro', '<style>.t { font-size: 31px; }</style>')).toEqual(['.t | 31px']);
  });

  it('hover and duration scan: hover outside/inside the media, :focus-within beside :hover, 150ms vs var(--dur-menu) vs 0s, delays ignored', () => {
    expect(hoverOutsideMedia('fixture.css', '.a:hover{color:red}')).toEqual(['.a:hover']);
    expect(hoverOutsideMedia('fixture.css', '@media (hover: hover){.a:hover{color:red}}')).toEqual([]);
    expect(hoverOutsideMedia('fixture.css', '@media (hover:hover) and (prefers-reduced-motion: reduce){.a:hover{transform:none}}')).toEqual([]);
    expect(hoverOutsideMedia('fixture.css', '.a:hover{cursor:pointer}')).toEqual([]);
    expect(hoverOutsideMedia('fixture.css', '.a:hover{--cut-line:red}')).toEqual(['.a:hover']);
    expect(hoverOutsideMedia('fixture.css', '@media (min-width: 734px){.a:hover .p, .a:focus-within .p{border-color:red}}')).toEqual(['.a:hover .p, .a:focus-within .p']);
    expect(hoverOutsideMedia('fixture.css', '.a:focus-within .p{color:red} @media (hover: hover){.a:hover .p{color:red}}')).toEqual([]);
    expect(hoverOutsideMedia('src/components/Fixture.astro', '---\nconst x = 1;\n---\n<a>x</a>\n<style>a:hover { color: red; }</style>')).toEqual(['a:hover']);
    expect(literalDurations('fixture.css', '.a{transition:opacity 150ms linear}')).toEqual(['.a | 150ms']);
    expect(literalDurations('fixture.css', '.a{transition:opacity var(--dur-menu) linear, transform 0s}')).toEqual([]);
    expect(literalDurations('fixture.css', '.a{animation:k var(--dur-enter) var(--ease-out) .2s both}')).toEqual([]);
    expect(literalDurations('fixture.css', '.a{transition-duration:.2s, 0ms} @media (prefers-reduced-motion: reduce){.b{animation:k .15s ease-in both}}')).toEqual(['.a | .2s', '.b | .15s']);
    expect(literalDurations('fixture.css', '@keyframes k { from { opacity: 0; } to { opacity: 1; } } .a{animation-delay:.3s}')).toEqual([]);
    // a calc() of --dur-* tokens is a token duration (the arrival cue's draw + hold + fade)
    expect(literalDurations('fixture.css', '.a::before{animation:cue-rule calc(var(--dur-panel-in) + var(--dur-streak)) var(--ease-out)}')).toEqual([]);
  });

  it('the case scale resolves: a --cs-fs-* size is checked against the 12px floor', () => {
    expect(minPx('var(--cs-fs-12)')).toBe(12);
    expect(scanSource('fixture.css', '.a { font: var(--cs-fs-13) var(--cs-ui); }')).toEqual([]);
    expect(scanSource('fixture.css', '.a { font: 600 calc(var(--cs-fs-12) - 1px)/1 var(--cs-ui); }').map((x) => x.rule)).toEqual(['font-size']);
  });

  it('10.5pt passes, 8pt fails', () => {
    expect(scanSource('fixture.css', '.a { font-size: 10.5pt; }')).toEqual([]);
    expect(scanSource('fixture.css', '.a { font-size: 8pt; }').map((x) => x.rule)).toEqual(['font-size']);
  });

  it('clamp(12px, 2vw, 16px) passes, clamp(10px, …) fails', () => {
    expect(scanSource('fixture.css', '.a { font-size: clamp(12px, 2vw, 16px); }')).toEqual([]);
    expect(scanSource('fixture.css', '.a { font-size: clamp(10px, 2vw, 16px); }').map((x) => x.rule)).toEqual(['font-size']);
  });

  it('flags each rule on a bad fixture and passes the matching good one', () => {
    const cases: [string, string, string | null][] = [
      ['transition: all .2s', 'transition-all', null],
      ['transition: width .2s ease', 'transition-property', null],
      ['transition-property: opacity, height', 'transition-property', null],
      ['transition: opacity var(--dur-fade) var(--ease-out), transform .6s cubic-bezier(.22, 1, .36, 1)', '', null],
      ['transition: color var(--dur-hover) linear, background-color .1s', '', null],
      ['animation: spin 1s linear infinite', 'infinite', null],
      ['font-size: 11px', 'font-size', null],
      ['font-size: .7rem', 'font-size', null],
      ['font-size: .75rem', '', null],
      ['font-size: calc(var(--fs-min) - 1px)', 'font-size', null],
      ['font-size: var(--fs-caption)', '', null],
      ['font: 800 11px/1 var(--font-sans)', 'font-size', null],
      ['font: 600 var(--fs-label)/1.5 var(--font-mono)', '', null],
      ['letter-spacing: -.02em', 'letter-spacing', null],
      ['letter-spacing: var(--ls-label)', '', null],
      ['letter-spacing: var(--ls-title)', '', null],
      ['letter-spacing: calc(-1 * var(--ls-label))', 'letter-spacing', null],
      ['font-weight: 300', 'font-weight', null],
      ['font: 300 14px/1.5 var(--font-sans)', 'font-weight', null],
      ['font-weight: 400', '', null],
    ];
    for (const [decl, rule] of cases) {
      const got = scanSource('fixture.css', `.a { ${decl}; }`).map((x) => x.rule);
      expect(got, decl).toEqual(rule ? [rule] : []);
    }
    expect(scanSource('fixture.css', '@keyframes k { from { left: 0; } to { left: 10px; } }').map((x) => x.rule)).toEqual(['keyframes', 'keyframes']);
    expect(scanSource('fixture.css', '@keyframes k { from { transform: translateX(40%); opacity: 0; } to { transform: none; opacity: 1; } }')).toEqual([]);
    expect(scanSource('fixture.css', '@keyframes k { 0% { transform: none; animation-timing-function: linear; } 100% { opacity: 0; } }').map((x) => x.rule)).toEqual(['keyframes']);
    // Frontmatter and <script> are never scanned, even when they contain style="…" strings.
    const astro = '---\nconst t = "transition: all";\nconst tag = \'<i style="font-size: 8px">\';\n---\n<p style="font-size: 10px">x</p>\n<script>el.style.transition = "all 1s"; el.innerHTML = \'<b style="font-weight: 200">\';</script>\n<style>.b { transition: all .1s; }</style>';
    expect(scanSource('src/components/Fixture.astro', astro).map((x) => x.rule).sort()).toEqual(['font-size', 'transition-all']);
  });
});
