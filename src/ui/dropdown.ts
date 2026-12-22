/**
 * Styled dropdowns in place of the browser's native select boxes.
 *
 * Each <select> stays in the page, hidden, as the source of truth: the
 * app's code keeps reading `select.value` and listening for `change`. A
 * button and a pop-up list are drawn on top of it, and stay in step when
 * the value changes either way.
 */

const ENHANCED = 'dropdownEnhanced';

let openMenu: { close: () => void } | undefined;

function enhance(select: HTMLSelectElement): void {
  if (select.dataset[ENHANCED]) return;
  select.dataset[ENHANCED] = 'true';

  const wrapper = document.createElement('span');
  wrapper.className = 'dropdown';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dropdown-button';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  const ariaLabel = select.getAttribute('aria-label');
  if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
  button.innerHTML = '<span class="dropdown-value"></span><span class="dropdown-chevron" aria-hidden="true"></span>';
  const valueText = button.querySelector<HTMLSpanElement>('.dropdown-value')!;

  const menu = document.createElement('div');
  menu.className = 'dropdown-menu';
  menu.setAttribute('role', 'listbox');
  menu.hidden = true;

  // The button goes first so a surrounding <label> activates it.
  select.before(wrapper);
  wrapper.append(button, select, menu);
  select.classList.add('dropdown-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');

  let active = -1;
  const options = () => [...select.options];
  const items = () => [...menu.querySelectorAll<HTMLDivElement>('[role="option"]')];

  const sync = () => {
    valueText.textContent = select.selectedOptions[0]?.textContent ?? '';
    for (const item of items()) item.setAttribute('aria-selected', String(item.dataset.value === select.value));
  };

  const build = () => {
    menu.innerHTML = '';
    options().forEach((option, index) => {
      const item = document.createElement('div');
      item.setAttribute('role', 'option');
      item.className = 'dropdown-item';
      item.dataset.value = option.value;
      item.dataset.index = String(index);
      item.textContent = option.textContent;
      if (option.disabled) item.setAttribute('aria-disabled', 'true');
      menu.append(item);
    });
    sync();
  };

  // Keep the label right when code sets select.value directly.
  const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!;
  Object.defineProperty(select, 'value', {
    configurable: true,
    get: () => proto.get!.call(select),
    set: (next: string) => {
      proto.set!.call(select, next);
      sync();
    },
  });

  const highlight = (index: number) => {
    const list = items();
    if (list.length === 0) return;
    active = (index + list.length) % list.length;
    list.forEach((item, i) => item.classList.toggle('active', i === active));
    list[active].scrollIntoView({ block: 'nearest' });
  };

  const place = () => {
    const rect = button.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 8;
    const above = rect.top - 8;
    const height = Math.min(menu.scrollHeight, 320);
    menu.style.minWidth = `${rect.width}px`;
    menu.style.left = `${Math.min(rect.left, window.innerWidth - Math.max(rect.width, menu.offsetWidth) - 8)}px`;
    if (below >= height || below >= above) {
      menu.style.top = `${rect.bottom + 4}px`;
      menu.style.bottom = '';
      menu.style.maxHeight = `${Math.max(below, 120)}px`;
    } else {
      menu.style.top = '';
      menu.style.bottom = `${window.innerHeight - rect.top + 4}px`;
      menu.style.maxHeight = `${above}px`;
    }
  };

  const close = (focus = true) => {
    if (menu.hidden) return;
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    wrapper.classList.remove('open');
    if (openMenu?.close === close) openMenu = undefined;
    if (focus) button.focus();
  };

  const open = () => {
    openMenu?.close();
    build();
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    wrapper.classList.add('open');
    place();
    highlight(Math.max(select.selectedIndex, 0));
    openMenu = { close: () => close(false) };
  };

  const choose = (index: number) => {
    const option = options()[index];
    if (!option || option.disabled) return;
    const changed = select.value !== option.value;
    select.value = option.value;
    close();
    if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  button.addEventListener('click', () => (menu.hidden ? open() : close()));
  menu.addEventListener('pointerdown', (event) => event.preventDefault());
  menu.addEventListener('click', (event) => {
    const item = (event.target as HTMLElement).closest<HTMLDivElement>('[role="option"]');
    if (item) choose(Number(item.dataset.index));
  });
  menu.addEventListener('pointermove', (event) => {
    const item = (event.target as HTMLElement).closest<HTMLDivElement>('[role="option"]');
    if (item) highlight(Number(item.dataset.index));
  });

  button.addEventListener('keydown', (event) => {
    // Keep keys away from the app's own keyboard shortcuts (keying, answers).
    event.stopPropagation();
    const isOpen = !menu.hidden;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!isOpen) open();
        else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
        break;
      case 'Home':
      case 'End':
        if (isOpen) {
          event.preventDefault();
          highlight(event.key === 'Home' ? 0 : items().length - 1);
        }
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (isOpen) choose(active);
        else open();
        break;
      case 'Escape':
      case 'Tab':
        if (isOpen) {
          if (event.key === 'Escape') event.preventDefault();
          close(event.key === 'Escape');
        }
        break;
      default:
        // Type a letter to jump to the next option starting with it.
        if (isOpen && event.key.length === 1) {
          const list = options();
          const letter = event.key.toLowerCase();
          for (let step = 1; step <= list.length; step++) {
            const index = (active + step) % list.length;
            if (list[index].textContent?.trim().toLowerCase().startsWith(letter)) {
              highlight(index);
              break;
            }
          }
        }
    }
  });
  button.addEventListener('keyup', (event) => event.stopPropagation());

  select.addEventListener('change', sync);
  build();
}

/** Enhances every select under root now, and any added later. */
export function enhanceSelects(root: HTMLElement): void {
  root.querySelectorAll('select').forEach(enhance);
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLSelectElement) enhance(node);
        else if (node instanceof HTMLElement) node.querySelectorAll('select').forEach(enhance);
      }
    }
  }).observe(root, { childList: true, subtree: true });

  document.addEventListener('pointerdown', (event) => {
    if (openMenu && !(event.target as HTMLElement).closest('.dropdown')) openMenu.close();
  });
  window.addEventListener('resize', () => openMenu?.close());
  root.addEventListener('scroll', () => openMenu?.close(), true);
}
