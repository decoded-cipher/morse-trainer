import { TonePlayer } from '../audio/tone';
import { timingFor, toSegments } from '../morse/timing';
import { CHAR_SETS, charSetById } from '../practice/charsets';
import { randomGroups } from '../practice/generate';
import { compare, missedChars } from '../scoring/compare';
import type { Settings } from '../state/settings';
import { loadJson, saveJson } from '../state/storage';
import { type CharStats, loadStats, recordRound, saveStats, weakest, weightsFrom } from '../state/stats';
import { courseById } from '../game/courses';
import { Progress, type ProgressState, START_COUNT } from '../game/progress';
import { $, escapeHtml } from './dom';
import { burst, ON_AIR } from './fx';
import type { Screen } from './screen';

interface ReceiveOptions {
  charSet: string;
  groups: number;
}

const OPTIONS_KEY = 'morse-trainer:receive';
const DEFAULT_OPTIONS: ReceiveOptions = { charSet: 'letters', groups: 5 };
const GROUP_SIZE = 5;

/**
 * Receive practice: random five-character groups are played, you type what
 * you hear, then the copy is checked character by character.
 */
/** Letters in play in Learn's "hear it" game (falling back to "key it"), so Receive can practise just those. */
function learnedLetters(): string {
  for (const mode of ['hear', 'key']) {
    const state = loadJson<Partial<ProgressState>>(`morse-trainer:learn:letters:${mode}`, {});
    if (state.inPlay) return new Progress(courseById('letters').items, state).playing.join('');
  }
  return courseById('letters').items.slice(0, START_COUNT).join('');
}

