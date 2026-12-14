// The first visit: no cover to press. The island waits bare and silent, a faint hint says to tap it, and the first tap
// (on the island, the tray or the More button) starts the sound, as the browser allows only after one.
import { describe, expect, it } from 'vitest';
import {
  mountPage,
  openSheet,
  plantCount,
  savedJourney,
  screen,
  settle,
  tapIsland,
} from '../support/mount.ts';

describe('before the first tap', () => {
  it('shows a bare island with no sound, and nothing to press first', async () => {
    const { sound } = await mountPage();

    expect(sound.status).toBe('silent');
    expect(plantCount()).toBe('0 of 16 plants');
    expect(screen.queryByRole('button', { name: /begin/i })).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Seeds' })).toBeVisible();
    expect(screen.getByRole('meter', { name: 'Bloom' })).toBeVisible();
  });

  it('has nothing to undo or clear', async () => {
    const { user } = await mountPage();

    await openSheet(user);

    expect(screen.getByRole('button', { name: 'Undo plant' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear garden' })).toBeDisabled();
  });
});

describe('the first tap', () => {
  it('on the island starts the sound and plants there', async () => {
    const { user, sound, frames } = await mountPage();

    await tapIsland(user);
    await settle();
    frames.advance(0.1);

    expect(sound.status).toBe('playing');
    expect(plantCount()).toBe('1 of 16 plants');
  });

  it('starts the sound at the sheet’s tempo, at full volume', async () => {
    const { user, sound } = await mountPage();

    await tapIsland(user);
    await settle();

    expect(sound.tempo).toBe(78);
    expect(sound.volume).toBe(80);
  });

  it('on a seed in the tray starts the sound', async () => {
    const { user, sound } = await mountPage();

    await user.click(screen.getByRole('button', { name: 'Moss pad' }));
    await settle();

    expect(sound.status).toBe('playing');
    expect(plantCount()).toBe('0 of 16 plants');
  });

  it('on the More button starts the sound', async () => {
    const { user, sound } = await mountPage();

    await openSheet(user);
    await settle();

    expect(sound.status).toBe('playing');
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says so when the sound cannot start, and Play tries again', async () => {
    const { user, sound } = await mountPage();
    sound.broken = true;

    await tapIsland(user);
    await settle();

    expect(screen.getByText('Audio could not start')).toBeVisible();

    await openSheet(user);
    await settle();
    sound.broken = false;
    await user.click(screen.getByRole('button', { name: 'Play' }));
    await settle();

    expect(sound.status).toBe('playing');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });
});

describe('the hint to plant', () => {
  it('tells a first visitor to tap the island', async () => {
    await mountPage();

    expect(screen.getByText('Tap the island to plant')).toBeVisible();
  });

  it('goes away with the first plant, for good', async () => {
    const { user } = await mountPage();

    await tapIsland(user);

    expect(screen.getByText('Tap the island to plant')).not.toBeVisible();
    expect(savedJourney().hinted).toBe(true);
  });

  it('stays until something is planted, even on a later visit', async () => {
    await mountPage({ journey: { hinted: false, meters: { meadow: 0.2 } } });

    expect(screen.getByText('Tap the island to plant')).toBeVisible();
  });

  it('is not shown once something has been planted', async () => {
    await mountPage({ journey: { hinted: true } });

    expect(screen.getByText('Tap the island to plant')).not.toBeVisible();
  });
});
