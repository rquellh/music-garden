/**
 * Taps and hovers on the island: a quick tap plants or selects, a drag looks around. A tap acts on release, so that a
 * touch counts as the user's activation the browser asks for before it plays sound.
 */
import { Raycaster, Vector2 } from 'three';
import type { Mesh, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Garden } from '../plants/garden.ts';
import type { Plant } from '../types.ts';
import type { Rings } from '../world/rings.ts';

export interface PointerOptions {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  ground: Mesh;
  rings: Rings;
  garden: Garden;
  selected: () => Plant | null;
  select: (p: Plant) => void;
  deselect: () => void;
  plantAt: (x: number, z: number) => void;
  /** Something over the island (the sheet) takes this press: it closes, and nothing is planted or picked. */
  blocked: () => boolean;
}

interface Down {
  x: number;
  y: number;
  t: number;
  id: number;
  moved: boolean;
}

export interface PointerState {
  /** A pointer is held down on the island. */
  isDown(): boolean;
  /** performance.now() of the last press or release. */
  lastInteract(): number;
}

export function setupPointer(o: PointerOptions): PointerState {
  const { canvas, garden } = o;
  const hover = o.rings.hover;
  const ray = new Raycaster();
  const ndc = new Vector2();
  let down: Down | null = null;
  let lastInteract = performance.now();

  function setNdc(e: PointerEvent): void {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, o.camera);
  }
  function pickPlant(): Plant | null {
    const hit = ray.intersectObjects(
      garden.plants.map((p) => p.hit),
      false,
    )[0];
    return garden.plants.find((p) => p.hit === hit?.object) ?? null;
  }
  function pickIsland(): Vector3 | null {
    return ray.intersectObject(o.ground, false)[0]?.point ?? null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (o.blocked()) {
      // Nor does the island take the focus: it goes back to the More button as the sheet closes.
      e.preventDefault();
      down = null;
      return;
    }
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false };
    lastInteract = performance.now();
    o.controls.autoRotate = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (down && down.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) {
      down.moved = true;
    }
    if (e.pointerType !== 'mouse' || e.buttons !== 0) {
      hover.visible = false;
      return;
    }
    setNdc(e);
    const pl = pickPlant();
    canvas.classList.toggle('over-plant', pl !== null);
    const pt = pl ? null : pickIsland();
    if (pt) {
      hover.visible = true;
      hover.position.set(pt.x, pt.y + 0.03, pt.z);
      hover.material.opacity = garden.freeSpot(pt.x, pt.z, 0.5) ? 0.85 : 0.25;
    } else {
      hover.visible = false;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    hover.visible = false;
  });
  canvas.addEventListener('pointerup', (e) => {
    lastInteract = performance.now();
    if (!down || down.id !== e.pointerId) {
      return;
    }
    const moved = down.moved || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8;
    const quick = performance.now() - down.t < 700;
    down = null;
    if (moved || !quick) {
      return;
    }
    setNdc(e);
    const pl = pickPlant();
    if (pl) {
      if (o.selected() === pl) {
        o.deselect();
      } else {
        o.select(pl);
      }
      return;
    }
    if (o.selected()) {
      o.deselect();
      return;
    }
    const pt = pickIsland();
    if (pt) {
      o.plantAt(pt.x, pt.z);
    }
  });
  canvas.addEventListener('pointercancel', () => {
    down = null;
  });

  return { isDown: () => down !== null, lastInteract: () => lastInteract };
}
