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
  A real key works through a USB adapter that acts as a keyboard, a game controller (first two buttons) or a MIDI device
  (use <em>Connect MIDI</em>).`;

/** A side of the key: the straight key and the dit paddle are "left". */
type Side = 'left' | 'right';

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
    <button type="button" class="small-button" data-role="midi" title="Use a MIDI keyer adapter">Connect MIDI</button>
  `;
  keyArea.innerHTML = `
    <span class="lamp" aria-hidden="true"></span>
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
  const lamp = $<HTMLSpanElement>(keyArea, '.lamp');

  const decoder = new KeyingDecoder(timing, events);

  const keyDown = () => {
    sidetone.on();
    decoder.keyDown(performance.now());
    straightKey.classList.add('down');
    lamp.classList.add('on');
    events.onChange?.();
  };
  const keyUp = () => {
    sidetone.off();
    decoder.keyUp(performance.now());
    straightKey.classList.remove('down');
    lamp.classList.remove('on');
    events.onChange?.();
  };

  const keyer = new IambicKeyer({ keyDown, keyUp }, timing.dit, options.iambicMode);

  // Game controllers (and USB key adapters that act as one): first button is left, second is right.
  const padState: Record<Side, boolean> = { left: false, right: false };
  const pollGamepads = () => {
    if (!('getGamepads' in navigator)) return;
    const pressed: Record<Side, boolean> = { left: false, right: false };
    for (const pad of navigator.getGamepads()) {
      if (!pad) continue;
      if (pad.buttons[0]?.pressed) pressed.left = true;
      if (pad.buttons[1]?.pressed) pressed.right = true;
    }
    for (const side of ['left', 'right'] as const) {
      if (pressed[side] !== padState[side]) {
        padState[side] = pressed[side];
        press(side, pressed[side]);
      }
    }
  };

  const ticker = window.setInterval(() => {
    pollGamepads();
    const before = decoder.pending;
    decoder.tick(performance.now());
    if (before !== decoder.pending) events.onChange?.();
  }, 10);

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

  /** One entry point for every input: keyboard, touch, controller and MIDI. */
  function press(side: Side, down: boolean): void {
    if (options.keyType === 'straight') {
      if (side === 'left') straightPress(down);
    } else {
      paddlePress(side, down);
    }
  }

  // MIDI keyers: the first note seen is the left side (straight key or dit), any other note is the right.
  let midiAccess: MIDIAccess | undefined;
  let leftNote: number | undefined;
  const onMidi = (event: MIDIMessageEvent) => {
    const data = event.data;
    if (!data || data.length < 3) return;
    const kind = data[0] & 0xf0;
    const note = data[1];
    const velocity = data[2];
    if (kind !== 0x90 && kind !== 0x80) return;
    leftNote ??= note;
    void sidetone.prepare();
    press(note === leftNote ? 'left' : 'right', kind === 0x90 && velocity > 0);
  };
  const midiButton = $<HTMLButtonElement>(controls, '[data-role="midi"]');
  if (!('requestMIDIAccess' in navigator)) midiButton.hidden = true;
  midiButton.addEventListener('click', async () => {
    try {
      midiAccess = await navigator.requestMIDIAccess();
      const inputs = [...midiAccess.inputs.values()];
      for (const input of inputs) input.onmidimessage = onMidi;
      midiAccess.onstatechange = () => {
        for (const input of midiAccess?.inputs.values() ?? []) input.onmidimessage = onMidi;
      };
      midiButton.textContent = inputs.length ? `MIDI: ${inputs.length} connected` : 'MIDI: none found';
    } catch {
      midiButton.textContent = 'MIDI not allowed';
    }
  });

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
      for (const input of midiAccess?.inputs.values() ?? []) input.onmidimessage = null;
      keyer.stop();
      sidetone.off();
    },
  };
}
