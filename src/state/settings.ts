import { EXAM_WPM } from '../morse/timing';
import { loadJson, saveJson } from './storage';

export interface Settings {
  /** How fast each character is sent. */
  charWpm: number;
  /** Overall speed, set by stretching the gaps (Farnsworth). */
  effectiveWpm: number;
  /** Tone pitch in hertz. */
  frequency: number;
  /** 0 to 1. */
  volume: number;
}

/** Characters at 18 wpm so they sound like units, spaced out to the exam's 8 wpm. */
export const DEFAULT_SETTINGS: Settings = {
  charWpm: 18,
  effectiveWpm: EXAM_WPM,
  frequency: 600,
  volume: 0.5,
};

export const LIMITS = {
  charWpm: { min: 5, max: 40, step: 1 },
  effectiveWpm: { min: 3, max: 40, step: 1 },
  frequency: { min: 400, max: 1000, step: 10 },
  volume: { min: 0.05, max: 1, step: 0.05 },
} as const;

const KEY = 'morse-trainer:settings';

function clamp(value: number, { min, max }: { min: number; max: number }, fallback: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, min), max) : fallback;
}

/** Keeps every value in range, and the effective speed no faster than the character speed. */
export function sanitize(settings: Settings): Settings {
  const charWpm = clamp(settings.charWpm, LIMITS.charWpm, DEFAULT_SETTINGS.charWpm);
  return {
    charWpm,
    effectiveWpm: Math.min(clamp(settings.effectiveWpm, LIMITS.effectiveWpm, DEFAULT_SETTINGS.effectiveWpm), charWpm),
    frequency: clamp(settings.frequency, LIMITS.frequency, DEFAULT_SETTINGS.frequency),
    volume: clamp(settings.volume, LIMITS.volume, DEFAULT_SETTINGS.volume),
  };
}

export function loadSettings(): Settings {
  return sanitize(loadJson(KEY, DEFAULT_SETTINGS));
}

export function saveSettings(settings: Settings): void {
  saveJson(KEY, settings);
}
