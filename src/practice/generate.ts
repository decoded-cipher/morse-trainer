/** A source of randomness between 0 (inclusive) and 1 (exclusive). Swappable in tests. */
export type Random = () => number;

/**
 * Picks one character. Characters with a higher weight come up more often,
 * which is how weak characters get extra practice.
 */
export function pickChar(chars: string, random: Random = Math.random, weights: Record<string, number> = {}): string {
  const list = [...chars];
  if (list.length === 0) throw new RangeError('Need at least one character to pick from');
  const weightOf = (char: string) => Math.max(weights[char] ?? 1, 0);
  const total = list.reduce((sum, char) => sum + weightOf(char), 0);
  if (total <= 0) return list[Math.floor(random() * list.length)];

  let point = random() * total;
  for (const char of list) {
    point -= weightOf(char);
    if (point < 0) return char;
  }
  return list[list.length - 1];
}

export interface GroupOptions {
  /** Number of groups. */
  count: number;
  /** Characters per group. 5 is the radio convention. */
  size: number;
  random?: Random;
  weights?: Record<string, number>;
}

/** Random groups such as "KMRUE SNAPT", the classic way to practise copying. */
export function randomGroups(chars: string, { count, size, random = Math.random, weights }: GroupOptions): string {
  const groups: string[] = [];
  for (let g = 0; g < count; g++) {
    let group = '';
    for (let c = 0; c < size; c++) group += pickChar(chars, random, weights);
    groups.push(group);
  }
  return groups.join(' ');
}

/** A predictable Random for tests and repeatable drills (mulberry32). */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
