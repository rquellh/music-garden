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

/** Sprite sizes: pixels per world unit at distance one. The stage sets it on resize. */
export const POINT_SCALE: Uniform<number> = { value: 1 };

/** The renderer's pixel ratio, as the stage uses it. */
export const DPR = Math.min(window.devicePixelRatio || 1, 2);
