/** Geode hum: a stone split open, its lid lying beside it, both lined with crystal points that glow and hum with each chord. */
import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from '../math.ts';
import { hash3, lerp } from '../math.ts';
import { must } from '../must.ts';
import type { PlantBody, PlantMat } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** The plant's glow, the colour the seed tray shows. */
const GLOW = 0x7f_d8_c8;
const UP = new Vector3(0, 1, 0);
const COLS = 16;
const ROWS = 5;

/** Merges parts into one geometry with flat normals, for facets. */
function faceted(parts: Array<BufferGeometry>): BufferGeometry {
  const g = must(mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))));
  g.computeVertexNormals();
  return g;
}

/** Quads between neighbouring points of a grid of rows, the last column joining the first. */
function sheet(grid: Array<Array<Vector3>>): BufferGeometry {
  const pos: Array<number> = [];
  for (let i = 0; i + 1 < grid.length; i++) {
    const a = must(grid[i]);
    const b = must(grid[i + 1]);
    for (let j = 0; j < a.length; j++) {
      const j1 = (j + 1) % a.length;
      for (const v of [a[j], b[j], a[j1], a[j1], b[j], b[j1]]) {
        const w = must(v);
        pos.push(w.x, w.y, w.z);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'uv',
    new Float32BufferAttribute(new Array<number>((pos.length / 3) * 2).fill(0), 2),
  );
  g.computeVertexNormals();
  return g;
}

/** A hexagonal crystal point standing on `base`, leaning along `dir`. */
function point(base: Vector3, dir: Vector3, len: number, r: number, twist: number): BufferGeometry {
  const tip = r * 1.9;
  const g = faceted([
    new CylinderGeometry(r, r * 1.08, len, 6, 1, true).translate(0, len / 2, 0),
    new ConeGeometry(r, tip, 6, 1, true).translate(0, len + tip / 2, 0),
  ]).rotateY(twist);
  const q = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return g.applyMatrix4(new Matrix4().compose(base, q, new Vector3(1, 1, 1)));
}

interface Half {
  /** The rough outside. */
  rock: BufferGeometry;
  /** The pale banded lining and the broken edge. */
  lining: BufferGeometry;
  crystals: BufferGeometry;
}

interface HalfSpec {
  r: number;
  /** How far down the sphere the broken rim sits: 0 the top, 1 the bottom. */
  rim: number;
  /** How many crystal points line it. */
  count: number;
  /** Tilt of the opening, and where to put it. */
  tilt: Vector3;
  at: Vector3;
  big: number;
  /** How far its points reach, as a share of the usual. */
  reach: number;
}

/** A broken half of a geode: a thick, rough bowl with a jagged rim, crystal points growing in towards its middle. */
function half(rng: Rng, s: HalfSpec): Half {
  const seed = rng() * 20;
  const rims: Array<number> = [];
  for (let j = 0; j < COLS; j++) {
    rims.push((s.rim + (rng() - 0.5) * 0.16) * Math.PI);
  }
  const bottom = Math.PI * 0.97;
  const shell = (k: number, rough: number): Array<Array<Vector3>> => {
    const grid: Array<Array<Vector3>> = [];
    for (let i = 0; i <= ROWS; i++) {
      const row: Array<Vector3> = [];
      for (let j = 0; j < COLS; j++) {
        const th = lerp(must(rims[j]), bottom, i / ROWS);
        const ph = (j / COLS) * Math.PI * 2;
        const d = new Vector3(
          Math.sin(th) * Math.cos(ph),
          Math.cos(th),
          Math.sin(th) * Math.sin(ph),
        );
        const j0 = 1 + (hash3(d.x * 3 + seed, d.y * 3, d.z * 3) - 0.5) * rough;
        row.push(d.multiplyScalar(s.r * k * j0));
      }
      grid.push(row);
    }
    return grid;
  };
  const outer = shell(1, 0.3);
  const inner = shell(0.8, 0.1);
  const rock = sheet(outer);
  const lining = faceted([sheet(inner), sheet([must(outer[0]), must(inner[0])])]);

  // Points grow from the lining towards the middle, the biggest from the floor.
  const parts: Array<BufferGeometry> = [];
  const centre = new Vector3(0, s.r * 0.35, 0);
  for (let i = 0; i < s.count; i++) {
    const floor = i < 4;
    const th = floor
      ? Math.PI * (0.88 + rng() * 0.1)
      : lerp(must(rims[i % COLS]) + 0.25, Math.PI * 0.85, rng());
    const ph = rng() * Math.PI * 2;
    const base = new Vector3(
      Math.sin(th) * Math.cos(ph),
      Math.cos(th),
      Math.sin(th) * Math.sin(ph),
    ).multiplyScalar(s.r * 0.76);
    const dir = centre
      .clone()
      .sub(base)
      .normalize()
      .multiplyScalar(0.55)
      .add(new Vector3((rng() - 0.5) * 0.35, 0.8 + rng() * 0.3, (rng() - 0.5) * 0.35));
    const size = (floor ? 1 : 0.62) * (0.6 + rng() * 0.5) * s.reach * (i === 0 ? s.big : 1);
    parts.push(
      point(
        base,
        dir,
        s.r * (floor ? 0.9 : 0.6) * size,
        s.r * (0.07 + 0.05 * size),
        rng() * Math.PI,
      ),
    );
  }
  const crystals = faceted(parts);

  const m = new Matrix4().compose(
    s.at,
    new Quaternion().setFromUnitVectors(UP, s.tilt.clone().normalize()),
    new Vector3(1, 1, 1),
  );
  return {
    rock: rock.applyMatrix4(m),
    lining: lining.applyMatrix4(m),
    crystals: crystals.applyMatrix4(m),
  };
}

/** The materials of one glowing part: crystals, lining, rock (the rock barely pulses). */
function mats(p: PlantBody, late: boolean): [PlantMat, PlantMat, PlantMat] {
  return [
    plantMat(p, {
      color: 0x1e_5a_60,
      top: 0x8c_e0_d0,
      emissive: GLOW,
      glow: 0.2,
      sheen: 1.1,
      translucency: 0.9,
      flat: true,
      late,
      swayMul: 0,
    }),
    plantMat(p, {
      color: 0x26_38_3e,
      top: 0x4e_74_78,
      emissive: GLOW,
      glow: 0.05,
      sheen: 0.3,
      translucency: 0.2,
      flat: true,
      late,
      swayMul: 0,
    }),
    plantMat(p, {
      color: 0x22_22_2a,
      top: 0x5c_5a_66,
      emissive: 0x4a_6a_70,
      glow: 0.02,
      sheen: 0.12,
      translucency: 0,
      flat: true,
      late,
      swayMul: 0,
    }),
  ];
}

export const geode: PlantKind = {
  build(p, rng) {
    p.U.uHeight.value = 0.75;
    p.U.uSway.value = 0;
    const r = 0.44 + rng() * 0.06;
    const a = rng() * Math.PI * 2;
    const lean = new Vector3(Math.cos(a), 0, Math.sin(a));

    // The bottom half, sitting in the ground and tipped a little to one side.
    const main = half(rng, {
      r,
      rim: 0.36,
      count: 16,
      tilt: UP.clone().addScaledVector(lean, 0.22),
      at: new Vector3(0, r * 0.5, 0),
      big: 1.5,
      reach: 1,
    });
    const mm = mats(p, false);
    p.group.add(new Mesh(main.crystals, mm[0].material));
    p.group.add(new Mesh(main.lining, mm[1].material));
    p.group.add(new Mesh(main.rock, mm[2].material));
    p.heads.push({ late: false, mats: mm, meshes: [], pulse: 0 });

    // The lid, knocked off and lying open beside it.
    const lr = r * 0.78;
    const la = a + Math.PI * (0.7 + rng() * 0.6);
    const lidAt = new Vector3(Math.cos(la), 0, Math.sin(la)).multiplyScalar(r + lr * 0.9);
    const lid = half(rng, {
      r: lr,
      rim: 0.55,
      count: 6,
      tilt: UP.clone().addScaledVector(new Vector3(Math.cos(la), 0, Math.sin(la)), 0.5),
      at: lidAt.setY(lr * 0.42),
      big: 1.1,
      reach: 0.6,
    });
    const lm = mats(p, true);
    p.group.add(new Mesh(lid.crystals, lm[0].material));
    p.group.add(new Mesh(lid.lining, lm[1].material));
    p.group.add(new Mesh(lid.rock, lm[2].material));
    p.heads.push({ late: true, mats: lm, meshes: [], pulse: 0 });

    // A few small clusters of loose points scattered in the moss.
    const loose: Array<BufferGeometry> = [];
    for (let i = 0; i < 3; i++) {
      const b = a + Math.PI * (-0.5 + i * 0.5) + (rng() - 0.5) * 0.4;
      const d = r * (1.4 + rng() * 0.5);
      const base = new Vector3(Math.cos(b) * d, 0.01, Math.sin(b) * d);
      const s = 0.6 + rng() * 0.5;
      for (let k = 0; k < 3; k++) {
        const c = b + (k - 1) * 1.6 + (rng() - 0.5) * 0.6;
        const dir = new Vector3(Math.cos(c) * 0.6, 1, Math.sin(c) * 0.6);
        const ks = k === 1 ? s : s * (0.45 + rng() * 0.25);
        loose.push(point(base, dir, 0.15 * ks, 0.028 * ks + 0.01, rng() * Math.PI));
      }
    }
    const looseM = plantMat(p, {
      color: 0x1e_5a_60,
      top: 0x8c_e0_d0,
      emissive: GLOW,
      glow: 0.2,
      sheen: 1.1,
      translucency: 0.9,
      flat: true,
      late: true,
      swayMul: 0,
    });
    p.group.add(new Mesh(faceted(loose), looseM.material));
    p.heads.push({ late: true, mats: [looseM], meshes: [], pulse: 0 });
    groundGlow(p, GLOW, 1, 0.22);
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
    const idleGlow = idle ? 0.1 + 0.08 * Math.sin(t * 0.45 + p.U.uPhase.value) : 0;
    glowFrame(p, glowBoost, p.breath * 0.35);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 0.8);
      const glow = p.breath * 0.55 + h.pulse * 0.5 + idleGlow;
      for (const [i, m] of h.mats.entries()) {
        m.uPulse.value = glow * must([0.6, 0.3, 0.05][i % 3]);
        m.uGlow.value = m.baseGlow * glowBoost;
      }
    }
  },

  reseed(p) {
    p.breathTarget = 1;
    p.breathUntil = performance.now() + 1000;
  },
};
