import { describe, expect, it } from 'vitest';
import { actionFor, bindKey, canBind, DEFAULT_KEYS, keyName, sanitizeKeys, unbindKey, usePair } from './keys';

describe('key bindings', () => {
  it('cleans stored bindings', () => {
    const keys = sanitizeKeys({ dit: ['KeyZ', 'KeyZ', 'Escape', 3], dah: ['KeyZ', 'KeyX'], straight: 'oops' });
    expect(keys).toEqual({ dit: ['KeyZ'], dah: ['KeyX'], straight: DEFAULT_KEYS.straight });
  });

  it('moves a key from one action to another', () => {
    const keys = bindKey(DEFAULT_KEYS, 'straight', 'KeyZ');
    expect(keys.dit).not.toContain('KeyZ');
    expect(keys.straight).toEqual(['Space', 'KeyZ']);
    expect(actionFor(keys, 'KeyZ')).toBe('straight');
  });

  it('refuses reserved keys', () => {
    expect(canBind('Escape')).toBe(false);
    expect(bindKey(DEFAULT_KEYS, 'dit', 'Tab')).toBe(DEFAULT_KEYS);
  });

  it('removes a key', () => {
    expect(unbindKey(DEFAULT_KEYS, 'Space').straight).toEqual([]);
  });

  it('uses a ready-made pair', () => {
    const keys = usePair({ dit: ['KeyQ'], dah: ['KeyW'], straight: ['KeyJ'] }, 'j-k');
    expect(keys).toEqual({ dit: ['KeyJ'], dah: ['KeyK'], straight: [] });
  });

  it('names keys', () => {
    expect(['KeyZ', 'Digit4', 'ArrowLeft', 'ControlRight', 'Period', 'F7'].map(keyName)).toEqual(['Z', '4', '←', 'Right Ctrl', '.', 'F7']);
  });
});
