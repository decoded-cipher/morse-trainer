import { Sidetone } from '../audio/sidetone';
import { KeyingDecoder, type KeyedPart } from '../keying/decoder';
import { IambicKeyer, type IambicMode, type Paddle } from '../keying/iambic';
import { timingFor } from '../morse/timing';
import { CHAR_SETS, charSetById } from '../practice/charsets';
import { randomGroups } from '../practice/generate';
import { compare } from '../scoring/compare';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { $, escapeHtml } from './dom';
import type { Screen } from './screen';

type KeyType = 'straight' | 'iambic';

interface SendOptions {
  keyType: KeyType;
  iambicMode: IambicMode;
  swapPaddles: boolean;
  target: 'free' | string;
}

const OPTIONS_KEY = 'morse-trainer:send';
const DEFAULT_OPTIONS: SendOptions = { keyType: 'straight', iambicMode: 'B', swapPaddles: false, target: 'letters' };
const STRIP_LENGTH = 40;

const DIT_KEYS = new Set(['BracketLeft', 'KeyZ', 'ArrowLeft', 'ControlLeft']);
const DAH_KEYS = new Set(['BracketRight', 'KeyX', 'ArrowRight', 'ControlRight']);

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
  let timing = timingFor(settings.charWpm, settings.effectiveWpm);
  const sidetone = new Sidetone(settings.frequency, settings.volume);

  let decoded = '';
  let target = '';
  let parts: KeyedPart[] = [];
  let straightDown = false;

  root.innerHTML = `
    <section class="card">
      <h2>Send</h2>
      <p class="muted">Key with the spacebar, or press and hold the big key. With paddles, use
        <kbd>Z</kbd>/<kbd>X</kbd>, <kbd>[</kbd>/<kbd>]</kbd>, the arrow keys or the two on-screen paddles.
        The decoder reads you like a listener would, so clean timing means clean copy.</p>

      <div class="row">
        <label class="field">Key
          <select data-role="key-type">
            <option value="straight">Straight key</option>
            <option value="iambic">Iambic paddles</option>
          </select>
        </label>
        <label class="field" data-show="iambic">Mode
          <select data-role="iambic-mode">
            <option value="A">Iambic A</option>
            <option value="B">Iambic B</option>
          </select>
        </label>
        <label class="field check" data-show="iambic">
          <span><input type="checkbox" data-role="swap" /> Swap paddles</span>
        </label>
        <label class="field">Practise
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

      <div class="key-area">
        <button type="button" class="key" data-role="straight-key" data-show="straight" aria-label="Morse key: press and hold">KEY</button>
        <div class="paddles" data-show="iambic">
          <button type="button" class="key paddle" data-paddle="left" aria-label="Left paddle">·</button>
          <button type="button" class="key paddle" data-paddle="right" aria-label="Right paddle">–</button>
        </div>
      </div>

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

    <section class="card">
      <h2>Your timing</h2>
      <p class="muted small">Your last few characters as a tape, with perfect timing underneath. Tones:
        <span class="swatch ok"></span> close <span class="swatch near"></span> a bit off <span class="swatch off"></span> far off.
        Hover over a piece for its length.</p>
      <div class="strip" data-role="strip"></div>
      <div data-role="timing-summary" class="small"></div>
    </section>
  `;

  const keyTypeSelect = $<HTMLSelectElement>(root, '[data-role="key-type"]');
  const modeSelect = $<HTMLSelectElement>(root, '[data-role="iambic-mode"]');
  const swapBox = $<HTMLInputElement>(root, '[data-role="swap"]');
  const targetSelect = $<HTMLSelectElement>(root, '[data-role="target"]');
  const targetBox = $<HTMLDivElement>(root, '[data-role="target-box"]');
  const targetText = $<HTMLParagraphElement>(root, '[data-role="target-text"]');
  const decodedSpan = $<HTMLSpanElement>(root, '[data-role="decoded"]');
  const pendingSpan = $<HTMLSpanElement>(root, '[data-role="pending"]');
  const speedSpan = $<HTMLSpanElement>(root, '[data-role="speed"]');
  const resultBox = $<HTMLDivElement>(root, '[data-role="result"]');
  const strip = $<HTMLDivElement>(root, '[data-role="strip"]');
  const summary = $<HTMLDivElement>(root, '[data-role="timing-summary"]');
  const straightKey = $<HTMLButtonElement>(root, '[data-role="straight-key"]');

  const renderDecoded = () => {
    decodedSpan.textContent = decoded;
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
      : '<p class="muted small">Start keying to see your timing.</p>';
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

  const decoder = new KeyingDecoder(timing, {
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
  });

  const keyDown = () => {
    sidetone.on();
    decoder.keyDown(performance.now());
    renderDecoded();
    straightKey.classList.add('down');
  };
  const keyUp = () => {
    sidetone.off();
    decoder.keyUp(performance.now());
    renderDecoded();
    straightKey.classList.remove('down');
  };

  const keyer = new IambicKeyer({ keyDown, keyUp }, timing.dit, options.iambicMode);

  const ticker = window.setInterval(() => {
    const before = decoder.pending;
    decoder.tick(performance.now());
    if (before !== decoder.pending) renderDecoded();
  }, 20);

  const paddleFor = (side: 'left' | 'right'): Paddle =>
    (side === 'left') !== options.swapPaddles ? 'dit' : 'dah';

  const straightPress = (down: boolean) => {
    if (down === straightDown) return;
    straightDown = down;
    if (down) keyDown();
    else keyUp();
  };

  const applyOptions = () => {
    saveJson(OPTIONS_KEY, options);
    keyTypeSelect.value = options.keyType;
    modeSelect.value = options.iambicMode;
    swapBox.checked = options.swapPaddles;
    targetSelect.value = options.target;
    keyer.mode = options.iambicMode;
    for (const element of root.querySelectorAll<HTMLElement>('[data-show]')) {
      element.hidden = element.dataset.show !== options.keyType;
    }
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

  keyTypeSelect.addEventListener('change', () => {
    options = { ...options, keyType: keyTypeSelect.value as KeyType };
    keyer.stop();
    applyOptions();
  });
  modeSelect.addEventListener('change', () => {
    options = { ...options, iambicMode: modeSelect.value as IambicMode };
    applyOptions();
  });
  swapBox.addEventListener('change', () => {
    options = { ...options, swapPaddles: swapBox.checked };
    applyOptions();
  });
  targetSelect.addEventListener('change', () => {
    options = { ...options, target: targetSelect.value };
    applyOptions();
    newTarget();
    clear();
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
  });

  // Pointer input: works for mouse, touch and pen. Capturing keeps the key down if the finger slides off.
  const bindPointer = (element: HTMLElement, onDown: () => void, onUp: () => void) => {
    element.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      void sidetone.prepare();
      onDown();
    });
    const release = () => onUp();
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.addEventListener('contextmenu', (event) => event.preventDefault());
  };
  bindPointer(straightKey, () => straightPress(true), () => straightPress(false));
  for (const paddle of root.querySelectorAll<HTMLButtonElement>('[data-paddle]')) {
    const side = paddle.dataset.paddle as 'left' | 'right';
    bindPointer(
      paddle,
      () => {
        paddle.classList.add('down');
        keyer.press(paddleFor(side), true);
      },
      () => {
        paddle.classList.remove('down');
        keyer.press(paddleFor(side), false);
      },
    );
  }

  const isTyping = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    return target.matches('input:not([type="checkbox"]), textarea, select') && event.code !== 'Space';
  };

  const onKey = (event: KeyboardEvent) => {
    if (isTyping(event) || event.altKey || event.metaKey) return;
    const down = event.type === 'keydown';
    if (options.keyType === 'straight' && event.code === 'Space') {
      event.preventDefault();
      if (down && event.repeat) return;
      if (down) void sidetone.prepare();
      straightPress(down);
      return;
    }
    if (options.keyType === 'iambic') {
      const side = DIT_KEYS.has(event.code) ? 'left' : DAH_KEYS.has(event.code) ? 'right' : undefined;
      if (!side) return;
      event.preventDefault();
      if (down && event.repeat) return;
      if (down) void sidetone.prepare();
      keyer.press(paddleFor(side), down);
    }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  const onBlur = () => {
    straightPress(false);
    keyer.stop();
  };
  window.addEventListener('blur', onBlur);

  applyOptions();
  newTarget();
  renderDecoded();
  renderStrip();

  return {
    destroy() {
      window.clearInterval(ticker);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
      keyer.stop();
      sidetone.off();
    },
    settingsChanged(next) {
      timing = timingFor(next.charWpm, next.effectiveWpm);
      decoder.setTiming(timing);
      keyer.setSpeed(timing.dit);
      sidetone.configure(next.frequency, next.volume);
      renderDecoded();
    },
  };
}
