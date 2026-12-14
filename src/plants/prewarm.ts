/**
 * Compiles every plant type's shaders before the first seed is planted, so that planting one does not stall a frame
 * while the GPU driver compiles and links its programs.
 */
import { Group } from 'three';
import type { Camera, Scene, WebGLRenderer } from 'three';
import { mulberry32 } from '../math.ts';
import type { PlantBody, PlantType } from '../types.ts';
import { isPlantType } from './catalog.ts';
import { KINDS } from './kinds.ts';

/** A plant body as `Garden.createPlant` makes one, with only what `build` needs. */
function body(type: PlantType, seed: number): PlantBody {
  return {
    id: 0,
    type,
    seed,
    x: 0,
    z: 0,
    dist: 0,
    pan: 0,
    group: new Group(),
    mats: [],
    pulseMats: [],
    heads: [],
    caps: [],
    berries: [],
    U: {
      uSway: { value: 0.06 },
      uPhase: { value: 0 },
      uBend: { value: 0 },
      uWilt: { value: 0 },
      uGrow: { value: 0 },
      uLate: { value: 0 },
      uHeight: { value: 1 },
      uDim: { value: 1 },
    },
    born: 0,
    muted: false,
    wilting: false,
    wiltT: 0,
    pulse: 0,
    breath: 0,
    breathTarget: 0,
    breathUntil: 0,
    bendV: 0,
    baseScale: 1,
  };
}

/**
 * Builds one plant of each type off to the side and compiles its materials with the scene's lights and fog; the
 * plants are never added to the scene or drawn. Then compiles the scene's own hidden parts.
 *
 * Their materials are left undisposed on purpose: three.js deletes a program when the last material using it is
 * disposed, and these keep the programs alive for the real plants to share. Nothing is uploaded by compiling, so their
 * geometries hold no GPU memory (some are shared with real plants, so they are not disposed either) and are collected
 * with the group.
 */
export function prewarmPlants(
  renderer: Pick<WebGLRenderer, 'compile'>,
  scene: Scene,
  camera: Camera,
): void {
  const holder = new Group();
  for (const type of Object.keys(KINDS).filter(isPlantType)) {
    const plant = body(type, 0x51_ee_d5);
    KINDS[type].build(plant, mulberry32(plant.seed));
    holder.add(plant.group);
  }
  holder.updateMatrixWorld(true);
  renderer.compile(holder, camera, scene);
  // And what the scene holds but has not drawn yet, such as the rings that show where a seed will go.
  renderer.compile(scene, camera);
}

/** Prewarms once the browser is idle after the first frames (or after a moment, where it cannot say when). */
export function prewarmWhenIdle(
  renderer: Pick<WebGLRenderer, 'compile'>,
  scene: Scene,
  camera: Camera,
): void {
  const run = (): void => prewarmPlants(renderer, scene, camera);
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    setTimeout(run, 500);
  }
}
