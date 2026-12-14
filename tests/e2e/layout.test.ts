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

  test('nothing scrolls sideways, the tray scrolls, and the panel folds away', async ({
    sitePage,
  }) => {
    const gardenPage = new GardenPage(sitePage);
    const journeyPage = new JourneyPage(sitePage);

    await test.step('In the crystal hollow, with seven seeds in the tray', async () => {
      await gardenPage.remember(JOURNEYS.IN_CRYSTAL);
      await sitePage.goto(URLS.GARDEN);
      await gardenPage.waitForLoad();
      await expect(gardenPage.begin).toBeInViewport({ ratio: 1 });
      await gardenPage.begin.click();
      await expect(journeyPage.landName).toHaveText('Crystal hollow');
    });

    await test.step('The page does not scroll sideways', async () => {
      expect(await overflow(gardenPage.document), 'sideways scroll on the page').toBe(0);
      await expect(journeyPage.meter).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.tray).toBeInViewport({ ratio: 1 });
    });

    await test.step('The tray scrolls to its last seed', async () => {
      expect(await overflow(gardenPage.tray), 'the tray holds more than fits').toBeGreaterThan(0);
      await expect(gardenPage.seed.bell).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.seed.geode).not.toBeInViewport({ ratio: 1 });
      await gardenPage.seed.geode.scrollIntoViewIfNeeded();
      await expect(gardenPage.seed.geode).toBeInViewport({ ratio: 1 });
      expect(await overflow(gardenPage.document), 'sideways scroll after the tray scrolls').toBe(0);
    });

    await test.step('The panel opens behind its Controls button, and fits', async () => {
      await expect(gardenPage.panel).toBeHidden();
      await gardenPage.panelToggle.click();
      await expect(gardenPage.panel).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.play).toBeInViewport({ ratio: 1 });
      await expect(gardenPage.count).toBeInViewport({ ratio: 1 });
      expect(await overflow(gardenPage.document), 'sideways scroll with the panel open').toBe(0);
    });
  });
});
