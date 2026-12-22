// The shelf of the library drives the big screen (src/components/game/LibraryShelf.astro): a press on a cover puts that
// work's picture and facts in place, so the ten works are compared without leaving the page. A press on the work that is
// already on the screen follows its link, and so does any press with a modifier key (a new tab stays a new tab).

interface Parts {
  face: Node[];
  info: Node[];
}

export function initLibraryShelf(root: HTMLElement): void {
  const face = root.querySelector<HTMLElement>('[data-screen-face]');
  const wet = root.querySelector<HTMLElement>('[data-screen-wet]');
  const info = root.querySelector<HTMLElement>('[data-pick-info]');
  const status = root.querySelector<HTMLElement>('[data-pick-status]');
  const shelf = root.querySelector<HTMLElement>('[data-shelf]');
  if (!face || !wet || !info || !shelf) return;
  const tiles = [...shelf.querySelectorAll<HTMLElement>('[data-work]')];
  const start = tiles.find((tile) => tile.hasAttribute('aria-current')) ?? tiles[0];
  if (!start) return;
  let current = start.dataset.work ?? '';
  // Works that have left the screen keep their nodes, so a picture that was loaded once is there at once.
  const kept = new Map<string, Parts>();

  const partsOf = (id: string): Parts | null => {
    const seen = kept.get(id);
    if (seen) return seen;
    const template = [...root.querySelectorAll<HTMLTemplateElement>('template[data-work-template]')].find((el) => el.dataset.workTemplate === id);
    const copy = template?.content.cloneNode(true) as DocumentFragment | undefined;
    const from = copy?.querySelector('[data-face]');
    const words = copy?.querySelector('[data-info]');
    return from && words ? { face: [...from.childNodes], info: [...words.childNodes] } : null;
  };

  const show = (into: HTMLElement, nodes: Node[]): void => {
    into.replaceChildren(...nodes);
    for (const node of into.children) node.setAttribute('data-fresh', '');
  };

  const pick = (id: string): void => {
    if (id === current) return;
    const next = partsOf(id);
    if (!next) return;
    kept.set(current, { face: [...face.childNodes], info: [...info.childNodes] });
    show(face, next.face);
    show(info, next.info);
    // the road mirrors a picture; words on the screen have no mirror image
    const picture = face.querySelector('picture');
    const mirror = picture?.cloneNode(true) as HTMLElement | undefined;
    mirror?.querySelector('img')?.setAttribute('alt', '');
    wet.replaceChildren(...(mirror ? [mirror] : []));
    current = id;
    for (const tile of tiles) {
      const on = tile.dataset.work === id;
      if (on) tile.setAttribute('aria-current', 'true');
      else tile.removeAttribute('aria-current');
      if (on) tile.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (status) status.textContent = info.querySelector('h3')?.textContent ?? '';
  };

  for (const tile of tiles) if (tile instanceof HTMLButtonElement) tile.disabled = false;
  shelf.addEventListener('click', (event) => {
    const tile = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-work]') : null;
    const id = tile?.dataset.work;
    if (!id || id === current || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pick(id);
  });

  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-shelf-kind]')];
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      const kind = tab.dataset.shelfKind;
      for (const other of tabs) other.setAttribute('aria-pressed', String(other === tab));
      const left = tiles.filter((tile) => {
        const item = tile.closest<HTMLElement>('li');
        if (item) item.hidden = kind !== 'all' && item.dataset.kind !== kind;
        return !item?.hidden;
      });
      shelf.scrollLeft = 0;
      // the work on the screen is always one that stands on the shelf
      if (!left.some((tile) => tile.dataset.work === current)) pick(left[0]?.dataset.work ?? current);
    });
  }
}
