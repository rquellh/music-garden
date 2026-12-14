/** Glass chime: a bent piece of driftwood on a crystal-studded stone, hung with glass prisms that swing, ring and glow. */
import {
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Matrix4,
  Mesh,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from '../math.ts';
import { hash3, lerp } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** The colours a ringing rod scatters, like light through a prism. */
const PRISM = [0xff_b8_e0, 0xa8_f0_ff, 0xff_f0_a8, 0xc8_b8_ff] as const;
/** The plant's glow, the colour the seed tray shows. */
const GLOW = 0xb8_f0_ff;
const RODS = 6;
const UP = new Vector3(0, 1, 0);

/** Merges parts into one geometry with flat normals, for facets. */
function faceted(parts: Array<BufferGeometry>): BufferGeometry {
  const g = must(mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))));
  g.computeVertexNormals();
  return g;
}

/** A glass rod hanging from (0, 0, 0): a fine thread, a bead, a hexagonal prism and a cut point. Returns its tip y. */
function rodGeometry(len: number, r: number, thread: number, twist: number): BufferGeometry {
  const top = -thread;
  const tipLen = r * 3.2;
  const parts = [
    new CylinderGeometry(0.007, 0.007, thread, 3, 1, true).translate(0, -thread / 2, 0),
    new OctahedronGeometry(r * 0.75, 0).scale(1, 1.3, 1).translate(0, top, 0),
    new ConeGeometry(r, r * 0.9, 6, 1, true)
      .rotateX(Math.PI)
      .translate(0, top - r * 0.45 - 0.01, 0),
    new CylinderGeometry(r, r, len, 6, 1, true).translate(0, top - r * 0.9 - 0.01 - len / 2, 0),
    new ConeGeometry(r, tipLen, 6, 1, true)
      .rotateX(Math.PI)
      .translate(0, top - r * 0.9 - 0.01 - len - tipLen / 2, 0),
  ];
  return faceted(parts).rotateY(twist);
}

/** A hexagonal crystal point standing on `base`, leaning along `dir`. */
function point(base: Vector3, dir: Vector3, len: number, r: number): BufferGeometry {
  const tip = r * 2.2;
  const g = faceted([
    new CylinderGeometry(r, r * 1.1, len, 6, 1, true).translate(0, len / 2, 0),
    new ConeGeometry(r, tip, 6, 1, true).translate(0, len + tip / 2, 0),
  ]);
  const q = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return g.applyMatrix4(new Matrix4().compose(base, q, new Vector3(1, 1, 1)));
}

/** A rough low stone, `r` across. */
function stoneGeometry(r: number, seed: number): BufferGeometry {
  const g = new DodecahedronGeometry(r, 0);
  const pa = must(g.attributes.position);
  const v = new Vector3();
  for (let k = 0; k < pa.count; k++) {
    v.fromBufferAttribute(pa, k);
    const j = 0.85 + hash3(v.x * 7 + seed, v.y * 7, v.z * 7) * 0.3;
    pa.setXYZ(k, v.x * j * 1.2, v.y * j * 0.55, v.z * j);
  }
  g.computeVertexNormals();
  return g;
}

/** The bent wood and the points along its arm where the rods hang. */
interface Wood {
  geo: BufferGeometry;
  arm: Array<Vector3>;
}

function driftwood(rng: Rng, H: number, side: number): Wood {
  const s = side;
  const z = (rng() - 0.5) * 0.12;
  const trunk = [
    new Vector3(-0.3 * s, 0.02, 0),
    new Vector3(-0.34 * s, H * 0.3, z),
    new Vector3(-0.28 * s, H * 0.62, z * 0.5),
    new Vector3(-0.12 * s, H * 0.88, -z * 0.3),
    new Vector3(0.14 * s, H * 0.97, -z * 0.6),
    new Vector3(0.44 * s, H * 0.95, -z),
    new Vector3(0.7 * s, H * 0.88, -z * 0.6),
    new Vector3(0.84 * s, H * 0.8, 0),
  ];
  const main = taperTube(trunk, 0.05, 44, 6, 0.3);
  // Knobbly: swell and pinch the wood a little along its length.
  const pa = must(main.geo.attributes.position);
  const v = new Vector3();
  const seed = rng() * 9;
  for (let k = 0; k < pa.count; k++) {
    v.fromBufferAttribute(pa, k);
    const j = 1 + (hash3(v.x * 6 + seed, v.y * 6, v.z * 6) - 0.5) * 0.15;
    pa.setXYZ(k, v.x * j, v.y, v.z * j);
  }
  // A short twig off the bend, and a stub lower down.
  const fork = main.curve.getPointAt(0.52);
  const twig = taperTube(
    [
      fork,
      fork.clone().add(new Vector3(0.05 * s, 0.14, 0.08)),
      fork.clone().add(new Vector3(0.02 * s, 0.26, 0.14)),
    ],
    0.022,
    10,
    5,
    0.25,
  ).geo;
  const low = main.curve.getPointAt(0.2);
  const stub = taperTube(
    [
      low,
      low.clone().add(new Vector3(-0.09 * s, 0.07, -0.05)),
      low.clone().add(new Vector3(-0.14 * s, 0.07, -0.08)),
    ],
    0.024,
    6,
    5,
    0.4,
  ).geo;
  const geo = faceted([main.geo, twig, stub]);
  const arm: Array<Vector3> = [];
  for (let i = 0; i < RODS; i++) {
    arm.push(main.curve.getPointAt(lerp(0.42, 0.97, i / (RODS - 1))));
  }
  return { geo, arm };
}

