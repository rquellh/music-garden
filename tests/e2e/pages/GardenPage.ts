import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { Journey } from '../../../src/game/save.ts';
import type { GardenReport } from '../../../src/report.ts';
import type { PlantType } from '../../../src/types.ts';
import { JOURNEY_KEY } from '../vars.ts';

/** The garden: the island and its hint, the seed tray with its More button, the popover and the sheet of controls. */
export class GardenPage {
  readonly page: Page;
  /** The page itself. */
  readonly document: Locator;
  /** The 3D view of the island. */
  readonly island: Locator;
  /** "Tap the island to plant", until the first plant ever. */
  readonly hint: Locator;
  readonly toast: Locator;
  readonly tray: Locator;
  /** The seeds' row in the tray, which scrolls on a narrow screen. */
  readonly seeds: Locator;
  /** Each seed's button in the tray. */
  readonly seed: Record<PlantType, Locator>;
  /** The More button at the tray's end, which opens the sheet. */
  readonly more: Locator;
  readonly popover: Locator;
  readonly mute: Locator;
  readonly reseed: Locator;
  readonly remove: Locator;
  readonly sheet: Locator;
  /** The dimmed screen behind the sheet on a phone: a tap on it closes the sheet. */
  readonly scrim: Locator;
  readonly sheetClose: Locator;
  readonly play: Locator;
  readonly undo: Locator;
  readonly tempo: Locator;
  readonly timeOfDay: Locator;
  /** Mutes the whole garden. */
  readonly muteSound: Locator;
  readonly clear: Locator;

  constructor(page: Page) {
    this.page = page;
    this.document = page.locator('html');
    this.island = page.getByTestId('island');
    this.hint = page.getByTestId('hint');
    this.toast = page.getByTestId('toast');
    this.tray = page.getByTestId('tray');
    this.seeds = page.getByTestId('tray-seeds');
    const seed = (type: PlantType) => page.getByTestId(`tray-${type}`);
    this.seed = {
      bell: seed('bell'),
      moss: seed('moss'),
      reed: seed('reed'),
      drum: seed('drum'),
      vine: seed('vine'),
      chime: seed('chime'),
      geode: seed('geode'),
      cactus: seed('cactus'),
      lily: seed('lily'),
    };
    this.more = page.getByTestId('more');
    this.popover = page.getByTestId('popover');
    this.mute = page.getByTestId('popover-mute');
    this.reseed = page.getByTestId('popover-reseed');
    this.remove = page.getByTestId('popover-remove');
    this.sheet = page.getByTestId('sheet');
    this.scrim = page.getByTestId('sheet-scrim');
    this.sheetClose = page.getByTestId('sheet-close');
    this.play = page.getByTestId('sheet-play');
    this.undo = page.getByTestId('sheet-undo');
    this.tempo = page.getByTestId('sheet-tempo');
    this.timeOfDay = page.getByTestId('sheet-tod');
    this.muteSound = page.getByTestId('sheet-mute');
    this.clear = page.getByTestId('sheet-clear');
  }

  /** Save a journey before the visit, as an earlier visit would have. Call before `goto`. */
  async remember(journey: Journey): Promise<void> {
    await this.page.addInitScript(
      ({ key, saved }) => {
        localStorage.setItem(key, saved);
      },
      { key: JOURNEY_KEY, saved: JSON.stringify(journey) },
    );
  }

  /** The scripts have run and the island waits, bare and silent, for the first tap. */
  async waitForLoad(): Promise<void> {
    await expect(this.tray).toBeVisible();
    await this.page.waitForFunction(() => typeof window.gardenReport === 'function');
    const report = await this.report();
    expect(report.plants, 'the plants before the first tap').toEqual([]);
    expect(report.playing, 'the sound before the first tap').toBe(false);
  }

  report(): Promise<GardenReport> {
    return this.page.evaluate(() => window.gardenReport());
  }

  /** Tap the island this far from the middle of the view, as shares of its width and height. */
  async tapIsland(across = 0, down = 0): Promise<void> {
    const box = await this.island.boundingBox();
    expect(box, 'the island is on the screen').not.toBeNull();
    const { width, height } = box ?? { width: 0, height: 0 };
    await this.island.click({ position: { x: width * (0.5 + across), y: height * (0.5 + down) } });
  }
}
