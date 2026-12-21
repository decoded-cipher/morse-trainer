import { codeFor, tokenize } from './codec';

/**
 * Morse timing in milliseconds.
 *
 * Speed is measured with the word PARIS, which is 50 dit-lengths long
 * including the gap after it. So at W words per minute one dit lasts
 * 1200 / W ms: 150 ms at the exam's 8 wpm.
 *
 * Farnsworth timing sends each character at a faster "character speed" but
 * stretches the gaps between characters and words so that the overall
 * "effective speed" is slower. You learn the sound of each character as a
 * whole, instead of counting dots.
 */
export interface Timing {
  dit: number;
  dah: number;
  /** Silence between the dits and dahs inside one character. */
  elementGap: number;
  /** Silence between characters. */
  charGap: number;
  /** Silence between words. */
  wordGap: number;
}

export const EXAM_WPM = 8;

/** Length of one dit, in ms, at a given speed in words per minute. */
export function ditMs(wpm: number): number {
  return 1200 / wpm;
}

/**
 * Timing for a character speed and an effective (overall) speed, using the
 * ARRL Farnsworth formula. With no effective speed, or one at or above the
 * character speed, this is standard timing: gaps of 1, 3 and 7 dits.
 */
export function timingFor(charWpm: number, effectiveWpm: number = charWpm): Timing {
  if (!(charWpm > 0) || !(effectiveWpm > 0)) throw new RangeError('Speeds must be above 0 wpm');

  const dit = ditMs(charWpm);
  const timing: Timing = { dit, dah: 3 * dit, elementGap: dit, charGap: 3 * dit, wordGap: 7 * dit };
  if (effectiveWpm >= charWpm) return timing;

  // Total extra delay spread over the 19 gap-units in PARIS (4 char gaps x 3 + 1 word gap x 7).
  const totalDelaySeconds = (60 * charWpm - 37.2 * effectiveWpm) / (charWpm * effectiveWpm);
  const unitMs = (totalDelaySeconds * 1000) / 19;
  return { ...timing, charGap: 3 * unitMs, wordGap: 7 * unitMs };
}

/** One stretch of tone (on) or silence (off). */
export interface Segment {
  on: boolean;
  ms: number;
}

/**
 * Turns text into tone and silence segments, ready for audio or a timing
 * display. Ends with a word gap, so repeated words keep their spacing.
 */
export function toSegments(text: string, timing: Timing): Segment[] {
  const segments: Segment[] = [];
  const words = tokenize(text);

  for (const word of words) {
    word.forEach((token, tokenIndex) => {
      const code = codeFor(token) ?? '';
      [...code].forEach((element, elementIndex) => {
        segments.push({ on: true, ms: element === '.' ? timing.dit : timing.dah });
        if (elementIndex < code.length - 1) segments.push({ on: false, ms: timing.elementGap });
      });
      if (tokenIndex < word.length - 1) segments.push({ on: false, ms: timing.charGap });
    });
    segments.push({ on: false, ms: timing.wordGap });
  }

  return segments;
}

/** Total length of a list of segments, in ms. */
export function durationMs(segments: Segment[]): number {
  return segments.reduce((total, segment) => total + segment.ms, 0);
}
