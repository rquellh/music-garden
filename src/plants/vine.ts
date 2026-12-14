/** Firefly vine: two intertwined spiralling stems, leafy and curling, hung with berry clusters that spark when they chime. */
import type { BufferGeometry } from 'three';
import { Mesh, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp } from '../math.ts';
import type { Rng } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantBody } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';
import { leafGeo } from './leaf.ts';

interface Strand {
  late: boolean;
  a0: number;
  r0: number;
  turns: number;
  h1: number;
  rad: number;
  leaves: number;
  berries: number;
}

const GLOW = 0x9a_f5_e4;
const GOLD = 0xff_d2_7a;

/** A curl of tendril from `at`, leaning out at angle `out`. */
function tendril(at: Vector3, out: number, size: number, up: number): BufferGeometry {
  const pts: Array<Vector3> = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const r = size * (1 - t * 0.75);
    const s = t * Math.PI * 3;
    const reach = size * 1.6 * Math.min(1, t * 3);
    pts.push(
      new Vector3(
        at.x + Math.cos(out) * (reach + r * (1 - Math.cos(s))),
        at.y + up * t + r * Math.sin(s),
        at.z + Math.sin(out) * (reach + r * (1 - Math.cos(s))),
      ),
    );
  }
  return taperTube(pts, 0.008, 16, 3, 0.4).geo;
}

/** A cluster of three berries, the first the largest. */
function berryGeo(at: Vector3, out: number): BufferGeometry {
  const c = Math.cos(out);
  const s = Math.sin(out);
  return must(
    mergeGeometries([
      new SphereGeometry(0.048, 8, 6).translate(at.x, at.y, at.z),
      new SphereGeometry(0.03, 5, 4).translate(
        at.x + c * 0.045 - s * 0.03,
        at.y - 0.04,
        at.z + s * 0.045 + c * 0.03,
      ),
      new SphereGeometry(0.026, 5, 4).translate(
        at.x - c * 0.01 + s * 0.045,
        at.y - 0.05,
        at.z - s * 0.01 - c * 0.045,
      ),
    ]),
  );
}

function strand(p: PlantBody, rng: Rng, o: Strand): void {
  const { late, a0, r0, turns, h1, rad } = o;
  const pts: Array<Vector3> = [];
  for (let k = 0; k <= 16; k++) {
    const t = k / 16;
    const a = a0 + t * Math.PI * 2 * turns;
    const r = r0 * (1 - 0.5 * t) + 0.04 * Math.sin(t * 9);
    pts.push(new Vector3(Math.cos(a) * r, lerp(0, h1, t), Math.sin(a) * r));
  }
  const { geo, curve } = taperTube(pts, rad, late ? 44 : 64, 4, 0.25);
  const stems: Array<BufferGeometry> = [geo];
  const stemM = plantMat(p, {
    color: 0x1c_40_2c,
    top: 0x4f_9a_74,
    emissive: GLOW,
    glow: 0.04,
    late,
  });
  const leafM = plantMat(p, {
    color: 0x2a_6a_44,
    top: 0x7a_d0_9a,
    emissive: GLOW,
    glow: 0.07,
    late,
  });
  const leaves: Array<BufferGeometry> = [];
  const at = new Vector3();
  const tan = new Vector3();
  // Leaves in alternating pairs along the stem, smaller toward the tip.
  for (let k = 0; k < o.leaves; k++) {
    const t = 0.06 + (k / o.leaves) * 0.9 + rng() * 0.03;
    curve.getPointAt(Math.min(t, 0.98), at);
    curve.getTangentAt(Math.min(t, 0.98), tan);
    const side = k % 2 === 0 ? 1 : -1;
    const out = Math.atan2(tan.z, tan.x) + side * (1.1 + rng() * 0.5);
    const size = 1 - t * 0.45;
    leaves.push(
      leafGeo({
        len: 0.23 * size,
        width: 0.17 * size,
        rise: 0.35 + rng() * 0.4,
        bend: 0.9,
        cup: 0.35,
        widest: 0.32,
        side: side * 0.15,
        segs: 5,
      })
        .rotateY(-out)
        .translate(at.x, at.y, at.z),
    );
  }
  // Curling tendrils, one near the tip.
  for (let k = 0; k < 3; k++) {
    const t = k === 2 ? 0.97 : 0.3 + k * 0.32 + rng() * 0.08;
    curve.getPointAt(t, at);
    const out = Math.atan2(at.z, at.x) + (rng() - 0.5) * 1.2;
    stems.push(tendril(at, out, 0.05 + rng() * 0.03, 0.06));
  }
  p.group.add(
    new Mesh(must(mergeGeometries(stems)), stemM.material),
    new Mesh(must(mergeGeometries(leaves)), leafM.material),
  );
  // Berry clusters hanging off the outside of the spiral.
  for (let k = 0; k < o.berries; k++) {
    const t = 0.18 + (k + rng() * 0.4) * (0.78 / o.berries);
    curve.getPointAt(Math.min(t, 0.99), at);
    const out = Math.atan2(at.z, at.x) + (k % 2 === 0 ? -0.5 : 0.5);
    const bp = new Vector3(at.x + Math.cos(out) * 0.08, at.y - 0.05, at.z + Math.sin(out) * 0.08);
    const gold = k % 2 === 1;
    const bm = plantMat(p, {
      color: gold ? 0xff_e6_a0 : 0xc0_ff_f2,
      emissive: gold ? GOLD : GLOW,
      glow: 0.7,
      sheen: 1,
      translucency: 0.7,
      late,
    });
    p.group.add(new Mesh(berryGeo(bp, out), bm.material));
    p.berries.push({ mat: bm, pos: bp, late, pulse: 0, gold });
  }
}

export const vine: PlantKind = {
  build(p, rng) {
    const H = 1.75 + rng() * 0.3;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.06;
    const a0 = rng() * Math.PI * 2;
    strand(p, rng, {
      late: false,
      a0,
      r0: 0.34,
      turns: 1.7,
      h1: H,
      rad: 0.032,
      leaves: 16,
      berries: 4,
    });
    strand(p, rng, {
      late: true,
      a0: a0 + 2.6,
      r0: 0.27,
      turns: 1.3,
      h1: H * 0.7,
      rad: 0.024,
      leaves: 11,
      berries: 3,
    });
    groundGlow(p, GLOW, 0.65);
  },

  onNote(p, { idx, vel, late, burst }) {
    const bs = p.berries.filter((b) => !b.late || late);
    const b = must(bs[idx % bs.length]);
    b.pulse = 1;
    const wp = p.group.localToWorld(b.pos.clone());
    burst.spawn(wp, b.gold ? GOLD : GLOW, 4 + Math.round(vel * 5), 0.5, 0.25);
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    for (const b of p.berries) {
      b.pulse *= Math.exp(-dt * 2.4);
      b.mat.uPulse.value = b.pulse * 1.4 + twinkle;
      b.mat.uGlow.value = b.mat.baseGlow * glowBoost;
    }
  },

  reseed(p) {
    for (const b of p.berries) {
      b.pulse = 1;
    }
  },
};
