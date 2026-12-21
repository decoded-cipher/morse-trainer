import { describe, expect, it } from 'vitest';
import { encode } from '../morse/codec';
import { timingFor, type Timing } from '../morse/timing';
import { KeyingDecoder, type KeyedPart } from './decoder';

/** Keys text perfectly (or with a stretch factor) and returns what the decoder read. */
function keyText(text: string, timing: Timing, sendTiming: Timing = timing) {
  let out = '';
  const parts: KeyedPart[] = [];
  const decoder = new KeyingDecoder(timing, {
    onChar: (char) => (out += char),
    onSpace: () => (out += ' '),
    onPart: (part) => parts.push(part),
  });
  let t = 1000;
  const words = encode(text).split(' / ');
  words.forEach((word, w) => {
    word.split(' ').forEach((code, c) => {
      [...code].forEach((element, e) => {
        decoder.keyDown(t);
        t += element === '.' ? sendTiming.dit : sendTiming.dah;
        decoder.keyUp(t);
        if (e < code.length - 1) t += sendTiming.elementGap;
      });
      if (c < word.split(' ').length - 1) t += sendTiming.charGap;
    });
    if (w < words.length - 1) t += sendTiming.wordGap;
  });
  for (let i = 0; i < 100; i++) decoder.tick((t += 50));
  return { out: out.trim(), parts };
}

describe('KeyingDecoder', () => {
  it('decodes perfectly timed keying', () => {
    expect(keyText('CQ DE VU2ABC', timingFor(15)).out).toBe('CQ DE VU2ABC');
  });

  it('decodes Farnsworth-spaced keying', () => {
    const timing = timingFor(18, 8);
    expect(keyText('PARIS TEST', timing).out).toBe('PARIS TEST');
  });

  it('follows a sender who is 25% faster than the setting', () => {
    expect(keyText('THE QUICK FOX', timingFor(12), timingFor(15)).out).toBe('THE QUICK FOX');
  });

  it('follows a sender who is 25% slower than the setting', () => {
    expect(keyText('HELLO WORLD', timingFor(15), timingFor(12)).out).toBe('HELLO WORLD');
  });

  it('reports each tone and gap with its ideal length', () => {
    const timing = timingFor(20);
    const { parts } = keyText('A', timing);
    expect(parts.map((part) => part.kind)).toEqual(['dit', 'element-gap', 'dah']);
    expect(parts[0].idealMs).toBeCloseTo(timing.dit);
  });

  it('marks unknown patterns', () => {
    let out = '';
    const timing = timingFor(20);
    const decoder = new KeyingDecoder(timing, { onChar: (char) => (out += char) });
    let t = 0;
    for (let i = 0; i < 9; i++) {
      decoder.keyDown(t);
      decoder.keyUp((t += timing.dit));
      t += timing.elementGap;
    }
    decoder.finish();
    expect(out).toBe('*');
  });

  it('ignores a repeated key-down', () => {
    let out = '';
    const timing = timingFor(20);
    const decoder = new KeyingDecoder(timing, { onChar: (char) => (out += char) });
    decoder.keyDown(0);
    decoder.keyDown(30);
    decoder.keyUp(timing.dit);
    decoder.finish();
    expect(out).toBe('E');
  });
});
