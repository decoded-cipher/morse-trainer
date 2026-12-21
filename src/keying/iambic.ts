export type Paddle = 'dit' | 'dah';
export type IambicMode = 'A' | 'B';

interface PaddleState {
  dit: boolean;
  dah: boolean;
}

/**
 * The element an iambic keyer sends next.
 *
 * - Holding one paddle repeats its element.
 * - Squeezing both alternates: dit-dah-dit-dah.
 * - A paddle tapped while an element is sounding is remembered and sent
 *   next ("paddle memory"), so quick taps aren't lost.
 * - Mode B: letting go of a squeeze sends one more alternating element.
 *   Mode A stops at once.
 */
export function nextElement(
  pressed: PaddleState,
  memory: PaddleState,
  last: Paddle | undefined,
): Paddle | undefined {
  const opposite: Paddle | undefined = last === 'dit' ? 'dah' : last === 'dah' ? 'dit' : undefined;
  if (opposite && memory[opposite]) return opposite;
  if (pressed.dit && pressed.dah) return opposite ?? 'dit';
  if (pressed.dit || memory.dit) return 'dit';
  if (pressed.dah || memory.dah) return 'dah';
  return undefined;
}

export interface KeyerOutput {
  keyDown(now: number): void;
  keyUp(now: number): void;
}

/**
 * An electronic iambic keyer driven by two paddles. It times the dits,
 * dahs and gaps itself, so your sending comes out perfectly even.
 */
export class IambicKeyer {
  private pressed: PaddleState = { dit: false, dah: false };
  private memory: PaddleState = { dit: false, dah: false };
  private last: Paddle | undefined;
  private sending: Paddle | undefined;
  private squeezeAtStart = false;
  private timer: number | undefined;

  constructor(
    private output: KeyerOutput,
    private ditMs: number,
    public mode: IambicMode = 'B',
    private now: () => number = () => performance.now(),
  ) {}

  setSpeed(ditMs: number): void {
    this.ditMs = ditMs;
  }

  press(paddle: Paddle, down: boolean): void {
    this.pressed[paddle] = down;
    if (down && this.sending && paddle !== this.sending) this.memory[paddle] = true;
    if (down && this.sending === undefined && this.timer === undefined) this.startNext();
  }

  stop(): void {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    if (this.sending) this.output.keyUp(this.now());
    this.sending = undefined;
    this.pressed = { dit: false, dah: false };
    this.memory = { dit: false, dah: false };
    this.last = undefined;
  }

  private startNext(): void {
    const element = nextElement(this.pressed, this.memory, this.last);
    this.timer = undefined;
    if (!element) {
      this.last = undefined;
      return;
    }
    this.memory[element] = false;
    this.sending = element;
    this.squeezeAtStart = this.pressed.dit && this.pressed.dah;
    this.output.keyDown(this.now());

    this.timer = window.setTimeout(
      () => {
        this.output.keyUp(this.now());
        // Mode B: a squeeze released during this element still earns one more opposite element.
        if (this.mode === 'B' && this.squeezeAtStart) {
          const opposite: Paddle = element === 'dit' ? 'dah' : 'dit';
          if (!this.pressed.dit || !this.pressed.dah) this.memory[opposite] = true;
        }
        this.sending = undefined;
        this.last = element;
        this.timer = window.setTimeout(() => this.startNext(), this.ditMs);
      },
      element === 'dit' ? this.ditMs : 3 * this.ditMs,
    );
  }
}
