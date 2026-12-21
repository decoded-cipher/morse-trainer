import type { Random } from './generate';

/**
 * Plain-language sentences for exam-style passages. The ASOC test passage
 * is ordinary text with letters, figures and the punctuation
 * . , ; ? - and the break sign (=), so these mix all of those.
 */
export const SENTENCES: readonly string[] = [
  'THE WEATHER HERE IS FINE TODAY, WITH A LIGHT BREEZE FROM THE WEST.',
  'MY RIG IS A SMALL TRANSCEIVER RUNNING 50 WATTS INTO A DIPOLE.',
  'THE CLUB MEETS EVERY SUNDAY AT 10 AM NEAR THE OLD BUS STAND.',
  'CAN YOU HEAR ME CLEARLY ON THIS FREQUENCY?',
  'THE TRAIN TO CHENNAI LEAVES AT 6 PM; PLEASE DO NOT BE LATE.',
  'RADIO WAVES TRAVEL AT ABOUT 300000 KILOMETRES PER SECOND.',
  'WE PUT UP A NEW ANTENNA ON THE ROOF LAST WEEK.',
  'THE SIGNAL WAS WEAK IN THE MORNING BUT STRONG BY NOON.',
  'PLEASE SEND YOUR CARD BY POST TO THE ADDRESS ON MY PAGE.',
  'A HALF-WAVE DIPOLE FOR 40 METRES IS ABOUT 20 METRES LONG.',
  'THE MONSOON BROUGHT HEAVY RAIN TO THE COAST THIS YEAR.',
  'I HAVE BEEN LEARNING MORSE CODE FOR 3 MONTHS NOW.',
  'IS THE BATTERY FULLY CHARGED BEFORE THE FIELD DAY?',
  'THE STUDENTS VISITED THE SCIENCE MUSEUM ON 15 AUGUST.',
  'KEEP YOUR LOG BOOK NEAT; IT IS NEEDED FOR INSPECTION.',
  'THE MARKET IS BUSY ON SATURDAY MORNINGS.',
  'MY NAME IS RAVI AND I LIVE IN A SMALL TOWN NEAR PUNE.',
  'THE SUN SETS LATE IN SUMMER, SO THE EVENINGS ARE LONG.',
  'WE WORKED 25 STATIONS IN 4 HOURS DURING THE CONTEST.',
  'THE OLD RADIO SET STILL WORKS AFTER 40 YEARS.',
  'WHAT TIME WILL YOU BE ON THE AIR TOMORROW?',
  'A GOOD EARTH CONNECTION MAKES THE STATION SAFER.',
  'THE BRIDGE OVER THE RIVER WAS BUILT IN 1965.',
  'PLEASE REPEAT YOUR NAME AND LOCATION SLOWLY.',
  'THE SHORT-WAVE BANDS ARE OPEN TO EUROPE IN THE EVENING.',
  'MY BROTHER IS A TEACHER IN A SCHOOL IN KOCHI.',
  'THE STORM CUT THE POWER, BUT OUR GENERATOR KEPT US ON THE AIR.',
  'WE HAD TEA AND BISCUITS AFTER THE MEETING.',
  'THE SATELLITE PASSES OVERHEAD TWICE A DAY.',
  'THE ROAD TO THE HILL STATION HAS 21 HAIRPIN BENDS.',
  'IS YOUR LICENCE VALID FOR THE 2 METRE BAND?',
  'THE LIBRARY OPENS AT 9 AND CLOSES AT 8 IN THE EVENING.',
  'RAIN, WIND AND LIGHTNING ARE COMMON IN THIS SEASON.',
  'THE FARMER SOLD 12 BAGS OF RICE AT THE MARKET.',
  'YOUR SIGNAL IS READABLE BUT THERE IS SOME NOISE.',
  'THE CRICKET MATCH WILL START AT 2 PM IF IT DOES NOT RAIN.',
  'WE USED A SMALL SOLAR PANEL TO CHARGE THE BATTERY.',
  'MANY SHIPS STILL CARRY RADIO EQUIPMENT FOR SAFETY.',
  'THE BUS WAS FULL, SO WE WALKED THE LAST 2 KILOMETRES.',
  'AFTER DINNER WE LISTENED TO THE NEWS ON THE RADIO.',
];

/** Characters that count double in the exam's 200-character passage. */
const DOUBLE = /[0-9.,;?\-=/]/;

/**
 * Length as the exam counts it: letters count 1, figures and punctuation
 * count 2, spaces are not counted.
 */
export function examLength(text: string): number {
  let length = 0;
  for (const char of text) {
    if (char === ' ') continue;
    length += DOUBLE.test(char) ? 2 : 1;
  }
  return length;
}

/** Joins random sentences until the passage reaches the target exam length. */
export function examPassage(targetLength: number, random: Random = Math.random, breakSign = true): string {
  const pool = [...SENTENCES];
  const picked: string[] = [];
  while (examLength(picked.join(' ')) < targetLength) {
    if (pool.length === 0) pool.push(...SENTENCES);
    const [sentence] = pool.splice(Math.floor(random() * pool.length), 1);
    picked.push(sentence);
  }
  // A break sign between paragraphs, as operators send it.
  if (breakSign && picked.length > 2) picked.splice(Math.ceil(picked.length / 2), 0, '=');
  return picked.join(' ');
}
