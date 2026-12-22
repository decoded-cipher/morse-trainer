/** What can be wiped, by the localStorage key prefixes each part of the app saves under. */
export const RESETS = {
  learn: { label: 'Learn progress', prefixes: ['morse-trainer:learn:'] },
  qcodes: { label: 'Q code progress', prefixes: ['morse-trainer:qcodes:'] },
  receive: { label: 'Receive: characters you miss', prefixes: ['morse-trainer:char-stats'] },
  exam: { label: 'Exam results', prefixes: ['morse-trainer:exam-history'] },
  all: { label: 'Everything (progress, results, settings and keys)', prefixes: ['morse-trainer:'] },
} as const;

export type ResetId = keyof typeof RESETS;

/** Removes every stored item under the reset's prefixes; returns how many went. */
export function clearStored(id: ResetId, storage: Pick<Storage, 'length' | 'key' | 'removeItem'> = localStorage): number {
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && RESETS[id].prefixes.some((prefix) => key.startsWith(prefix))) doomed.push(key);
  }
  for (const key of doomed) storage.removeItem(key);
  return doomed.length;
}
