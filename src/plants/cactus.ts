/** Moon cactus: a pale ribbed column with an arm or two, rows of spines, and glowing flowers that open on its notes. */
import {
  BufferGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Mesh,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from '../math.ts';
import { clamp01, easeOutCubic } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantBody } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

const RIBS = 8;
const PETALS = 8;
const RIB_DEPTH = 0.22;

/** How far a rib pushes the surface out at angle `a` around the axis. */
function rib(a: number): number {
  return 1 + RIB_DEPTH * (Math.pow(Math.abs(Math.cos(a * (RIBS / 2))), 3) - 0.4);
}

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

/** Pushes a lathe (or dome) out along ribs around its own axis. */
function ribbed<T extends BufferGeometry>(g: T): T {
  const pa = must(g.attributes.position);
  for (let k = 0; k < pa.count; k++) {
    const x = pa.getX(k);
    const z = pa.getZ(k);
    const f = rib(Math.atan2(z, x));
    pa.setXYZ(k, x * f, pa.getY(k), z * f);
  }
  g.computeVertexNormals();
  return g;
}

/** A spot where an areole sits on a rib's crest, facing out. */
interface Crest {
  at: Vector3;
  out: Vector3;
}

/** Areoles with their little star of spines, as one geometry. */
function spines(crests: Array<Crest>, rng: Rng): BufferGeometry {
  const parts: Array<BufferGeometry> = [];
  const pos: Array<number> = [];
  const side = new Vector3();
  const up = new Vector3(0, 1, 0);
  for (const { at, out } of crests) {
    parts.push(new SphereGeometry(0.014, 4, 2).scale(1, 1.3, 1).translate(at.x, at.y, at.z));
    side.crossVectors(out, up).normalize();
    for (let k = 0; k < 3; k++) {
      const spread = (k - 1) * 0.6 + (rng() - 0.5) * 0.3;
      const dir = out
        .clone()
        .addScaledVector(side, spread)
        .addScaledVector(up, (k === 1 ? 0.35 : -0.15) + rng() * 0.2)
        .normalize();
      const tip = at.clone().addScaledVector(dir, 0.05 + rng() * 0.03);
      // A sliver: one thin triangle, drawn from both sides.
      const a = at.clone().addScaledVector(side, 0.004);
      const b = at.clone().addScaledVector(side, -0.004);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, tip.x, tip.y, tip.z);
    }
  }
  const slivers = new BufferGeometry();
  slivers.setAttribute('position', new Float32BufferAttribute(pos, 3));
  slivers.computeVertexNormals();
  parts.push(slivers);
  return merged(parts);
}

/** Crests of a ribbed lathe: every rib's ridge, on every other row from `from` to `to`. */
function latheCrests(g: BufferGeometry, rows: number, from: number, to: number): Array<Crest> {
  const pa = must(g.attributes.position);
  const na = must(g.attributes.normal);
  const segs = pa.count / rows - 1;
  const out: Array<Crest> = [];
  for (let i = 0; i < segs; i += segs / RIBS) {
    for (let j = from + ((i / (segs / RIBS)) % 2); j <= to; j += 2) {
      const id = i * rows + j;
      const n = new Vector3(na.getX(id), na.getY(id) * 0.3, na.getZ(id)).normalize();
      out.push({ at: new Vector3(pa.getX(id), pa.getY(id), pa.getZ(id)), out: n });
    }
  }
  return out;
}

/** An arm's merged geometry, the crests for its spines and where its flower sits. */
interface Arm {
  geo: BufferGeometry;
  crests: Array<Crest>;
  tip: Vector3;
}

/** An arm: a tube from the trunk, elbowing up, ribbed and domed at the tip. Returns its geometry, crests and tip. */
function arm(pts: Array<Vector3>, radius: number): Arm {
  const segs = 9;
  const radial = RIBS * 2;
  const end = 0.85;
  const { geo, curve } = taperTube(pts, radius, segs, radial, end);
  const pos = must(geo.attributes.position);
  const c = new Vector3();
  const v = new Vector3();
  const crests: Array<Crest> = [];
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    for (let j = 0; j <= radial; j++) {
      const id = i * (radial + 1) + j;
      const f = rib((j / radial) * Math.PI * 2);
      v.fromBufferAttribute(pos, id).sub(c).multiplyScalar(f).add(c);
      pos.setXYZ(id, v.x, v.y, v.z);
      if (j % 2 === 0 && j < radial && i >= 3 && i <= segs - 1 && (i + j / 2) % 2 === 0) {
        crests.push({ at: v.clone(), out: v.clone().sub(c).normalize() });
      }
    }
  }
  geo.computeVertexNormals();
  const tip = must(pts.at(-1));
  const dome = ribbed(
    new SphereGeometry(radius * end * 1.02, radial, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(
      1,
      0.8,
      1,
    ),
  ).translate(tip.x, tip.y, tip.z);
  return { geo: merged([geo, dome]), crests, tip: tip.clone().setY(tip.y + radius * end * 0.75) };
}

const PETAL = {
  color: 0xc8_5a_a0,
  top: 0xff_c4_e6,
  emissive: 0xff_8f_cc,
  glow: 0.16,
  sheen: 0.3,
  translucency: 1,
};

