import { describe, expect, it } from 'vitest';
import InterestCards from '../../src/components/research/InterestCards.astro';
import { researchPage } from '../../src/data/research-page';
import { figureCopy } from '../../src/data/research/cog-2026';
import { resolveLocalizedDeep } from '../../src/lib/facts';
import { loadFactSource } from '../helpers/fact-source';
import { renderAstro } from './helpers';

const interests = resolveLocalizedDeep(researchPage.interests, loadFactSource());
const render = (lang: 'ko' | 'en') => renderAstro(InterestCards, { props: { lang, interests }, slots: { default: '<p data-bars>bars</p>' } });
/** Each row's markup, in page order. */
const rowsOf = (html: string) => html.split(/<li(?=[^>]*data-interest=)/).slice(1);

describe('InterestCards.astro: what the research is about, a row a question', () => {
  it('names the section and says every question in the page language only', async () => {
    for (const [lang, other, title] of [['ko', 'en', '연구 관심사'], ['en', 'ko', 'Research interests']] as const) {
      const html = await render(lang);
      expect(html).toMatch(/<section id="interests"[^>]*aria-labelledby="interests-title"/);
      expect(html).toMatch(new RegExp(`<h2 id="interests-title"[^>]*>${title}</h2>`));
      const rows = rowsOf(html);
      expect(rows.map((row) => /data-interest="([^"]+)"/.exec(row)![1])).toEqual(interests.map((item) => item.id));
      interests.forEach((item, i) => {
        expect(rows[i]).toMatch(new RegExp(`<h3[^>]*>${item.title[lang]}</h3>`));
        expect(rows[i]).toContain(item.body[lang]);
        expect(html).not.toContain(item.title[other]);
      });
    }
  });

  it('a row holds one real figure of the work, numbered in page order, after its words', async () => {
    const html = await render('ko');
    const [logs, graphs, readable] = rowsOf(html);
    expect(logs).toMatch(/<img[^>]*kill-gap-kde/);
    expect(logs).toContain(`alt="${figureCopy.killGap.alt.ko}"`);
    expect(graphs).toMatch(/<img[^>]*label-horizon/);
    expect(graphs).toContain(`alt="${figureCopy.labelHorizon.alt.ko}"`);
    // the bars are the version's own: they come through the slot into the AUC figure
    expect(readable).toMatch(/<figure id="interests-auc"[^>]*>\s*<p data-bars>bars<\/p>\s*<figcaption/);
    [logs, graphs, readable].forEach((row, i) => {
      expect(row!.match(/<figure\b/g)).toHaveLength(1);
      expect(row).toMatch(new RegExp(`<figcaption[^>]*>(?:<span[^>]*>)?<b[^>]*>그림 ${i + 1}</b>`));
      expect(row!.indexOf('<h3')).toBeLessThan(row!.indexOf('<figure'));
    });
    expect(readable).toContain(figureCopy.aucOverall.caption.ko);
    expect(html).not.toMatch(/telemetry|participantFrames/);
  });

  // the growth chart stands before them, so none is in the page's first screen
  it('the pictures load when they come near, and a phone is offered a small one', async () => {
    const pictures = [...(await render('ko')).matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    expect(pictures).toHaveLength(2);
    for (const picture of pictures) {
      expect(picture).toContain('loading="lazy"');
      expect(picture).toMatch(/srcset="[^"]* 400w,/);
      expect(picture).toMatch(/sizes="[^"]*, 91vw"/);
    }
  });

  it('a caption is the figure\'s own, with its formulas, ranges and figure numbers kept on one line', async () => {
    for (const lang of ['ko', 'en'] as const) {
      const captions = rowsOf(await render(lang)).slice(0, 2).map((row) => /<\/b>([\s\S]*?)<\/figcaption>/.exec(row)![1]!.trim());
      expect(captions.map((text) => text.replace(/<\/?span[^>]*>/g, '').replace(/\u2060/g, '').replace(/\u00a0/g, ' '))).toEqual([figureCopy.killGap.caption[lang], figureCopy.labelHorizon.caption[lang]]);
      // what is left of a caption without its held parts has no such joint a line could turn at
      const held = /<span class="whole"[^>]*>[^<]*<\/span>/g;
      expect(captions.join(' ').match(held)!.length).toBeGreaterThanOrEqual(3);
      expect(captions.join(' ').replace(held, '▪')).not.toMatch(/ [=≥]|[=≥] |\d–\d|\d s\b|Fig\. |그림 \d/);
    }
  });

  it('the two pictures open large in the viewer, and the bars can be read as a table', async () => {
    const html = await render('en');
    const viewers = [...html.matchAll(/<a\b[^>]*data-viewer="figures"[^>]*>/g)].map((m) => m[0]);
    expect(viewers).toHaveLength(2);
    for (const link of viewers) {
      expect(link).toContain('aria-haspopup="dialog"');
      expect(link).toMatch(/href="[^"]*\.webp/);
    }
    expect(rowsOf(html)[2]).toMatch(/<details\b[\s\S]*<table\b/);
  });
});
