/** Each plant's looping phrase, grown from its seed and from how far it stands from the centre. */
import { clamp, mulberry32, pick } from '../math.ts';
import type { Rng } from '../math.ts';
import { must } from '../must.ts';
import type { Phrase, PlantBody } from '../types.ts';

type Source = Pick<PlantBody, 'seed' | 'dist' | 'type'>;

function bell(ph: Phrase, rng: Rng, d: number): void {
  ph.root = d < 0.45 ? 72 : 60;
  let i = 3 + Math.floor(rng() * 4);
  for (let s = 0; s < 32; s += 2) {
    if (rng() < 0.55) {
      i = clamp(i + pick(rng, [-2, -1, 1, 1, 2, 3, -3]), 2, 10);
      ph.steps[s] = { i, thr: rng(), v: 0.45 + rng() * 0.4 };
    }
  }
  const first = ph.steps[0] ?? { i, thr: 0, v: 0.75 };
  first.thr = 0;
  ph.steps[0] = first;
  ph.base = 0.2 - d * 0.08;
  ph.grow = 0.42;
}

function reed(ph: Phrase, rng: Rng, d: number): void {
  ph.len = 16;
  ph.root = d < 0.45 ? 72 : 60;
  const s0 = 1 + Math.floor(rng() * 4);
  const cell = [s0, s0 + 1, s0 + pick(rng, [2, 3])];
  for (let s = 0; s < 16; s++) {
    let w = 0.42;
    if (s % 4 === 0) {
      w = 1;
    } else if (s % 2 === 0) {
      w = 0.72;
    }
    ph.steps[s] = {
      i: pick(rng, cell),
      thr: rng() / w,
      v: (s % 4 === 0 ? 0.7 : 0.48) + rng() * 0.15,
    };
  }
  must(ph.steps[0]).thr = 0;
  ph.base = 0.28 - d * 0.12;
  ph.grow = 0.38;
}

function drum(ph: Phrase, rng: Rng, d: number): void {
  const lowNotes = d > 0.5 ? [43, 41] : [45, 43];
  for (let s = 0; s < 32; s++) {
    if (s % 8 === 0) {
      ph.steps[s] = { n: 38, kick: true, thr: s === 0 ? 0 : rng() * 0.7, v: 0.8 };
    } else if (s % 4 === 2 || rng() < 0.22) {
      ph.steps[s] = {
        n: pick(rng, [...lowNotes, 50]),
        thr: 0.15 + rng() * 1.1,
        v: 0.35 + rng() * 0.3,
      };
    }
  }
  ph.base = 0.24 - d * 0.12;
  ph.grow = 0.34;
}

function vine(ph: Phrase, rng: Rng, d: number): void {
  ph.root = d < 0.4 ? 96 : 84;
  for (let s = 0; s < 32; s++) {
    if (rng() < 0.42) {
      ph.steps[s] = {
        i: Math.floor(rng() * 8),
        thr: rng(),
        v: 0.35 + rng() * 0.4,
        dbl: rng() < 0.25,
      };
    }
  }
  ph.base = 0.16 - d * 0.06;
  ph.grow = 0.26;
}

function moss(ph: Phrase, rng: Rng, d: number): void {
  ph.oct = d < 0.4 ? 12 : 0;
  ph.steps[0] = { thr: 0 };
  if (rng() < 0.6) {
    ph.steps[16] = { thr: 0.5 + rng() * 0.3, short: true };
  }
  // A shuffle by random comparisons, kept as it was so that each seed still plays the same chords. (`toSorted`
  // makes its comparisons in another order, so it would give other chords.)
  ph.order = [1, 2, 3, 4].sort(() => rng() - 0.5);
  ph.base = 0.3;
  ph.grow = 0.6;
}

/** Sparse glass chimes: a few struck clusters a phrase. */
function chime(ph: Phrase, rng: Rng, d: number): void {
  ph.root = d < 0.45 ? 84 : 72;
  for (let s = 0; s < 32; s += 4) {
    if (rng() < 0.3) {
      ph.steps[s] = {
        i: Math.floor(rng() * 7),
        thr: rng(),
        v: 0.4 + rng() * 0.35,
        dbl: rng() < 0.4,
      };
    }
  }
  const first = ph.steps[0] ?? { i: 2, thr: 0, v: 0.6 };
  first.thr = 0;
  ph.steps[0] = first;
  ph.base = 0.22 - d * 0.06;
  ph.grow = 0.35;
}

/** A low drone four bars long: root and fifth swelling in, sometimes a softer fifth below halfway. */
function geode(ph: Phrase, rng: Rng, d: number): void {
  ph.len = 64;
  ph.steps = Array.from({ length: 64 }, () => null);
  ph.root = d < 0.45 ? 48 : 36;
  ph.steps[0] = { i: 0, thr: 0, v: 0.7 };
  if (rng() < 0.55) {
    ph.steps[32] = { i: pick(rng, [0, -2]), thr: 0.4 + rng() * 0.3, v: 0.5, short: true };
  }
  ph.base = 0.3;
  ph.grow = 0.5;
}

/** A wooden ostinato on eighth notes that wanders a step or two at a time. */
function cactus(ph: Phrase, rng: Rng, d: number): void {
  ph.root = d < 0.45 ? 72 : 60;
  let i = 2 + Math.floor(rng() * 3);
  for (let s = 0; s < 32; s += 2) {
    const down = s % 8 === 0;
    if (down || rng() < 0.5) {
      i = clamp(i + pick(rng, [-1, 1, 1, 2, -2]), 0, 8);
      ph.steps[s] = {
        i,
        thr: down ? rng() * 0.4 : rng(),
        v: (down ? 0.65 : 0.45) + rng() * 0.2,
        dbl: rng() < 0.15,
      };
    }
  }
  must(ph.steps[0]).thr = 0;
  ph.base = 0.25 - d * 0.1;
  ph.grow = 0.4;
}

/** Long breathy notes: one on the bar, and sometimes more on the beats after it. */
function lily(ph: Phrase, rng: Rng, d: number): void {
  ph.root = d < 0.45 ? 72 : 60;
  let i = Math.floor(rng() * 5);
  ph.steps[0] = { i, thr: 0, v: 0.6 };
  for (const s of [8, 16, 24]) {
    if (rng() < 0.5) {
      i = clamp(i + pick(rng, [-2, -1, 1, 2]), 0, 7);
      ph.steps[s] = { i, thr: 0.2 + rng() * 0.6, v: 0.45 + rng() * 0.2, short: rng() < 0.5 };
    }
  }
  ph.base = 0.3;
  ph.grow = 0.45;
}

const BY_TYPE = { bell, reed, drum, vine, moss, chime, geode, cactus, lily } as const;

export function genPhrase(p: Source): Phrase {
  const rng = mulberry32(p.seed);
  const ph: Phrase = {
    len: 32,
    steps: Array.from({ length: 32 }, () => null),
    base: 0.3,
    grow: 0.4,
    root: 60,
    oct: 0,
    order: [],
  };
  BY_TYPE[p.type](ph, rng, p.dist);
  return ph;
}
