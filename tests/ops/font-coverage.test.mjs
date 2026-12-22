// Batch 2 guard: every character the built site can render with its web fonts is in the subset file that page
// actually loads. Run after `npm run build`: npm run test:ops.
//
// It re-reads the output independently of the build step (scripts/fonts/build.mjs): each page is parsed with jsdom,
// its @font-face rules are read from the page itself, and each rule's font file is read from dist/ — the real
// file's cmap, not a list of characters. A character is checked against the face that would draw it (the last
// declared face of the family whose unicode-range covers it). The paper sheet's Hangul is checked against the
// Korean serif, the headings and [data-serif] text against the museum face, on the pages that declare them.
// Characters no text font is expected to draw (controls, invisible format characters, emoji such as 🔒) are left
// out. A missing character fails the test only when the source font (Pretendard Variable, Noto Serif KR, Gowun
// Batang Bold) has it; one the source font lacks is printed as a warning (fix round 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, sep } from 'node:path';
import { JSDOM } from 'jsdom';
import { isHangul } from '../../scripts/fonts/glyphs.mjs';
import { cmapCodePoints, parseName, woff2Tables } from '../../scripts/fonts/sfnt.mjs';
import { MUSEUM_FAMILY, SANS_FAMILY, SERIF_KO_FAMILY } from '../../src/lib/fonts.ts';

const DIST = process.env.DIST_DIR ?? 'dist';

/** @param {string} dir @returns {string[]} */
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

function builtPages() {
  assert.ok(existsSync(join(DIST, 'index.html')), `${DIST}/index.html missing: run npm run build first`);
  return walk(DIST)
    .filter((f) => f.endsWith('.html'))
    .map((file) => ({ file, route: '/' + relative(DIST, file).split(sep).join('/').replace(/index\.html$/, '') }))
    .filter((p) => !p.route.startsWith('/print/')) // PDF sources: PrintLayout and the static "Pretendard Print" family
    .filter((p) => !/data-legacy-redirect|data-utility-page/.test(readFileSync(p.file, 'utf8'))); // P1-13: redirect stubs, AL-16: utility pages carry no page fonts
}

/** Controls, invisible format characters, variation selectors and emoji-presentation characters. @param {string} ch */
function ignorable(ch) {
  const cp = /** @type {number} */ (ch.codePointAt(0));
  return (
    cp < 0x20 || (cp >= 0x7f && cp <= 0x9f) || (cp >= 0x200b && cp <= 0x200f) || (cp >= 0x2028 && cp <= 0x202e) ||
    (cp >= 0x2060 && cp <= 0x206f) || (cp >= 0xfe00 && cp <= 0xfe0f) || cp === 0xfeff || /\p{Emoji_Presentation}/u.test(ch)
  );
}

/** Parses "U+AC00-D7FF,U+1100-11FF" (absent = everything). @param {string | undefined} value */
function unicodeRange(value) {
  if (!value) return () => true;
  const ranges = value.split(',').map((part) => {
    const [lo, hi = lo] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(lo, 16), parseInt(hi, 16)];
  });
  return (/** @type {number} */ cp) => ranges.some(([lo, hi]) => cp >= lo && cp <= hi);
}

/** @type {Map<string, Set<number>>} */
const cmapCache = new Map();
/** Code points of a font file served at `url` from dist. @param {string} url */
function fontCmap(url) {
  if (!cmapCache.has(url)) {
    const file = join(DIST, ...url.split('/').filter(Boolean));
    assert.ok(existsSync(file), `font file ${url} is not in ${DIST}`);
    const cmap = woff2Tables(readFileSync(file)).get('cmap');
    assert.ok(cmap, `${url} has no cmap table`);
    cmapCache.set(url, cmapCodePoints(cmap));
  }
  return /** @type {Set<number>} */ (cmapCache.get(url));
}

/**
 * The @font-face rules a page declares in its own <style> elements.
 * @param {Document} doc
 * @returns {{ family: string; url: string; covers: (cp: number) => boolean }[]}
 */
function fontFaces(doc) {
  const css = [...doc.querySelectorAll('style')].map((s) => s.textContent ?? '').join('\n');
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
    const decl = (/** @type {string} */ name) => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(m[1])?.[1].trim();
    const family = (decl('font-family') ?? '').replace(/^["']|["']$/g, '');
    const url = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(decl('src') ?? '')?.[1] ?? '';
    return { family, url, covers: unicodeRange(decl('unicode-range')) };
  });
}

