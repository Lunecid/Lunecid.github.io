import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { newsSchema, publicationSchema, resumeSchema } from '../../src/content/schemas';
import { parseYamlDocument } from '../../src/content/yaml-loader';
import { homeCopy } from '../../src/data/copy/home';
import { CHANCE_AUC, figureCopy, overallAuc } from '../../src/data/research/cog-2026';
import { GITHUB_EXCLUDED, GITHUB_FIRST } from '../../src/data/github-repos';
import { RESEARCH_STATUS, WORKING_TITLE, researchPage } from '../../src/data/research-page';
import { buildGrowth } from '../../src/lib/growth';
import { loadGrowthInputs } from '../helpers/growth-inputs';
import { isKnownInternalHref } from '../../src/lib/routes';
import { findDates, listMarkdown, readFrontmatter, resolveFromFile } from './helpers';

const PUB = 'src/content/publications/cog-2026-engagement.md';
const CODE_URL = 'https://github.com/Lunecid/lol-engagement-cog2026';
/** The ACM SAC 2027 paper's code, as the paper prints it (linked since owner 2026-12-11). */
const SAC_CODE_URL = 'https://github.com/Lunecid/PUBG_Lab';
const publication = publicationSchema(z.string());

const fullText = (path: string) => readFileSync(path, 'utf8');

