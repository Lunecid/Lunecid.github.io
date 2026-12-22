// One page module per version and language. Astro inlines the CSS of every module a page imports, rendered or not, so a
// page imports the view of its own version only and a view imports its own version's layout only: no page carries the
// other version's sheets.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VARIANT_IDS } from '../../src/variants/ids';

const read = (rel: string): string => readFileSync(rel, 'utf8');
const LAYOUT = { game: 'BaseLayout', data: 'DataLayout' } as const;
const PAGES = ['index.astro', 'records.astro', 'research/index.astro', 'research/[slug].astro', 'projects/index.astro', 'projects/[slug].astro'];
const PAGES_OF = { game: [...PAGES, 'player-log.astro'], data: PAGES } as const;
const ROOTS = [['src/pages', 'ko'], ['src/pages/en', 'en']] as const;
const astroFiles = (dir: string, root: string = dir): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? astroFiles(join(dir, e.name), root) : e.name.endsWith('.astro') ? [relative(root, join(dir, e.name)).split(sep).join('/')] : [],
  );
/** Value imports of .astro modules (type-only imports are erased and add no module edge, so no CSS). */
const astroImports = (file: string): string[] =>
  [...read(file).matchAll(/^import\s+(?!type\s)\w+\s+from\s+'([^']+\.astro)';/gm)].map((m) => relative('.', join(file, '..', m[1]!)).split(sep).join('/'));

describe('version page modules', () => {
  it('each version has its own page files in both languages, and no shared [variant] route', () => {
    for (const [root] of ROOTS) {
      expect(existsSync(`${root}/[variant]`), root).toBe(false);
      for (const variant of VARIANT_IDS) expect(astroFiles(`${root}/${variant}`).sort(), `${root}/${variant}`).toEqual([...PAGES_OF[variant]].sort());
    }
  });

  it('a page imports one module, a view of its own version, and hands it its language', () => {
    for (const variant of VARIANT_IDS) {
      for (const [root, lang] of ROOTS) {
        for (const page of PAGES_OF[variant]) {
          const file = `${root}/${variant}/${page}`;
          const imports = astroImports(file);
          expect(imports, file).toHaveLength(1);
          expect(imports[0], file).toMatch(new RegExp(`^src/views/${variant}/\\w+View\\.astro$`));
          expect(read(file), file).toContain(`lang="${lang}"`);
        }
      }
    }
  });

  it('both languages of a page use the same view', () => {
    for (const variant of VARIANT_IDS) {
      for (const page of PAGES_OF[variant]) expect(astroImports(`src/pages/en/${variant}/${page}`), page).toEqual(astroImports(`src/pages/${variant}/${page}`));
    }
  });

  it('a view imports its own version\'s layout and nothing of the other version', () => {
    for (const variant of VARIANT_IDS) {
      const other = variant === 'game' ? { layout: LAYOUT.data, folder: 'components/museum/' } : { layout: LAYOUT.game, folder: 'components/game/' };
      for (const view of readdirSync(`src/views/${variant}`)) {
        const file = `src/views/${variant}/${view}`;
        const imports = astroImports(file);
        expect(imports.filter((i) => i.startsWith('src/layouts/')), file).toEqual([`src/layouts/${LAYOUT[variant]}.astro`]);
        expect(imports.filter((i) => i.includes(other.layout) || i.includes(other.folder)), file).toEqual([]);
      }
    }
  });

  it('the shared pages (opening, statistics, notices) belong to neither version', () => {
    const shared = readdirSync('src/views').filter((f) => f.endsWith('.astro')).sort();
    expect(shared).toEqual(['ChooserView.astro', 'LegalView.astro', 'StatsView.astro']);
    for (const view of shared) {
      const file = `src/views/${view}`;
      expect(astroImports(file).filter((i) => /^src\/(?:layouts|components\/(?:game|museum))\//.test(i)), file).toEqual(['src/layouts/NeutralLayout.astro']);
    }
  });
});
