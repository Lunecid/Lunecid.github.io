import { describe, expect, it } from 'vitest';
import CvAcademic from '../../src/components/print/CvAcademic.astro';
import { ACADEMIC_EXTRAS } from '../../src/lib/resume-model';
import { renderAstro } from './helpers';
import { escHtml, modelOf, positions } from './print-helpers';

const model = modelOf('cv-academic');

describe('CvAcademic', () => {
  // owner 2026-12-11 (named change, "둘다 고쳐"): as the closing line the as-of date was a block of its own, and the
  // space unbreakable items left at page 1's foot pushed it alone onto a third PDF page; it now sits in the name row
  it('the as-of date sits at the right of the name row, and nothing follows the last section', async () => {
    const html = await renderAstro(CvAcademic, { props: { model } });
    expect(html).toMatch(
      /<header class="print__head"[^>]*>\s*<div class="print__row print__row--name"[^>]*>\s*<h1 class="print__name"[^>]*>Seongeun Baek<\/h1>\s*<p class="print__date"[^>]*>As of [A-Z][a-z]{2} \d{1,2}, \d{4}<\/p>\s*<\/div>/,
    );
    expect(html).not.toContain('print__foot');
    expect(html.match(/As of /g)).toHaveLength(1);
  });

  it('one h1 with the name; tagline; section order; no img', async () => {
    const html = await renderAstro(CvAcademic, { props: { model } });
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Seongeun Baek<\/h1>/);
    expect(html).toContain(escHtml(model.tagline));
    const headings = [
      'Research interests', 'Education', 'Publications',
      ...(model.presentations.length > 0 ? ['Presentations'] : []),
      'Work in progress', 'Projects', 'Awards', 'Languages', 'Training', 'Skills',
    ];
    const order = positions(html, headings);
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    if (ACADEMIC_EXTRAS.abstract) expect(html).toContain('We study how much pre-engagement signal');
    expect(html).toContain('DataLab');
    expect(html).toContain('CDS Big Data Training');
    expect(html).toContain('Pusan National University');
    expect(html).toContain('CCAIM Machine Learning for Healthcare Summer School 2026');
    expect(html).toMatch(/print__meta">Pusan National University<\/p>/);
    expect(html).not.toMatch(/Pusan National University · /);
    expect(html).not.toMatch(/print__meta">Cambridge Centre for AI in Medicine \(CCAIM\), University of Cambridge \(online\) · /);
    expect(html).not.toMatch(/<img[\s>]/);
  });

  it('the CoG paper\'s meta line (IEEE Xplore 11778554): format · DOI linked to doi.org · Code; no "to appear" note', async () => {
    const html = await renderAstro(CvAcademic, { props: { model } });
    expect(html).toMatch(
      /print__meta">Oral presentation · DOI <a href="https:\/\/doi\.org\/10\.1109\/CoG67430\.2026\.11778554">10\.1109\/CoG67430\.2026\.11778554<\/a> · <a href="https:\/\/github\.com\/Lunecid\/lol-engagement-cog2026">Code<\/a><\/p>/,
    );
    // owner 2026-12-10 (named change): the ACM SAC 2027 paper, listed first, keeps its "to appear" note (no DOI yet);
    // the CoG entry has none
    const cog = html.slice(html.indexOf('Kill-Conditioned Engagement Outcome Prediction'));
    expect(cog.slice(0, cog.indexOf('</li>'))).not.toMatch(/to appear/i);
    // owner 2026-12-11 (named change): its code, PUBG_Lab, follows the note
    expect(html).toMatch(/print__meta">Oral presentation \(upcoming\) · To appear in the proceedings of ACM SAC &#39;27 · <a href="https:\/\/github\.com\/Lunecid\/PUBG_Lab">Code<\/a><\/p>/);
    expect(html.indexOf('Which Pairs Does AUC Compare?')).toBeLessThan(html.indexOf('Kill-Conditioned Engagement Outcome Prediction'));
  });

  it('owner 2026-09-28: the removed course project is not in the Academic CV', async () => {
    const html = await renderAstro(CvAcademic, { props: { model } });
    expect(html).not.toMatch(/counseling-nlp|↗ project summary/);
  });
});
