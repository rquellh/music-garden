/** Bell flower: arching stems from a leafy rosette, each nodding a scalloped glowing bell that swells when it rings. */
import type { BufferGeometry } from 'three';
import {
  CylinderGeometry,
  LatheGeometry,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';
import { leafGeo } from './leaf.ts';

/** The bell's outline, hanging from its top at the origin, its lip flaring at the bottom. */
const BELL = [
  [0.001, 0.004],
  [0.04, -0.004],
  [0.072, -0.03],
  [0.09, -0.07],
  [0.097, -0.12],
  [0.104, -0.17],
  [0.124, -0.215],
  [0.158, -0.25],
  [0.19, -0.262],
  [0.205, -0.252],
] as const;

const LOBES = 5;
const DOWN = new Vector3(0, -1, 0);

/** A five-lobed bell: fluted sides and a scalloped lip whose points curl up and out. */
function bellGeo(): BufferGeometry {
  const g = new LatheGeometry(
    BELL.map(([x, y]) => new Vector2(x, y)),
    LOBES * 4,
  );
  const pos = must(g.attributes.position);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const c = Math.cos(Math.atan2(x, z) * LOBES);
    const lip = Math.min(1, Math.max(0, (-y - 0.17) / 0.09));
    const r = 1 + 0.035 * c * Math.min(1, -y * 12) + 0.13 * lip * c;
    pos.setXYZ(i, x * r, y + 0.03 * lip * lip * (c + 0.3), z * r);
  }
  g.computeVertexNormals();
  return g;
}

/** The glowing clapper: a slender style ending in a round, three-lobed stamen. */
function clapperGeo(): BufferGeometry {
  const parts: Array<BufferGeometry> = [
    new CylinderGeometry(0.008, 0.012, 0.17, 5, 1, true).translate(0, -0.09, 0),
    new SphereGeometry(0.04, 8, 6).scale(1, 1.15, 1).translate(0, -0.2, 0),
  ];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    parts.push(
      new SphereGeometry(0.018, 5, 3).translate(Math.cos(a) * 0.035, -0.235, Math.sin(a) * 0.035),
    );
  }
  return must(mergeGeometries(parts));
}

