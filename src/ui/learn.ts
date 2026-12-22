import { TonePlayer } from '../audio/tone';
import { COURSES, courseById, practiceUnit } from '../game/courses';
import { Progress, type ProgressState } from '../game/progress';
import { codeFor } from '../morse/codec';
import { timingFor, toSegments } from '../morse/timing';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { actionFor, getKeys } from '../state/keys';
import { $, escapeHtml } from './dom';
import { burst, replay } from './fx';
import { dotDashHint, KEYS_CHANGED } from './keys-panel';
import type { Screen } from './screen';

type Mode = 'key' | 'hear';

interface LearnOptions {
  course: string;
  mode: Mode;
}

const OPTIONS_KEY = 'morse-trainer:learn-options';
const progressKey = (course: string, mode: Mode) => `morse-trainer:learn:${course}:${mode}`;


function codeHtml(code: string, typed = ''): string {
  return [...code]
    .map((element, i) => {
      const state = i < typed.length ? (typed[i] === element ? ' done' : ' miss') : '';
      return `<span class="${element === '.' ? 'dot' : 'dash'}${state}"></span>`;
    })
    .join('');
}

function label(char: string): string {
  return char === '=' ? '=' : char;
}

/**
 * Learn, one character at a time, in two directions:
 *
 * - Key it: a short word appears and you key each letter with a dot and a
 *   dash button.
 * - Hear it: each letter of the word plays and you press or tap it.
 *
 * Hints (the dots and dashes) show until a character is learned. You start
 * with three characters, and a new one joins once the newest is learned and
 * you get three in a row. The lights across the top show your progress.
 */
