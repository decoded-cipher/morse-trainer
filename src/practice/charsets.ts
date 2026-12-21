/** Groups of characters to practise, from easiest to the full exam set. */
export interface CharSet {
  id: string;
  label: string;
  chars: string;
}

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const FIGURES = '0123456789';
/** Punctuation that can appear in the ASOC exam passage. "=" is the break sign. */
export const EXAM_PUNCTUATION = '.,;?-=';

/**
 * Koch order: the sequence many trainers use to introduce characters,
 * starting with ones that sound very different from each other.
 */
export const KOCH_ORDER = 'KMURESNAPTLWI.JZ=FOY,VG5/Q92H38B?47C1D60X';

export const CHAR_SETS: readonly CharSet[] = [
  { id: 'letters', label: 'Letters', chars: LETTERS },
  { id: 'figures', label: 'Figures', chars: FIGURES },
  { id: 'letters-figures', label: 'Letters and figures', chars: LETTERS + FIGURES },
  { id: 'exam', label: 'Full exam set', chars: LETTERS + FIGURES + EXAM_PUNCTUATION },
];

export function charSetById(id: string): CharSet {
  return CHAR_SETS.find((set) => set.id === id) ?? CHAR_SETS[0];
}
