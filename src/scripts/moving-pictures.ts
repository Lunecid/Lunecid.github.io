// What the pictures that change by themselves have in common (hung-works.ts, street-lights.ts): they hold still for a visitor
// who wants less motion, they can be stopped, they rest while nobody sees them, and a picture is fetched only before its turn.

/** Less motion is asked for, by the system or by the switch in the footer. */
export const still = (): boolean =>
  document.documentElement.dataset.motion === 'reduce' ||
  (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export const wait = (ms: number): Promise<void> => new Promise((done) => { window.setTimeout(done, ms); });

/** Fetches a picture that waits (`loading="lazy"` in a hidden element) and resolves when it can be painted. */
export async function ready(holder: Element | null | undefined): Promise<void> {
  const img = holder instanceof HTMLImageElement ? holder : holder?.querySelector('img');
  if (!img) return;
  img.loading = 'eager';
  await img.decode();
}

/** Whether at least a third of the element is on screen. */
export function seen(element: Element): () => boolean {
  let inView = false;
  if (typeof IntersectionObserver === 'function') new IntersectionObserver((entries) => { inView = entries.at(-1)?.isIntersecting ?? false; }, { threshold: 0.35 }).observe(element);
  return () => inView;
}

/** The button that stops the changes and sets them going again; there is nothing to stop while motion is reduced. */
export function stopSwitch(button: HTMLButtonElement): { stopped: () => boolean; set: (stopped: boolean) => void } {
  let stopped = false;
  const set = (value: boolean): void => {
    stopped = value;
    button.toggleAttribute('data-stopped', value);
    button.setAttribute('aria-label', (value ? button.dataset.labelGo : button.dataset.labelStop) ?? '');
  };
  button.addEventListener('click', () => set(!stopped));
  // the footer's motion switch can start and end the changes; the event's name is written out because src/lib/motion-pref.ts
  // would bring React into this script
  const offer = (): void => { button.hidden = still(); };
  offer();
  window.addEventListener('sb:motion-change', offer);
  return { stopped: () => stopped, set };
}
