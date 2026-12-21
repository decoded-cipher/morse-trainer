import { describe, expect, it } from 'vitest';
import { CHAR_TO_CODE } from '../morse/table';
import { CHAR_SETS, KOCH_ORDER } from './charsets';
import { pickChar, randomGroups, seededRandom } from './generate';

describe('character sets', () => {
  it('only contain characters that have a Morse code', () => {
    for (const set of CHAR_SETS) for (const char of set.chars) expect(CHAR_TO_CODE[char]).toBeDefined();
    for (const char of KOCH_ORDER) expect(CHAR_TO_CODE[char]).toBeDefined();
  });

  it('Koch order has no repeats', () => {
    expect(new Set(KOCH_ORDER).size).toBe(KOCH_ORDER.length);
  });
});

describe('pickChar', () => {
  it('only picks from the given characters', () => {
    const random = seededRandom(1);
    for (let i = 0; i < 200; i++) expect('KM').toContain(pickChar('KM', random));
  });

  it('picks weighted characters more often', () => {
    const random = seededRandom(7);
    let heavy = 0;
    for (let i = 0; i < 2000; i++) if (pickChar('AB', random, { A: 9 }) === 'A') heavy++;
    expect(heavy / 2000).toBeGreaterThan(0.85);
  });

  it('never picks a character with zero weight', () => {
    const random = seededRandom(3);
    for (let i = 0; i < 200; i++) expect(pickChar('AB', random, { B: 0 })).toBe('A');
  });

  it('rejects an empty set', () => {
    expect(() => pickChar('')).toThrow(RangeError);
  });
});

describe('randomGroups', () => {
  it('makes the requested number of groups of the requested size', () => {
    const text = randomGroups('ABC', { count: 4, size: 5, random: seededRandom(2) });
    const groups = text.split(' ');
    expect(groups).toHaveLength(4);
    for (const group of groups) expect(group).toMatch(/^[ABC]{5}$/);
  });

  it('is repeatable with the same seed', () => {
    const a = randomGroups('ABCDEFG', { count: 3, size: 5, random: seededRandom(42) });
    const b = randomGroups('ABCDEFG', { count: 3, size: 5, random: seededRandom(42) });
    expect(a).toBe(b);
  });
});
