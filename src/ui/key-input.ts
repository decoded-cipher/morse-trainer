import { Sidetone } from '../audio/sidetone';
import { type DecoderEvents, KeyingDecoder } from '../keying/decoder';
import { IambicKeyer, type IambicMode, type Paddle } from '../keying/iambic';
import { timingFor } from '../morse/timing';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { $ } from './dom';

export type KeyType = 'straight' | 'iambic';

export interface KeyOptions {
  keyType: KeyType;
  iambicMode: IambicMode;
  swapPaddles: boolean;
}

const OPTIONS_KEY = 'morse-trainer:key';
const DEFAULT_KEY_OPTIONS: KeyOptions = { keyType: 'straight', iambicMode: 'B', swapPaddles: false };

const DIT_KEYS = new Set(['BracketLeft', 'KeyZ', 'ArrowLeft', 'ControlLeft']);
const DAH_KEYS = new Set(['BracketRight', 'KeyX', 'ArrowRight', 'ControlRight']);

export const KEY_HELP = `Straight key: hold the <kbd>Space</kbd> bar, or press and hold the big key.
  Paddles: <kbd>Z</kbd>/<kbd>X</kbd>, <kbd>[</kbd>/<kbd>]</kbd>, <kbd>←</kbd>/<kbd>→</kbd> or the on-screen paddles.
  A USB keyer adapter that types these keys works too.`;

export interface KeyInput {
  readonly decoder: KeyingDecoder;
  settingsChanged(settings: Settings): void;
  setEnabled(enabled: boolean): void;
  destroy(): void;
}

/**
 * Key type controls, an on-screen key or paddles, keyboard keying, the
 * sidetone and the decoder, wired together. Used by Send and the exam.
 *
 * `controls` gets the key type, mode and swap selectors; `keyArea` gets the
 * big key or paddles.
 */
