/** Colour helpers for recolouring the world per land: shades are derived from a land's few base colours. */
import { Color } from 'three';
import type { HSL } from 'three';
import { LANDS } from '../land.ts';
import type { LandPalette } from '../land.ts';
import { clamp01 } from '../math.ts';
import { must } from '../must.ts';

/** The meadow's palette: every derived shade is measured against it. */
export const MEADOW: LandPalette = must(LANDS.find((l) => l.id === 'meadow')).palette;

const ha: HSL = { h: 0, s: 0, l: 0 };
const hb: HSL = { h: 0, s: 0, l: 0 };
const hc: HSL = { h: 0, s: 0, l: 0 };
const tmp = new Color();

/**
 * The colour that is to `base` what `meadowShade` is to `meadowBase`, by hue, saturation and lightness, written
 * into `out`. With the meadow's own base it gives `meadowShade` back.
 */
export function derive(base: number, meadowBase: number, meadowShade: number, out: Color): Color {
  if (base === meadowBase) {
    return out.setHex(meadowShade);
  }
  tmp.setHex(meadowBase).getHSL(ha);
  tmp.setHex(meadowShade).getHSL(hb);
  out.setHex(base).getHSL(hc);
  const h = hc.h + (hb.h - ha.h) * Math.min(1, hc.s * 2.5);
  const s = clamp01(hc.s + (hb.s - ha.s) * 0.7);
  const l = clamp01(hc.l * (ha.l > 0 ? hb.l / ha.l : 1));
  return out.setHSL(h - Math.floor(h), s, l);
}
