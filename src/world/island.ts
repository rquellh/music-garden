/**
 * The floating island: its shape, grassy top, faceted rock underside, mossy lip, grass tufts, hanging roots, and the
 * water (or sand) spilling off its edge. `paint` recolours it all for a land.
 */
import {
  AdditiveBlending,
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
const NR = 16;

/** The meadow's shades, as the prototype had them; other lands shift them (see `derive`). */
const SHADE = {
  /** Patches of the top, from `ground`. */
  topDark: 0x2c_5a_3a,
  topPatch: 0x6d_7f_3e,
  topEdge: 0x1f_3a_2c,
  /** The lip and the mossy top ring of the rock, from `ground`. */
  lip: 0x22_3a_2b,
  mossy: 0x24_38_2a,
  /** The rock underneath and the roots, from `rock`. */
  rockDark: 0x1b_1d_1d,
  glint: 0x4a_3a_2c,
  root: 0x2a_22_1c,
  /** Grass blades, from `grassTip`. */
  greens: [0x3f_7a_45, 0x5a_8f_4c, 0x2e_60_40, 0x7a_9a_50],
} as const;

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

const topU = { uRipple: { value: 0 }, uGrain: { value: 0.07 } };

/** Per-pixel grain on the top, and sand ripples where a land wants them. */
function shadeTop(material: MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, topU);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uRipple, uGrain;\nvarying vec2 vXZ;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float gr = sin(vXZ.x * 9.1 + sin(vXZ.y * 7.3) * 1.7) * sin(vXZ.y * 8.7 - vXZ.x * 3.1);
        diffuseColor.rgb *= 1.0 + gr * uGrain;
        float rp = 0.5 + 0.5 * sin((vXZ.x * 0.83 + vXZ.y * 0.56) * 6.0 + sin(vXZ.y * 1.1 - vXZ.x * 0.4) * 2.2);
        diffuseColor.rgb *= 1.0 + uRipple * (pow(rp, 3.0) * 0.6 - 0.2);`,
      );
  };
}

interface Painted<M extends Mesh = Mesh> {
  mesh: M;
  paint(p: LandPalette): void;
}

/** The grassy top: a disc of rings, coloured in patches and darker at the edge. */
function makeTop(): Painted {
  const pos: Array<number> = [];
  const idx: Array<number> = [];
  /** Per vertex: how far toward the lighter patch colour, whether it is a dry patch, how near the edge. */
  const patch: Array<number> = [1];
  const dry: Array<boolean> = [false];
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
        0.5 + 0.5 * Math.sin(x * 2.1 + Math.sin(z * 1.7) * 2) * Math.cos(z * 1.6 - x * 0.5),
      );
      dry.push(hash3(x, 0, z) > 0.86);
      edge.push(Math.pow(f, 4) * 0.8);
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
  const colA = new Float32BufferAttribute(new Float32Array(patch.length * 3), 3);
  g.setAttribute('color', colA);
  g.setIndex(idx);
  g.computeVertexNormals();
  const material = legacyLit(
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }),
  );
  shadeTop(material);
  const mesh = new Mesh(g, material);
  const c1 = new Color();
  const c2 = new Color();
  const c3 = new Color();
  const cEdge = new Color();
  const tmp = new Color();
  return {
    mesh,
    paint(p) {
      derive(p.ground, MEADOW.ground, SHADE.topDark, c1);
      c2.setHex(p.ground);
      derive(p.ground, MEADOW.ground, SHADE.topPatch, c3);
      derive(p.ground, MEADOW.ground, SHADE.topEdge, cEdge);
      for (const [k, n] of patch.entries()) {
        tmp.copy(c1).lerp(c2, n);
        if (must(dry[k])) {
          tmp.lerp(c3, 0.5);
        }
        tmp.lerp(cEdge, must(edge[k]));
        colA.setXYZ(k, tmp.r, tmp.g, tmp.b);
      }
      colA.needsUpdate = true;
    },
  };
}

/** The faceted rock underneath, narrowing to a point. */
function makeUnderside(): Painted {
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
  /** Per triangle: how dark, and 0 plain, 1 mossy, 2 a warm glint. */
  const dark: Array<number> = [];
  const kind: Array<number> = [];
  const tri = (a: Vector3, b: Vector3, c: Vector3, k: number): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    dark.push(k / NU + rng() * 0.25);
    if (k === 0) {
      kind.push(1);
    } else {
      kind.push(rng() > 0.85 ? 2 : 0);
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
  const colA = new Float32BufferAttribute(new Float32Array(pos.length), 3);
  g.setAttribute('color', colA);
  g.computeVertexNormals();
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    flatShading: true,
    side: DoubleSide,
  });
  const mesh = new Mesh(g, legacyLit(mat));
  const rockA = new Color();
  const rockB = new Color();
  const mossy = new Color();
  const glint = new Color();
  const tmp = new Color();
  return {
    mesh,
    paint(p) {
      rockA.setHex(p.rock);
      derive(p.rock, MEADOW.rock, SHADE.rockDark, rockB);
      derive(p.ground, MEADOW.ground, SHADE.mossy, mossy);
      derive(p.rock, MEADOW.rock, SHADE.glint, glint);
      for (const [t, d] of dark.entries()) {
        tmp.copy(rockA).lerp(rockB, d);
        const kd = kind[t];
        if (kd === 1) {
          tmp.lerp(mossy, 0.7);
        } else if (kd === 2) {
          tmp.lerp(glint, 0.5);
        }
        for (let q = 0; q < 3; q++) {
          colA.setXYZ(t * 3 + q, tmp.r, tmp.g, tmp.b);
        }
      }
      colA.needsUpdate = true;
    },
  };
}

/** A thin mossy lip so the faceted rim and smooth top meet cleanly. */
function makeLip(): Painted {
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
  const material = legacyLit(new MeshStandardMaterial({ color: SHADE.lip, roughness: 1 }));
  return {
    mesh: new Mesh(lipG, material),
    paint(p) {
      derive(p.ground, MEADOW.ground, SHADE.lip, material.color);
    },
  };
}

/** A grass blade, darker at the root. */
function bladeGeometry(): ConeGeometry {
  const g = new ConeGeometry(0.022, 0.2, 3);
  g.translate(0, 0.1, 0);
  const pa = must(g.attributes.position);
  const col: Array<number> = [];
  for (let k = 0; k < pa.count; k++) {
    const v = 0.62 + 0.55 * clamp01(pa.getY(k) / 0.2);
    col.push(v, v, v);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

/** The blades lean a little with the wind, each in its own time. */
function swayGrass(material: MeshStandardMaterial): void {
  const uSway = { value: reduced ? 0.05 : 0.28 };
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
        float hgt = max(transformed.y, 0.0);
        float gust = 0.6 + 0.4 * sin(uTime * 0.37 + ip.x * 0.4);
        transformed.x += sin(uTime * 1.3 + ip.x * 1.7 + ip.z * 1.1) * hgt * uGrassSway * gust;
        transformed.z += cos(uTime * 1.1 + ip.z * 1.9 - ip.x * 0.7) * hgt * uGrassSway * 0.6 * gust;
        #endif`,
      );
  };
}

