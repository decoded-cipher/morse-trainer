import { audioContext } from '../audio/context';

/** Plays a short sequence of notes: [frequency Hz, seconds][]. */
async function notes(sequence: [number, number][], type: OscillatorType, volume: number): Promise<void> {
  const context = await audioContext();
  let t = context.currentTime + 0.02;
  for (const [frequency, seconds] of sequence) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(t);
    oscillator.stop(t + seconds + 0.02);
    t += seconds * 0.8;
  }
}

/** A bright two-note chime for a right answer. */
export function playRight(volume = 0.25): Promise<void> {
  return notes([[784, 0.12], [1175, 0.22]], 'sine', volume);
}

/** A soft low buzz for a wrong answer. */
export function playWrong(volume = 0.18): Promise<void> {
  return notes([[196, 0.28]], 'triangle', volume);
}

/** A little rising arpeggio when something new is unlocked. */
export function playUnlock(volume = 0.22): Promise<void> {
  return notes([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]], 'sine', volume);
}
