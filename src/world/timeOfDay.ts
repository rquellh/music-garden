/**
 * The time-of-day slider: from dusk (0) to deep night (1), it sets the sky, fog, lights, fireflies and bloom, mixing
 * the current land's colours.
 */
import { Color } from 'three';
import type { LandPalette, Pair } from '../land.ts';
import { clamp01, lerp } from '../math.ts';
import { fireflyBright } from './fireflies.ts';
import type { Lights } from './lights.ts';
import { skyU } from './sky.ts';
import type { Stage } from './stage.ts';
import { LIGHT_SCALE } from './stage.ts';
import { MEADOW } from './tint.ts';

/** The colours of the lights that are not in a land's palette. */
export interface LightTints {
  fill: number;
  warm: number;
}

interface TodState {
  palette: LandPalette;
  tints: LightTints;
  t: number;
  bloom: number;
}

const state: TodState = {
  palette: MEADOW,
  tints: { fill: 0x8f_c2_b4, warm: 0xff_c4_8a },
  t: 0,
  bloom: 0.85,
};

/** Makes later calls mix this land's colours; call `applyTimeOfDay` again to show them. */
export function setPalette(palette: LandPalette, tints: LightTints): void {
  state.palette = palette;
  state.tints = tints;
}

/** The last time of day applied, 0 to 1. */
export const timeOfDay = (): number => state.t;

/** The bloom strength the time of day asks for; effects may swell it for a moment. */
export const bloomBase = (): number => state.bloom;

const ca = new Color();
const cb = new Color();
const mixc = (pair: Pair, t: number, out: Color): Color =>
  out.copy(ca.setHex(pair[0])).lerp(cb.setHex(pair[1]), t);

/** Sets the look for time `t`, and returns its name. */
export function applyTimeOfDay(t: number, stage: Stage, lights: Lights): string {
  const P = state.palette;
  state.t = t;
  mixc(P.top, t, skyU.uTop.value);
  mixc(P.mid, t, skyU.uMid.value);
  mixc(P.hor, t, skyU.uHor.value);
  mixc(P.bot, t, skyU.uBot.value);
  mixc(P.glow, t, skyU.uGlow.value);
  skyU.uGlow.value.multiplyScalar(1 - t * 0.6);
  skyU.uNight.value = clamp01((t - 0.25) / 0.6);
  mixc(P.fog, t, stage.fog.color);
  stage.fog.density = lerp(0.018, 0.026, t);
  stage.renderer.setClearColor(stage.fog.color);
  mixc(P.hemiSky, t, lights.hemi.color);
  mixc(P.hemiGround, t, lights.hemi.groundColor);
  lights.hemi.intensity = lerp(0.8, 0.45, t) * LIGHT_SCALE;
  mixc(P.sun, t, lights.sun.color);
  lights.sun.intensity = lerp(1.25, 0.55, t) * LIGHT_SCALE;
  lights.fill.color.setHex(state.tints.fill);
  lights.fill.intensity = lerp(0.3, 0.18, t) * LIGHT_SCALE;
  lights.warm.color.setHex(state.tints.warm);
  lights.warm.intensity = lerp(0.5, 0.85, t) * LIGHT_SCALE;
  fireflyBright.value = lerp(0.55, 1.15, t);
  state.bloom = lerp(0.85, 1.1, t);
  stage.bloom.strength = state.bloom;
  if (t < 0.3) {
    return 'Dusk';
  }
  return t < 0.7 ? 'Twilight' : 'Deep night';
}
