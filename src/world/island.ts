/**
 * The floating island: its shape, grassy top with pebbles and tiny flowers, layered rock underside, grassy fringe over
 * a soil rim, grass tufts, hanging roots, and the water (or sand) spilling off its edge. `paint` recolours it all for a land.
 */
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { LandPalette } from '../land.ts';
import { clamp01, hash3, mulberry32, pick, reduced } from '../math.ts';
import { must } from '../must.ts';
import { taperTube } from '../tube.ts';
import type { Uniform } from '../types.ts';
import { sprite } from './fireflies.ts';
import { DPR, POINT_SCALE, TIME } from './shared.ts';
import { legacyLit } from './stage.ts';
import { derive, MEADOW } from './tint.ts';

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
const NR = 20;

/** The meadow's shades, as the prototype had them; other lands shift them (see `derive`). */
const SHADE = {
  /** Patches of the top, from `ground`. */
  topDark: 0x2c_5a_3a,
  topPatch: 0x6d_7f_3e,
  topDeep: 0x2a_52_36,
  topEdge: 0x1f_3a_2c,
  /** The grass drape over the rim and the moss hanging under it, from `ground`. */
  lip: 0x2f_5a_3a,
  lipLow: 0x24_42_2e,
  mossy: 0x26_44_2e,
  /** The soil under the rim, the rock strata and the roots, from `rock`. */
  soil: 0x55_45_38,
  strataLight: 0x60_59_4f,
  strataMid: 0x4e_4a_43,
  rockDark: 0x1c_1e_1f,
  glint: 0x6c_5c_4c,
  root: 0x2a_22_1c,
  pebble: 0x6a_66_5e,
  /** Grass blades, from `grassTip`. */
  greens: [0x3f_7a_45, 0x5a_8f_4c, 0x2e_60_40, 0x6f_95_4e],
} as const;

/** Tiny flowers dotted on the top: pale, so every land's ground carries them. */
const SPECKS = [0xf0_f4_ff, 0xd4_c4_ff, 0xff_cc_e0, 0xc4_e8_ff] as const;

/** What a land changes on the island besides its palette. */
export interface IslandLook {
  /** Sand ripples on the top, 0 to 1. */
  ripples: number;
  /** How much of the grass grows, 0 to 1. */
  grass: number;
  /** The glowing root tips. */
  rootTip: number;
  /** What spills off the edge: water, frost, sand. */
  spill: number;
  spillBright: number;
}

const topU = {
  uRipple: { value: 0 },
  uGrain: { value: 0.06 },
  uPatchLight: { value: new Color() },
  uPatchDeep: { value: new Color() },
  uRim: { value: new Color() },
};

/** Soft value noise, for patches and grain on the top. */
const NOISE = `
float tnHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tnHash(i), tnHash(i + vec2(1.0, 0.0)), f.x), mix(tnHash(i + vec2(0.0, 1.0)), tnHash(i + vec2(1.0)), f.x), f.y);
}`;

