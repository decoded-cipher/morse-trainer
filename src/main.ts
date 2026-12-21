import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML = `
    <main class="placeholder">
      <h1>Morse Trainer</h1>
      <p>Receiving and sending practice for the ASOC amateur radio exam.</p>
      <p class="muted">Under construction. The original converter lives in the
        <a href="https://github.com/decoded-cipher/morse-trainer/releases/tag/v0-legacy">v0-legacy release</a>.</p>
    </main>
  `;
}
