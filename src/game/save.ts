/** Keeps the journey between visits. Storage may be missing or full: then nothing is kept, and nothing breaks. */
import { LANDS } from '../land.ts';
import type { LandId } from '../land.ts';
import { isPlantType } from '../plants/catalog.ts';
import type { PlantType } from '../types.ts';

const KEY = 'music-garden:journey:v1';

export interface Journey {
  /** Where the garden is now. */
  current: LandId;
  /** Every land reached, in the order reached. */
  reached: Array<LandId>;
  /** One native seed from each land left behind (at most one a land), which grows everywhere after. */
  carried: Array<PlantType>;
  /** Each land's bloom meter, 0 to 1. */
  meters: Partial<Record<LandId, number>>;
  /** Whether a seed has ever been planted, so the hint to plant is done. */
  hinted: boolean;
}

export function freshJourney(): Journey {
  return { current: 'meadow', reached: ['meadow'], carried: [], meters: {}, hinted: false };
}

function isLandId(value: unknown): value is LandId {
  return LANDS.some((l) => l.id === value);
}

/** An object's fields, for checking one by one. */
function fields(value: unknown): Map<string, unknown> {
  return typeof value === 'object' && value !== null
    ? new Map<string, unknown>(Object.entries(value))
    : new Map<string, unknown>();
}

/** The saved journey, checked field by field; anything odd falls back to a fresh start. */
export function loadJourney(): Journey {
  let raw: unknown;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return freshJourney();
  }
  const r = fields(raw);
  const list = (key: string): Array<unknown> => {
    const v = r.get(key);
    return Array.isArray(v) ? v : [];
  };
  const reached: Array<LandId> = ['meadow', ...list('reached').filter(isLandId)];
  const unique = [...new Set(reached)];
  const cur = r.get('current');
  const current = isLandId(cur) && unique.includes(cur) ? cur : 'meadow';
  const carried = list('carried').filter(
    (t): t is PlantType => typeof t === 'string' && isPlantType(t),
  );
  const saved = fields(r.get('meters'));
  const meters: Journey['meters'] = {};
  for (const id of unique) {
    const v = saved.get(id);
    if (typeof v === 'number' && Number.isFinite(v)) {
      meters[id] = Math.min(1, Math.max(0, v));
    }
  }
  return {
    current,
    reached: unique,
    carried: [...new Set(carried)],
    meters,
    hinted: r.get('hinted') === true,
  };
}

export function saveJourney(j: Journey): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(j));
  } catch {
    // Storage is off or full: the journey just is not kept.
  }
}
