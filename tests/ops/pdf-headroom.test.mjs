import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HEADROOM_BUDGETS,
  assertMinFree,
  assertPageBudget,
  effectiveMinFree,
  lastPageFreePercent,
} from '../../scripts/pdf-headroom.mjs';

test('lastPageFreePercent is free height on the last budgeted page as % of one page', () => {
  assert.equal(lastPageFreePercent(92, 100, 1), 8);
  assert.equal(lastPageFreePercent(195, 100, 2), 5);
  assert.equal(lastPageFreePercent(50, 100, 1), 50);
  assert.equal(lastPageFreePercent(210, 100, 2), -10);
});

test('lastPageFreePercent rejects non-positive sizes', () => {
  assert.throws(() => lastPageFreePercent(10, 0, 1), /printableHeight/);
  assert.throws(() => lastPageFreePercent(10, 100, 0), /pageBudget/);
});

test('assertMinFree throws the build message when below threshold', () => {
  assert.throws(() => assertMinFree('resume-en', 7.9, 8), /resume-en: only 7% free on the last page; budget needs ≥ 8%/);
  assert.doesNotThrow(() => assertMinFree('resume-en', 8, 8));
  assert.doesNotThrow(() => assertMinFree('resume-ko', 5.4, 5));
});

test('effectiveMinFree keeps the budget locally and returns 0 in CI', () => {
  const budget = { pages: 1, minFreePercent: 8 };
  assert.equal(effectiveMinFree(budget, {}), 8);
  assert.equal(effectiveMinFree(budget, { CI: undefined }), 8);
  assert.equal(effectiveMinFree(budget, { CI: 'true' }), 0);
  assert.equal(effectiveMinFree(budget, { CI: '1' }), 0);
});

test('assertMinFree with CI floor (0) only rejects real overflow', () => {
  assert.throws(() => assertMinFree('resume-en', -1, 0), /resume-en: only -1% free on the last page; budget needs ≥ 0%/);
  assert.doesNotThrow(() => assertMinFree('resume-en', 3, 0));
});

test('HEADROOM_BUDGETS cover the four résumés and the Academic CV', () => {
  assert.deepEqual(HEADROOM_BUDGETS['resume-en'], { pages: 1, minFreePercent: 8 });
  assert.deepEqual(HEADROOM_BUDGETS['resume-ko'], { pages: 2, minFreePercent: 5 });
  assert.deepEqual(HEADROOM_BUDGETS['resume-data-en'], { pages: 1, minFreePercent: 8 });
  assert.deepEqual(HEADROOM_BUDGETS['resume-data-ko'], { pages: 2, minFreePercent: 5 });
  // owner 2026-12-11 (named change, "둘다 고쳐"): the CV printed a third page holding only its as-of line; it now has a
  // budget of 2 pages, checked against the PDF's own page count (its free % gate is 0: the continuous model overstates)
  // owner 2026-12-20 (named change, the Database Research paper on the Academic CV with its abstract): 3 pages, the
  // third holding the Training and Skills sections whole
  assert.deepEqual(HEADROOM_BUDGETS['cv-academic'], { pages: 3, minFreePercent: 0 });
});

// 2026-12-11 (named change): ⌈content ÷ printable⌉ is only a lower bound on pages (items that may not break leave a
// page's foot unused), so build-pdfs also checks the PDF's own page count against the budget.
test('assertPageBudget rejects a PDF with more pages than its budget, and only that', () => {
  assert.throws(() => assertPageBudget('cv-academic', 3, 2), /cv-academic: the PDF has 3 pages; budget is 2/);
  assert.throws(() => assertPageBudget('resume-en', 2, 1), /resume-en: the PDF has 2 pages; budget is 1/);
  assert.doesNotThrow(() => assertPageBudget('cv-academic', 2, 2));
  assert.doesNotThrow(() => assertPageBudget('resume-ko', 1, 2));
});

// 2026-12-11 (named change): the publish run failed build:pdf (resume-en -1% free) because CI's Chromium 153 hints glyph
// advances to whole pixels and Chromium 158 here does not; unhinted layout (geometricPrecision) measures the same in both.
test('the print pages lay text out unhinted (text-rendering: geometricPrecision under print media)', async () => {
  const { readFileSync } = await import('node:fs');
  const layout = readFileSync('src/layouts/PrintLayout.astro', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(layout, /@media print\s*\{\s*body\.print__body\s*\{[^}]*text-rendering:\s*geometricPrecision\s*;?[^}]*\}\s*\}/);
});
