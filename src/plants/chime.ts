/** Glass chime: a slender crook holding a bar of hanging glass rods that swing, ring and throw prism light. */
import { CylinderGeometry, Mesh, OctahedronGeometry, SphereGeometry, Vector3 } from 'three';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** The colours a ringing rod scatters, like light through a prism. */
const PRISM = [0xff_b8_e0, 0xa8_f0_ff, 0xff_f0_a8, 0xc8_b8_ff] as const;
const RODS = 5;
const THREAD = 0.1;

export const chime: PlantKind = {
  build(p, rng) {
    const H = 1.8 + rng() * 0.35;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.05;
    const half = 0.4 + rng() * 0.1;
    const lean = (rng() - 0.5) * 0.12;
    const stem = [
      new Vector3(0, 0, 0),
      new Vector3(0.04, H * 0.35, lean),
      new Vector3(-0.03, H * 0.75, lean * 0.5),
      new Vector3(0, H, 0),
    ];
    const stemM = plantMat(p, {
      color: 0x3a_55_66,
      top: 0x9f_c8_d8,
      emissive: 0xa8_e8_ff,
      glow: 0.05,
    });
    p.group.add(new Mesh(taperTube(stem, 0.03, 24, 5, 0.55).geo, stemM.material));
    const barY = (x: number): number => H + 0.05 * (1 - (x / half) * (x / half));
    const bar = [-1, -0.5, 0, 0.5, 1].map((f) => new Vector3(f * half, barY(f * half), 0));
    p.group.add(new Mesh(taperTube(bar, 0.02, 20, 5, 1).geo, stemM.material));
    const knobM = plantMat(p, { color: 0xe8_fb_ff, emissive: 0xbf_ef_ff, glow: 0.8 });
    for (const x of [-half, half]) {
      const knob = new SphereGeometry(0.035, 10, 8).translate(x, barY(x), 0);
      p.group.add(new Mesh(knob, knobM.material));
    }
    for (let i = 0; i < RODS; i++) {
      const late = i === 1 || i === 3;
      const x = ((i / (RODS - 1)) * 2 - 1) * half * 0.85;
      const len = 0.32 + rng() * 0.28;
      const off = new Vector3(x, barY(x), 0);
      const rodM = plantMat(p, {
        color: 0x7f_b8_cc,
        top: 0xe0_f8_ff,
        emissive: 0xa8_e8_ff,
        glow: 0.3,
        late,
        off,
      });
      const gemM = plantMat(p, {
        color: 0xf0_e8_ff,
        emissive: must(PRISM[i % PRISM.length]),
        glow: 0.7,
        late,
        off,
      });
      const rodG = new CylinderGeometry(0.024, 0.02, len, 6).translate(0, -THREAD - len / 2, 0);
      const rod = new Mesh(rodG, rodM.material);
      rod.position.copy(off);
      const threadG = new CylinderGeometry(0.004, 0.004, THREAD, 3).translate(0, -THREAD / 2, 0);
      rod.add(new Mesh(threadG, rodM.material));
      const gemG = new OctahedronGeometry(0.045, 0)
        .scale(1, 1.6, 1)
        .translate(0, -THREAD - len - 0.05, 0);
      rod.add(new Mesh(gemG, gemM.material));
      p.group.add(rod);
      p.caps.push({ mesh: rod, mats: [rodM, gemM], late, pulse: 0, vel: 0, sq: 0 });
    }
    groundGlow(p, 0xa8_e8_ff, 0.6);
  },

  onNote(p, { idx, vel, late, burst }) {
    const cs = p.caps.filter((c) => !c.late || late);
    const k = idx % cs.length;
    const c = must(cs[k]);
    c.vel += (1.6 + vel * 1.6) * (idx % 2 === 0 ? 1 : -1);
    c.pulse = 1;
    for (const n of [cs[k - 1], cs[k + 1]]) {
      if (n) {
        n.vel += c.vel * 0.25;
        n.pulse = Math.max(n.pulse, 0.3);
      }
    }
    const tip = c.mesh.localToWorld(new Vector3(0, -0.5, 0));
    burst.spawn(tip, PRISM[idx % PRISM.length] ?? PRISM[0], 3 + Math.round(vel * 4), 0.45, 0.1);
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    for (const c of p.caps) {
      c.vel += (-c.sq * 16 - c.vel * 1.4) * dt;
      c.sq += c.vel * dt;
      c.pulse *= Math.exp(-dt * 1.7);
      c.mesh.rotation.z = c.sq * 0.45;
      c.mesh.rotation.x = c.sq * 0.12;
      for (const m of c.mats) {
        m.uPulse.value = c.pulse * (m === c.mats[0] ? 0.8 : 1.5) + twinkle;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
    }
  },

  reseed(p) {
    for (const c of p.caps) {
      c.vel += 1.2;
      c.pulse = 1;
    }
  },
};
