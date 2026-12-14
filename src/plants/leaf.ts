/** Leaves, petals and blades: curved, cupped strips that plants merge into their meshes. */
import { BufferGeometry, Float32BufferAttribute } from 'three';

export interface LeafShape {
  len: number;
  width: number;
  /** Angle above the horizontal at the base, in radians. */
  rise: number;
  /** How far the strip curls downward by its tip, in radians. */
  bend?: number;
  /** Raises the edges toward the upper side (a cup) or, negative, lowers them (a keel), as a share of the width. */
  cup?: number;
  /** Where along the length it is widest, 0 to 1. */
  widest?: number;
  /** Width kept at the base, as a share of `width`. */
  base?: number;
  /** Drift sideways by the tip, as a share of the length. */
  side?: number;
  segs?: number;
  /** Vertices each side of the midrib. */
  half?: number;
}

/** A strip from the origin along +x, curving in the xy plane, its width along z. */
export function leafGeo(s: LeafShape): BufferGeometry {
  const segs = s.segs ?? 8;
  const half = s.half ?? 1;
  const cols = half * 2 + 1;
  const bend = s.bend ?? 0;
  const cup = s.cup ?? 0;
  const base = s.base ?? 0;
  const side = s.side ?? 0;
  const k = Math.log(0.5) / Math.log(s.widest ?? 0.4);
  const step = s.len / segs;
  const pos: Array<number> = [];
  const uv: Array<number> = [];
  const idx: Array<number> = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    if (i > 0) {
      const mid = s.rise - bend * (t - 0.5 / segs);
      x += Math.cos(mid) * step;
      y += Math.sin(mid) * step;
    }
    const a = s.rise - bend * t;
    const w = s.width * 0.5 * Math.max(base * (1 - t), Math.sin(Math.PI * t ** k) ** 0.7);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const z0 = side * s.len * t * t;
    for (let j = 0; j < cols; j++) {
      const u = j / half - 1;
      const lift = cup * w * 2 * u * u;
      pos.push(x + nx * lift, y + ny * lift, z0 + u * w);
      uv.push(j / (cols - 1), t);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + cols;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
