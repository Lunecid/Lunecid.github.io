// tests/unit/whole.test.ts — the joints of a running text at which a line does not turn (src/lib/whole.ts).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atJoints, wholeHtml } from '../../src/lib/whole';

const joints = (text: string): string[] => atJoints(text).filter((_, i) => i % 2 === 1);

describe('atJoints: where a line must not turn', () => {
  it.each([
    ['a closing mark and the particle after it', '교전 뒤 기록(Riot API)만으로 3% 미만이고, 1%도 “예측과 실제의 차이”를', [')만', '%도', '”를']],
    ['a middot between two words stays with the first', '신호등·횡단보도·교차로 같은', ['등·', '도·']],
    ['a middot between two phrases stays with the first', 'LG Aimers 7기 · DACON', ['기 ·']],
    ['an arrow stays with the word before it', '(Nexen → Kiwoom, SK → SSG), low → red', ['n →', 'K →', 'w →']],
    ['the copyright sign and its owner', 'base map © OpenStreetMap contributors', ['© O']],
    ['a range', '(95% CI 0.004–0.012; 2018–2019), 30–35m', ['–0', '–2', '–3']],
    ['a formula', 't = −4.8485, p < 0.0001, (0.05 ÷ 10 = 0.005), 1 < p < 2이면', ['t = −', 'p < 0', '5 ÷ 1', '0 = 0', '1 < p < 2']],
    ['a sum, which turns after its sign when a bracket follows', 'g·(7-day mean) + (1 − g)·(previous day)', ['g·', '7-d', ') +', '1 − g', ')·']],
    ['a key and what it stands for', '군집 0=일반 주거지역, 3=주거·교통 허브', ['0=일', '3=주', '거·']],
    ['the number of a figure', '(그림 1, 2) and Figure 2, Fig. 3, Table 1', ['그림 1', 'Figure 2', 'Fig. 3', 'Table 1']],
    ['a value and its unit', 'within 300 m of 24 schools, 10 s', ['0 m', '0 s']],
    ['a hyphened word with a short half, which would hang alone', 'Welch t-검정, K-Means, out-of-fold, day-of-week, follow-up, ROC-AUC, 7-day, COVID-19', ['t-검', 'K-M', 'out-of-f', 'day-of-w', '-up', 'ROC-A', '7-d', '-19']],
    ['a hyphen before Korean', '팀-단계, 데이터-기반', ['팀-단', '데이터-기']],
    ['a long hyphened word turns after its hyphen, as in print', 'battle-royale, minute-resolution', []],
    ['a web address turns anywhere', '소식 글(https://example.org/en-us/a=b/lo-fi) p = 1', ['p = 1']],
    ['ordinary text', 'Python, scikit-learn: AUC 0.675 (paper) and other matches', []],
  ])('%s', (_, text, expected) => {
    expect(joints(text)).toEqual(expected);
    expect(atJoints(text).join(''), 'nothing is added or lost').toBe(text);
  });

  it('has a character on both sides of every space, or the line would turn at the edge of the span', () => {
    for (const joint of joints('t = 1, 1 < p < 2, 그림 1, 300 m, 7기 · DACON')) expect(joint, joint).toMatch(/^\S.*\S$/);
  });

  it('keeps every joint short, so that no run grows wider than a phone column', () => {
    const chain = '한식·중식·일식·카페·주점·분식(1–2층)에서 p = 0.05, 그림 3의 20%에서';
    for (const joint of joints(chain)) expect([...joint].length, joint).toBeLessThanOrEqual(5);
  });
});

describe('wholeHtml: the same for rendered Markdown', () => {
  it('wraps the joints of the text and never touches a tag, an attribute, a comment or code', () => {
    const html = '<p title="a = b">p = 1 <a href="/x?a=1" data-t="p > 2 = 3">그림 1</a></p><!-- a = b --><pre><code>x = 1·2</code></pre><p>30–35m</p>';
    expect(wholeHtml(html)).toBe(
      '<p title="a = b"><span class="whole">p = 1</span> <a href="/x?a=1" data-t="p > 2 = 3"><span class="whole">그림 1</span></a></p>'
      + '<!-- a = b --><pre><code>x = 1·2</code></pre><p>30<span class="whole">–3</span>5m</p>',
    );
  });

  it('reads the signs Markdown writes as entities and never cuts one in half', () => {
    expect(wholeHtml('<p>1 &lt; p &lt; 2 &amp; q &gt; 1</p>')).toBe('<p><span class="whole">1 &lt; p &lt; 2</span> &amp; <span class="whole">q &gt; 1</span></p>');
    expect(wholeHtml('<p>&lt; = &gt;, a = &amp;</p>')).toBe('<p>&lt; = &gt;, a = &amp;</p>');
  });

  it('the class it uses exists once, for both versions', () => {
    expect(readFileSync('src/styles/base.css', 'utf8')).toContain('.whole { white-space: nowrap; }');
  });
});
