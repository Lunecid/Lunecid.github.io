// The sheets of a paper's abstract (src/components/research/PageTurner.astro): the button at their foot turns the upper one
// away and lays it back. The turn itself is a CSS transition on data-at, so a press in the middle of it runs back from
// where the sheet is; data-turning keeps both sheets visible until it has ended. The new page is read from its top.

function initPageTurn(pile: HTMLElement): void {
  const upper = pile.querySelector<HTMLElement>('[data-sheet]');
  const button = pile.querySelector<HTMLButtonElement>('[data-turn-go]');
  const number = pile.querySelector<HTMLElement>('[data-turn-number]');
  const name = pile.querySelector<HTMLElement>('[data-turn-name]');
  if (!upper || !button || !number || !name) return;
  const names = (name.dataset.names ?? '').split('|');
  let turn = 0;
  button.addEventListener('click', () => {
    const at = pile.dataset.at === '2' ? 1 : 2;
    const mine = ++turn;
    if (pile.getBoundingClientRect().top < parseFloat(getComputedStyle(pile).scrollMarginTop)) pile.scrollIntoView({ block: 'start', behavior: 'instant' });
    const { top, bottom } = pile.getBoundingClientRect();
    pile.style.setProperty('--eye', `${Math.round((Math.max(top, 0) + Math.min(bottom, window.innerHeight)) / 2 - top)}px`);
    pile.dataset.turning = '';
    pile.dataset.at = String(at);
    button.classList.toggle('btn--fill', at === 1);
    button.classList.toggle('btn--line', at === 2);
    number.textContent = String(at);
    name.textContent = names[at - 1] ?? '';
    void Promise.allSettled(upper.getAnimations().map((move) => move.finished)).then(() => {
      if (mine === turn) delete pile.dataset.turning;
    });
  });
}

export function initPageTurns(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-turn]').forEach(initPageTurn);
}
