/** The "Tap to begin" cover: a tap anywhere on it starts the sound. */
import { find } from '../must.ts';

const overlay = find('overlay');

export function hideOverlay(): void {
  overlay.classList.add('hide');
}

export function setupOverlay(begin: () => void): void {
  overlay.addEventListener('click', begin);
  find('begin-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    begin();
  });
}
