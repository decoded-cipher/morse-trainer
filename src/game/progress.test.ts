import { describe, expect, it } from 'vitest';
import { seededRandom } from '../practice/generate';
import { CONSECUTIVE, LEARNED, MAX_SCORE, Progress, START_COUNT } from './progress';

const LETTERS = ['E', 'T', 'A', 'I', 'M', 'S'];

describe('Progress', () => {
  it('starts with three items in play', () => {
    expect(new Progress(LETTERS).playing).toEqual(LETTERS.slice(0, START_COUNT));
  });

  it('learns an item after enough right answers', () => {
    const progress = new Progress(LETTERS);
    expect(progress.record('E', true).learned).toBe(false);
    expect(progress.record('E', true).learned).toBe(LEARNED === 2);
    expect(progress.isLearned('E')).toBe(true);
  });

  it('keeps scores within bounds', () => {
    const progress = new Progress(LETTERS);
    for (let i = 0; i < 10; i++) progress.record('E', true);
    for (let i = 0; i < 20; i++) progress.record('T', false);
    expect(progress.score('E')).toBe(MAX_SCORE);
    expect(progress.score('T')).toBe(-MAX_SCORE);
  });

  it('adds the next item once the newest is learned and the streak is long enough', () => {
    const progress = new Progress(LETTERS);
    progress.record('A', true);
    const outcome = progress.record('A', true);
    expect(outcome.added).toBeUndefined();
    expect(progress.state.streak).toBeLessThan(CONSECUTIVE);
    expect(progress.record('E', true).added).toBe('I');
    expect(progress.playing).toEqual(['E', 'T', 'A', 'I']);
  });

  it('does not add while the newest item is unlearned', () => {
    const progress = new Progress(LETTERS);
    for (let i = 0; i < 6; i++) progress.record('E', true);
    expect(progress.state.inPlay).toBe(START_COUNT);
  });

  it('a wrong answer resets the streak', () => {
    const progress = new Progress(LETTERS);
    progress.record('E', true);
    progress.record('E', false);
    expect(progress.state.streak).toBe(0);
  });

  it('picks only items in play and avoids an immediate repeat', () => {
    const progress = new Progress(LETTERS);
    const random = seededRandom(2);
    for (let i = 0; i < 100; i++) {
      const item = progress.pick(random, 'E');
      expect(['T', 'A']).toContain(item);
    }
  });

  it('restores saved state', () => {
    const progress = new Progress(LETTERS, { scores: { E: 3 }, inPlay: 5, streak: 1 });
    expect(progress.playing).toHaveLength(5);
    expect(progress.isLearned('E')).toBe(true);
  });
});
