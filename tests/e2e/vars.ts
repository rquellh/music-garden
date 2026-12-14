/** The addresses specs open (relative: the config's baseURL ends in "/"), and journeys saved before a visit. */
import type { Journey } from '../../src/game/save.ts';

export const URLS = {
  /** The garden: there are no addresses of its own. Where it starts comes from the saved journey. */
  GARDEN: './',
};

/** Where the journey is kept between visits. */
export const JOURNEY_KEY = 'music-garden:journey:v1';

/** Journeys to start from, saved with `GardenPage.remember()` before the visit. */
export const JOURNEYS = {
  /** The meadow is in full bloom, so the path to the crystal hollow is open. */
  MEADOW_BLOOMED: {
    current: 'meadow',
    reached: ['meadow'],
    carried: [],
    meters: { meadow: 1 },
    hinted: true,
  },
  /** Just arrived in the crystal hollow: its seeds fill the tray past a phone's width. */
  IN_CRYSTAL: {
    current: 'crystal',
    reached: ['meadow', 'crystal'],
    carried: [],
    meters: { meadow: 1, crystal: 0 },
    hinted: true,
  },
} satisfies Record<string, Journey>;
