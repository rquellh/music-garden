/**
 * The sheet behind the tray's More button: play, undo, tempo, time of day, mute, the lands and clear. It closes on the
 * More button again, Escape, its Close button or a tap outside, and gives the focus back to the More button.
 */
import { find } from '../must.ts';
import { MAX_PLANTS } from '../plants/catalog.ts';

const sheet = find('sheet');
const scrim = find('sheet-scrim');
const more = find<HTMLButtonElement>('more-btn');
const playBtn = find<HTMLButtonElement>('play-btn');
const undoBtn = find<HTMLButtonElement>('undo-btn');
const clearBtn = find<HTMLButtonElement>('clear-btn');
const muteBtn = find<HTMLButtonElement>('mute-btn');
const tempo = find<HTMLInputElement>('tempo');
const tod = find<HTMLInputElement>('tod');

/** The garden's volume, in percent, when it is not muted. */
const VOLUME = 80;

let muted = false;

export interface SheetActions {
  /** The More button was pressed to open the sheet. */
  opened: () => void;
  play: () => void;
  tempo: (bpm: number) => void;
  /** The volume to play at, in percent: 0 when muted. */
  volume: (percent: number) => void;
  /** Time of day, 0 to 1. Returns its name. */
  timeOfDay: (t: number) => string;
  undo: () => void;
  clear: () => void;
}

export const sheetValues = {
  tempo: (): number => Number(tempo.value),
  volume: (): number => (muted ? 0 : VOLUME),
  timeOfDay: (): number => Number(tod.value) / 100,
};

const PLAY_ICON = '<path d="M7.5 5.5v13l11-6.5z"/>';
const PAUSE_ICON = '<path d="M9 6v12"/><path d="M15 6v12"/>';

export function showPlaying(playing: boolean): void {
  playBtn.setAttribute('aria-pressed', String(playing));
  find('play-label').textContent = playing ? 'Pause' : 'Play';
  find('play-icon').innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
}

/** The plant count, for screen readers (the island shows it), and Undo and Clear, which need something planted. */
export function showPlants(count: number): void {
  find('plant-count').textContent = `${count} of ${MAX_PLANTS} plants`;
  undoBtn.disabled = count === 0;
  clearBtn.disabled = count === 0;
}

export function showTimeOfDay(name: string): void {
  find('tod-val').textContent = name;
}

export function isSheetOpen(): boolean {
  return !sheet.hidden;
}

function openSheet(): void {
  sheet.hidden = false;
  scrim.hidden = false;
  more.setAttribute('aria-expanded', 'true');
  playBtn.focus();
}

/** Closes the sheet, giving the focus back to the More button; returns whether it was open. */
export function closeSheet(): boolean {
  if (sheet.hidden) {
    return false;
  }
  sheet.hidden = true;
  scrim.hidden = true;
  more.setAttribute('aria-expanded', 'false');
  more.focus();
  return true;
}

export function setupSheet(actions: SheetActions): void {
  more.addEventListener('click', () => {
    if (!closeSheet()) {
      actions.opened();
      openSheet();
    }
  });
  find('sheet-close').addEventListener('click', closeSheet);
  // The dimmed screen behind the sheet on a phone takes no focus from the More button as it closes the sheet.
  scrim.addEventListener('pointerdown', (e) => e.preventDefault());
  // A press anywhere else closes it. The island sees the press first, and leaves it alone while the sheet is open.
  window.addEventListener('pointerdown', (e) => {
    const path = e.composedPath();
    if (!path.includes(sheet) && !path.includes(more)) {
      closeSheet();
    }
  });
  playBtn.addEventListener('click', actions.play);
  tempo.addEventListener('input', () => {
    const v = Number(tempo.value);
    find('tempo-val').textContent = `${v} BPM`;
    actions.tempo(v);
  });
  tod.addEventListener('input', () => showTimeOfDay(actions.timeOfDay(Number(tod.value) / 100)));
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.setAttribute('aria-pressed', String(muted));
    actions.volume(sheetValues.volume());
  });
  undoBtn.addEventListener('click', actions.undo);
  clearBtn.addEventListener('click', actions.clear);
}
