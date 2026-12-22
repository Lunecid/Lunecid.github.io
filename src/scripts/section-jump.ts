// The jump links of the records page: the link of the section being read carries aria-current. Where the links are a strip
// that scrolls sideways (phones), the current one stays in sight, and so does the one the keyboard has reached.

/** The section being read: the last one whose top has passed `line`; the last of all at the end of the page. */
export function sectionAt(tops: readonly number[], line: number, atEnd: boolean): number {
  if (atEnd) return tops.length - 1;
  return tops.findLastIndex((top) => top <= line);
}

export function initSectionJump(nav: HTMLElement): void {
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  const sections = links.map((link) => document.getElementById(link.hash.slice(1)));
  const strip = nav.querySelector<HTMLElement>('ol') ?? nav;
  let current = -1;
  let queued = false;
  const show = (link: HTMLElement): void => {
    strip.scrollTo({ left: link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2, behavior: 'instant' });
  };
  const mark = (): void => {
    queued = false;
    const tops = sections.map((section) => section?.getBoundingClientRect().top ?? Infinity);
    const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const next = sectionAt(tops, window.innerHeight * 0.4, atEnd);
    if (next === current) return;
    links[current]?.removeAttribute('aria-current');
    links[next]?.setAttribute('aria-current', 'true');
    current = next;
    const link = links[next];
    if (link) show(link);
  };
  const queue = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(mark);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  for (const link of links) {
    // the browser leaves a focused link where it is once a part of it shows; a pressed one must not move under the finger
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) show(link);
    });
  }
  mark();
}