export function mountLearn(root: HTMLElement, initialSettings: Settings): Screen {
  let settings = initialSettings;
  let options = loadJson<LearnOptions>(OPTIONS_KEY, { course: 'letters', mode: 'key' });
  const player = new TonePlayer();

  let progress: Progress;
  let word: string[] = [];
  let position = 0;
  let typed = '';
  let missedThisLetter = false;
  let busy = false;
  let lastTarget: string | undefined;

  root.innerHTML = `
    <div class="screen">
      <section class="card panel learn" data-title="Learn">
        <div class="learn-top">
          <div class="segmented" role="radiogroup" aria-label="Direction">
            <button type="button" data-mode="key">See it · key it</button>
            <button type="button" data-mode="hear">Hear it · name it</button>
          </div>
          <select data-role="course" aria-label="What to learn">
            ${COURSES.map((course) => `<option value="${course.id}">${escapeHtml(course.label)}</option>`).join('')}
          </select>
        </div>
        <div class="lights" data-role="lights" aria-label="Progress"></div>
        <p class="muted small learn-status" data-role="status"></p>

        <div class="learn-stage" data-role="stage">
          <div class="word" data-role="word"></div>
          <div class="hint" data-role="hint"></div>
          <div class="toast" data-role="toast" aria-live="polite"></div>
        </div>

        <div class="learn-input" data-role="input"></div>
      </section>
    </div>
  `;

  const lights = $<HTMLDivElement>(root, '[data-role="lights"]');
  const status = $<HTMLParagraphElement>(root, '[data-role="status"]');
  const stage = $<HTMLDivElement>(root, '[data-role="stage"]');
  const wordBox = $<HTMLDivElement>(root, '[data-role="word"]');
  const hintBox = $<HTMLDivElement>(root, '[data-role="hint"]');
  const toast = $<HTMLDivElement>(root, '[data-role="toast"]');
  const inputBox = $<HTMLDivElement>(root, '[data-role="input"]');
  const courseSelect = $<HTMLSelectElement>(root, '[data-role="course"]');

  const course = () => courseById(options.course);
  const target = () => word[position];
  const charTiming = () => timingFor(settings.charWpm);
  const tone = { get frequency() { return settings.frequency; }, get volume() { return settings.volume; } };
  const playChar = (char: string) =>
    player.play(toSegments(char, charTiming()), { frequency: tone.frequency, volume: tone.volume });

  const save = () => saveJson(progressKey(options.course, options.mode), progress.state);

  const loadProgress = () => {
    lightStates = new Map();
    progress = new Progress(course().items, loadJson<Partial<ProgressState>>(progressKey(options.course, options.mode), {}));
  };

  /** Each light's last state, so a light that just changed can pop. */
  let lightStates = new Map<string, string>();

  const renderLights = () => {
    const playing = new Set(progress.playing);
    const before = lightStates;
    lightStates = new Map();
    lights.innerHTML = course()
      .items.map((item) => {
        const state = progress.isLearned(item) ? 'learned' : playing.has(item) ? 'playing' : 'locked';
        lightStates.set(item, state);
        const current = item === target() ? ' current' : '';
        const just = before.has(item) && before.get(item) !== state ? ' just' : '';
        return `<span class="light ${state}${current}${just}" title="${escapeHtml(label(item))}: ${state === 'locked' ? 'not yet' : state}">${escapeHtml(label(item))}</span>`;
      })
      .join('');
    status.textContent = progress.complete
      ? `All ${course().items.length} learned. Try the other direction, or the next set.`
      : `${progress.learnedCount} of ${course().items.length} learned · ${progress.playing.length} in play`;
  };

  const renderWord = () => {
    wordBox.innerHTML = word
      .map((char, i) => {
        const cls = i < position ? 'done' : i === position ? 'current' : 'next';
        const shown = options.mode === 'hear' && i >= position ? '?' : label(char);
        return `<span class="w-char ${cls}">${escapeHtml(shown)}</span>`;
      })
      .join('');
  };

  const renderHint = () => {
    const char = target();
    if (!char) {
      hintBox.innerHTML = '';
      return;
    }
    const code = codeFor(char) ?? '';
    const showHint = !progress.isLearned(char) || missedThisLetter;
    if (options.mode === 'key') {
      hintBox.innerHTML = showHint
        ? `<span class="code big-code">${codeHtml(code, typed)}</span>`
        : `<span class="code big-code ghost">${[...typed].map((e) => `<span class="${e === '.' ? 'dot' : 'dash'} done"></span>`).join('') || '<span class="muted small">no hint now</span>'}</span>`;
    } else {
      hintBox.innerHTML = showHint
        ? `<span class="code big-code">${codeHtml(code)}</span>`
        : '<span class="muted small">listen…</span>';
    }
  };

  const renderInput = () => {
    if (options.mode === 'key') {
      inputBox.innerHTML = `
        <div class="dotdash">
          <button type="button" class="key" data-element="." aria-label="Dot"><span class="code big-code"><span class="dot"></span></span></button>
          <button type="button" class="key" data-element="-" aria-label="Dash"><span class="code big-code"><span class="dash"></span></span></button>
        </div>
        <p class="muted small center">${dotDashHint()}</p>`;
    } else {
      inputBox.innerHTML = `
        <div class="letter-keys">${progress.playing
          .map((char) => `<button type="button" class="grid-char" data-answer="${escapeHtml(char)}">${escapeHtml(label(char))}</button>`)
          .join('')}</div>
        <div class="row buttons center"><button type="button" data-role="replay">Play again</button>
          <span class="muted small">or press the key on your keyboard</span></div>`;
    }
  };

  const flash = (kind: 'right' | 'wrong') => {
    stage.classList.remove('right', 'wrong');
    replay(stage, kind);
  };

  const showToast = (html: string) => {
    toast.innerHTML = html;
    toast.classList.add('show');
    burst(toast, 22);
    window.setTimeout(() => toast.classList.remove('show'), 2200);
  };

  const startLetter = () => {
    typed = '';
    missedThisLetter = false;
    renderWord();
    renderHint();
    renderLights();
    if (options.mode === 'hear') window.setTimeout(() => void playChar(target()), 250);
  };

  const newWord = (forced?: string) => {
    const pick = forced ?? progress.pick(Math.random, lastTarget);
    lastTarget = pick;
    word = practiceUnit(course(), pick, progress.playing, Math.random);
    position = 0;
    startLetter();
  };

  const advance = async (outcome: ReturnType<Progress['record']>) => {
    busy = true;
    position += 1;
    renderWord();
    if (outcome.added) {
      renderInput();
      showToast(`New: <strong>${escapeHtml(label(outcome.added))}</strong> <span class="code">${codeHtml(codeFor(outcome.added) ?? '')}</span>`);
    } else if (outcome.learned) {
      showToast(`<strong>${escapeHtml(label(word[position - 1]))}</strong> learned`);
    }
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    busy = false;
    if (position >= word.length) newWord(outcome.added);
    else startLetter();
  };

  /** Records the first attempt at each letter; retries after a miss don't count again. */
  const answer = async (correct: boolean) => {
    const char = target();
    if (!char) return;
    if (correct) {
      flash('right');
      const outcome = missedThisLetter ? { learned: false, complete: progress.complete } : progress.record(char, true);
      save();
      renderLights();
      if (options.mode === 'key') {
        // Hear what you just keyed.
        await new Promise((resolve) => window.setTimeout(resolve, 200));
        void playChar(char);
      }
      await advance(outcome);
    } else {
      flash('wrong');
      if (!missedThisLetter) {
        progress.record(char, false);
        save();
      }
      missedThisLetter = true;
      typed = '';
      renderHint();
      renderLights();
      if (options.mode === 'hear') window.setTimeout(() => void playChar(char), 500);
    }
  };

  const keyElement = (element: '.' | '-') => {
    if (busy || options.mode !== 'key' || !target()) return;
    const code = codeFor(target()) ?? '';
    typed += element;
    // A short tone for each element, like a real key.
    void player.play([{ on: true, ms: element === '.' ? charTiming().dit : charTiming().dah }], tone);
    if (!code.startsWith(typed)) {
      renderHint();
      void answer(false);
    } else if (typed === code) {
      renderHint();
      void answer(true);
    } else {
      renderHint();
    }
  };

  const nameChar = (char: string) => {
    if (busy || options.mode !== 'hear' || !target()) return;
    void answer(char.toUpperCase() === target());
  };

  inputBox.addEventListener('pointerdown', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-element]');
    if (button) {
      event.preventDefault();
      button.classList.add('down');
      keyElement(button.dataset.element as '.' | '-');
    }
  });
  inputBox.addEventListener('pointerup', (event) => {
    (event.target as HTMLElement).closest('[data-element]')?.classList.remove('down');
  });
  inputBox.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const letter = target.closest<HTMLButtonElement>('[data-answer]');
    if (letter?.dataset.answer) nameChar(letter.dataset.answer);
    if (target.dataset.role === 'replay') void playChar(word[position]);
  });

  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if ((event.target as HTMLElement).matches('input, textarea, select')) return;
    if (options.mode === 'key') {
      const action = actionFor(getKeys(), event.code);
      const element = action === 'dit' ? '.' : action === 'dah' ? '-' : undefined;
      if (!element) return;
      event.preventDefault();
      keyElement(element);
    } else if (event.key.length === 1) {
      if (event.key === ' ') {
        event.preventDefault();
        void playChar(word[position]);
        return;
      }
      event.preventDefault();
      nameChar(event.key);
    }
  };
  window.addEventListener('keydown', onKey);
  const onKeysChanged = () => {
    if (options.mode === 'key') renderInput();
  };
  window.addEventListener(KEYS_CHANGED, onKeysChanged);

  const setMode = () => {
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
      button.setAttribute('aria-checked', String(button.dataset.mode === options.mode));
    }
    courseSelect.value = options.course;
    saveJson(OPTIONS_KEY, options);
    loadProgress();
    renderInput();
    newWord();
  };

  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((button) =>
    button.addEventListener('click', () => {
      options = { ...options, mode: button.dataset.mode as Mode };
      player.stop();
      setMode();
    }),
  );
  courseSelect.addEventListener('change', () => {
    options = { ...options, course: courseSelect.value };
    player.stop();
    courseSelect.blur();
    setMode();
  });

  setMode();

  return {
    destroy: () => {
      player.stop();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(KEYS_CHANGED, onKeysChanged);
    },
    settingsChanged: (next) => {
      settings = next;
    },
  };
}
