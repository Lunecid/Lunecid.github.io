// The notes of the game version's growth picture (GrowthTube.astro) open under the pointer and on focus; growth-game.css
// does that alone. Escape puts an open note away until the pointer or the focus has left its quest (WCAG 2.2 SC 1.4.13).

export function initGrowthNotes(root: ParentNode = document): void {
  const quests = [...root.querySelectorAll<HTMLElement>('.grow-tube__quest')];
  if (quests.length === 0) return;
  const open = (quest: HTMLElement): boolean => quest.matches(':hover, :focus-visible');
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') for (const quest of quests) if (open(quest)) quest.setAttribute('data-hush', '');
  });
  for (const quest of quests) {
    const left = (): void => {
      if (!open(quest)) quest.removeAttribute('data-hush');
    };
    quest.addEventListener('pointerleave', left);
    quest.addEventListener('blur', left);
  }
}
