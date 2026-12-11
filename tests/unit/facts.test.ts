import { describe, expect, it } from 'vitest';
import {
  FACT_TOKEN_PATTERNS, FORMAT_PHRASE, UnknownFactTokenError, graduationEntry, resolveDeep, resolveFacts,
  resolveLocalizedDeep, tokensIn,
} from '../../src/lib/facts';
import { AWARD_LEVEL_MEDAL, AWARD_LEVEL_NAME } from '../../src/data/award-levels';
import { AWARD_LEVELS } from '../../src/types';
import type { VariantId } from '../../src/variants/ids';
import { loadFactSource } from '../helpers/fact-source';

const src = loadFactSource();
const both = (token: string): [string, string] => [resolveFacts(token, 'ko', src), resolveFacts(token, 'en', src)];

describe('fact tokens (R-4, contract §3)', () => {
  it('resolves the §3.2 catalogue from the committed data', () => {
    expect(both('{person.name}')).toEqual(['백성은', 'Seongeun Baek']);
    expect(both('{person.graduation}')).toEqual(['2027년 2월', 'February 2027']);
    expect(both('{person.graduationShort}')).toEqual(['2027년 2월', 'Feb 2027']);
    expect(both('{edu.ms-pnu.startYear}')).toEqual(['2025', '2025']);
    expect(both('{awards.count:top}')).toEqual(['2', '2']);
    expect(both('{awards.count:encouragement}')).toEqual(['1', '1']);
    expect(both('{awards.name:top}')).toEqual(['최우수상', 'Top Excellence Award']);
    expect(both('{awards.name:encouragement}')).toEqual(['장려상', 'Honorable Mention (Encouragement Award)']);
    expect(both('{award.busan-mayor-award.year}')).toEqual(['2025', '2025']);
    expect(both('{pub.cog-2026-engagement.venueShort}')).toEqual(['IEEE CoG 2026', 'IEEE CoG 2026']);
    expect(both('{pub.cog-2026-engagement.venueAbbr}')).toEqual(['CoG 2026', 'CoG 2026']);
    expect(both('{pub.cog-2026-engagement.year}')).toEqual(['2026', '2026']);
    expect(both('{pub.cog-2026-engagement.format}')).toEqual(['구두 발표', 'oral presentation']);
    expect(both('{pub.cog-2026-engagement.fact.window}')).toEqual(['30초', '30 seconds']);
    expect(both('{pub.cog-2026-engagement.fact.matchesShort}')).toEqual(['20.6만 경기', '206K matches']);
    // owner 2026-12-10: the ACM SAC 2027 paper; venueAbbr drops a leading "ACM " the way it drops "IEEE "
    expect(both('{pub.sac-2027-evaluation-units.venueShort}')).toEqual(['ACM SAC 2027', 'ACM SAC 2027']);
    expect(both('{pub.sac-2027-evaluation-units.venueAbbr}')).toEqual(['SAC 2027', 'SAC 2027']);
    expect(both('{pub.sac-2027-evaluation-units.format}')).toEqual(['구두 발표', 'oral presentation']);
    expect(both('{pub.sac-2027-evaluation-units.fact.matches}')).toEqual(['13,948', '13,948']);
    expect(both('{project.kickick-park.title}')).toEqual(['킥킥파크', 'KickKick Park']);
    // CA-8 dropped (site-v1 e92f8f0): no project carries `facts`, so a project fact is unknown on the committed data.
    expect(() => resolveFacts('{project.kickick-park.fact.tableauFigures}', 'ko', src)).toThrow(UnknownFactTokenError);
    expect(both('{cert.adsp.short}')).toEqual(['ADsP', 'ADsP']);
    expect(both('{cert.cds-bigdata-2.short}')).toEqual(['CDS 빅데이터 2급', 'CDS Big Data Level 2']);
    expect(both('{cert.adsp.name}')).toEqual(['데이터분석 준전문가(ADsP)', 'Advanced Data Analytics Semi-Professional (ADsP)']);
  });

  it('rebuilds the old literal copy exactly (the P1-8 conversions)', () => {
    expect(resolveFacts('{awards.name:top} ×{awards.count:top} · {awards.name:encouragement} ×{awards.count:encouragement}', 'ko', src)).toBe('최우수상 ×2 · 장려상 ×1');
    expect(resolveFacts('{awards.name:top} ×{awards.count:top} · {awards.name:encouragement} ×{awards.count:encouragement}', 'en', src)).toBe('Top Excellence Award ×2 · Honorable Mention (Encouragement Award) ×1');
    expect(resolveFacts('FIG · {pub.cog-2026-engagement.venueAbbr} · AUC BY MODEL', 'en', src)).toBe('FIG · CoG 2026 · AUC BY MODEL');
    expect(resolveFacts('{cert.adsp.short} · {cert.cds-bigdata-2.short}', 'ko', src)).toBe('ADsP · CDS 빅데이터 2급');
  });

  // owner 2026-11-28 (named change): the job-fit table left the site, and its table.* scope (FactContext) with it
  it('table.* is no longer a token scope: {table.count} and {table.years} are unknown tokens', () => {
    expect(() => resolveFacts('{table.count}', 'ko', src)).toThrow(UnknownFactTokenError);
    expect(() => resolveFacts('{table.years}', 'en', src)).toThrow(UnknownFactTokenError);
    expect(FACT_TOKEN_PATTERNS.filter((p) => p.startsWith('table.'))).toEqual([]);
  });

  it('unknown tokens and stray braces throw UnknownFactTokenError', () => {
    expect(() => resolveFacts('{person.nickname}', 'ko', src)).toThrow(UnknownFactTokenError);
    expect(() => resolveFacts('{awards.count:gold}', 'ko', src)).toThrow(UnknownFactTokenError);
    expect(() => resolveFacts('최우수상 {awards.count:top', 'ko', src)).toThrow(UnknownFactTokenError);
    expect(() => resolveFacts('a } b', 'ko', src)).toThrow(UnknownFactTokenError);
    try {
      resolveFacts('x {pub.nope.venueShort} y', 'en', src);
    } catch (error) {
      expect((error as UnknownFactTokenError).token).toBe('{pub.nope.venueShort}');
      expect((error as UnknownFactTokenError).text).toBe('x {pub.nope.venueShort} y');
    }
    expect(resolveFacts('no tokens here', 'ko', src)).toBe('no tokens here');
  });

  // owner 2026-11-28 (named change): factResolver, the curried form only the job-fit table called, left with it
  it('resolveDeep, resolveLocalizedDeep and tokensIn', () => {
    const copy = { a: '{person.name}', list: ['{awards.count:top}', 'x'], n: 1, nested: { b: '{pub.cog-2026-engagement.venueAbbr}' } };
    expect(resolveDeep(copy, 'en', src)).toEqual({ a: 'Seongeun Baek', list: ['2', 'x'], n: 1, nested: { b: 'CoG 2026' } });
    const localized = { id: 'degree', label: { ko: '재학({person.graduation} 졸업 예정)', en: 'expected {person.graduation}' }, bullets: { ko: ['{person.name}'], en: ['{person.name}'] } };
    expect(resolveLocalizedDeep(localized, src)).toEqual({
      id: 'degree',
      label: { ko: '재학(2027년 2월 졸업 예정)', en: 'expected February 2027' },
      bullets: { ko: ['백성은'], en: ['Seongeun Baek'] },
    });
    expect(tokensIn('a {awards.count:top} b {person.name} c')).toEqual(['awards.count:top', 'person.name']);
  });

  it('never takes a version: the resolver has no version input, so one token is one string on both versions', () => {
    expect(resolveFacts.length).toBe(3); // text, lang, source (owner 2026-11-28: was 4; the table context left with the job-fit table)
    // Type-level: no parameter of resolveFacts can hold a VariantId. If one ever could, the type below becomes `false`
    // and `npm run check` fails on this line (tests are type-checked). The runtime cross-version check is in P1-8's fact lint.
    const noVersionParam: [Extract<Parameters<typeof resolveFacts>[number], VariantId>] extends [never] ? true : false = true;
    expect(noVersionParam).toBe(true);
  });

  it('pattern list, level tables, format phrases and the graduation entry', () => {
    expect(FACT_TOKEN_PATTERNS).toEqual(expect.arrayContaining(['person.name', 'awards.count:<level>', 'pub.<id>.fact.<key>', 'project.<slug>.fact.<key>']));
    expect(Object.keys(AWARD_LEVEL_NAME).sort()).toEqual([...AWARD_LEVELS].sort());
    expect(AWARD_LEVEL_MEDAL.top).toEqual({ tier: 'gold', label: { ko: '최우수', en: 'Top Excellence' } });
    expect(AWARD_LEVEL_MEDAL.encouragement).toEqual({ tier: 'silver', label: { ko: '장려', en: 'Honorable Mention' } });
    expect(FORMAT_PHRASE.ko.Oral).toBe('구두 발표');
    expect(FORMAT_PHRASE.en.Oral).toBe('oral presentation');
    expect(graduationEntry([{ end: '2025-02', expected: false }, { end: '2027-02', expected: true }])).toEqual({ end: '2027-02', expected: true });
    expect(graduationEntry([{ end: '2025-02', expected: false }, { end: '2023-02', expected: false }])).toEqual({ end: '2025-02', expected: false });
    expect(() => graduationEntry([])).toThrow();
  });
});

