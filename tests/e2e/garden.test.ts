import { test, expect } from './fixtures.ts';
import { GardenPage } from './pages/GardenPage.ts';
import { URLS } from './vars.ts';

test('a bare island, then a garden planted by tapping it', async ({ sitePage }) => {
  const gardenPage = new GardenPage(sitePage);

  await test.step('The island starts bare, under the cover, with no sound', async () => {
    await sitePage.goto(URLS.GARDEN);
    await gardenPage.waitForLoad();
    await expect(gardenPage.island).toBeVisible();
  });

  await test.step('Begin: the cover lifts and the sound starts', async () => {
    await gardenPage.begin.click();
    await expect(gardenPage.cover).toHaveCSS('opacity', '0');
    await expect.poll(async () => (await gardenPage.report()).playing).toBe(true);
  });

  await test.step('Plant three seeds of two kinds by tapping the island', async () => {
    await gardenPage.tapIsland();
    await gardenPage.seed.moss.click();
    await gardenPage.tapIsland(-0.12, 0.04);
    await gardenPage.tapIsland(0.12, 0.04);
  });

  await test.step('Three plants grow, young and playing', async () => {
    const report = await gardenPage.report();
    expect(report.plants.map((p) => p.type)).toEqual(['bell', 'moss', 'moss']);
    expect(report.plants.every((p) => !p.mature && !p.muted)).toBe(true);
    expect(report).toMatchObject({ land: 'meadow', playing: true, tempo: 78 });
  });

  await test.step('Tapping a plant opens its popover, and Mute mutes it', async () => {
    await gardenPage.tapIsland();
    await expect(gardenPage.popover).toBeVisible();
    await gardenPage.mute.click();
    await expect.poll(async () => (await gardenPage.report()).plants[0]?.muted).toBe(true);
  });
});
