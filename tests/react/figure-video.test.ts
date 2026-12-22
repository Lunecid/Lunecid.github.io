// A figure's animation (src/scripts/figure-video.ts, FigureVideo.astro): the still stays until its button plays the video
// over it, and comes back at the end.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initFigureVideos } from '../../src/scripts/figure-video';

/** FigureVideo's markup: the still, the hidden video and the hidden button. */
function figure(play: () => Promise<void> = () => Promise.resolve()) {
  document.body.innerHTML = `<div class="figvid" data-figvid><picture><img alt="still"></picture>
    <video data-figvid-video muted playsinline preload="none" controls hidden tabindex="0"><source src="/video/x.webm" type="video/webm"><source src="/video/x.mp4" type="video/mp4"></video>
    <button type="button" data-figvid-play hidden>Play animation</button></div>`;
  const box = document.querySelector<HTMLElement>('[data-figvid]')!;
  const video = box.querySelector('video')!;
  const button = box.querySelector('button')!;
  let paused = true;
  Object.defineProperty(video, 'paused', { get: () => paused });
  const playSpy = vi.fn(() => { paused = false; return play(); });
  const pauseSpy = vi.fn(() => { paused = true; });
  video.play = playSpy as unknown as HTMLVideoElement['play'];
  video.pause = pauseSpy;
  return { box, video, button, playSpy, pauseSpy };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('initFigureVideos (src/scripts/figure-video.ts)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows the still with its button; nothing plays by itself', () => {
    const { box, video, button, playSpy } = figure();
    initFigureVideos(document, () => false);
    expect(box.dataset.figvidState).toBe('still');
    expect(video.hidden).toBe(true);
    expect(button.hidden).toBe(false);
    expect(playSpy).not.toHaveBeenCalled();
  });

  it('the button plays it over the still and hands the focus to the video; at its end the still is back and the focus on the button that plays it again', () => {
    const { box, video, button, playSpy } = figure();
    initFigureVideos(document, () => false);
    button.focus();
    button.click();
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(box.dataset.figvidState).toBe('playing');
    expect(video.hidden).toBe(false);
    expect(button.hidden).toBe(true);
    expect(document.activeElement).toBe(video);
    video.dispatchEvent(new Event('ended'));
    expect(box.dataset.figvidState).toBe('still');
    expect(video.hidden).toBe(true);
    expect(button.hidden).toBe(false);
    expect(document.activeElement).toBe(button);
    button.click();
    expect(playSpy).toHaveBeenCalledTimes(2);
  });

  it('at its end a focus that has moved on stays where it is', () => {
    const { box, video, button } = figure();
    initFigureVideos(document, () => false);
    button.click();
    video.blur();
    video.dispatchEvent(new Event('ended'));
    expect(box.dataset.figvidState).toBe('still');
    expect(document.activeElement).toBe(document.body);
  });

  it('a refused play() returns to the still and its button', async () => {
    const { box, video, button } = figure(() => Promise.reject(new Error('NotSupportedError')));
    initFigureVideos(document, () => false);
    button.click();
    await flush();
    expect(box.dataset.figvidState).toBe('still');
    expect(video.hidden).toBe(true);
    expect(button.hidden).toBe(false);
  });

  it('switching to reduced motion pauses a playing video', () => {
    let reduce = false;
    const { button, pauseSpy } = figure();
    initFigureVideos(document, () => reduce);
    button.click();
    window.dispatchEvent(new Event('sb:motion-change'));
    expect(pauseSpy).not.toHaveBeenCalled();
    reduce = true;
    window.dispatchEvent(new Event('sb:motion-change'));
    expect(pauseSpy).toHaveBeenCalledTimes(1);
  });

  it('a second call does not bind the figure again', () => {
    const { button, playSpy } = figure();
    initFigureVideos(document, () => true);
    initFigureVideos(document, () => true);
    button.click();
    expect(playSpy).toHaveBeenCalledTimes(1);
  });
});
