import { describe, expect, it } from 'vitest';
import { clearStored } from './reset';

describe('clearStored', () => {
  it('removes only the matching items', () => {
    const items = new Map([
      ['morse-trainer:learn:letters:key', '1'],
      ['morse-trainer:qcodes:hear', '1'],
      ['other-app', '1'],
    ]);
    const storage = {
      get length() {
        return items.size;
      },
      key: (i: number) => [...items.keys()][i] ?? null,
      removeItem: (key: string) => void items.delete(key),
    };
    expect(clearStored('learn', storage)).toBe(1);
    expect(clearStored('all', storage)).toBe(1);
    expect([...items.keys()]).toEqual(['other-app']);
  });
});