export const bell: PlantKind = {
  build(p, rng) {
    const H = 1.75 + rng() * 0.45;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.07;
    const green = { color: 0x1f_46_2a, top: 0x8a_b8_62, emissive: 0xff_c4_6b, glow: 0.03 };
    const stemE = plantMat(p, green);
    const stemL = plantMat(p, { ...green, late: true });
    const leafM = plantMat(p, {
      color: 0x2a_5c_34,
      top: 0x9c_d0_6c,
      emissive: 0xff_c4_6b,
      glow: 0.04,
    });
    const early: Array<BufferGeometry> = [];
    const later: Array<BufferGeometry> = [];
    const leaves: Array<BufferGeometry> = [];
    const a0 = rng() * Math.PI * 2;
    // A rosette of broad, keeled leaves at the base.
    for (let k = 0; k < 6; k++) {
      const a = a0 + k * 1.05 + rng() * 0.4;
      leaves.push(
        leafGeo({
          len: 0.36 + rng() * 0.16,
          width: 0.15 + rng() * 0.04,
          rise: 0.75 + rng() * 0.35,
          bend: 1.2,
          cup: 0.25,
          widest: 0.4,
          side: (rng() - 0.5) * 0.3,
          segs: 7,
          half: 2,
        })
          .rotateY(-a)
          .translate(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03),
      );
    }
    const bellG = bellGeo();
    const clapG = clapperGeo();
    const n = 3;
    for (let i = 0; i < n; i++) {
      const late = i === 2;
      const parts = late ? later : early;
      const a = a0 + 0.5 + i * 2.1 + rng() * 0.5;
      const r = 0.32 + rng() * 0.22;
      const h = H * (i === 0 ? 1 : 0.74 + rng() * 0.16);
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const wob = (rng() - 0.5) * 0.12;
      // Up from the rosette, arching over into a crook that holds the bell.
      const pts = [
        new Vector3(cx * 0.02, 0, cz * 0.02),
        new Vector3(cx * r * 0.08 - cz * wob, h * 0.4, cz * r * 0.08 + cx * wob),
        new Vector3(cx * r * 0.4, h * 0.82, cz * r * 0.4),
        new Vector3(cx * r * 0.78, h * 0.99, cz * r * 0.78),
        new Vector3(cx * r * 1.02, h * 0.96, cz * r * 1.02),
        new Vector3(cx * r * 1.1, h * 0.9, cz * r * 1.1),
      ];
      const { geo, curve } = taperTube(pts, 0.03, 18, 5, 0.45);
      parts.push(geo);
      // Two slim leaves clasping the stem.
      const at = new Vector3();
      for (let k = 0; k < 2; k++) {
        const t = 0.22 + k * 0.2 + rng() * 0.06;
        curve.getPointAt(t, at);
        const la = a + (k === 0 ? 1.4 : -1.4) + (rng() - 0.5) * 0.6;
        parts.push(
          leafGeo({ len: 0.2, width: 0.06, rise: 0.9, bend: 1.1, cup: 0.3, segs: 5 })
            .rotateY(-la)
            .translate(at.x, at.y, at.z),
        );
      }
      // A closed bud nodding on a short stalk below the crook.
      curve.getPointAt(0.62, at);
      const budAt = new Vector3(at.x - cz * 0.1, at.y - 0.12, at.z + cx * 0.1);
      parts.push(
        taperTube(
          [at.clone(), new Vector3(at.x - cz * 0.08, at.y, at.z + cx * 0.08), budAt],
          0.01,
          5,
          3,
          0.8,
        ).geo,
        new LatheGeometry(
          [
            new Vector2(0.001, 0),
            new Vector2(0.03, -0.02),
            new Vector2(0.038, -0.06),
            new Vector2(0.02, -0.1),
            new Vector2(0.001, -0.11),
          ],
          7,
        ).translate(budAt.x, budAt.y, budAt.z),
      );
      const off = new Vector3(cx * r * 1.1, h * 0.9, cz * r * 1.1);
      const facing = new Vector3(cx * 0.4, -1, cz * 0.4).normalize();
      const q = new Quaternion().setFromUnitVectors(DOWN, facing);
      // A green cap where the bell hangs from the stem.
      parts.push(
        new LatheGeometry(
          [
            new Vector2(0.001, 0.035),
            new Vector2(0.03, 0.02),
            new Vector2(0.062, -0.004),
            new Vector2(0.07, -0.022),
          ],
          LOBES * 2,
        )
          .applyQuaternion(q)
          .translate(off.x, off.y, off.z),
      );
      const bellM = plantMat(p, {
        color: 0xc9_8a_52,
        top: 0xff_d9_a0,
        emissive: 0xff_c4_6b,
        glow: 0.26,
        sheen: 0.8,
        translucency: 0.9,
        late,
        off,
      });
      const clapM = plantMat(p, {
        color: 0xff_ee_c8,
        emissive: 0xff_d8_8a,
        glow: 1.05,
        sheen: 1,
        late,
        off,
      });
      const bellMesh = new Mesh(bellG, bellM.material);
      const clap = new Mesh(clapG, clapM.material);
      for (const m of [bellMesh, clap]) {
        m.position.copy(off);
        m.quaternion.copy(q);
      }
      p.group.add(bellMesh, clap);
      p.heads.push({ late, mats: [bellM, clapM], meshes: [bellMesh, clap], pulse: 0 });
    }
    p.group.add(
      new Mesh(must(mergeGeometries(early)), stemE.material),
      new Mesh(must(mergeGeometries(later)), stemL.material),
      new Mesh(must(mergeGeometries(leaves)), leafM.material),
    );
    groundGlow(p, 0xff_c4_6b, 0.75);
  },

  onNote(p, { idx, late }) {
    const hs = p.heads.filter((h) => !h.late || late);
    must(hs[idx % hs.length]).pulse = 1;
  },

  animate(p, dt, { glowBoost, twinkle }) {
    glowFrame(p, glowBoost);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 2.6);
      for (const m of h.mats) {
        m.uPulse.value = h.pulse + twinkle;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
      const sc = 1 + h.pulse * 0.22;
      for (const m of h.meshes) {
        m.scale.setScalar(sc);
      }
    }
  },

  reseed(p) {
    for (const h of p.heads) {
      h.pulse = 1;
    }
  },
};
