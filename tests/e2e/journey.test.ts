import { test, expect } from './fixtures.ts';
import { GardenPage } from './pages/GardenPage.ts';
import { JourneyPage } from './pages/JourneyPage.ts';
import { JOURNEYS, URLS } from './vars.ts';

test('from a meadow in full bloom to the crystal hollow', async ({ sitePage }) => {
  const gardenPage = new GardenPage(sitePage);
  const journeyPage = new JourneyPage(sitePage);

  await test.step('Come back to a meadow in full bloom: one path leads on', async () => {
    await gardenPage.remember(JOURNEYS.MEADOW_BLOOMED);
    await sitePage.goto(URLS.GARDEN);
    await gardenPage.waitForLoad();
    await expect(journeyPage.pathTravel).toHaveText('Travel to Crystal hollow');
    await expect(journeyPage.travel).toHaveCount(1);
    expect(await gardenPage.report()).toMatchObject({ land: 'meadow', meter: 1 });
  });

  await test.step('Plant a seed, which starts the sound, then follow the path', async () => {
    await gardenPage.tapIsland();
    await expect.poll(async () => (await gardenPage.report()).playing).toBe(true);
    await journeyPage.pathTravel.click();
  });

  await test.step('Arrive in the crystal hollow: a bare island with seeds of its own', async () => {
    await expect(journeyPage.card).toContainText('Crystal hollow');
    expect(await gardenPage.report()).toMatchObject({
      land: 'crystal',
      reached: ['meadow', 'crystal'],
      meter: 0,
      plants: [],
      playing: true,
    });
    await expect(journeyPage.path).toBeHidden();
    await expect(journeyPage.travel).toHaveCount(0);
    await gardenPage.seed.chime.scrollIntoViewIfNeeded();
    await expect(gardenPage.seed.chime).toBeVisible();
  });
});
