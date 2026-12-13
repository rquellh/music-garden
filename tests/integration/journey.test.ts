// The journey: grown plants fill the bloom meter, a full bloom opens the path to the next land, travelling there
// (carrying a seed from a land with seeds of its own), the land picker, and the tray offering each land's seeds.
import { describe, expect, it } from 'vitest';
import { LANDS } from '../../src/land.ts';
import { must } from '../../src/must.ts';
import {
  mountBegun,
  mountPage,
  plantCount,
  plantFromKeyboard,
  savedJourney,
  screen,
  settle,
  traySeeds,
  within,
} from '../support/mount.ts';

const MEADOW_SEEDS = ['Bell flower', 'Moss pad', 'Pulse reed', 'Root drum', 'Firefly vine'];
const scaleOf = (id: string) => must(LANDS.find((l) => l.id === id)).scale;
/** Seconds a plant takes to grow up, with a little to spare. */
const GROWN = 31;
/** Seconds the trip to another land takes, with a little to spare. The page then names the land: `settle()`. */
const TRIP = 5;

const meter = () => screen.getByRole('meter', { name: 'Bloom' });
const landName = () =>
  screen.getByText(/^(Twilight meadow|Crystal hollow|Moon dunes)$/, { selector: 'p' });
/** The card above the tray, named by its heading. */
const card = (name: string) => screen.getByRole('region', { name });
const noCard = () => screen.queryByRole('region', { name: /^(?!Garden controls)/ });
const pathButton = (to: string) =>
  screen.getByRole('button', { name: `Travel to ${to}`, description: '' });

describe('the bloom meter', () => {
  it('starts empty in a new garden', async () => {
    await mountBegun();

    expect(meter()).toHaveAttribute('aria-valuenow', '0');
    expect(meter()).toHaveAttribute('aria-valuetext', '0% in bloom');
  });

  it('fills only once plants are grown', async () => {
    const { user, frames } = await mountBegun({ journey: { meters: { meadow: 0.5 } } });
    for (const seed of MEADOW_SEEDS) {
      await plantFromKeyboard(user, seed);
    }

    frames.advance(20);
    expect(meter()).toHaveAttribute('aria-valuenow', '50');

    frames.advance(20);
    expect(Number(meter().getAttribute('aria-valuenow'))).toBeGreaterThan(50);
  });

  it('does not fill while the sound is paused', async () => {
    const { user, frames } = await mountBegun({ journey: { meters: { meadow: 0.5 } } });
    for (const seed of MEADOW_SEEDS) {
      await plantFromKeyboard(user, seed);
    }
    await user.click(screen.getByRole('button', { name: 'Pause' }));

    frames.advance(40);

    expect(meter()).toHaveAttribute('aria-valuenow', '50');
  });

  it('comes back as it was on the next visit', async () => {
    await mountPage({ journey: { meters: { meadow: 0.42 } } });

    expect(meter()).toHaveAttribute('aria-valuetext', '42% in bloom');
  });
});

describe('a full bloom', () => {
  it('celebrates, and opens the path to the crystal hollow', async () => {
    const { user, frames, sound } = await mountBegun({ journey: { meters: { meadow: 0.999 } } });
    for (const seed of MEADOW_SEEDS) {
      await plantFromKeyboard(user, seed);
    }

    frames.advance(GROWN);

    expect(meter()).toHaveAttribute('aria-valuetext', 'In full bloom');
    expect(card('Full bloom')).toBeVisible();
    expect(
      within(card('Full bloom')).getByText('A path of light opens to Crystal hollow.'),
    ).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Travel to Crystal hollow' })).toHaveLength(2);
    expect(sound.blooms).toBe(1);
    expect(savedJourney().meters.meadow).toBe(1);
  });

  it('can be put off with Later, leaving the path open', async () => {
    const { user, frames } = await mountBegun({ journey: { meters: { meadow: 0.999 } } });
    for (const seed of MEADOW_SEEDS) {
      await plantFromKeyboard(user, seed);
    }
    frames.advance(GROWN);

    await user.click(screen.getByRole('button', { name: 'Later' }));

    expect(noCard()).not.toBeInTheDocument();
    expect(pathButton('Crystal hollow')).toBeVisible();
  });

  it('leaves the path open on the next visit', async () => {
    await mountPage({ journey: { meters: { meadow: 1 } } });

    expect(pathButton('Crystal hollow')).toBeVisible();
  });

  it('opens no path in the last land: the garden just glows', async () => {
    const { user, frames } = await mountBegun({
      journey: {
        current: 'dunes',
        reached: ['meadow', 'crystal', 'dunes'],
        meters: { dunes: 0.999 },
      },
    });
    for (const seed of MEADOW_SEEDS) {
      await plantFromKeyboard(user, seed);
    }

    frames.advance(GROWN);

    expect(within(card('Full bloom')).getByText(/^The whole garden glows/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Travel to/ })).not.toBeInTheDocument();
  });
});

