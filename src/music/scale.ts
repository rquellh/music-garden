/**
 * The notes the garden plays, which follow the land it grows in. Melodic voices use the land's pentatonic scale
 * (in the meadow, C major pentatonic: C D E G A); pads follow the land's slow chord progression (in the meadow, D dorian).
 */
import { LANDS } from '../land.ts';
import type { LandScale } from '../land.ts';
import { must } from '../must.ts';

let current: LandScale = must(LANDS.find((l) => l.id === 'meadow')).scale;
/** The pitch classes of the land's chords: its mode, which the drum toms keep to. */
let mode: ReadonlyArray<number> = modeOf(current);

function modeOf(scale: LandScale): ReadonlyArray<number> {
  const pcs = new Set<number>();
  for (const chord of scale.chords) {
    for (const m of chord) {
      pcs.add(((m % 12) + 12) % 12);
    }
  }
  return [...pcs];
}

/** Moves the music to a land's scale: every note from now on is played in it. */
export function setScale(scale: LandScale): void {
  current = scale;
  mode = modeOf(scale);
}

/** The scale the garden plays in now. */
export const currentScale = (): LandScale => current;

/** The MIDI note `i` pentatonic steps above `base`, in the current land's key. */
export const pentaMidi = (base: number, i: number): number =>
  base + current.key + must(current.steps[((i % 5) + 5) % 5]) + 12 * Math.floor(i / 5);

/** The current land's pad chords, two bars each, as MIDI notes. */
export const chords = (): ReadonlyArray<ReadonlyArray<number>> => current.chords;

/** The chord that sounds at a 16th-note step of the transport. */
export const chordAt = (step: number): ReadonlyArray<number> => {
  const list = current.chords;
  return must(list[((Math.floor(step / 32) % list.length) + list.length) % list.length]);
};

/**
 * A MIDI note moved to the nearest pitch of the current land's mode (ties go up). The meadow's mode holds every
 * note the drums play, so there they sound as they always have.
 */
export function inMode(n: number): number {
  for (let d = 0; d < 7; d++) {
    for (const m of [n + d, n - d]) {
      if (mode.includes(((m % 12) + 12) % 12)) {
        return m;
      }
    }
  }
  return n;
}

/** A 16th note, in transport ticks at PPQ 192. */
export const STEP_TICKS = 48;
