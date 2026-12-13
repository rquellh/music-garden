/** The notes the garden plays: melodic voices use C major pentatonic (C D E G A); pads follow a slow D dorian progression. */
import { must } from '../must.ts';

const PENTA = [0, 2, 4, 7, 9] as const;

/** The MIDI note `i` pentatonic steps above `base`. */
export const pentaMidi = (base: number, i: number): number =>
  base + must(PENTA[((i % 5) + 5) % 5]) + 12 * Math.floor(i / 5);

/** Pad chords, two bars each. */
export const CHORDS: ReadonlyArray<ReadonlyArray<number>> = [
  [50, 53, 57, 60, 64], // Dm9
  [53, 57, 60, 64, 67], // Fmaj9
  [48, 55, 57, 62, 64], // C6/9
  [45, 52, 55, 60, 62], // Am11
];

/** A 16th note, in transport ticks at PPQ 192. */
export const STEP_TICKS = 48;
