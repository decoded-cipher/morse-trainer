import './style.css';
import { loadSettings } from './state/settings';
import { $ } from './ui/dom';
import { mountExam } from './ui/exam';
import { mountReceive } from './ui/receive';
import type { MountScreen, Screen } from './ui/screen';
import { mountSend } from './ui/send';
import { mountSettingsBar } from './ui/settings-bar';

interface Route {
  id: string;
  label: string;
  mount: MountScreen;
}

const ROUTES: Route[] = [
  { id: 'receive', label: 'Receive', mount: mountReceive },
  { id: 'send', label: 'Send', mount: mountSend },
  { id: 'exam', label: 'Exam', mount: mountExam },
];

const app = $<HTMLDivElement>(document, '#app');

app.innerHTML = `
  <header class="top">
    <h1>Morse Trainer</h1>
    <p class="muted">Receiving and sending practice for the ASOC amateur radio exam.</p>
  </header>
  <nav class="tabs" aria-label="Sections">
    ${ROUTES.map((route) => `<a href="#${route.id}" data-route="${route.id}">${route.label}</a>`).join('')}
  </nav>
  <section class="card" data-role="settings" aria-label="Settings"></section>
  <main data-role="screen"></main>
  <footer class="muted small">
    The original converter lives in the
    <a href="https://github.com/decoded-cipher/morse-trainer/releases/tag/v0-legacy">v0-legacy release</a>.
  </footer>
`;

const screenRoot = $<HTMLElement>(app, '[data-role="screen"]');
let settings = loadSettings();
let current: Screen | undefined;

mountSettingsBar($(app, '[data-role="settings"]'), settings, (next) => {
  settings = next;
  current?.settingsChanged?.(next);
});

function show(): void {
  const id = location.hash.slice(1);
  const route = ROUTES.find((candidate) => candidate.id === id) ?? ROUTES[0];
  current?.destroy();
  screenRoot.innerHTML = '';
  current = route.mount(screenRoot, settings);
  for (const link of app.querySelectorAll<HTMLAnchorElement>('[data-route]')) {
    link.toggleAttribute('aria-current', link.dataset.route === route.id);
    if (link.dataset.route === route.id) link.setAttribute('aria-current', 'page');
  }
  document.title = `${route.label} · Morse Trainer`;
}

window.addEventListener('hashchange', show);
show();
