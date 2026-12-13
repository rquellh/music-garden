import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { Journey } from '../../../src/game/save.ts';
import type { GardenReport } from '../../../src/report.ts';
import type { PlantType } from '../../../src/types.ts';
import { JOURNEY_KEY } from '../vars.ts';

/** The garden: the cover, the island, the seed tray, the popover and the controls panel. */
export class GardenPage {
  readonly page: Page;
  /** The page itself. */
  readonly document: Locator;
  readonly cover: Locator;
  readonly begin: Locator;
  /** The 3D view of the island. */
  readonly island: Locator;
  readonly hint: Locator;
  readonly toast: Locator;
  readonly tray: Locator;
  /** Each seed's button in the tray. */
  readonly seed: Record<PlantType, Locator>;
  readonly popover: Locator;
  readonly mute: Locator;
  readonly reseed: Locator;
  readonly remove: Locator;
  /** The Controls button that opens the panel on a narrow screen. */
  readonly panelToggle: Locator;
  readonly panel: Locator;
  readonly play: Locator;
  readonly tempo: Locator;
  readonly timeOfDay: Locator;
  readonly volume: Locator;
  readonly undo: Locator;
  readonly clear: Locator;
  readonly count: Locator;

  constructor(page: Page) {
    this.page = page;
    this.document = page.locator('html');
    this.cover = page.getByTestId('cover');
    this.begin = page.getByTestId('cover-begin');
    this.island = page.getByTestId('island');
    this.hint = page.getByTestId('hint');
    this.toast = page.getByTestId('toast');
    this.tray = page.getByTestId('tray');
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
    this.popover = page.getByTestId('popover');
    this.mute = page.getByTestId('popover-mute');
    this.reseed = page.getByTestId('popover-reseed');
    this.remove = page.getByTestId('popover-remove');
    this.panelToggle = page.getByTestId('panel-toggle');
    this.panel = page.getByTestId('panel');
    this.play = page.getByTestId('panel-play');
    this.tempo = page.getByTestId('panel-tempo');
    this.timeOfDay = page.getByTestId('panel-tod');
    this.volume = page.getByTestId('panel-volume');
    this.undo = page.getByTestId('panel-undo');
    this.clear = page.getByTestId('panel-clear');
    this.count = page.getByTestId('panel-count');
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

  /** The scripts have run and the garden waits under its cover, bare. */
  async waitForLoad(): Promise<void> {
    await expect(this.begin).toBeVisible();
    await this.page.waitForFunction(() => typeof window.gardenReport === 'function');
    const report = await this.report();
    expect(report.plants, 'the plants before beginning').toEqual([]);
    expect(report.playing, 'the sound before beginning').toBe(false);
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
