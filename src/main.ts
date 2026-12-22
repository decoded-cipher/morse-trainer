import './style.css';
import { loadSettings, type Settings } from './state/settings';
import { $ } from './ui/dom';
import { enhanceSelects } from './ui/dropdown';
import { mountDrills } from './ui/drills';
import { mountExam } from './ui/exam';
import { mountKeysPanel } from './ui/keys-panel';
import { mountLearn } from './ui/learn';
import { setupPanels } from './ui/panels';
import { mountReceive } from './ui/receive';
import { mountReference } from './ui/reference';
import { mountResetPanel } from './ui/reset-panel';
import type { MountScreen, Screen } from './ui/screen';
import { mountSend } from './ui/send';
import { mountSettingsBar } from './ui/settings-bar';

interface Route {
  id: string;
  label: string;
  mount: MountScreen;
}

const ROUTES: Route[] = [
  { id: 'learn', label: 'Learn', mount: mountLearn },
  { id: 'receive', label: 'Receive', mount: mountReceive },
  { id: 'send', label: 'Send', mount: mountSend },
  { id: 'drills', label: 'Q codes', mount: mountDrills },
  { id: 'exam', label: 'Exam', mount: mountExam },
  { id: 'chart', label: 'Chart', mount: mountReference },
];

const app = $<HTMLDivElement>(document, '#app');
/** The page title from index.html, kept for the first section so search results show it. */
const HOME_TITLE = document.title;

app.innerHTML = `
  <header class="top">
    <h1><span class="logo" aria-hidden="true"><span class="code"><span class="dot"></span><span class="dash"></span></span></span> <span class="title-text">Morse Trainer</span></h1>
    <nav class="tabs" aria-label="Sections">
      ${ROUTES.map((route) => `<a href="#${route.id}" data-route="${route.id}">${route.label}</a>`).join('')}
    </nav>
    <button type="button" class="settings-button" data-role="open-settings" aria-label="Settings">
      <span data-role="settings-summary"></span> <span class="gear" aria-hidden="true">⚙</span>
    </button>
  </header>
  <main data-role="screen"></main>
  <dialog data-role="settings-dialog" aria-label="Settings">
    <form method="dialog" class="dialog-body">
      <div class="dialog-head">
        <h2>Settings</h2>
        <button type="submit" class="close" aria-label="Close">✕</button>
      </div>
      <div class="segmented dialog-tabs" role="tablist" aria-label="Settings sections">
        <button type="button" role="tab" data-tab="sound" aria-checked="true">Sound</button>
        <button type="button" role="tab" data-tab="keys" aria-checked="false">Keys</button>
        <button type="button" role="tab" data-tab="progress" aria-checked="false">Progress</button>
      </div>
      <div data-pane="sound"><div data-role="settings"></div></div>
      <div data-pane="keys" hidden></div>
      <div data-pane="progress" hidden></div>
      <p class="muted small about">Practice for the Indian ASOC amateur radio exam.
        <a href="https://github.com/decoded-cipher/morse-trainer">Source on GitHub</a></p>
    </form>
  </dialog>
`;

const screenRoot = $<HTMLElement>(app, '[data-role="screen"]');
enhanceSelects(app);
const dialog = $<HTMLDialogElement>(app, '[data-role="settings-dialog"]');
const summary = $<HTMLSpanElement>(app, '[data-role="settings-summary"]');
let settings = loadSettings();
let current: Screen | undefined;
const themeColour = document.querySelector('meta[name="theme-color"]');

const renderSummary = (value: Settings) => {
  summary.textContent =
    value.effectiveWpm < value.charWpm ? `${value.charWpm}/${value.effectiveWpm} wpm` : `${value.charWpm} wpm`;
};

mountSettingsBar($(app, '[data-role="settings"]'), settings, (next) => {
  settings = next;
  renderSummary(next);
  current?.settingsChanged?.(next);
});
renderSummary(settings);

mountKeysPanel($(app, '[data-pane="keys"]'));
mountResetPanel($(app, '[data-pane="progress"]'), (id) => {
  if (id === 'all') {
    location.reload();
    return;
  }
  show();
});

const showPane = (name: string) => {
  for (const tab of app.querySelectorAll<HTMLButtonElement>('[data-tab]')) tab.setAttribute('aria-checked', String(tab.dataset.tab === name));
  for (const pane of app.querySelectorAll<HTMLElement>('[data-pane]')) pane.hidden = pane.dataset.pane !== name;
};
app.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tab) => tab.addEventListener('click', () => showPane(tab.dataset.tab ?? 'sound')));

$<HTMLButtonElement>(app, '[data-role="open-settings"]').addEventListener('click', () => dialog.showModal());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

function show(): void {
  const id = location.hash.slice(1);
  const route = ROUTES.find((candidate) => candidate.id === id) ?? ROUTES[0];
  current?.destroy();
  screenRoot.innerHTML = '';
  current = route.mount(screenRoot, settings);
  setupPanels(screenRoot);
  for (const link of app.querySelectorAll<HTMLAnchorElement>('[data-route]')) {
    if (link.dataset.route === route.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = route === ROUTES[0] ? HOME_TITLE : `${route.label} · Morse Trainer`;
  // Each section has its own colour; the browser bar follows it.
  document.body.dataset.route = route.id;
  themeColour?.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--theme').trim());
}

window.addEventListener('hashchange', show);
show();

// Works offline once loaded, and can be installed to the home screen.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}
