import type { KeyedPart } from '../keying/decoder';
import { CHAR_SETS, charSetById } from '../practice/charsets';
import { randomGroups } from '../practice/generate';
import { compare } from '../scoring/compare';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { $, escapeHtml } from './dom';
import { burst, showDecoded } from './fx';
import { createKeyInput } from './key-input';
import { keyHelp } from './keys-panel';
import type { Screen } from './screen';

interface SendOptions {
  target: 'free' | string;
}

const OPTIONS_KEY = 'morse-trainer:send';
const DEFAULT_OPTIONS: SendOptions = { target: 'letters' };
const STRIP_LENGTH = 40;

/** How far off ideal a tone or gap is, as a CSS class. */
function accuracyClass(part: KeyedPart): string {
  const ratio = part.ms / part.idealMs;
  if (ratio > 0.75 && ratio < 1.33) return 'ok';
  if (ratio > 0.55 && ratio < 1.8) return 'near';
  return 'off';
}

function describePart(part: KeyedPart): string {
  const names: Record<KeyedPart['kind'], string> = {
    dit: 'Dit',
    dah: 'Dah',
    'element-gap': 'Gap inside a character',
    'char-gap': 'Gap between characters',
    'word-gap': 'Gap between words',
  };
  return `${names[part.kind]}: ${Math.round(part.ms)} ms (ideal ${Math.round(part.idealMs)} ms)`;
}

/**
 * Send practice: key with a straight key (spacebar, touch) or iambic paddles,
 * hear your sidetone, see what you sent decoded live, and how even your
 * timing is.
 */
