/**
 * International Morse code, as used on the ASOC exam.
 *
 * The exam passage uses letters, figures and these punctuation marks:
 * full stop, comma, semicolon, question mark, hyphen and the break sign.
 * A few more common marks are included for general practice.
 */
export const CHAR_TO_CODE: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',

  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',

  '.': '.-.-.-',
  ',': '--..--',
  ';': '-.-.-.',
  '?': '..--..',
  '-': '-....-',
  '=': '-...-', // break sign (BT)
  '/': '-..-.',
  ':': '---...',
  "'": '.----.',
  '"': '.-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '+': '.-.-.', // also AR, end of message
  '@': '.--.-.',
  '!': '-.-.--',
  '&': '.-...', // also AS, wait
};

/**
 * Procedural signals (prosigns): letters sent run together as one character.
 * Written in text as <AR>, <SK> and so on.
 */
export const PROSIGNS: Readonly<Record<string, string>> = {
  AR: '.-.-.', // end of message
  AS: '.-...', // wait
  BK: '-...-.-', // break, back to you
  BT: '-...-', // break / new paragraph
  CT: '-.-.-', // start of transmission (KA)
  KN: '-.--.', // go ahead, named station only
  SK: '...-.-', // end of contact
  SOS: '...---...', // distress
};

/** Reverse lookup. Codes shared by a mark and a prosign decode to the mark. */
export const CODE_TO_CHAR: Readonly<Record<string, string>> = (() => {
  const map: Record<string, string> = {};
  for (const [name, code] of Object.entries(PROSIGNS)) map[code] = `<${name}>`;
  for (const [char, code] of Object.entries(CHAR_TO_CODE)) map[code] = char;
  return map;
})();
