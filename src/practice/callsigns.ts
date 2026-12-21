import type { Random } from './generate';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Indian amateur prefixes. VU2 and VU3 are the mainland series; VU4 is the
 * Andaman and Nicobar Islands and VU7 Lakshadweep.
 */
const INDIAN_PREFIXES = ['VU2', 'VU2', 'VU2', 'VU3', 'VU3', 'VU3', 'VU4', 'VU7'];

/** A spread of foreign prefixes you might hear on the bands. */
const FOREIGN_PREFIXES = ['W1', 'K6', 'N2', 'G4', 'M0', 'DL1', 'F5', 'JA1', 'VK2', 'ZL1', 'UA3', 'I2', 'EA4', '4X1', 'A61', '9V1', 'HS0', '4S7', '9N1', 'S21', 'AP2'];

function pick<T>(list: readonly T[], random: Random): T {
  return list[Math.floor(random() * list.length)];
}

function suffix(random: Random, min: number, max: number): string {
  const length = min + Math.floor(random() * (max - min + 1));
  let out = '';
  for (let i = 0; i < length; i++) out += pick([...LETTERS], random);
  return out;
}

export function indianCallsign(random: Random = Math.random): string {
  return pick(INDIAN_PREFIXES, random) + suffix(random, 2, 3);
}

export function foreignCallsign(random: Random = Math.random): string {
  return pick(FOREIGN_PREFIXES, random) + suffix(random, 2, 3);
}

/** Mostly Indian callsigns, with about one in three from abroad. */
export function randomCallsign(random: Random = Math.random): string {
  return random() < 0.67 ? indianCallsign(random) : foreignCallsign(random);
}
