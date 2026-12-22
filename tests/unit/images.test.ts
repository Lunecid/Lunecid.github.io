import { describe, expect, it } from 'vitest';
import { fitWidths } from '../../src/lib/images';

const LADDER = [320, 480, 640, 960];

describe('fitWidths: the widths a picture is offered in', () => {
  it('adds the source width only when it lies strictly between two ladder steps', () => {
    expect(fitWidths([720, 1080, 1440], 877)).toEqual([720, 877]); // spatial-cv-blocks: was [720] (upscaled at 4K)
    expect(fitWidths([720, 1080, 1440], 1061)).toEqual([720, 1061]); // cluster-zscore-heatmap
    expect(fitWidths([560, 840, 1120], 762)).toEqual([560, 762]); // parking-stand-detection on its project page
    expect(fitWidths(LADDER, 762)).toEqual([320, 480, 640, 762]);
  });

  it('keeps the ladder as it is when the source is at least as wide as the whole ladder', () => {
    expect(fitWidths([720, 1080, 1440], 1600)).toEqual([720, 1080, 1440]);
    expect(fitWidths([720, 1080, 1440], 1440)).toEqual([720, 1080, 1440]);
    expect(fitWidths(LADDER, 1600)).toEqual([320, 480, 640, 960]);
    expect(fitWidths(LADDER, 960)).toEqual([320, 480, 640, 960]);
  });

  it('never adds a duplicate or anything wider than the source; a source below the first step keeps its width', () => {
    expect(fitWidths([720, 1080, 1440], 1080)).toEqual([720, 1080]);
    expect(fitWidths([720, 1080, 1440], 500)).toEqual([500]);
    for (const w of [300, 500, 877, 1600]) expect(Math.max(...fitWidths(LADDER, w))).toBe(Math.min(w, 960));
  });
});