/** A flower of two whorls of petals in a cup; it opens (spreads flat) as its head's pulse rises. */
function flower(p: PlantBody, at: Vector3, late: boolean, size: number, rng: Rng): void {
  const petalM = plantMat(p, { ...PETAL, late, off: at, swayMul: 0.4 });
  const heartM = plantMat(p, {
    color: 0xf0_ff_e8,
    emissive: 0xd8_e8_a0,
    glow: 0.85,
    late,
    off: at,
    swayMul: 0.4,
  });
  const petals: Array<BufferGeometry> = [];
  const turn = rng() * Math.PI;
  for (let w = 0; w < 2; w++) {
    const ps = w === 0 ? 1 : 0.7;
    const n = w === 0 ? PETALS : PETALS - 3;
    for (let k = 0; k < n; k++) {
      petals.push(
        new SphereGeometry(0.05 * size * ps, 5, 3)
          .scale(0.8, 2.3, 0.3)
          .translate(0, 0.1 * size * ps, 0)
          .rotateX(w === 0 ? 0.42 : 0.2)
          .rotateY(((k + w * 0.5) / n) * Math.PI * 2 + turn),
      );
    }
  }
  const bloom = new Mesh(merged(petals), petalM.material);
  bloom.position.copy(at);
  const heart = new Mesh(
    new SphereGeometry(0.035 * size, 6, 4).scale(1, 0.8, 1).translate(0, 0.035 * size, 0),
    heartM.material,
  );
  bloom.add(heart);
  p.group.add(bloom);
  p.heads.push({ late, mats: [petalM, heartM], meshes: [bloom], pulse: 0 });
}

export const cactus: PlantKind = {
  build(p, rng) {
    const H = 1.35 + rng() * 0.45;
    p.U.uHeight.value = H + 0.2;
    p.U.uSway.value = 0.012;
    const body = {
      color: 0x6c_9a_70,
      top: 0xd4_ea_ae,
      emissive: 0xd8_e8_a0,
      glow: 0.08,
      sheen: 0.55,
      translucency: 0.1,
    };
    const r = 0.16 + rng() * 0.03;
    const rows = 11;
    const side = rows - 5;
    const profile: Array<Vector2> = [];
    // Straight, slightly tapering sides with a flared foot, then a quarter circle for a soft round crown.
    const shoulder = H - r * 0.75;
    for (let j = 0; j <= side; j++) {
      const t = j / side;
      profile.push(new Vector2(r * (j === 0 ? 1.12 : 1.04 - t * 0.08), shoulder * t));
    }
    for (let k = 1; k < rows - side; k++) {
      const th = (k / (rows - side - 1)) * (Math.PI / 2);
      profile.push(
        new Vector2(Math.max(0.001, r * 0.96 * Math.cos(th)), shoulder + r * 0.75 * Math.sin(th)),
      );
    }
    const trunk = ribbed(new LatheGeometry(profile, RIBS * 4));
    const crests: Record<'early' | 'late', Array<Crest>> = {
      early: latheCrests(trunk, rows, 1, side + 1),
      late: [],
    };
    const bodies: Record<'early' | 'late', Array<BufferGeometry>> = { early: [trunk], late: [] };
    const tips: Array<{ at: Vector3; late: boolean }> = [];
    const a0 = rng() * Math.PI * 2;
    for (let i = 0; i < 2; i++) {
      const late = i === 1;
      const a = a0 + i * (2.4 + rng() * 0.8);
      const h0 = H * (0.3 + rng() * 0.2);
      const out = 0.3 + rng() * 0.08;
      const up = H * (0.22 + rng() * 0.18);
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const made = arm(
        [
          new Vector3(cx * r * 0.4, h0 - 0.04, cz * r * 0.4),
          new Vector3(cx * out * 0.75, h0, cz * out * 0.75),
          new Vector3(cx * out, h0 + 0.12, cz * out),
          new Vector3(cx * out * 1.02, h0 + up, cz * out * 1.02),
        ],
        r * 0.6,
      );
      const key = late ? 'late' : 'early';
      bodies[key].push(made.geo);
      crests[key].push(...made.crests);
      tips.push({ at: made.tip, late });
    }
    for (const late of [false, true]) {
      const key = late ? 'late' : 'early';
      const bodyM = plantMat(p, { ...body, late, swayMul: 0.5 });
      p.group.add(new Mesh(merged(bodies[key]), bodyM.material));
      const spineM = plantMat(p, {
        color: 0xf2_f0_dc,
        emissive: 0xe8_ff_e8,
        glow: 0.16,
        late,
        swayMul: 0.5,
        sheen: 0.2,
        translucency: 0.6,
      });
      p.group.add(new Mesh(spines(crests[key], rng), spineM.material));
    }
    flower(p, new Vector3(0, H - 0.01, 0), false, 1.15, rng);
    for (const t of tips) {
      flower(p, t.at, t.late, 0.8, rng);
    }
    groundGlow(p, 0xd8_e8_a0, 0.6, 0.14);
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
        m.scale.set(1 + open * 0.7, 1 - open * 0.4, 1 + open * 0.7);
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
