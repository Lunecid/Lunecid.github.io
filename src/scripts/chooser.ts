// The opening's two roads (src/views/ChooserView.astro). Two links, game then data: the arrow keys move between them and
// Enter follows the focused one. Choosing walks down that road first: chooser.css grows its picture from its own door
// and closes the light of the next page over it, then the link is followed. The next page is fetched during the walk.
// A choice is not remembered ('/' always shows the opening). Without this script the links are plain links.

/** How long the walk takes (ms): --dur-walk in tokens.css; the closing light ends within it. */
export const WALK_MS = 950;

const matches = (query: string): boolean => {
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
};
/** No walk: reduced motion (the device's or the site's own switch) and forced colours follow the link at once. */
const still = (): boolean => matches('(prefers-reduced-motion: reduce)') || matches('(forced-colors: active)') || document.documentElement.dataset.motion === 'reduce';
const plain = (e: MouseEvent): boolean => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

export function initChooser(root: ParentNode = document, opts: { navigate?: (href: string) => void } = {}): void {
  const fork = root.querySelector<HTMLElement>('[data-chooser]');
  if (!fork) return;
  const links = Array.from(fork.querySelectorAll<HTMLAnchorElement>('a[data-choose-variant]'));
  const [first, second] = links;
  if (!first || !second || links.length !== 2) return;
  const navigate = opts.navigate ?? ((href: string) => window.location.assign(href));

  fork.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!links.includes(document.activeElement as HTMLAnchorElement)) return;
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    if (!forward && !back) return;
    event.preventDefault();
    (forward ? second : first).focus();
  });

  // The whole road can be picked; the links in it stay links (new tab, download, copy address).
  fork.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : null;
    const road = target?.closest<HTMLElement>('[data-road]');
    const link = road?.querySelector<HTMLAnchorElement>('a[data-choose-variant]');
    const pressed = target?.closest('a') ?? null;
    if (fork.hasAttribute('data-walk')) {
      if (pressed) event.preventDefault(); // already on the way
      return;
    }
    if (!road || !link || (pressed && pressed !== link) || !plain(event)) return;
    if (!pressed && window.getSelection()?.toString()) return; // the click ended a text selection
    const href = link.getAttribute('href') ?? link.href;
    if (still()) {
      if (!pressed) navigate(href);
      return;
    }
    event.preventDefault();
    const next = document.createElement('link');
    next.rel = 'prefetch';
    next.href = href;
    document.head.append(next);
    fork.setAttribute('data-walk', '');
    road.setAttribute('data-walking', '');
    window.setTimeout(() => navigate(href), WALK_MS);
  });

  // back from the next page through the back/forward cache: at the crossing again
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    fork.removeAttribute('data-walk');
    fork.querySelectorAll('[data-walking]').forEach((road) => road.removeAttribute('data-walking'));
  });
}