describe('DS-4: the research figure facts of the CoG paper', () => {
  it("DS-4: pub.cog-2026-engagement.fact.matches/bestAuc/neuralRange resolve ko/en and appear in the paper's abstract or cog-2026.ts", async () => {
    const { readFileSync } = await import('node:fs');
    const { overallAuc } = await import('../../src/data/research/cog-2026');
    const md = readFileSync('src/content/publications/cog-2026-engagement.md', 'utf8');
    const block = (key: string): string => (new RegExp(`^${key}: >-\\n((?:  .*\\n?)+)`, 'm').exec(md)?.[1] ?? '').replace(/\s+/g, ' ');
    const abstract = { ko: block('abstractKo'), en: block('abstract') };
    expect(abstract.ko.length).toBeGreaterThan(100);
    expect(abstract.en.length).toBeGreaterThan(100);
    expect(both('{pub.cog-2026-engagement.fact.matches}')).toEqual(['206,442', '206,442']);
    expect(both('{pub.cog-2026-engagement.fact.bestAuc}')).toEqual(['0.675', '0.675']);
    expect(both('{pub.cog-2026-engagement.fact.neuralRange}')).toEqual(['0.569–0.581', '0.569–0.581']);
    for (const lang of ['ko', 'en'] as const) {
      expect(abstract[lang]).toContain(resolveFacts('{pub.cog-2026-engagement.fact.matches}', lang, src));
      expect(abstract[lang]).toContain(`AUC ${resolveFacts('{pub.cog-2026-engagement.fact.bestAuc}', lang, src)}`);
      // the range's two ends are the abstract's own numbers
      for (const end of resolveFacts('{pub.cog-2026-engagement.fact.neuralRange}', lang, src).split('–')) expect(abstract[lang]).toContain(end);
    }
    // ... and the best and the neural range are exactly the paper's table (cog-2026.ts), not rounded values
    const best = overallAuc.find((row) => row.highlight);
    expect(best?.auc.toFixed(3)).toBe('0.675');
    const neural = overallAuc.filter((row) => row.group === 'neural').map((row) => row.auc);
    expect(`${Math.min(...neural).toFixed(3)}–${Math.max(...neural).toFixed(3)}`).toBe('0.569–0.581');
  });

  it("GR-1: pub.cog-2026-engagement.fact.engagements is the site's own wording (abstractKo 약 100만, resume ~1M)", async () => {
    const { readFileSync } = await import('node:fs');
    const md = readFileSync('src/content/publications/cog-2026-engagement.md', 'utf8').replace(/\s+/g, ' ');
    const resume = readFileSync('src/data/resume.yaml', 'utf8');
    expect(both('{pub.cog-2026-engagement.fact.engagements}')).toEqual(['약 100만', '~1M']);
    expect(md).toContain('약 100만 개의 라벨된 교전');
    expect(resume).toContain('~1M labeled engagements');
    expect(resume).toContain('약 100만 개의 교전');
  });
});
