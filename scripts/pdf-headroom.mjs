// Pure headroom math for /print/* PDF builds (no browser). Used by scripts/build-pdfs.mjs
// before page.pdf() so a near-full last page fails the build instead of only failing later in CI.

/** @typedef {{ pages: number; minFreePercent: number }} HeadroomBudget */

/**
 * Documents with a fixed page budget and a required free % on the last budgeted page.
 * owner 2026-12-11 (named change, "둘다 고쳐"): the Academic CV has a budget of 2 pages too. Its free % gate is 0: the
 * continuous model below overstates the room left (see lastPageFreePercent), so for the CV the binding check is the
 * PDF's own page count (assertPageBudget, run by build-pdfs on every budgeted document).
 * owner 2026-12-20 (named change, the Database Research paper): the CV's budget is 3 pages. The owner put the accepted
 * paper on the Academic CV, which prints each paper's abstract (Task 0 Q20); the Training and Skills sections move whole
 * to page 3 (2 pages would mean dropping an abstract or shrinking the type, the owner's call).
 */
export const HEADROOM_BUDGETS = /** @type {Readonly<Record<string, HeadroomBudget>>} */ ({
  'resume-en': { pages: 1, minFreePercent: 8 },
  'resume-ko': { pages: 2, minFreePercent: 5 },
  'resume-data-en': { pages: 1, minFreePercent: 8 },
  'resume-data-ko': { pages: 2, minFreePercent: 5 },
  'cv-academic': { pages: 3, minFreePercent: 0 },
});

/**
 * Free space on the last budgeted page as a percentage of one printable page height.
 * Negative when content overflows the budget.
 * A continuous model: it treats the content as one column that may break anywhere. Items that may not break
 * (break-inside: avoid) move whole to the next page and leave the rest of the page unused, so the real free space is at
 * most this value and the real page count at least ⌈content / printable⌉ (the Academic CV printed 3 pages while this
 * said 2 with 2% free, 2026-12-11). build-pdfs therefore also checks the PDF's own page count (assertPageBudget).
 * @param {number} contentHeight
 * @param {number} printableHeight
 * @param {number} pageBudget
 */
export function lastPageFreePercent(contentHeight, printableHeight, pageBudget) {
  if (!(printableHeight > 0)) throw new Error(`printableHeight must be > 0, got ${printableHeight}`);
  if (!(pageBudget > 0)) throw new Error(`pageBudget must be > 0, got ${pageBudget}`);
  return ((pageBudget * printableHeight - contentHeight) / printableHeight) * 100;
}

/**
 * Local Chrome vs CI Chromium lay text out at slightly different heights. The local
 * minFreePercent is a Windows gate; in CI only real overflow (free < 0%) fails the build.
 * @param {HeadroomBudget} budget
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} env
 */
export function effectiveMinFree(budget, env) {
  const ci = env.CI;
  if (ci === 'true' || ci === '1') return 0;
  return budget.minFreePercent;
}

/**
 * The printed PDF may not have more pages than its budget (2026-12-11, named change: the Academic CV's third page).
 * Applies locally and in CI alike: an extra page is real overflow on every engine.
 * @param {string} id
 * @param {number} pdfPages the PDF's own page count
 * @param {number} budgetPages
 */
export function assertPageBudget(id, pdfPages, budgetPages) {
  if (pdfPages > budgetPages) {
    throw new Error(`${id}: the PDF has ${pdfPages} pages; budget is ${budgetPages}`);
  }
}

/**
 * @param {string} id
 * @param {number} freePercent
 * @param {number} minFreePercent
 */
export function assertMinFree(id, freePercent, minFreePercent) {
  if (freePercent < minFreePercent) {
    const n = Math.floor(freePercent);
    throw new Error(`${id}: only ${n}% free on the last page; budget needs ≥ ${minFreePercent}%`);
  }
}
