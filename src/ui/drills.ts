import { TonePlayer } from '../audio/tone';
import { timingFor, toSegments } from '../morse/timing';
import { randomCallsign } from '../practice/callsigns';
import { Progress, type ProgressState } from '../game/progress';
import { playRight, playUnlock, playWrong } from '../game/sounds';
import { ALL_FORMS, Q_CODES, Q_ORDER, type QCodeForm, qCodeForms } from '../practice/qcodes';
import { randomQso, type QsoLine } from '../practice/qso';
import { compare, normalizeCopy } from '../scoring/compare';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { $, escapeHtml } from './dom';
import type { Screen } from './screen';

type QMode = 'hear' | 'type';
type CopyMode = 'callsign' | 'qso';

interface DrillOptions {
  qMode: QMode;
  copyMode: CopyMode;
}

const OPTIONS_KEY = 'morse-trainer:drills';
const DEFAULT_OPTIONS: DrillOptions = { qMode: 'hear', copyMode: 'callsign' };

/** Prosigns are copied as plain letters: <SK> is written SK. */
const plainProsigns = (text: string) => text.replace(/<([A-Z]+)>/g, '$1');

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const qProgressKey = (mode: QMode) => `morse-trainer:qcodes:${mode}`;

function formFor(code: string): QCodeForm {
  const entry = Q_CODES.find((q) => q.code === code) ?? Q_CODES[0];
  const forms = qCodeForms(entry);
  return forms[Math.floor(Math.random() * forms.length)];
}

/**
 * Drills on what the exam and real contacts are made of: Q codes in both
 * directions, callsigns, and the lines of a typical CW contact.
 */
