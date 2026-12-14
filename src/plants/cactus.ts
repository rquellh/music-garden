/** Moon cactus: a tall ribbed cactus with an arm or two, and glowing buds that open into flowers on its notes. */
import { Group, LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3 } from 'three';
import { clamp01, easeOutCubic } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantBody, PlantMat } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

const RIBS = 8;
const PETALS = 7;

/** Pushes a lathe's surface out along ribs. */
function ribbed<T extends LatheGeometry>(g: T, depth: number): T {
  const pa = must(g.attributes.position);
  for (let k = 0; k < pa.count; k++) {
    const x = pa.getX(k);
    const z = pa.getZ(k);
    const rib = 1 + depth * (Math.pow(Math.abs(Math.cos(Math.atan2(z, x) * (RIBS / 2))), 3) - 0.4);
    pa.setXYZ(k, x * rib, pa.getY(k), z * rib);
  }
  g.computeVertexNormals();
  return g;
}

interface Bud {
  at: Vector3;
  late: boolean;
}

const PETAL = { color: 0xd8_6a_a8, top: 0xff_e0_f0, emissive: 0xff_8f_c8, glow: 0.3 };

/** A bud of petals; they open as the head's pulse rises. */
function bud(p: PlantBody, { at, late }: Bud): void {
  const petalM = plantMat(p, { ...PETAL, late, off: at, swayMul: 0.4 });
  const heartM = plantMat(p, {
    color: 0xff_f0_c8,
    emissive: 0xff_d8_90,
    glow: 0.85,
    late,
    off: at,
    swayMul: 0.4,
  });
  const flower = new Group();
  flower.position.copy(at);
  const petalG = new SphereGeometry(0.05, 8, 6).scale(0.8, 2.4, 0.35).translate(0, 0.1, 0);
  const petals: Array<Mesh> = [];
  for (let k = 0; k < PETALS; k++) {
    const m = new Mesh(petalG, petalM.material);
    m.rotation.order = 'YXZ';
    m.rotation.y = (k / PETALS) * Math.PI * 2;
    m.rotation.x = 0.15;
    flower.add(m);
    petals.push(m);
  }
  flower.add(new Mesh(new SphereGeometry(0.04, 10, 8).translate(0, 0.05, 0), heartM.material));
  p.group.add(flower);
  const mats: Array<PlantMat> = [petalM, heartM];
  p.heads.push({ late, mats, meshes: petals, pulse: 0 });
}

export const cactus: PlantKind = {
  build(p, rng) {
    const H = 1.35 + rng() * 0.45;
    p.U.uHeight.value = H + 0.2;
    p.U.uSway.value = 0.012;
    const body = { color: 0x24_48_3c, top: 0x6f_a0_84, emissive: 0xa8_f0_d0, glow: 0.04 };
    const trunkM = plantMat(p, { ...body, swayMul: 0.5 });
    const r = 0.16 + rng() * 0.03;
    const profile = [
      new Vector2(r * 1.05, 0),
      new Vector2(r, H * 0.3),
      new Vector2(r * 0.94, H * 0.75),
      new Vector2(r * 0.8, H * 0.93),
      new Vector2(r * 0.45, H * 0.99),
      new Vector2(0.001, H),
    ];
    p.group.add(new Mesh(ribbed(new LatheGeometry(profile, 32), 0.22), trunkM.material));
    const buds: Array<Bud> = [{ at: new Vector3(0, H - 0.02, 0), late: false }];
    const a0 = rng() * Math.PI * 2;
    for (let i = 0; i < 2; i++) {
      const late = i === 1;
      const a = a0 + i * (2.4 + rng() * 0.8);
      const h0 = H * (0.3 + rng() * 0.2);
      const out = 0.28 + rng() * 0.08;
      const up = H * (0.25 + rng() * 0.2);
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const pts = [
        new Vector3(cx * r * 0.5, h0, cz * r * 0.5),
        new Vector3(cx * out * 0.8, h0 + 0.02, cz * out * 0.8),
        new Vector3(cx * out, h0 + 0.12, cz * out),
        new Vector3(cx * out, h0 + up, cz * out),
      ];
      const armM = plantMat(p, { ...body, late, swayMul: 0.5 });
      p.group.add(new Mesh(taperTube(pts, r * 0.58, 24, 10, 0.82).geo, armM.material));
      const tipAt = new Vector3(cx * out, h0 + up, cz * out);
      const capG = new SphereGeometry(r * 0.58 * 0.82, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      p.group.add(new Mesh(capG.translate(tipAt.x, tipAt.y, tipAt.z), armM.material));
      buds.push({ at: tipAt.clone().setY(tipAt.y + 0.04), late });
    }
    const areoleM = plantMat(p, {
      color: 0xf0_f0_e0,
      emissive: 0xe8_ff_f0,
      glow: 0.5,
      swayMul: 0.5,
    });
    for (let k = 0; k < 14; k++) {
      const a = (Math.floor(rng() * RIBS) / RIBS) * Math.PI * 2;
      const y = H * (0.12 + rng() * 0.78);
      const rr = r * 1.13;
      const g = new SphereGeometry(0.012, 6, 4).translate(Math.cos(a) * rr, y, Math.sin(a) * rr);
      p.group.add(new Mesh(g, areoleM.material));
    }
    for (const b of buds) {
      bud(p, b);
    }
    groundGlow(p, 0xff_8f_c8, 0.6, 0.12);
  },

  onNote(p, { idx, vel, dur, late, burst }) {
    const hs = p.heads.filter((h) => !h.late || late);
    const h = must(hs[idx % hs.length]);
    const was = h.pulse;
    h.pulse = Math.min(1, Math.max(h.pulse, 0.55 + vel * 0.45) + (dur ?? 0) * 0.1);
    if (was < 0.3) {
      const at = must(h.meshes[0]).getWorldPosition(new Vector3());
      burst.spawn(at, 0xff_b8_e0, 3 + Math.round(vel * 3), 0.3, 0.3);
    }
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 0.7);
      const open = easeOutCubic(clamp01(h.pulse * 1.3));
      for (const m of h.meshes) {
        m.rotation.x = 0.15 + open * 1.15;
      }
      for (const m of h.mats) {
        m.uPulse.value = h.pulse * 0.9 + twinkle;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
    }
  },

  reseed(p) {
    for (const h of p.heads) {
      h.pulse = 0.8;
    }
  },
};