export const chime: PlantKind = {
  build(p, rng) {
    const H = 1.8 + rng() * 0.35;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.05;
    const side = rng() < 0.5 ? -1 : 1;
    const wood = driftwood(rng, H, side);
    const woodM = plantMat(p, {
      color: 0x4a_52_5c,
      top: 0xb4_be_c4,
      emissive: GLOW,
      glow: 0.03,
      sheen: 0.2,
      translucency: 0,
      flat: true,
    });
    p.group.add(new Mesh(wood.geo, woodM.material));

    // The stone it is wedged in, with crystal points at its foot and one at the end of the wood.
    const stoneM = plantMat(p, {
      color: 0x1e_22_2c,
      top: 0x4a_52_60,
      emissive: GLOW,
      glow: 0.01,
      sheen: 0.15,
      translucency: 0,
      flat: true,
      swayMul: 0,
    });
    const foot = new Vector3(-0.3 * side, 0, 0);
    p.group.add(
      new Mesh(
        faceted([
          stoneGeometry(0.22, rng() * 9).translate(foot.x, 0.04, foot.z),
          stoneGeometry(0.1, rng() * 9).translate(foot.x + 0.22 * side, 0.02, 0.12),
        ]),
        stoneM.material,
      ),
    );
    const points: Array<BufferGeometry> = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rng() * 0.8;
      const out = new Vector3(Math.cos(a), 0, Math.sin(a));
      const base = foot
        .clone()
        .addScaledVector(out, 0.12 + rng() * 0.06)
        .setY(0.05);
      const dir = out
        .clone()
        .multiplyScalar(0.5 + rng() * 0.4)
        .add(UP);
      points.push(point(base, dir, 0.06 + rng() * 0.14, 0.022 + rng() * 0.016));
    }
    const end = must(wood.arm.at(-1));
    points.push(point(end, new Vector3(side * 0.6, -1, 0), 0.04, 0.03));
    const crystalM = plantMat(p, {
      color: 0x3a_6e_88,
      top: 0xa8_e0_f0,
      emissive: GLOW,
      glow: 0.16,
      sheen: 1,
      translucency: 0.8,
      flat: true,
    });
    p.group.add(new Mesh(faceted(points), crystalM.material));

    for (let i = 0; i < RODS; i++) {
      const late = i === 1 || i === 4;
      const at = must(wood.arm[i]);
      const off = at.clone().add(new Vector3(0, -0.035, 0));
      const middle = 1 - Math.abs(i / (RODS - 1) - 0.4);
      const len = 0.14 + middle * 0.22 + rng() * 0.18;
      const thread = 0.06 + rng() * 0.12;
      const geo = rodGeometry(len, 0.026 + rng() * 0.01, thread, rng() * Math.PI);
      geo.computeBoundingBox();
      const rodM = plantMat(p, {
        color: 0x4a_88_a8,
        top: 0xb8_e8_f8,
        emissive: GLOW,
        glow: 0.2,
        sheen: 1.1,
        translucency: 0.9,
        flat: true,
        late,
        off,
      });
      const rod = new Mesh(geo, rodM.material);
      rod.position.copy(off);
      p.group.add(rod);
      p.caps.push({ mesh: rod, mats: [rodM], late, pulse: 0, vel: 0, sq: 0 });
    }
    groundGlow(p, GLOW, 0.75);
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
    const tipY = c.mesh.geometry.boundingBox?.min.y ?? -0.5;
    const tip = c.mesh.localToWorld(new Vector3(0, tipY, 0));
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
        m.uPulse.value = c.pulse * 1.2 + twinkle;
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
