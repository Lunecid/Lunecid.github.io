import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GitHubSection from '../../src/components/github/GitHubSection.astro';
import { usableGitHub, type GitHubData, type GitHubDay, type GitHubRepo } from '../../src/lib/generated';
import { readSource, renderAstro } from './helpers';

const FIXED_NOW = new Date('2026-09-26T00:00:00.000Z');
const DAY = 86_400_000;

function calendar(): { total: number; weeks: GitHubDay[][] } {
  const start = Date.UTC(2025, 8, 21); // a Sunday
  const weeks: GitHubDay[][] = [];
  for (let w = 0; w < 53; w += 1) {
    const week: GitHubDay[] = [];
    for (let d = 0; d < 7; d += 1) {
      const i = w * 7 + d;
      week.push({ date: new Date(start + i * DAY).toISOString().slice(0, 10), count: i % 5, level: (i % 5) as GitHubDay['level'] });
    }
    weeks.push(week);
  }
  return { total: 740, weeks };
}

function repo(i: number, overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    name: `repo-${i}`,
    description: `Repository ${i}`,
    url: `https://github.com/Lunecid/repo-${i}`,
    homepage: null,
    language: 'Python',
    topics: [],
    stars: i,
    pushedAt: new Date(FIXED_NOW.getTime() - i * DAY).toISOString(),
    archived: false,
    ...overrides,
  };
}

function fixture(overrides: Partial<GitHubData> = {}): GitHubData {
  return {
    schemaVersion: 1,
    source: 'github',
    login: 'Lunecid',
    status: 'ok',
    fetchedAt: '2026-09-25T18:30:00.000Z',
    maxAgeDays: 7,
    authFailed: false,
    repos: [repo(1), repo(2, { archived: true }), repo(3), repo(4), repo(5), repo(6), repo(7), repo(8)],
    pinned: [
      { name: 'lol-engagement-cog2026', description: 'CoG 2026 paper code', url: 'https://github.com/Lunecid/lol-engagement-cog2026', language: 'Python', topics: ['lol'], stars: 3 },
    ],
    calendar: calendar(),
    errors: [],
    ...overrides,
  };
}

