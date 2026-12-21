import { TonePlayer } from '../audio/tone';
import { EXAM_WPM, type Timing, timingFor, toSegments } from '../morse/timing';
import { examLength, examPassage } from '../practice/passages';
import { compare, type Comparison } from '../scoring/compare';
import { charStartTimes, errorTimes, judge, longestCleanStretch, textDuration, type Verdict } from '../scoring/exam';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { playUnlock, playWrong } from '../game/sounds';
import { $, escapeHtml } from './dom';
import { createKeyInput, KEY_HELP, type KeyInput } from './key-input';
import type { Screen } from './screen';

type TestKind = 'receive' | 'send';

interface HistoryEntry {
  at: string;
  kind: TestKind;
  errors: number;
  cleanSeconds: number;
  passed: boolean;
  wpm?: number;
}

interface ExamOptions {
  /** Plain 8 wpm, like the exam, or Farnsworth using your character speed. */
  style: 'plain' | 'farnsworth';
}

const HISTORY_KEY = 'morse-trainer:exam-history';
const OPTIONS_KEY = 'morse-trainer:exam';
const PASSAGE_LENGTH = 200;
const PRACTICE_LENGTH = 40;

function loadHistory(): HistoryEntry[] {
  return loadJson<{ entries: HistoryEntry[] }>(HISTORY_KEY, { entries: [] }).entries;
}