export function createKeyInput(
  controls: HTMLElement,
  keyArea: HTMLElement,
  settings: Settings,
  events: DecoderEvents & { onChange?: () => void },
): KeyInput {
  let options = loadJson(OPTIONS_KEY, DEFAULT_KEY_OPTIONS);
  let enabled = true;
  let straightDown = false;
  let timing = timingFor(settings.charWpm, settings.effectiveWpm);
  const sidetone = new Sidetone(settings.frequency, settings.volume);

  controls.innerHTML = `
    <label class="field">Key
      <select data-role="key-type">
        <option value="straight">Straight key</option>
        <option value="iambic">Iambic paddles</option>
      </select>
    </label>
    <label class="field" data-show="iambic">Mode
      <select data-role="iambic-mode">
        <option value="A">Iambic A</option>
        <option value="B">Iambic B</option>
      </select>
    </label>
    <label class="field check" data-show="iambic">
      <span><input type="checkbox" data-role="swap" /> Swap paddles</span>
    </label>
  `;
  keyArea.innerHTML = `
    <button type="button" class="key" data-role="straight-key" data-show="straight" aria-label="Morse key: press and hold">KEY</button>
    <div class="paddles" data-show="iambic">
      <button type="button" class="key paddle" data-paddle="left" aria-label="Left paddle">·</button>
      <button type="button" class="key paddle" data-paddle="right" aria-label="Right paddle">–</button>
    </div>
  `;
  keyArea.classList.add('key-area');

  const keyTypeSelect = $<HTMLSelectElement>(controls, '[data-role="key-type"]');
  const modeSelect = $<HTMLSelectElement>(controls, '[data-role="iambic-mode"]');
  const swapBox = $<HTMLInputElement>(controls, '[data-role="swap"]');
  const straightKey = $<HTMLButtonElement>(keyArea, '[data-role="straight-key"]');

  const decoder = new KeyingDecoder(timing, events);

  const keyDown = () => {
    sidetone.on();
    decoder.keyDown(performance.now());
    straightKey.classList.add('down');
    events.onChange?.();
  };
  const keyUp = () => {
    sidetone.off();
    decoder.keyUp(performance.now());
    straightKey.classList.remove('down');
    events.onChange?.();
  };

  const keyer = new IambicKeyer({ keyDown, keyUp }, timing.dit, options.iambicMode);

  const ticker = window.setInterval(() => {
    const before = decoder.pending;
    decoder.tick(performance.now());
    if (before !== decoder.pending) events.onChange?.();
  }, 20);

  const paddleFor = (side: 'left' | 'right'): Paddle => ((side === 'left') !== options.swapPaddles ? 'dit' : 'dah');

  const straightPress = (down: boolean) => {
    if (down === straightDown || (down && !enabled)) return;
    straightDown = down;
    if (down) keyDown();
    else keyUp();
  };
  const paddlePress = (side: 'left' | 'right', down: boolean) => {
    if (down && !enabled) return;
    keyer.press(paddleFor(side), down);
  };

  const apply = () => {
    saveJson(OPTIONS_KEY, options);
    keyTypeSelect.value = options.keyType;
    modeSelect.value = options.iambicMode;
    swapBox.checked = options.swapPaddles;
    keyer.mode = options.iambicMode;
    for (const element of [...controls.querySelectorAll<HTMLElement>('[data-show]'), ...keyArea.querySelectorAll<HTMLElement>('[data-show]')]) {
      element.hidden = element.dataset.show !== options.keyType;
    }
  };

  keyTypeSelect.addEventListener('change', () => {
    options = { ...options, keyType: keyTypeSelect.value as KeyType };
    keyer.stop();
    straightPress(false);
    apply();
    keyTypeSelect.blur();
  });
  modeSelect.addEventListener('change', () => {
    options = { ...options, iambicMode: modeSelect.value as IambicMode };
    apply();
    modeSelect.blur();
  });
  swapBox.addEventListener('change', () => {
    options = { ...options, swapPaddles: swapBox.checked };
    apply();
  });

  // Pointer input covers mouse, touch and pen. Capture keeps the key down if a finger slides off.
  const bindPointer = (element: HTMLElement, onDown: () => void, onUp: () => void) => {
    element.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      void sidetone.prepare();
      onDown();
    });
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    element.addEventListener('contextmenu', (event) => event.preventDefault());
  };
  bindPointer(straightKey, () => straightPress(true), () => straightPress(false));
  for (const paddle of keyArea.querySelectorAll<HTMLButtonElement>('[data-paddle]')) {
    const side = paddle.dataset.paddle as 'left' | 'right';
    bindPointer(
      paddle,
      () => {
        paddle.classList.add('down');
        paddlePress(side, true);
      },
      () => {
        paddle.classList.remove('down');
        paddlePress(side, false);
      },
    );
  }

  const onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.matches('input:not([type="checkbox"]), textarea') || event.altKey || event.metaKey) return;
    const down = event.type === 'keydown';
    if (options.keyType === 'straight' && event.code === 'Space') {
      event.preventDefault();
      if (down && event.repeat) return;
      if (down) void sidetone.prepare();
      straightPress(down);
      return;
    }
    if (options.keyType === 'iambic') {
      const side = DIT_KEYS.has(event.code) ? 'left' : DAH_KEYS.has(event.code) ? 'right' : undefined;
      if (!side) return;
      event.preventDefault();
      if (down && event.repeat) return;
      if (down) void sidetone.prepare();
      paddlePress(side, down);
    }
  };
  const onBlur = () => {
    straightPress(false);
    keyer.stop();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);

  apply();

  return {
    decoder,
    settingsChanged(next) {
      timing = timingFor(next.charWpm, next.effectiveWpm);
      decoder.setTiming(timing);
      keyer.setSpeed(timing.dit);
      sidetone.configure(next.frequency, next.volume);
    },
    setEnabled(next) {
      enabled = next;
      if (!next) onBlur();
      keyArea.classList.toggle('disabled', !next);
    },
    destroy() {
      window.clearInterval(ticker);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
      keyer.stop();
      sidetone.off();
    },
  };
}
