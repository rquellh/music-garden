/** Root drum: mushrooms whose caps squash and glow when struck. */
import { CircleGeometry, LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3 } from 'three';
import { must } from '../must.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

const DEFS = [
  { s: 1, h: 0.62, d: 0, late: false },
  { s: 0.58, h: 0.34, d: 0.5, late: false },
  { s: 0.42, h: 0.24, d: 0.45, late: true },
];

const CAP_PROFILE = [
  [0.001, 0.27],
  [0.18, 0.25],
  [0.34, 0.16],
  [0.44, 0.04],
  [0.465, -0.015],
  [0.39, -0.03],
  [0.1, -0.02],
  [0.001, -0.02],
] as const;

export const drum: PlantKind = {
  build(p, rng) {
    const H = 1.0;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.02;
    const a0 = rng() * Math.PI * 2;
    for (const [i, df] of DEFS.entries()) {
      const a = a0 + i * 2.3;
      const ox = Math.cos(a) * df.d;
      const oz = Math.sin(a) * df.d;
      const s = df.s * (0.9 + rng() * 0.2);
      const h = df.h * (0.9 + rng() * 0.2);
      const late = df.late;
      const stemG = new LatheGeometry(
        [
          new Vector2(0.14 * s, 0),
          new Vector2(0.115 * s, 0.05),
          new Vector2(0.085 * s, h * 0.6),
          new Vector2(0.095 * s, h + 0.02),
        ],
        14,
      ).translate(ox, 0, oz);
      const stemM = plantMat(p, {
        color: 0x8f_84_6d,
        top: 0xe2_d6_bb,
        emissive: 0xff_c0_8a,
        glow: 0.06,
        late,
        swayMul: 0.5,
      });
      p.group.add(new Mesh(stemG, stemM.material));
      const off = new Vector3(ox, h, oz);
      const capG = new LatheGeometry(
        CAP_PROFILE.map(([x, y]) => new Vector2(x, y).multiplyScalar(s)),
        28,
      );
      const capM = plantMat(p, {
        color: 0x9a_4a_2e,
        top: 0xf0_a0_70,
        emissive: 0xff_8f_55,
        glow: 0.12,
        late,
        off,
        swayMul: 0.5,
      });
      const cap = new Mesh(capG, capM.material);
      cap.position.copy(off);
      const gillM = plantMat(p, {
        color: 0xff_d0_a0,
        emissive: 0xff_b4_7a,
        glow: 0.8,
        late,
        off,
        swayMul: 0.5,
      });
      const gillG = new CircleGeometry(0.38 * s, 28)
        .rotateX(Math.PI / 2)
        .translate(0, -0.026 * s, 0);
      cap.add(new Mesh(gillG, gillM.material));
      const spotM = plantMat(p, {
        color: 0xff_f0_dc,
        emissive: 0xff_e2_c0,
        glow: 0.55,
        late,
        off,
        swayMul: 0.5,
      });
      for (let k = 0; k < 6; k++) {
        const th = rng() * Math.PI * 2;
        const rr = (0.1 + rng() * 0.22) * s;
        const y = (0.27 - (rr / s) * (rr / s) * 0.8) * s;
        const spotG = new SphereGeometry(0.028 * s + 0.01, 8, 6)
          .scale(1, 0.5, 1)
          .translate(Math.cos(th) * rr, y, Math.sin(th) * rr);
        cap.add(new Mesh(spotG, spotM.material));
      }
      p.group.add(cap);
      p.caps.push({ mesh: cap, mats: [capM, gillM, spotM], late, pulse: 0, vel: 0, sq: 0 });
    }
    groundGlow(p, 0xff_9d_63, 0.8);
  },

  onNote(p, { idx, vel, late }) {
    const cs = p.caps.filter((c) => !c.late || late);
    const c = must(cs[idx % cs.length]);
    c.vel -= 3.2 * vel;
    c.pulse = 1;
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    for (const c of p.caps) {
      c.vel += (-c.sq * 70 - c.vel * 7) * dt;
      c.sq += c.vel * dt;
      c.pulse *= Math.exp(-dt * 4);
      c.mesh.scale.set(1 - c.sq * 0.5, 1 + c.sq, 1 - c.sq * 0.5);
      for (const m of c.mats) {
        m.uPulse.value = c.pulse * (m === c.mats[0] ? 0.22 : 0.8) + twinkle * 0.4;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
    }
  },

  reseed(p) {
    for (const c of p.caps) {
      c.vel -= 2;
      c.pulse = 1;
    }
  },
};
