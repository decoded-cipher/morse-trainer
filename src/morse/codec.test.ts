import { describe, expect, it } from 'vitest';
import { codeFor, decode, encode, tokenize, unsupportedChars } from './codec';
import { CHAR_TO_CODE, CODE_TO_CHAR } from './table';

describe('table', () => {
  it('has a unique code for every character', () => {
    const codes = Object.values(CHAR_TO_CODE);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('uses only dots and dashes', () => {
    for (const code of Object.values(CHAR_TO_CODE)) expect(code).toMatch(/^[.-]+$/);
  });

  it('decodes every character back to itself', () => {
    for (const [char, code] of Object.entries(CHAR_TO_CODE)) expect(CODE_TO_CHAR[code]).toBe(char);
  });

  it('covers the punctuation used in the ASOC exam passage', () => {
    for (const mark of ['.', ',', ';', '?', '-', '=']) expect(CHAR_TO_CODE[mark]).toBeDefined();
  });
});

describe('encode', () => {
  it('separates letters with a space and words with a slash', () => {
    expect(encode('SOS HI')).toBe('... --- ... / .... ..');
  });

  it('ignores case and extra whitespace', () => {
    expect(encode('  cq   de\tvu2abc ')).toBe(encode('CQ DE VU2ABC'));
  });

  it('sends prosigns as one character', () => {
    expect(encode('73 <SK>')).toBe('--... ...-- / ...-.-');
  });

  it('drops characters that have no code', () => {
    expect(encode('A#B')).toBe('.- -...');
  });
});

describe('decode', () => {
  it('reverses encode', () => {
    const text = 'CQ CQ DE VU2ABC VU2ABC K';
    expect(decode(encode(text))).toBe(text);
  });

  it('accepts three spaces between words, as in the old converter', () => {
    expect(decode('.... ..   - .... . .-. .')).toBe('HI THERE');
  });

  it('accepts look-alike dash and dot characters', () => {
    expect(decode('—·—· ——·—')).toBe('CQ');
  });

  it('marks unknown codes', () => {
    expect(decode('.- ........ -...')).toBe('A*B');
  });

  it('decodes prosigns that are not also punctuation', () => {
    expect(decode('...-.-')).toBe('<SK>');
  });
});

describe('tokenize and unsupportedChars', () => {
  it('keeps prosigns as single tokens', () => {
    expect(tokenize('R <AR> 5NN')).toEqual([['R'], ['<AR>'], ['5', 'N', 'N']]);
  });

  it('gives codes for characters and prosigns', () => {
    expect(codeFor('k')).toBe('-.-');
    expect(codeFor('<KN>')).toBe('-.--.');
  });

  it('lists characters that cannot be sent', () => {
    expect(unsupportedChars('Hi #1 <SK> <XX> ₹')).toEqual(['#', '<', '>', '₹']);
  });
});
