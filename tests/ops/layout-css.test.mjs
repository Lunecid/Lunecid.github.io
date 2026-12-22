// Which stylesheet reaches which page. Every page inlines tokens.css, base.css and the scoped CSS of the modules its page
// module imports (rendered or not, so each version has page modules of its own). Each version's own sheet is one
// external, content-hashed file: game.css on the game's pages, data-site.css (the museum) on the general version's and on
// the pages outside both. The opening waits for no file: its chooser.css is inlined, on the two openings only.
// A sheet's "own" classes are the classes it defines that no other stylesheet in src/ names (other src/**/*.css files,
// <style> blocks of src/**/*.astro): they reach a page only through that sheet.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { test } from 'node:test';

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const posix = (file) => file.split(sep).join('/');
const inDist = (href) => join('dist', ...href.split('/').filter(Boolean));
const classesIn = (css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
const styleText = (text) => [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
const has = (css, cls) => new RegExp(`\\.${cls}(?![\\w-])`).test(css);

const SHEETS = {
  game: { sources: ['src/styles/game.css'], href: /^\/_astro\/game\.[\w-]{6,}\.css$/ },
  museum: { sources: ['src/styles/museum.css', 'src/styles/growth-data.css'], href: /^\/_astro\/data-site\.[\w-]{6,}\.css$/ },
};
const sources = walk('src').map(posix).filter((f) => /\.(?:css|astro)$/.test(f));
const cssOf = (file) => (file.endsWith('.css') ? readFileSync(file, 'utf8') : styleText(readFileSync(file, 'utf8')));

function ownClasses(sheet) {
  const others = new Set(sources.filter((f) => !sheet.sources.includes(f)).flatMap((f) => [...classesIn(cssOf(f))]));
  return [...new Set(sheet.sources.flatMap((f) => [...classesIn(cssOf(f))]))].filter((c) => !others.has(c)).sort();
}
const chooserOwn = ownClasses({ sources: ['src/styles/chooser.css'] });
const own = Object.fromEntries(Object.entries(SHEETS).map(([name, sheet]) => [name, ownClasses(sheet)]));

const pages = walk('dist')
  .filter((f) => f.endsWith('.html'))
  .map((f) => {
    const html = readFileSync(f, 'utf8');
    return {
      path: posix(relative('dist', f)),
      variant: html.match(/<html\b[^>]*\bdata-variant="([a-z]+)"/)?.[1] ?? null,
      head: /<head[^>]*>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? '',
      html,
      links: [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map((m) => /\bhref="([^"]+)"/.exec(m[0])?.[1] ?? ''),
      inline: styleText(html),
    };
  });
const OPENINGS = ['index.html', 'en/index.html'];
const GROWTH_PAGES = ['game/research/index.html', 'en/game/research/index.html'];
const isGrowthSheet = (href) => /^\/_astro\/growth-game\.[\w-]{6,}\.css$/.test(href);
/** The sheet a page is to link: the openings, the printed documents, the stubs and /link-return/ link none. */
const sheetFor = (p) => (p.variant === 'game' ? 'game' : p.variant === null || OPENINGS.includes(p.path) ? null : 'museum');

test('each version sheet has classes of its own to look for, and dist holds pages of every kind', () => {
  for (const [name, classes] of Object.entries({ ...own, chooser: chooserOwn })) assert.ok(classes.length >= 5, `${name}: ${classes.join(' ')}`);
  assert.ok(pages.filter((p) => p.variant === 'game').length >= 18, 'the game pages');
  assert.ok(pages.filter((p) => p.variant === 'data').length >= 16, 'the general pages');
  assert.ok(pages.filter((p) => p.variant === 'neutral').length >= 8, 'the pages outside both versions');
  assert.deepEqual(OPENINGS.filter((path) => !pages.some((p) => p.path === path)), []);
});

for (const [name, sheet] of Object.entries(SHEETS)) {
  test(`the ${name} sheet is one hashed file that its pages link once, in <head>; no other page names it`, () => {
    const users = pages.filter((p) => sheetFor(p) === name);
    const hrefs = new Set(users.flatMap((p) => p.links.filter((href) => sheet.href.test(href))));
    assert.equal(hrefs.size, 1, `${name}: ${[...hrefs].join(', ') || 'no sheet linked'}`);
    const [href] = hrefs;
    assert.ok(existsSync(inDist(href)), `${href} is in dist`);
    for (const p of users) {
      assert.equal(p.links.filter((l) => l === href).length, 1, `${p.path}: links the ${name} sheet once`);
      assert.ok(p.head.includes(`href="${href}"`), `${p.path}: the link sits in <head> (no flash of unstyled content)`);
    }
    for (const p of pages.filter((q) => sheetFor(q) !== name)) assert.ok(!p.html.includes(href), `${p.path}: names the ${name} sheet`);
  });

  test(`the ${name} sheet's own rules are in its file and never inlined in a page`, () => {
    const href = pages.find((p) => sheetFor(p) === name).links.find((l) => sheet.href.test(l));
    const css = readFileSync(inDist(href), 'utf8');
    assert.deepEqual(own[name].filter((c) => !has(css, c)), [], `${href} lacks classes of its sources`);
    for (const p of pages) assert.deepEqual(own[name].filter((c) => has(p.inline, c)), [], `${p.path}: the ${name} sheet is inlined`);
  });
}

test("a page links no stylesheet beside its version's own; only the game's two research pages add the growth chart's, after it", () => {
  for (const p of pages) {
    const name = sheetFor(p);
    const extra = p.links.filter((href) => !(name && SHEETS[name].href.test(href)));
    if (GROWTH_PAGES.includes(p.path)) {
      assert.equal(extra.length, 1, `${p.path}: ${extra.join(', ') || 'no growth sheet'}`);
      assert.ok(isGrowthSheet(extra[0]), `${p.path}: ${extra[0]}`);
      assert.ok(p.links.findIndex((l) => SHEETS.game.href.test(l)) < p.links.indexOf(extra[0]), `${p.path}: the game sheet (its colours) comes first`);
    } else assert.deepEqual(extra, [], `${p.path}: links another stylesheet`);
  }
});

test("the opening's rules are inlined in the two openings, which link no stylesheet, and in no other page", () => {
  for (const p of pages) {
    const opening = OPENINGS.includes(p.path);
    assert.deepEqual(chooserOwn.filter((c) => has(p.inline, c) !== opening), [], `${p.path}: chooser.css is ${opening ? 'not ' : ''}inlined`);
  }
});

// Live SVG feTurbulence cost 0.6–1.2 s of main-thread rasterising per page on phones (TBT up to 685 ms): every brush mark
// and texture ships as a picture.
test('no stylesheet draws with SVG noise', () => {
  const files = [...new Set(pages.flatMap((p) => p.links))].map((href) => [href, readFileSync(inDist(href), 'utf8')]);
  for (const [name, css] of [...files, ...pages.map((p) => [p.path, p.inline])]) assert.ok(!/feTurbulence|%3Cfilter|<filter/i.test(css), `${name}: SVG noise`);
});