/** Every string a page can put on screen: text, attribute values, stylesheet strings, inline script text. @param {Element} root */
function renderableText(root) {
  const doc = root.ownerDocument;
  let text = root.textContent ?? '';
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const attr of el.attributes) text += ` ${attr.value}`;
    if (el.localName === 'template') text += ` ${/** @type {HTMLTemplateElement} */ (el).content.textContent}`;
  }
  if (root === doc.documentElement) {
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) text = text.replace(s.textContent ?? '', ' ');
    // stylesheet strings may spell characters as CSS escapes (content: "\2192")
    for (const s of doc.querySelectorAll('style')) {
      text += (s.textContent ?? '').replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
    }
  }
  return text;
}

/**
 * Characters of `text` that the page's faces of `family` do not draw.
 * @param {string} text @param {ReturnType<typeof fontFaces>} faces @param {string} family
 */
function uncoveredBy(text, faces, family) {
  const own = faces.filter((f) => f.family === family).reverse(); // the last declared matching face wins
  /** @type {Set<string>} */
  const missing = new Set();
  for (const ch of new Set(text)) {
    if (ignorable(ch)) continue;
    const cp = /** @type {number} */ (ch.codePointAt(0));
    const face = own.find((f) => f.covers(cp));
    if (!face || !fontCmap(face.url).has(cp)) missing.add(ch);
  }
  return [...missing].sort();
}

// ── source fonts: a character missing from a subset is a pipeline bug only when the source font has it ──

const require = createRequire(import.meta.url);
/** @type {Map<string, Set<number>>} */
const sourceCache = new Map();
/** @param {string} key @param {() => Set<number>} load */
const cached = (key, load) => {
  if (!sourceCache.has(key)) sourceCache.set(key, load());
  return /** @type {Set<number>} */ (sourceCache.get(key));
};
/** @param {string} file */
const fileCmap = (file) => cmapCodePoints(/** @type {Buffer} */ (woff2Tables(readFileSync(file)).get('cmap')));
/** Code points of a family fontsource ships in slices. @param {string} key @param {string} first a slice of it @param {RegExp} slices */
const sliced = (key, first, slices) =>
  cached(key, () => {
    const dir = dirname(require.resolve(first));
    /** @type {Set<number>} */
    const all = new Set();
    for (const f of readdirSync(dir).filter((f) => slices.test(f))) for (const cp of fileCmap(join(dir, f))) all.add(cp);
    return all;
  });
/** Code points of the source of each subset family: Pretendard Variable, every Noto Serif KR slice, every Gowun Batang Bold slice. */
const SOURCE = {
  [SANS_FAMILY]: () => cached('sans', () => fileCmap(require.resolve('pretendard/dist/web/variable/woff2/PretendardVariable.woff2'))),
  [SERIF_KO_FAMILY]: () => sliced('serif', '@fontsource-variable/noto-serif-kr/files/noto-serif-kr-0-wght-normal.woff2', /^noto-serif-kr-\d+-wght-normal\.woff2$/),
  [MUSEUM_FAMILY]: () => sliced('museum', '@fontsource/gowun-batang/files/gowun-batang-0-700-normal.woff2', /^gowun-batang-(?:\d+|latin)-700-normal\.woff2$/),
};
const SOURCE_NAME = { [SANS_FAMILY]: 'Pretendard Variable', [SERIF_KO_FAMILY]: 'Noto Serif KR', [MUSEUM_FAMILY]: 'Gowun Batang Bold' };

/** "똠 (U+B620)" @param {string[]} chars */
const describe = (chars) => chars.map((ch) => `${ch} (U+${ch.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')})`).join(' ');

/**
 * Splits what `family` does not draw into problems (the source font has the glyph, so the subset should: a
 * pipeline bug) and warnings (the source font has none: third-party text such as a CJK ideograph in a fetched
 * GitHub description; a system font draws it, and the daily build must not fail on it).
 * @param {string} text @param {ReturnType<typeof fontFaces>} faces @param {string} family
 * @param {string[]} problems @param {string[]} warnings
 */
