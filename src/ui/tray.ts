/** The seed tray: pick what to plant. From the keyboard, a seed button plants straight away in an open spot. */
import { must } from '../must.ts';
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
  markEnd();
}

const row = must(document.querySelector<HTMLElement>('#seeds'));

/** On a narrow screen the row of seeds fades out at its end while there is more to scroll to. */
function markEnd(): void {
  row.classList.toggle('at-end', row.scrollLeft + row.clientWidth >= row.scrollWidth - 4);
}

/** `onPick` gets the type, and whether it came from the keyboard (so should be planted at once). */
export function setupTray(onPick: (type: PlantType, fromKeyboard: boolean) => void): void {
  row.addEventListener('scroll', markEnd, { passive: true });
  window.addEventListener('resize', markEnd);
  for (const b of buttons) {
    const type = b.dataset.type;
    if (!isPlantType(type)) {
      continue;
    }
    b.addEventListener('click', (e) => onPick(type, e.detail === 0));
  }
}
