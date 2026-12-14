// The controls panel: play and pause, tempo, time of day, volume, undo and clear. (Folding it away happens only on
// a narrow screen, so the phone's E2E layout test owns it.)
import { describe, expect, it } from 'vitest';
import {
  mountBegun,
  plantCount,
  plantFromKeyboard,
  screen,
  slider,
  slideTo,
} from '../support/mount.ts';

describe('play and pause', () => {
  it('pauses the sound and plays it again', async () => {
    const { user, sound } = await mountBegun();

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

    await slideTo(user, slider(/^Tempo/), 96);

    expect(sound.tempo).toBe(96);
    expect(screen.getByText('96 BPM')).toBeVisible();
  });

  it('sets the volume, and shows it', async () => {
    const { user, sound } = await mountBegun();

    await slideTo(user, slider(/^Volume/), 40);

    expect(sound.volume).toBe(40);
    expect(screen.getByText('40%')).toBeVisible();
  });

  it('names the time of day as it goes from dusk to deep night', async () => {
    const { user } = await mountBegun();
    expect(screen.getByText('Twilight')).toBeVisible();

    await slideTo(user, slider(/^Time of day/), 10);
    expect(screen.getByText('Dusk')).toBeVisible();

    await slideTo(user, slider(/^Time of day/), 90);
    expect(screen.getByText('Deep night')).toBeVisible();
  });
});

describe('undo and clear', () => {
  it('undoes the newest plant, one at a time', async () => {
    const { user } = await mountBegun();
    await plantFromKeyboard(user, 'Bell flower');
    await plantFromKeyboard(user, 'Moss pad');

    await user.click(screen.getByRole('button', { name: 'Undo plant' }));
    expect(plantCount()).toBe('1 of 16 plants');

    await user.click(screen.getByRole('button', { name: 'Undo plant' }));
    expect(plantCount()).toBe('0 of 16 plants');
    expect(screen.getByRole('button', { name: 'Undo plant' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
  });

  it('clears the garden a plant at a time, and says so', async () => {
    const { user, frames } = await mountBegun();
    for (const seed of ['Bell flower', 'Moss pad', 'Pulse reed']) {
      await plantFromKeyboard(user, seed);
    }

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByText('Garden cleared')).toBeVisible();
    frames.advance(1);
    expect(plantCount()).toBe('0 of 16 plants');
  });
});
