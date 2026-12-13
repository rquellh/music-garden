/** The time-of-day slider: from dusk (0) to deep night (1), it sets the sky, fog, lights, fireflies and bloom. */
import { Color } from 'three';
import { clamp01, lerp } from '../math.ts';
import { fireflyBright } from './fireflies.ts';
import type { Lights } from './lights.ts';
import { skyU } from './sky.ts';
import type { Stage } from './stage.ts';
import { LIGHT_SCALE } from './stage.ts';

type Pair = readonly [number, number];

const TOD = {
  top: [0x17_47_4f, 0x02_0b_0e],
  mid: [0x2c_69_64, 0x06_19_1b],
  hor: [0xb9_84_62, 0x10_35_34],
  bot: [0x0f_27_29, 0x02_09_0a],
  glow: [0xff_ad_70, 0x7f_bf_ae],
  fog: [0x2b_57_55, 0x07_17_19],
  hemiSky: [0x6a_a8_9a, 0x2f_5a_58],
  hemiGround: [0x24_1a_12, 0x0a_0c_0b],
  sun: [0xff_b0_7a, 0x9f_d4_c4],
} as const satisfies Record<string, Pair>;

const ca = new Color();
const cb = new Color();
const mixc = (pair: Pair, t: number, out: Color): Color =>
  out.copy(ca.setHex(pair[0])).lerp(cb.setHex(pair[1]), t);

/** Sets the look for time `t`, and returns its name. */
export function applyTimeOfDay(t: number, stage: Stage, lights: Lights): string {
  mixc(TOD.top, t, skyU.uTop.value);
  mixc(TOD.mid, t, skyU.uMid.value);
  mixc(TOD.hor, t, skyU.uHor.value);
  mixc(TOD.bot, t, skyU.uBot.value);
  mixc(TOD.glow, t, skyU.uGlow.value);
  skyU.uGlow.value.multiplyScalar(1 - t * 0.6);
  skyU.uNight.value = clamp01((t - 0.25) / 0.6);
  mixc(TOD.fog, t, stage.fog.color);
  stage.fog.density = lerp(0.018, 0.026, t);
  stage.renderer.setClearColor(stage.fog.color);
  mixc(TOD.hemiSky, t, lights.hemi.color);
  mixc(TOD.hemiGround, t, lights.hemi.groundColor);
  lights.hemi.intensity = lerp(0.8, 0.45, t) * LIGHT_SCALE;
  mixc(TOD.sun, t, lights.sun.color);
  lights.sun.intensity = lerp(1.25, 0.55, t) * LIGHT_SCALE;
  lights.fill.intensity = lerp(0.3, 0.18, t) * LIGHT_SCALE;
  lights.warm.intensity = lerp(0.5, 0.85, t) * LIGHT_SCALE;
  fireflyBright.value = lerp(0.55, 1.15, t);
  stage.bloom.strength = lerp(0.85, 1.1, t);
  if (t < 0.3) {
    return 'Dusk';
  }
  return t < 0.7 ? 'Twilight' : 'Deep night';
}
