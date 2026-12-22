// R-4 / contract §3.3: copy holds facts only as tokens. Every string leaf of the scanned modules,
// after removing well-formed tokens, has no digit, no award name, no English month name and no stray brace; every token
// resolves. Components never spell CoG 2026 / IEEE / an award name.
import { readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { awardSchema } from '../../src/content/schemas';
import { parseYamlList } from '../../src/content/yaml-loader';
import { AWARD_LEVEL_NAME } from '../../src/data/award-levels';
import { dataHomeCopy } from '../../src/data/copy/data/home';
import { homeCopy } from '../../src/data/copy/home';
import type { Lang } from '../../src/i18n/ui';
import { FACT_TOKEN, resolveFacts, tokensIn } from '../../src/lib/facts';
import { dataVariant } from '../../src/variants/data';
import { gameVariant } from '../../src/variants/game';
import { resolveIdentity } from '../../src/variants';
import type { Variant } from '../../src/variants/types';
import { loadFactSource } from '../helpers/fact-source';
import { walk } from '../helpers/fs';

const ROOT = process.cwd();
const facts = loadFactSource();

/** Contract §3.3 skipped keys, plus the structural Variant fields that hold ids, not copy. */
const SKIP_KEYS = new Set(['href', 'num', 'id', 'figure', 'kind', 'orders', 'modules', 'prefix', 'layout', 'theme', 'documents', 'nav']);
/** Label-number values (`num`: the title menu's lines): digits only, never a fact. */
const LABEL_NUMBER = /^\d{2}$/;
/** CA-9: literals that are not common-frame facts; each must match exactly once. */
const FACT_LINT_EXCEPTIONS: { where: string; literal: string; why: string }[] = [
  { where: 'src/data/copy/home.ts homeCopy.ko.feats.alt', literal: '293', why: 'the lettering of the neon sign in the picture, which its alt text reads out' },
  { where: 'src/data/copy/home.ts homeCopy.en.feats.alt', literal: '293', why: 'the lettering of the neon sign in the picture, which its alt text reads out' },
];
/** Terms whose digit is part of the word, not a fact (stripped everywhere before the digit check). */
const TERMS: { literal: string; why: string }[] = [
  { literal: '제1저자', why: '"first author": a term (the growth infographic, src/data/growth.ts), not a count' },
];
const MONTH = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/;
const awards = parseYamlList(readFileSync(join(ROOT, 'src/data/awards.yaml'), 'utf8')).map((a) => awardSchema.parse(a));
const AWARD_NAMES = [...new Set([...Object.values(AWARD_LEVEL_NAME).flatMap((n) => [n.ko, n.en]), ...awards.flatMap((a) => [a.name.ko, a.name.en])])];

interface Leaf { where: string; text: string; lang: Lang | null }

function leaves(value: unknown, where: string, lang: Lang | null, out: Leaf[]): void {
  if (typeof value === 'string') out.push({ where, text: value, lang });
  else if (Array.isArray(value)) value.forEach((item, i) => leaves(item, `${where}[${i}]`, lang, out));
  else if (value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    for (const [key, child] of Object.entries(value)) {
      if (!SKIP_KEYS.has(key)) leaves(child, `${where}.${key}`, key === 'ko' || key === 'en' ? key : lang, out);
    }
  }
}

const modules = {
  ...import.meta.glob('../../src/data/copy/**/*.ts', { eager: true }),
  ...import.meta.glob('../../src/variants/*.ts', { eager: true }),
  ...import.meta.glob('../../src/data/research-page.ts', { eager: true }),
  ...import.meta.glob('../../src/data/growth.ts', { eager: true }),
} as Record<string, Record<string, unknown>>;

function scanned(): Leaf[] {
  const out: Leaf[] = [];
  for (const [file, exports] of Object.entries(modules)) {
    const rel = file.replace(/^(\.\.\/)+/, '');
    for (const [name, value] of Object.entries(exports)) leaves(value, `${rel} ${name}`, null, out);
  }
  return out;
}

function stripComments(source: string): string {
  return source.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
}

describe('fact lint (R-4)', () => {
  it('scanned copy holds facts only as tokens', () => {
    const used = new Map<string, number>();
    const problems: string[] = [];
    for (const leaf of scanned()) {
      const { text } = leaf;
      let rest = text.replace(FACT_TOKEN, '');
      for (const term of TERMS) rest = rest.split(term.literal).join('');
      for (const ex of FACT_LINT_EXCEPTIONS) {
        if (leaf.where === ex.where && rest.includes(ex.literal)) {
          rest = rest.replace(ex.literal, '');
          used.set(ex.where, (used.get(ex.where) ?? 0) + 1);
        }
      }
      if (/[0-9]/.test(rest)) problems.push(`${leaf.where}: digit in "${leaf.text}"`);
      for (const award of AWARD_NAMES) if (rest.includes(award)) problems.push(`${leaf.where}: award name "${award}" in "${leaf.text}"`);
      if (MONTH.test(rest)) problems.push(`${leaf.where}: month name in "${leaf.text}"`);
      if (/[{}]/.test(rest)) problems.push(`${leaf.where}: stray brace in "${leaf.text}"`);
      for (const lang of leaf.lang ? [leaf.lang] : (['ko', 'en'] as const)) {
        try {
          resolveFacts(text, lang, facts);
        } catch (error) {
          problems.push(`${leaf.where} (${lang}): ${(error as Error).message}`);
        }
      }
    }
    expect(problems).toEqual([]);
    for (const ex of FACT_LINT_EXCEPTIONS) expect(used.get(ex.where), `exception ${ex.where} must match exactly once`).toBe(1);
  });

  it('num values are label numbers only', () => {
    const found: string[] = [];
    const visit = (value: unknown, where: string, key: string | null): void => {
      if (typeof value === 'string') {
        if (key === 'num') {
          found.push(where);
          expect(value, where).toMatch(LABEL_NUMBER);
        }
      } else if (Array.isArray(value)) value.forEach((item, i) => visit(item, `${where}[${i}]`, key));
      else if (value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
        for (const [k, child] of Object.entries(value)) visit(child, `${where}.${k}`, k);
      }
    };
    for (const [file, exports] of Object.entries(modules)) for (const [name, value] of Object.entries(exports)) visit(value, `${file.replace(/^(\.\.\/)+/, '')} ${name}`, null);
    // not vacuous: the four lines of the title menu in both languages
    expect(found.filter((where) => where.startsWith('src/data/copy/home.ts homeCopy.'))).toHaveLength(8);
    expect('01 / 04').not.toMatch(LABEL_NUMBER);
  });

  it('components, views and layouts never spell CoG 2026, IEEE or an award name (comments aside)', () => {
    const offenders: string[] = [];
    for (const dir of ['src/components', 'src/views', 'src/layouts']) {
      for (const file of walk(join(ROOT, dir)).filter((f) => f.endsWith('.astro'))) {
        const text = stripComments(readFileSync(file, 'utf8'));
        for (const needle of ['CoG 2026', 'IEEE', ...AWARD_NAMES]) {
          if (text.includes(needle)) offenders.push(`${relative(ROOT, file).split(sep).join('/')}: ${needle}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the same fact reads the same on both versions (spec §12)', () => {
    for (const lang of ['ko', 'en'] as const) {
      const copy = { game: versionCopy(gameVariant, lang), data: versionCopy(dataVariant, lang) };
      const tokensOf = (pairs: readonly (readonly [string, string])[]) => new Set(pairs.flatMap(([raw]) => tokensIn(raw)));
      const gameTokens = tokensOf(copy.game);
      const shared = [...tokensOf(copy.data)].filter((token) => gameTokens.has(token));
      // not vacuous: at least the graduation month and the CoG venue are shared facts
      expect(shared, `${lang} shared tokens`).toEqual(expect.arrayContaining(['person.graduation', 'pub.cog-2026-engagement.venueShort']));
      for (const token of shared) {
        const value = resolveFacts(`{${token}}`, lang, facts); // computed once per token and language
        for (const [version, pairs] of Object.entries(copy)) {
          for (const [raw, rendered] of pairs.filter(([text]) => tokensIn(text).includes(token))) {
            expect(rendered, `${version} ${lang} {${token}} in "${raw}"`).toContain(value);
            expect(rendered, `${version} ${lang} token residue`).not.toMatch(/[{}]/);
          }
        }
      }
      const game = resolveIdentity(gameVariant, lang, facts);
      const data = resolveIdentity(dataVariant, lang, facts);
      expect(game.status.startsWith(data.status), `${lang} graduation clause`).toBe(true);
    }
  });
});

/**
 * [raw, rendered] pairs of one version's copy in one language: the identity strings next to what resolveIdentity (the
 * views' only path) makes of them, then every line of the version's home as its view renders it.
 */
function versionCopy(variant: Variant, lang: Lang): (readonly [string, string])[] {
  const { identity } = variant;
  const shown = resolveIdentity(variant, lang, facts);
  const home: Leaf[] = [];
  leaves((variant.id === 'game' ? homeCopy : dataHomeCopy)[lang], 'home', lang, home);
  return [
    [identity.headline[lang], shown.headline],
    [identity.siteTitle[lang], shown.siteTitle],
    [identity.tagline[lang], shown.tagline],
    [identity.status[lang], shown.status],
    [identity.about[lang], shown.about],
    ...home.map(({ text }) => [text, resolveFacts(text, lang, facts)] as const),
  ];
}
