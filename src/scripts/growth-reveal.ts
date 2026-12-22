// The growth pictures of both versions come on once: a part ([data-grow]) is marked data-lit when most of it is on
// screen, and the sheets (growth-game.css, growth-data.css) do the rest. They hide the light of a part that waits only
// under html.js with full motion, so without this script, with reduced motion and in print everything is simply there.
// In a list that is one line ([data-grow-run]) the parts before the one on screen come on with it: light skips nothing.

/** The share of a part that must be on screen; a part taller than the screen counts by the half of the screen it fills. */
const SHARE = 0.6;

export function initGrowthReveal(root: ParentNode = document): void {
  const parts = [...root.querySelectorAll('[data-grow]')];
  const light = (part: Element): void => part.setAttribute('data-lit', '');
  if (typeof IntersectionObserver !== 'function') {
    parts.forEach(light);
    return;
  }
  const watch = new IntersectionObserver((entries) => {
    for (const { target, intersectionRatio, intersectionRect } of entries) {
      if (intersectionRatio < SHARE && intersectionRect.height < window.innerHeight / 2) continue;
      const run = target.closest('[data-grow-run]');
      const through = run ? parts.slice(parts.findIndex((part) => run.contains(part)), parts.indexOf(target) + 1) : [target];
      for (const part of through) {
        light(part);
        watch.unobserve(part);
      }
    }
  }, { threshold: [0.15, 0.3, 0.45, SHARE] });
  parts.forEach((part) => watch.observe(part));
}
