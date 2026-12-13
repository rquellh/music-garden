/** A short message above the seed tray. */
import { find } from '../must.ts';

const el = find('toast');
let timer = 0;

export function toast(message: string): void {
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove('show'), 1800);
}
