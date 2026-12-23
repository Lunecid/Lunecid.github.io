// What moves in the street picture of the game version's home (src/components/game/StreetLights.astro). The billboard goes
// dark for a moment and comes back with the next game; between two turns one of the two neon signs falters, now and then.
// Only one thing happens at a time, and a sign's light dips twice within a second at most (WCAG 2.3.1 allows three flashes).
// Every state is a picture laid over the street, so all this script does is show and hide pictures; their styles do the rest.
// Nothing is fetched before the page has loaded, and nothing changes while the street is out of view, after a press on stop
// or with reduced motion. Without this script, or where its pictures cannot be read, the street simply stays as it is.
import { ready, seen, still, stopSwitch, wait } from './moving-pictures';

/** How long a game stays on the billboard (ms). */
export const BOARD_MS = 8000;
/** How long the billboard takes to go dark (ms): --dur-board-out in tokens.css. */
export const DARK_MS = 400;
/** The first game stays this much shorter, so a visitor sees the first turn soon (ms). */
export const HEAD_START_MS = 2000;
/** When a sign falters, in ms after the last turn of the billboard; the rows take turns, and so do the two signs. */
export const FALTER_AT = [[4000], [2500, 5500], [4500], [2500, 6000]];
/** How long it falters (ms): --dur-falter in tokens.css. */
export const FALTER_MS = 900;

export function initStreetLights(root: ParentNode = document): void {
  const view = root.querySelector<HTMLElement>('[data-street]');
  const lights = view?.querySelector('template');
  const stop = root.querySelector<HTMLButtonElement>('[data-street-stop]');
  if (!view || !lights || !stop) return;
  lights.replaceWith(lights.content);
  const dark = view.querySelector<HTMLElement>('[data-street-dark]')!;
  const boards = [null, ...view.querySelectorAll<HTMLElement>('[data-street-board]')]; // the first is part of the street picture
  const signs = Array.from(view.querySelectorAll<HTMLElement>('[data-street-sign]'));
  const inView = seen(view);
  let moving: ReturnType<typeof stopSwitch>;
  const held = (): boolean => moving.stopped() || !inView() || document.hidden || still();

  let current = 0;
  const show = (game: number): void => {
    current = game;
    boards.forEach((board, i) => { if (board) board.hidden = i !== game; });
  };
  const following = (): number => (current + 1) % boards.length;
  // a phone that is turned asks for pictures of the other shape, and they arrive one by one: only the first game is sure to
  // fit the street it is part of
  window.matchMedia(view.querySelector('source')!.media).addEventListener('change', () => show(0));

  async function turn(): Promise<void> {
    dark.hidden = false;
    void dark.offsetWidth; // it is laid out still clear, or it would be dark at once
    dark.dataset.on = '';
    await wait(DARK_MS + 100); // a moment of full dark, so the change under it is never seen
    show(following());
    dark.removeAttribute('data-on');
    await ready(boards[following()]);
  }
  async function falter(sign: HTMLElement): Promise<void> {
    sign.hidden = false;
    await wait(FALTER_MS);
    sign.hidden = true;
  }

  let busy = false;
  /** One change at a time, once its pictures and the street's own are there (a phone that was turned waits for all of them);
   *  the street stays as it is if one does not arrive, or if it has to hold still by then. */
  const change = async (pictures: (HTMLElement | null | undefined)[], what: () => Promise<void>): Promise<void> => {
    if (busy) return;
    busy = true;
    await Promise.all([view, ...pictures].map(ready)).then(() => (held() ? undefined : what())).catch(() => undefined);
    busy = false;
  };
  let [at, turns, falters] = [HEAD_START_MS, 0, 0];
  const beat = (): void => {
    if (held()) { at = 0; return; }
    at += 500;
    if (at === BOARD_MS) {
      at = 0;
      turns += 1;
      if (boards.length > 1) void change([dark, boards[following()]], turn);
    } else if (signs.length > 0 && FALTER_AT[turns % FALTER_AT.length]!.includes(at)) {
      const sign = signs[falters % signs.length]!;
      falters += 1;
      void change([sign], () => falter(sign));
    }
  };
  // the button comes with the first pictures: where they cannot be read there is nothing to stop
  const start = (): void => {
    Promise.all(still() ? [] : [...signs, dark, boards[1]].map(ready)).then(() => {
      moving = stopSwitch(stop);
      window.setInterval(beat, 500);
    }, () => undefined);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
