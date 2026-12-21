import { KOCH_ORDER } from './charsets';

/** Score needed to move on to the next lesson. */
export const PASS_PERCENT = 90;

/** Lesson 1 has two characters (K and M); each lesson after adds one. */
export const LESSON_COUNT = KOCH_ORDER.length - 1;

export function lessonChars(lesson: number): string {
  const n = Math.min(Math.max(Math.floor(lesson), 1), LESSON_COUNT);
  return KOCH_ORDER.slice(0, n + 1);
}

/** The character a lesson introduces (both K and M for lesson 1). */
export function newChars(lesson: number): string {
  return lesson <= 1 ? KOCH_ORDER.slice(0, 2) : lessonChars(lesson).slice(-1);
}

/** Picking weights for a lesson: the newest character comes up twice as often. */
export function lessonWeights(lesson: number): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const char of newChars(lesson)) weights[char] = 2;
  return weights;
}
