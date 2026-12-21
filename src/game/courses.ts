import type { Random } from '../practice/generate';

export interface Course {
  id: string;
  label: string;
  /** In the order they are introduced: simplest and most common first. */
  items: string[];
  /** Short practice "words" made only of letters in play, or undefined for single items. */
  words?: readonly string[];
}

/** Everyday and radio words, used once all their letters are in play. */
const WORDS = [
  'EAT', 'TEA', 'ATE', 'TIE', 'MAT', 'MET', 'TEAM', 'MATE', 'MEAT', 'AIM', 'SIT', 'SAT', 'SEA', 'SET', 'MISS', 'MIST',
  'TOE', 'HOT', 'HAT', 'HIT', 'HIM', 'HIS', 'SHE', 'THE', 'THIS', 'THAT', 'HOME', 'SHOE', 'HOST', 'MOST', 'SON', 'NOT',
  'NOTE', 'TONE', 'ONE', 'MAN', 'MEN', 'TEN', 'NET', 'NAME', 'CAT', 'CAN', 'ICE', 'NICE', 'ONCE', 'CHAT', 'RAN', 'RAT',
  'STAR', 'RAIN', 'RADIO', 'READ', 'RED', 'ROAD', 'DOOR', 'CARD', 'TRAIN', 'SUN', 'RUN', 'TUNE', 'SOUND', 'KIT', 'KEY',
  'KNOT', 'LOOK', 'LINK', 'LOST', 'FAN', 'FIRE', 'LEFT', 'BAND', 'BEAM', 'BEST', 'PAPER', 'POWER', 'GOOD', 'SIGNAL',
  'JOB', 'VERY', 'WAVE', 'QUIZ', 'WATT', 'BOX', 'YES', 'ZERO', 'COPY', 'CALL', 'TEST', 'MODE', 'CODE', 'MORSE', 'HAM',
  'ANTENNA', 'TONE', 'DIAL', 'FADE', 'NOISE', 'LOG', 'MIKE', 'SKIP', 'NEWS', 'WIRE', 'POLE', 'MAST', 'GAIN', 'BUG',
];

export const COURSES: readonly Course[] = [
  { id: 'letters', label: 'Letters', items: [...'ETAIMSOHNCRDUKLFBPGJVQWXYZ'], words: WORDS },
  { id: 'figures', label: 'Figures', items: [...'1234567890'] },
  { id: 'punctuation', label: 'Exam punctuation', items: ['.', ',', '?', '-', '=', ';', '/'] },
];

export function courseById(id: string): Course {
  return COURSES.find((course) => course.id === id) ?? COURSES[0];
}

/**
 * Something to practise that contains `target` and uses only items in play:
 * a real word when one fits, otherwise a short group around the target.
 */
export function practiceUnit(course: Course, target: string, playing: readonly string[], random: Random): string[] {
  const allowed = new Set(playing);
  if (course.words) {
    const fits = course.words.filter((word) => word.length <= 6 && word.includes(target) && [...word].every((char) => allowed.has(char)));
    if (fits.length > 0 && random() < 0.75) return [...fits[Math.floor(random() * fits.length)]];
  }
  if (course.id === 'punctuation') return [target];
  const length = 1 + Math.floor(random() * 3);
  const unit = Array.from({ length }, () => playing[Math.floor(random() * playing.length)]);
  unit[Math.floor(random() * length)] = target;
  return unit;
}
