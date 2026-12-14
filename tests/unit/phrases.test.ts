// Each plant's loop (src/music/phrases.ts), grown from its seed: the same seed always plays the same phrase, for
// every type, and its notes stay where they can be heard.
import { describe, expect, it } from 'vitest';
import { LANDS } from '../../src/land.ts';
import { genPhrase } from '../../src/music/phrases.ts';
import { pentaMidi, setScale } from '../../src/music/scale.ts';
import { must } from '../../src/must.ts';
import { TYPES } from '../../src/plants/catalog.ts';
import type { PlantType, StepEvent } from '../../src/types.ts';

const ALL_TYPES = Object.keys(TYPES).filter((t): t is PlantType => t in TYPES);
const SEEDS = [1, 42, 123_456_789, 987_654_321, 2 ** 31 - 1];
/** Near the middle of the island, and near its edge. */
const PLACES = [0.1, 0.9];
/** How many scale steps above a step's own note the player can add (player.ts): a second note, a cluster, a fifth. */
const ADDED: Record<PlantType, number> = {
  bell: 0,
  moss: 0,
  reed: 0,
  drum: 0,
  vine: 2,
  chime: 3,
  geode: 3,
  cactus: 2,
  lily: 0,
};

const notes = (steps: ReadonlyArray<StepEvent | null>) =>
  steps.filter((s): s is StepEvent => s !== null);

describe.each(ALL_TYPES)('a %s', (type) => {
  it('plays the same phrase for the same seed and place, and another for another seed', () => {
    for (const seed of SEEDS) {
      for (const dist of PLACES) {
        expect(genPhrase({ type, seed, dist })).toEqual(genPhrase({ type, seed, dist }));
      }
    }
    const phrases = SEEDS.map((seed) => JSON.stringify(genPhrase({ type, seed, dist: 0.5 })));
    expect(new Set(phrases).size).toBeGreaterThan(1);
  });

  it('has a loop as long as it says, with something to play', () => {
    for (const seed of SEEDS) {
      const phrase = genPhrase({ type, seed, dist: 0.5 });
      expect([16, 32, 64]).toContain(phrase.len);
      // a step is chosen by its place in the loop, so there must be one for each place
      expect(phrase.steps.length).toBeGreaterThanOrEqual(phrase.len);
      expect(notes(phrase.steps).length).toBeGreaterThan(0);
      expect(phrase.base).toBeGreaterThan(0);
      expect(phrase.grow).toBeGreaterThan(0);
    }
  });

  it('plays its notes within MIDI 24 to 120 in every land, at a sensible loudness', () => {
    for (const land of LANDS) {
      setScale(land.scale);
      for (const seed of SEEDS) {
        for (const dist of PLACES) {
          const phrase = genPhrase({ type, seed, dist });
          for (const step of notes(phrase.steps)) {
            const midi = step.n ?? pentaMidi(phrase.root, step.i ?? 0);
            const top = step.n ?? pentaMidi(phrase.root, (step.i ?? 0) + ADDED[type]);
            expect(midi, `${land.id} seed ${seed}`).toBeGreaterThanOrEqual(24);
            expect(top, `${land.id} seed ${seed}`).toBeLessThanOrEqual(120);
            expect(step.v ?? 0.7).toBeGreaterThan(0);
            expect(step.v ?? 0.7).toBeLessThanOrEqual(1);
          }
        }
      }
    }
    setScale(must(LANDS[0]).scale);
  });
});

describe('the moss pad', () => {
  it('adds every chord tone, each once, in an order of its own', () => {
    for (const seed of SEEDS) {
      expect(genPhrase({ type: 'moss', seed, dist: 0.5 }).order.toSorted((a, b) => a - b)).toEqual([
        1, 2, 3, 4,
      ]);
    }
  });
});
