import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures.ts';
import { GardenPage } from './pages/GardenPage.ts';
import { JourneyPage } from './pages/JourneyPage.ts';
import { JOURNEYS, URLS } from './vars.ts';

/** How far an element's content runs past its right edge (0 when it fits). */
const overflow = (locator: Locator) =>
  locator.evaluate((element) => element.scrollWidth - element.clientWidth);

test.describe('Layout on the phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'These are the checks for a small screen.');

  test('nothing scrolls sideways, the seeds scroll past a pinned More, and the sheet fits', async ({
    sitePage,
  }) => {
    const gardenPage = new GardenPage(sitePage);
    const journeyPage = new JourneyPage(sitePage);

    await test.step('In the crystal hollow, with seven seeds in the tray', async () => {
      await gardenPage.remember(JOURNEYS.IN_CRYSTAL);
      await sitePage.goto(URLS.GARDEN);
      await gardenPage.waitForLoad();
    });

    await test.step('The page does not scroll sideways', async () => {
      expect(await overflow(gardenPage.document), 'sideways scroll on the page').toBe(0);
      await expect(journeyPage.meter).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.tray).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.more).toBeInViewport({ ratio: 1 });
    });

    await test.step('The seeds scroll to the last one, and More stays put', async () => {
      expect(await overflow(gardenPage.seeds), 'the tray holds more than fits').toBeGreaterThan(0);
      await expect(gardenPage.seed.bell).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.seed.geode).not.toBeInViewport({ ratio: 1 });
      await gardenPage.seed.geode.scrollIntoViewIfNeeded();
      await expect(gardenPage.seed.geode).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.more).toBeInViewport({ ratio: 1 });
      expect(await overflow(gardenPage.document), 'sideways scroll after the tray scrolls').toBe(0);
    });

    await test.step('More opens the sheet from the bottom, and it fits', async () => {
      await gardenPage.more.click();
      await expect(gardenPage.sheet).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.play).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.clear).toBeInViewport({ ratio: 1 });
      await expect(journeyPage.land.crystal).toHaveAttribute('aria-pressed', 'true');
      expect(await overflow(gardenPage.document), 'sideways scroll with the sheet open').toBe(0);
    });

    await test.step('A tap outside closes it, and More has the focus again', async () => {
      await gardenPage.scrim.click({ position: { x: 195, y: 120 } });
      await expect(gardenPage.sheet).toBeHidden();
      await expect(gardenPage.more).toBeFocused();
      expect((await gardenPage.report()).plants, 'the tap that closed it planted').toEqual([]);
    });
  });
});
