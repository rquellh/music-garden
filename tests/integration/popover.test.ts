// The popover over a chosen plant: mute, reseed and remove.
import { describe, expect, it } from 'vitest';
import type { Mounted } from '../support/mount.ts';
import { MIDDLE, mountBegun, plantCount, screen, tapIsland } from '../support/mount.ts';

/** Plant a bell flower in the middle of the island and tap it, which opens its popover. */
async function openBell({ user, frames }: Mounted): Promise<HTMLElement> {
  await tapIsland(user);
  frames.advance(0.1);
  await tapIsland(user);
  return screen.getByRole('dialog', { name: 'Bell flower' });
}

describe('opening and closing', () => {
  it('opens on tapping a plant, and closes on tapping it again', async () => {
    const mounted = await mountBegun();
    const popover = await openBell(mounted);
    expect(popover).toBeVisible();

    await tapIsland(mounted.user);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes with Escape', async () => {
    const mounted = await mountBegun();
    await openBell(mounted);

    await mounted.user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on tapping open ground, without planting there', async () => {
    const mounted = await mountBegun();
    await openBell(mounted);

    await tapIsland(mounted.user, [MIDDLE[0] + 150, MIDDLE[1] + 40]);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(plantCount()).toBe('1 of 16 plants');
  });
});

describe('the options', () => {
  it('mutes a plant, and remembers it the next time it is opened', async () => {
    const mounted = await mountBegun();
    await openBell(mounted);

    await mounted.user.click(screen.getByRole('button', { name: 'Mute' }));

    expect(screen.getByRole('button', { name: 'Unmute' })).toHaveAttribute('aria-pressed', 'true');

    await mounted.user.keyboard('{Escape}');
    await tapIsland(mounted.user);

    expect(screen.getByRole('button', { name: 'Unmute' })).toBeVisible();

    await mounted.user.click(screen.getByRole('button', { name: 'Unmute' }));

    expect(screen.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('gives a plant a new phrase', async () => {
    const mounted = await mountBegun();
    await openBell(mounted);

    await mounted.user.click(screen.getByRole('button', { name: 'Reseed' }));

    expect(screen.getByText('New phrase')).toBeVisible();
    expect(plantCount()).toBe('1 of 16 plants');
  });

  it('removes a plant, and closes', async () => {
    const mounted = await mountBegun();
    await openBell(mounted);

    await mounted.user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(plantCount()).toBe('0 of 16 plants');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