function check(text, faces, family, problems, warnings) {
  const missing = uncoveredBy(text, faces, family);
  if (missing.length === 0) return;
  const source = SOURCE[family]();
  const bug = missing.filter((ch) => source.has(/** @type {number} */ (ch.codePointAt(0))));
  const absent = missing.filter((ch) => !bug.includes(ch));
  if (bug.length > 0) problems.push(`"${family}" lacks ${describe(bug)}, which ${SOURCE_NAME[family]} has`);
  if (absent.length > 0) warnings.push(`${SOURCE_NAME[family]} has no glyph for ${describe(absent)}; a system font draws it`);
}

/** Non-ASCII characters of every client bundle (islands render these from their own code). */
function clientScriptText() {
  return walk(join(DIST, '_astro'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => [...readFileSync(f, 'utf8')].filter((ch) => ch.charCodeAt(0) >= 0x80).join(''))
    .join('');
}

/** Text of the stylesheets a page links (the data pages' shared data-site sheet), CSS escapes decoded. @param {string} html */
function linkedStyleText(html) {
  return [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/_astro\/[^"]+\.css)"/g)]
    .map((m) => readFileSync(join(DIST, ...m[1].split('/').filter(Boolean)), 'utf8'))
    .join('')
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

/**
 * Checks one page's HTML: the sans face must draw every renderable character (plus the client bundles'), the
 * Korean serif (where declared) every Hangul syllable of the paper sheet, the museum face (where declared) every
 * character of the headings and the [data-serif] text — each as far as its source font can.
 * @param {string} html @param {string} scriptText
 * @returns {{ problems: string[]; warnings: string[] }}
 */
export function checkPage(html, scriptText) {
  const doc = new JSDOM(html).window.document;
  const faces = fontFaces(doc);
  /** @type {string[]} */
  const problems = [];
  /** @type {string[]} */
  const warnings = [];
  if (!faces.some((f) => f.family === SANS_FAMILY)) problems.push(`no @font-face for "${SANS_FAMILY}"`);
  else check(renderableText(doc.documentElement) + scriptText, faces, SANS_FAMILY, problems, warnings);
  if (faces.some((f) => f.family === SERIF_KO_FAMILY)) {
    const sheet = doc.querySelector('article.paper');
    if (!sheet) problems.push(`"${SERIF_KO_FAMILY}" declared but the page has no paper sheet`);
    else {
      const hangul = [...renderableText(sheet)].filter((ch) => /\p{Script=Hangul}/u.test(ch)).join('');
      if (hangul.length === 0) problems.push(`"${SERIF_KO_FAMILY}" declared but the paper sheet has no Hangul`);
      check(hangul, faces, SERIF_KO_FAMILY, problems, warnings);
    }
  }
  if (faces.some((f) => f.family === MUSEUM_FAMILY)) {
    const headings = [...doc.querySelectorAll('h1, h2, h3, h4, [data-serif]')].map((el) => el.textContent ?? '').join('');
    if (headings.trim() === '') problems.push(`"${MUSEUM_FAMILY}" declared but the page has no heading`);
    check(headings, faces, MUSEUM_FAMILY, problems, warnings);
  } else if (doc.querySelector('[data-serif]')) problems.push(`[data-serif] text but no @font-face for "${MUSEUM_FAMILY}"`);
  if (/\/_fonts\//.test(html)) problems.push('an unresolved /_fonts/ placeholder is left in the page');
  return { problems, warnings };
}

test('every character a built page can render is in the subset font file that page loads', () => {
  const scripts = clientScriptText();
  /** @type {string[]} */
  const failures = [];
  for (const p of builtPages()) {
    const html = readFileSync(p.file, 'utf8');
    const { problems, warnings } = checkPage(html, scripts + linkedStyleText(html));
    failures.push(...problems.map((msg) => `${p.route}: ${msg}`));
    for (const msg of warnings) console.warn(`warning: ${p.route}: ${msg}`);
  }
  assert.deepEqual(failures, []);
});

// owner 2026-12-10 (named change): the ACM SAC 2027 paper has Korean paper pages too, so two papers × two versions
// owner 2026-12-20 (named change): + the Database Research paper and the M.S. thesis (written in Korean), so four × two
test('the Korean paper pages load the Korean serif and no other page does', () => {
  const withSerif = builtPages()
    .filter((p) => fontFaces(new JSDOM(readFileSync(p.file, 'utf8')).window.document).some((f) => f.family === SERIF_KO_FAMILY))
    .map((p) => p.route);
  assert.deepEqual(withSerif.sort(), [
    '/data/research/cog-2026-engagement/', '/data/research/dbr-counseling-keywords/', '/data/research/ms-thesis-engagement-value/',
    '/data/research/sac-2027-evaluation-units/',
    '/game/research/cog-2026-engagement/', '/game/research/dbr-counseling-keywords/', '/game/research/ms-thesis-engagement-value/',
    '/game/research/sac-2027-evaluation-units/',
  ]);
});

// MO-29 (named): the Korean heading face ("SB Serif KR Head", P2-3) left the site once no page declared it (data pages
// in DS-1, the chooser in MO-23); its build entry, instance test and [data-serif] self-test went with it. This guard stays.
test('no page declares or preloads the removed Korean heading face, and dist ships no file of it', () => {
  /** @type {string[]} */
  const wrong = [];
  for (const p of builtPages()) {
    const html = readFileSync(p.file, 'utf8');
    if (fontFaces(new JSDOM(html).window.document).some((f) => f.family === 'SB Serif KR Head')) wrong.push(`${p.route}: declares it`);
    if (/sb-serif-kr-head/.test(html)) wrong.push(`${p.route}: names its file`);
  }
  assert.deepEqual(wrong, []);
  assert.equal(walk(join(DIST, '_astro')).filter((f) => /[\\/]sb-serif-kr-head\./.test(f)).length, 0);
});

test('self-test: a character the source font has but the subset lacks fails, named', () => {
  const html = readFileSync(join(DIST, 'game', 'index.html'), 'utf8');
  const probe = '똠'; // U+B620: in Pretendard, used nowhere on the site
  const cmap = fontCmap(/** @type {string} */ (fontFaces(new JSDOM(html).window.document).find((f) => f.family === SANS_FAMILY)?.url));
  assert.equal(cmap.has(0xb620), false, 'the probe must not be in the subset');
  assert.equal(SOURCE[SANS_FAMILY]().has(0xb620), true, 'the probe must be in Pretendard');
  const planted = checkPage(html.replace('</main>', `<p>${probe}</p></main>`), '');
  assert.equal(planted.problems.length, 1);
  assert.match(planted.problems[0], /"SB Sans" lacks 똠 \(U\+B620\), which Pretendard Variable has/);
  assert.deepEqual(planted.warnings, []);
  // and from a client bundle, too
  assert.match(checkPage(html, probe).problems[0], /똠/);
});

test('self-test: a character the source font lacks only warns (third-party text never fails the build)', () => {
  const html = readFileSync(join(DIST, 'game', 'index.html'), 'utf8');
  const probe = '漢'; // U+6F22: a CJK ideograph, e.g. from a fetched GitHub description; Pretendard has none
  assert.equal(SOURCE[SANS_FAMILY]().has(0x6f22), false, 'the probe must not be in Pretendard');
  const planted = checkPage(html.replace('</main>', `<p>${probe}</p></main>`), '');
  assert.deepEqual(planted.problems, []);
  assert.equal(planted.warnings.length, 1);
  assert.match(planted.warnings[0], /Pretendard Variable has no glyph for 漢 \(U\+6F22\)/);
});

test('self-test: the Korean serif fails on a syllable Noto Serif KR has, warns on archaic jamo it lacks', () => {
  const html = readFileSync(join(DIST, 'game/research/cog-2026-engagement/index.html'), 'utf8');
  const inSheet = (/** @type {string} */ probe) => html.replace('</article>', `<p>${probe}</p></article>`);
  assert.equal(SOURCE[SERIF_KO_FAMILY]().has(0xb620), true);
  const bug = checkPage(inSheet('똠'), '');
  assert.ok(bug.problems.some((p) => /"SB Serif KR" lacks 똠 \(U\+B620\), which Noto Serif KR has/.test(p)), bug.problems.join('\n'));
  const jamo = 'ᄀ'; // U+1100 HANGUL CHOSEONG KIYEOK: neither Pretendard nor Noto Serif KR has it
  assert.equal(SOURCE[SERIF_KO_FAMILY]().has(0x1100), false);
  const absent = checkPage(inSheet(jamo), '');
  assert.deepEqual(absent.problems, []);
  assert.ok(absent.warnings.some((w) => /Noto Serif KR has no glyph for ᄀ \(U\+1100\)/.test(w)), absent.warnings.join('\n'));
});

test('the general version, the neutral pages and the opening declare one museum face and preload it; no game page declares it', () => {
  /** @type {string[]} */
  const wrong = [];
  const count = { with: 0, game: 0 };
  /** @type {Set<string>} */
  const files = new Set();
  for (const p of builtPages()) {
    const html = readFileSync(p.file, 'utf8');
    const face = fontFaces(new JSDOM(html).window.document).filter((f) => f.family === MUSEUM_FAMILY);
    const preloads = [...html.matchAll(/<link rel="preload" href="([^"]+)"[^>]*as="font"/g)].map((m) => m[1]);
    if (/^\/(en\/)?game\//.test(p.route)) {
      count.game += 1;
      if (face.length > 0 || /sb-museum/.test(html)) wrong.push(`${p.route}: names the museum face`);
      continue;
    }
    count.with += 1;
    if (face.length !== 1) wrong.push(`${p.route}: ${face.length} museum faces`);
    else if (!preloads.includes(face[0].url)) wrong.push(`${p.route}: the museum face ${face[0].url} is not preloaded`);
    if (face[0]) files.add(face[0].url);
  }
  assert.deepEqual(wrong, []);
  assert.ok(count.with > 25 && count.game > 25, JSON.stringify(count));
  assert.equal(files.size, 1, 'one file for all of them');
});

test('self-test: a heading character Gowun Batang has but its subset lacks fails, named; body text is not asked of it; [data-serif] without the face fails', () => {
  const html = readFileSync(join(DIST, 'data', 'index.html'), 'utf8');
  const probe = '똠';
  assert.equal(SOURCE[MUSEUM_FAMILY]().has(0xb620), true, 'the probe must be in Gowun Batang');
  const plant = (/** @type {string} */ body) => checkPage(html.replace('</main>', `${body}</main>`), '').problems.filter((x) => x.includes(MUSEUM_FAMILY));
  assert.equal(plant(`<h3>${probe}</h3>`).length, 1);
  assert.match(plant(`<p data-serif>${probe}</p>`)[0], /"SB Museum" lacks 똠 \(U\+B620\), which Gowun Batang Bold has/);
  assert.deepEqual(plant(`<p>${probe}</p>`), []);
  const game = readFileSync(join(DIST, 'game', 'index.html'), 'utf8');
  assert.match(checkPage(game.replace('</main>', '<p data-serif>DATA</p></main>'), '').problems.join('\n'), /no @font-face for "SB Museum"/);
});

test('the museum subset is one static Gowun Batang file with its copyright and licence', () => {
  const files = walk(join(DIST, '_astro')).filter((f) => /[\\/]sb-museum\.[\w-]+\.woff2$/.test(f));
  assert.equal(files.length, 1);
  const tables = woff2Tables(readFileSync(files[0]));
  assert.equal(tables.has('fvar'), false);
  const records = parseName(/** @type {Buffer} */ (tables.get('name')));
  assert.match(records.find((r) => r.nameID === 0)?.value ?? '', /Gowun Batang/);
  assert.match(records.find((r) => r.nameID === 13)?.value ?? '', /SIL Open Font License/);
  assert.match(records.find((r) => r.nameID === 14)?.value ?? '', /OFL|openfontlicense/i);
});

test('the faces of the earlier design left the site: no page names them, dist ships no file of them', () => {
  const gone = /sb-(?:display|cover-[a-z]+)\.|SB (?:Display|Cover)/;
  assert.deepEqual(builtPages().filter((p) => gone.test(readFileSync(p.file, 'utf8'))).map((p) => p.route), []);
  assert.deepEqual(walk(join(DIST, '_astro')).filter((f) => gone.test(f)), []);
});

// ── OFL: the Pretendard subset is a Modified Version and must not be published under the Reserved Font Name ──

test('the sans subsets do not present "Pretendard" as their name and keep the copyright and license records', () => {
  const files = walk(join(DIST, '_astro')).filter((f) => /[\\/]sb-sans(?:-ko(?:-page)?)?\.[\w-]+\.woff2$/.test(f));
  assert.equal(files.filter((f) => !/-ko-page\./.test(f)).length, 2, 'the core and the shared Hangul sans subset in dist/_astro');
  assert.ok(files.some((f) => /-ko-page\./.test(f)), 'the Korean pages\' own Hangul subsets');
  for (const file of files) {
    const name = woff2Tables(readFileSync(file)).get('name');
    assert.ok(name, `${file}: name table`);
    const records = parseName(name);
    const nameRecords = records.filter((r) => [1, 3, 4, 6, 16, 17, 25].includes(r.nameID) || r.nameID >= 256);
    assert.ok(nameRecords.some((r) => r.nameID === 1 && r.value === SANS_FAMILY), `${file}: name ID 1 is "${SANS_FAMILY}"`);
    assert.deepEqual(nameRecords.filter((r) => /pretendard/i.test(r.value)).map((r) => `${file}: ${r.nameID}: ${r.value}`), []);
    assert.match(records.find((r) => r.nameID === 0)?.value ?? '', /Kil Hyung-jin/, `${file}: copyright`);
    assert.match(records.find((r) => r.nameID === 13)?.value ?? '', /SIL Open Font License/, `${file}: license`);
    assert.match(records.find((r) => r.nameID === 14)?.value ?? '', /OFL/i, `${file}: license URL`);
  }
});

/** Every code point of "U+AC00-AC02,U+B098". @param {string} value */
function rangeCodePoints(value) {
  return new Set(
    value.split(',').flatMap((part) => {
      const [lo, hi = lo] = part.trim().replace(/^U\+/i, '').split('-').map((h) => parseInt(h, 16));
      return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    }),
  );
}

test('each Korean page declares and preloads a Hangul file of its own holding exactly its unicode-range; English pages keep the shared files', () => {
  /** @type {string[]} */
  const wrong = [];
  let own = 0;
  for (const p of builtPages()) {
    const html = readFileSync(p.file, 'utf8');
    const rules = [...html.matchAll(/@font-face\{font-family:"SB Sans"[^}]*\}/g)].map((m) => m[0]);
    if (rules.length === 0) continue;
    const url = (/** @type {string} */ rule) => /src:url\(([^)]+)\)/.exec(rule)?.[1] ?? '';
    const names = rules.map((r) => url(r).replace(/^\/_astro\//, '').replace(/\.\w+\.woff2$/, '')).join(', ');
    const preloads = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map((m) => m[1]);
    const korean = /<html[^>]*\slang="ko"/.test(html);
    if (!korean) {
      if (names !== 'sb-sans-ko, sb-sans') wrong.push(`${p.route}: SB Sans rules ${names}`);
      const hangulPreloads = preloads.filter((h) => /\/sb-sans-ko[.-]/.test(h));
      if (hangulPreloads.length > 0) wrong.push(`${p.route}: Hangul preloads ${hangulPreloads.join(', ')}`);
      continue;
    }
    own += 1;
    // the shared Hangul rule first, the page's own next, the core rule last (the last declared face is tried first)
    if (names !== 'sb-sans-ko, sb-sans-ko-page, sb-sans') {
      wrong.push(`${p.route}: SB Sans rules ${names}`);
      continue;
    }
    const pageUrl = url(rules[1]);
    if (!preloads.includes(pageUrl) || preloads.some((h) => /\/sb-sans-ko\./.test(h))) wrong.push(`${p.route}: font preloads ${preloads.join(', ')}`);
    const declared = rangeCodePoints(/unicode-range:([^;}]+)/.exec(rules[1])?.[1] ?? '');
    const has = new Set([...fontCmap(pageUrl)].filter((cp) => isHangul(cp)));
    const extra = [...declared].filter((cp) => !has.has(cp));
    const unclaimed = [...has].filter((cp) => !declared.has(cp));
    if (extra.length > 0 || unclaimed.length > 0) wrong.push(`${p.route}: range minus file ${extra.length}, file minus range ${unclaimed.length}`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(own > 10, `${own} Korean pages with a Hangul file of their own`);
});
