import { describe, expect, it } from 'vitest';
import { nextElement } from './iambic';

const none = { dit: false, dah: false };

describe('nextElement', () => {
  it('repeats the held paddle', () => {
    expect(nextElement({ dit: true, dah: false }, none, 'dit')).toBe('dit');
    expect(nextElement({ dit: false, dah: true }, none, 'dah')).toBe('dah');
  });

  it('alternates while both paddles are squeezed', () => {
    const both = { dit: true, dah: true };
    expect(nextElement(both, none, undefined)).toBe('dit');
    expect(nextElement(both, none, 'dit')).toBe('dah');
    expect(nextElement(both, none, 'dah')).toBe('dit');
  });

  it('sends a remembered tap of the other paddle', () => {
    expect(nextElement({ dit: true, dah: false }, { dit: false, dah: true }, 'dit')).toBe('dah');
  });

  it('stops when nothing is pressed or remembered', () => {
    expect(nextElement(none, none, 'dah')).toBeUndefined();
  });
});
