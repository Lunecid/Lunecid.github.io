// A figure with an animation (FigureVideo.astro). The still <picture> stays in the flow: the layout, the LCP image, the
// alt text, print and every visit without JavaScript use it. Its button starts the <video> that lies over it; the last
// frame is the still, so at the end the still comes back with the button, and no control lies on the finished figure.
// It runs longer than 5 s, so it keeps the native controls (WCAG 2.2.2: pause). Switching to reduced motion pauses it.

/** src/lib/motion-pref.ts MOTION_EVENT (not imported: that module pulls in React). */
const MOTION_EVENT = 'sb:motion-change';

type State = 'still' | 'playing';

const reducedNow = (): boolean =>
  document.documentElement.dataset.motion === 'reduce' ||
  (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

export function initFigureVideos(root: ParentNode = document, reduced: () => boolean = reducedNow): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-figvid]')) {
    const video = box.querySelector<HTMLVideoElement>('video[data-figvid-video]');
    const button = box.querySelector<HTMLButtonElement>('button[data-figvid-play]');
    if (!video || !button || box.dataset.figvidState !== undefined) continue;
    const set = (state: State): void => {
      box.dataset.figvidState = state;
      video.hidden = state === 'still';
      button.hidden = state !== 'still';
    };
    set('still');
    button.addEventListener('click', () => {
      set('playing');
      video.currentTime = 0;
      video.focus({ preventScroll: true });
      // a refused play() (no source) leaves the still and its button
      void video.play()?.catch(() => set('still'));
    });
    video.addEventListener('ended', () => {
      const focused = document.activeElement === video;
      if (document.fullscreenElement === video) void document.exitFullscreen();
      set('still');
      if (focused) button.focus({ preventScroll: true });
    });
    window.addEventListener(MOTION_EVENT, () => {
      if (reduced() && !video.paused) video.pause();
    });
  }
}
