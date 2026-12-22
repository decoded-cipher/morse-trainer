import { loadJson, saveJson } from './storage';

/**
 * Which keyboard keys key Morse. Keys are stored as KeyboardEvent.code values
 * (the physical key), so they work the same whatever the keyboard layout.
 *
 * - dit: the dot in Learn, and the left paddle in Send and the exam
 * - dah: the dash in Learn, and the right paddle
 * - straight: the straight key in Send and the exam
 */
export type KeyAction = 'dit' | 'dah' | 'straight';

export type KeyBindings = Record<KeyAction, string[]>;

export const KEY_ACTIONS: readonly { action: KeyAction; label: string }[] = [
  { action: 'dit', label: 'Dot · left paddle' },
  { action: 'dah', label: 'Dash · right paddle' },
  { action: 'straight', label: 'Straight key' },
];

export const DEFAULT_KEYS: KeyBindings = {
  dit: ['Period', 'KeyZ', 'BracketLeft', 'ArrowLeft', 'ControlLeft'],
  dah: ['Minus', 'KeyX', 'BracketRight', 'ArrowRight', 'ControlRight'],
  straight: ['Space'],
};

/** Ready-made dot and dash pairs. */
export const KEY_PAIRS: readonly { id: string; label: string; dit: string; dah: string }[] = [
  { id: 'dot-minus', label: '. and -', dit: 'Period', dah: 'Minus' },
  { id: 'z-x', label: 'Z and X', dit: 'KeyZ', dah: 'KeyX' },
  { id: 'arrows', label: '← and →', dit: 'ArrowLeft', dah: 'ArrowRight' },
  { id: 'brackets', label: '[ and ]', dit: 'BracketLeft', dah: 'BracketRight' },
  { id: 'ctrl', label: 'Left and right Ctrl', dit: 'ControlLeft', dah: 'ControlRight' },
  { id: 'j-k', label: 'J and K', dit: 'KeyJ', dah: 'KeyK' },
  { id: 'a-s', label: 'A and S', dit: 'KeyA', dah: 'KeyS' },
];

/** Keys that can't be used for keying: they move focus, close things or belong to the browser. */
const RESERVED = new Set(['Escape', 'Tab', 'Enter', 'NumpadEnter', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F5', 'F11', 'F12']);

export function canBind(code: string): boolean {
  return Boolean(code) && !RESERVED.has(code);
}

const STORAGE_KEY = 'morse-trainer:keys';

/** Cleans stored bindings: known actions only, no reserved or repeated keys, each key used once. */
export function sanitizeKeys(raw: Partial<Record<string, unknown>>): KeyBindings {
  const seen = new Set<string>();
  const result = { dit: [], dah: [], straight: [] } as KeyBindings;
  for (const { action } of KEY_ACTIONS) {
    const list = Array.isArray(raw[action]) ? (raw[action] as unknown[]) : DEFAULT_KEYS[action];
    for (const code of list) {
      if (typeof code !== 'string' || !canBind(code) || seen.has(code)) continue;
      seen.add(code);
      result[action].push(code);
    }
  }
  return result;
}

/** Adds a key to an action, taking it away from any other action first. */
export function bindKey(keys: KeyBindings, action: KeyAction, code: string): KeyBindings {
  if (!canBind(code)) return keys;
  const next = unbindKey(keys, code);
  return { ...next, [action]: [...next[action], code] };
}

export function unbindKey(keys: KeyBindings, code: string): KeyBindings {
  return {
    dit: keys.dit.filter((key) => key !== code),
    dah: keys.dah.filter((key) => key !== code),
    straight: keys.straight.filter((key) => key !== code),
  };
}

/** Uses one ready-made pair for dot and dash, keeping the straight key as it is. */
export function usePair(keys: KeyBindings, pairId: string): KeyBindings {
  const pair = KEY_PAIRS.find((candidate) => candidate.id === pairId);
  if (!pair) return keys;
  const straight = keys.straight.filter((key) => key !== pair.dit && key !== pair.dah);
  return { dit: [pair.dit], dah: [pair.dah], straight };
}

export function actionFor(keys: KeyBindings, code: string): KeyAction | undefined {
  return KEY_ACTIONS.find(({ action }) => keys[action].includes(code))?.action;
}

const NAMES: Record<string, string> = {
  Space: 'Space',
  Period: '.',
  Comma: ',',
  Minus: '-',
  Equal: '=',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ControlLeft: 'Left Ctrl',
  ControlRight: 'Right Ctrl',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  AltLeft: 'Left Alt',
  AltRight: 'Right Alt',
  NumpadDecimal: 'Num .',
  NumpadSubtract: 'Num -',
  NumpadAdd: 'Num +',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  Backspace: 'Backspace',
  CapsLock: 'Caps Lock',
};

/** A short name for a key code, for buttons and hints. */
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `Num ${code.slice(6)}`;
  return code;
}

let current = sanitizeKeys(loadJson<Partial<KeyBindings>>(STORAGE_KEY, DEFAULT_KEYS));

/** The bindings in use, shared by every screen. */
export function getKeys(): KeyBindings {
  return current;
}

export function setKeys(next: KeyBindings): void {
  current = sanitizeKeys(next);
  saveJson(STORAGE_KEY, current);
  window.dispatchEvent(new CustomEvent('morse-keys-changed'));
}
