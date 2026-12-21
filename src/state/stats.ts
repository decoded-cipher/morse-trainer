import { loadJson, saveJson } from './storage';

/** How often each character was sent to you and how often you missed it. */
export type CharStats = Record<string, { sent: number; missed: number }>;

const KEY = 'morse-trainer:char-stats';

export function loadStats(): CharStats {
  return loadJson<CharStats>(KEY, {});
}

export function saveStats(stats: CharStats): void {
  saveJson(KEY, stats);
}

/** Adds one round's results. */
export function recordRound(stats: CharStats, sent: string[], missed: string[]): CharStats {
  const next: CharStats = { ...stats };
  const bump = (char: string, field: 'sent' | 'missed') => {
    const entry = next[char] ?? { sent: 0, missed: 0 };
    next[char] = { ...entry, [field]: entry[field] + 1 };
  };
  for (const char of sent) bump(char, 'sent');
  for (const char of missed) bump(char, 'missed');
  return next;
}

/**
 * Picking weights: a character you miss half the time comes up three times
 * as often as one you always get right.
 */
export function weightsFrom(stats: CharStats): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const [char, { sent, missed }] of Object.entries(stats)) {
    if (sent > 0) weights[char] = 1 + 4 * Math.min(missed / sent, 1);
  }
  return weights;
}

/** The characters you miss most often, worst first. */
export function weakest(stats: CharStats, limit = 6): { char: string; rate: number; sent: number }[] {
  return Object.entries(stats)
    .filter(([, { sent, missed }]) => sent > 0 && missed > 0)
    .map(([char, { sent, missed }]) => ({ char, rate: missed / sent, sent }))
    .sort((a, b) => b.rate - a.rate || b.sent - a.sent)
    .slice(0, limit);
}
