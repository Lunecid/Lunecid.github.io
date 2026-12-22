import { describe, expect, it } from 'vitest';
import ContactLinks from '../../src/components/records/ContactLinks.astro';
import { renderAstro } from './helpers';

const contacts = [{ label: 'me@example.org', href: 'mailto:me@example.org' }, { label: 'GitHub', href: 'https://github.com/example' }];

describe('ContactLinks.astro', () => {
  it('each way as a link; one that leaves the site says so', async () => {
    const html = await renderAstro(ContactLinks, { props: { contacts } });
    expect([...html.matchAll(/<a class="go" href="([^"]+)"/g)].map((m) => m[1])).toEqual(contacts.map((c) => c.href));
    expect(html.match(/<span aria-hidden="true"[^>]*>↗<\/span>/g)).toHaveLength(1);
    expect(html).toMatch(/>GitHub&nbsp;<span aria-hidden="true"/);
  });

  it('an address may break after its @ only', async () => {
    const html = await renderAstro(ContactLinks, { props: { contacts } });
    expect(html).toMatch(/>me@<wbr[^>]*>example\.org</);
    expect(html.match(/<wbr/g)).toHaveLength(1);
  });
});
