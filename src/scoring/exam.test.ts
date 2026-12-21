import { describe, expect, it } from 'vitest';
import { durationMs, timingFor, toSegments } from '../morse/timing';
import { compare } from './compare';
import { charStartTimes, errorTimes, judge, longestCleanStretch, textDuration } from './exam';

const timing = timingFor(8);

describe('charStartTimes', () => {
  it('gives one time per character, spaces included', () => {
    const times = charStartTimes('AB C', timing);
    expect(times).toHaveLength(4);
    expect(times[0]).toBe(0);
    // A = .- : dit + gap + dah, then a character gap
    expect(times[1]).toBeCloseTo(timing.dit + timing.elementGap + timing.dah + timing.charGap);
  });

  it('matches the playback length', () => {
    const text = 'CQ DE VU2ABC';
    const played = durationMs(toSegments(text, timing)) - timing.wordGap;
    expect(textDuration(text, timing)).toBeCloseTo(played);
  });
});

describe('errorTimes', () => {
  it('places each receiving error at the sent character it belongs to', () => {
    const times = charStartTimes('ABC DEF', timing);
    const result = compare('ABC DEF', 'ABX DEF');
    expect(errorTimes(result, times, 'sent')).toEqual([times[2]]);
  });

  it('places a sending error at the decoded character', () => {
    const decodedTimes = [0, 100, 200, 300];
    const result = compare('ABCD', 'ABXD');
    expect(errorTimes(result, decodedTimes, 'copied')).toEqual([200]);
  });
});

describe('longestCleanStretch', () => {
  it('finds the biggest gap between errors', () => {
    expect(longestCleanStretch([10_000, 90_000], 0, 300_000)).toBe(210_000);
    expect(longestCleanStretch([], 0, 50_000)).toBe(50_000);
  });
});

describe('judge', () => {
  it('passes with 5 errors or fewer', () => {
    expect(judge(5, 0).passed).toBe(true);
  });

  it('passes with more errors if there was a clean minute', () => {
    expect(judge(9, 61_000).passed).toBe(true);
  });

  it('fails with too many errors and no clean minute', () => {
    expect(judge(6, 59_000).passed).toBe(false);
  });

  it('fails a sending test below 8 wpm', () => {
    expect(judge(0, 300_000, 6.5).passed).toBe(false);
  });
});
