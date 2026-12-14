/** Pulse reed: a clump of arching blades and slender stems topped with glowing cattails that sway on each pluck. */
import type { BufferGeometry } from 'three';
import { CapsuleGeometry, Mesh, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';
import { leafGeo } from './leaf.ts';

const UP = new Vector3(0, 1, 0);

export const reed: PlantKind = {
  build(p, rng) {
    const H = 1.55 + rng() * 0.25;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.13;
    const stem = { color: 0x35_5e_2e, top: 0xb9_d6_8a, emissive: 0xd4_f5_8a, glow: 0.05 };
    const tip = {
      color: 0x5a_6a_2a,
      top: 0xa8_c0_60,
      emissive: 0xd4_f5_8a,
      glow: 0.24,
      sheen: 0.1,
    };
    const mats = {
      e: plantMat(p, stem),
      l: plantMat(p, { ...stem, late: true }),
      te: plantMat(p, tip),
      tl: plantMat(p, { ...tip, late: true }),
    };
    p.pulseMats.push(mats.te, mats.tl);
    const parts = { e: new Array<BufferGeometry>(), l: new Array<BufferGeometry>() };
    const tips = { e: new Array<BufferGeometry>(), l: new Array<BufferGeometry>() };
    const a0 = rng() * Math.PI * 2;
    // Arching blades around the clump, the tallest in the middle.
    const blades = 11;
    for (let i = 0; i < blades; i++) {
      const a = a0 + i * 2.4 + rng() * 0.5;
      const d = 0.02 + rng() * 0.1;
      const tall = 0.45 + rng() * 0.6;
      (i >= 8 ? parts.l : parts.e).push(
        leafGeo({
          len: H * tall,
          width: 0.05 + rng() * 0.025,
          rise: 1.25 + rng() * 0.25,
          bend: 0.5 + rng() * 1.1 * (1 - tall * 0.5),
          cup: -0.35,
          widest: 0.15,
          base: 0.7,
          side: (rng() - 0.5) * 0.25,
          segs: 9,
        })
          .rotateY(-a)
          .translate(Math.cos(a) * d, 0, Math.sin(a) * d),
      );
    }
    // Stems, each with a velvet cattail and a fine spike above it.
    const n = 7;
    const at = new Vector3();
    const dir = new Vector3();
    for (let i = 0; i < n; i++) {
      const late = i >= 5;
      const a = a0 + 1.2 + i * 2.6 + rng() * 0.6;
      const d = rng() * 0.12;
      const ox = Math.cos(a) * d;
      const oz = Math.sin(a) * d;
      const h = H * (i === 0 ? 1 : 0.6 + rng() * 0.36);
      const lean = 0.08 + rng() * 0.2;
      const pts = [
        new Vector3(ox, 0, oz),
        new Vector3(ox + Math.cos(a) * lean * 0.15, h * 0.5, oz + Math.sin(a) * lean * 0.15),
        new Vector3(ox + Math.cos(a) * lean * 0.6, h * 0.85, oz + Math.sin(a) * lean * 0.6),
        new Vector3(ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean),
      ];
      const { geo, curve } = taperTube(pts, 0.016, 14, 4, 0.2);
      (late ? parts.l : parts.e).push(geo);
      const len = 0.17 + rng() * 0.1;
      const t = 0.84 - len * 0.3;
      curve.getPointAt(t, at);
      curve.getTangentAt(t, dir);
      (late ? tips.l : tips.e).push(
        new CapsuleGeometry(0.034, len, 3, 8)
          .applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir))
          .translate(at.x, at.y, at.z),
      );
    }
    p.group.add(
      new Mesh(must(mergeGeometries(parts.e)), mats.e.material),
      new Mesh(must(mergeGeometries(parts.l)), mats.l.material),
      new Mesh(must(mergeGeometries(tips.e)), mats.te.material),
      new Mesh(must(mergeGeometries(tips.l)), mats.tl.material),
    );
    groundGlow(p, 0xd4_f5_8a, 0.6);
  },

  onNote(p, { idx, vel }) {
    p.bendV += (0.8 + vel * 0.8) * (idx % 2 === 0 ? -1 : 1);
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    const b = p.U.uBend;
    p.bendV += (-b.value * 26 - p.bendV * 4.2) * dt;
    b.value += p.bendV * dt;
    for (const m of p.pulseMats) {
      m.uPulse.value = p.pulse * 0.9 + twinkle;
      m.uGlow.value = m.baseGlow * glowBoost;
    }
  },

  reseed(p) {
    p.bendV += 1.5;
  },
};
