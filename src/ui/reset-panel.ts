import { clearStored, RESETS, type ResetId } from '../state/reset';
import { $ } from './dom';

const CONFIRM_MS = 4000;

/**
 * Buttons that wipe saved progress. Each needs a second tap within a few
 * seconds, so nothing is lost by a slip. `onReset` lets the app redraw.
 */
export function mountResetPanel(root: HTMLElement, onReset: (id: ResetId) => void): void {
  root.innerHTML = `
    <div class="reset-panel">
      <p class="muted small">Saved in this browser only. Cleared progress can't be brought back.</p>
      ${(Object.keys(RESETS) as ResetId[])
        .map(
          (id) => `<div class="reset-row${id === 'all' ? ' danger' : ''}">
            <span>${RESETS[id].label}</span>
            <button type="button" data-reset="${id}">${id === 'all' ? 'Wipe all' : 'Clear'}</button>
          </div>`,
        )
        .join('')}
    </div>
  `;

  const armed = new Map<HTMLButtonElement, number>();
  const disarm = (button: HTMLButtonElement) => {
    window.clearTimeout(armed.get(button));
    armed.delete(button);
    button.classList.remove('armed');
    button.textContent = button.dataset.reset === 'all' ? 'Wipe all' : 'Clear';
  };

  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-reset]');
    if (!button) return;
    const id = button.dataset.reset as ResetId;
    if (!armed.has(button)) {
      button.classList.add('armed');
      button.textContent = 'Tap again to confirm';
      armed.set(button, window.setTimeout(() => disarm(button), CONFIRM_MS));
      return;
    }
    disarm(button);
    clearStored(id);
    const row = button.closest('.reset-row');
    if (row) {
      row.classList.add('done');
      $<HTMLSpanElement>(row, 'span').dataset.done = 'Cleared';
      window.setTimeout(() => row.classList.remove('done'), 1600);
    }
    onReset(id);
  });
}