/** Soft moss patches, per-pixel grain, a darker rim, and sand ripples where a land wants them. */
function shadeTop(material: MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, topU);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aEdge;\nvarying vec2 vXZ;\nvarying float vEdge;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvXZ = position.xz;\nvEdge = aEdge;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRipple, uGrain;
        uniform vec3 uPatchLight, uPatchDeep, uRim;
        varying vec2 vXZ;
        varying float vEdge;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wq = vXZ + vec2(tnoise(vXZ * 0.7 + 3.1), tnoise(vXZ * 0.7 - 5.7)) * 1.4;
        float pl = tnoise(wq * 0.85) * 0.65 + tnoise(wq * 2.1 + 9.3) * 0.35;
        diffuseColor.rgb = mix(diffuseColor.rgb, uPatchLight, smoothstep(0.52, 0.82, pl) * 0.42);
        float pd = tnoise(wq * 1.3 - 4.1) * 0.7 + tnoise(vXZ * 3.3) * 0.3;
        diffuseColor.rgb = mix(diffuseColor.rgb, uPatchDeep, smoothstep(0.55, 0.85, pd) * 0.45);
        float gr = tnoise(vXZ * 11.0) * 0.6 + tnoise(vXZ * 27.0) * 0.4;
        diffuseColor.rgb *= 1.0 + (gr - 0.5) * 2.0 * uGrain;
        float rim = smoothstep(0.8, 0.97, vEdge + (tnoise(vXZ * 4.0) - 0.5) * 0.06);
        diffuseColor.rgb = mix(diffuseColor.rgb, uRim, rim * 0.6);
        diffuseColor.rgb *= 1.0 + smoothstep(0.975, 1.0, vEdge) * 0.25;
        float rp = 0.5 + 0.5 * sin((vXZ.x * 0.83 + vXZ.y * 0.56) * 6.0 + sin(vXZ.y * 1.1 - vXZ.x * 0.4) * 2.2);
        diffuseColor.rgb *= 1.0 + uRipple * (pow(rp, 3.0) * 0.6 - 0.2);`,
      );
  };
}

interface Painted<M extends Mesh = Mesh> {
  mesh: M;
  paint(p: LandPalette): void;
}

/** The grassy top: a disc of rings, coloured in broad patches and darker toward the edge. */
function makeTop(): Painted {
  const pos: Array<number> = [];
  const idx: Array<number> = [];
  /** Per vertex: how far toward the main ground colour, and how near the edge (0 centre, 1 rim). */
  const patch: Array<number> = [1];
  const edge: Array<number> = [0];
  pos.push(0, topHeight(0, 0), 0);
  for (let i = 1; i <= NR; i++) {
    const f = i / NR;
    for (let j = 0; j < NS; j++) {
      const th = (j / NS) * Math.PI * 2;
      const r = islandRadius(th) * f;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      pos.push(x, topHeight(x, z), z);
      patch.push(
        0.55 + 0.45 * Math.sin(x * 1.3 + Math.sin(z * 1.1) * 2) * Math.cos(z * 1.2 - x * 0.4),
      );
      edge.push(f);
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
  g.setAttribute('aEdge', new Float32BufferAttribute(edge, 1));
  const colA = new Float32BufferAttribute(new Float32Array(patch.length * 3), 3);
  g.setAttribute('color', colA);
  g.setIndex(idx);
  g.computeVertexNormals();
  const material = legacyLit(
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  );
  shadeTop(material);
  const mesh = new Mesh(g, material);
  const c1 = new Color();
  const c2 = new Color();
  const cEdge = new Color();
  const tmp = new Color();
  return {
    mesh,
    paint(p) {
      derive(p.ground, MEADOW.ground, SHADE.topDark, c1);
      c2.setHex(p.ground);
      derive(p.ground, MEADOW.ground, SHADE.topEdge, cEdge);
      derive(p.ground, MEADOW.ground, SHADE.topPatch, topU.uPatchLight.value);
      derive(p.ground, MEADOW.ground, SHADE.topDeep, topU.uPatchDeep.value);
      derive(p.ground, MEADOW.ground, SHADE.topEdge, topU.uRim.value);
      for (const [k, n] of patch.entries()) {
        tmp.copy(c1).lerp(c2, n);
        tmp.lerp(cEdge, Math.pow(must(edge[k]), 5) * 0.35);
        colA.setXYZ(k, tmp.r, tmp.g, tmp.b);
      }
      colA.needsUpdate = true;
    },
  };
}

/**
 * Light bounced up from below and around, which the night lights never give the rock's underside: a share of its own
 * colour, added as glow.
 */
function bounce(material: MeshStandardMaterial, amount: number): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * ${amount.toFixed(2)};`,
    );
  };
}

