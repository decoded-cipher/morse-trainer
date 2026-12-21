import { describe, expect, it } from 'vitest';
import { CHAR_TO_CODE } from '../morse/table';
import { seededRandom } from './generate';
import { SENTENCES, examLength, examPassage } from './passages';

describe('sentences', () => {
  it('only use characters that can be sent', () => {
    for (const sentence of SENTENCES) for (const char of sentence.replace(/ /g, '')) expect(CHAR_TO_CODE[char]).toBeDefined();
  });
});

describe('examLength', () => {
  it('counts letters once and figures and punctuation twice', () => {
    expect(examLength('AB 12.')).toBe(2 + 4 + 2);
  });
});

describe('examPassage', () => {
  it('reaches at least the target length', () => {
    const passage = examPassage(200, seededRandom(5));
    expect(examLength(passage)).toBeGreaterThanOrEqual(200);
    expect(examLength(passage)).toBeLessThan(280);
  });

  it('puts a break sign between paragraphs', () => {
    expect(examPassage(200, seededRandom(1))).toContain(' = ');
  });
});
