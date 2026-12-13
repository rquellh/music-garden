/**
 * The state report the browser tests read, as `window.gardenReport()`: almost everything in the garden is drawn or
 * heard, so the tests ask the page what it is doing instead of reading pixels. Building one changes nothing.
 */
import type { Journey } from './game/save.ts';
import type { LandId } from './land.ts';
import { maturity } from './plants/garden.ts';
import type { Garden } from './plants/garden.ts';
import type { PlantType } from './types.ts';

export interface GardenReport {
  /** The land the garden grows in now. */
  land: LandId;
  /** Every land reached, in the order reached. */
  reached: Array<LandId>;
  /** This land's bloom meter, 0 to 1. */
  meter: number;
  /** The seeds carried from lands left behind. */
  carried: Array<PlantType>;
  /** The plants standing (not wilting away), oldest first. `mature`: fully grown, so it can feed the bloom. */
  plants: Array<{ type: PlantType; mature: boolean; muted: boolean }>;
  /** The sound has started and is not paused. */
  playing: boolean;
  /** Beats per minute. */
  tempo: number;
  /** 0 (dusk) to 1 (deep night). */
  timeOfDay: number;
  /** How many harmony threads join plants now. */
  threads: number;
}

declare global {
  interface Window {
    /** There once the app has started. */
    gardenReport: () => GardenReport;
  }
}

export interface ReportSources {
  garden: Garden;
  journey: () => Readonly<Journey>;
  tempo: () => number;
  timeOfDay: () => number;
  threads: () => number;
}

export function gardenReport(o: ReportSources): GardenReport {
  const j = o.journey();
  const now = performance.now();
  return {
    land: j.current,
    reached: [...j.reached],
    meter: j.meters[j.current] ?? 0,
    carried: [...j.carried],
    plants: o.garden.plants.map((p) => ({
      type: p.type,
      mature: maturity(p, now) >= 1,
      muted: p.muted,
    })),
    playing: o.garden.playing,
    tempo: o.tempo(),
    timeOfDay: o.timeOfDay(),
    threads: o.threads(),
  };
}