describe('publication', () => {
  it('publication validates; published in IEEE Xplore with its DOI and the accepted manuscript posted (spec §8)', () => {
    const result = publication.safeParse(readFrontmatter(PUB));
    expect(result.error?.issues ?? []).toEqual([]);
    const data = publication.parse(readFrontmatter(PUB));
    expect(data.status).toBe('published');
    // IEEE Xplore 11778554 (owner, 2026-11-28): the DOI as IEEE deposited it with Crossref.
    expect(data.doi).toBe('10.1109/CoG67430.2026.11778554');
    // owner 2026-11-28: the accepted manuscript, stamped with the citation, a DOI link and IEEE's notice, in public/papers/
    expect(data.pdf).toBe('/papers/cog-2026-engagement.pdf');
    expect(existsSync(join(process.cwd(), 'public', data.pdf!.slice(1))), 'the PDF is in public/').toBe(true);
    expect(data.statusNote).toBeUndefined(); // the "to appear" note went with the DOI
    expect(data.format).toBe('Oral');
    expect(data.highlight).toBe(true);
    expect(data.authors.filter((a) => a.me).map((a) => a.name)).toEqual(['Seongeun Baek']);
    expect(data.caseStudy).toBe('/research/cog-2026-engagement/');
    expect(isKnownInternalHref(data.caseStudy ?? '', 'game')).toBe(true);
  });

  // owner 2026-12-10: the ACM SAC 2027 paper (regular paper, oral presentation), from the camera-ready.
  it('the ACM SAC 2027 paper validates: accepted, oral, no DOI or PDF until ACM registers the DOI, its code PUBG_Lab linked', () => {
    const SAC = 'src/content/publications/sac-2027-evaluation-units.md';
    const result = publication.safeParse(readFrontmatter(SAC));
    expect(result.error?.issues ?? []).toEqual([]);
    const data = publication.parse(readFrontmatter(SAC));
    expect(data.title).toBe('Which Pairs Does AUC Compare? The Evaluation Unit Changes Design Conclusions in Battle-Royale Elimination Prediction');
    expect(data.titleKo).toBeUndefined(); // no official Korean title
    expect([data.venueShort, data.year, data.format, data.status]).toEqual(['ACM SAC 2027', 2027, 'Oral', 'accepted']);
    expect(data.presentedAt).toEqual({ venue: 'Gwangju, Republic of Korea', start: '2027-04-05', end: '2027-04-09' });
    // the talk is ahead: the status line says so
    expect(data.presentation?.ko).toMatch(/^구두 발표 예정 · /);
    expect(data.presentation?.en).toMatch(/^Oral presentation \(upcoming\) · /);
    // the DOI ACM assigned is not registered yet (doi.org 404 on 2026-12-10): no DOI, no PDF (spec §8), a "to appear" note
    expect([data.doi, data.pdf]).toEqual([null, null]);
    expect(data.statusNote).toEqual({ ko: "게재 예정(ACM SAC '27 프로시딩)", en: "To appear in the proceedings of ACM SAC '27" });
    expect(data.bibtex).not.toMatch(/\bdoi\s*=/);
    expect(data.bibtex).toMatch(/note\s*=\s*\{To appear\}/);
    expect(data.bibtex).toMatch(/booktitle\s*=\s*\{Proceedings of the 42nd ACM\/SIGAPP Symposium on Applied Computing \(SAC '27\)\}/);
    // owner 2026-12-11 (named change, "이거도 홈페이지에 추가하고 연결하자"): the code repository the paper prints, PUBG_Lab,
    // is linked — before, it stayed unlinked until the owner marked it ready
    expect(data.code).toBe(SAC_CODE_URL);
    expect(fullText(SAC).match(/github\.com\/Lunecid\/PUBG_Lab/g)).toHaveLength(1); // the code field, nowhere else
    expect(data.highlight).toBe(false); // the CoG paper stays the home's research highlight
    expect(data.authors.map((a) => [a.name, a.me, a.affiliation])).toEqual([
      ['Seongeun Baek', true, ['Major in Data Science Convergence', 'Pusan National University', 'South Korea']],
      ['Joonho Kwon', false, ['Department of Data Science', 'Pusan National University', 'South Korea']],
    ]);
    expect(data.keywords).toEqual(['landmark prediction', 'evaluation metrics', 'survival analysis', 'spatiotemporal telemetry', 'esports analytics']);
    // the abstract as the camera-ready prints it (its first and last sentences; the line-break hyphen of "cross-entropy" restored)
    expect(data.abstract).toMatch(/^What an AUC rewards depends on which pairs it compares\./);
    expect(data.abstract).toMatch(/Such models should also be evaluated within the groups a decision concerns\.$/);
    expect(data.abstract).toContain('level; cross-entropy does. With inputs, network, and horizon matched, cross-entropy’s advantage over Cox is 0.008 AUC larger');
    expect(data.caseStudy).toBe('/research/sac-2027-evaluation-units/');
    expect(isKnownInternalHref(data.caseStudy ?? '', 'game')).toBe(true);
    expect(data.facts).toEqual({ matches: { ko: '13,948', en: '13,948' }, samples: { ko: '817,766', en: '817,766' }, cohorts: { ko: '12', en: '12' }, primaryCohorts: { ko: '11', en: '11' } });
  });

  it('paper page data (D-15): IEEE keywords, affiliations without e-mail, presentation lines, short title', () => {
    const data = publication.parse(readFrontmatter(PUB));
    // Verbatim from the IEEEkeywords block of LOL_teamfight/paper/abstract.tex.
    expect(data.keywords).toEqual(['League of Legends', 'esports analytics', 'engagement-outcome prediction', 'public game telemetry']);
    // \IEEEauthorblockA of LOL_teamfight/paper/main.tex without its e-mail line.
    // owner 2026-11-28 (named change): IEEE's published record (Crossref deposit), no longer the submission LaTeX
    for (const author of data.authors) expect(author.affiliation, author.name).toEqual(['Graduate School of Data Science', 'Pusan National University', 'Busan, South Korea']);
    expect(fullText(PUB)).not.toMatch(/[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
    expect(data.presentation).toEqual({ ko: '구두 발표 · 스페인 마드리드 · 2026.09.01–04', en: 'Oral presentation · Madrid, Spain · Sep 1–4, 2026' });
    expect(data.shortTitle).toEqual({ ko: '리그 오브 레전드 교전 결과 예측', en: 'Predicting League of Legends engagement outcomes' });
    expect(data.bibtex).toContain('booktitle = {2026 IEEE Conference on Games (CoG)}');
  });

  it('BibTeX cites the published version: pages and DOI from the IEEE record, no "to appear" note', () => {
    const { bibtex } = publication.parse(readFrontmatter(PUB));
    expect(bibtex).toMatch(/pages\s*=\s*\{1--4\}/);
    expect(bibtex).toMatch(/doi\s*=\s*\{10\.1109\/CoG67430\.2026\.11778554\}/);
    expect(bibtex).not.toMatch(/to appear|note\s*=/i);
  });

  it('code link is the paper\'s code repository (lol-engagement-cog2026 since 2026-11-08)', () => {
    expect(publication.parse(readFrontmatter(PUB)).code).toBe(CODE_URL);
  });

  it('the thumbnail path resolves', () => {
    const src = publication.parse(readFrontmatter(PUB)).thumbnail.src;
    expect(src).toMatch(/assets\/research\/cog-2026\/[a-z-]+\.webp$/);
    expect(existsSync(resolveFromFile(PUB, src)), src).toBe(true);
  });

  it('claims no leakage audit (the CoG page shows the abstract only, D-15)', () => {
    for (const path of [PUB, 'src/data/research/cog-2026.ts', 'src/data/research/cog-2026-case.ts', 'src/data/copy/case/cog-2026.ts']) {
      const text = fullText(path);
      for (const phrase of ['누수 감사', '누수 점검']) expect(text.includes(phrase), `${path} ${phrase}`).toBe(false);
      expect(/leakage audit/i.test(text), path).toBe(false);
    }
  });
});

describe('CoG chart data (kept for reuse after D-15)', () => {
  it('cog-2026.ts AUC numbers match the chart alt texts in both languages', () => {
    expect(CHANCE_AUC).toBe(0.5);
    expect(overallAuc.filter((r) => r.highlight).map((r) => r.id)).toEqual(['lightgbm']);
    expect(overallAuc.map((r) => r.auc)).toEqual([...overallAuc.map((r) => r.auc)].sort((a, b) => b - a));
    for (const lang of ['ko', 'en'] as const) {
      for (const row of overallAuc) expect(figureCopy.aucOverall.alt[lang], `${lang} ${row.id}`).toContain(row.auc.toFixed(3));
    }
    for (const figure of Object.values(figureCopy)) {
      for (const lang of ['ko', 'en'] as const) {
        expect(figure.caption[lang].trim()).not.toBe('');
        expect(figure.alt[lang].trim()).not.toBe('');
      }
    }
  });

  it('F-084: kill-gap KDE caption names the shaded ARI band, valley G, modes and n from the figure', () => {
    for (const lang of ['ko', 'en'] as const) {
      const caption = figureCopy.killGap.caption[lang];
      expect(caption).toMatch(/ARI\s*≥\s*0\.9/);
      expect(caption).toMatch(/10[–-]18/);
      expect(caption).toContain('13.72');
      expect(caption).toContain('5.72');
      expect(caption).toContain('62.73');
      expect(caption).toMatch(/10[,.]417[,.]458/);
    }
    expect(figureCopy.killGap.caption.ko).toMatch(/\uC785\uB2C8\uB2E4/); // 입니다 (합니다체)
  });
});

describe('news', () => {
  it('news validate, dates are quoted strings and hrefs are known routes', () => {
    const files = listMarkdown('src/content/news');
    expect(files.map((f) => basename(f))).toEqual(
      expect.arrayContaining(['2025-07-11-busan-big-data-award.md', '2026-09-01-cog-2026-oral.md', expect.stringMatching(/^\d{4}-\d{2}-\d{2}-cog-2026-accepted\.md$/)]),
    );
    for (const file of files) {
      const fm = readFrontmatter(file);
      expect(findDates(fm), file).toEqual([]);
      const result = newsSchema.safeParse(fm);
      expect(result.error?.issues ?? [], file).toEqual([]);
      const data = newsSchema.parse(fm);
      expect(basename(file).startsWith(`${data.date}-`), `${file} name starts with its date`).toBe(true);
      if (data.href !== null) expect(isKnownInternalHref(data.href, 'game'), `${file} ${data.href}`).toBe(true);
    }
    const award = newsSchema.parse(readFrontmatter('src/content/news/2025-07-11-busan-big-data-award.md'));
    expect(award.href).toBe('/projects/school-zone-blindspots/');
    const oral = newsSchema.parse(readFrontmatter('src/content/news/2026-09-01-cog-2026-oral.md'));
    expect(oral.dateEnd).toBe('2026-09-04');
    // owner 2026-12-11 "합격 뉴스는 내 메일 참고": dated by the GIST final-admission e-mail, linked to the education lineup
    const admitted = newsSchema.parse(readFrontmatter('src/content/news/2026-12-04-gist-phd-admitted.md'));
    expect(admitted).toMatchObject({ date: '2026-12-04', kind: 'education', href: '/records/#education' });
    expect(admitted.short).toEqual({ ko: 'GIST AI학과 박사과정 합격', en: 'Admitted to the Ph.D. program at GIST' });
  });
});

describe('research page copy', () => {
  it('research-page.ts has both languages for every text and PUBG href is null', () => {
    const problems: string[] = [];
    const walk = (node: unknown, path: string): void => {
      if (Array.isArray(node)) node.forEach((child, i) => walk(child, `${path}[${i}]`));
      else if (node !== null && typeof node === 'object') {
        const record = node as Record<string, unknown>;
        if ('ko' in record || 'en' in record) {
          for (const lang of ['ko', 'en']) {
            const v = record[lang];
            if (typeof v !== 'string' || v.trim() === '') problems.push(`${path}.${lang}`);
          }
        } else for (const [key, child] of Object.entries(record)) walk(child, `${path}.${key}`);
      }
    };
    walk(researchPage, 'researchPage');
    expect(problems).toEqual([]);
    expect(researchPage.interests).toHaveLength(3);
    const ongoing = new Map<string, string | null>(researchPage.ongoing.map((o) => [o.id, o.href]));
    // owner 2026-12-10 (named change): the PUBG study left the list — its paper was accepted at ACM SAC 2027
    expect(ongoing.has('pubg-survival')).toBe(false);
    // Owner, 2026-09-28: the course project removed from the site is never listed as ongoing.
    expect(ongoing.has('counseling-nlp')).toBe(false);
    expect(JSON.stringify(researchPage.ongoing)).not.toMatch(/집계한 결과만|aggregate results only/);
    for (const [id, href] of ongoing) if (href !== null) expect(isKnownInternalHref(href, 'game'), id).toBe(true);
    expect(researchPage).not.toHaveProperty('forLabs');
    // owner 2026-12-11 (named change, "블록 없애"): the #for-labs block and its e-mail chip left the research page; both
    // versions' footers carry the e-mail on every page
    const view = readFileSync('src/views/ResearchView.astro', 'utf8');
    expect(view).not.toMatch(/id="for-labs"|labNote/);
    for (const footer of ['src/components/hud/SiteFooter.astro', 'src/components/data/DataFooter.astro']) {
      expect(readFileSync(footer, 'utf8'), footer).toMatch(/href=\{`mailto:\$\{person\.email\}`\}/);
    }
    // contract §5.17 until 2026-12-11: the PUBG repository was linked nowhere. owner 2026-12-11 (named change): the SAC
    // paper links it (its `code`, checked above); the research page's own data still names no repository
    expect(readFileSync('src/data/research-page.ts', 'utf8')).not.toMatch(/github\.com\/Lunecid\/PUBG_Lab/);
    expect(publication.parse(readFrontmatter('src/content/publications/sac-2027-evaluation-units.md')).code).toBe(SAC_CODE_URL);
  });
});

describe('final review fix 1 item 6: the public source never talks about PUBG_Lab credentials (linked since 2026-12-11)', () => {
  it('PUBG_Lab is listed and linked, and no comment in src/, scripts/, docs/ or .github/ mentions a password or credential', () => {
    // owner 2026-12-11 (named change, "이거도 홈페이지에 추가하고 연결하자"): PUBG_Lab left the exclusions and leads the
    // GitHub list (the papers' code, newest paper first); the ACM SAC 2027 paper links it as its code
    expect(GITHUB_EXCLUDED).not.toContain('PUBG_Lab');
    expect(GITHUB_FIRST[0]).toBe('PUBG_Lab');
    expect(publication.parse(readFrontmatter('src/content/publications/sac-2027-evaluation-units.md')).code).toBe(SAC_CODE_URL);
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) return entry.name === 'generated' ? [] : walk(path);
        return /\.(ts|tsx|mjs|js|astro|md|ya?ml|json|css)$/.test(entry.name) ? [path] : [];
      });
    const secretWords = /pass(?:word|wd)|credential|비밀번호|hard-?coded/i;
    const offenders = ['src', 'scripts', 'docs', '.github']
      .filter((dir) => existsSync(dir))
      .flatMap(walk)
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .map((line, i) => ({ where: `${file}:${i + 1}`, line }))
          .filter(({ line }) => line.includes('PUBG_Lab') && secretWords.test(line)),
      )
      .map(({ where }) => where);
    expect(offenders).toEqual([]);
    const notes = ['src/data/github-repos.ts', 'src/data/research-page.ts', 'src/components/research/InProgressList.astro'];
    for (const file of notes) expect(readFileSync(file, 'utf8'), file).not.toMatch(/password|credential|hard-coded|DB 비밀번호/i);
  });
});

describe('final review fix 1: one wording per research fact across pages', () => {
  const langs = ['ko', 'en'] as const;

  it('item 13: the home NOW PLAYING line gives each ongoing item the status the research page gives it', () => {
    // "준비 중: a · b / 진행 중: c" → one status per group; statuses come from researchPage.ongoing (the research page's wording).
    const match: Record<string, RegExp> = { 'cog-journal': /저널|journal/i, 'ms-thesis': /석사|M\.S\./ };
    // owner 2026-12-10 (named change): the planned PUBG group became the accepted ACM SAC 2027 paper's upcoming talk
    expect(homeCopy.ko.researchNowPlaying).toMatch(/ \/ 발표 예정: \{pub\.sac-2027-evaluation-units\.venueShort\} 정규 논문$/);
    expect(homeCopy.en.researchNowPlaying).toMatch(/ \/ Upcoming talk: \{pub\.sac-2027-evaluation-units\.venueShort\} regular paper$/);
    for (const lang of langs) expect(homeCopy[lang].researchNowPlaying, lang).not.toMatch(/PUBG|예정: PUBG|Planned/);
    for (const lang of langs) {
      const groups = homeCopy[lang].researchNowPlaying.split(' / ').map((group) => {
        const at = group.indexOf(': ');
        return { status: group.slice(0, at), items: group.slice(at + 2).split(' · ') };
      });
      for (const item of researchPage.ongoing) {
        const group = groups.find((g) => g.items.some((text) => match[item.id].test(text)));
        expect(group, `${lang}: ${item.id} is on the home line`).toBeDefined();
        expect(group?.status, `${lang}: ${item.id}`).toBe(item.status[lang].split(' · ')[0]);
      }
    }
  });

  it('item 17: the M.S. thesis is described with the research page wording on /records/ and the Academic CV too', () => {
    const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
    const thesis = resume.education.find((e) => e.id === 'ms-pnu')?.thesis;
    const research = researchPage.ongoing.find((o) => o.id === 'ms-thesis');
    expect(thesis).toBeDefined();
    expect(research).toBeDefined();
    const topic = { ko: research!.title.ko.replace(/^석사 학위논문: /, ''), en: research!.title.en.replace(/^M\.S\. thesis: /, '') };
    expect(topic.ko).not.toBe(research!.title.ko);
    expect(topic.en).not.toBe(research!.title.en);
    for (const lang of langs) expect(thesis![lang].split(' — ')[1], lang).toBe(topic[lang]);
  });
});

// Owner ruling 2026-10-06: one status per ongoing item everywhere — journal extension and M.S. thesis 진행 중 / In
// progress (the PUBG study, 예정 / Planned until owner 2026-12-10, became the accepted ACM SAC 2027 paper). research-page.ts
// holds the state; everything else reads or matches it.
describe('ongoing research statuses: one source (owner ruling 2026-10-06)', () => {
  const langs = ['ko', 'en'] as const;
  const stateOf = (id: string) => researchPage.ongoing.find((o) => o.id === id)?.state;
  const paren = (state: keyof typeof RESEARCH_STATUS) => ({ ko: `(${RESEARCH_STATUS[state].ko})`, en: `(${RESEARCH_STATUS[state].en.toLowerCase()})` });

  it('the ongoing list: journal and thesis in progress; each status starts with its state label', () => {
    expect(RESEARCH_STATUS).toEqual({ inProgress: { ko: '진행 중', en: 'In progress' }, planned: { ko: '예정', en: 'Planned' } });
    // owner 2026-12-10 (named change): the planned PUBG study left the list (its paper was accepted at ACM SAC 2027)
    expect(researchPage.ongoing.map((o) => [o.id, o.state])).toEqual([['cog-journal', 'inProgress'], ['ms-thesis', 'inProgress']]);
    for (const o of researchPage.ongoing) for (const lang of langs) expect(o.status[lang].split(' · ')[0], `${o.id} ${lang}`).toBe(RESEARCH_STATUS[o.state][lang]);
  });

  it('the growth infographic and the ongoing list agree', () => {
    for (const lang of langs) {
      const future = buildGrowth(loadGrowthInputs(lang), lang).future;
      expect(future.map((f) => f.status)).toEqual(researchPage.ongoing.map((o) => RESEARCH_STATUS[o.state][lang]));
    }
  });

  // owner 2026-11-28 (named change): the job-fit note that repeated the PUBG status left with its table
  it('resume.yaml (records, the PDFs) carries the same status', () => {
    const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
    const thesis = resume.education.find((e) => e.id === 'ms-pnu')?.thesis;
    const rip = Object.fromEntries(resume.researchInProgress.map((r) => [r.id, r.text]));
    for (const lang of langs) {
      expect(thesis?.[lang]).toContain(paren(stateOf('ms-thesis')!)[lang]);
      expect(rip['cog-journal-extension']?.[lang]).toContain(paren(stateOf('cog-journal')!)[lang]);
    }
    // owner 2026-12-10 (named change): the PUBG line left the Academic CV's in-progress list with the study
    expect(Object.keys(rip)).toEqual(['cog-journal-extension']);
    for (const file of ['src/data/resume.yaml', 'src/data/research-page.ts', 'src/data/copy/home.ts']) {
      expect(readFileSync(file, 'utf8').replace(/#.*$/gm, ''), file).not.toMatch(/준비 중|[Ii]n preparation/);
    }
  });
});

// Owner facts 2026-10-06: the M.S. thesis title lives once, on the ongoing item (the PUBG study's working title went with
// the study on 2026-12-10: its paper was accepted at ACM SAC 2027 under its own title).
describe('ongoing work titles: one source (owner, 2026-10-06)', () => {
  const langs = ['ko', 'en'] as const;
  type L = { ko: string; en: string };
  type Ongoing = (typeof researchPage.ongoing)[number] & { label?: L; workTitle?: { text: L; tentative: boolean } };
  const item = (id: string) => researchPage.ongoing.find((o) => o.id === id) as Ongoing;
  const THESIS_KO = '리그오브레전드에서 승리 확률 변화에 기반한 교전 가치 정의 및 예측에 관한 연구';
  const PUBG = 'Surviving a Shrinking Habitat: Phase-Conditioned Elimination Hazards from Large-Scale Battle Royale Telemetry';

  it('research-page.ts holds the thesis title (ko exact, en draft); no working title is left', () => {
    const thesis = item('ms-thesis');
    expect(thesis.workTitle?.text.ko).toBe(THESIS_KO);
    expect(thesis.workTitle?.text.en).toBe('A Study on Defining and Predicting Engagement Value Based on Win-Probability Change in League of Legends');
    expect(thesis.workTitle?.tentative).toBe(false);
    for (const lang of langs) expect(thesis.title[lang]).toBe(`${thesis.label?.[lang]}: ${thesis.workTitle?.text[lang]}`);
    expect(thesis.label).toEqual({ ko: '석사 학위논문', en: 'M.S. thesis' });
    // owner 2026-12-10 (named change): the PUBG item and its working title are gone; the label stays for the next one
    expect(researchPage.ongoing.map((o): string => o.id)).not.toContain('pubg-survival');
    expect(researchPage.ongoing.filter((o) => (o as Ongoing).workTitle?.tentative).map((o) => o.id)).toEqual([]);
    expect(WORKING_TITLE).toEqual({ ko: '가제', en: 'Working title' });
    expect(readFileSync('src/data/research-page.ts', 'utf8')).not.toContain(PUBG);
  });

  it('resume.yaml (records, the PDFs) carries the same titles', () => {
    const resume = resumeSchema.parse(parseYamlDocument(readFileSync('src/data/resume.yaml', 'utf8'), 'resume'));
    const thesis = resume.education.find((e) => e.id === 'ms-pnu')?.thesis;
    for (const lang of langs) expect(thesis?.[lang].endsWith(` — ${item('ms-thesis').workTitle!.text[lang]}`), lang).toBe(true);
    // owner 2026-12-10 (named change): the PUBG working title left resume.yaml with the study
    expect(resume.researchInProgress.find((r) => r.id === 'pubg-spatiotemporal')).toBeUndefined();
    expect(readFileSync('src/data/resume.yaml', 'utf8')).not.toContain(PUBG);
  });

  it('the growth slots keep the short labels and show the titles under them', () => {
    for (const lang of langs) {
      const future = buildGrowth(loadGrowthInputs(lang), lang).future;
      const thesis = future.find((f) => f.id === 'ms-thesis');
      expect(thesis?.title).toBe(item('ms-thesis').label?.[lang]);
      expect(thesis?.sub).toBe(item('ms-thesis').workTitle?.text[lang]);
      // owner 2026-12-10 (named change): the PUBG slot left with the study (its paper was accepted at ACM SAC 2027)
      expect(future.map((f) => f.id)).toEqual(['cog-journal', 'ms-thesis']);
      expect(future.find((f) => f.id === 'cog-journal')?.sub).toBeNull();
    }
  });
});

describe('a planned item reads as planned (owner ruling 2026-10-06)', () => {
  it('no 예정 / Planned item describes work in progress', () => {
    const planned = researchPage.ongoing.filter((o) => (o.state as string) === 'planned');
    // owner 2026-12-10 (named change): no planned item is left (the PUBG study's paper was accepted at ACM SAC 2027);
    // the rule below still holds for the next planned item
    expect(planned.map((o) => o.id)).toEqual([]);
    for (const o of planned) {
      expect(o.body.ko, o.id).not.toMatch(/고 있습니다/);
      expect(o.body.en, o.id).not.toMatch(/\bis building\b|\bbuilds\b/);
    }
  });
});
