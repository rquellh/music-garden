// The sheet behind the tray's More button: opening and closing it, and its controls (play and pause, tempo, time of
// day, mute, undo and clear). Where it sits, a panel or a bottom sheet, is layout: the phone's E2E test owns it.
import { describe, expect, it } from 'vitest';
import {
  MIDDLE,
  mountBegun,
  openSheet,
  plantCount,
  plantFromKeyboard,
  screen,
  slider,
  slideTo,
  tapIsland,
  within,
} from '../support/mount.ts';

const more = () => screen.getByRole('button', { name: 'More controls' });

describe('opening and closing', () => {
  it('opens from the More button, with the focus inside it', async () => {
    const { user } = await mountBegun();

    const sheet = await openSheet(user);

    expect(sheet).toBeVisible();
    expect(more()).toHaveAttribute('aria-expanded', 'true');
    expect(within(sheet).getByRole('button', { name: 'Pause' })).toHaveFocus();
  });

  it('closes on the More button again, and gives it the focus back', async () => {
    const { user } = await mountBegun();
    await openSheet(user);

    await user.click(more());

    expect(screen.queryByRole('dialog', { name: 'Garden controls' })).not.toBeInTheDocument();
    expect(more()).toHaveAttribute('aria-expanded', 'false');
    expect(more()).toHaveFocus();
  });

  it('closes with Escape, and gives the focus back', async () => {
    const { user } = await mountBegun();
    await openSheet(user);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Garden controls' })).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
  });

  it('closes on its Close button', async () => {
    const { user } = await mountBegun();
    await openSheet(user);

    await user.click(screen.getByRole('button', { name: 'Close controls' }));

    expect(screen.queryByRole('dialog', { name: 'Garden controls' })).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
  });

  it('closes on a tap outside it, without planting there', async () => {
    const { user } = await mountBegun();
    await openSheet(user);

    await tapIsland(user, MIDDLE);

    expect(screen.queryByRole('dialog', { name: 'Garden controls' })).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
    expect(plantCount()).toBe('0 of 16 plants');
  });

  it('names the land and how full its bloom is', async () => {
    const { user } = await mountBegun({ journey: { meters: { meadow: 0.6 } } });

    const sheet = await openSheet(user);

    expect(sheet).toHaveTextContent('Twilight meadow');
    expect(sheet).toHaveTextContent('60% in bloom');
  });
});

describe('play and pause', () => {
  it('pauses the sound and plays it again', async () => {
    const { user, sound } = await mountBegun();
    await openSheet(user);

    await user.click(screen.getByRole('button', { name: 'Pause' }));

    expect(sound.status).toBe('paused');
    expect(screen.getByRole('button', { name: 'Play' })).toHaveAttribute('aria-pressed', 'false');

    await user.click(screen.getByRole('button', { name: 'Play' }));

    expect(sound.status).toBe('playing');
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('the sliders', () => {
  it('sets the tempo, and shows it', async () => {
    const { user, sound } = await mountBegun();
    await openSheet(user);

    await slideTo(user, slider(/^Tempo/), 96);

    expect(sound.tempo).toBe(96);
    expect(screen.getByText('96 BPM')).toBeVisible();
  });

  it('names the time of day as it goes from dusk to deep night', async () => {
    const { user } = await mountBegun();
    await openSheet(user);
    expect(screen.getByText('Twilight')).toBeVisible();

    await slideTo(user, slider(/^Time of day/), 10);
    expect(screen.getByText('Dusk')).toBeVisible();

    await slideTo(user, slider(/^Time of day/), 90);
    expect(screen.getByText('Deep night')).toBeVisible();
  });
});

describe('mute', () => {
  it('silences the garden, and brings it back', async () => {
    const { user, sound } = await mountBegun();
    await openSheet(user);

    await user.click(screen.getByRole('button', { name: 'Mute sound' }));

    expect(sound.volume).toBe(0);
    expect(screen.getByRole('button', { name: 'Mute sound' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Mute sound' }));

    expect(sound.volume).toBe(80);
    expect(screen.getByRole('button', { name: 'Mute sound' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});

describe('undo and clear', () => {
  it('undoes the newest plant, one at a time', async () => {
    const { user } = await mountBegun();
    await plantFromKeyboard(user, 'Bell flower');
    await plantFromKeyboard(user, 'Moss pad');
    await openSheet(user);

    await user.click(screen.getByRole('button', { name: 'Undo plant' }));
    expect(plantCount()).toBe('1 of 16 plants');

    await user.click(screen.getByRole('button', { name: 'Undo plant' }));
    expect(plantCount()).toBe('0 of 16 plants');
    expect(screen.getByRole('button', { name: 'Undo plant' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear garden' })).toBeDisabled();
  });

  it('clears the garden a plant at a time, and says so', async () => {
    const { user, frames } = await mountBegun();
    for (const seed of ['Bell flower', 'Moss pad', 'Pulse reed']) {
      await plantFromKeyboard(user, seed);
    }
    await openSheet(user);

    await user.click(screen.getByRole('button', { name: 'Clear garden' }));

    expect(screen.getByText('Garden cleared')).toBeVisible();
    frames.advance(1);
    expect(plantCount()).toBe('0 of 16 plants');
  });
});
