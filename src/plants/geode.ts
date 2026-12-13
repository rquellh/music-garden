/** Geode hum: a cracked stone, split open, with crystals inside that glow and breathe slowly with each chord. */
import { Mesh, OctahedronGeometry, SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { Rng } from '../math.ts';
import { hash3 } from '../math.ts';
import { must } from '../must.ts';
import type { PlantBody } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** Half of a rough stone shell, open at the top, `r` across, tilted away from the crack. */
function shellHalf(r: number, phi0: number, seed: number): BufferGeometry {
  const g = new SphereGeometry(r, 7, 5, phi0, Math.PI - 0.4, 0.5, Math.PI * 0.62).toNonIndexed();
  const pa = must(g.attributes.position);
  const v = new Vector3();
  for (let k = 0; k < pa.count; k++) {
    v.fromBufferAttribute(pa, k);
    const j = 1 + (hash3(v.x * 5 + seed, v.y * 5, v.z * 5) - 0.5) * 0.22;
    pa.setXYZ(k, v.x * j, v.y * 0.8 * j, v.z * j);
  }
  g.computeVertexNormals();
  const mid = phi0 + (Math.PI - 0.4) / 2;
  return g.rotateY(-mid).rotateZ(0.26).rotateY(mid);
}

interface Stone {
  late: boolean;
  r: number;
  x: number;
  z: number;
  crystals: number;
}

function stone(p: PlantBody, rng: Rng, { late, r, x, z, crystals }: Stone): void {
  const rockM = plantMat(p, {
    color: 0x2a_2a_30,
    top: 0x6e_6a_72,
    emissive: 0x6f_5f_a0,
    glow: 0.02,
    late,
    swayMul: 0,
  });
  const seed = rng() * 10;
  const a0 = rng() * Math.PI * 2;
  for (const phi of [a0, a0 + Math.PI]) {
    const half = shellHalf(r, phi, seed).translate(x, r * 0.42, z);
    p.group.add(new Mesh(half, rockM.material));
  }
  const crystalM = plantMat(p, {
    color: 0xb8_a8_f0,
    top: 0xf4_ec_ff,
    emissive: 0xa8_8c_ff,
    glow: 0.55,
    late,
    swayMul: 0,
  });
  for (let i = 0; i < crystals; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * r * 0.5;
    const s = r * (0.35 + rng() * 0.35) * (i === 0 ? 1.3 : 1);
    const g = new OctahedronGeometry(0.5, 0)
      .scale(s * 0.45, s * 1.4, s * 0.45)
      .rotateX((rng() - 0.5) * 0.8)
      .rotateZ((rng() - 0.5) * 0.8)
      .translate(x + Math.cos(a) * d, r * 0.45 + s * 0.25, z + Math.sin(a) * d);
    p.group.add(new Mesh(g, crystalM.material));
  }
  const coreM = plantMat(p, {
    color: 0xf0_e8_ff,
    emissive: 0xc8_b0_ff,
    glow: 0.9,
    late,
    swayMul: 0,
  });
  const core = new SphereGeometry(r * 0.22, 10, 8).translate(x, r * 0.35, z);
  p.group.add(new Mesh(core, coreM.material));
  p.heads.push({ late, mats: [crystalM, coreM, rockM], meshes: [], pulse: 0 });
}

export const geode: PlantKind = {
  build(p, rng) {
    p.U.uHeight.value = 0.75;
    p.U.uSway.value = 0;
    stone(p, rng, { late: false, r: 0.46 + rng() * 0.08, x: 0, z: 0, crystals: 6 });
    const a = rng() * Math.PI * 2;
    for (const [k, da] of [0, 2.1].entries()) {
      const d = 0.55 + rng() * 0.12;
      stone(p, rng, {
        late: true,
        r: 0.18 + rng() * 0.06,
        x: Math.cos(a + da) * d,
        z: Math.sin(a + da) * d,
        crystals: 3 - k,
      });
    }
    groundGlow(p, 0xa8_8c_ff, 0.9, 0.2);
  },

  onNote(p, { idx, vel, dur, late }) {
    const hs = p.heads.filter((h) => !h.late || late);
    const h = must(hs[idx % hs.length]);
    h.pulse = Math.max(h.pulse, 0.5 + vel * 0.5);
    p.breathTarget = 1;
    p.breathUntil = performance.now() + Math.min(3200, (dur ?? 2) * 1000 * 0.6);
  },

  animate(p, dt, { t, idle, glowBoost }) {
    if (performance.now() > p.breathUntil) {
      p.breathTarget = 0;
    }
    const rate = p.breathTarget > p.breath ? 0.55 : 0.3;
    p.breath += (p.breathTarget - p.breath) * (1 - Math.exp(-dt * rate));
    const idleGlow = idle ? 0.18 + 0.18 * Math.sin(t * 0.45 + p.U.uPhase.value) : 0;
    glowFrame(p, glowBoost, p.breath * 0.35);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 0.8);
      const glow = p.breath * 0.55 + h.pulse * 0.5 + idleGlow;
      for (const [i, m] of h.mats.entries()) {
        m.uPulse.value = glow * (i === 2 ? 0.1 : 1);
        m.uGlow.value = m.baseGlow * glowBoost;
      }
    }
  },

  reseed(p) {
    p.breathTarget = 1;
    p.breathUntil = performance.now() + 1000;
  },
};
