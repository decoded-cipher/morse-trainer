import { describe, expect, it } from 'vitest';
import { compare, missedChars, normalizeCopy } from './compare';

describe('normalizeCopy', () => {
  it('upper-cases and tidies spaces', () => {
    expect(normalizeCopy('  cq   de\nvu2 ')).toBe('CQ DE VU2');
  });
});

describe('compare', () => {
  it('scores a perfect copy', () => {
    const result = compare('CQ DE VU2ABC', 'cq de vu2abc');
    expect(result.errors).toBe(0);
    expect(result.correct).toBe(10);
    expect(result.total).toBe(10);
  });

  it('counts a wrong character once', () => {
    const result = compare('KMRUE', 'KMRSE');
    expect(result.errors).toBe(1);
    expect(result.marks[3]).toEqual({ kind: 'wrong', sent: 'U', copied: 'S' });
  });

  it('counts a missed character once without shifting the rest', () => {
    const result = compare('KMRUE', 'KMUE');
    expect(result.errors).toBe(1);
    expect(result.correct).toBe(4);
    expect(result.marks.find((mark) => mark.kind === 'missed')).toEqual({ kind: 'missed', sent: 'R', copied: '' });
  });

  it('counts extra characters', () => {
    const result = compare('KM', 'KEM');
    expect(result.errors).toBe(1);
    expect(result.marks.map((mark) => mark.kind)).toEqual(['correct', 'extra', 'correct']);
  });

  it('counts everything as missed when nothing was copied', () => {
    const result = compare('AB CD', '');
    expect(result.errors).toBe(4);
    expect(result.correct).toBe(0);
  });

  it('does not count a missing space between groups as an error', () => {
    expect(compare('ABC DEF', 'ABCDEF').errors).toBe(0);
  });
});

describe('missedChars', () => {
  it('lists the sent characters that were wrong or missed', () => {
    expect(missedChars(compare('KMRUE', 'KMSE'))).toEqual(['R', 'U']);
  });
});
