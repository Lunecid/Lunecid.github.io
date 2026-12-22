import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import CredentialList from '../../src/components/records/CredentialList.astro';
import { resumeSchema, type ResumeData } from '../../src/content/schemas';
import { parseYamlDocument } from '../../src/content/yaml-loader';
import type { Lang } from '../../src/i18n/ui';
import { credentialItems } from '../../src/lib/records';
import { renderAstro } from './helpers';

const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
const LANGUAGES: ResumeData['languages'] = [
  { id: 'korean', name: { ko: '한국어', en: 'Korean' }, level: { ko: '모국어', en: 'Native' }, records: false, pdf: { ko: false, en: true, academic: true } },
  { id: 'toeic', name: { ko: 'TOEIC', en: 'TOEIC' }, level: { ko: '775점', en: '775' }, date: '2024-12-15', validUntil: '2026-12-15', onExpire: 'mark', records: true, pdf: { ko: true, en: true, academic: true } },
];
const ACTIVITY: ResumeData['activities'][number] = {
  id: 'lg-aimers-7',
  text: { ko: 'LG Aimers 7기 온라인 해커톤 817팀 중 32위 · 상위 4%', en: 'LG Aimers (7th cohort) online hackathon — 32nd of 817 teams (top 4%)' },
  date: '2025-07',
  end: '2025-09',
  href: 'https://dacon.io/myprofile/530929/competition',
  pdf: { ko: true, en: false, academic: false },
};
const IDS = ['activities', 'certifications', 'languages', 'training'] as const;
const TITLES = { ko: ['대외활동', '자격', '어학', '교육'], en: ['Activities', 'Certifications', 'Languages', 'Training'] };
const render = (lang: Lang, today = '2026-01-01', data: ResumeData = resume) => {
  const items = credentialItems(data, lang, today);
  return renderAstro(CredentialList, { props: { lang, groups: IDS.map((id, i) => ({ id, title: TITLES[lang][i], items: items[id] })) } });
};
/** The words as they are read: no tags, and the characters that only hold a line together as plain ones. */
const read = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/\u2060/g, '').replace(/\u00a0|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const listOf = (html: string, id: string): string => new RegExp(`<div id="${id}"[\\s\\S]*?</ul>`).exec(html)?.[0] ?? '';
/** The first line of each entry of a list: its date. */
const datesOf = (list: string): string[] => [...list.matchAll(/<p class="creds__when num"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => read(m[1]!));

describe('CredentialList.astro: activities, certificates, languages and training', () => {
  it('four lists, each an anchor of the page and named by its heading', async () => {
    const html = await render('ko');
    expect([...html.matchAll(/<div id="([a-z]+)"[^>]*>\s*<h3 id="([a-z]+)-title"/g)].map((m) => [m[1], m[2]])).toEqual(IDS.map((id) => [id, id]));
    expect([...html.matchAll(/<ul class="rows" role="list" aria-labelledby="([a-z]+)-title"/g)].map((m) => m[1])).toEqual([...IDS]);
    expect(html, 'the page keeps its eight sections').not.toContain('<section');
    expect([...html.matchAll(/<h3 id="([a-z]+)-title"[^>]*>([^<]+)<\/h3>/g)].map((m) => [m[1], m[2]])).toEqual(IDS.map((id, i) => [id, TITLES.ko[i]]));
  });

  it('a language score says until when it holds, and that it has run out from the day after', async () => {
    const data = { ...resume, languages: LANGUAGES };
    const valid = listOf(await render('ko', '2026-12-15', data), 'languages');
    expect(read(valid)).toBe('어학 2024.12.15 · 2026.12.15까지 유효 TOEIC 775점');
    const expired = listOf(await render('ko', '2026-12-16', data), 'languages');
    expect(read(expired)).toBe('어학 2024.12.15 · 2026.12.15까지 유효 TOEIC 만료 775점');
    expect(expired).not.toContain('한국어'); // records: false is for the PDFs
    expect(read(listOf(await render('en', '2026-12-16', data), 'languages'))).toBe('Languages Dec 15, 2024 · Valid until Dec 15, 2026 TOEIC Expired 775');
  });

  it('an activity shows its period and its DACON record, which leaves the site', async () => {
    const data = { ...resume, activities: [ACTIVITY] };
    const ko = listOf(await render('ko', undefined, data), 'activities');
    expect(datesOf(ko)).toEqual(['2025.07 – 2025.09']);
    expect(read(ko)).toContain('LG Aimers 7기 온라인 해커톤 817팀 중 32위 · 상위 4%');
    expect(ko).toMatch(/<a class="go" href="https:\/\/dacon\.io\/myprofile\/530929\/competition"[^>]*>DACON 기록&nbsp;<span aria-hidden="true"[^>]*>↗<\/span><\/a>/);
    const en = listOf(await render('en', undefined, data), 'activities');
    expect(datesOf(en)).toEqual(['Jul 2025 – Sep 2025']);
    expect(en).toContain('>DACON record&nbsp;<');
  });

  it('an activity without an address has no link', async () => {
    const { href: _href, ...unlinked } = ACTIVITY;
    const html = listOf(await render('ko', undefined, { ...resume, activities: [unlinked] }), 'activities');
    expect(html).not.toContain('<a');
    expect(html).not.toContain('DACON');
  });

  it('the training of resume.yaml in time order: when, how long where the hours are known, what and where', async () => {
    const ko = listOf(await render('ko'), 'training');
    expect(datesOf(ko)).toEqual(['2023.09 – 2024.03 · 956시간', '2024.07 – 2024.08', '2025.08 · 25시간', '2025.10 · 2시간', '2026.09']);
    const text = read(ko);
    const places = ['멀티잇 데이터 분석&엔지니어 취업캠프(Python)', 'CDS빅데이터 교육', 'OxML 2025', '참여연구원 연구윤리 교육', 'CCAIM Machine Learning for Healthcare Summer School 2026'].map((name) => text.indexOf(name));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(text).toContain('케임브리지대학교 CCAIM(Cambridge Centre for AI in Medicine) · 온라인 참가');
    expect(text).not.toMatch(/undefined|(?<!\d)0시간/);
    const en = listOf(await render('en'), 'training');
    expect(datesOf(en)).toEqual(['Sep 2023 – Mar 2024 · 956 hours', 'Jul 2024 – Aug 2024', 'Aug 2025 · 25 hours', 'Oct 2025 · 2 hours', 'Sep 2026']);
    expect(read(en)).toContain('Cambridge Centre for AI in Medicine (CCAIM), University of Cambridge (online)');
  });

  it('each part of a date is a unit of its own, so that a line breaks between them only', async () => {
    const html = listOf(await render('en', undefined, { ...resume, languages: LANGUAGES }), 'languages');
    expect([...html.matchAll(/<span class="creds__seg"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => read(m[1]!))).toEqual(['Dec 15, 2024 ·', 'Valid until Dec 15, 2026']);
  });
});
