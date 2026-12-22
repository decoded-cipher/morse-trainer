import { bindKey, canBind, DEFAULT_KEYS, getKeys, KEY_ACTIONS, KEY_PAIRS, type KeyAction, keyName, setKeys, unbindKey, usePair } from '../state/keys';
import { $, escapeHtml } from './dom';

/** Fires when the keying keys change, so hints and listeners can follow. */
export const KEYS_CHANGED = 'morse-keys-changed';

const kbd = (codes: string[], max = Infinity) =>
  codes.slice(0, max).map((code) => `<kbd>${escapeHtml(keyName(code))}</kbd>`).join(' ') + (codes.length > max ? ' …' : '') || '<em>none</em>';

/** "Dot . Z [ … · Dash - X ] …", for the hint under Learn's buttons. */
export function dotDashHint(): string {
  const keys = getKeys();
  return `Dot ${kbd(keys.dit, 3)} · Dash ${kbd(keys.dah, 3)} · change keys in Settings`;
}

/** How to key in Send and the exam, naming the keys in use. */
export function keyHelp(): string {
  const keys = getKeys();
  return `Straight key: hold ${kbd(keys.straight)} or press and hold the big key.
    Paddles: ${kbd(keys.dit)} for the left and ${kbd(keys.dah)} for the right, or the on-screen paddles.
    Change these keys in Settings. A real key works through a USB adapter that acts as a keyboard,
    a game controller (first two buttons) or a MIDI device (use <em>Connect MIDI</em>).`;
}

/**
 * Settings for which keyboard keys key Morse: a chip per key with a remove
 * button, "Add key" that waits for the next key press, ready-made pairs and a reset.
 */
export function mountKeysPanel(root: HTMLElement): void {
  let listening: KeyAction | undefined;

  root.innerHTML = `
    <div class="keys-panel">
      <label class="field">Quick pair for dot and dash
        <select data-role="pair">
          <option value="">Choose a pair…</option>
          ${KEY_PAIRS.map((pair) => `<option value="${pair.id}">${escapeHtml(pair.label)}</option>`).join('')}
        </select>
      </label>
      <div data-role="rows"></div>
      <p class="muted small">Tap <strong>+ Add</strong>, then press any key; Esc cancels. A key can only do one thing,
        so adding it here takes it away from anywhere else.
        <button type="button" class="link" data-role="reset-keys">Back to the usual keys</button></p>
    </div>
  `;
  const rows = $<HTMLDivElement>(root, '[data-role="rows"]');
  const pairSelect = $<HTMLSelectElement>(root, '[data-role="pair"]');

  const render = () => {
    const keys = getKeys();
    rows.innerHTML = KEY_ACTIONS.map(
      ({ action, label }) => `
      <div class="key-row">
        <span class="key-row-label">${label}</span>
        <div class="chips">
          ${keys[action]
            .map(
              (code) => `<span class="chip"><kbd>${escapeHtml(keyName(code))}</kbd>
                <button type="button" class="chip-remove" data-remove="${code}" aria-label="Remove ${escapeHtml(keyName(code))}">×</button></span>`,
            )
            .join('')}
          <button type="button" class="add-key${listening === action ? ' listening' : ''}" data-add="${action}">
            ${listening === action ? 'Press a key…' : '+ Add'}</button>
        </div>
      </div>`,
    ).join('');
  };

  const save = (next: typeof DEFAULT_KEYS) => {
    setKeys(next);
    render();
  };

  rows.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const remove = target.closest<HTMLButtonElement>('[data-remove]')?.dataset.remove;
    if (remove) save(unbindKey(getKeys(), remove));
    const add = target.closest<HTMLButtonElement>('[data-add]')?.dataset.add as KeyAction | undefined;
    if (add) {
      listening = listening === add ? undefined : add;
      render();
    }
  });

  // Runs before every other key listener, so the key press that sets a key doesn't also key Morse.
  window.addEventListener(
    'keydown',
    (event) => {
      if (!listening) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const action = listening;
      listening = undefined;
      if (event.code !== 'Escape' && canBind(event.code)) save(bindKey(getKeys(), action, event.code));
      else render();
    },
    true,
  );
  // Esc while waiting for a key cancels that, not the whole dialog.
  root.closest('dialog')?.addEventListener('cancel', (event) => {
    if (listening) event.preventDefault();
  });
  root.closest('dialog')?.addEventListener('close', () => {
    listening = undefined;
    render();
  });

  pairSelect.addEventListener('change', () => {
    if (!pairSelect.value) return;
    save(usePair(getKeys(), pairSelect.value));
    pairSelect.value = '';
  });
  $<HTMLButtonElement>(root, '[data-role="reset-keys"]').addEventListener('click', () => save(DEFAULT_KEYS));

  render();
}
