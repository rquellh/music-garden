// The journey between lands (src/game/lands.ts): which seeds grow where, where a full bloom leads, travelling, and
// carrying one seed from each land left behind.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carryChoices, MEADOW_SEEDS, nextLand, Progress, seedsFor } from '../../src/game/lands.ts';
import { freshJourney, loadJourney } from '../../src/game/save.ts';
import type { Journey } from '../../src/game/save.ts';
import { LANDS } from '../../src/land.ts';

/** A journey with these changes from a fresh one. */
const journey = (changes: Partial<Journey> = {}): Journey => ({ ...freshJourney(), ...changes });

/** A journey that has reached the crystal hollow and is there now. */
const inCrystal = (changes: Partial<Journey> = {}): Journey =>
  journey({ current: 'crystal', reached: ['meadow', 'crystal'], ...changes });

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the seeds of each land', () => {
  it('offers the five meadow seeds in every land, then the land’s own', () => {
    expect(seedsFor('meadow', [])).toEqual(MEADOW_SEEDS);
    expect(seedsFor('crystal', [])).toEqual([...MEADOW_SEEDS, 'chime', 'geode']);
    expect(seedsFor('dunes', [])).toEqual([...MEADOW_SEEDS, 'cactus', 'lily']);
  });

  it('adds carried seeds once, after the land’s own', () => {
    expect(seedsFor('dunes', ['geode'])).toEqual([...MEADOW_SEEDS, 'cactus', 'lily', 'geode']);
    expect(seedsFor('crystal', ['geode'])).toEqual([...MEADOW_SEEDS, 'chime', 'geode']);
  });

  it('gives every land after the meadow seeds of its own', () => {
    for (const land of LANDS.slice(1)) {
      expect(land.native.length, land.id).toBeGreaterThan(0);
    }
  });
});

describe('where a full bloom leads', () => {
  it('leads on to the next land, in order, until the last', () => {
    expect(nextLand(journey())?.id).toBe('crystal');
    expect(nextLand(journey({ current: 'crystal', reached: ['meadow', 'crystal'] }))?.id).toBe(
      'dunes',
    );
    expect(nextLand(journey({ current: 'dunes', reached: ['meadow', 'crystal', 'dunes'] }))).toBe(
      null,
    );
  });

  it('opens no path back to a land already reached', () => {
    expect(nextLand(journey({ reached: ['meadow', 'crystal'] }))).toBe(null);
  });

  it('opens the path only when this land’s meter is full', () => {
    expect(new Progress(journey({ meters: { meadow: 0.99 } })).pathOpen()).toBe(null);
    expect(new Progress(journey({ meters: { meadow: 1 } })).pathOpen()?.id).toBe('crystal');
  });
});

describe('travelling', () => {
  it('reaches the new land with an empty meter, and keeps the old land’s', () => {
    const progress = new Progress(journey({ meters: { meadow: 1 } }));

    progress.travel('crystal', null);

    expect(progress.journey).toMatchObject({
      current: 'crystal',
      reached: ['meadow', 'crystal'],
      meters: { meadow: 1, crystal: 0 },
    });
    expect(progress.meter).toBe(0);
  });

  it('keeps a land’s meter when going back to it', () => {
    const progress = new Progress(
      journey({
        current: 'dunes',
        reached: ['meadow', 'crystal', 'dunes'],
        meters: { meadow: 1, crystal: 1, dunes: 0.4 },
      }),
    );

    progress.travel('crystal', null);
    progress.travel('dunes', null);

    expect(progress.meter).toBe(0.4);
  });

  it('saves the journey for the next visit', () => {
    new Progress(journey({ meters: { meadow: 1 } })).travel('crystal', null);

    expect(loadJourney()).toMatchObject({ current: 'crystal', reached: ['meadow', 'crystal'] });
  });

  it('lets every land be revisited once the last is reached', () => {
    expect(new Progress(journey({ reached: ['meadow', 'crystal'] })).canRevisit()).toBe(false);
    expect(new Progress(journey({ reached: ['meadow', 'crystal', 'dunes'] })).canRevisit()).toBe(
      true,
    );
  });
});

describe('carrying a seed', () => {
  it('offers the land’s own seeds, and none from the meadow', () => {
    expect(carryChoices(inCrystal())).toEqual(['chime', 'geode']);
    expect(carryChoices(journey())).toEqual([]);
  });

  it('carries the chosen seed', () => {
    const progress = new Progress(inCrystal());

    progress.travel('dunes', 'geode');

    expect(progress.journey.carried).toEqual(['geode']);
  });

  it('carries one seed a land: none more once one is carried', () => {
    const progress = new Progress(inCrystal({ carried: ['chime'] }));
    expect(carryChoices(progress.journey)).toEqual([]);

    progress.travel('dunes', 'geode');

    expect(progress.journey.carried).toEqual(['chime']);
  });

  it('will not carry a seed from another land', () => {
    const progress = new Progress(inCrystal());

    progress.travel('dunes', 'lily');

    expect(progress.journey.carried).toEqual([]);
  });
});