/** A ring of the rock's profile: its depth, its radius as a share of the rim's, and which band of colour it is. */
interface Stratum {
  y: number;
  r: number;
  /** 0 soil, 1 light, 2 warm, 3 mid. */
  band: number;
  /** Whether it is the jutting edge of a ledge, which catches light. */
  ledge: boolean;
}

/** The rock's profile, top to bottom: a soil band under the rim, then layered ledges narrowing to a point. */
const STRATA: ReadonlyArray<Stratum> = [
  { y: -0.07, r: 1.0, band: 0, ledge: false },
  { y: -0.36, r: 1.005, band: 0, ledge: false },
  { y: -0.44, r: 0.955, band: 1, ledge: true },
  { y: -0.8, r: 0.925, band: 1, ledge: false },
  { y: -0.88, r: 0.865, band: 2, ledge: true },
  { y: -1.38, r: 0.815, band: 2, ledge: false },
  { y: -1.47, r: 0.745, band: 3, ledge: true },
  { y: -2.05, r: 0.655, band: 3, ledge: false },
  { y: -2.14, r: 0.575, band: 1, ledge: true },
  { y: -2.78, r: 0.47, band: 1, ledge: false },
  { y: -2.87, r: 0.39, band: 2, ledge: true },
  { y: -3.55, r: 0.27, band: 2, ledge: false },
  { y: -3.64, r: 0.2, band: 3, ledge: true },
  { y: -4.45, r: 0.085, band: 3, ledge: false },
];

