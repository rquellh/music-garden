// The quality governor (src/world/quality.ts): where it starts, when it steps down, and that it cannot oscillate.
import { describe, expect, it } from 'vitest';
import { createGovernor, decide, p75, startTier, TIERS } from '../../src/world/quality.ts';
import type { Standing, Tier } from '../../src/world/quality.ts';

const HIGH = 0;
const MEDIUM = 1;
const LOW = 2;
const SLOW = 30;
const STEADY_60 = 16.7;
const fresh = (tier: number): Standing => ({ tier, raised: false, lowered: false });

/** Draws frames `ms` apart for `seconds`, starting at `from`; returns when it stopped. */
function run(frame: (now: number) => void, from: number, seconds: number, ms: number): number {
  let now = from;
  while (now < from + seconds * 1000) {
    now += ms;
    frame(now);
  }
  return now;
}

describe('the tiers', () => {
  it('get cheaper from high to low', () => {
    expect(TIERS.map((t) => t.name)).toEqual(['high', 'medium', 'low']);
    for (const key of ['pixelRatio', 'bloom', 'grass'] as const) {
      const values = TIERS.map((t) => t[key]);
      expect(values).toEqual([...values].sort((a, b) => b - a));
    }
  });
});

describe('the starting tier', () => {
  it('is medium on a dense touch screen and high elsewhere', () => {
    expect(startTier(3, true)).toBe(MEDIUM);
    expect(startTier(2, true)).toBe(MEDIUM);
    expect(startTier(1.5, true)).toBe(HIGH);
    expect(startTier(2, false)).toBe(HIGH);
  });
});

describe('the 75th percentile', () => {
  it('ignores the slowest quarter of frames', () => {
    expect(p75([16, 16, 16, 100])).toBe(16);
    expect(p75([16, 16, 30, 30])).toBe(30);
    expect(p75([])).toBe(0);
  });
});

describe('deciding', () => {
  it('steps down a tier when frames are slow, to the lowest and no further', () => {
    const medium = decide(fresh(HIGH), SLOW);
    const low = decide(medium, SLOW);

    expect(medium).toEqual({ tier: MEDIUM, raised: false, lowered: true });
    expect(low.tier).toBe(LOW);
    expect(decide(low, SLOW).tier).toBe(LOW);
  });

  it('keeps its tier when frames are near the limit', () => {
    expect(decide(fresh(MEDIUM), 19)).toEqual(fresh(MEDIUM));
  });

  it('steps up once when frames keep up, and never again', () => {
    const raised = decide(fresh(LOW), STEADY_60);

    expect(raised).toEqual({ tier: MEDIUM, raised: true, lowered: false });
    expect(decide(raised, STEADY_60)).toEqual(raised);
  });

  it('never steps up after stepping down', () => {
    const lowered = decide(fresh(MEDIUM), SLOW);

    expect(decide(lowered, STEADY_60)).toEqual(lowered);
  });

  it('cannot go back and forth', () => {
    let standing = fresh(MEDIUM);
    const tiers: Array<number> = [];
    for (let i = 0; i < 10; i++) {
      standing = decide(standing, i % 2 === 0 ? STEADY_60 : SLOW);
      tiers.push(standing.tier);
    }

    expect(tiers).toEqual([HIGH, MEDIUM, MEDIUM, LOW, LOW, LOW, LOW, LOW, LOW, LOW]);
  });
});

describe('the governor', () => {
  it('applies its starting tier at once, then steps down after a couple of slow seconds', () => {
    const applied: Array<Tier['name']> = [];
    const governor = createGovernor(HIGH, (tier) => applied.push(tier.name));

    const now = run((t) => governor.frame(t), 0, 3, SLOW);
    expect(applied).toEqual(['high']);

    run((t) => governor.frame(t), now, 1, SLOW);
    expect(applied).toEqual(['high', 'medium']);
  });

  it('judges no frames while paused, nor a long gap as one slow frame', () => {
    const applied: Array<Tier['name']> = [];
    const governor = createGovernor(HIGH, (tier) => applied.push(tier.name));

    let now = 0;
    for (let i = 0; i < 20; i++) {
      now = run((t) => governor.frame(t), now, 0.5, STEADY_60);
      governor.pause();
      now += 1000;
    }

    expect(applied).toEqual(['high']);
  });
});
