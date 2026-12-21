import { describe, expect, it } from 'vitest';
import { LESSON_COUNT, lessonChars, lessonWeights, newChars } from './koch';

describe('Koch lessons', () => {
  it('starts with K and M', () => {
    expect(lessonChars(1)).toBe('KM');
    expect(newChars(1)).toBe('KM');
  });

  it('adds one character per lesson', () => {
    expect(lessonChars(2)).toBe('KMU');
    expect(newChars(2)).toBe('U');
  });

  it('ends with every character in the Koch order', () => {
    expect(lessonChars(LESSON_COUNT)).toHaveLength(LESSON_COUNT + 1);
    expect(lessonChars(LESSON_COUNT + 10)).toBe(lessonChars(LESSON_COUNT));
  });

  it('weights the newest character up', () => {
    expect(lessonWeights(3)).toEqual({ R: 2 });
  });
});