/** The layered rock underneath: a soil band, then ledges of stone narrowing to a point. */
function makeUnderside(): Painted {
  const US = 48;
  const rng = mulberry32(77);
  const pos: Array<number> = [];
  /** Per vertex: its band, how deep (0 to 1), a ledge highlight, a random shade, and a mossy drip. */
  const band: Array<number> = [];
  const depthF: Array<number> = [];
  const lit: Array<number> = [];
  const jit: Array<number> = [];
  const moss: Array<number> = [];
  const bottom = must(STRATA.at(-1)).y;
  for (const [k, st] of STRATA.entries()) {
    const wob = k < 2 ? 0.25 : 1;
    for (let j = 0; j < US; j++) {
      const th = (j / US) * Math.PI * 2;
      const n =
        0.04 * Math.sin(th * 4 + k * 1.3) +
        0.025 * Math.sin(th * 11 + k * 2.7) +
        (rng() - 0.5) * 0.04;
      const r = islandRadius(th) * st.r * (1 + n * wob);
      const y = st.y + wob * ((rng() - 0.5) * 0.07 + 0.07 * Math.sin(th * 3 + k * 1.7));
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
      band.push(st.band);
      depthF.push(-st.y / -bottom);
      lit.push(st.ledge ? 1 : 0);
      jit.push(rng());
      moss.push(k === 1 && hash3(th * 3, 1, 7) > 0.55 ? 0.5 + 0.5 * rng() : 0);
    }
  }
  const tip = pos.length / 3;
  pos.push(0.25, bottom - 0.75, -0.15);
  band.push(3);
  depthF.push(1.15);
  lit.push(0);
  jit.push(0.5);
  moss.push(0);
  const idx: Array<number> = [];
  for (let k = 0; k < STRATA.length; k++) {
    for (let j = 0; j < US; j++) {
      const j1 = (j + 1) % US;
      const a = k * US + j;
      const b = k * US + j1;
      if (k === STRATA.length - 1) {
        idx.push(a, b, tip);
        continue;
      }
      const c = (k + 1) * US + j;
      const d = (k + 1) * US + j1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const colA = new Float32BufferAttribute(new Float32Array(pos.length), 3);
  g.setAttribute('color', colA);
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  bounce(mat, 0.36);
  const mesh = new Mesh(g, legacyLit(mat));
  const tones = [new Color(), new Color(), new Color(), new Color()];
  const dark = new Color();
  const mossy = new Color();
  const tmp = new Color();
  return {
    mesh,
    paint(p) {
      derive(p.rock, MEADOW.rock, SHADE.soil, must(tones[0]));
      derive(p.rock, MEADOW.rock, SHADE.strataLight, must(tones[1]));
      derive(p.rock, MEADOW.rock, SHADE.glint, must(tones[2]));
      derive(p.rock, MEADOW.rock, SHADE.strataMid, must(tones[3]));
      derive(p.rock, MEADOW.rock, SHADE.rockDark, dark);
      derive(p.ground, MEADOW.ground, SHADE.mossy, mossy);
      for (const [v, b] of band.entries()) {
        tmp.copy(must(tones[b]));
        tmp.lerp(dark, clamp01(must(depthF[v]) * 0.7 + must(jit[v]) * 0.15));
        tmp.multiplyScalar(1 + must(lit[v]) * 0.3 + (must(jit[v]) - 0.5) * 0.15);
        tmp.lerp(mossy, must(moss[v]));
        colA.setXYZ(v, tmp.r, tmp.g, tmp.b);
      }
      colA.needsUpdate = true;
    },
  };
}

/** Grass draping over the rim in a ragged fringe, so the top and the soil meet softly. */
function makeLip(): Painted {
  const M = NS * 2;
  const pos: Array<number> = [];
  const low: Array<number> = [];
  for (let j = 0; j < M; j++) {
    const th = (j / M) * Math.PI * 2;
    const rr = islandRadius(th);
    const h = hash3(th * 5, 2, 3);
    const sway = 0.5 + 0.5 * Math.sin(th * 9 + Math.sin(th * 4) * 2);
    const drop = j % 2 === 0 ? 0.06 + 0.04 * h : 0.08 + (0.06 + 0.16 * sway) * h;
    const rows: Array<readonly [number, number, number]> = [
      [0.996, -0.045, 0],
      [1.011, -0.085, 0.35],
      [1.009, -0.06 - drop, 1],
    ];
    for (const [rf, y, lo] of rows) {
      pos.push(Math.cos(th) * rr * rf, y, Math.sin(th) * rr * rf);
      low.push(lo);
    }
  }
  const idx: Array<number> = [];
  for (let j = 0; j < M; j++) {
    const j1 = (j + 1) % M;
    for (let row = 0; row < 2; row++) {
      const a = j * 3 + row;
      const b = j1 * 3 + row;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const colA = new Float32BufferAttribute(new Float32Array(pos.length), 3);
  g.setAttribute('color', colA);
  g.setIndex(idx);
  g.computeVertexNormals();
  const material = legacyLit(new MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  bounce(material, 0.25);
  const hi = new Color();
  const lo = new Color();
  const tmp = new Color();
  return {
    mesh: new Mesh(g, material),
    paint(p) {
      derive(p.ground, MEADOW.ground, SHADE.lip, hi);
      derive(p.ground, MEADOW.ground, SHADE.lipLow, lo);
      for (const [v, l] of low.entries()) {
        tmp.copy(hi).lerp(lo, l);
        colA.setXYZ(v, tmp.r, tmp.g, tmp.b);
      }
      colA.needsUpdate = true;
    },
  };
}

/** The tallest a tuft grows before scaling, for the sway. */
const TUFT_H = 0.24;

/**
 * A tuft of tapered, curving blades, dark at the root and light at the tip. Its normals point mostly up, so it shades
 * like the ground it grows from rather than like flat cards.
 */
function tuftGeometry(): BufferGeometry {
  const rng = mulberry32(9);
  const BLADES = 4;
  const SEG = 3;
  const pos: Array<number> = [];
  const nor: Array<number> = [];
  const col: Array<number> = [];
  const idx: Array<number> = [];
  const root = [0.3, 0.36, 0.36] as const;
  const tipC = [1.12, 1.12, 0.96] as const;
  for (let b = 0; b < BLADES; b++) {
    const ang = (b / BLADES) * Math.PI * 2 + rng() * 1.2;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const twist = (rng() - 0.5) * 0.8;
    const sx = Math.cos(ang + Math.PI / 2 + twist);
    const sz = Math.sin(ang + Math.PI / 2 + twist);
    const off = 0.01 + rng() * 0.025;
    const h = (b === 0 ? 0.2 : 0.12) + rng() * 0.05;
    const lean = 0.03 + rng() * 0.07;
    const w = 0.013 + rng() * 0.007;
    const nl = Math.hypot(dx * 0.4, 1, dz * 0.4);
    const base = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG;
      const out = off + lean * t * t;
      const cx = dx * out;
      const cz = dz * out;
      const y = h * (t - 0.12 * t * t);
      const hw = s === SEG ? 0 : w * Math.pow(1 - t, 0.8);
      const cr = root[0] + (tipC[0] - root[0]) * t;
      const cg = root[1] + (tipC[1] - root[1]) * t;
      const cb = root[2] + (tipC[2] - root[2]) * t;
      const sides = s === SEG ? [0] : [-1, 1];
      for (const sd of sides) {
        pos.push(cx + sx * hw * sd, y, cz + sz * hw * sd);
        nor.push((dx * 0.4) / nl, 1 / nl, (dz * 0.4) / nl);
        col.push(cr, cg, cb);
      }
    }
    for (let s = 0; s < SEG; s++) {
      const a = base + s * 2;
      if (s === SEG - 1) {
        idx.push(a, a + 1, a + 2);
      } else {
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Blades bend with the wind, more toward the tip, each tuft in its own time; both faces keep the upward normal. */
function swayGrass(material: MeshStandardMaterial): void {
  const uSway = { value: reduced ? 0.04 : 0.22 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uTime'] = TIME;
    shader.uniforms['uGrassSway'] = uSway;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uGrassSway;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        float hgt = max(transformed.y, 0.0) / ${TUFT_H.toFixed(2)};
        float bend = hgt * hgt * ${TUFT_H.toFixed(2)};
        float gust = 0.6 + 0.4 * sin(uTime * 0.37 + ip.x * 0.4 - ip.z * 0.2);
        transformed.x += sin(uTime * 1.3 + ip.x * 1.7 + ip.z * 1.1) * bend * uGrassSway * gust;
        transformed.z += cos(uTime * 1.1 + ip.z * 1.9 - ip.x * 0.7) * bend * uGrassSway * 0.6 * gust;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;',
    );
  };
}

/** Tufts of grass, gathered in loose clumps. Instanced: one draw call. */
function makeGrass(): Painted<InstancedMesh> {
  const N = 420;
  const material = legacyLit(
    new MeshStandardMaterial({ roughness: 0.9, vertexColors: true, side: DoubleSide }),
  );
  swayGrass(material);
  const inst = new InstancedMesh(tuftGeometry(), material, N);
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const s = new Vector3();
  const p = new Vector3();
  const shade: Array<number> = [];
  const rng = mulberry32(5);
  const which = [0, 1, 2, 3] as const;
  let i = 0;
  while (i < N) {
    const th = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * islandRadius(th) * 0.95;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const clump = 0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.5) * Math.cos(z * 1.9 - x);
    if (rng() > 0.25 + 0.75 * clump) {
      continue;
    }
    p.set(x, topHeight(x, z) - 0.01, z);
    e.set((rng() - 0.5) * 0.3, rng() * 6.28, (rng() - 0.5) * 0.3);
    q.setFromEuler(e);
    const sc = 0.75 + rng() * 0.5 + clump * 0.2;
    s.set(sc, sc * (0.75 + rng() * 0.5), sc);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
    shade.push(pick(rng, which));
    i++;
  }
  const greens = SHADE.greens.map(() => new Color());
  return {
    mesh: inst,
    paint(pal) {
      for (const [k, g] of SHADE.greens.entries()) {
        derive(pal.grassTip, MEADOW.grassTip, g, must(greens[k]));
      }
      for (const [k, g] of shade.entries()) {
        inst.setColorAt(k, must(greens[g]));
      }
      if (inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
    },
  };
}

/** Pebbles half sunk in the top. */
function makePebbles(): Painted<InstancedMesh> {
  const N = 26;
  const material = legacyLit(
    new MeshStandardMaterial({ color: SHADE.pebble, roughness: 0.85, flatShading: true }),
  );
  const inst = new InstancedMesh(new IcosahedronGeometry(1, 0), material, N);
  const rng = mulberry32(23);
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const s = new Vector3();
  const p = new Vector3();
  for (let i = 0; i < N; i++) {
    const th = rng() * Math.PI * 2;
    const r = (0.35 + 0.6 * Math.sqrt(rng())) * islandRadius(th) * 0.92;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const sc = 0.035 + rng() * 0.05;
    p.set(x, topHeight(x, z) - sc * 0.25, z);
    e.set(rng() * 3, rng() * 6.28, rng() * 3);
    q.setFromEuler(e);
    s.set(sc * (1 + rng() * 0.5), sc * 0.55, sc);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, new Color().setScalar(0.75 + rng() * 0.4));
  }
  return {
    mesh: inst,
    paint(pal) {
      derive(pal.rock, MEADOW.rock, SHADE.pebble, material.color);
    },
  };
}

/** Tiny pale flowers in small clusters, glowing faintly. Unlit, so they read as specks of light at night. */
function makeSpecks(): InstancedMesh {
  const CLUSTERS = 14;
  const PER = 4;
  const N = CLUSTERS * PER;
  const inst = new InstancedMesh(
    new OctahedronGeometry(1, 0),
    new MeshBasicMaterial({ color: 0xff_ff_ff }),
    N,
  );
  const rng = mulberry32(61);
  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  const c = new Color();
  let i = 0;
  for (let k = 0; k < CLUSTERS; k++) {
    const th = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * islandRadius(th) * 0.88;
    const cx = Math.cos(th) * r;
    const cz = Math.sin(th) * r;
    c.setHex(pick(rng, SPECKS));
    for (let j = 0; j < PER; j++) {
      const x = cx + (rng() - 0.5) * 0.35;
      const z = cz + (rng() - 0.5) * 0.35;
      const sc = 0.026 + rng() * 0.016;
      p.set(x, topHeight(x, z) + 0.05 + rng() * 0.07, z);
      s.set(sc, sc * 0.6, sc);
      m.compose(p, q, s);
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c.clone().multiplyScalar(0.55 + rng() * 0.3));
      i++;
    }
  }
  return inst;
}

interface Roots {
  root: MeshStandardMaterial;
  tip: MeshBasicMaterial;
}

/** Roots hanging under the island, some with glowing tips. */
function addRoots(island: Group): Roots {
  const rng = mulberry32(12);
  const rootMat = legacyLit(new MeshStandardMaterial({ color: SHADE.root, roughness: 1 }));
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
  return { root: rootMat, tip: tipMat };
}

interface Spill {
  points: Points;
  color: Uniform<Color>;
  bright: Uniform<number>;
}

/** Thin streams falling off the rim, widening into mist as they fall. Moves on the shared clock alone. */
function makeSpill(): Spill {
  const streams = [0.9, 2.95, 4.6];
  const per = 100;
  const N = streams.length * per;
  const pos = new Float32Array(N * 3);
  const dir = new Float32Array(N * 2);
  const ph = new Float32Array(N);
  const seed = new Float32Array(N);
  const rng = mulberry32(404);
  for (const [s, th0] of streams.entries()) {
    for (let k = 0; k < per; k++) {
      const i = s * per + k;
      const th = th0 + (rng() - 0.5) * 0.05;
      const r = islandRadius(th) * 1.01;
      pos[i * 3] = Math.cos(th) * r;
      pos[i * 3 + 1] = -0.1;
      pos[i * 3 + 2] = Math.sin(th) * r;
      dir[i * 2] = Math.cos(th);
      dir[i * 2 + 1] = Math.sin(th);
      ph[i] = rng();
      seed[i] = rng();
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aDir', new Float32BufferAttribute(dir, 2));
  g.setAttribute('aPhase', new Float32BufferAttribute(ph, 1));
  g.setAttribute('aSeed', new Float32BufferAttribute(seed, 1));
  const color = { value: new Color(0xa8_e8_e0) };
  const bright = { value: 0.5 };
  const m = new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uTex: { value: sprite },
      uScale: POINT_SCALE,
      uMotion: { value: reduced ? 0.3 : 1 },
      uMaxPx: { value: 46 * DPR },
      uColor: color,
      uBright: bright,
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uTime, uScale, uMotion, uMaxPx;
      attribute vec2 aDir;
      attribute float aPhase, aSeed;
      varying float vA;
      void main() {
        float u = fract(uTime * uMotion * (0.09 + aSeed * 0.05) + aPhase);
        vec3 p = position;
        p.xz += aDir * (0.12 * sqrt(u) + u * 0.6);
        p.y -= u * u * 5.0 + u * 0.5;
        p.x += sin(aSeed * 40.0 + u * 6.0) * 0.3 * u;
        p.z += cos(aSeed * 31.0 + u * 5.0) * 0.3 * u;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(mix(0.035, 0.75, u * u) * uScale / -mv.z, uMaxPx);
        vA = smoothstep(0.0, 0.05, u) * (1.0 - u) * mix(0.9, 0.18, u);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec3 uColor; uniform float uBright;
      varying float vA;
      void main() { float a = texture2D(uTex, gl_PointCoord).r * vA * uBright; gl_FragColor = vec4(uColor * a, a); }`,
  });
  const points = new Points(g, m);
  points.frustumCulled = false;
  return { points, color, bright };
}

export interface Island {
  group: Group;
  /** The surface you can plant on. */
  top: Mesh;
  /** Recolours the island for a land. */
  paint(palette: LandPalette, look: IslandLook): void;
  /**
   * Draws only `share` (0 to 1) of the grass tufts the land grows, for slow devices. The tufts were scattered in random
   * order, so a lower share thins them evenly across the island.
   */
  setGrassShare(share: number): void;
}

/** The meadow's island look. */
export const MEADOW_ISLAND: IslandLook = {
  ripples: 0,
  grass: 1,
  rootTip: 0x9f_f5_cf,
  spill: 0xa8_e8_e0,
  spillBright: 0.5,
};

export function createIsland(): Island {
  const group = new Group();
  const top = makeTop();
  const under = makeUnderside();
  const lip = makeLip();
  const grass = makeGrass();
  const pebbles = makePebbles();
  const specks = makeSpecks();
  group.add(top.mesh, under.mesh, lip.mesh, grass.mesh, pebbles.mesh, specks);
  const roots = addRoots(group);
  const spill = makeSpill();
  group.add(spill.points);
  const grassN = grass.mesh.count;
  const specksN = specks.count;
  let landGrass = 1;
  let grassShare = 1;
  const showGrass = (): void => {
    grass.mesh.count = Math.round(grassN * landGrass * grassShare);
  };
  const island: Island = {
    group,
    top: top.mesh,
    paint(palette, look) {
      for (const part of [top, under, lip, grass, pebbles]) {
        part.paint(palette);
      }
      derive(palette.rock, MEADOW.rock, SHADE.root, roots.root.color);
      roots.tip.color.setHex(look.rootTip);
      topU.uRipple.value = look.ripples;
      landGrass = clamp01(look.grass);
      showGrass();
      specks.count = Math.round(specksN * clamp01(0.3 + 0.7 * look.grass));
      spill.color.value.setHex(look.spill);
      spill.bright.value = look.spillBright;
    },
    setGrassShare(share) {
      grassShare = clamp01(share);
      showGrass();
    },
  };
  island.paint(MEADOW, MEADOW_ISLAND);
  return island;
}
