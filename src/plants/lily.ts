/** Wind lily: tall stems over long strap leaves, each holding an open recurved lily that sways and breathes light. */
import type { BufferGeometry } from 'three';
import { LatheGeometry, Mesh, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { PlantKind } from './common.ts';
import { glowFrame, groundGlow, plantMat } from './common.ts';
import { leafGeo } from './leaf.ts';

const GLOW = 0xff_e0_c0;
const UP = new Vector3(0, 1, 0);

/** Six petals around +y: three broad inner ones and three narrower outer ones, flaring and curling back. */
function petalsGeo(): BufferGeometry {
  const parts: Array<BufferGeometry> = [];
  for (let k = 0; k < 6; k++) {
    const inner = k % 2 === 0;
    parts.push(
      leafGeo({
        len: inner ? 0.36 : 0.34,
        width: inner ? 0.15 : 0.11,
        rise: inner ? 1.2 : 1.1,
        bend: inner ? 2.1 : 2.3,
        cup: 0.4,
        widest: 0.42,
        segs: 6,
        half: 2,
      })
        .translate(0.012, inner ? 0.004 : 0, 0)
        .rotateY((k / 6) * Math.PI * 2),
    );
  }
  return must(mergeGeometries(parts));
}

/** Six curved filaments with rocking anthers, and a longer style with a three-lobed stigma. */
function stamensGeo(): BufferGeometry {
  const parts: Array<BufferGeometry> = [];
  for (let k = 0; k < 7; k++) {
    const style = k === 6;
    const a = (k / 6) * Math.PI * 2 + 0.5;
    const c = style ? 0 : Math.cos(a);
    const s = style ? 0 : Math.sin(a);
    const h = style ? 0.32 : 0.27;
    const tip = new Vector3(c * 0.08, h, s * 0.08);
    parts.push(
      taperTube(
        [new Vector3(0, 0, 0), new Vector3(c * 0.025, h * 0.55, s * 0.025), tip],
        style ? 0.007 : 0.005,
        3,
        3,
        0.7,
      ).geo,
      style
        ? new SphereGeometry(0.02, 6, 4).scale(1.2, 0.7, 1.2).translate(0, h, 0)
        : new SphereGeometry(0.016, 5, 3)
            .scale(1.9, 0.75, 0.75)
            .rotateY(-a + Math.PI / 2)
            .translate(tip.x, tip.y + 0.008, tip.z),
    );
  }
  return must(mergeGeometries(parts));
}

/** A closed, pointed bud along +y. */
function budGeo(): BufferGeometry {
  return new LatheGeometry(
    [
      new Vector2(0.001, 0),
      new Vector2(0.022, 0.03),
      new Vector2(0.036, 0.1),
      new Vector2(0.03, 0.16),
      new Vector2(0.012, 0.2),
      new Vector2(0.001, 0.22),
    ],
    7,
  );
}

export const lily: PlantKind = {
  build(p, rng) {
    const H = 2.0 + rng() * 0.4;
    p.U.uHeight.value = H;
    p.U.uSway.value = 0.11;
    const stem = { color: 0x24_4e_34, top: 0x8f_c0_96, emissive: GLOW, glow: 0.03 };
    const leafM = plantMat(p, { ...stem, color: 0x2a_5a_3a, top: 0x7a_b8_80 });
    const stemE = plantMat(p, stem);
    const stemL = plantMat(p, { ...stem, late: true });
    const leaves: Array<BufferGeometry> = [];
    const early: Array<BufferGeometry> = [];
    const later: Array<BufferGeometry> = [];
    const a0 = rng() * Math.PI * 2;
    // Long strap leaves fanning from the base, arching over at their tips.
    for (let k = 0; k < 7; k++) {
      const a = a0 + k * 0.9 + rng() * 0.4;
      leaves.push(
        leafGeo({
          len: 0.65 + rng() * 0.45,
          width: 0.075 + rng() * 0.02,
          rise: 1.05 + rng() * 0.35,
          bend: 1.3 + rng() * 0.8,
          cup: 0.3,
          widest: 0.25,
          base: 0.6,
          side: (rng() - 0.5) * 0.3,
          segs: 10,
        })
          .rotateY(-a)
          .translate(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03),
      );
    }
    const petals = petalsGeo();
    const stamens = stamensGeo();
    const bud = budGeo();
    const at = new Vector3();
    const n = 3;
    for (let i = 0; i < n; i++) {
      const late = i === 2;
      const parts = late ? later : early;
      const a = a0 + 0.8 + i * 2.1 + rng() * 0.5;
      const h = H * (i === 0 ? 0.92 : 0.7 + rng() * 0.14);
      const lean = 0.18 + rng() * 0.2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const facing = new Vector3(cx * 0.9, 0.45, cz * 0.9).normalize();
      const off = new Vector3(cx * lean, h, cz * lean);
      const pts = [
        new Vector3(cx * 0.03, 0, cz * 0.03),
        new Vector3(cx * lean * 0.1, h * 0.45, cz * lean * 0.1),
        new Vector3(cx * lean * 0.5, h * 0.86, cz * lean * 0.5),
        off.clone().addScaledVector(facing, -0.06),
        off,
      ];
      const { geo, curve } = taperTube(pts, 0.022, 20, 5, 0.55);
      parts.push(geo);
      // Narrow leaves scattered up the stem.
      for (let k = 0; k < 3; k++) {
        const t = 0.25 + k * 0.17 + rng() * 0.05;
        curve.getPointAt(t, at);
        const la = a + k * 2.3 + rng();
        parts.push(
          leafGeo({ len: 0.2 - k * 0.03, width: 0.045, rise: 0.75, bend: 0.8, cup: 0.3, segs: 5 })
            .rotateY(-la)
            .translate(at.x, at.y, at.z),
        );
      }
      // A closed bud on its own stalk, on the two taller stems.
      if (!late) {
        curve.getPointAt(0.78, at);
        const ba = a + (i === 0 ? 1.3 : -1.3);
        const tip = new Vector3(at.x + Math.cos(ba) * 0.13, at.y + 0.1, at.z + Math.sin(ba) * 0.13);
        const dir = new Vector3(Math.cos(ba) * 0.5, 1, Math.sin(ba) * 0.5).normalize();
        parts.push(
          taperTube(
            [
              at.clone(),
              new Vector3(at.x + Math.cos(ba) * 0.1, at.y + 0.04, at.z + Math.sin(ba) * 0.1),
              tip,
            ],
            0.011,
            6,
            3,
            0.8,
          ).geo,
          bud
            .clone()
            .applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir))
            .translate(tip.x, tip.y, tip.z),
        );
      }
      const q = new Quaternion().setFromUnitVectors(UP, facing);
      const petalM = plantMat(p, {
        color: 0xa8_88_78,
        top: 0xe8_d2_c4,
        emissive: GLOW,
        glow: 0.07,
        sheen: 0.6,
        translucency: 1,
        late,
        off,
      });
      const stamenM = plantMat(p, {
        color: 0xff_c8_a0,
        emissive: 0xff_c0_98,
        glow: 0.7,
        late,
        off,
      });
      const flower = new Mesh(petals, petalM.material);
      const stamen = new Mesh(stamens, stamenM.material);
      for (const m of [flower, stamen]) {
        m.position.copy(off);
        m.quaternion.copy(q);
      }
      p.group.add(flower, stamen);
      p.heads.push({ late, mats: [petalM, stamenM], meshes: [flower, stamen], pulse: 0 });
    }
    p.group.add(
      new Mesh(must(mergeGeometries(leaves)), leafM.material),
      new Mesh(must(mergeGeometries(early)), stemE.material),
      new Mesh(must(mergeGeometries(later)), stemL.material),
    );
    groundGlow(p, GLOW, 0.65, 0.14);
  },

  onNote(p, { idx, vel, dur, late }) {
    const hs = p.heads.filter((h) => !h.late || late);
    must(hs[idx % hs.length]).pulse = Math.max(0.4, vel);
    p.bendV += (0.35 + vel * 0.4) * (idx % 2 === 0 ? 1 : -1);
    const hold = dur ?? 0;
    if (hold > 0.4) {
      p.breathTarget = 1;
      p.breathUntil = performance.now() + Math.min(3000, hold * 1000 * 0.8);
    }
  },

  animate(p, dt, { t, idle, glowBoost, twinkle }) {
    if (performance.now() > p.breathUntil) {
      p.breathTarget = 0;
    }
    const rate = p.breathTarget > p.breath ? 1.2 : 0.5;
    p.breath += (p.breathTarget - p.breath) * (1 - Math.exp(-dt * rate));
    const b = p.U.uBend;
    p.bendV += (-b.value * 9 - p.bendV * 1.8) * dt;
    b.value += p.bendV * dt;
    const idleBreath = idle ? 0.1 + 0.1 * Math.sin(t * 0.5 + p.U.uPhase.value) : 0;
    glowFrame(p, glowBoost, p.breath * 0.25);
    for (const h of p.heads) {
      h.pulse *= Math.exp(-dt * 2.2);
      const glow = h.pulse * 0.6 + (p.breath + idleBreath) * 0.45 + twinkle;
      for (const m of h.mats) {
        m.uPulse.value = glow;
        m.uGlow.value = m.baseGlow * glowBoost;
      }
      const sc = 1 + p.breath * 0.1 + h.pulse * 0.08;
      for (const m of h.meshes) {
        m.scale.setScalar(sc);
      }
    }
  },

  reseed(p) {
    p.bendV += 1;
    for (const h of p.heads) {
      h.pulse = 1;
    }
  },
};
