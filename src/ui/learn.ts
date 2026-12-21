import { TonePlayer } from '../audio/tone';
import { codeFor } from '../morse/codec';
import { timingFor, toSegments } from '../morse/timing';
import { CHAR_SETS, charSetById } from '../practice/charsets';
import { pickChar, randomGroups } from '../practice/generate';
import { LESSON_COUNT, PASS_PERCENT, lessonChars, lessonWeights, newChars } from '../practice/koch';
import { compare, missedChars } from '../scoring/compare';
import type { Settings } from '../state/settings';
import { type CharStats, loadStats, recordRound, saveStats, weightsFrom } from '../state/stats';
import { loadJson, saveJson } from '../state/storage';
import { $, escapeHtml } from './dom';
import type { Screen } from './screen';

interface LearnState {
  lesson: number;
  best: Record<number, number>;
  drillSet: string;
}

const STATE_KEY = 'morse-trainer:learn';
const DEFAULT_STATE: LearnState = { lesson: 1, best: {}, drillSet: 'lesson' };

/** Shows a code as big dots and dashes. */
function codeHtml(code: string): string {
  return [...code].map((element) => `<span class="${element === '.' ? 'dot' : 'dash'}"></span>`).join('');
}

/**
 * Learn: Koch-method lessons that add one character at a time, and an
 * instant-recognition drill that trains you to know a character the moment
 * you hear it, instead of counting dots.
 */
