/** The floating island: its shape, grassy top, faceted rock underside, mossy lip, grass tufts and hanging roots. */
import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { clamp01, hash3, mulberry32, pick, reduced } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import { legacyLit } from './stage.ts';

/** The island's mean radius. */
export const R = 4.2;

/** The island's radius in direction `th`: a wobbly circle. */
export const islandRadius = (th: number): number =>
  R *
  (1 +
    0.07 * Math.sin(th * 3 + 0.5) +
    0.05 * Math.sin(th * 5 + 1.3) +
    0.025 * Math.sin(th * 9 + 2.1));

/** The height of the island's top at a point. */
export function topHeight(x: number, z: number): number {
  const th = Math.atan2(z, x);
  const f = clamp01(Math.hypot(x, z) / islandRadius(th));
  const bump =
    0.32 * (1 - f * f) +
    0.07 * Math.sin(x * 1.3 + z * 0.7) +
    0.05 * Math.sin(z * 1.9 - x * 0.6) +
    0.03 * Math.sin(x * 3.1 + z * 2.3);
  return bump * (1 - Math.pow(f, 6)) - 0.06 * Math.pow(f, 8);
}

const NS = 72;
const NR = 16;

/** The grassy top: a disc of rings, coloured in patches and darker at the edge. */
function makeTop(): Mesh {
  const pos: Array<number> = [];
  const col: Array<number> = [];
  const idx: Array<number> = [];
  const c1 = new Color(0x2c_5a_3a);
  const c2 = new Color(0x46_7d_48);
  const c3 = new Color(0x6d_7f_3e);
  const cEdge = new Color(0x1f_3a_2c);
  const tmp = new Color();
  pos.push(0, topHeight(0, 0), 0);
  tmp.copy(c2);
  col.push(tmp.r, tmp.g, tmp.b);
  for (let i = 1; i <= NR; i++) {
    const f = i / NR;
    for (let j = 0; j < NS; j++) {
      const th = (j / NS) * Math.PI * 2;
      const r = islandRadius(th) * f;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      pos.push(x, topHeight(x, z), z);
      const n = 0.5 + 0.5 * Math.sin(x * 2.1 + Math.sin(z * 1.7) * 2) * Math.cos(z * 1.6 - x * 0.5);
      tmp.copy(c1).lerp(c2, n);
      if (hash3(x, 0, z) > 0.86) {
        tmp.lerp(c3, 0.5);
      }
      tmp.lerp(cEdge, Math.pow(f, 4) * 0.8);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j = 0; j < NS; j++) {
    idx.push(0, 1 + ((j + 1) % NS), 1 + j);
  }
  for (let i = 1; i < NR; i++) {
    const a0 = 1 + (i - 1) * NS;
    const b0 = 1 + i * NS;
    for (let j = 0; j < NS; j++) {
      const j1 = (j + 1) % NS;
      idx.push(a0 + j, a0 + j1, b0 + j, a0 + j1, b0 + j1, b0 + j);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new Mesh(
    g,
    legacyLit(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })),
  );
}

/** The faceted rock underneath, narrowing to a point. */
function makeUnderside(): Mesh {
  const NU = 9;
  const depth = 4.8;
  const US = 24;
  const rings: Array<Array<Vector3>> = [];
  const rng = mulberry32(77);
  for (let k = 0; k <= NU; k++) {
    const f = k / NU;
    const ring: Array<Vector3> = [];
    for (let j = 0; j < US; j++) {
      const th = (j / US) * Math.PI * 2 + (k % 2) * 0.06;
      if (k === NU) {
        ring.push(new Vector3(0.25, -depth - 0.6, -0.15));
        continue;
      }
      const jit = k === 0 ? 0 : (rng() - 0.5) * 0.35;
      const r =
        islandRadius(th) * (k === 0 ? 1.01 : Math.pow(1 - f, 0.85) * (1 - 0.12 * f) + jit * 0.4);
      const y = k === 0 ? -0.06 : -0.06 - depth * Math.pow(f, 0.95) + (rng() - 0.5) * 0.3;
      ring.push(new Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
    }
    rings.push(ring);
  }
  const pos: Array<number> = [];
  const col: Array<number> = [];
  const rockA = new Color(0x2b_29_25);
  const rockB = new Color(0x1b_1d_1d);
  const mossy = new Color(0x24_38_2a);
  const glint = new Color(0x4a_3a_2c);
  const tmp = new Color();
  const tri = (a: Vector3, b: Vector3, c: Vector3, k: number): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    tmp.copy(rockA).lerp(rockB, k / NU + rng() * 0.25);
    if (k === 0) {
      tmp.lerp(mossy, 0.7);
    } else if (rng() > 0.85) {
      tmp.lerp(glint, 0.5);
    }
    for (let q = 0; q < 3; q++) {
      col.push(tmp.r, tmp.g, tmp.b);
    }
  };
  for (let k = 0; k < NU; k++) {
    const ring = must(rings[k]);
    const next = must(rings[k + 1]);
    for (let j = 0; j < US; j++) {
      const j1 = (j + 1) % US;
      const a = must(ring[j]);
      const b = must(ring[j1]);
      const c = must(next[j]);
      const d = must(next[j1]);
      tri(a, c, b, k);
      if (k < NU - 1) {
        tri(b, c, d, k);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    flatShading: true,
    side: DoubleSide,
  });
  return new Mesh(g, legacyLit(mat));
}

/** A thin mossy lip so the faceted rim and smooth top meet cleanly. */
function makeLip(): Mesh {
  const lipG = new CylinderGeometry(1, 1, 0.16, NS, 1, true);
  const lp = must(lipG.attributes.position);
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    const z = lp.getZ(i);
    const th = Math.atan2(z, x);
    const r = islandRadius(th) * 1.005;
    lp.setXYZ(i, Math.cos(th) * r, lp.getY(i) - 0.1, Math.sin(th) * r);
  }
  lipG.computeVertexNormals();
  return new Mesh(lipG, legacyLit(new MeshStandardMaterial({ color: 0x22_3a_2b, roughness: 1 })));
}

function makeGrass(): InstancedMesh {
  const N = reduced ? 380 : 520;
  const g = new ConeGeometry(0.022, 0.2, 3);
  g.translate(0, 0.1, 0);
  const inst = new InstancedMesh(g, legacyLit(new MeshStandardMaterial({ roughness: 1 })), N);
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const s = new Vector3();
  const p = new Vector3();
  const c = new Color();
  const rng = mulberry32(5);
  const greens = [0x3f_7a_45, 0x5a_8f_4c, 0x2e_60_40, 0x7a_9a_50];
  for (let i = 0; i < N; i++) {
    const th = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * islandRadius(th) * 0.95;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    p.set(x, topHeight(x, z) - 0.01, z);
    e.set((rng() - 0.5) * 0.6, rng() * 6.28, (rng() - 0.5) * 0.6);
    q.setFromEuler(e);
    const sc = 0.6 + rng() * 0.9;
    s.set(sc, sc * (0.7 + rng() * 0.8), sc);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, c.setHex(pick(rng, greens)));
  }
  return inst;
}

