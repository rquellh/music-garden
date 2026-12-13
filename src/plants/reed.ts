/** Pulse reed: a clump of thin stems with glowing tips that sway on each pluck. */
import { Mesh, SphereGeometry, Vector3 } from 'three';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

export const reed: PlantKind = {
  build(p, rng) {
    const H = 1.55 + rng() * 0.25;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.13;
    const stem = { color: 0x3e_6a_36, top: 0xb9_d6_8a, emissive: 0xd8_f5_8a, glow: 0.05 };
    const tip = { color: 0xff_c9_8a, emissive: 0xff_bf_7a, glow: 0.55 };
    const mats = {
      e: plantMat(p, stem),
      l: plantMat(p, { ...stem, late: true }),
      te: plantMat(p, tip),
      tl: plantMat(p, { ...tip, late: true }),
    };
    p.pulseMats.push(mats.te, mats.tl);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const late = i >= 5;
      const a = rng() * Math.PI * 2;
      const d = rng() * 0.22;
      const ox = Math.cos(a) * d;
      const oz = Math.sin(a) * d;
      const h = H * (0.55 + rng() * 0.45) * (i === 0 ? 1 / 0.9 : 1);
      const lean = 0.12 + rng() * 0.18;
      const top = new Vector3(ox + Math.cos(a) * lean, Math.min(h, H), oz + Math.sin(a) * lean);
      const pts = [
        new Vector3(ox, 0, oz),
        new Vector3(ox + Math.cos(a) * lean * 0.2, h * 0.5, oz + Math.sin(a) * lean * 0.2),
        top,
      ];
      const { geo } = taperTube(pts, 0.017, 16, 4, 0.45);
      p.group.add(new Mesh(geo, (late ? mats.l : mats.e).material));
      const tg = new SphereGeometry(0.035, 8, 6)
        .scale(1, 2.6, 1)
        .translate(top.x, top.y - 0.02, top.z);
      p.group.add(new Mesh(tg, (late ? mats.tl : mats.te).material));
    }
    groundGlow(p, 0xd4_f5_8a, 0.55);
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
