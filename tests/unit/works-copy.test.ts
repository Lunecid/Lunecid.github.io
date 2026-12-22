import { describe, expect, it } from 'vitest';
import { dataHomeCopy } from '../../src/data/copy/data/home';
import { worksCopy } from '../../src/data/copy/works';
import { dataVariant } from '../../src/variants/data';

describe('the words of the pages that show every work', () => {
  it("every project of the general version's room has a label: made of, what it is, the owner's part", () => {
    for (const lang of ['ko', 'en'] as const) {
      const labels = { ...dataHomeCopy[lang].works, ...worksCopy[lang].labels };
      expect(Object.keys(labels).sort(), lang).toEqual(dataVariant.orders.projectsOrder.map((id) => id.replace('project:', '')).sort());
      for (const [slug, label] of Object.entries(labels)) for (const text of [label.made, label.about, label.role]) expect(text, `${lang} ${slug}`).not.toBe('');
      // a label is written once: here only for the works that do not hang on the home
      for (const slug of Object.keys(worksCopy[lang].labels)) expect(dataHomeCopy[lang].works, `${lang} ${slug}`).not.toHaveProperty(slug);
    }
  });

  it('the leads name what the views count', () => {
    for (const lang of ['ko', 'en'] as const) {
      for (const mark of ['%papers', '%works']) expect(worksCopy[lang].library, lang).toContain(mark);
      for (const mark of ['%works', '%from', '%to']) expect(worksCopy[lang].room, lang).toContain(mark);
    }
  });
});
