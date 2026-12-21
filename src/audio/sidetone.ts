import { audioContext } from './context';

const RAMP_SECONDS = 0.005;

/**
 * The tone you hear while holding the key, like a real transmitter's
 * monitor. Fades in and out so it never clicks.
 */
export class Sidetone {
  private gain: GainNode | undefined;
  private oscillator: OscillatorNode | undefined;
  private context: AudioContext | undefined;
  private isOn = false;

  constructor(
    private frequency = 600,
    private volume = 0.5,
  ) {}

  /** Call from a user gesture (a click or key press) so the browser allows audio. */
  async prepare(): Promise<void> {
    if (this.oscillator) return;
    const context = await audioContext();
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(context.destination);
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = this.frequency;
    oscillator.connect(gain);
    oscillator.start();
    this.context = context;
    this.gain = gain;
    this.oscillator = oscillator;
  }

  configure(frequency: number, volume: number): void {
    this.frequency = frequency;
    this.volume = volume;
    if (this.oscillator && this.context) this.oscillator.frequency.setValueAtTime(frequency, this.context.currentTime);
    if (this.isOn) this.ramp(volume);
  }

  on(): void {
    this.isOn = true;
    if (!this.oscillator) void this.prepare().then(() => this.isOn && this.ramp(this.volume));
    else this.ramp(this.volume);
  }

  off(): void {
    this.isOn = false;
    this.ramp(0);
  }

  private ramp(to: number): void {
    if (!this.gain || !this.context) return;
    const now = this.context.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(to, now + RAMP_SECONDS);
  }
}
