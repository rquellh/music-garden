/** The journey between lands: which seeds grow where, where the bloom leads next, travelling, and carrying seeds. */
import { LANDS } from '../land.ts';
import type { Land, LandId } from '../land.ts';
import { must } from '../must.ts';
import type { PlantType } from '../types.ts';
import { saveJourney } from './save.ts';
import type { Journey } from './save.ts';

/** The seeds that grow in every land. */
export const MEADOW_SEEDS: ReadonlyArray<PlantType> = ['bell', 'moss', 'reed', 'drum', 'vine'];

export function land(id: LandId): Land {
  return must(LANDS.find((l) => l.id === id));
}

/** The seeds the tray offers in a land: the meadow's, the land's own, then those carried from elsewhere. */
export function seedsFor(id: LandId, carried: ReadonlyArray<PlantType>): Array<PlantType> {
  return [...new Set([...MEADOW_SEEDS, ...land(id).native, ...carried])];
}

/** The land the bloom opens a path to from `id`: the next one along, if it has not been reached. */
export function nextLand(j: Journey, id: LandId = j.current): Land | null {
  const i = LANDS.findIndex((l) => l.id === id);
  const next = LANDS[i + 1];
  return next && !j.reached.includes(next.id) ? next : null;
}

/** The seeds of `id` the player may carry on leaving it: none if one is already carried. */
export function carryChoices(j: Journey, id: LandId = j.current): ReadonlyArray<PlantType> {
  const native = land(id).native;
  return native.some((t) => j.carried.includes(t)) ? [] : native;
}

export class Progress {
  readonly journey: Journey;

  constructor(journey: Journey) {
    this.journey = journey;
  }

  get meter(): number {
    return this.journey.meters[this.journey.current] ?? 0;
  }

  set meter(v: number) {
    this.journey.meters[this.journey.current] = v;
  }

  /** The bloom is full and leads somewhere new. */
  pathOpen(): Land | null {
    return this.meter >= 1 ? nextLand(this.journey) : null;
  }

  /** Moves to `to`, keeping `carry` (one of the current land's seeds) if given, and saves. */
  travel(to: LandId, carry: PlantType | null): void {
    const j = this.journey;
    if (carry && carryChoices(j).includes(carry)) {
      j.carried.push(carry);
    }
    if (!j.reached.includes(to)) {
      j.reached.push(to);
      j.meters[to] = 0;
    }
    j.current = to;
    this.save();
  }

  /** Every land can be revisited once the last one is reached. */
  canRevisit(): boolean {
    return LANDS.every((l) => this.journey.reached.includes(l.id));
  }

  save(): void {
    saveJourney(this.journey);
  }
}
