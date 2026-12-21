/**
 * Gentle progression, one item at a time:
 *
 * - Each item has a score: +1 when you get it right, -1 when wrong,
 *   kept between -MAX_SCORE and +MAX_SCORE.
 * - An item is "learned" at LEARNED and above. Until then it shows a hint.
 * - Play starts with START_COUNT items. A new one is added once the newest
 *   item in play is learned and you have got CONSECUTIVE in a row right.
 */
export const LEARNED = 2;
export const MAX_SCORE = LEARNED + 2;
export const CONSECUTIVE = 3;
export const START_COUNT = 3;

export interface ProgressState {
  scores: Record<string, number>;
  inPlay: number;
  streak: number;
}

export interface Outcome {
  /** The item just became learned with this answer. */
  learned: boolean;
  /** A new item joined play: its id. */
  added?: string;
  /** Every item is now learned. */
  complete: boolean;
}

export class Progress {
  readonly state: ProgressState;

  constructor(
    readonly items: readonly string[],
    state?: Partial<ProgressState>,
  ) {
    this.state = {
      scores: { ...(state?.scores ?? {}) },
      inPlay: Math.min(Math.max(state?.inPlay ?? START_COUNT, Math.min(START_COUNT, items.length)), items.length),
      streak: state?.streak ?? 0,
    };
  }

  score(item: string): number {
    return this.state.scores[item] ?? 0;
  }

  isLearned(item: string): boolean {
    return this.score(item) >= LEARNED;
  }

  /** Items currently being practised, oldest first. */
  get playing(): string[] {
    return this.items.slice(0, this.state.inPlay);
  }

  get newest(): string {
    return this.items[this.state.inPlay - 1];
  }

  get learnedCount(): number {
    return this.items.filter((item) => this.isLearned(item)).length;
  }

  get complete(): boolean {
    return this.learnedCount === this.items.length;
  }

  record(item: string, correct: boolean): Outcome {
    const before = this.isLearned(item);
    const next = this.score(item) + (correct ? 1 : -1);
    this.state.scores[item] = Math.min(Math.max(next, -MAX_SCORE), MAX_SCORE);
    this.state.streak = correct ? this.state.streak + 1 : 0;

    let added: string | undefined;
    if (
      correct &&
      this.state.inPlay < this.items.length &&
      this.isLearned(this.newest) &&
      this.state.streak >= CONSECUTIVE
    ) {
      this.state.inPlay += 1;
      this.state.streak = 0;
      added = this.newest;
    }
    return { learned: !before && this.isLearned(item), added, complete: this.complete };
  }

  /**
   * Picks what to practise next from the items in play: unlearned items,
   * and the newest one, come up more often.
   */
  pick(random: () => number = Math.random, avoid?: string): string {
    const pool = this.playing;
    const weight = (item: string) =>
      (item === avoid && pool.length > 1 ? 0 : 1) * (item === this.newest ? 2 : 1) * (this.isLearned(item) ? 1 : 2.5);
    const total = pool.reduce((sum, item) => sum + weight(item), 0);
    let point = random() * total;
    for (const item of pool) {
      point -= weight(item);
      if (point < 0) return item;
    }
    return pool[pool.length - 1];
  }
}