function formatTime(ms: number): string {
  const seconds = Math.max(Math.round(ms / 1000), 0);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function marksHtml(result: Comparison, side: 'receive' | 'send'): string {
  return result.marks
    .map((mark) => {
      if (mark.kind === 'correct') return escapeHtml(mark.sent);
      if (mark.kind === 'extra')
        return `<span class="mark extra" title="${side === 'receive' ? 'Not sent' : 'Not in the passage'}">${escapeHtml(mark.copied)}</span>`;
      const title = mark.kind === 'wrong' ? `${side === 'receive' ? 'You wrote' : 'Decoded as'} ${escapeHtml(mark.copied)}` : side === 'receive' ? 'Missed' : 'Not sent';
      return `<span class="mark ${mark.kind}" title="${title}">${escapeHtml(mark.sent)}</span>`;
    })
    .join('');
}

/**
 * A mock of the ASOC (General) Morse test: a 200-character plain-language
 * passage at 8 wpm, about five minutes each way, marked with the real rule:
 * pass with 5 errors or fewer, or with any one minute free of errors.
 */
export function mountExam(root: HTMLElement, initialSettings: Settings): Screen {
  let settings = initialSettings;
  let options = loadJson<ExamOptions>(OPTIONS_KEY, { style: 'plain' });
  let history = loadHistory();
  const player = new TonePlayer();
  let keyInput: KeyInput | undefined;
  let clock: number | undefined;
  let cancelled = false;

  const examTiming = (): Timing =>
    options.style === 'plain' ? timingFor(EXAM_WPM) : timingFor(Math.max(settings.charWpm, EXAM_WPM), EXAM_WPM);

  root.innerHTML = `
    <div class="screen">
    <div class="card panel" data-title="Test">
    <section data-role="setup">
      <h2>Exam simulator</h2>
      <p class="muted small">The General grade Morse test (NIAR manual): a 200-character plain-language passage
        at <strong>8 wpm</strong>, about five minutes. <strong>Pass</strong> with 5 errors or fewer, <em>or</em> one
        full minute without an error. Receiving and sending must both pass in one sitting.</p>
      <div class="row">
        <label class="field">Sound
          <select data-role="style">
            <option value="plain">Plain 8 wpm, like the exam</option>
            <option value="farnsworth">Farnsworth: my character speed, 8 wpm overall</option>
          </select>
        </label>
      </div>
      <div class="row buttons">
        <button type="button" class="primary" data-role="start-receive">Start receiving test</button>
        <button type="button" class="primary" data-role="start-send">Start sending test</button>
      </div>
      <p class="muted small">Passages use . , ; ? - and the break sign (-...-), written as =.</p>
    </section>

    <section data-role="run" hidden></section>
    </div>

    <section class="card panel" data-title="Results">
      <h2>Your results</h2>
      <div data-role="history"></div>
    </section>
    </div>
  `;

  const setup = $<HTMLElement>(root, '[data-role="setup"]');
  const run = $<HTMLElement>(root, '[data-role="run"]');
  const historyBox = $<HTMLDivElement>(root, '[data-role="history"]');
  const styleSelect = $<HTMLSelectElement>(root, '[data-role="style"]');
  styleSelect.value = options.style;
  styleSelect.addEventListener('change', () => {
    options = { style: styleSelect.value as ExamOptions['style'] };
    saveJson(OPTIONS_KEY, options);
  });

  const renderHistory = () => {
    if (history.length === 0) {
      historyBox.innerHTML = '<p class="muted">No tests yet. Your results will be listed here.</p>';
      return;
    }
    const recent = history.slice(-20).reverse();
    const passedBoth = (() => {
      // Same sitting: a passed receive and a passed send within an hour of each other.
      for (const entry of history) {
        if (entry.kind !== 'receive' || !entry.passed) continue;
        const t = Date.parse(entry.at);
        if (history.some((other) => other.kind === 'send' && other.passed && Math.abs(Date.parse(other.at) - t) < 3_600_000)) return true;
      }
      return false;
    })();
    historyBox.innerHTML = `
      ${passedBoth ? '<p class="pass-banner">You have passed both tests in one sitting at least once.</p>' : ''}
      <div class="table-wrap"><table class="history">
        <thead><tr><th>When</th><th>Test</th><th>Errors</th><th>Best clean stretch</th><th>Speed</th><th>Result</th></tr></thead>
        <tbody>${recent
          .map(
            (entry) => `<tr>
              <td>${new Date(entry.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
              <td>${entry.kind === 'receive' ? 'Receiving' : 'Sending'}</td>
              <td>${entry.errors}</td>
              <td>${formatTime(entry.cleanSeconds * 1000)}</td>
              <td>${entry.wpm ? `${entry.wpm.toFixed(1)} wpm` : '8 wpm'}</td>
              <td class="${entry.passed ? 'pass' : 'fail'}">${entry.passed ? 'Pass' : 'Fail'}</td>
            </tr>`,
          )
          .join('')}</tbody>
      </table></div>
      <p class="muted small"><button type="button" class="link" data-role="clear-history">Clear results</button></p>
    `;
  };
  historyBox.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).dataset.role !== 'clear-history') return;
    history = [];
    saveJson(HISTORY_KEY, { entries: history });
    renderHistory();
  });

  const record = (entry: Omit<HistoryEntry, 'at'>) => {
    history = [...history, { ...entry, at: new Date().toISOString() }].slice(-100);
    saveJson(HISTORY_KEY, { entries: history });
    renderHistory();
  };

  const stopClock = () => {
    window.clearInterval(clock);
    clock = undefined;
  };

  const finishRun = () => {
    stopClock();
    player.stop();
    keyInput?.destroy();
    keyInput = undefined;
  };

  const showSetup = () => {
    finishRun();
    run.hidden = true;
    setup.hidden = false;
  };

  const announce = (verdict: Verdict) => void (verdict.passed ? playUnlock : playWrong)(Math.min(settings.volume, 0.4));

  const resultHtml = (verdict: Verdict, result: Comparison, side: TestKind, passage: string) => `
    <p class="verdict ${verdict.passed ? 'pass' : 'fail'}">${verdict.passed ? 'Pass' : 'Not yet'}</p>
    <p>${escapeHtml(verdict.reason)}</p>
    <p class="muted small">The passage, with your ${side === 'receive' ? 'copy' : 'sending'} marked:</p>
    <p class="sent passage">${marksHtml(result, side)}</p>
    <p class="muted small legend"><span class="mark wrong">wrong</span> <span class="mark missed">${side === 'receive' ? 'missed' : 'not sent'}</span> <span class="mark extra">extra</span></p>
    <div class="row buttons">
      <button type="button" class="primary" data-role="again">Try another passage</button>
      <button type="button" data-role="back">Back</button>
    </div>
    <details class="small"><summary>Show the passage as plain text</summary><p>${escapeHtml(passage)}</p></details>
  `;

  const bindResultButtons = (kind: TestKind) => {
    $<HTMLButtonElement>(run, '[data-role="again"]').addEventListener('click', () => (kind === 'receive' ? startReceive() : startSend()));
    $<HTMLButtonElement>(run, '[data-role="back"]').addEventListener('click', showSetup);
  };

  // ---------- Receiving ----------

  const startReceive = async () => {
    finishRun();
    cancelled = false;
    setup.hidden = true;
    run.hidden = false;
    const timing = examTiming();
    const practice = examPassage(PRACTICE_LENGTH, Math.random, false);
    const passage = examPassage(PASSAGE_LENGTH);
    const total = textDuration(passage, timing);

    run.innerHTML = `
      <h2>Receiving test</h2>
      <p class="stage" data-role="stage">Practice piece: about one minute, not marked. Get settled.</p>
      <p class="clock" data-role="clock"></p>
      <label class="field copy">Your copy
        <textarea data-role="copy" rows="7" autocomplete="off" autocapitalize="characters" spellcheck="false"></textarea>
      </label>
      <div class="row buttons">
        <button type="button" data-role="finish" hidden>Finish and mark</button>
        <button type="button" data-role="cancel">Stop test</button>
      </div>
    `;
    const stage = $<HTMLParagraphElement>(run, '[data-role="stage"]');
    const clockText = $<HTMLParagraphElement>(run, '[data-role="clock"]');
    const copy = $<HTMLTextAreaElement>(run, '[data-role="copy"]');
    const finishButton = $<HTMLButtonElement>(run, '[data-role="finish"]');
    $<HTMLButtonElement>(run, '[data-role="cancel"]').addEventListener('click', () => {
      cancelled = true;
      showSetup();
    });
    copy.focus();

    const play = (text: string) =>
      player.play(toSegments(text, timing), { frequency: settings.frequency, volume: settings.volume });

    await play(practice);
    if (cancelled) return;

    stage.textContent = 'Get ready: the test starts in 5 seconds. Your copy box will be cleared.';
    await new Promise((resolve) => window.setTimeout(resolve, 5000));
    if (cancelled) return;

    copy.value = '';
    copy.focus();
    stage.textContent = 'Test running. Keep writing; skip anything you miss.';
    const started = performance.now();
    clock = window.setInterval(() => {
      clockText.textContent = `${formatTime(performance.now() - started)} / ${formatTime(total)}`;
    }, 250);
    await play(passage);
    if (cancelled) return;
    stopClock();
    clockText.textContent = `${formatTime(total)} / ${formatTime(total)}`;
    stage.textContent = 'Sending finished. Tidy up anything you know you missed, then mark it.';
    finishButton.hidden = false;
    finishButton.focus();

    finishButton.addEventListener('click', () => {
      const result = compare(passage, copy.value);
      const errors = errorTimes(result, charStartTimes(passage, timing), 'sent');
      const clean = longestCleanStretch(errors, 0, total);
      const verdict = judge(result.errors, clean);
      announce(verdict);
      record({ kind: 'receive', errors: result.errors, cleanSeconds: Math.floor(clean / 1000), passed: verdict.passed });
      run.innerHTML = `<h2>Receiving test</h2>${resultHtml(verdict, result, 'receive', passage)}`;
      bindResultButtons('receive');
    });
  };

  // ---------- Sending ----------

  const startSend = () => {
    finishRun();
    setup.hidden = true;
    run.hidden = false;
    const passage = examPassage(PASSAGE_LENGTH);
    let decoded = '';
    const times: number[] = [];
    let firstKey: number | undefined;
    let lastKey = 0;

    run.innerHTML = `
      <h2>Sending test</h2>
      <details class="small"><summary>How this works</summary><p class="muted">${KEY_HELP}</p><p class="muted">Send the passage at 8 wpm or faster. The clock starts with your first key press.
        Send the break sign as -...-. Set the speed in Settings to roughly how fast you send, so the decoder reads you well.</p></details>
      <div class="row" data-role="key-controls"></div>
      <p class="target-text passage" data-role="passage">${escapeHtml(passage)}</p>
      <div data-role="key-area"></div>
      <p class="clock" data-role="clock">0:00</p>
      <div class="decoded-box">
        <span class="muted small">Decoded</span>
        <p class="decoded"><span data-role="decoded"></span><span class="pending" data-role="pending"></span><span class="caret"></span></p>
      </div>
      <div class="row buttons">
        <button type="button" class="primary" data-role="finish">Finish and mark</button>
        <button type="button" data-role="cancel">Stop test</button>
      </div>
    `;
    const decodedSpan = $<HTMLSpanElement>(run, '[data-role="decoded"]');
    const pendingSpan = $<HTMLSpanElement>(run, '[data-role="pending"]');
    const clockText = $<HTMLParagraphElement>(run, '[data-role="clock"]');
    $<HTMLButtonElement>(run, '[data-role="cancel"]').addEventListener('click', showSetup);

    const render = () => {
      decodedSpan.textContent = decoded;
      pendingSpan.textContent = keyInput?.decoder.pending ?? '';
    };

    keyInput = createKeyInput($(run, '[data-role="key-controls"]'), $(run, '[data-role="key-area"]'), settings, {
      onChar: (char) => {
        decoded += char;
        times.push(performance.now() - (firstKey ?? 0));
        render();
      },
      onSpace: () => {
        if (decoded && !decoded.endsWith(' ')) {
          decoded += ' ';
          times.push(performance.now() - (firstKey ?? 0));
        }
        render();
      },
      onPart: (part) => {
        if (part.kind === 'dit' || part.kind === 'dah') lastKey = performance.now();
      },
      onChange: () => {
        if (firstKey === undefined && keyInput?.decoder.pending) {
          firstKey = performance.now() - 200;
          clock = window.setInterval(() => {
            clockText.textContent = formatTime(performance.now() - (firstKey ?? 0));
          }, 250);
        }
        render();
      },
    });

    $<HTMLButtonElement>(run, '[data-role="finish"]').addEventListener('click', () => {
      keyInput?.decoder.finish();
      const end = lastKey || performance.now();
      const elapsed = firstKey === undefined ? 0 : end - firstKey;
      const sent = decoded.trim();
      finishRun();
      const result = compare(passage, sent);
      const errors = errorTimes(result, times, 'copied');
      const clean = longestCleanStretch(errors, 0, elapsed);
      const wpm = elapsed > 0 ? examLength(sent) / 5 / (elapsed / 60_000) : 0;
      const verdict = judge(result.errors, clean, wpm);
      announce(verdict);
      record({ kind: 'send', errors: result.errors, cleanSeconds: Math.floor(clean / 1000), passed: verdict.passed, wpm });
      run.innerHTML = `<h2>Sending test</h2>
        <p class="muted">Time ${formatTime(elapsed)} · speed ${wpm.toFixed(1)} wpm (exam counting)</p>
        ${resultHtml(verdict, result, 'send', passage)}`;
      bindResultButtons('send');
    });
  };

  $<HTMLButtonElement>(root, '[data-role="start-receive"]').addEventListener('click', () => void startReceive());
  $<HTMLButtonElement>(root, '[data-role="start-send"]').addEventListener('click', startSend);

  renderHistory();

  return {
    destroy: () => {
      cancelled = true;
      finishRun();
    },
    settingsChanged: (next) => {
      settings = next;
      keyInput?.settingsChanged(next);
    },
  };
}
