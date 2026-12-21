import { codeFor, tokenize } from '../morse/codec';
import type { Timing } from '../morse/timing';
import type { Comparison } from './compare';

/** ASOC pass rule: at most this many errors... */
export const MAX_ERRORS = 5;
/** ...or this long copied (or sent) without a single error. */
export const CLEAN_STRETCH_MS = 60_000;
/** The exam speed floor for sending. */
export const MIN_SEND_WPM = 8;

/**
 * When each character of the text starts, in ms from the first tone,
 * one entry per character of the normalized text (spaces included).
 */
export function charStartTimes(text: string, timing: Timing): number[] {
  const times: number[] = [];
  let t = 0;
  const words = tokenize(text);
  words.forEach((word, w) => {
    if (w > 0) {
      times.push(t); // the space
      t += timing.wordGap;
    }
    word.forEach((token, c) => {
      if (c > 0) t += timing.charGap;
      times.push(t);
      const code = codeFor(token) ?? '';
      for (const element of code) t += element === '.' ? timing.dit : timing.dah;
      t += timing.elementGap * Math.max(code.length - 1, 0);
    });
  });
  return times;
}

/** Total sending time of the text, in ms. */
export function textDuration(text: string, timing: Timing): number {
  const times = charStartTimes(text, timing);
  const last = tokenize(text).flat().at(-1);
  if (times.length === 0 || !last) return 0;
  const code = codeFor(last) ?? '';
  let tail = timing.elementGap * Math.max(code.length - 1, 0);
  for (const element of code) tail += element === '.' ? timing.dit : timing.dah;
  return times[times.length - 1] + tail;
}

/**
 * When each error happened. `times` holds a time for every character on one
 * side of the comparison: the sent text when receiving, the decoded text
 * when sending.
 */
export function errorTimes(comparison: Comparison, times: number[], side: 'sent' | 'copied'): number[] {
  const result: number[] = [];
  let index = 0;
  const timeAt = (i: number) => times[Math.min(i, times.length - 1)] ?? 0;
  for (const mark of comparison.marks) {
    const hasChar = side === 'sent' ? mark.kind !== 'extra' : mark.kind !== 'missed';
    const char = side === 'sent' ? mark.sent : mark.copied;
    const isSpace = (mark.sent || mark.copied) === ' ';
    if (mark.kind !== 'correct' && !isSpace) result.push(timeAt(index));
    if (hasChar && char !== '') index++;
  }
  return result.sort((a, b) => a - b);
}

/** The longest stretch with no error, in ms, between start and end. */
export function longestCleanStretch(errors: number[], start: number, end: number): number {
  const points = [start, ...errors.filter((t) => t >= start && t <= end), end];
  let longest = 0;
  for (let i = 1; i < points.length; i++) longest = Math.max(longest, points[i] - points[i - 1]);
  return longest;
}

export interface Verdict {
  passed: boolean;
  /** Why, in plain words. */
  reason: string;
}

export function judge(errors: number, cleanMs: number, wpm?: number): Verdict {
  if (wpm !== undefined && wpm < MIN_SEND_WPM - 0.25) {
    return { passed: false, reason: `Too slow: ${wpm.toFixed(1)} wpm, the minimum is ${MIN_SEND_WPM}.` };
  }
  if (errors <= MAX_ERRORS) return { passed: true, reason: `${errors} error${errors === 1 ? '' : 's'}, within the limit of ${MAX_ERRORS}.` };
  if (cleanMs >= CLEAN_STRETCH_MS) {
    return { passed: true, reason: `${errors} errors, but you had a full error-free minute (${Math.floor(cleanMs / 1000)} s).` };
  }
  return {
    passed: false,
    reason: `${errors} errors (limit ${MAX_ERRORS}), and your longest error-free stretch was ${Math.floor(cleanMs / 1000)} s (need 60 s).`,
  };
}
