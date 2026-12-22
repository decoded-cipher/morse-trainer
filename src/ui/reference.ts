import { TonePlayer } from '../audio/tone';
import { decode, encode, unsupportedChars } from '../morse/codec';
import { timingFor, toSegments } from '../morse/timing';
import { CHAR_TO_CODE, PROSIGNS } from '../morse/table';
import type { Settings } from '../state/settings';
import { $, escapeHtml } from './dom';
import { replay } from './fx';
import type { Screen } from './screen';

function codeHtml(code: string): string {
  return `<span class="code">${[...code].map((element) => `<span class="${element === '.' ? 'dot' : 'dash'}"></span>`).join('')}</span>`;
}

/**
 * Reference: the converter from the original app (text to Morse and back,
 * with sound) and a chart of every character, tap to hear.
 */
export function mountReference(root: HTMLElement, initialSettings: Settings): Screen {
  let settings = initialSettings;
  const player = new TonePlayer();
  const play = (text: string, standard = false) =>
    player.play(
      toSegments(text, standard ? timingFor(settings.charWpm) : timingFor(settings.charWpm, settings.effectiveWpm)),
      { frequency: settings.frequency, volume: settings.volume },
    );

  const groups: [string, string[]][] = [
    ['Letters', Object.keys(CHAR_TO_CODE).filter((char) => /[A-Z]/.test(char))],
    ['Figures', Object.keys(CHAR_TO_CODE).filter((char) => /[0-9]/.test(char))],
    ['Punctuation', Object.keys(CHAR_TO_CODE).filter((char) => !/[A-Z0-9]/.test(char))],
  ];

  root.innerHTML = `
    <div class="screen chart-screen">
      <section class="card panel" data-title="Converter">
        <h2>Converter</h2>
        <label class="field copy">Text
          <textarea data-role="text" rows="3" spellcheck="false" placeholder="Type text, e.g. CQ DE VU2ABC"></textarea>
        </label>
        <p class="muted small" data-role="warning"></p>
        <label class="field copy">Morse
          <textarea data-role="morse" rows="3" spellcheck="false" class="morse-text" placeholder="Or type dots and dashes: letters split by spaces, words by /"></textarea>
        </label>
        <div class="row buttons">
          <button type="button" class="primary" data-role="play">Play</button>
          <button type="button" data-role="stop">Stop</button>
          <button type="button" data-role="copy">Copy Morse</button>
          <button type="button" data-role="clear">Clear</button>
        </div>
      </section>

      <section class="card panel" data-title="Chart">
        <h2>Morse chart</h2>
        <p class="muted small">Tap any character to hear it.</p>
        ${groups
          .map(
            ([title, chars]) => `<h3>${title}</h3><div class="chart${title === 'Letters' ? '' : ' wide'}">${chars
              .map(
                (char) => `<button type="button" class="chart-item" data-play="${escapeHtml(char)}">
                  <span class="mono">${escapeHtml(char)}</span>${codeHtml(CHAR_TO_CODE[char])}</button>`,
              )
              .join('')}</div>`,
          )
          .join('')}
        <h3>Prosigns</h3>
        <div class="chart wide">${Object.entries(PROSIGNS)
          .map(
            ([name, code]) => `<button type="button" class="chart-item" data-play="&lt;${name}&gt;">
              <span class="mono">${name}</span>${codeHtml(code)}</button>`,
          )
          .join('')}</div>
      </section>
    </div>
  `;

  const text = $<HTMLTextAreaElement>(root, '[data-role="text"]');
  const morse = $<HTMLTextAreaElement>(root, '[data-role="morse"]');
  const warning = $<HTMLParagraphElement>(root, '[data-role="warning"]');

  text.addEventListener('input', () => {
    morse.value = encode(text.value);
    const bad = unsupportedChars(text.value);
    warning.textContent = bad.length ? `No Morse for: ${bad.join(' ')} (left out)` : '';
  });
  morse.addEventListener('input', () => {
    text.value = decode(morse.value);
    warning.textContent = text.value.includes('*') ? '* marks a pattern that is not a character.' : '';
  });
  $<HTMLButtonElement>(root, '[data-role="play"]').addEventListener('click', () => void play(text.value || decode(morse.value)));
  $<HTMLButtonElement>(root, '[data-role="stop"]').addEventListener('click', () => player.stop());
  const copyButton = $<HTMLButtonElement>(root, '[data-role="copy"]');
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(morse.value);
      copyButton.textContent = 'Copied';
    } catch {
      morse.select();
      copyButton.textContent = 'Press Ctrl+C';
    }
    window.setTimeout(() => (copyButton.textContent = 'Copy Morse'), 1500);
  });
  $<HTMLButtonElement>(root, '[data-role="clear"]').addEventListener('click', () => {
    text.value = '';
    morse.value = '';
    warning.textContent = '';
  });
  root.addEventListener('click', (event) => {
    const item = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-play]');
    if (!item?.dataset.play) return;
    root.querySelectorAll('.chart-item.ping').forEach((other) => other.classList.remove('ping'));
    replay(item, 'ping');
    void play(item.dataset.play, true).finally(() => item.classList.remove('ping'));
  });

  return {
    destroy: () => player.stop(),
    settingsChanged: (next) => {
      settings = next;
    },
  };
}
