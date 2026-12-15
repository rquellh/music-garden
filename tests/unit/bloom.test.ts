// The bloom meter's maths (src/game/bloom.ts): variety beats duplicates, the meter never drains, and how long a
// garden takes to fill it.
import { describe, expect, it } from 'vitest';
import {
  bloomRate,
  countKinds,
  fill,
  gardenWorth,
  harmonyWorth,
  kindWorth,
  MATURE_AFTER,
} from '../../src/game/bloom.ts';
import type { PlantType } from '../../src/types.ts';

/** Seconds a garden of these grown plants takes to fill the meter from empty, with this much harmony. */
function secondsToFill(types: ReadonlyArray<PlantType>, links = 0): number {
  const rate = bloomRate(countKinds(types), links);
  let meter = 0;
  let seconds = 0;
  while (meter < 1) {
    meter = fill(meter, rate, 1);
    seconds++;
  }
  return seconds;
}

const minutes = (s: number) => s / 60;
const SIXTEEN_BELLS: Array<PlantType> = Array.from({ length: 16 }, () => 'bell');
const EIGHT_OF_FIVE_KINDS: Array<PlantType> = [
  'bell',
  'bell',
  'moss',
  'moss',
  'reed',
  'reed',
  'drum',
  'vine',
];

describe('what plants are worth', () => {
  it('counts nothing for an empty garden, so the meter stays still', () => {
    expect(gardenWorth(countKinds([]))).toBe(0);
    expect(bloomRate(countKinds([]), 3)).toBe(0);
  });

  it('gives a second and third plant of one kind less than the first', () => {
    const first = kindWorth(1);
    const second = kindWorth(2) - kindWorth(1);
    const third = kindWorth(3) - kindWorth(2);
    expect(second).toBeLessThan(first);
    expect(third).toBeLessThan(second);
    expect(third).toBeGreaterThan(0);
  });

  it('makes a new kind worth more than another of a kind already there', () => {
    const another = gardenWorth(countKinds(['bell', 'bell']));
    const newKind = gardenWorth(countKinds(['bell', 'moss']));
    expect(newKind).toBeGreaterThan(another);
  });

  it('makes eight plants of five kinds fill faster than sixteen of one kind', () => {
    expect(bloomRate(countKinds(EIGHT_OF_FIVE_KINDS), 0)).toBeGreaterThan(
      bloomRate(countKinds(SIXTEEN_BELLS), 0),
    );
  });

  it('adds harmony only up to a cap, and never takes any away', () => {
    expect(harmonyWorth(-2)).toBe(0);
    expect(harmonyWorth(1)).toBeGreaterThan(0);
    expect(harmonyWorth(100)).toBe(harmonyWorth(3));
  });
});

describe('the meter', () => {
  it('never drains, whatever it is given', () => {
    expect(fill(0.5, -1, 10)).toBe(0.5);
    expect(fill(0.5, 0.01, -10)).toBe(0.5);
    expect(fill(0.5, 0, 10)).toBe(0.5);
  });

  it('stops at full', () => {
    expect(fill(0.99, 1, 10)).toBe(1);
    expect(fill(1, 0.01, 1)).toBe(1);
  });
});

describe('how long a bloom takes', () => {
  it('fills in one and a half to two and a half minutes for eight grown plants of five kinds, with or without harmony', () => {
    expect(minutes(secondsToFill(EIGHT_OF_FIVE_KINDS))).toBeGreaterThanOrEqual(1.5);
    expect(minutes(secondsToFill(EIGHT_OF_FIVE_KINDS))).toBeLessThanOrEqual(2.5);
    expect(minutes(secondsToFill(EIGHT_OF_FIVE_KINDS, 3))).toBeGreaterThanOrEqual(1.5);
  });

  it('takes more than five minutes for sixteen of one kind, even in full harmony', () => {
    // same-kind links count a tenth: sixteen bells could have 120 of them, which is past the cap
    expect(minutes(secondsToFill(SIXTEEN_BELLS, 3))).toBeGreaterThan(5);
  });

  it('only counts plants once they are grown, half a minute after planting', () => {
    expect(MATURE_AFTER).toBe(30);
  });
});
