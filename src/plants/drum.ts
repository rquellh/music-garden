/** Root drum: a cluster of spotted mushrooms with glowing gills, whose caps squash and glow when struck. */
import {
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from '../math.ts';
import { lerp } from '../math.ts';
import { must } from '../must.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** The mushrooms of a cluster, biggest first: size, stem height, distance out, and how young (domed) the cap is. */
const DEFS = [
  { s: 1, h: 0.6, d: 0.04, late: false, dome: 0.1 },
  { s: 0.6, h: 0.36, d: 0.42, late: false, dome: 0.5 },
  { s: 0.46, h: 0.25, d: 0.4, late: true, dome: 0.85 },
  { s: 0.32, h: 0.15, d: 0.36, late: true, dome: 1 },
];

/** Cap outlines (radius, height) for a spread cap and a young domed one, top to rim to underside. */
const FLAT = [
  [0.001, 0.25],
  [0.17, 0.235],
  [0.32, 0.17],
  [0.43, 0.07],
  [0.47, 0.005],
  [0.45, -0.03],
  [0.36, -0.04],
  [0.12, -0.01],
  [0.001, -0.005],
] as const;
const DOME = [
  [0.001, 0.36],
  [0.15, 0.34],
  [0.28, 0.26],
  [0.37, 0.13],
  [0.395, 0.02],
  [0.37, -0.025],
  [0.31, -0.035],
  [0.11, -0.01],
  [0.001, -0.005],
] as const;

/** Joins parts that share a material into one geometry, keeping only what the plant shader reads. */
function merged(parts: Array<BufferGeometry>): BufferGeometry {
  return must(
    mergeGeometries(
      parts.map((g) => {
        const n = g.index ? g.toNonIndexed() : g;
        n.deleteAttribute('uv');
        return n;
      }),
    ),
  );
}

/** The cap's outline for this mushroom, scaled by `s`. */
function outline(dome: number, s: number): Array<Vector2> {
  return FLAT.map(([x, y], i) => {
    const [dx, dy] = must(DOME[i]);
    return new Vector2(lerp(x, dx, dome) * s, lerp(y, dy, dome) * s);
  });
}

/** A point on the cap's top: its height, and how steeply it falls away outwards. */
interface CapPoint {
  y: number;
  slope: number;
}

/** Height and slope of the cap's top at radius `r`, read off its outline. */
function capTop(pts: Array<Vector2>, r: number): CapPoint {
  for (let i = 0; i < 4; i++) {
    const a = must(pts[i]);
    const b = must(pts[i + 1]);
    if (r <= b.x) {
      const k = (r - a.x) / (b.x - a.x);
      return { y: lerp(a.y, b.y, k), slope: (b.y - a.y) / (b.x - a.x) };
    }
  }
  const last = must(pts[4]);
  return { y: last.y, slope: -2 };
}

/** Thin radial gills hanging under the cap, from the stem out to near the rim. */
function gills(rIn: number, rOut: number, yTop: number, depth: number, n: number): BufferGeometry {
  const pos: Array<number> = [];
  const nor: Array<number> = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const ring = [
      [rIn, yTop + 0.006, yTop - depth],
      [lerp(rIn, rOut, 0.55), yTop - 0.004, yTop - depth * 0.8],
      [rOut, yTop - 0.018, yTop - depth * 0.2],
    ] as const;
    for (let j = 0; j < 2; j++) {
      const [r0, t0, b0] = must(ring[j]);
      const [r1, t1, b1] = must(ring[j + 1]);
      const quad = [
        [r0, t0],
        [r0, b0],
        [r1, b1],
        [r0, t0],
        [r1, b1],
        [r1, t1],
      ] as const;
      for (const [r, y] of quad) {
        pos.push(c * r, y, sn * r);
        nor.push(-sn, 0, c);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}

/** The stem, bulbous at the foot, with a ragged skirt hanging below the cap. */
function stem(s: number, h: number, rng: Rng): BufferGeometry {
  const body = new LatheGeometry(
    [
      new Vector2(0.001, 0),
      new Vector2(0.13 * s, 0.005),
      new Vector2(0.16 * s, 0.05 * s),
      new Vector2(0.14 * s, 0.12 * s),
      new Vector2(0.1 * s, h * 0.4),
      new Vector2(0.085 * s, h * 0.72),
      new Vector2(0.088 * s, h * 0.95),
      new Vector2(0.11 * s, h + 0.02),
    ],
    12,
  );
  const sy = h * 0.74;
  const skirt = new LatheGeometry(
    [
      new Vector2(0.086 * s, sy + 0.01 * s),
      new Vector2(0.125 * s, sy - 0.02 * s),
      new Vector2(0.15 * s, sy - 0.07 * s),
    ],
    16,
  );
  const ph = rng() * 6;
  const pa = must(skirt.attributes.position);
  for (let k = 0; k < pa.count; k++) {
    const x = pa.getX(k);
    const z = pa.getZ(k);
    const below = Math.max(0, sy - pa.getY(k)) / s;
    const frill = 1 + below * 4 * Math.sin(Math.atan2(z, x) * 7 + ph);
    pa.setXYZ(
      k,
      x * frill,
      pa.getY(k) - below * Math.abs(Math.sin(Math.atan2(z, x) * 5 + ph)) * s,
      z * frill,
    );
  }
  skirt.computeVertexNormals();
  return merged([body, skirt]);
}

export const drum: PlantKind = {
  build(p, rng) {
    const H = 1.0;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.02;
    const a0 = rng() * Math.PI * 2;
    const count = rng() < 0.6 ? 4 : 3;
    const stems: Record<'early' | 'late', Array<BufferGeometry>> = { early: [], late: [] };
    for (const [i, df] of DEFS.slice(0, count).entries()) {
      const a = a0 + i * 2.2 + rng() * 0.5;
      const ox = Math.cos(a) * df.d;
      const oz = Math.sin(a) * df.d;
      const s = df.s * (0.9 + rng() * 0.2);
      const h = df.h * (0.9 + rng() * 0.2);
      const late = df.late;
      // The smaller ones lean out from the cluster.
      const lean = i === 0 ? 0.04 : 0.1 + rng() * 0.08;
      const lx = Math.cos(a) * lean * h;
      const lz = Math.sin(a) * lean * h;
      const sg = stem(s, h, rng);
      const pa = must(sg.attributes.position);
      for (let k = 0; k < pa.count; k++) {
        const f = (pa.getY(k) / h) ** 2;
        pa.setXYZ(k, pa.getX(k) + lx * f + ox, pa.getY(k), pa.getZ(k) + lz * f + oz);
      }
      sg.computeVertexNormals();
      stems[late ? 'late' : 'early'].push(sg);

      const off = new Vector3(ox + lx, h, oz + lz);
      const pts = outline(df.dome, s);
      const capG = new LatheGeometry(pts, s < 0.5 ? 16 : 20);
      // A slightly wavy rim, as if hand-pinched.
      const ph = rng() * 6;
      const cp = must(capG.attributes.position);
      for (let k = 0; k < cp.count; k++) {
        const x = cp.getX(k);
        const z = cp.getZ(k);
        const th = Math.atan2(z, x);
        const w = 1 + 0.035 * Math.sin(th * 3 + ph) + 0.02 * Math.sin(th * 7 + ph * 2);
        cp.setXYZ(k, x * w, cp.getY(k), z * w);
      }
      capG.computeVertexNormals();
      const capM = plantMat(p, {
        color: 0x8a_32_22,
        top: 0xff_a2_68,
        emissive: 0xff_8f_55,
        glow: 0.1,
        late,
        off,
        swayMul: 0.5,
        sheen: 0.7,
        translucency: 0.15,
      });
      const cap = new Mesh(capG, capM.material);
      cap.position.copy(off);
      cap.rotation.set(lz * 1.5, 0, -lx * 1.5);

      // Gills and spots share one glowing cream material, so the cap is two draw calls.
      const rimR = must(pts[5]).x;
      const light: Array<BufferGeometry> = [
        gills(0.09 * s, rimR * 0.97, -0.012 * s, 0.05 * s, s < 0.5 ? 16 : 24),
      ];
      const spots = 4 + Math.floor(rng() * 4 + s * 3);
      for (let k = 0; k < spots; k++) {
        const th = rng() * Math.PI * 2;
        const rr = (k === 0 ? rng() * 0.05 : 0.08 + rng() * 0.28) * s;
        const top = capTop(pts, rr);
        const tilt = Math.atan(-top.slope);
        const sr = (0.022 + rng() * 0.026) * s + 0.006;
        light.push(
          new IcosahedronGeometry(sr, 0)
            .scale(1, 0.4, 1)
            .rotateZ(-tilt)
            .translate(rr, top.y + sr * 0.1, 0)
            .rotateY(th),
        );
      }
      const lightM = plantMat(p, {
        color: 0xff_e6_cc,
        emissive: 0xff_bc_86,
        glow: 0.6,
        late,
        off,
        swayMul: 0.5,
        sheen: 0.4,
        translucency: 0.8,
      });
      cap.add(new Mesh(merged(light), lightM.material));
      p.group.add(cap);
      p.caps.push({ mesh: cap, mats: [capM, lightM], late, pulse: 0, vel: 0, sq: 0 });
    }
    for (const late of [false, true]) {
      const parts = stems[late ? 'late' : 'early'];
      if (parts.length > 0) {
        const stemM = plantMat(p, {
          color: 0xb8_98_7c,
          top: 0xff_ee_dc,
          emissive: 0xff_c0_8a,
          glow: 0.06,
          late,
          swayMul: 0.5,
          sheen: 0.25,
          translucency: 0.3,
        });
        p.group.add(new Mesh(merged(parts), stemM.material));
      }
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
