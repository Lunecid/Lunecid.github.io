// Widths of the files a picture is offered in. Each part writes its own `sizes`: the width of its slot in its layout.

import type { ImageMetadata } from 'astro';

/**
 * Intrinsic size of an imported image, read WITHOUT marking its original file as used (final fix 2 item 14). In a
 * build every imported ImageMetadata is a proxy that adds the source file to the published output on any property
 * read (astro/dist/assets/utils/proxy.js), so reading `.width` for a srcset ladder published every full-size
 * original next to its resized copies although no page referenced them. The proxy's hidden `clone` returns a plain
 * copy without that side effect; Astro's own getImage() reads it the same way (astro/dist/assets/internal.js).
 * Plain objects (tests) have no `clone` and are read as they are.
 */
export function sourceSize(meta: ImageMetadata): { width: number; height: number } {
  const plain = (meta as ImageMetadata & { clone?: ImageMetadata }).clone ?? meta;
  return { width: plain.width, height: plain.height };
}

/**
 * The ladder steps the source can fill, plus the source's own width when it lies strictly between two steps: a
 * source that falls between two steps (877px between 720 and 1080) keeps its full resolution instead of stopping
 * at the lower step, so 4K screens (2560 CSS px at DPR 1.5) are not upscaled (P2-38). A source wider than the
 * whole ladder keeps the ladder as it is; a source narrower than the first step is served at its own width.
 */
export function fitWidths(ladder: readonly number[], sourceWidth: number): number[] {
  const kept = ladder.filter((w) => w <= sourceWidth);
  if (kept.length === 0) return [sourceWidth];
  const betweenSteps = ladder.some((w) => w > sourceWidth) && !kept.includes(sourceWidth);
  return betweenSteps ? [...kept, sourceWidth] : kept;
}
