import { test, expect } from './fixtures.ts';
import { GardenPage } from './pages/GardenPage.ts';
import { URLS } from './vars.ts';

test('a first visit: the first tap on the island starts the sound and plants', async ({
  sitePage,
}) => {
  const gardenPage = new GardenPage(sitePage);

  await test.step('The island starts bare and silent, with a hint to tap it', async () => {
    await sitePage.goto(URLS.GARDEN);
    await gardenPage.waitForLoad();
    await expect(gardenPage.island).toBeVisible();
    await expect(gardenPage.hint).toHaveText('Tap the island to plant');
  });

  await test.step('The first tap plants a bell flower, and the sound starts', async () => {
    await gardenPage.tapIsland();
    await expect.poll(async () => (await gardenPage.report()).playing).toBe(true);
    expect((await gardenPage.report()).plants.map((p) => p.type)).toEqual(['bell']);
    await expect(gardenPage.hint).toBeHidden();
  });

  await test.step('Plant two moss pads by tapping the island', async () => {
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

  await test.step('Come back later: the hint stays away', async () => {
    await sitePage.reload();
    await gardenPage.waitForLoad();
    await expect(gardenPage.hint).toBeHidden();
  });
});
