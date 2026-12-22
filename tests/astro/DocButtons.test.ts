import { describe, expect, it } from 'vitest';
import DocButtons from '../../src/components/records/DocButtons.astro';
import { renderAstro } from './helpers';

const documents = [
  { id: 'resume-ko', label: '국문 이력서 (2쪽)', href: '/cv/seongeun-baek-resume-ko.pdf' },
  { id: 'resume-en', label: '영문 이력서 (1쪽)', href: '/cv/seongeun-baek-resume-en.pdf' },
  { id: 'cv-academic', label: 'Academic CV', href: '/cv/seongeun-baek-cv-academic.pdf' },
];
const linksOf = (html: string) => [...html.matchAll(/<a class="([^"]+)" href="([^"]+)"([^>]*)>/g)].map((m) => ({ kind: m[1], href: m[2], rest: m[3]! }));

describe('DocButtons.astro: the résumé PDFs', () => {
  it('every PDF as a download that says what it is', async () => {
    const html = await renderAstro(DocButtons, { props: { documents } });
    expect(html).toMatch(/<ul class="[^"]*" role="list"/);
    const links = linksOf(html);
    expect(links.map((link) => link.href)).toEqual(documents.map((doc) => doc.href));
    for (const [i, link] of links.entries()) {
      expect(link.rest).toContain('type="application/pdf"');
      expect(link.rest).toContain(`title="${documents[i]!.label} · PDF"`);
      expect(link.rest).toContain(' download');
      expect(html).toContain(`>${documents[i]!.label}&nbsp;<span aria-hidden="true"`);
    }
    expect([...html.matchAll(/data-document="([^"]+)"/g)].map((m) => m[1])).toEqual(documents.map((doc) => doc.id));
  });

  it('`lead`: the first is the one filled button; the others outlined, or underlined words where `quiet`', async () => {
    const kinds = async (props: Record<string, unknown>) => linksOf(await renderAstro(DocButtons, { props: { documents, ...props } })).map((link) => link.kind);
    expect(await kinds({ lead: true })).toEqual(['btn btn--fill', 'btn btn--line', 'btn btn--line']);
    expect(await kinds({ lead: true, quiet: true })).toEqual(['btn btn--fill', 'go', 'go']);
    expect(await kinds({})).toEqual(['btn btn--line', 'btn btn--line', 'btn btn--line']);
  });
});
