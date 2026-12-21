import { indianCallsign, randomCallsign } from './callsigns';
import type { Random } from './generate';

const NAMES = ['RAVI', 'ANU', 'JOHN', 'MEERA', 'SURESH', 'PRIYA', 'ARUN', 'DEVI', 'TOM', 'LATA'];
const PLACES = ['KOCHI', 'PUNE', 'DELHI', 'CHENNAI', 'MYSORE', 'GOA', 'SHIMLA', 'NAGPUR', 'SURAT', 'AGRA'];
const RIGS = ['IC7300', 'FT991', 'K3', 'HOMEBREW'];
const ANTENNAS = ['DIPOLE', 'VERTICAL', 'YAGI', 'LOOP'];

function pick<T>(list: readonly T[], random: Random): T {
  return list[Math.floor(random() * list.length)];
}

function rst(random: Random): string {
  return `${pick(['4', '5', '5', '5'], random)}${pick(['5', '7', '8', '9', '9'], random)}9`;
}

export interface QsoLine {
  text: string;
  /** What the line means, in plain words. */
  meaning: string;
}

/**
 * A short CW contact between two stations, line by line, in the style of a
 * real over-the-air exchange.
 */
export function randomQso(random: Random = Math.random): QsoLine[] {
  const me = indianCallsign(random);
  const you = randomCallsign(random);
  const myName = pick(NAMES, random);
  const yourName = pick(NAMES, random);
  const myQth = pick(PLACES, random);
  const report = rst(random);
  const back = rst(random);
  const watts = pick(['5', '10', '50', '100'], random);

  return [
    { text: `CQ CQ CQ DE ${me} ${me} K`, meaning: `General call: anyone, this is ${me}, over.` },
    { text: `${me} DE ${you} ${you} K`, meaning: `${you} answers ${me}.` },
    {
      text: `${you} DE ${me} GM TNX FER CALL = UR RST ${report} ${report} = NAME ${myName} ${myName} = QTH ${myQth} ${myQth} = HW? ${you} DE ${me} K`,
      meaning: `Good morning, thanks for the call. Your signal report is ${report}. My name is ${myName}, location ${myQth}. How do you copy?`,
    },
    {
      text: `${me} DE ${you} R FB ${myName} TNX RPRT = UR RST ${back} = NAME ${yourName} = RIG ${pick(RIGS, random)} PWR ${watts}W ANT ${pick(ANTENNAS, random)} = ${me} DE ${you} KN`,
      meaning: `Received, fine business. Your report is ${back}. My name is ${yourName}, and my rig runs ${watts} watts. Over to you only.`,
    },
    {
      text: `${you} DE ${me} R TNX ${yourName} = QSL VIA BURO = 73 GL <SK> ${you} DE ${me}`,
      meaning: 'Received, thanks. I will send a QSL card through the bureau. Best regards, good luck. End of contact.',
    },
  ];
}

/** Common CW abbreviations used in contacts, for reference. */
export const ABBREVIATIONS: Readonly<Record<string, string>> = {
  CQ: 'calling any station',
  DE: 'from, this is',
  K: 'over, go ahead',
  KN: 'over, named station only',
  R: 'received',
  TNX: 'thanks',
  FER: 'for',
  UR: 'your',
  RST: 'readability, strength, tone report',
  HW: 'how (do you copy)?',
  FB: 'fine business, excellent',
  RPRT: 'report',
  PWR: 'power',
  ANT: 'antenna',
  GM: 'good morning',
  GL: 'good luck',
  BURO: 'QSL bureau',
  '73': 'best regards',
  '<SK>': 'end of contact',
  '=': 'break between parts',
};
