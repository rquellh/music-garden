// Planting: tapping the island plants the chosen seed there; from the keyboard, a seed plants in an open spot.
import { describe, expect, it } from 'vitest';
import {
  MIDDLE,
  mountBegun,
  mountPage,
  plantCount,
  plantFromKeyboard,
  screen,
  settle,
  tapIsland,
  theIsland,
} from '../support/mount.ts';

describe('tapping the island', () => {
  it('plants the chosen seed where it is tapped', async () => {
    const { user, frames } = await mountBegun();

    await tapIsland(user);
    frames.advance(0.1);

    expect(plantCount()).toBe('1 of 16 plants');
  });

  it('will not plant right next to another plant', async () => {
    const { user } = await mountBegun();
    await tapIsland(user);

    await tapIsland(user, [MIDDLE[0] + 30, MIDDLE[1]]);

    expect(screen.getByText('Too close to another plant')).toBeVisible();
    expect(plantCount()).toBe('1 of 16 plants');
  });

  it('does not plant at the end of a drag, which only looks around', async () => {
    const { user } = await mountBegun();
    await plantFromKeyboard(user, 'Bell flower');
    const [x, y] = MIDDLE;

    await user.pointer([
      { keys: '[MouseLeft>]', target: theIsland(), coords: { clientX: x, clientY: y } },
      { coords: { clientX: x + 120, clientY: y } },
      { keys: '[/MouseLeft]', coords: { clientX: x + 120, clientY: y } },
    ]);

    expect(plantCount()).toBe('1 of 16 plants');
  });
});

describe('choosing a seed', () => {
  it('marks the bell flower as chosen at first, and another once pressed', async () => {
    const { user } = await mountBegun();
    expect(screen.getByRole('button', { name: 'Bell flower' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Moss pad' }));

    expect(screen.getByRole('button', { name: 'Moss pad' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Bell flower' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('plants the chosen seed, which the popover then names', async () => {
    const { user, frames } = await mountBegun();
    await user.click(screen.getByRole('button', { name: 'Root drum' }));

    await tapIsland(user);
    frames.advance(0.1);
    await tapIsland(user);

    expect(screen.getByRole('dialog', { name: 'Root drum' })).toBeVisible();
  });
});

describe('planting from the keyboard', () => {
  it('plants the seed in an open spot at once, and says so', async () => {
    const { user } = await mountBegun();

    await plantFromKeyboard(user, 'Pulse reed');

    expect(plantCount()).toBe('1 of 16 plants');
    expect(screen.getByText('Pulse reed planted')).toBeVisible();
  });

  it('keeps at most sixteen plants: the oldest makes way', async () => {
    const { user } = await mountBegun();

    for (let i = 0; i < 17; i++) {
      await plantFromKeyboard(user, 'Firefly vine');
    }

    expect(plantCount()).toBe('16 of 16 plants');
    expect(screen.getByText('The garden is full: each new seed replaces the oldest')).toBeVisible();
  });

  it('says nothing of the limit before the garden is full', async () => {
    const { user } = await mountBegun();

    for (let i = 0; i < 15; i++) {
      await plantFromKeyboard(user, 'Firefly vine');
    }

    expect(screen.getByText('Firefly vine planted')).toBeVisible();
  });
});

describe('planting before the sound has started', () => {
  it('starts the sound with the first plant from the keyboard', async () => {
    const { user, sound } = await mountPage();

    await plantFromKeyboard(user, 'Bell flower');
    await settle();

    expect(sound.status).toBe('playing');
    expect(plantCount()).toBe('1 of 16 plants');
  });
});

describe('the bloom arc', () => {
  const arcColours = (): Array<string | null> =>
    [...document.querySelectorAll('#bloom-gradient stop')].map((s) => s.getAttribute('stop-color'));

  it('is plain mint on a bare island, and takes on the colour of each kind planted', async () => {
    const { user } = await mountBegun();
    expect(arcColours()).toEqual(['#8fe3b5']);

    await plantFromKeyboard(user, 'Bell flower');
    await plantFromKeyboard(user, 'Moss pad');
    await plantFromKeyboard(user, 'Bell flower');

    expect(arcColours()).toEqual(['#8fe3b5', '#ffc46b', '#6ff0bf']);
  });
});
