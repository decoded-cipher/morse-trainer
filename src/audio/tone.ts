import type { Segment } from '../morse/timing';

/** Time for each tone to fade in and out. Without it every beep starts and ends with a click. */
const RAMP_SECONDS = 0.005;

/** Short pause before the first tone, so audio start-up never clips it. */
const LEAD_IN_SECONDS = 0.1;

export interface ToneOptions {
  /** Pitch in hertz. 500 to 800 Hz is typical for Morse. */
  frequency: number;
  /** 0 to 1. */
  volume: number;
}

/**
 * Plays Morse as a sine tone through the Web Audio API.
 *
 * Every tone is scheduled ahead on the audio clock, which keeps timing
 * exact even if the page is busy.
 */
export class TonePlayer {
  private context: AudioContext | undefined;
  private oscillator: OscillatorNode | undefined;
  private gain: GainNode | undefined;

  /** Plays the segments; resolves when they finish or playback is stopped. */
  async play(segments: Segment[], options: ToneOptions): Promise<void> {
    this.stop();
    const context = this.context ?? (this.context = new AudioContext());
    if (context.state === 'suspended') await context.resume();

    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(context.destination);

    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = options.frequency;
    oscillator.connect(gain);

    const peak = Math.min(Math.max(options.volume, 0), 1);
    let t = context.currentTime + LEAD_IN_SECONDS;
    for (const segment of segments) {
      const seconds = segment.ms / 1000;
      if (segment.on) {
        const ramp = Math.min(RAMP_SECONDS, seconds / 2);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(peak, t + ramp);
        gain.gain.setValueAtTime(peak, t + seconds - ramp);
        gain.gain.linearRampToValueAtTime(0, t + seconds);
      }
      t += seconds;
    }

    oscillator.start();
    oscillator.stop(t);
    this.oscillator = oscillator;
    this.gain = gain;

    await new Promise<void>((resolve) => {
      oscillator.onended = () => {
        gain.disconnect();
        if (this.oscillator === oscillator) this.oscillator = undefined;
        resolve();
      };
    });
  }

  /** Stops whatever is playing. */
  stop(): void {
    const { context, oscillator, gain } = this;
    if (!context || !oscillator || !gain) return;
    // Fade out instead of cutting off, which would click.
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + RAMP_SECONDS);
    try {
      oscillator.stop(now + RAMP_SECONDS);
    } catch {
      // Already stopped.
    }
    this.oscillator = undefined;
    this.gain = undefined;
  }

  get playing(): boolean {
    return this.oscillator !== undefined;
  }
}
