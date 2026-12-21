import { describe, expect, it } from 'vitest';
import { unsupportedChars } from '../morse/codec';
import { foreignCallsign, indianCallsign, randomCallsign } from './callsigns';
import { seededRandom } from './generate';
import { ALL_FORMS, Q_CODES, Q_ORDER } from './qcodes';
import { randomQso } from './qso';

describe('Q codes', () => {
  it('covers all 30 codes in the ASOC syllabus', () => {
    expect(Q_CODES).toHaveLength(30);
    expect(new Set(Q_CODES.map((q) => q.code)).size).toBe(30);
  });

  it('introduces every code exactly once', () => {
    expect([...Q_ORDER].sort()).toEqual(Q_CODES.map((q) => q.code).sort());
  });

  it('has a question and an answer form for each', () => {
    expect(ALL_FORMS).toHaveLength(60);
    expect(ALL_FORMS.filter((form) => form.asked).every((form) => form.text.endsWith('?'))).toBe(true);
  });
});

describe('callsigns', () => {
  it('makes Indian callsigns with a VU prefix and 2 or 3 letter suffix', () => {
    const random = seededRandom(9);
    for (let i = 0; i < 50; i++) expect(indianCallsign(random)).toMatch(/^VU[2347][A-Z]{2,3}$/);
  });

  it('makes foreign callsigns that can be sent in Morse', () => {
    const random = seededRandom(4);
    for (let i = 0; i < 50; i++) expect(unsupportedChars(foreignCallsign(random))).toEqual([]);
    for (let i = 0; i < 50; i++) expect(randomCallsign(random)).toMatch(/^[A-Z0-9]+$/);
  });
});

describe('QSO', () => {
  it('produces lines that can all be sent', () => {
    for (const line of randomQso(seededRandom(3))) expect(unsupportedChars(line.text)).toEqual([]);
  });

  it('opens with CQ and ends with SK', () => {
    const lines = randomQso(seededRandom(8));
    expect(lines[0].text.startsWith('CQ')).toBe(true);
    expect(lines.at(-1)?.text).toContain('<SK>');
  });
});