export function mountSend(root: HTMLElement, settings: Settings): Screen {
  let options = loadJson(OPTIONS_KEY, DEFAULT_OPTIONS);

  let decoded = '';
  let target = '';
  let parts: KeyedPart[] = [];

  root.innerHTML = `
    <div class="screen">
    <section class="card panel" data-title="Key">
      <h2>Send <details class="help" data-role="help"><summary aria-label="How to key">?</summary><p></p></details></h2>

      <div class="row">
        <div class="row inline" data-role="key-controls"></div>
        <label class="field practise">Practise
          <select data-role="target">
            <option value="free">Free keying</option>
            ${CHAR_SETS.map((set) => `<option value="${set.id}">Copy: ${escapeHtml(set.label.toLowerCase())}</option>`).join('')}
          </select>
        </label>
      </div>

      <div class="target" data-role="target-box" hidden>
        <span class="muted small">Send this</span>
        <p class="target-text" data-role="target-text"></p>
        <div class="row buttons">
          <button type="button" data-role="new-target">New text</button>
          <button type="button" class="primary" data-role="done">Done, check it</button>
        </div>
      </div>

      <div data-role="key-area"></div>

      <div class="decoded-box">
        <span class="muted small">You sent</span>
        <p class="decoded"><span data-role="decoded"></span><span class="pending" data-role="pending"></span><span class="caret"></span></p>
        <div class="row buttons">
          <button type="button" data-role="clear">Clear</button>
          <span class="muted small" data-role="speed"></span>
        </div>
      </div>

      <div data-role="result" class="result" aria-live="polite"></div>
    </section>

    <section class="card panel" data-title="Timing">
      <h2>Your timing</h2>
      <p class="muted small">Your last few characters as a tape, with perfect timing underneath. Tones:
        <span class="swatch ok"></span> close <span class="swatch near"></span> a bit off <span class="swatch off"></span> far off.
        Hover over a piece for its length.</p>
      <div class="strip" data-role="strip"></div>
      <div data-role="timing-summary" class="small"></div>
    </section>
    </div>
  `;

  const targetSelect = $<HTMLSelectElement>(root, '[data-role="target"]');
  const targetBox = $<HTMLDivElement>(root, '[data-role="target-box"]');
  const targetText = $<HTMLParagraphElement>(root, '[data-role="target-text"]');
  const decodedSpan = $<HTMLSpanElement>(root, '[data-role="decoded"]');
  const pendingSpan = $<HTMLSpanElement>(root, '[data-role="pending"]');
  const speedSpan = $<HTMLSpanElement>(root, '[data-role="speed"]');
  const resultBox = $<HTMLDivElement>(root, '[data-role="result"]');
  const strip = $<HTMLDivElement>(root, '[data-role="strip"]');
  const help = $<HTMLDetailsElement>(root, '[data-role="help"]');
  // Built when opened, so it names the keys chosen in Settings.
  help.addEventListener('toggle', () => {
    $<HTMLParagraphElement>(help, 'p').innerHTML = `${keyHelp()} The decoder reads you like a listener would, so clean timing means clean copy.`;
  });
  const summary = $<HTMLDivElement>(root, '[data-role="timing-summary"]');

  const renderDecoded = () => {
    showDecoded(decodedSpan, decoded);
    pendingSpan.textContent = decoder.pending;
    speedSpan.textContent = `Your speed: about ${Math.round(1200 / decoder.measuredDitMs)} wpm`;
  };

  const renderStrip = () => {
    const recent = parts.slice(-STRIP_LENGTH);
    // A tape, like the paper strips old telegraph receivers printed: your keying on top, ideal below.
    const pxPerMs = 12 / decoder.measuredDitMs;
    const width = (ms: number) => Math.min(ms * pxPerMs, 120).toFixed(1);
    const row = (ideal: boolean) =>
      recent
        .map((part) => {
          const isTone = part.kind === 'dit' || part.kind === 'dah';
          const ms = ideal ? part.idealMs : part.ms;
          const cls = isTone ? `tone ${ideal ? 'ideal' : accuracyClass(part)}` : `gap ${ideal ? '' : accuracyClass(part)}`;
          return `<span class="seg ${cls}" style="width:${width(ms)}px" title="${describePart(part)}"></span>`;
        })
        .join('');
    strip.innerHTML = recent.length
      ? `<div class="tape-label muted small">You</div><div class="tape">${row(false)}</div>
         <div class="tape-label muted small">Ideal</div><div class="tape">${row(true)}</div>`
      : '<p class="empty">Start keying to see your timing.</p>';
    strip.querySelectorAll('.tape').forEach((tape) => (tape.scrollLeft = tape.scrollWidth));

    const dits = parts.filter((part) => part.kind === 'dit');
    const dahs = parts.filter((part) => part.kind === 'dah');
    const average = (list: KeyedPart[]) => list.reduce((sum, part) => sum + part.ms, 0) / list.length;
    const lines: string[] = [];
    if (dits.length && dahs.length) {
      const ratio = average(dahs) / average(dits);
      const advice = ratio < 2.5 ? 'Your dahs are short; hold them longer.' : ratio > 3.6 ? 'Your dahs are long; shorten them.' : 'Good.';
      lines.push(`Dah is ${ratio.toFixed(1)}× a dit (ideal 3×). ${advice}`);
    }
    const charGaps = parts.filter((part) => part.kind === 'char-gap');
    if (charGaps.length >= 3) {
      const ratio = average(charGaps) / (charGaps[0].idealMs || 1);
      const advice = ratio < 0.75 ? 'Leave a little more space between characters.' : ratio > 1.5 ? 'Your gaps between characters are long.' : 'Good.';
      lines.push(`Gaps between characters are ${Math.round(ratio * 100)}% of ideal. ${advice}`);
    }
    summary.innerHTML = lines.map((line) => `<p>${line}</p>`).join('');
  };

  const input = createKeyInput($(root, '[data-role="key-controls"]'), $(root, '[data-role="key-area"]'), settings, {
    onChar: (char) => {
      decoded += char;
      renderDecoded();
    },
    onSpace: () => {
      if (decoded && !decoded.endsWith(' ')) decoded += ' ';
      renderDecoded();
    },
    onPart: (part) => {
      parts.push(part);
      if (parts.length > 400) parts = parts.slice(-200);
      renderStrip();
    },
    onChange: () => renderDecoded(),
  });
  const decoder = input.decoder;

  const applyOptions = () => {
    saveJson(OPTIONS_KEY, options);
    targetSelect.value = options.target;
    targetBox.hidden = options.target === 'free';
  };

  const newTarget = () => {
    target = options.target === 'free' ? '' : randomGroups(charSetById(options.target).chars, { count: 3, size: 5 });
    targetText.textContent = target;
    resultBox.innerHTML = '';
  };

  const clear = () => {
    decoder.reset();
    decoded = '';
    parts = [];
    resultBox.innerHTML = '';
    renderDecoded();
    renderStrip();
  };

  targetSelect.addEventListener('change', () => {
    options = { ...options, target: targetSelect.value };
    applyOptions();
    newTarget();
    clear();
    targetSelect.blur();
  });

  $<HTMLButtonElement>(root, '[data-role="new-target"]').addEventListener('click', () => {
    newTarget();
    clear();
  });
  $<HTMLButtonElement>(root, '[data-role="clear"]').addEventListener('click', clear);
  $<HTMLButtonElement>(root, '[data-role="done"]').addEventListener('click', () => {
    decoder.finish();
    renderDecoded();
    const result = compare(target, decoded);
    const percent = result.total ? Math.round((result.correct / result.total) * 100) : 0;
    resultBox.innerHTML = `<p class="score"><strong>${percent}%</strong> sent correctly · ${result.errors} error${result.errors === 1 ? '' : 's'}</p>
      <p class="sent">${result.marks
        .map((mark) =>
          mark.kind === 'correct'
            ? escapeHtml(mark.sent)
            : mark.kind === 'extra'
              ? `<span class="mark extra" title="Not in the text">${escapeHtml(mark.copied)}</span>`
              : `<span class="mark ${mark.kind}" title="${mark.kind === 'wrong' ? `Decoded as ${escapeHtml(mark.copied)}` : 'Not sent'}">${escapeHtml(mark.sent)}</span>`,
        )
        .join('')}</p>`;
    if (result.total && !result.errors) burst($(resultBox, '.score strong'), 24);
  });

  applyOptions();
  newTarget();
  renderDecoded();
  renderStrip();

  return {
    destroy: () => input.destroy(),
    settingsChanged(next) {
      input.settingsChanged(next);
      renderDecoded();
    },
  };
}