/** Roots hanging under the island, some with glowing tips. */
function addRoots(island: Group): void {
  const rng = mulberry32(12);
  const rootMat = legacyLit(new MeshStandardMaterial({ color: 0x2a_22_1c, roughness: 1 }));
  const tipMat = new MeshBasicMaterial({ color: 0x9f_f5_cf });
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const r = 1.2 + rng() * 1.8;
    const y0 = -0.4 - (r < 2 ? 2.2 : 1.0) * rng() - (4.2 - r) * 0.7;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const len = 1 + rng() * 1.8;
    const pts = [new Vector3(x, y0 + 0.3, z)];
    for (let k = 1; k <= 4; k++) {
      pts.push(new Vector3(x + (rng() - 0.5) * 0.4, y0 - (len * k) / 4, z + (rng() - 0.5) * 0.4));
    }
    const { geo } = taperTube(pts, 0.04, 20, 4, 0.2);
    island.add(new Mesh(geo, rootMat));
    if (rng() > 0.35) {
      const tip = new Mesh(new SphereGeometry(0.035, 8, 6), tipMat);
      tip.position.copy(must(pts[4]));
      island.add(tip);
    }
  }
}

export interface Island {
  group: Group;
  /** The surface you can plant on. */
  top: Mesh;
}

export function createIsland(): Island {
  const group = new Group();
  const top = makeTop();
  group.add(top, makeUnderside(), makeLip(), makeGrass());
  addRoots(group);
  return { group, top };
}
