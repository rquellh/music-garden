/** Wind lily: tall slender stems with nodding trumpets that sway on each note and breathe light on long ones. */
import { LatheGeometry, Mesh, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** A trumpet along +y, its mouth flaring toward -y. */
const TRUMPET = [
  [0.012, 0.02],
  [0.03, -0.04],
  [0.05, -0.14],
  [0.09, -0.24],
  [0.16, -0.31],
  [0.18, -0.29],
] as const;

const DOWN = new Vector3(0, -1, 0);

export const lily: PlantKind = {
  build(p, rng) {
    const H = 2.0 + rng() * 0.4;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.11;
    const stem = { color: 0x2f_5a_4c, top: 0x9a_c8_b0, emissive: 0xc8_f0_ff, glow: 0.04 };
    const leafM = plantMat(p, { ...stem, top: 0x6a_a0_80 });
    const a0 = rng() * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const a = a0 + k * 1.6 + rng() * 0.4;
      const len = 0.45 + rng() * 0.3;
      const g = new SphereGeometry(0.5, 8, 6)
        .scale(0.06, len, 0.015)
        .translate(0, len * 0.45, 0)
        .rotateZ(0.35 + rng() * 0.3)
        .rotateY(-a);
      p.group.add(new Mesh(g, leafM.material));
    }
    const n = 3;
    for (let i = 0; i < n; i++) {
      const late = i === 2;
      const a = a0 + 0.8 + i * 2.1 + rng() * 0.5;
      const h = H * (i === 0 ? 1 : 0.78 + rng() * 0.14);
      const lean = 0.18 + rng() * 0.22;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const top = new Vector3(cx * lean, h, cz * lean);
      const pts = [
        new Vector3(cx * 0.03, 0, cz * 0.03),
        new Vector3(cx * lean * 0.15, h * 0.45, cz * lean * 0.15),
        new Vector3(cx * lean * 0.6, h * 0.85, cz * lean * 0.6),
        top,
        new Vector3(cx * (lean + 0.1), h - 0.06, cz * (lean + 0.1)),
      ];
      const stemM = plantMat(p, { ...stem, late });
      p.group.add(new Mesh(taperTube(pts, 0.02, 28, 5, 0.6).geo, stemM.material));
      const off = new Vector3(cx * (lean + 0.12), h - 0.08, cz * (lean + 0.12));
      const facing = new Vector3(cx * 0.85, -0.55, cz * 0.85).normalize();
      const q = new Quaternion().setFromUnitVectors(DOWN, facing);
      const trumpetM = plantMat(p, {
        color: 0x5a_6a_88,
        top: 0xb0_b8_d4,
        emissive: 0xc0_d4_ff,
        glow: 0.14,
        late,
        off,
      });
      const trumpet = new Mesh(
        new LatheGeometry(
          TRUMPET.map(([x, y]) => new Vector2(x, y)),
          18,
        ),
        trumpetM.material,
      );
      trumpet.position.copy(off);
      trumpet.quaternion.copy(q);
      const stamenM = plantMat(p, {
        color: 0xff_ec_b8,
        emissive: 0xff_d8_8a,
        glow: 0.9,
        late,
        off,
      });
      const stamen = new Mesh(
        new SphereGeometry(0.03, 8, 6).scale(1, 1.8, 1).translate(0, -0.12, 0),
        stamenM.material,
      );
      stamen.position.copy(off);
      stamen.quaternion.copy(q);
      p.group.add(trumpet, stamen);
      p.heads.push({ late, mats: [trumpetM, stamenM], meshes: [trumpet, stamen], pulse: 0 });
    }
    groundGlow(p, 0xd0_e0_ff, 0.6, 0.12);
  },

  onNote(p, { idx, vel, dur, late }) {
    const hs = p.heads.filter((h) => !h.late || late);
    must(hs[idx % hs.length]).pulse = Math.max(0.4, vel);
    p.bendV += (0.35 + vel * 0.4) * (idx % 2 === 0 ? 1 : -1);
    const hold = dur ?? 0;
    if (hold > 0.4) {
      p.breathTarget = 1;
      p.breathUntil = performance.now() + Math.min(3000, hold * 1000 * 0.8);
    }
  },

  animate(p, dt, { t, idle, glowBoost, twinkle }) {
    if (performance.now() > p.breathUntil) {
      p.breathTarget = 0;
    }
    const rate = p.breathTarget > p.breath ? 1.2 : 0.5;
    p.breath += (p.breathTarget - p.breath) * (1 - Math.exp(-dt * rate));
    const b = p.U.uBend;
    p.bendV += (-b.value * 9 - p.bendV * 1.8) * dt;
    b.value += p.bendV * dt;
    const idleBreath = idle ? 0.1 + 0.1 * Math.sin(t * 0.5 + p.U.uPhase.value) : 0;
    glowFrame(p, glowBoost, p.breath * 0.25);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 2.2);
      const glow = h.pulse * 0.6 + (p.breath + idleBreath) * 0.45 + twinkle;
      for (const m of h.mats) {
        m.uPulse.value = glow;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
      const sc = 1 + p.breath * 0.1 + h.pulse * 0.08;
      for (const m of h.meshes) {
        m.scale.setScalar(sc);
      }
    }
  },

  reseed(p) {
    p.bendV += 1;
    for (const h of p.heads) {
      h.pulse = 1;
    }
  },
};
