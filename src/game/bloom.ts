/**
 * The bloom meter's maths: pure, so it can be checked on its own. Mature plants fill it, each kind far more than a
 * second or third of the same kind, and plants that play together nearby add a harmony bonus. It never drains.
 */
import type { PlantType } from '../types.ts';

/** Seconds a plant takes to grow up; only grown plants feed the bloom. */
export const MATURE_AFTER = 30;

/** What the first, second and every further plant of one kind add. */
const FIRST = 1;
const SECOND = 0.4;
const FURTHER = 0.15;

/** Each extra kind multiplies the whole garden's worth by this much more. */
const VARIETY = 0.5;

/** Harmony adds up to this many units, each worth this much. */
const HARMONY_CAP = 3;
const HARMONY_WEIGHT = 1.5;

/** Meter filled per unit of worth per second: a varied garden of eight fills it in about four minutes. */
const FILL_PER_UNIT = 1 / 5200;

/** What `n` grown plants of one kind are worth together. */
export function kindWorth(n: number): number {
  if (n <= 0) {
    return 0;
  }
  return FIRST + (n >= 2 ? SECOND : 0) + Math.max(0, n - 2) * FURTHER;
}

/** Counts grown plants by kind. */
export function countKinds(types: Iterable<PlantType>): Map<PlantType, number> {
  const counts = new Map<PlantType, number>();
  for (const t of types) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

/** The garden's worth without harmony: the kinds' worth, raised by how many kinds there are. */
export function gardenWorth(counts: ReadonlyMap<PlantType, number>): number {
  let worth = 0;
  let kinds = 0;
  for (const n of counts.values()) {
    if (n > 0) {
      worth += kindWorth(n);
      kinds++;
    }
  }
  return kinds === 0 ? 0 : worth * (1 + VARIETY * (kinds - 1));
}

/** The harmony bonus for the summed (already weighted) strength of the links between grown plants. */
export function harmonyWorth(links: number): number {
  return Math.min(HARMONY_CAP, Math.max(0, links)) * HARMONY_WEIGHT;
}

/** How much of the meter fills per second. */
export function bloomRate(counts: ReadonlyMap<PlantType, number>, links: number): number {
  if (gardenWorth(counts) === 0) {
    return 0;
  }
  return (gardenWorth(counts) + harmonyWorth(links)) * FILL_PER_UNIT;
}

/** The meter after `dt` seconds: it only rises, and stops at 1. */
export function fill(meter: number, rate: number, dt: number): number {
  return Math.min(1, meter + Math.max(0, rate) * Math.max(0, dt));
}
