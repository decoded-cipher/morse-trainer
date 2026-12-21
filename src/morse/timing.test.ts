import { describe, expect, it } from 'vitest';
import { EXAM_WPM, ditMs, durationMs, timingFor, toSegments } from './timing';

describe('ditMs', () => {
  it('is 150 ms at the exam speed of 8 wpm', () => {
    expect(ditMs(EXAM_WPM)).toBe(150);
  });

  it('is 60 ms at 20 wpm', () => {
    expect(ditMs(20)).toBe(60);
  });
});

describe('timingFor', () => {
  it('uses gaps of 1, 3 and 7 dits at standard timing', () => {
    expect(timingFor(20)).toEqual({ dit: 60, dah: 180, elementGap: 60, charGap: 180, wordGap: 420 });
  });

  it('falls back to standard timing when effective speed is not slower', () => {
    expect(timingFor(15, 20)).toEqual(timingFor(15));
  });

  it('keeps character sounds fast and stretches gaps with Farnsworth', () => {
    const farnsworth = timingFor(18, 8);
    const standard = timingFor(18);
    expect(farnsworth.dit).toBe(standard.dit);
    expect(farnsworth.charGap).toBeGreaterThan(standard.charGap);
    expect(farnsworth.wordGap / farnsworth.charGap).toBeCloseTo(7 / 3);
  });

  it('rejects zero or negative speeds', () => {
    expect(() => timingFor(0)).toThrow(RangeError);
    expect(() => timingFor(18, -1)).toThrow(RangeError);
  });
});

describe('toSegments', () => {
  it('sends PARIS in exactly 50 dits, so one word takes a minute / wpm', () => {
    for (const wpm of [5, 8, 12, 20]) {
      expect(durationMs(toSegments('PARIS', timingFor(wpm)))).toBeCloseTo(60_000 / wpm);
    }
  });

  it('sends PARIS at the effective speed under Farnsworth timing', () => {
    expect(durationMs(toSegments('PARIS', timingFor(18, 8)))).toBeCloseTo(60_000 / 8);
  });

  it('lays out tone and gaps for a short word', () => {
    const t = timingFor(20);
    expect(toSegments('ET', t)).toEqual([
      { on: true, ms: t.dit },
      { on: false, ms: t.charGap },
      { on: true, ms: t.dah },
      { on: false, ms: t.wordGap },
    ]);
  });

  it('returns nothing for text with no Morse characters', () => {
    expect(toSegments('  #  ', timingFor(20))).toEqual([]);
  });
});
