import type { Settings } from '../state/settings';

/** A page of the app. Shown in the main area; destroyed when you switch away. */
export interface Screen {
  destroy(): void;
  settingsChanged?(settings: Settings): void;
}

export type MountScreen = (root: HTMLElement, settings: Settings) => Screen;
