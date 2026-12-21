/**
 * The Q codes in the ASOC syllabus, from the NIAR study manual (2022).
 * A Q code with "?" asks a question; without it, it answers or advises.
 */
export interface QCode {
  code: string;
  question: string;
  answer: string;
}

export const Q_CODES: readonly QCode[] = [
  { code: 'QRA', question: 'What is the name of your station?', answer: 'The name of my station is …' },
  { code: 'QRG', question: 'What is my exact frequency?', answer: 'Your exact frequency is …' },
  { code: 'QRH', question: 'Does my frequency vary?', answer: 'Your frequency varies.' },
  { code: 'QRI', question: 'How is the tone of my transmission?', answer: 'The tone of your transmission is … (1 good, 2 variable, 3 bad).' },
  { code: 'QRK', question: 'What is the readability of my signals?', answer: 'The readability of your signals is … (1 bad to 5 excellent).' },
  { code: 'QRL', question: 'Are you busy? Is the frequency in use?', answer: 'I am busy. The frequency is in use.' },
  { code: 'QRM', question: 'Are you being interfered with?', answer: 'I am being interfered with (1 not at all to 5 very strongly).' },
  { code: 'QRN', question: 'Are you bothered by atmospherics (static)?', answer: 'I am bothered by atmospherics (1 not at all to 5 very strongly).' },
  { code: 'QRO', question: 'Shall I increase transmitter power?', answer: 'Increase transmitter power.' },
  { code: 'QRS', question: 'Shall I send more slowly?', answer: 'Send more slowly.' },
  { code: 'QRT', question: 'Shall I stop sending?', answer: 'Stop sending.' },
  { code: 'QRU', question: 'Have you anything for me?', answer: 'I have nothing for you.' },
  { code: 'QRV', question: 'Are you ready?', answer: 'I am ready.' },
  { code: 'QRW', question: 'Shall I tell … that you are calling him on … kHz?', answer: 'Please tell … that I am calling him on … kHz.' },
  { code: 'QRX', question: 'When will you call me again?', answer: 'I will call you again at … (also: wait, stand by).' },
  { code: 'QRZ', question: 'Who is calling me?', answer: 'You are being called by …' },
  { code: 'QSA', question: 'What is the strength of my signals?', answer: 'The strength of your signals is … (1 bad to 5 excellent).' },
  { code: 'QSB', question: 'Are my signals fading?', answer: 'Your signals are fading.' },
  { code: 'QSL', question: 'Can you acknowledge (confirm) receipt?', answer: 'I acknowledge (confirm) receipt.' },
  { code: 'QSO', question: 'Can you communicate with … directly?', answer: 'I can communicate with … directly.' },
  { code: 'QSU', question: 'Shall I send or reply on this frequency (or on … kHz)?', answer: 'Send or reply on this frequency (or on … kHz).' },
  { code: 'QSV', question: 'Shall I send a series of Vs (a test signal)?', answer: 'Send a series of Vs (a test signal).' },
  { code: 'QSW', question: 'Will you send on this frequency (or on … kHz)?', answer: 'I am going to send on this frequency (or on … kHz).' },
  { code: 'QSX', question: 'Will you listen to … on … kHz?', answer: 'I am listening to … on … kHz.' },
  { code: 'QSY', question: 'Shall I change to transmission on another frequency?', answer: 'Change to transmission on another frequency (… kHz).' },
  { code: 'QSZ', question: 'Shall I send each word or group more than once?', answer: 'Send each word or group twice.' },
  { code: 'QTC', question: 'How many messages have you to send? (Have you a message for me?)', answer: 'I have … messages for you.' },
  { code: 'QTH', question: 'What is your location?', answer: 'My location is …' },
  { code: 'QTR', question: 'What is the correct time?', answer: 'The correct time is …' },
  { code: 'QUM', question: 'Is the distress traffic over?', answer: 'The distress traffic is over.' },
];

/** One Q code as either its question form ("QRS?") or its answer form ("QRS"). */
export interface QCodeForm {
  text: string;
  meaning: string;
  code: QCode;
  asked: boolean;
}

export function qCodeForms(code: QCode): QCodeForm[] {
  return [
    { text: `${code.code}?`, meaning: code.question, code, asked: true },
    { text: code.code, meaning: code.answer, code, asked: false },
  ];
}

export const ALL_FORMS: readonly QCodeForm[] = Q_CODES.flatMap(qCodeForms);

/** Q codes in the order they are introduced: the ones heard most on the air first. */
export const Q_ORDER: readonly string[] = [
  'QRZ', 'QTH', 'QSL', 'QRM', 'QRN', 'QRS', 'QRT', 'QRV', 'QSB', 'QSY', 'QRL', 'QRX', 'QRK', 'QSA', 'QSO',
  'QRA', 'QRU', 'QRO', 'QSV', 'QTR', 'QRG', 'QRH', 'QRI', 'QSZ', 'QTC', 'QSX', 'QSU', 'QSW', 'QRW', 'QUM',
];

