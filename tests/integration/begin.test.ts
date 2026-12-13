// The "Tap to begin" cover: the island waits under it, bare, and a tap anywhere starts the sound.
import { describe, expect, it } from 'vitest';
import { mountPage, plantCount, pressBegin, screen } from '../support/mount.ts';

describe('the cover', () => {
  it('shows over a bare island, with no sound yet', async () => {
    const { sound } = await mountPage();

    expect(screen.getByRole('button', { name: 'Tap to begin' })).toBeVisible();
    expect(screen.getByText(/^Sound on. The island is bare/)).toBeVisible();
    expect(sound.status).toBe('silent');
    expect(screen.getByRole('button', { name: 'Play' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('counts no plants, with nothing to undo or clear', async () => {
    await mountPage();

    expect(plantCount()).toBe('0 of 16 plants');
    expect(screen.getByRole('button', { name: 'Undo plant' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
  });

  it('starts the sound and goes away when pressed', async () => {
    const { user, sound } = await mountPage();

    await pressBegin(user);

    expect(sound.status).toBe('playing');
    expect(screen.getByRole('button', { name: 'Tap to begin' })).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('starts the sound at the panel’s tempo and volume', async () => {
    const { user, sound } = await mountPage();

    await pressBegin(user);

    expect(sound.tempo).toBe(78);
    expect(sound.volume).toBe(80);
  });

  it('starts from a tap anywhere on it, not only on the button', async () => {
    const { user, sound } = await mountPage();

    await user.click(screen.getByText(/^Sound on. The island is bare/));
    await Promise.resolve();

    expect(sound.status).toBe('playing');
  });

  it('says so when the sound cannot start, and Play tries again', async () => {
    const { user, sound } = await mountPage();
    sound.broken = true;

    await pressBegin(user);

    expect(screen.getByText('Audio could not start')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();

    sound.broken = false;
    await user.click(screen.getByRole('button', { name: 'Play' }));
    await Promise.resolve();
    await Promise.resolve();

    expect(sound.status).toBe('playing');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });
});

describe('the bloom hint', () => {
  it('tells a first visitor what fills the bloom', async () => {
    await mountPage();

    expect(screen.getByText('Mature plants of different kinds fill the bloom')).toBeVisible();
  });

  it('is not shown again on a later visit', async () => {
    await mountPage({ journey: { hinted: true } });

    expect(screen.getByText('Mature plants of different kinds fill the bloom')).not.toBeVisible();
  });
});
