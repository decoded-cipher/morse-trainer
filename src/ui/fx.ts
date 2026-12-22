/** Small visual flourishes. The only sounds in the app are Morse tones, so wins are shown, not heard. */

const COLOURS = ['#fff6ea', '#ffd84d', '#7ef0b0', '#8fd3ff', '#ff9ec7'];

/** A little burst of dots and dashes flying out from an element. */
export function burst(from: Element, count = 16): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = from.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'burst';
  layer.style.left = `${box.left + box.width / 2}px`;
  layer.style.top = `${box.top + box.height / 2}px`;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 70 + Math.random() * 90;
    piece.style.width = Math.random() < 0.5 ? '0.6rem' : '1.6rem';
    piece.style.setProperty('--c', COLOURS[i % COLOURS.length]);
    piece.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    piece.style.setProperty('--r', `${Math.round(Math.random() * 360)}deg`);
    layer.append(piece);
  }
  document.body.append(layer);
  window.setTimeout(() => layer.remove(), 900);
}

/** Restarts a one-shot CSS animation class on an element. */
export function replay(element: Element, className: string): void {
  element.classList.remove(className);
  void (element as HTMLElement).offsetWidth;
  element.classList.add(className);
}

/** Bars that dance while Morse is playing; put `playing` on an ancestor to start them. */
export const ON_AIR = '<span class="on-air" aria-hidden="true"><span></span><span></span><span></span><span></span></span>';

/** Shows decoded text, popping in whatever characters are new since last time. */
export function showDecoded(span: HTMLElement, text: string): void {
  const before = span.dataset.text ?? '';
  if (before === text) return;
  span.dataset.text = text;
  if (text.length > before.length && text.startsWith(before)) {
    span.textContent = before;
    const added = document.createElement('span');
    added.className = 'new';
    added.textContent = text.slice(before.length);
    span.append(added);
  } else {
    span.textContent = text;
  }
}
