/**
 * The garden's door to the plants' voices. The voices need Tone.js, which loads in its own chunk after the island has
 * appeared (`lazy.ts`), so the garden does not import them: `transport.ts` plugs them in here as it is made. Until
 * then there is no audio graph either, so the garden has nothing to give a voice to.
 */
import type { AudioGraph, Plant } from '../types.ts';
import type { NoteHandler } from './player.ts';

export interface Engine {
  /** Gives a plant its voice and starts its phrase, if the audio has started. */
  attach(p: Plant, audio: AudioGraph | null, onNote: NoteHandler): void;
  /** Fades a plant's voice out over `fade` seconds and lets it go. */
  detach(p: Plant, fade: number): void;
  /** Sets each type's level from how many plants play. */
  mix(audio: AudioGraph | null, plants: ReadonlyArray<Plant>): void;
}

let current: Engine | null = null;

export function plugEngine(engine: Engine): void {
  current = engine;
}

/** The voices, once the sound code has loaded; `null` before. */
export const engine = (): Engine | null => current;
