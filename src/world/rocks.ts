/** Small rocks floating in the distance, a few with a lamp. */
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
import { hash3, mulberry32, reduced } from '../math.ts';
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

/** The rocks, so a land can dress them. */
export const rockMeshes: Array<Mesh> = [];

export function addRocks(scene: Scene): (dt: number, t: number) => void {
  const rocks: Array<Rock> = [];
  const rng = mulberry32(31);
  const glowMat = new MeshBasicMaterial({ color: 0xff_d5_9a });
  for (let i = 0; i < 8; i++) {
    const g = new IcosahedronGeometry(1, 1);
    const pa = must(g.attributes.position);
    const cols: Array<number> = [];
    const v = new Vector3();
    for (let k = 0; k < pa.count; k++) {
      v.fromBufferAttribute(pa, k);
      const j = 1 + (hash3(v.x * 3.1, v.y * 3.1, v.z * 3.1 + i) - 0.5) * 0.45;
      v.multiplyScalar(j);
      v.y *= v.y < 0 ? 1.9 : 0.45;
      pa.setXYZ(k, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const nn = must(g.attributes.normal);
    for (let k = 0; k < pa.count; k++) {
      if (nn.getY(k) > 0.55) {
        cols.push(0.2, 0.36, 0.24);
      } else {
        cols.push(0.14 + 0.03 * (k % 3), 0.13, 0.12);
      }
    }
    g.setAttribute('color', new Float32BufferAttribute(cols, 3));
    const mesh = new Mesh(g, rockMat);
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
