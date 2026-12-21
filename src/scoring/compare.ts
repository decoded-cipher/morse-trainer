/**
 * Compares what was sent with what you copied, character by character.
 *
 * Uses edit distance, so one missed character counts as one error instead
 * of shifting everything after it out of line.
 */

export type MarkKind =
  /** Copied correctly. */
  | 'correct'
  /** Copied as a different character. */
  | 'wrong'
  /** Sent but not copied. */
  | 'missed'
  /** Copied but never sent. */
  | 'extra';

export interface Mark {
  kind: MarkKind;
  /** The character that was sent ('' for extra). */
  sent: string;
  /** The character that was copied ('' for missed). */
  copied: string;
}

export interface Comparison {
  marks: Mark[];
  /** Wrong + missed + extra characters. Spaces between words are not counted. */
  errors: number;
  /** Characters sent, not counting spaces. */
  total: number;
  /** Characters sent that were copied correctly. */
  correct: number;
}

/** Upper-cases and collapses whitespace, so "cq  de" and "CQ DE" match. */
export function normalizeCopy(text: string): string {
  return text.toUpperCase().replace(/\s+/g, ' ').trim();
}

export function compare(sentText: string, copiedText: string): Comparison {
  const sent = [...normalizeCopy(sentText)];
  const copied = [...normalizeCopy(copiedText)];
  const rows = sent.length + 1;
  const cols = copied.length + 1;

  // cost[i][j] = fewest edits to turn sent[0..i) into copied[0..j)
  const cost: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) cost[i][0] = i;
  for (let j = 0; j < cols; j++) cost[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const same = sent[i - 1] === copied[j - 1] ? 0 : 1;
      cost[i][j] = Math.min(cost[i - 1][j - 1] + same, cost[i - 1][j] + 1, cost[i][j - 1] + 1);
    }
  }

  // Walk back from the end to recover which edit each step was.
  const marks: Mark[] = [];
  let i = sent.length;
  let j = copied.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && cost[i][j] === cost[i - 1][j - 1] + (sent[i - 1] === copied[j - 1] ? 0 : 1)) {
      const kind = sent[i - 1] === copied[j - 1] ? 'correct' : 'wrong';
      marks.push({ kind, sent: sent[i - 1], copied: copied[j - 1] });
      i--;
      j--;
    } else if (i > 0 && cost[i][j] === cost[i - 1][j] + 1) {
      marks.push({ kind: 'missed', sent: sent[i - 1], copied: '' });
      i--;
    } else {
      marks.push({ kind: 'extra', sent: '', copied: copied[j - 1] });
      j--;
    }
  }
  marks.reverse();

  const isSpace = (mark: Mark) => (mark.sent || mark.copied) === ' ';
  const counted = marks.filter((mark) => !isSpace(mark));
  return {
    marks,
    errors: counted.filter((mark) => mark.kind !== 'correct').length,
    total: sent.filter((char) => char !== ' ').length,
    correct: counted.filter((mark) => mark.kind === 'correct').length,
  };
}

/** The sent characters you got wrong or missed, for weak-character tracking. */
export function missedChars(comparison: Comparison): string[] {
  return comparison.marks
    .filter((mark) => (mark.kind === 'wrong' || mark.kind === 'missed') && mark.sent !== ' ')
    .map((mark) => mark.sent);
}
