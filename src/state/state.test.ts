import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitize } from './settings';
import { recordRound, weakest, weightsFrom } from './stats';

describe('sanitize', () => {
  it('keeps the effective speed at or below the character speed', () => {
    expect(sanitize({ ...DEFAULT_SETTINGS, charWpm: 12, effectiveWpm: 20 }).effectiveWpm).toBe(12);
  });

  it('clamps values into range and replaces bad numbers', () => {
    const result = sanitize({ charWpm: 99, effectiveWpm: Number.NaN, frequency: 50, volume: 2 });
    expect(result).toEqual({ charWpm: 40, effectiveWpm: DEFAULT_SETTINGS.effectiveWpm, frequency: 400, volume: 1 });
  });
});

describe('character stats', () => {
  it('counts sent and missed characters', () => {
    const stats = recordRound(recordRound({}, ['A', 'B', 'A'], ['B']), ['B'], []);
    expect(stats).toEqual({ A: { sent: 2, missed: 0 }, B: { sent: 2, missed: 1 } });
  });

  it('weights characters by how often they are missed', () => {
    const weights = weightsFrom({ A: { sent: 4, missed: 0 }, B: { sent: 4, missed: 2 } });
    expect(weights).toEqual({ A: 1, B: 3 });
  });

  it('lists the weakest characters first', () => {
    const list = weakest({ A: { sent: 10, missed: 1 }, B: { sent: 4, missed: 2 }, C: { sent: 5, missed: 0 } });
    expect(list.map((entry) => entry.char)).toEqual(['B', 'A']);
  });
});
