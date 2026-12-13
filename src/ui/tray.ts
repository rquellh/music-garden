/** The seed tray: pick what to plant. From the keyboard, a seed button plants straight away in an open spot. */
import { isPlantType } from '../plants/catalog.ts';
import type { PlantType } from '../types.ts';

const buttons = [...document.querySelectorAll<HTMLButtonElement>('.seed')];

/** Marks `type` as the chosen seed. */
export function showSeed(type: PlantType): void {
  for (const b of buttons) {
    b.setAttribute('aria-pressed', String(b.dataset.type === type));
  }
}

/** Shows only the seeds that grow here. */
export function showSeeds(types: ReadonlyArray<PlantType>): void {
  for (const b of buttons) {
    b.hidden = !isPlantType(b.dataset.type) || !types.includes(b.dataset.type);
  }
}

/** `onPick` gets the type, and whether it came from the keyboard (so should be planted at once). */
export function setupTray(onPick: (type: PlantType, fromKeyboard: boolean) => void): void {
  for (const b of buttons) {
    const type = b.dataset.type;
    if (!isPlantType(type)) {
      continue;
    }
    b.addEventListener('click', (e) => onPick(type, e.detail === 0));
  }
}
