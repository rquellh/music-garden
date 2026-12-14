/**
 * The game around the garden: grown plants fill the bloom meter, plants in harmony are joined by threads, and a full
 * bloom opens the path to the next land.
 */
import { Vector3 } from 'three';
import type { LandId, LandPalette, LandScale } from '../land.ts';
import { maturity } from '../plants/garden.ts';
import type { Garden } from '../plants/garden.ts';
import type { Plant, PlantType } from '../types.ts';
import { bloomRate, countKinds, fill } from './bloom.ts';
import { Harmony } from './harmony.ts';
import { carryChoices, land, Progress, seedsFor } from './lands.ts';
import { loadJourney } from './save.ts';
import type { Journey } from './save.ts';

/** What the game needs from the world, the sound and the page. */
export interface GameParts {
  garden: Garden;
  /** Beats per minute, for how close two notes must be to land on the same beat. */
  tempo: () => number;
  sound: { setLand(scale: LandScale, fade: number): void; bloom(): void };
  look: { apply(palette: LandPalette, id: LandId): void };
  fx: {
    celebrate(): void;
    showPath(next: LandPalette | null): void;
    travel(onMidpoint: () => void): Promise<void>;
    setThreads(pairs: ReadonlyArray<{ a: Vector3; b: Vector3; strength: number }>): void;
  };
  ui: GameUi;
}

/** What the game shows; the page draws it. */
export interface GameUi {
  meter(value: number): void;
  /** The land's name, and the lands reached (which can be chosen). */
  land(id: LandId, name: string, reached: ReadonlyArray<LandId>): void;
  seeds(types: ReadonlyArray<PlantType>): void;
  /** Shows or hides the hint to plant, which stays until the first plant ever. */
  hint(show: boolean): void;
  /** The bloom is full: a message, and a way on if there is one. */
  bloomed(next: { name: string } | null): void;
  /** Asks which of these seeds to carry; resolves to the choice, or null if the trip is called off. */
  chooseCarry(from: string, choices: ReadonlyArray<PlantType>): Promise<PlantType | null>;
  arrived(name: string, blurb: string): void;
  /** The path is open (to `next`), or not. */
  path(next: { name: string } | null): void;
}

export interface Game {
  /** Call every frame; `now` is performance.now(). */
  update(dt: number, now: number): void;
  /** A plant played a note. */
  note(p: Plant): void;
  /** A seed was planted: the hint is done for good, and a path put off with Later shows again. */
  planted(): void;
  /** Sets off for the next land (from the path) or to a land already reached (from the picker). */
  travel(to?: LandId): Promise<void>;
  /** Whether the starting garden should be planted: only in the meadow. */
  inMeadow(): boolean;
  /** The journey so far, to read (for the test report). */
  journey(): Readonly<Journey>;
}

/** Seconds between saves of the meter while it fills. */
const SAVE_EVERY = 5;
/** Where on a plant the threads attach, as a share of its height. */
const THREAD_HEIGHT = 0.55;

export function createGame(o: GameParts): Game {
  const progress = new Progress(loadJourney());
  const harmony = new Harmony<Plant>();
  const live = new Set<Plant>();
  let travelling = false;
  let sinceSave = 0;

  function showLand(fade: number): void {
    const j = progress.journey;
    const l = land(j.current);
    o.look.apply(l.palette, l.id);
    o.sound.setLand(l.scale, fade);
    o.ui.land(l.id, l.name, j.reached);
    o.ui.seeds(seedsFor(l.id, j.carried));
    o.ui.meter(progress.meter);
    const next = progress.pathOpen();
    o.fx.showPath(next ? next.palette : null);
    o.ui.path(next);
  }

  function bloom(): void {
    o.fx.celebrate();
    o.sound.bloom();
    const next = progress.pathOpen();
    o.fx.showPath(next ? next.palette : null);
    o.ui.bloomed(next);
    o.ui.path(next);
    progress.save();
  }

  showLand(0);
  o.ui.hint(!progress.journey.hinted);

  return {
    inMeadow: () => progress.journey.current === 'meadow',

    journey: () => progress.journey,

    planted() {
      if (!progress.journey.hinted) {
        progress.journey.hinted = true;
        progress.save();
        o.ui.hint(false);
      }
      o.ui.path(progress.pathOpen());
    },

    note(p) {
      if (p.muted || p.wilting) {
        return;
      }
      harmony.note(p, performance.now() / 1000, 60 / o.tempo() / 4);
    },

    update(dt, now) {
      const { garden } = o;
      live.clear();
      for (const p of garden.plants) {
        live.add(p);
      }
      harmony.update(dt, (p) => live.has(p));
      const threads: Array<{ a: Vector3; b: Vector3; strength: number }> = [];
      for (const { a, b, strength } of harmony.links()) {
        threads.push({ a: threadEnd(a), b: threadEnd(b), strength });
      }
      o.fx.setThreads(threads);
      if (!garden.playing || travelling || progress.meter >= 1) {
        return;
      }
      const counts = countKinds(garden.plants.filter((p) => grown(p, now)).map((p) => p.type));
      const links = harmony.weight((p) => grown(p, now));
      const before = progress.meter;
      progress.meter = fill(before, bloomRate(counts, links), dt);
      if (progress.meter !== before) {
        o.ui.meter(progress.meter);
      }
      sinceSave += dt;
      if (progress.meter >= 1) {
        bloom();
      } else if (sinceSave > SAVE_EVERY) {
        sinceSave = 0;
        progress.save();
      }
    },

    async travel(to) {
      const j = progress.journey;
      const dest = to ?? progress.pathOpen()?.id;
      if (travelling || !dest || dest === j.current) {
        return;
      }
      if (to && !j.reached.includes(to)) {
        return;
      }
      const from = land(j.current);
      const choices = carryChoices(j);
      let carry: PlantType | null = choices[0] ?? null;
      if (choices.length > 1) {
        carry = await o.ui.chooseCarry(from.name, choices);
        if (!carry) {
          return;
        }
      }
      travelling = true;
      try {
        await o.fx.travel(() => {
          o.garden.clear();
          harmony.clear();
          o.fx.setThreads([]);
          progress.travel(dest, carry);
          showLand(3);
        });
      } finally {
        travelling = false;
      }
      const l = land(dest);
      o.ui.arrived(l.name, l.blurb);
    },
  };
}

/** Whether a plant feeds the bloom: grown, and not muted. */
function grown(p: Plant, now: number): boolean {
  return !p.muted && maturity(p, now) >= 1;
}

function threadEnd(p: Plant): Vector3 {
  return p.group.position
    .clone()
    .add(new Vector3(0, p.U.uHeight.value * p.group.scale.x * THREAD_HEIGHT, 0));
}