export function mountLearn(root: HTMLElement, initialSettings: Settings): Screen {
  let settings = initialSettings;
  let state = loadJson(STATE_KEY, DEFAULT_STATE);
  let stats: CharStats = loadStats();
  const player = new TonePlayer();
  let sent = '';
  let drillChar = '';
  let drillStarted = 0;
  let drillActive = false;
  let drillScore = { right: 0, total: 0, streak: 0, times: [] as number[] };

  const save = () => saveJson(STATE_KEY, state);
  const play = (text: string) =>
    player.play(toSegments(text, timingFor(settings.charWpm, settings.effectiveWpm)), {
      frequency: settings.frequency,
      volume: settings.volume,
    });
  // Single characters always play at character speed: there are no gaps to stretch.
  const playChar = (char: string) =>
    player.play(toSegments(char, timingFor(settings.charWpm)), { frequency: settings.frequency, volume: settings.volume });

  root.innerHTML = `
    <div class="screen">
    <section class="card panel" data-title="Lessons">
      <h2>Lessons</h2>
      <p class="muted small">Koch method: two characters at full speed, one more each time you score ${PASS_PERCENT}%. Learn the sound, don't count dots.</p>
      <div class="row">
        <label class="field">Lesson
          <select data-role="lesson"></select>
        </label>
      </div>
      <div class="intro" data-role="intro"></div>
      <div class="row buttons">
        <button type="button" class="primary" data-role="start">Start round</button>
        <button type="button" data-role="replay" disabled>Replay</button>
      </div>
      <label class="field copy">What you heard
        <textarea data-role="copy" rows="3" autocomplete="off" autocapitalize="characters" spellcheck="false"></textarea>
      </label>
      <div class="row buttons">
        <button type="button" data-role="check" disabled>Check</button>
        <span class="muted small">Ctrl + Enter also checks</span>
      </div>
      <div data-role="result" class="result" aria-live="polite"></div>
    </section>

    <section class="card panel" data-title="Drill">
      <h2>Instant character drill</h2>
      <p class="muted small">One character plays: press its key or tap it, before you have time to think.</p>
      <div class="row">
        <label class="field">Characters
          <select data-role="drill-set">
            <option value="lesson">My lesson so far</option>
            ${CHAR_SETS.map((set) => `<option value="${set.id}">${escapeHtml(set.label)}</option>`).join('')}
          </select>
        </label>
        <button type="button" class="primary" data-role="drill-start">Start drill</button>
        <button type="button" data-role="drill-stop" disabled>Stop</button>
      </div>
      <p class="drill-feedback" data-role="drill-feedback" aria-live="polite"></p>
      <p class="muted small" data-role="drill-score"></p>
      <div class="char-grid" data-role="drill-grid"></div>
    </section>
    </div>
  `;

  const lessonSelect = $<HTMLSelectElement>(root, '[data-role="lesson"]');
  const intro = $<HTMLDivElement>(root, '[data-role="intro"]');
  const startButton = $<HTMLButtonElement>(root, '[data-role="start"]');
  const replayButton = $<HTMLButtonElement>(root, '[data-role="replay"]');
  const checkButton = $<HTMLButtonElement>(root, '[data-role="check"]');
  const copy = $<HTMLTextAreaElement>(root, '[data-role="copy"]');
  const resultBox = $<HTMLDivElement>(root, '[data-role="result"]');
  const drillSetSelect = $<HTMLSelectElement>(root, '[data-role="drill-set"]');
  const drillStart = $<HTMLButtonElement>(root, '[data-role="drill-start"]');
  const drillStop = $<HTMLButtonElement>(root, '[data-role="drill-stop"]');
  const drillFeedback = $<HTMLParagraphElement>(root, '[data-role="drill-feedback"]');
  const drillScoreText = $<HTMLParagraphElement>(root, '[data-role="drill-score"]');
  const drillGrid = $<HTMLDivElement>(root, '[data-role="drill-grid"]');

  const renderLessons = () => {
    lessonSelect.innerHTML = Array.from({ length: LESSON_COUNT }, (_, i) => i + 1)
      .map((n) => {
        const best = state.best[n];
        const locked = n > state.lesson;
        const mark = best !== undefined ? ` · best ${best}%` : '';
        return `<option value="${n}" ${locked ? 'disabled' : ''}>${n}: ${escapeHtml(lessonChars(n))}${mark}</option>`;
      })
      .join('');
    lessonSelect.value = String(currentLesson);
  };

  let currentLesson = state.lesson;

  const renderIntro = () => {
    const fresh = newChars(currentLesson);
    intro.innerHTML = `
      <p class="muted small">New in this lesson</p>
      <div class="new-chars">${[...fresh]
        .map(
          (char) => `<button type="button" class="new-char" data-char="${escapeHtml(char)}" title="Play ${escapeHtml(char)}">
            <span class="big">${escapeHtml(char)}</span><span class="code">${codeHtml(codeFor(char) ?? '')}</span></button>`,
        )
        .join('')}</div>
      <p class="muted small">Tap a character to hear it. Characters in this lesson: <strong>${escapeHtml(lessonChars(currentLesson))}</strong></p>
    `;
  };
  intro.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-char]');
    if (button?.dataset.char) void playChar(button.dataset.char);
  });

  lessonSelect.addEventListener('change', () => {
    currentLesson = Number(lessonSelect.value);
    renderIntro();
    resultBox.innerHTML = '';
    renderGrid();
  });

  startButton.addEventListener('click', () => {
    sent = randomGroups(lessonChars(currentLesson), { count: 5, size: 5, weights: lessonWeights(currentLesson) });
    copy.value = '';
    resultBox.innerHTML = '';
    replayButton.disabled = false;
    checkButton.disabled = false;
    copy.focus();
    void play(sent);
  });
  replayButton.addEventListener('click', () => void play(sent));

  const check = () => {
    if (!sent || checkButton.disabled) return;
    player.stop();
    checkButton.disabled = true;
    const result = compare(sent, copy.value);
    stats = recordRound(stats, [...sent.replace(/ /g, '')], missedChars(result));
    saveStats(stats);
    const percent = result.total ? Math.round((result.correct / result.total) * 100) : 0;
    state.best[currentLesson] = Math.max(state.best[currentLesson] ?? 0, percent);
    let message: string;
    if (percent >= PASS_PERCENT && currentLesson === state.lesson && state.lesson < LESSON_COUNT) {
      state.lesson += 1;
      message = `Lesson ${currentLesson + 1} is unlocked: it adds <strong>${escapeHtml(newChars(currentLesson + 1))}</strong>.`;
    } else if (percent >= PASS_PERCENT) {
      message = currentLesson === LESSON_COUNT ? 'You know every character. Head to Receive or the exam.' : 'Passed.';
    } else {
      message = `Keep going: ${PASS_PERCENT}% unlocks the next character.`;
    }
    save();
    resultBox.innerHTML = `
      <p class="score"><strong>${percent}%</strong> correct · ${result.errors} error${result.errors === 1 ? '' : 's'}</p>
      <p class="sent">${result.marks
        .map((mark) =>
          mark.kind === 'correct'
            ? escapeHtml(mark.sent)
            : `<span class="mark ${mark.kind}">${escapeHtml(mark.kind === 'extra' ? mark.copied : mark.sent)}</span>`,
        )
        .join('')}</p>
      <p>${message}</p>
    `;
    renderLessons();
  };
  checkButton.addEventListener('click', check);
  copy.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      check();
    }
  });

  // ---------- Instant character drill ----------

  const drillChars = () => (state.drillSet === 'lesson' ? lessonChars(state.lesson) : charSetById(state.drillSet).chars);

  function renderGrid(): void {
    drillGrid.innerHTML = [...drillChars()]
      .map((char) => `<button type="button" class="grid-char" data-answer="${escapeHtml(char)}">${escapeHtml(char)}</button>`)
      .join('');
  }

  const renderDrillScore = () => {
    const { right, total, streak, times } = drillScore;
    const average = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
    drillScoreText.textContent = total
      ? `${right}/${total} right · streak ${streak} · average answer ${average} ms after the character ends`
      : '';
  };

  const nextDrill = async () => {
    if (!drillActive) return;
    drillChar = pickChar(drillChars(), Math.random, weightsFrom(stats));
    drillFeedback.textContent = '…';
    await playChar(drillChar);
    drillStarted = performance.now();
  };

  const answer = (char: string) => {
    if (!drillActive || !drillChar || drillStarted === 0) return;
    const reaction = performance.now() - drillStarted;
    const correct = char.toUpperCase() === drillChar;
    drillScore.total++;
    stats = recordRound(stats, [drillChar], correct ? [] : [drillChar]);
    saveStats(stats);
    if (correct) {
      drillScore.right++;
      drillScore.streak++;
      drillScore.times.push(reaction);
      drillFeedback.innerHTML = `<span class="good">${escapeHtml(drillChar)}</span> in ${Math.round(reaction)} ms`;
    } else {
      drillScore.streak = 0;
      drillFeedback.innerHTML = `<span class="bad">${escapeHtml(char.toUpperCase())}</span> — it was <strong>${escapeHtml(drillChar)}</strong> <span class="code inline">${codeHtml(codeFor(drillChar) ?? '')}</span>`;
    }
    drillStarted = 0;
    renderDrillScore();
    window.setTimeout(() => void nextDrill(), correct ? 400 : 1400);
  };

  drillSetSelect.value = state.drillSet;
  drillSetSelect.addEventListener('change', () => {
    state.drillSet = drillSetSelect.value;
    save();
    renderGrid();
    drillSetSelect.blur();
  });
  drillStart.addEventListener('click', () => {
    drillActive = true;
    drillScore = { right: 0, total: 0, streak: 0, times: [] };
    drillStart.disabled = true;
    drillStop.disabled = false;
    renderDrillScore();
    void nextDrill();
  });
  const stopDrill = () => {
    drillActive = false;
    drillChar = '';
    player.stop();
    drillStart.disabled = false;
    drillStop.disabled = true;
    drillFeedback.textContent = '';
  };
  drillStop.addEventListener('click', stopDrill);
  drillGrid.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-answer]');
    if (button?.dataset.answer) answer(button.dataset.answer);
  });
  const onKey = (event: KeyboardEvent) => {
    if (!drillActive || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    if ((event.target as HTMLElement).matches('input, textarea')) return;
    event.preventDefault();
    answer(event.key);
  };
  window.addEventListener('keydown', onKey);

  renderLessons();
  renderIntro();
  renderGrid();

  return {
    destroy: () => {
      stopDrill();
      window.removeEventListener('keydown', onKey);
    },
    settingsChanged: (next) => {
      settings = next;
    },
  };
}
