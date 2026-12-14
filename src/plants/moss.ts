/** Moss pad: low mounds dotted with spores that breathe with each chord. */
import { Mesh, SphereGeometry } from 'three';
import { must } from '../must.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

export const moss: PlantKind = {
  build(p, rng) {
    const H = 0.5;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.015;
    const em = 0x5f_e0_b0;
    const mounds = 4;
    for (let i = 0; i < mounds; i++) {
      const late = i >= 2;
      const r = i === 0 ? 0.42 : 0.2 + rng() * 0.16;
      const a = rng() * Math.PI * 2;
      const d = i === 0 ? 0 : 0.3 + rng() * 0.22;
      const ox = Math.cos(a) * d;
      const oz = Math.sin(a) * d;
      const g = new SphereGeometry(r, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const pa = must(g.attributes.position);
      for (let k = 0; k < pa.count; k++) {
        const x = pa.getX(k);
        const y = pa.getY(k);
        const z = pa.getZ(k);
        const nz =
          1 +
          0.13 * Math.sin(x * 19 + z * 7) * Math.cos(z * 15 - y * 9) +
          0.06 * Math.sin(x * 37 + z * 31);
        pa.setXYZ(k, x * nz, y * 0.62 * nz, z * nz);
      }
      g.computeVertexNormals();
      g.translate(ox, -0.02, oz);
      const moundM = plantMat(p, {
        color: 0x17_3f_2e,
        top: 0x3f_9a_68,
        emissive: em,
        glow: 0.06,
        late,
      });
      p.group.add(new Mesh(g, moundM.material));
      const sporeM = plantMat(p, { color: 0xb9_ff_e0, emissive: 0x9f_f5_cf, glow: 0.9, late });
      p.pulseMats.push(sporeM);
      for (let s = 0; s < 6; s++) {
        const th = rng() * Math.PI * 2;
        const el = 0.25 + rng() * 1.1;
        const sx = Math.cos(th) * Math.cos(el) * r;
        const sy = Math.sin(el) * r * 0.62;
        const sz = Math.sin(th) * Math.cos(el) * r;
        const sg = new SphereGeometry(0.022 + rng() * 0.018, 8, 6).translate(ox + sx, sy, oz + sz);
        p.group.add(new Mesh(sg, sporeM.material));
      }
    }
    p.pulseMats.push(...p.mats.filter((m) => !p.pulseMats.includes(m)));
    groundGlow(p, 0x6f_f0_bf, 0.85);
  },

  onNote(p, { dur }) {
    p.breathTarget = 1;
    p.breathUntil = performance.now() + Math.min(2600, (dur ?? 3) * 1000 * 0.4);
  },

  animate(p, dt, { t, idle, glowBoost }) {
    glowFrame(p, glowBoost, p.breath * 0.3);
    if (performance.now() > p.breathUntil) {
      p.breathTarget = 0;
    }
    const rate = p.breathTarget > p.breath ? 0.7 : 0.35;
    p.breath += (p.breathTarget - p.breath) * (1 - Math.exp(-dt * rate));
    const br = p.breath + (idle ? 0.15 + 0.15 * Math.sin(t * 0.6 + p.U.uPhase.value) : 0);
    for (const m of p.pulseMats) {
      m.uPulse.value = br * (m.baseGlow > 0.5 ? 0.45 : 0.2);
      m.uGlow.value = m.baseGlow * glowBoost;
    }
  },

  reseed(p) {
    p.breathTarget = 1;
    p.breathUntil = performance.now() + 800;
  },
};
