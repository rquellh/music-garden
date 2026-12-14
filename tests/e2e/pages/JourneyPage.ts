import type { Locator, Page } from '@playwright/test';
import type { LandId } from '../../../src/land.ts';

/** The journey: the bloom meter, the path to the next land, the card above the tray, and the lands in the sheet. */
export class JourneyPage {
  readonly page: Page;
  /** The land's name, at the head of the sheet. */
  readonly landName: Locator;
  readonly meter: Locator;
  /** The pill above the tray once the bloom is full: Travel, and Later. */
  readonly path: Locator;
  readonly pathTravel: Locator;
  readonly pathLater: Locator;
  /** Every button on the page that travels on: there should only ever be one. */
  readonly travel: Locator;
  /** The card: a bloom in the last land, the seed to carry, or the land just reached. */
  readonly card: Locator;
  readonly cardClose: Locator;
  /** The seeds offered to carry, as buttons named for them. */
  readonly carry: Locator;
  readonly lands: Locator;
  /** Each land's button in the sheet. */
  readonly land: Record<LandId, Locator>;

  constructor(page: Page) {
    this.page = page;
    this.landName = page.getByTestId('land-name');
    this.meter = page.getByTestId('meter');
    this.path = page.getByTestId('path');
    this.pathTravel = page.getByTestId('path-travel');
    this.pathLater = page.getByTestId('path-later');
    this.travel = page.getByRole('button', { name: /^Travel to/ });
    this.card = page.getByTestId('journey');
    this.cardClose = page.getByTestId('journey-close');
    this.carry = page.getByTestId('journey-carry');
    this.lands = page.getByTestId('lands');
    this.land = {
      meadow: page.getByTestId('lands-meadow'),
      crystal: page.getByTestId('lands-crystal'),
      dunes: page.getByTestId('lands-dunes'),
    };
  }
}
