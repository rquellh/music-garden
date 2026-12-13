/** The options for the selected plant (mute, reseed, remove), floating above it. */
import type { PerspectiveCamera } from 'three';
import { Vector3 } from 'three';
import { clamp } from '../math.ts';
import { find } from '../must.ts';
import { TYPES } from '../plants/catalog.ts';
import type { Plant } from '../types.ts';

const popover = find('popover');
const title = find('pop-title');
const mute = find('pop-mute');
const tmp = new Vector3();

export interface PopoverActions {
  mute: (p: Plant) => void;
  reseed: (p: Plant) => void;
  remove: (p: Plant) => void;
}

/** Shows the mute button's state. */
export function showMuted(muted: boolean): void {
  mute.setAttribute('aria-pressed', String(muted));
  mute.textContent = muted ? 'Unmute' : 'Mute';
}

export function openPopover(p: Plant): void {
  title.textContent = TYPES[p.type].name;
  showMuted(p.muted);
  popover.hidden = false;
}

export function closePopover(): void {
  popover.hidden = true;
}

/** Puts the popover above the plant's top, kept on screen. */
export function placePopover(p: Plant, camera: PerspectiveCamera): void {
  tmp
    .set(p.x, p.group.position.y + p.U.uHeight.value * p.group.scale.x + 0.15, p.z)
    .project(camera);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pw = popover.offsetWidth || 240;
  const ph = popover.offsetHeight || 90;
  const x = clamp((tmp.x * 0.5 + 0.5) * w, pw / 2 + 8, w - pw / 2 - 8);
  const y = clamp((-tmp.y * 0.5 + 0.5) * h, ph + 22, h - 8);
  popover.style.left = `${x}px`;
  popover.style.top = `${y}px`;
}

export function setupPopover(selected: () => Plant | null, actions: PopoverActions): void {
  const on = (id: string, action: (p: Plant) => void): void => {
    find(id).addEventListener('click', () => {
      const p = selected();
      if (p) {
        action(p);
      }
    });
  };
  on('pop-mute', actions.mute);
  on('pop-reseed', actions.reseed);
  on('pop-remove', actions.remove);
}
