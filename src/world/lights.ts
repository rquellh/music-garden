/** The hemisphere, sun, fill and warm glow lights. Intensities are r147's; `LIGHT_SCALE` makes them r160's. */
import { DirectionalLight, HemisphereLight, PointLight } from 'three';
import type { Scene } from 'three';
import { SUN_DIR } from './sky.ts';
import { LIGHT_SCALE } from './stage.ts';

export interface Lights {
  hemi: HemisphereLight;
  sun: DirectionalLight;
  fill: DirectionalLight;
  warm: PointLight;
}

export function addLights(scene: Scene): Lights {
  const hemi = new HemisphereLight(0x5f_a3_9a, 0x1a_14_10, 0.75 * LIGHT_SCALE);
  scene.add(hemi);
  const sun = new DirectionalLight(0xff_b6_80, 1.2 * LIGHT_SCALE);
  sun.position.copy(SUN_DIR).multiplyScalar(30);
  scene.add(sun);
  const fill = new DirectionalLight(0x8f_c2_b4, 0.3 * LIGHT_SCALE);
  fill.position.set(6, 8, 10);
  scene.add(fill);
  const warm = new PointLight(0xff_c4_8a, 0.6 * LIGHT_SCALE, 9, 2);
  warm.position.set(0, 2.2, 0);
  scene.add(warm);
  return { hemi, sun, fill, warm };
}
