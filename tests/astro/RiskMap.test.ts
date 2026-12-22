import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import RiskMap from '../../src/components/data/RiskMap.astro';
import { dataHomeCopy } from '../../src/data/copy/data/home';
import { RISK_STEPS } from '../../src/data/risk-map';
import { renderAstro } from './helpers';

const text = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe('RiskMap.astro: the general home\'s Figure 1', () => {
  for (const lang of ['ko', 'en'] as const) {
    it(`${lang}: one picture with its alt; the key, the place names and the note are for the eye only; the base map is credited`, async () => {
      const copy = dataHomeCopy[lang].heroFigure.map;
      const html = await renderAstro(RiskMap, { props: { copy }, url: lang === 'ko' ? '/data/' : '/en/data/' });
      expect(html.match(/<img /g)).toHaveLength(1);
      expect(html).toContain(`alt="${copy.alt}"`);
      expect(html).toMatch(/<img[^>]*width="1600" height="784"/);
      const [key, rest] = [html.slice(0, html.indexOf('<div class="ed-map"')), html.slice(html.indexOf('<div class="ed-map"'))];
      expect(key).toMatch(/^\s*(?:<!DOCTYPE html>)?\s*<div class="ed-map__key" aria-hidden="true"/i);
      expect(text(key)).toBe(`${copy.key.title} ${copy.key.low} ${copy.key.high} ${copy.key.accidents}`);
      const over = rest.slice(rest.indexOf('<div class="ed-map__over"'), rest.indexOf('<a '));
      expect(over).toMatch(/^<div class="ed-map__over" aria-hidden="true"/);
      expect(text(over)).toBe(`${Object.values(copy.places).join(' ')} ${copy.note.place} ${copy.note.text}`);
      expect(rest).toMatch(/<a class="hit ed-map__credit" href="https:\/\/www\.openstreetmap\.org\/copyright"[^>]*>[^<]*OpenStreetMap<\/a>/);
      if (lang === 'en') expect(html).not.toMatch(/[가-힣]/);
    });
  }

  it('the ring stands on the hot spot of the project\'s Figure 4, whose caption the note quotes, and the leader starts at its rim', async () => {
    const html = await renderAstro(RiskMap, { props: { copy: dataHomeCopy.ko.heroFigure.map }, url: '/data/' });
    const [, cx, cy, r] = /<circle cx="(\d+)" cy="(\d+)" r="(\d+)"/.exec(html)!.map(Number);
    const [, x, y] = /<path d="M(\d+) (\d+) /.exec(html)!.map(Number);
    // laid over the map by its heat shape, Figure 4 (yeonsan-unprotected.webp) covers x 708-759, y 331-356, its darkest spot at 734, 341
    expect(Math.hypot(cx! - 734, cy! - 341)).toBeLessThan(3);
    expect(Math.abs(Math.hypot(x! - cx!, y! - cy!) - r!)).toBeLessThan(1.5);
  });

  it('the key shows the five inks the picture is painted with, lowest first', async () => {
    const html = await renderAstro(RiskMap, { props: { copy: dataHomeCopy.ko.heroFigure.map }, url: '/data/' });
    expect([...html.matchAll(/<i style="background: (#[0-9A-F]{6})"/g)].map((m) => m[1])).toEqual([...RISK_STEPS]);
    const svg = readFileSync('src/assets/projects/school-zone-blindspots/risk-map.svg', 'utf8');
    const fills = [...svg.matchAll(/<path fill="(#[0-9A-F]{6})"/g)].map((m) => m[1]);
    expect(fills.slice(2)).toEqual([...RISK_STEPS]); // after the land and the sea
  });
});
