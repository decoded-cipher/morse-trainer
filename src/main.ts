import './style.css';
import { loadSettings } from './state/settings';
import { $ } from './ui/dom';
import { mountReceive } from './ui/receive';
import { mountSettingsBar } from './ui/settings-bar';

const app = $<HTMLDivElement>(document, '#app');

app.innerHTML = `
  <header class="top">
    <h1>Morse Trainer</h1>
    <p class="muted">Receiving and sending practice for the ASOC amateur radio exam.</p>
  </header>
  <section class="card" data-role="settings" aria-label="Settings"></section>
  <div data-role="receive"></div>
  <footer class="muted small">
    Sending practice and a full exam simulator are on the way.
    The original converter lives in the
    <a href="https://github.com/decoded-cipher/morse-trainer/releases/tag/v0-legacy">v0-legacy release</a>.
  </footer>
`;

let settings = loadSettings();
mountSettingsBar($(app, '[data-role="settings"]'), settings, (next) => {
  settings = next;
});
mountReceive($(app, '[data-role="receive"]'), () => settings);
