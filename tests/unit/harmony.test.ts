// Harmony (src/game/harmony.ts): plants near each other whose notes land on the same beat are linked; links grow
// with each shared beat and fade without one.
import { describe, expect, it } from 'vitest';
import { Harmony, LINK_RANGE } from '../../src/game/harmony.ts';
import type { Player } from '../../src/game/harmony.ts';

const plant = (id: number, x: number, type = 'bell'): Player => ({ id, type, x, z: 0 });
/** A 16th note at 78 BPM. */
const BEAT = 60 / 78 / 4;
const everyone = () => true;

function strengths(h: Harmony<Player>): Array<number> {
  return [...h.links()].map((l) => l.strength);
}

describe('linking', () => {
  it('links two nearby plants that play on the same beat', () => {
    const h = new Harmony<Player>();
    h.note(plant(1, 0), 10, BEAT);
    h.note(plant(2, 1), 10.05, BEAT);

    expect(strengths(h)).toHaveLength(1);
    expect(strengths(h)[0]).toBeGreaterThan(0);
  });

  it('does not link plants that play apart in time', () => {
    const h = new Harmony<Player>();
    h.note(plant(1, 0), 10, BEAT);
    h.note(plant(2, 1), 11, BEAT);

    expect(strengths(h)).toEqual([]);
  });

  it('does not link plants that stand too far apart', () => {
    const h = new Harmony<Player>();
    h.note(plant(1, 0), 10, BEAT);
    h.note(plant(2, LINK_RANGE + 0.1), 10, BEAT);

    expect(strengths(h)).toEqual([]);
  });

  it('does not link a plant with itself', () => {
    const h = new Harmony<Player>();
    h.note(plant(1, 0), 10, BEAT);
    h.note(plant(1, 0), 10.01, BEAT);

    expect(strengths(h)).toEqual([]);
  });

  it('strengthens a link with each shared beat, up to 1', () => {
    const h = new Harmony<Player>();
    const a = plant(1, 0);
    const b = plant(2, 1);
    const after: Array<number> = [];
    for (let beat = 0; beat < 6; beat++) {
      h.note(a, beat, BEAT);
      h.note(b, beat, BEAT);
      after.push(...strengths(h));
    }

    expect(after[1]).toBeGreaterThan(after[0] ?? 1);
    expect(after.at(-1)).toBe(1);
  });
});

describe('fading', () => {
  it('fades a link without shared beats, then drops it', () => {
    const h = new Harmony<Player>();
    h.note(plant(1, 0), 10, BEAT);
    h.note(plant(2, 1), 10, BEAT);
    const [before = 0] = strengths(h);

    h.update(1, everyone);
    expect(strengths(h)[0]).toBeLessThan(before);

    h.update(30, everyone);
    expect(strengths(h)).toEqual([]);
  });

  it('drops the links of a plant that is gone', () => {
    const h = new Harmony<Player>();
    const gone = plant(2, 1);
    h.note(plant(1, 0), 10, BEAT);
    h.note(gone, 10, BEAT);

    h.update(0.01, (p) => p !== gone);

    expect(strengths(h)).toEqual([]);
  });

  it('forgets everything on clear', () => {
    const h = new Harmony<Player>();
    h.note(plant(1, 0), 10, BEAT);
    h.note(plant(2, 1), 10, BEAT);

    h.clear();
    h.note(plant(3, 0.5), 10, BEAT);

    expect(strengths(h)).toEqual([]);
  });
});

describe('what links add to the bloom', () => {
  it('counts a link of two kinds fully and one of a single kind for a tenth', () => {
    const mixed = new Harmony<Player>();
    mixed.note(plant(1, 0, 'bell'), 10, BEAT);
    mixed.note(plant(2, 1, 'moss'), 10, BEAT);
    const same = new Harmony<Player>();
    same.note(plant(1, 0, 'bell'), 10, BEAT);
    same.note(plant(2, 1, 'bell'), 10, BEAT);

    expect(same.weight(everyone)).toBeCloseTo(mixed.weight(everyone) / 10);
  });

  it('counts only links whose two plants both count', () => {
    const h = new Harmony<Player>();
    const young = plant(2, 1);
    h.note(plant(1, 0), 10, BEAT);
    h.note(young, 10, BEAT);

    expect(h.weight((p) => p !== young)).toBe(0);
  });
});
