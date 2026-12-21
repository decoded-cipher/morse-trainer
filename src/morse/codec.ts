import { CHAR_TO_CODE, CODE_TO_CHAR, PROSIGNS } from './table';

/** Written form of Morse used across the app: "." and "-", letters split by a space, words by " / ". */
export const LETTER_SEPARATOR = ' ';
export const WORD_SEPARATOR = ' / ';

/** Shown in decoded text where a code matches no character. */
export const UNKNOWN_CHAR = '*';

/** A single sendable unit: a character such as "A", or a prosign such as "<SK>". */
export type Token = string;

const PROSIGN_PATTERN = /^<([A-Z]+)>/;

/**
 * Splits text into words of tokens. Letters are upper-cased, prosigns are
 * written as <SK>, and characters with no Morse code are left out.
 */
export function tokenize(text: string): Token[][] {
  const words: Token[][] = [];
  for (const rawWord of text.toUpperCase().split(/\s+/)) {
    const word: Token[] = [];
    let rest = rawWord;
    while (rest.length > 0) {
      const prosign = PROSIGN_PATTERN.exec(rest);
      if (prosign && prosign[1] in PROSIGNS) {
        word.push(prosign[0]);
        rest = rest.slice(prosign[0].length);
        continue;
      }
      const char = rest[0];
      if (char in CHAR_TO_CODE) word.push(char);
      rest = rest.slice(1);
    }
    if (word.length > 0) words.push(word);
  }
  return words;
}

/** The dots and dashes for one token, or undefined if it has none. */
export function codeFor(token: Token): string | undefined {
  const prosign = PROSIGN_PATTERN.exec(token);
  if (prosign) return PROSIGNS[prosign[1]];
  return CHAR_TO_CODE[token.toUpperCase()];
}

/** Characters in the text that cannot be sent in Morse, without repeats. */
export function unsupportedChars(text: string): string[] {
  const withoutProsigns = text.toUpperCase().replace(/<([A-Z]+)>/g, (match, name: string) =>
    name in PROSIGNS ? ' ' : match,
  );
  const found = new Set<string>();
  for (const char of withoutProsigns) {
    if (!/\s/.test(char) && !(char in CHAR_TO_CODE)) found.add(char);
  }
  return [...found];
}

/** Text to written Morse, for example "SOS HI" to "... --- ... / .... ..". */
export function encode(text: string): string {
  return tokenize(text)
    .map((word) => word.map((token) => codeFor(token)).join(LETTER_SEPARATOR))
    .join(WORD_SEPARATOR);
}

/**
 * Written Morse to text. Words may be split by "/" or by three or more
 * spaces. Dashes typed as "_", "–", "—" or "−" and dots typed as "·" or "•"
 * are accepted. Unknown codes come back as UNKNOWN_CHAR.
 */
export function decode(morse: string): string {
  const normalized = morse.replace(/[_–—−]/g, '-').replace(/[·•]/g, '.');
  return normalized
    .trim()
    .split(/\s*\/\s*|\s{3,}/)
    .map((word) =>
      word
        .split(/\s+/)
        .filter((code) => code.length > 0)
        .map((code) => CODE_TO_CHAR[code] ?? UNKNOWN_CHAR)
        .join(''),
    )
    .filter((word) => word.length > 0)
    .join(' ');
}
