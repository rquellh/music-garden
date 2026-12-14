/**
 * How much the picture costs: a few quality tiers, and a governor that watches frame times and steps down a tier
 * when the device cannot keep up (and up once, at most, when it easily can).
 */
import { must } from '../must.ts';

/** One quality level. */
export interface Tier {
  name: 'high' | 'medium' | 'low';
  /** The most pixels drawn per CSS pixel; never more than the screen has. */
  pixelRatio: number;
  /** Multisampling of the scene's render target (0 for none). */
  msaa: number;
  /** The bloom's size as a share of the drawing buffer's. */
  bloom: number;
  /** The share of the grass tufts drawn. */
  grass: number;
}

/** The tiers, best first. */
export const TIERS: ReadonlyArray<Tier> = [
  { name: 'high', pixelRatio: 2, msaa: 4, bloom: 1 / 2, grass: 1 },
  { name: 'medium', pixelRatio: 1.5, msaa: 4, bloom: 1 / 2, grass: 0.7 },
  { name: 'low', pixelRatio: 1.25, msaa: 0, bloom: 1 / 4, grass: 0.45 },
];

/** A frame time (ms) at the 75th percentile above this is too slow: step down. */
export const SLOW_MS = 20;
/** A 75th percentile at or under this keeps up with a 60 Hz screen: room to step up, once. */
export const FAST_MS = 17.5;

/** The tier to start at: medium on a dense touch screen (a phone), high otherwise. */
export function startTier(devicePixelRatio: number, coarsePointer: boolean): number {
  return coarsePointer && devicePixelRatio >= 2 ? 1 : 0;
}

/** The value below which three quarters of `times` fall (nearest rank); 0 for none. */
export function p75(times: ReadonlyArray<number>): number {
  if (times.length === 0) {
    return 0;
  }
  const sorted = [...times].sort((a, b) => a - b);
  return must(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.75) - 1)]);
}

/** Where the governor stands: the tier (an index into `TIERS`), and whether it has ever stepped up or down. */
export interface Standing {
  tier: number;
  raised: boolean;
  lowered: boolean;
}

/**
 * The governor's decision after a window of frames whose 75th-percentile frame time was `p75Ms`. It steps down a
 * tier when frames are slow; it steps up only once, and never after it has stepped down, so it cannot oscillate.
 */
export function decide(standing: Standing, p75Ms: number): Standing {
  if (p75Ms > SLOW_MS && standing.tier < TIERS.length - 1) {
    return { ...standing, tier: standing.tier + 1, lowered: true };
  }
  if (p75Ms <= FAST_MS && standing.tier > 0 && !standing.raised && !standing.lowered) {
    return { ...standing, tier: standing.tier - 1, raised: true };
  }
  return standing;
}

/** Frames ignored after the start or a change of tier, while shaders compile and caches warm. */
const SETTLE_MS = 1500;
/** How long a window of frames to judge. */
const WINDOW_MS = 2000;
/** A gap longer than this (a hidden tab, a hitch while loading) is not a frame time. */
const GAP_MS = 250;

export interface Governor {
  /** The tier in use. */
  tier(): Tier;
  /** A frame drawn at full rate at `now` (performance.now()). */
  frame(now: number): void;
  /** Frames are not at full rate for a while (the idle loop): forget the window and settle again on return. */
  pause(): void;
}

/** Watches frame times and calls `apply` with each tier it moves to (the first, too, straight away). */
export function createGovernor(start: number, apply: (tier: Tier) => void): Governor {
  let standing: Standing = { tier: start, raised: false, lowered: false };
  let times: Array<number> = [];
  let prev: number | null = null;
  let since: number | null = null;
  apply(tierAt(standing.tier));

  function restart(): void {
    times = [];
    prev = null;
    since = null;
  }

  return {
    tier: () => tierAt(standing.tier),
    frame(now) {
      const gap = prev === null ? null : now - prev;
      prev = now;
      if (gap === null || gap > GAP_MS) {
        times = [];
        since = now;
        return;
      }
      since ??= now;
      if (now - since < SETTLE_MS) {
        return;
      }
      times.push(gap);
      if (now - since < SETTLE_MS + WINDOW_MS) {
        return;
      }
      const next = decide(standing, p75(times));
      times = [];
      since = now - SETTLE_MS; // a rolling window: the next one starts at once
      const changed = next.tier !== standing.tier;
      standing = next;
      if (changed) {
        since = now; // settle again at the new tier
        apply(tierAt(standing.tier));
      }
    },
    pause: restart,
  };
}

function tierAt(index: number): Tier {
  return must(TIERS[index]);
}