function makeGrass(): Painted<InstancedMesh> {
  const N = reduced ? 380 : 520;
  const material = legacyLit(new MeshStandardMaterial({ roughness: 1, vertexColors: true }));
  swayGrass(material);
  const inst = new InstancedMesh(bladeGeometry(), material, N);
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const s = new Vector3();
  const p = new Vector3();
  const shade: Array<number> = [];
  const rng = mulberry32(5);
  const which = [0, 1, 2, 3] as const;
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
    shade.push(pick(rng, which));
  }
  const greens = SHADE.greens.map(() => new Color());
  return {
    mesh: inst,
    paint(pal) {
      for (const [k, g] of SHADE.greens.entries()) {
        derive(pal.grassTip, MEADOW.grassTip, g, must(greens[k]));
      }
      for (const [i, k] of shade.entries()) {
        inst.setColorAt(i, must(greens[k]));
      }
      if (inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
    },
  };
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
  group.add(top.mesh, under.mesh, lip.mesh, grass.mesh);
  const roots = addRoots(group);
  const spill = makeSpill();
  group.add(spill.points);
  const grassN = grass.mesh.count;
  const island: Island = {
    group,
    top: top.mesh,
    paint(palette, look) {
      for (const part of [top, under, lip, grass]) {
        part.paint(palette);
      }
      derive(palette.rock, MEADOW.rock, SHADE.root, roots.root.color);
      roots.tip.color.setHex(look.rootTip);
      topU.uRipple.value = look.ripples;
      grass.mesh.count = Math.round(grassN * clamp01(look.grass));
      spill.color.value.setHex(look.spill);
      spill.bright.value = look.spillBright;
    },
  };
  island.paint(MEADOW, MEADOW_ISLAND);
  return island;
}
