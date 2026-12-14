/** Firefly vine: two spiralling stems with leaves and berries that throw sparks when they chime. */
import { Mesh, SphereGeometry, Vector3 } from 'three';
import { lerp } from '../math.ts';
import type { Rng } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantBody } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

interface Strand {
  late: boolean;
  a0: number;
  r0: number;
  turns: number;
  h1: number;
  rad: number;
}

function strand(p: PlantBody, rng: Rng, { late, a0, r0, turns, h1, rad }: Strand): void {
  const pts: Array<Vector3> = [];
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    const a = a0 + t * Math.PI * 2 * turns;
    const r = r0 * (1 - 0.45 * t) + 0.04 * Math.sin(t * 9);
    pts.push(new Vector3(Math.cos(a) * r, lerp(0, h1, t), Math.sin(a) * r));
  }
  const { geo, curve } = taperTube(pts, rad, 90, 5, 0.3);
  const stemM = plantMat(p, {
    color: 0x1f_4a_34,
    top: 0x4f_a2_7a,
    emissive: 0x8a_f0_e0,
    glow: 0.04,
    late,
  });
  p.group.add(new Mesh(geo, stemM.material));
  const leafM = plantMat(p, {
    color: 0x24_60_3d,
    top: 0x5f_b0_7a,
    emissive: 0x8a_f0_e0,
    glow: 0.05,
    late,
  });
  const at = new Vector3();
  for (let k = 0; k < 7; k++) {
    const t = 0.12 + k * 0.12 + rng() * 0.04;
    curve.getPointAt(Math.min(t, 0.98), at);
    const out = Math.atan2(at.z, at.x);
    const lg = new SphereGeometry(0.09, 8, 6)
      .scale(1, 0.22, 0.5)
      .rotateZ(0.4)
      .rotateY(-out + (k % 2 === 0 ? -0.9 : 0.9))
      .translate(at.x + Math.cos(out) * 0.07, at.y, at.z + Math.sin(out) * 0.07);
    p.group.add(new Mesh(lg, leafM.material));
  }
  for (let k = 0; k < (late ? 3 : 5); k++) {
    const t = 0.2 + k * (late ? 0.25 : 0.17) + rng() * 0.05;
    curve.getPointAt(Math.min(t, 0.99), at);
    const out = Math.atan2(at.z, at.x) + (k % 2 === 0 ? -0.6 : 0.6);
    const bp = new Vector3(at.x + Math.cos(out) * 0.07, at.y - 0.03, at.z + Math.sin(out) * 0.07);
    const gold = k % 2 === 1;
    const bm = plantMat(p, {
      color: gold ? 0xff_e0_8a : 0xb5_ff_f0,
      emissive: gold ? 0xff_d2_7a : 0x8a_f0_e0,
      glow: 0.7,
      late,
    });
    p.group.add(
      new Mesh(new SphereGeometry(0.045, 10, 8).translate(bp.x, bp.y, bp.z), bm.material),
    );
    p.berries.push({ mat: bm, pos: bp, late, pulse: 0, gold });
  }
}

export const vine: PlantKind = {
  build(p, rng) {
    const H = 1.75 + rng() * 0.3;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.06;
    const a0 = rng() * Math.PI * 2;
    strand(p, rng, { late: false, a0, r0: 0.34, turns: 1.6, h1: H, rad: 0.03 });
    strand(p, rng, { late: true, a0: a0 + 2.6, r0: 0.24, turns: 1.2, h1: H * 0.68, rad: 0.022 });
    groundGlow(p, 0x9a_f5_e4, 0.6);
  },

  onNote(p, { idx, vel, late, burst }) {
    const bs = p.berries.filter((b) => !b.late || late);
    const b = must(bs[idx % bs.length]);
    b.pulse = 1;
    const wp = p.group.localToWorld(b.pos.clone());
    burst.spawn(wp, b.gold ? 0xff_d2_7a : 0x9a_f5_e4, 4 + Math.round(vel * 5), 0.5, 0.25);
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
