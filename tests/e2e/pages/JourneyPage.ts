import type { Locator, Page } from '@playwright/test';
import type { LandId } from '../../../src/land.ts';

/** The journey: the bloom meter and land name under the title, the path, the card above the tray, the land picker. */
export class JourneyPage {
  readonly page: Page;
  readonly landName: Locator;
  readonly meter: Locator;
  readonly meterHint: Locator;
  /** The path to the next land, under the meter, once the bloom is full. */
  readonly path: Locator;
  /** The card: full bloom, the seed to carry, or the land just reached. */
  readonly card: Locator;
  readonly cardTravel: Locator;
  readonly cardClose: Locator;
  /** The seeds offered to carry, as buttons named for them. */
  readonly carry: Locator;
  readonly lands: Locator;
  /** Each land's button in the picker. */
  readonly land: Record<LandId, Locator>;

  constructor(page: Page) {
    this.page = page;
    this.landName = page.getByTestId('land-name');
    this.meter = page.getByTestId('meter');
    this.meterHint = page.getByTestId('meter-hint');
    this.path = page.getByTestId('path');
    this.card = page.getByTestId('journey');
    this.cardTravel = page.getByTestId('journey-travel');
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
