import { describe, expect, it } from 'vitest';
import { CHAR_TO_CODE } from '../morse/table';
import { seededRandom } from '../practice/generate';
import { COURSES, courseById, practiceUnit } from './courses';

describe('courses', () => {
  it('only teach characters that have a Morse code, without repeats', () => {
    for (const course of COURSES) {
      expect(new Set(course.items).size).toBe(course.items.length);
      for (const item of course.items) expect(CHAR_TO_CODE[item]).toBeDefined();
    }
  });

  it('covers every letter', () => {
    expect([...courseById('letters').items].sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  });
});

describe('practiceUnit', () => {
  it('always contains the target and only letters in play', () => {
    const course = courseById('letters');
    const playing = ['E', 'T', 'A', 'M'];
    const random = seededRandom(11);
    for (let i = 0; i < 200; i++) {
      const unit = practiceUnit(course, 'M', playing, random);
      expect(unit).toContain('M');
      for (const char of unit) expect(playing).toContain(char);
    }
  });

  it('uses real words when they fit', () => {
    const course = courseById('letters');
    const random = seededRandom(5);
    const units = Array.from({ length: 50 }, () => practiceUnit(course, 'T', ['E', 'T', 'A'], random).join(''));
    expect(units.some((unit) => ['EAT', 'TEA', 'ATE'].includes(unit))).toBe(true);
  });
});
