/** Small rocks floating in the distance, a few with a lamp, some capped with grass like the island. */
import {
  Float32BufferAttribute,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Scene } from 'three';
import { clamp01, hash3, mulberry32, reduced } from '../math.ts';
import { must } from '../must.ts';
import { legacyLit } from './stage.ts';

interface Rock {
  mesh: Mesh;
  y0: number;
  ph: number;
  sp: number;
}

/** The rocks' shared material: a land tints it through `color`. */
export const rockMat = legacyLit(
  new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }),
);
rockMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.3;',
  );
};

/** The rocks, so a land can dress them. */
export const rockMeshes: Array<Mesh> = [];

/** Stone bands, light to dark, and the grass of a cap. */
const STONE = [
  [0.36, 0.33, 0.29],
  [0.27, 0.25, 0.23],
  [0.4, 0.31, 0.23],
  [0.21, 0.2, 0.19],
] as const;
const SOIL = [0.33, 0.24, 0.17] as const;
const GRASS = [0.25, 0.45, 0.28] as const;
const GRASS_EDGE = [0.2, 0.36, 0.24] as const;

/** A rock: a flat top over layered stone that tapers to a point, its top grassy when `capped`. */
function rockGeometry(i: number, capped: boolean): IcosahedronGeometry {
  const g = new IcosahedronGeometry(1, 2);
  const pa = must(g.attributes.position);
  const v = new Vector3();
  for (let k = 0; k < pa.count; k++) {
    v.fromBufferAttribute(pa, k);
    const j = 1 + (hash3(v.x * 2.3, v.y * 2.3, v.z * 2.3 + i) - 0.5) * 0.3;
    v.x *= j;
    v.z *= j;
    if (v.y > 0.2) {
      v.y = 0.32 + (v.y - 0.2) * 0.2;
    } else if (v.y > -0.1) {
      v.y = 0.32 - (0.2 - v.y) * 0.6;
    } else {
      const d = -0.1 - v.y;
      v.y = 0.14 - d * 2.1;
      const taper = 1 - d * 0.55;
      v.x *= taper;
      v.z *= taper;
    }
    pa.setXYZ(k, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const nn = must(g.attributes.normal);
  const cols: Array<number> = [];
  for (let k = 0; k < pa.count; k++) {
    v.fromBufferAttribute(pa, k);
    const n = hash3(v.x * 5.1, v.y * 5.1, v.z * 5.1 + i) - 0.5;
    if (nn.getY(k) > 0.5) {
      const c = capped ? GRASS : STONE[0];
      const s = 1 + n * 0.25;
      cols.push(c[0] * s, c[1] * s, c[2] * s);
      continue;
    }
    if (capped && v.y > 0.22) {
      cols.push(...GRASS_EDGE);
      continue;
    }
    if (v.y > 0.05) {
      cols.push(...SOIL);
      continue;
    }
    const band = Math.floor((0.2 - v.y + n * 0.12) * 3.2 + i) % STONE.length;
    const c = must(STONE[band]);
    const s = (1 + n * 0.2) * (1 - 0.45 * clamp01(-v.y / 2.4));
    cols.push(c[0] * s, c[1] * s, c[2] * s);
  }
  g.setAttribute('color', new Float32BufferAttribute(cols, 3));
  return g;
}

export function addRocks(scene: Scene): (dt: number, t: number) => void {
  const rocks: Array<Rock> = [];
  const rng = mulberry32(31);
  const glowMat = new MeshBasicMaterial({ color: 0xff_d5_9a });
  for (let i = 0; i < 8; i++) {
    const mesh = new Mesh(rockGeometry(i, i % 3 !== 1), rockMat);
    const a = (i / 8) * Math.PI * 2 + rng() * 0.5;
    const r = 22 + rng() * 26;
    const s = 0.8 + rng() * 1.9;
    mesh.scale.setScalar(s);
    mesh.position.set(Math.cos(a) * r, -3 + rng() * 9, Math.sin(a) * r);
    mesh.rotation.y = rng() * 6;
    if (i % 3 === 0) {
      const dot = new Mesh(new SphereGeometry(0.09, 8, 6), glowMat);
      dot.position.set(0.2, 0.5, 0.1);
      mesh.add(dot);
    }
    scene.add(mesh);
    rockMeshes.push(mesh);
    rocks.push({ mesh, y0: mesh.position.y, ph: rng() * 6, sp: 0.2 + rng() * 0.3 });
  }
  return (dt, t) => {
    for (const r of rocks) {
      r.mesh.position.y = r.y0 + Math.sin(t * r.sp + r.ph) * (reduced ? 0.05 : 0.35);
      r.mesh.rotation.y += dt * 0.02;
    }
  };
}
