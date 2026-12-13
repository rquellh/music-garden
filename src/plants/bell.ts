/** Bell flower: three stems, each with a glowing bell that swells when it rings. */
import { LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3 } from 'three';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

export const bell: PlantKind = {
  build(p, rng) {
    const H = 1.75 + rng() * 0.45;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.07;
    const n = 3;
    const a0 = rng() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const late = i === 2;
      const a = a0 + i * 2.2 + rng() * 0.5;
      const r = 0.18 + rng() * 0.3;
      const h = H * (i === 0 ? 1 : 0.72 + rng() * 0.2);
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      const pts = [
        new Vector3(0, 0, 0),
        new Vector3(tx * 0.15 + (rng() - 0.5) * 0.1, h * 0.35, tz * 0.15),
        new Vector3(tx * 0.65, h * 0.75, tz * 0.65 + (rng() - 0.5) * 0.1),
        new Vector3(tx * 1.05, h * 0.98, tz * 1.05),
        new Vector3(tx * 1.2, h * 0.93, tz * 1.2),
      ];
      const { geo } = taperTube(pts, 0.032, 26, 5, 0.5);
      const stemM = plantMat(p, {
        color: 0x24_50_2f,
        top: 0x7a_a8_5a,
        emissive: 0xff_c4_6b,
        glow: 0.03,
        late,
      });
      p.group.add(new Mesh(geo, stemM.material));
      const off = new Vector3(tx * 1.22, h * 0.9, tz * 1.22);
      const bellG = new LatheGeometry(
        [
          new Vector2(0.001, 0.1),
          new Vector2(0.06, 0.095),
          new Vector2(0.1, 0.05),
          new Vector2(0.115, -0.02),
          new Vector2(0.15, -0.085),
          new Vector2(0.135, -0.095),
        ],
        16,
      );
      const bellM = plantMat(p, {
        color: 0xc9_8a_52,
        top: 0xff_d9_a0,
        emissive: 0xff_b4_5c,
        glow: 0.28,
        late,
        off,
        swayMul: 1,
      });
      const bellMesh = new Mesh(bellG, bellM.material);
      bellMesh.position.copy(off);
      const bulbM = plantMat(p, {
        color: 0xff_e6_b8,
        emissive: 0xff_d2_7a,
        glow: 0.95,
        late,
        off,
        swayMul: 1,
      });
      const bulb = new Mesh(
        new SphereGeometry(0.068, 14, 10).translate(0, -0.035, 0),
        bulbM.material,
      );
      bulb.position.copy(off);
      p.group.add(bellMesh, bulb);
      p.heads.push({ late, mats: [bellM, bulbM], meshes: [bellMesh, bulb], pulse: 0 });
    }
    groundGlow(p, 0xff_c4_6b, 0.7);
  },

  onNote(p, { idx, late }) {
    const hs = p.heads.filter((h) => !h.late || late);
    must(hs[idx % hs.length]).pulse = 1;
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 2.6);
      for (const m of h.mats) {
        m.uPulse.value = h.pulse + twinkle;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
      const sc = 1 + h.pulse * 0.28;
      for (const m of h.meshes) {
        m.scale.setScalar(sc);
      }
    }
  },

  reseed(p) {
    for (const h of p.heads) {
      h.pulse = 1;
    }
  },
};
