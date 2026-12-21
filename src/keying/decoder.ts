import { CODE_TO_CHAR } from '../morse/table';
import type { Timing } from '../morse/timing';
import { UNKNOWN_CHAR } from '../morse/codec';

/** One thing you keyed, measured, with the length it should have had. */
export interface KeyedPart {
  kind: 'dit' | 'dah' | 'element-gap' | 'char-gap' | 'word-gap';
  ms: number;
  idealMs: number;
}

export interface DecoderEvents {
  /** A character was completed (or UNKNOWN_CHAR if the pattern has no meaning). */
  onChar?: (char: string, code: string) => void;
  /** A word space was detected. */
  onSpace?: () => void;
  /** A tone or gap was measured. */
  onPart?: (part: KeyedPart) => void;
}

/**
 * Turns key presses into text, the way a listener's ear would.
 *
 * Tones shorter than two dits are dits, longer ones dahs. The decoder
 * follows your actual speed: it keeps a running estimate of your dit length,
 * so it still reads you if you send a little faster or slower than set.
 * Gaps are judged against the chosen timing, scaled to that estimate, so
 * Farnsworth-style long gaps between characters still work.
 */
export class KeyingDecoder {
  private ditEstimate: number;
  private code = '';
  private downAt: number | undefined;
  private upAt: number | undefined;
  private spaceSent = true;

  constructor(
    private timing: Timing,
    private events: DecoderEvents = {},
  ) {
    this.ditEstimate = timing.dit;
  }

  /** Your current speed as the decoder measures it, in ms per dit. */
  get measuredDitMs(): number {
    return this.ditEstimate;
  }

  /** The dots and dashes of the character being keyed right now. */
  get pending(): string {
    return this.code;
  }

  setTiming(timing: Timing): void {
    this.timing = timing;
    this.ditEstimate = timing.dit;
  }

  private get scale(): number {
    return this.ditEstimate / this.timing.dit;
  }

  private get charThreshold(): number {
    return ((this.timing.elementGap + this.timing.charGap) / 2) * this.scale;
  }

  private get wordThreshold(): number {
    return ((this.timing.charGap + this.timing.wordGap) / 2) * this.scale;
  }

  keyDown(now: number): void {
    if (this.downAt !== undefined) return;
    if (this.upAt !== undefined) {
      const gap = now - this.upAt;
      this.flushGap(gap);
      const kind = gap >= this.wordThreshold ? 'word-gap' : gap >= this.charThreshold ? 'char-gap' : 'element-gap';
      const idealMs = (kind === 'word-gap' ? this.timing.wordGap : kind === 'char-gap' ? this.timing.charGap : this.timing.elementGap) * this.scale;
      this.events.onPart?.({ kind, ms: gap, idealMs });
    }
    this.downAt = now;
    this.upAt = undefined;
  }

  keyUp(now: number): void {
    if (this.downAt === undefined) return;
    const ms = now - this.downAt;
    this.downAt = undefined;
    this.upAt = now;
    this.spaceSent = false;

    const isDah = ms >= 2 * this.ditEstimate;
    this.code += isDah ? '-' : '.';
    this.events.onPart?.({ kind: isDah ? 'dah' : 'dit', ms, idealMs: isDah ? 3 * this.ditEstimate : this.ditEstimate });

    // Follow the sender's speed, but not too fast and never wildly off the setting.
    const sample = isDah ? ms / 3 : ms;
    const next = this.ditEstimate * 0.75 + sample * 0.25;
    this.ditEstimate = Math.min(Math.max(next, this.timing.dit * 0.5), this.timing.dit * 2);
  }

  /** Call regularly (for example every 20 ms) so characters finish while the key is up. */
  tick(now: number): void {
    if (this.upAt === undefined || this.downAt !== undefined) return;
    this.flushGap(now - this.upAt);
  }

  /** Ends the current character, for example when practice stops. */
  finish(): void {
    this.emitChar();
  }

  reset(): void {
    this.code = '';
    this.downAt = undefined;
    this.upAt = undefined;
    this.spaceSent = true;
    this.ditEstimate = this.timing.dit;
  }

  private flushGap(gap: number): void {
    if (gap >= this.charThreshold) this.emitChar();
    if (gap >= this.wordThreshold && !this.spaceSent) {
      this.spaceSent = true;
      this.events.onSpace?.();
    }
  }

  private emitChar(): void {
    if (!this.code) return;
    const code = this.code;
    this.code = '';
    this.events.onChar?.(CODE_TO_CHAR[code] ?? UNKNOWN_CHAR, code);
  }
}
