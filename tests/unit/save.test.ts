// Keeping the journey between visits (src/game/save.ts). Storage may be missing, full or hold anything: then the
// garden starts fresh, and nothing breaks.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { freshJourney, loadJourney, saveJourney } from '../../src/game/save.ts';
import type { Journey } from '../../src/game/save.ts';

const KEY = 'music-garden:journey:v1';

/** Storage that keeps what it is given, starting with `saved` under the journey's key. */
function storage(saved?: unknown): Map<string, string> {
  const kept = new Map<string, string>();
  if (saved !== undefined) {
    kept.set(KEY, typeof saved === 'string' ? saved : JSON.stringify(saved));
  }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
  return kept;
}

const AWAY: Journey = {
  current: 'dunes',
  reached: ['meadow', 'crystal', 'dunes'],
  carried: ['geode'],
  meters: { meadow: 1, crystal: 1, dunes: 0.25 },
  hinted: true,
};

function refuse(): never {
  throw new Error('The storage is full');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a first visit', () => {
  it('starts in the meadow with nothing reached, carried or filled', () => {
    storage();

    expect(loadJourney()).toEqual({
      current: 'meadow',
      reached: ['meadow'],
      carried: [],
      meters: {},
      hinted: false,
    });
  });
});

describe('coming back', () => {
  it('finds the journey as it was saved', () => {
    storage();

    saveJourney(AWAY);

    expect(loadJourney()).toEqual(AWAY);
  });
});

describe('when storage is missing or broken', () => {
  it('starts fresh, and saving does nothing, with no storage at all', () => {
    vi.stubGlobal('localStorage', undefined);

    expect(loadJourney()).toEqual(freshJourney());
    expect(() => saveJourney(AWAY)).not.toThrow();
  });

  it('starts fresh, and saving does nothing, when storage throws', () => {
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });

    expect(loadJourney()).toEqual(freshJourney());
    expect(() => saveJourney(AWAY)).not.toThrow();
  });

  it('starts fresh when what is saved is not JSON, or not a journey', () => {
    for (const saved of ['{not json', '42', '"meadow"', '[]', 'null']) {
      storage(saved);
      expect(loadJourney(), saved).toEqual(freshJourney());
    }
  });
});

describe('a journey saved oddly', () => {
  it('keeps only lands, seeds and meters that make sense', () => {
    storage({
      current: 'crystal',
      reached: ['crystal', 'atlantis', 'crystal', 7],
      carried: ['geode', 'geode', 'rose', null],
      meters: { meadow: 3, crystal: -1, dunes: 0.5, atlantis: 0.5 },
      hinted: 'yes',
    });

    expect(loadJourney()).toEqual({
      current: 'crystal',
      reached: ['meadow', 'crystal'],
      carried: ['geode'],
      meters: { meadow: 1, crystal: 0 },
      hinted: false,
    });
  });

  it('goes back to the meadow if the land it was in was never reached', () => {
    storage({ current: 'dunes', reached: ['meadow'] });

    expect(loadJourney().current).toBe('meadow');
  });
});
