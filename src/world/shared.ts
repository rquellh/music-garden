/** Uniforms many materials share: the clock, and the fog the plant shaders use. */
import { Color } from 'three';
import type { Uniform } from '../types.ts';

/** Seconds since the page started, advanced by the frame loop. */
export const TIME: Uniform<number> = { value: 0 };

/** Fog for the plant shaders; three.js copies the scene's fog into these each frame. */
export const FOGU = {
  fogColor: { value: new Color(0x2a_55_52) },
  fogDensity: { value: 0.02 },
  fogNear: { value: 1 },
  fogFar: { value: 1000 },
};