export function mountDrills(root: HTMLElement, initialSettings: Settings): Screen {
  let settings = initialSettings;
  let options = loadJson(OPTIONS_KEY, DEFAULT_OPTIONS);
  const player = new TonePlayer();
  const play = (text: string) =>
    player.play(toSegments(text, timingFor(settings.charWpm, settings.effectiveWpm)), {
      frequency: settings.frequency,
      volume: settings.volume,
    });
  const save = () => saveJson(OPTIONS_KEY, options);

  root.innerHTML = `
    <div class="screen">
      <section class="card panel" data-title="Q codes">
        <div class="learn-top">
          <h2>Q codes <details class="help"><summary aria-label="About Q codes">?</summary><p>With <strong>?</strong> a Q code asks; without, it answers. QRS? = "shall I send slower?"; QRS = "send slower".
            You start with three codes; a new one joins once the newest is learned and you get three in a row. The code is shown until you learn it, then it's sound only.</p></details></h2>
          <select data-role="q-mode" aria-label="How to practise">
            <option value="hear">Hear it, pick the meaning</option>
            <option value="type">Read the meaning, type it</option>
          </select>
        </div>
        <div class="lights" data-role="q-lights" aria-label="Q code progress"></div>
        <p class="muted small learn-status" data-role="q-status"></p>
        <div data-role="q-body" class="q-body"></div>
        <p class="muted small" data-role="q-score"></p>
      </section>

      <section class="card panel" data-title="Callsigns & QSOs">
        <h2>Callsigns and contacts</h2>
        <div class="row">
          <label class="field">Practise
            <select data-role="copy-mode">
              <option value="callsign">Callsigns</option>
              <option value="qso">Lines of a contact (QSO)</option>
            </select>
          </label>
          <button type="button" class="primary" data-role="copy-play">Play</button>
          <button type="button" data-role="copy-replay" disabled>Replay</button>
        </div>
        <label class="field copy">What you heard
          <input type="text" class="copy-line" data-role="copy" autocomplete="off" autocapitalize="characters" spellcheck="false" />
        </label>
        <div class="row buttons">
          <button type="button" data-role="copy-check" disabled>Check</button>
          <span class="muted small">Enter checks · write prosigns as letters: SK, KN</span>
        </div>
        <div data-role="copy-result" class="result" aria-live="polite"></div>
        <p class="muted small" data-role="copy-score"></p>
      </section>
    </div>
  `;

  // ---------- Q codes ----------

  const qModeSelect = $<HTMLSelectElement>(root, '[data-role="q-mode"]');
  const qBody = $<HTMLDivElement>(root, '[data-role="q-body"]');
  const qScoreText = $<HTMLParagraphElement>(root, '[data-role="q-score"]');
  let qScore = { right: 0, total: 0 };
  let qProgress = new Progress(Q_ORDER, loadJson<Partial<ProgressState>>(qProgressKey(options.qMode), {}));
  let form: QCodeForm = formFor(qProgress.pick());
  let answered = false;
  const qLights = $<HTMLDivElement>(root, '[data-role="q-lights"]');
  const qStatus = $<HTMLParagraphElement>(root, '[data-role="q-status"]');

  const renderQLights = () => {
    const playing = new Set(qProgress.playing);
    qLights.innerHTML = Q_ORDER.map((code) => {
      const state = qProgress.isLearned(code) ? 'learned' : playing.has(code) ? 'playing' : 'locked';
      return `<span class="light q ${state}${code === form.code.code ? ' current' : ''}" title="${code}">${code.slice(1)}</span>`;
    }).join('');
    qStatus.textContent = `${qProgress.learnedCount} of ${Q_ORDER.length} learned · ${qProgress.playing.length} in play`;
  };

  const renderQScore = () => {
    qScoreText.textContent = qScore.total ? `${qScore.right}/${qScore.total} right this session` : '';
  };

  const revealHtml = (current: QCodeForm) => `
    <div class="reveal">
      <p><strong class="mono">${escapeHtml(current.code.code)}?</strong> ${escapeHtml(current.code.question)}</p>
      <p><strong class="mono">${escapeHtml(current.code.code)}</strong> ${escapeHtml(current.code.answer)}</p>
    </div>`;

  const nextQ = () => {
    form = formFor(qProgress.pick(Math.random, form.code.code));
    answered = false;
    renderQLights();
    const learned = qProgress.isLearned(form.code.code);
    if (options.qMode === 'hear') {
      // Distractors: other codes in play first, often including this code's other form (the common mix-up).
      const sibling = ALL_FORMS.find((other) => other.code === form.code && other.text !== form.text);
      const inPlay = new Set(qProgress.playing);
      const candidates = shuffle(ALL_FORMS.filter((other) => other.code !== form.code)).sort(
        (a, b) => Number(inPlay.has(b.code.code)) - Number(inPlay.has(a.code.code)),
      );
      const others = candidates.slice(0, sibling && Math.random() < 0.5 ? 2 : 3);
      const choices = shuffle([form, ...others, ...(others.length === 2 && sibling ? [sibling] : [])]);
      qBody.innerHTML = `
        <div class="q-prompt">
          <span class="q-code ${learned ? 'hidden-code' : ''}">${learned ? '♪' : escapeHtml(form.text)}</span>
          <button type="button" class="primary" data-role="q-play">Play again</button>
          <button type="button" data-role="q-next">Skip</button>
        </div>
        <div class="choices">${choices
          .map((choice) => `<button type="button" class="choice" data-text="${escapeHtml(choice.text)}">${escapeHtml(choice.meaning)}</button>`)
          .join('')}</div>
        <div data-role="q-feedback"></div>`;
      void play(form.text);
    } else {
      qBody.innerHTML = `
        <p class="prompt">${escapeHtml(form.meaning)}</p>
        ${learned ? '' : `<p class="muted small">Hint: starts with <span class="mono">${escapeHtml(form.code.code.slice(0, 2))}…</span>${form.asked ? ', and it is a question' : ''}</p>`}
        <div class="row">
          <input type="text" class="copy-line" data-role="q-input" placeholder="e.g. QRS?" autocomplete="off" autocapitalize="characters" spellcheck="false" />
          <button type="button" class="primary" data-role="q-submit">Check</button>
          <button type="button" data-role="q-next">Next</button>
        </div>
        <div data-role="q-feedback"></div>`;
      $<HTMLInputElement>(qBody, '[data-role="q-input"]').focus();
    }
  };

  const markQ = (correct: boolean, given: string) => {
    if (answered) return;
    answered = true;
    qScore = { right: qScore.right + (correct ? 1 : 0), total: qScore.total + 1 };
    renderQScore();
    const outcome = qProgress.record(form.code.code, correct);
    saveJson(qProgressKey(options.qMode), qProgress.state);
    if (outcome.added) void playUnlock(Math.min(settings.volume, 0.4));
    else if (correct) void playRight(Math.min(settings.volume, 0.4));
    else void playWrong(Math.min(settings.volume, 0.4));
    renderQLights();
    $<HTMLDivElement>(qBody, '[data-role="q-feedback"]').innerHTML = `
      <div class="feedback-row">
        <p class="${correct ? 'good' : 'bad'}"><strong>${correct ? 'Right' : 'Not quite'}:</strong>
          <span class="mono">${escapeHtml(form.text)}</span>${correct || !given ? '' : ` (you gave <span class="mono">${escapeHtml(given)}</span>)`}
          ${outcome.added ? `<br /><strong class="good">New code: ${escapeHtml(outcome.added)}</strong>` : ''}</p>
        <button type="button" class="primary" data-role="q-next">Next</button>
      </div>
      ${correct ? '' : revealHtml(form)}`;
    $<HTMLButtonElement>(qBody, '[data-role="q-feedback"] [data-role="q-next"]').focus();
    if (options.qMode === 'type') window.setTimeout(() => void play(form.text), 500);
  };

  qBody.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const choice = target.closest<HTMLButtonElement>('.choice');
    if (choice && !answered) {
      const correct = choice.dataset.text === form.text;
      choice.classList.add(correct ? 'right' : 'wrong');
      qBody.querySelector<HTMLButtonElement>(`.choice[data-text="${CSS.escape(form.text)}"]`)?.classList.add('right');
      markQ(correct, '');
    }
    if (target.dataset.role === 'q-play') void play(form.text);
    if (target.dataset.role === 'q-next') nextQ();
    if (target.dataset.role === 'q-submit') {
      const given = normalizeCopy($<HTMLInputElement>(qBody, '[data-role="q-input"]').value).replace(/\s/g, '');
      markQ(given === form.text, given);
    }
  });
  qBody.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || (event.target as HTMLElement).dataset.role !== 'q-input') return;
    event.preventDefault();
    if (answered) nextQ();
    else $<HTMLButtonElement>(qBody, '[data-role="q-submit"]').click();
  });
  qModeSelect.value = options.qMode;
  qModeSelect.addEventListener('change', () => {
    options = { ...options, qMode: qModeSelect.value as QMode };
    save();
    qModeSelect.blur();
    qProgress = new Progress(Q_ORDER, loadJson<Partial<ProgressState>>(qProgressKey(options.qMode), {}));
    nextQ();
  });

  // ---------- Callsigns and QSO lines ----------

  const copyModeSelect = $<HTMLSelectElement>(root, '[data-role="copy-mode"]');
  const playButton = $<HTMLButtonElement>(root, '[data-role="copy-play"]');
  const replayButton = $<HTMLButtonElement>(root, '[data-role="copy-replay"]');
  const checkButton = $<HTMLButtonElement>(root, '[data-role="copy-check"]');
  const copyInput = $<HTMLInputElement>(root, '[data-role="copy"]');
  const copyResult = $<HTMLDivElement>(root, '[data-role="copy-result"]');
  const copyScoreText = $<HTMLParagraphElement>(root, '[data-role="copy-score"]');
  let copyScore = { right: 0, total: 0 };
  let current = '';
  let qsoLines: QsoLine[] = [];
  let qsoIndex = 0;
  let line: QsoLine | undefined;

  const nextItem = () => {
    if (options.copyMode === 'callsign') {
      current = randomCallsign();
      line = undefined;
    } else {
      if (qsoIndex >= qsoLines.length) {
        qsoLines = randomQso();
        qsoIndex = 0;
      }
      line = qsoLines[qsoIndex++];
      current = line.text;
    }
    copyInput.value = '';
    copyResult.innerHTML = '';
    replayButton.disabled = false;
    checkButton.disabled = false;
    playButton.textContent = options.copyMode === 'qso' ? 'Next line' : 'Next';
    copyInput.focus();
    void play(current);
  };

  const checkCopy = () => {
    if (!current || checkButton.disabled) return;
    checkButton.disabled = true;
    player.stop();
    const result = compare(plainProsigns(current), copyInput.value);
    const perfect = result.errors === 0;
    void (perfect ? playRight : playWrong)(Math.min(settings.volume, 0.4));
    copyScore = { right: copyScore.right + (perfect ? 1 : 0), total: copyScore.total + 1 };
    copyScoreText.textContent = `${copyScore.right}/${copyScore.total} copied perfectly this session`;
    copyResult.innerHTML = `
      <p class="${perfect ? 'good' : 'bad'}"><strong>${perfect ? 'Perfect' : `${result.errors} error${result.errors === 1 ? '' : 's'}`}</strong></p>
      <p class="sent">${result.marks
        .map((mark) =>
          mark.kind === 'correct' ? escapeHtml(mark.sent) : `<span class="mark ${mark.kind}">${escapeHtml(mark.kind === 'extra' ? mark.copied : mark.sent)}</span>`,
        )
        .join('')}</p>
      ${line ? `<p class="muted small">${escapeHtml(line.meaning)}</p>` : ''}`;
  };

  copyModeSelect.value = options.copyMode;
  copyModeSelect.addEventListener('change', () => {
    options = { ...options, copyMode: copyModeSelect.value as CopyMode };
    save();
    qsoLines = [];
    qsoIndex = 0;
    current = '';
    copyResult.innerHTML = '';
    playButton.textContent = 'Play';
    replayButton.disabled = true;
    checkButton.disabled = true;
    copyModeSelect.blur();
  });
  playButton.addEventListener('click', nextItem);
  replayButton.addEventListener('click', () => void play(current));
  checkButton.addEventListener('click', checkCopy);
  copyInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (checkButton.disabled && current) nextItem();
    else checkCopy();
  });

  // Start the Q code panel ready, without playing until asked.
  renderQLights();
  if (options.qMode === 'hear') {
    qBody.innerHTML = `<div class="row buttons"><button type="button" class="primary" data-role="q-next">Start</button></div>`;
  } else {
    nextQ();
  }

  return {
    destroy: () => player.stop(),
    settingsChanged: (next) => {
      settings = next;
    },
  };
}
