/** The controls panel: play, tempo, time of day, volume, undo and clear. On narrow screens it folds behind a button. */
import { find } from '../must.ts';

const panel = find('panel');
const toggle = find('panel-toggle');
const playBtn = find('play-btn');
const undoBtn = find<HTMLButtonElement>('undo-btn');
const clearBtn = find<HTMLButtonElement>('clear-btn');
const tempo = find<HTMLInputElement>('tempo');
const tod = find<HTMLInputElement>('tod');
const volume = find<HTMLInputElement>('volume');

export interface PanelActions {
  play: () => void;
  tempo: (bpm: number) => void;
  volume: (percent: number) => void;
  /** Time of day, 0 to 1. Returns its name. */
  timeOfDay: (t: number) => string;
  undo: () => void;
  clear: () => void;
}

export const panelValues = {
  tempo: (): number => Number(tempo.value),
  volume: (): number => Number(volume.value),
  timeOfDay: (): number => Number(tod.value) / 100,
};

export function showPlaying(playing: boolean): void {
  playBtn.setAttribute('aria-pressed', String(playing));
  find('play-label').textContent = playing ? 'Pause' : 'Play';
  find('play-icon').innerHTML = playing
    ? '<path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/>'
    : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>';
}

export function showCount(count: number, max: number): void {
  find('count').textContent = `${count} of ${max} plants`;
  undoBtn.disabled = count === 0;
  clearBtn.disabled = count === 0;
}

export function showTimeOfDay(name: string): void {
  find('tod-val').textContent = name;
}

/** Closes the folded panel; returns whether it was open. */
export function closePanel(): boolean {
  if (!panel.classList.contains('open')) {
    return false;
  }
  panel.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
  return true;
}

export function setupPanel(actions: PanelActions): void {
  playBtn.addEventListener('click', actions.play);
  tempo.addEventListener('input', () => {
    const v = Number(tempo.value);
    find('tempo-val').textContent = `${v} BPM`;
    actions.tempo(v);
  });
  volume.addEventListener('input', () => {
    const v = Number(volume.value);
    find('volume-val').textContent = `${v}%`;
    actions.volume(v);
  });
  tod.addEventListener('input', () => showTimeOfDay(actions.timeOfDay(Number(tod.value) / 100)));
  undoBtn.addEventListener('click', actions.undo);
  clearBtn.addEventListener('click', actions.clear);
  toggle.addEventListener('click', () => {
    const open = !panel.classList.contains('open');
    panel.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
}