describe('travelling', () => {
  it('goes to the crystal hollow: a bare island, its name, its scale and its seeds', async () => {
    const { user, frames, sound } = await mountBegun({ journey: { meters: { meadow: 1 } } });
    await plantFromKeyboard(user, 'Bell flower');

    await user.click(pathButton('Crystal hollow'));
    frames.advance(TRIP);
    await settle();

    expect(card('Crystal hollow')).toBeVisible();
    expect(landName()).toHaveTextContent('Crystal hollow');
    expect(plantCount()).toBe('0 of 16 plants');
    expect(meter()).toHaveAttribute('aria-valuenow', '0');
    expect(sound.lands.at(-1)?.scale).toEqual(scaleOf('crystal'));
    expect(traySeeds()).toEqual([...MEADOW_SEEDS, 'Glass chime', 'Geode hum']);
    expect(screen.queryByRole('button', { name: /^Travel to/ })).not.toBeInTheDocument();
    expect(savedJourney()).toMatchObject({ current: 'crystal', reached: ['meadow', 'crystal'] });
  });

  it('puts the arrival card away after a few seconds', async () => {
    const { user, frames } = await mountBegun({ journey: { meters: { meadow: 1 } } });
    await user.click(pathButton('Crystal hollow'));
    frames.advance(TRIP);
    await settle();
    expect(card('Crystal hollow')).toBeVisible();

    frames.advance(10);

    expect(noCard()).not.toBeInTheDocument();
  });

  it('asks which seed to carry on leaving a land with seeds of its own', async () => {
    const { user, frames } = await mountBegun({
      journey: { current: 'crystal', reached: ['meadow', 'crystal'], meters: { crystal: 1 } },
    });

    await user.click(pathButton('Moon dunes'));

    expect(card('Carry a seed')).toBeVisible();
    const choices = within(card('Carry a seed'))
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(choices).toEqual(['Glass chime', 'Geode hum', 'Stay here']);

    await user.click(within(card('Carry a seed')).getByRole('button', { name: 'Geode hum' }));
    frames.advance(TRIP);
    await settle();

    expect(landName()).toHaveTextContent('Moon dunes');
    expect(traySeeds()).toEqual([...MEADOW_SEEDS, 'Geode hum', 'Moon cactus', 'Wind lily']);
    expect(savedJourney().carried).toEqual(['geode']);
  });

  it('stays put when the carry choice is called off', async () => {
    const { user, frames } = await mountBegun({
      journey: { current: 'crystal', reached: ['meadow', 'crystal'], meters: { crystal: 1 } },
    });
    await user.click(pathButton('Moon dunes'));

    await user.click(screen.getByRole('button', { name: 'Stay here' }));
    frames.advance(TRIP);
    await settle();

    expect(landName()).toHaveTextContent('Crystal hollow');
    expect(pathButton('Moon dunes')).toBeVisible();
    expect(savedJourney().current).toBe('crystal');
  });
});

describe('the land picker', () => {
  it('is not offered until every land is reached', async () => {
    await mountPage({ journey: { current: 'crystal', reached: ['meadow', 'crystal'] } });

    expect(screen.queryByRole('button', { name: 'Meadow' })).not.toBeInTheDocument();
  });

  it('goes back to any land once all are reached, keeping its meter', async () => {
    const { user, frames } = await mountBegun({
      journey: {
        current: 'dunes',
        reached: ['meadow', 'crystal', 'dunes'],
        carried: ['geode', 'lily'],
        meters: { meadow: 1, crystal: 1, dunes: 0.3 },
      },
    });
    expect(screen.getByRole('button', { name: 'Dunes' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Meadow' }));
    frames.advance(TRIP);
    await settle();

    expect(landName()).toHaveTextContent('Twilight meadow');
    expect(screen.getByRole('button', { name: 'Meadow' })).toHaveAttribute('aria-pressed', 'true');
    expect(meter()).toHaveAttribute('aria-valuetext', 'In full bloom');
    expect(traySeeds()).toEqual([...MEADOW_SEEDS, 'Geode hum', 'Wind lily']);
  });
});

describe('the tray in each land', () => {
  it('offers the five meadow seeds in the meadow', async () => {
    await mountPage();

    expect(traySeeds()).toEqual(MEADOW_SEEDS);
  });

  it('adds the land’s own seeds, and carried ones, elsewhere, in the tray’s order', async () => {
    await mountPage({
      journey: { current: 'dunes', reached: ['meadow', 'crystal', 'dunes'], carried: ['chime'] },
    });

    expect(traySeeds()).toEqual([...MEADOW_SEEDS, 'Glass chime', 'Moon cactus', 'Wind lily']);
  });

  it('opens in the land it was left in, at that land’s scale', async () => {
    const { sound } = await mountPage({
      journey: { current: 'crystal', reached: ['meadow', 'crystal'] },
    });

    expect(landName()).toHaveTextContent('Crystal hollow');
    expect(sound.lands.at(-1)).toEqual({ scale: scaleOf('crystal'), fade: 0 });
  });
});
