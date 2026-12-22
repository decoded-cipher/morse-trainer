import { LIMITS, type Settings, sanitize, saveSettings } from '../state/settings';
import { $ } from './dom';

type Field = keyof Settings;

const FIELDS: { field: Field; label: string; unit: string; format?: (value: number) => string }[] = [
  { field: 'charWpm', label: 'Character speed', unit: 'wpm' },
  { field: 'effectiveWpm', label: 'Overall speed', unit: 'wpm' },
  { field: 'frequency', label: 'Pitch', unit: 'Hz' },
  { field: 'volume', label: 'Volume', unit: '%', format: (value) => String(Math.round(value * 100)) },
];

/**
 * Sliders for speed, pitch and volume. Calls onChange with the new,
 * already saved settings whenever one moves.
 */
export function mountSettingsBar(root: HTMLElement, initial: Settings, onChange: (settings: Settings) => void): void {
  let settings = initial;

  root.innerHTML = `
    <div class="settings">
      ${FIELDS.map(
        ({ field, label }) => `
        <label class="setting">
          <span class="setting-label">${label} <output data-out="${field}"></output></span>
          <input type="range" data-field="${field}"
            min="${LIMITS[field].min}" max="${LIMITS[field].max}" step="${LIMITS[field].step}" />
        </label>`,
      ).join('')}
    </div>
    <p class="muted small">Overall speed below character speed adds Farnsworth spacing: each character sounds fast, with longer gaps between. The exam runs at 8 wpm overall.</p>
  `;

  const render = () => {
    for (const { field, unit, format } of FIELDS) {
      $<HTMLInputElement>(root, `[data-field="${field}"]`).value = String(settings[field]);
      $<HTMLOutputElement>(root, `[data-out="${field}"]`).textContent = `${format ? format(settings[field]) : settings[field]} ${unit}`;
    }
  };

  root.addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement;
    const field = input.dataset.field as Field | undefined;
    if (!field) return;
    settings = sanitize({ ...settings, [field]: Number(input.value) });
    // Raising overall speed past character speed pulls character speed up with it.
    if (field === 'effectiveWpm' && Number(input.value) > settings.charWpm) {
      settings = sanitize({ ...settings, charWpm: Number(input.value), effectiveWpm: Number(input.value) });
    }
    saveSettings(settings);
    render();
    onChange(settings);
  });

  render();
}
