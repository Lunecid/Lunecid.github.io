// The frame in the general home's first room (src/components/museum/FirstRoom.astro): the works take turns in it. A
// picture sinks into the bare canvas, the next one comes out of it, and the label changes with it. The next picture is
// fetched during the turn before it. The turns wait while the label is under the pointer or holds the focus and while the
// frame is out of view, stop once a visitor picks a work or presses stop, and never start with reduced motion, where the
// marks still change the work at once. Without this script the first work simply hangs there.

/** How long a work hangs before the next one (ms). */
export const HANG_MS = 7000;
/** How long a picture takes to sink into the canvas (ms): --dur-hang-out in tokens.css. */
export const AWAY_MS = 900;

const still = (): boolean =>
  document.documentElement.dataset.motion === 'reduce' ||
  (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const wait = (ms: number): Promise<void> => new Promise((done) => { window.setTimeout(done, ms); });

/** Fetches a picture that waits (`loading="lazy"` in a hidden element) and resolves when it can be painted. */
async function ready(holder: Element | null | undefined): Promise<void> {
  const img = holder instanceof HTMLImageElement ? holder : holder?.querySelector('img');
  if (!img) return;
  img.loading = 'eager';
  await img.decode();
}

export function initHungWorks(root: ParentNode = document): void {
  const set = root.querySelector<HTMLElement>('[data-hung]');
  const room = set?.querySelector<HTMLElement>('[data-hung-room]');
  const canvas = set?.querySelector<HTMLImageElement>('[data-hung-canvas]');
  const turns = set?.querySelector<HTMLElement>('[data-hung-turns]');
  const stop = set?.querySelector<HTMLButtonElement>('[data-hung-stop]');
  const plate = turns?.parentElement;
  if (!set || !room || !canvas || !turns || !stop || !plate) return;
  const pictures = [null, ...set.querySelectorAll<HTMLElement>('[data-hung-work]')]; // the first is part of the room
  const labels = Array.from(set.querySelectorAll<HTMLElement>('[data-hung-label]'));
  const marks = Array.from(turns.querySelectorAll<HTMLButtonElement>('[data-hung-turn]'));
  if (pictures.length < 2 || labels.length !== pictures.length || marks.length !== pictures.length) return;

  let current = 0;
  let turn = 0; // counts the changes asked for, so an older one that is still loading gives way
  let stopped = false;
  let inView = false;

  async function show(next: number): Promise<void> {
    const mine = ++turn;
    set!.dataset.hung = ''; // a change under way is called off: the work that hangs comes back until the next one is there
    if (next === current) return;
    try {
      await Promise.all([ready(canvas), ready(pictures[next])]);
    } catch {
      return; // the picture did not arrive: the work that hangs stays
    }
    if (mine !== turn) return;
    set!.dataset.hung = 'away';
    if (!still()) await wait(AWAY_MS);
    if (mine !== turn) return;
    current = next;
    pictures.forEach((picture, i) => { if (picture) picture.hidden = i !== next; });
    labels.forEach((label, i) => label.toggleAttribute('data-off', i !== next));
    marks.forEach((mark, i) => (i === next ? mark.setAttribute('aria-current', 'true') : mark.removeAttribute('aria-current')));
    if (next === 0) room!.removeAttribute('aria-hidden');
    else room!.setAttribute('aria-hidden', 'true'); // its text describes the first work
    set!.dataset.hung = '';
    void ready(pictures[(next + 1) % pictures.length]).catch(() => undefined);
  }

  function setStopped(value: boolean): void {
    stopped = value;
    stop!.toggleAttribute('data-stopped', value);
    stop!.setAttribute('aria-label', (value ? stop!.dataset.labelGo : stop!.dataset.labelStop) ?? '');
  }

  // a finger leaves its last place "under the pointer"; the go button keeps the focus after its press, and must not hold
  // back what it has just set going
  const canHover = typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover)').matches;
  const held = (): boolean => {
    const focus = document.activeElement;
    return stopped || !inView || document.hidden || still() || (canHover && plate.matches(':hover')) || (focus !== stop && plate.contains(focus));
  };
  let hung = 0;
  window.setInterval(() => {
    if (held()) { hung = 0; return; }
    hung += 500;
    if (hung < HANG_MS) return;
    hung = 0;
    void show((current + 1) % pictures.length);
  }, 500);

  marks.forEach((mark, i) => mark.addEventListener('click', () => { setStopped(true); void show(i); }));
  stop.addEventListener('click', () => setStopped(!stopped));
  if (typeof IntersectionObserver === 'function') new IntersectionObserver((entries) => { inView = entries.at(-1)?.isIntersecting ?? false; }, { threshold: 0.35 }).observe(set);
  // the footer's motion switch can start and end the turns; the event's name is written out because src/lib/motion-pref.ts
  // would bring React into this script
  const offerStop = (): void => { stop.hidden = still(); };
  offerStop();
  window.addEventListener('sb:motion-change', offerStop);
  turns.dataset.ready = '';
}