export function mountReceive(root: HTMLElement, initialSettings: Settings): Screen {
  let settings = initialSettings;
  const player = new TonePlayer();
  let options = loadJson(OPTIONS_KEY, DEFAULT_OPTIONS);
  let stats: CharStats = loadStats();
  let sent = '';
  let checked = false;

  root.innerHTML = `
    <div class="screen">
    <section class="card panel" data-title="Practice">
      <h2>Receive ${ON_AIR}</h2>
      <p class="muted small">Listen and type what you hear. Skip a character you miss and keep going, as in the exam.</p>

      <div class="row">
        <label class="field">Characters
          <select data-role="charset">
            <option value="learned">Letters from Learn so far</option>
            ${CHAR_SETS.map((set) => `<option value="${set.id}">${escapeHtml(set.label)}</option>`).join('')}
          </select>
        </label>
        <label class="field">Groups of ${GROUP_SIZE}
          <input type="number" data-role="groups" min="1" max="30" inputmode="numeric" />
        </label>
      </div>

      <div class="row buttons">
        <button type="button" class="primary" data-role="start">Start</button>
        <button type="button" data-role="replay" disabled>Replay</button>
        <button type="button" data-role="stop" disabled>Stop</button>
      </div>

      <label class="field copy">What you heard
        <textarea data-role="copy" rows="3" autocomplete="off" autocapitalize="characters" spellcheck="false"
          placeholder="Press Start, then type here"></textarea>
      </label>

      <div class="row buttons">
        <button type="button" data-role="check" disabled>Check</button>
        <span class="muted small">Ctrl + Enter also checks</span>
      </div>

      <div data-role="result" class="result" aria-live="polite"></div>
    </section>

    <section class="card panel" data-title="Weak characters">
      <h2>Characters you miss most</h2>
      <div data-role="weak"></div>
    </section>
    </div>
  `;

  const charsetSelect = $<HTMLSelectElement>(root, '[data-role="charset"]');
  const groupsInput = $<HTMLInputElement>(root, '[data-role="groups"]');
  const startButton = $<HTMLButtonElement>(root, '[data-role="start"]');
  const replayButton = $<HTMLButtonElement>(root, '[data-role="replay"]');
  const stopButton = $<HTMLButtonElement>(root, '[data-role="stop"]');
  const checkButton = $<HTMLButtonElement>(root, '[data-role="check"]');
  const copyArea = $<HTMLTextAreaElement>(root, '[data-role="copy"]');
  const resultBox = $<HTMLDivElement>(root, '[data-role="result"]');
  const weakBox = $<HTMLDivElement>(root, '[data-role="weak"]');
  const panel = $<HTMLElement>(root, '.panel');

  charsetSelect.value = options.charSet === 'learned' ? 'learned' : charSetById(options.charSet).id;
  groupsInput.value = String(options.groups);

  const saveOptions = () => {
    const groups = Math.min(Math.max(Math.round(Number(groupsInput.value)) || DEFAULT_OPTIONS.groups, 1), 30);
    options = { charSet: charsetSelect.value, groups };
    saveJson(OPTIONS_KEY, options);
  };
  charsetSelect.addEventListener('change', saveOptions);
  groupsInput.addEventListener('change', () => {
    saveOptions();
    groupsInput.value = String(options.groups);
  });

  const play = async () => {
    const segments = toSegments(sent, timingFor(settings.charWpm, settings.effectiveWpm));
    stopButton.disabled = false;
    panel.classList.add('playing');
    try {
      await player.play(segments, { frequency: settings.frequency, volume: settings.volume });
    } finally {
      stopButton.disabled = !player.playing;
      panel.classList.toggle('playing', player.playing);
    }
  };

  const renderWeak = () => {
    const list = weakest(stats);
    weakBox.innerHTML = list.length
      ? `<ul class="weak">${list
          .map(
            ({ char, rate, sent: count }) =>
              `<li><span class="char">${escapeHtml(char)}</span> missed ${Math.round(rate * 100)}% of ${count}</li>`,
          )
          .join('')}</ul>
         <p class="muted small">These come up more often until you get them right.
           <button type="button" class="link" data-role="reset-stats">Reset</button></p>`
      : '<p class="muted">Nothing yet. Characters you miss will show up here.</p>';
  };

  weakBox.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).dataset.role !== 'reset-stats') return;
    stats = {};
    saveStats(stats);
    renderWeak();
  });

  startButton.addEventListener('click', () => {
    saveOptions();
    sent = randomGroups(options.charSet === 'learned' ? learnedLetters() : charSetById(options.charSet).chars, {
      count: options.groups,
      size: GROUP_SIZE,
      weights: weightsFrom(stats),
    });
    checked = false;
    copyArea.value = '';
    resultBox.innerHTML = '';
    replayButton.disabled = false;
    checkButton.disabled = false;
    copyArea.focus();
    void play();
  });

  replayButton.addEventListener('click', () => void play());

  stopButton.addEventListener('click', () => {
    player.stop();
    stopButton.disabled = true;
    panel.classList.remove('playing');
  });

  const check = () => {
    if (!sent || checked) return;
    checked = true;
    player.stop();
    const result = compare(sent, copyArea.value);
    stats = recordRound(stats, [...sent.replace(/ /g, '')], missedChars(result));
    saveStats(stats);

    const percent = result.total ? Math.round((result.correct / result.total) * 100) : 0;
    const marks = result.marks
      .map((mark) => {
        if (mark.kind === 'correct') return escapeHtml(mark.sent);
        if (mark.kind === 'wrong')
          return `<span class="mark wrong" title="You wrote ${escapeHtml(mark.copied)}">${escapeHtml(mark.sent)}</span>`;
        if (mark.kind === 'missed') return `<span class="mark missed" title="Missed">${escapeHtml(mark.sent)}</span>`;
        return `<span class="mark extra" title="Not sent">${escapeHtml(mark.copied)}</span>`;
      })
      .join('');

    resultBox.innerHTML = `
      <p class="score"><strong>${percent}%</strong> correct · ${result.errors} error${result.errors === 1 ? '' : 's'}</p>
      <p class="sent">${marks}</p>
      <p class="muted small legend">
        <span class="mark wrong">wrong</span> <span class="mark missed">missed</span> <span class="mark extra">extra</span>
        · hover or tap a mark for details
      </p>
    `;
    checkButton.disabled = true;
    panel.classList.remove('playing');
    if (result.total && !result.errors) burst($(resultBox, '.score strong'), 24);
    renderWeak();
  };

  checkButton.addEventListener('click', check);
  copyArea.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      check();
    }
  });

  renderWeak();

  return {
    destroy: () => player.stop(),
    settingsChanged: (next) => {
      settings = next;
    },
  };
}
