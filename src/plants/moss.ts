/** Moss pad: a soft cushion of clumped moss, with fine stalks whose glowing capsules breathe with each chord. */
import type { BufferGeometry } from 'three';
import { Mesh, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantBody } from '../types.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';

/** How much flatter than a hemisphere each mound is. */
const SQUASH = 0.68;

interface Mound {
  x: number;
  z: number;
  r: number;
  late: boolean;
}

/** Soft lumps across a mound's top, so it reads as clumps rather than a smooth dome. */
function lumps(x: number, z: number): number {
  return (
    0.1 * Math.sin(x * 17 + z * 6) * Math.cos(z * 14 - x * 5) + 0.05 * Math.sin(x * 33 + z * 29)
  );
}

/** Height of the cushion's surface above (`x`, `z`), over every mound that has grown by then. */
function surface(ms: Array<Mound>, x: number, z: number): number {
  let y = 0;
  for (const m of ms) {
    const d2 = (x - m.x) ** 2 + (z - m.z) ** 2;
    if (d2 < m.r * m.r) {
      y = Math.max(y, SQUASH * Math.sqrt(m.r * m.r - d2) * (1 + lumps(x - m.x, z - m.z)));
    }
  }
  return y - 0.02;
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

/** A point on the ground, in the plant's own frame. */
interface Spot {
  x: number;
  z: number;
}

/** A random point on mound `m`, nearer its middle. */
function onMound(m: Mound, rng: Rng, spread: number): Spot {
  const a = rng() * Math.PI * 2;
  const d = Math.sqrt(rng()) * m.r * spread;
  return { x: m.x + Math.cos(a) * d, z: m.z + Math.sin(a) * d };
}

/** One growth stage of the pad (early or late): its mounds, clumps and stalks. */
function stage(p: PlantBody, rng: Rng, all: Array<Mound>, late: boolean): void {
  const own = all.filter((m) => m.late === late);
  const visible = late ? all : own;
  const mounds = own.map((m) => {
    const g = new SphereGeometry(m.r, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    const pa = must(g.attributes.position);
    for (let k = 0; k < pa.count; k++) {
      const x = pa.getX(k);
      const z = pa.getZ(k);
      pa.setY(k, pa.getY(k) * SQUASH * (1 + lumps(x, z)));
    }
    g.computeVertexNormals();
    return g.translate(m.x, -0.02, m.z);
  });
  const moundM = plantMat(p, {
    color: 0x10_30_24,
    top: 0x3a_96_66,
    emissive: 0x5f_e0_b0,
    glow: 0.05,
    late,
    sheen: 0.08,
    translucency: 0.2,
  });
  p.group.add(new Mesh(merged(mounds), moundM.material));

  // Clumps: soft tufts nestled into the cushion, in two greens, so the pad looks knobbly and hand-made.
  const clumps: [Array<BufferGeometry>, Array<BufferGeometry>] = [[], []];
  for (const m of own) {
    const n = Math.round(m.r * 40);
    for (let k = 0; k < n; k++) {
      const at = onMound(m, rng, 0.9);
      const cr = (0.05 + rng() * 0.05) * (0.7 + m.r);
      const y = surface(visible, at.x, at.z);
      clumps[k % 3 === 0 ? 1 : 0].push(
        new SphereGeometry(cr, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2)
          .scale(1, 0.9, 1)
          .translate(at.x, y - cr * 0.4, at.z),
      );
    }
  }
  const greens = [
    { color: 0x16_44_30, top: 0x4c_b4_7c, glow: 0.07 },
    { color: 0x24_5c_3c, top: 0x96_ec_b0, glow: 0.1 },
  ];
  for (const [i, parts] of clumps.entries()) {
    const clumpM = plantMat(p, {
      ...must(greens[i]),
      emissive: 0x6f_f0_bf,
      late,
      sheen: 0.12,
      translucency: 0.35,
    });
    p.group.add(new Mesh(merged(parts), clumpM.material));
  }

  // Sporophytes: hair-fine stalks, each with a glowing capsule that nods at the tip.
  const stalks: Array<BufferGeometry> = [];
  const tips: Array<BufferGeometry> = [];
  const count = late ? 6 : 9;
  for (let k = 0; k < count; k++) {
    const m = must(own[Math.floor(rng() * own.length)]);
    const at = onMound(m, rng, 0.75);
    const y0 = surface(visible, at.x, at.z) - 0.01;
    const h = 0.1 + rng() * 0.13;
    const lean = rng() * Math.PI * 2;
    const lx = Math.cos(lean) * h * 0.25;
    const lz = Math.sin(lean) * h * 0.25;
    const top = new Vector3(at.x + lx, y0 + h, at.z + lz);
    const pts = [
      new Vector3(at.x, y0, at.z),
      new Vector3(at.x + lx * 0.3, y0 + h * 0.55, at.z + lz * 0.3),
      top,
    ];
    stalks.push(taperTube(pts, 0.007, 3, 3, 0.55).geo);
    tips.push(
      new SphereGeometry(0.02 + rng() * 0.012, 5, 3)
        .scale(0.75, 1.5, 0.75)
        .rotateZ(-lx * 3)
        .rotateX(lz * 3)
        .translate(top.x, top.y + 0.015, top.z),
    );
  }
  const stalkM = plantMat(p, {
    color: 0x2f_6a_52,
    top: 0x8f_e8_c4,
    emissive: 0x6f_f0_bf,
    glow: 0.18,
    late,
    sheen: 0.2,
    translucency: 0.6,
  });
  p.group.add(new Mesh(merged(stalks), stalkM.material));
  const tipM = plantMat(p, {
    color: 0xb9_ff_e0,
    emissive: 0x9f_f5_cf,
    glow: 0.9,
    late,
    sheen: 0.5,
  });
  p.group.add(new Mesh(merged(tips), tipM.material));
  p.pulseMats.push(tipM);
}

export const moss: PlantKind = {
  build(p, rng) {
    const H = 0.5;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.015;
    const ms: Array<Mound> = [{ x: 0, z: 0, r: 0.36 + rng() * 0.04, late: false }];
    const a0 = rng() * Math.PI * 2;
    for (let i = 1; i < 5; i++) {
      const a = a0 + i * 1.3 + rng() * 0.5;
      const d = 0.22 + rng() * 0.12;
      ms.push({
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        r: 0.17 + rng() * 0.1,
        late: i >= 3,
      });
    }
    stage(p, rng, ms, false);
    stage(p, rng, ms, true);
    p.pulseMats.push(...p.mats.filter((m) => !p.pulseMats.includes(m)));
    groundGlow(p, 0x6f_f0_bf, 0.85);
  },

  onNote(p, { dur }) {
    p.breathTarget = 1;
    p.breathUntil = performance.now() + Math.min(2600, (dur ?? 3) * 1000 * 0.4);
  },

  animate(p, dt, { t, idle, glowBoost }) {
    glowFrame(p, glowBoost, p.breath * 0.3);
    if (performance.now() > p.breathUntil) {
      p.breathTarget = 0;
    }
    const rate = p.breathTarget > p.breath ? 0.7 : 0.35;
    p.breath += (p.breathTarget - p.breath) * (1 - Math.exp(-dt * rate));
    const br = p.breath + (idle ? 0.15 + 0.15 * Math.sin(t * 0.6 + p.U.uPhase.value) : 0);
    for (const m of p.pulseMats) {
      m.uPulse.value = br * (m.baseGlow > 0.5 ? 0.45 : 0.2);
      m.uGlow.value = m.baseGlow * glowBoost;
    }
  },

  reseed(p) {
    p.breathTarget = 1;
    p.breathUntil = performance.now() + 800;
  },
};
