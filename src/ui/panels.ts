/**
 * On narrow screens a section shows one panel at a time, with a small
 * switcher above, so the whole app fits on one screen without scrolling.
 * On wide screens the panels sit side by side and the switcher is hidden.
 */
export function setupPanels(root: HTMLElement): void {
  const screen = root.querySelector<HTMLElement>('.screen');
  const panels = [...(screen?.querySelectorAll<HTMLElement>(':scope > .panel') ?? [])];
  if (!screen || panels.length < 2) {
    panels[0]?.classList.add('active');
    return;
  }

  const switcher = document.createElement('div');
  switcher.className = 'panel-switch';
  switcher.setAttribute('role', 'tablist');
  switcher.innerHTML = panels
    .map((panel, i) => `<button type="button" role="tab" data-index="${i}">${panel.dataset.title ?? `Part ${i + 1}`}</button>`)
    .join('');
  screen.before(switcher);

  const select = (index: number) => {
    panels.forEach((panel, i) => panel.classList.toggle('active', i === index));
    switcher.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-selected', String(i === index)));
  };
  switcher.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-index]');
    if (button) select(Number(button.dataset.index));
  });
  select(0);
}