const withoutScripts = (html: string): string => html.replace(/<script\b[\s\S]*?<\/script>/g, '').trim();
const section = (data: GitHubData | undefined, lang: 'ko' | 'en' = 'ko'): Promise<string> => renderAstro(GitHubSection, { props: { lang, data } });
const namesOf = (html: string): string[] => [...html.matchAll(/class="gh__name[^"]*"[^>]*>(.*?)<\/a>/g)].map((m) => m[1]!.replace(/<[^>]*>/g, ''));

beforeEach(() => {
  vi.useFakeTimers({ now: FIXED_NOW, toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('GitHubSection.astro', () => {
  it('renders nothing for undefined, error or stale data', async () => {
    const cases: (GitHubData | undefined)[] = [
      undefined,
      fixture({ status: 'error', repos: [], pinned: null, calendar: null }),
      fixture({ fetchedAt: '2026-09-10T00:00:00.000Z' }),
    ];
    for (const data of cases) {
      expect(withoutScripts(await section(usableGitHub(data)))).toBe('');
      expect(withoutScripts(await section(data))).toBe('');
    }
  });

  it('one markup for both versions: the game version\'s board inside the section the guard hides, no box in the museum', async () => {
    const html = await section(fixture());
    expect(html).toMatch(/<section id="github" class="wrap sec" aria-labelledby="github-title"[^>]*>\s*<div(?! class="board)/);
    expect(await renderAstro(GitHubSection, { props: { lang: 'ko', data: fixture(), board: true } })).toMatch(/aria-labelledby="github-title"[^>]*>\s*<div class="board board--right"/);
    expect(readSource('src/views/game/ProjectsView.astro')).toMatch(/<GitHubSection [^>]*\bboard\b/);
    expect(readSource('src/views/data/ProjectsView.astro')).not.toMatch(/<GitHubSection [^>]*\bboard\b/);
    expect(html).toMatch(/<h2 id="github-title" class="sec__t"[^>]*>GitHub 활동<\/h2>/);
    expect(readSource('src/components/github/GitHubSection.astro')).not.toMatch(/variant|--gp-|--ed-/);
    expect(readSource('src/styles/museum.css')).not.toMatch(/\.board\b/);
  });

  it('one list of at most 6 repositories: pinned first, then by last push, archived ones dropped', async () => {
    const html = await section(fixture());
    expect(html).toMatch(/<ul class="gh__repos" role="list" aria-label="공개 저장소"/);
    expect(namesOf(html)).toEqual(['lol-engagement-cog2026', 'repo-1', 'repo-3', 'repo-4', 'repo-5', 'repo-6']);
    expect(html.match(/<a class="gh__name num" href="https:\/\/github\.com\/Lunecid\/[^"]+" lang="en"/g)).toHaveLength(6);
  });

  it('a year of days: one titled square a day in five steps, the whole named by its total, in a scroll region the keyboard reaches', async () => {
    const html = await section(fixture());
    expect(html.match(/<rect\b/g) ?? []).toHaveLength(371);
    expect(html.match(/<title\b/g) ?? []).toHaveLength(371);
    for (const level of [0, 1, 2, 3, 4]) expect(html).toContain(`gh__day--l${level}`);
    expect(html).not.toMatch(/<text\b|<rect[^>]*\brx=/);
    expect(html).toMatch(/<div class="gh__scroll" tabindex="0" role="region" aria-label="기여 그래프"[^>]*>[\s\S]*?<svg[^>]*role="img" aria-label="지난 1년 기여 740회"/);
    expect(html).toMatch(/<p class="gh__total"[^>]*>지난 1년 기여 <b class="num"[^>]*>740<\/b>회<\/p>/);
    expect(html).toMatch(/<p class="gh__ends num"[^>]*><span[^>]*>2025\.09<\/span><span[^>]*>2026\.09<\/span><\/p>/);
  });

  it('carries data-fetched-at and data-max-age-days on the section and includes the stale-guard script', async () => {
    const html = await section(fixture());
    expect(html).toMatch(/<section[^>]*data-fetched-at="2026-09-25T18:30:00.000Z"[^>]*data-max-age-days="7"/);
    expect(html).toMatch(/<script\b[^>]*src="[^"]*GitHubSection\.astro\?astro&(?:amp;)?type=script/);
  });

  it('shows the as-of date in Korea\'s time', async () => {
    const ko = await section(fixture());
    expect(ko).toMatch(/기준 시각 <time[^>]*datetime="2026-09-25T18:30:00.000Z"[^>]*>2026\.09\.26<\/time>/);
    const en = await section(fixture(), 'en');
    expect(en).toMatch(/As of <time[^>]*datetime="2026-09-25T18:30:00.000Z"[^>]*>Sep 26, 2026<\/time>/);
    expect(en).toContain('aria-label="Public repositories"');
    expect(en).toMatch(/<b class="num"[^>]*>740<\/b> contributions in the last year/);
  });

  it('partial data without pinned repositories or calendar still lists repositories', async () => {
    const html = await section(fixture({ status: 'partial', pinned: null, calendar: null, errors: ['no token'] }));
    expect(html).toMatch(/id="github"/);
    expect(html).not.toMatch(/<svg\b|gh__total/);
    expect(namesOf(html)).toContain('repo-1');
    expect(html).toContain('기준 시각');
  });

  it("hides 0-star counts, leaves AudioSync out, puts the papers' code first with the site's own descriptions", async () => {
    const data = fixture({
      pinned: null,
      repos: [
        repo(1, { name: 'PUBG_Lab', description: '', stars: 0 }),
        repo(2, { name: 'MultiCamp_Final', description: '멀티캠퍼스 최종 프로젝트 최우수상', stars: 0, language: 'HTML' }),
        repo(3, { name: 'busan-school-zone-blindspots', description: '2025 부산 Big Data 활용대회 최우수상', stars: 0, language: null }),
        repo(4, { name: 'lol-engagement-cog2026', description: '', stars: 0 }),
        repo(5, { name: 'AudioSync', description: '', stars: 0, language: 'C#' }),
        repo(6, { name: 'new-repo', description: '새 저장소', stars: 2 }),
      ],
    });
    const ko = await section(data);
    // owner 2026-12-11: PUBG_Lab (the ACM SAC 2027 paper's code) is listed, first; AudioSync stays out
    expect(namesOf(ko)).toEqual(['PUBG_Lab', 'lol-engagement-cog2026', 'MultiCamp_Final', 'busan-school-zone-blindspots', 'new-repo']);
    expect(ko).not.toContain('AudioSync');
    expect(ko).toContain('ACM SAC 2027 논문 코드'); // GitHub's own description is empty here
    expect(ko).not.toContain('별 0');
    expect(ko).toContain('Python · 별 2');
    expect(ko.match(/class="gh__meta"/g)).toHaveLength(4); // neither a language nor a star: no line
    expect(ko).toContain('IEEE CoG 2026 논문 코드');
    // the site's text replaces GitHub's, whose contest name differs from the one used on the site
    expect(ko).not.toContain('부산 Big Data 활용대회');
    expect(ko).toContain('새 저장소'); // a repository without a site entry keeps its GitHub description on the Korean page

    const text = withoutScripts(await section(data, 'en'));
    expect(text).not.toMatch(/[가-힣]/);
    expect(text).toContain('Code for the IEEE CoG 2026 paper');
    expect(text).toContain('Code for the ACM SAC 2027 paper');
    expect(text).not.toContain('0 stars');
    expect(text).toContain('2 stars');
  });

  it('a long name may turn after its _ and before its dot', async () => {
    const html = await section(fixture({ pinned: null, repos: [repo(1, { name: 'LoL_Engagement.v2' })] }));
    expect(html.replace(/<wbr[^>]*>/g, '|')).toMatch(/class="gh__name num"[^>]*><span[^>]*>LoL_\|Engagement\|\.v2<\/span><\/a>/);
  });

  it('the profile link names the account', async () => {
    const html = await section(fixture());
    expect(html).toMatch(/<a class="go" href="https:\/\/github\.com\/Lunecid"[^>]*>GitHub 프로필 @Lunecid&nbsp;<span aria-hidden="true"[^>]*>↗<\/span><\/a>/);
  });
});
