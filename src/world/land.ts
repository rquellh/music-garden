/**
 * A land's look: recolours the sky, fog, lights, island, rocks, fireflies and pollen from its palette, and adds the
 * set pieces that make it more than a recolour (crystal clusters in the hollow, a big low moon over the dunes).
 */
import { Color, Group, Mesh, OctahedronGeometry, ShaderMaterial, Vector3 } from 'three';
import type { BufferGeometry, Object3D, Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LandId, LandPalette } from '../land.ts';
import { mulberry32 } from '../math.ts';
import type { Rng } from '../math.ts';
import { must } from '../must.ts';
import { fireflyColor, pollenAmount, pollenColor } from './fireflies.ts';
import { islandRadius, MEADOW_ISLAND, topHeight } from './island.ts';
import type { Island, IslandLook } from './island.ts';
import type { Lights } from './lights.ts';
import { rockMat, rockMeshes } from './rocks.ts';
import { FOGU, TIME } from './shared.ts';
import { skyU } from './sky.ts';
import type { Stage } from './stage.ts';
import { applyTimeOfDay, setPalette, timeOfDay } from './timeOfDay.ts';
import type { LightTints } from './timeOfDay.ts';

interface Moon {
  dir: readonly [number, number, number];
  /** Angular radius, radians. */
  size: number;
  color: number;
  dusk: number;
  night: number;
}

/** What each land changes beyond its palette. */
interface LandExtras {
  tints: LightTints;
  island: IslandLook;
  moon: Moon;
  aurora: number;
  rays: number;
  pollen: { color: number; amount: number };
  /** Multiplies the distant rocks' colours. */
  rockTint: readonly [number, number, number];
}

const EXTRAS: Record<LandId, LandExtras> = {
  meadow: {
    tints: { fill: 0x8f_c2_b4, warm: 0xff_c4_8a },
    island: MEADOW_ISLAND,
    moon: { dir: [0.5, 0.07, -0.86], size: 0.035, color: 0xd8_d0_bc, dusk: 0, night: 0.85 },
    aurora: 0,
    rays: 1,
    pollen: { color: 0xff_e8_b8, amount: 0.8 },
    rockTint: [1, 1, 1],
  },
  crystal: {
    tints: { fill: 0x9f_c8_f0, warm: 0xa8_e0_ff },
    island: {
      ripples: 0,
      grass: 0.75,
      rootTip: 0xa8_d8_ff,
      spill: 0xc8_ec_ff,
      spillBright: 0.55,
    },
    moon: { dir: [0.25, 0.1, -0.96], size: 0.028, color: 0xd8_ec_ff, dusk: 0.15, night: 0.8 },
    aurora: 0.55,
    rays: 0.5,
    pollen: { color: 0xd0_f0_ff, amount: 1 },
    rockTint: [0.75, 0.88, 1.25],
  },
  dunes: {
    tints: { fill: 0xc8_c0_b0, warm: 0xff_d0_a0 },
    island: {
      ripples: 1,
      grass: 0.3,
      rootTip: 0xff_d8_a8,
      spill: 0xe0_c8_a0,
      spillBright: 0.4,
    },
    moon: { dir: [0.36, 0.0, -0.93], size: 0.075, color: 0xc8_b0_8c, dusk: 0.75, night: 1 },
    aurora: 0,
    rays: 0.7,
    pollen: { color: 0xff_e4_c8, amount: 0.45 },
    rockTint: [1.45, 1.15, 0.9],
  },
};

/** A glowing crystal: deep at the root, bright at the tip, with a slow shimmer. */
function crystalMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uDeep: { value: new Color(0x24_40_a8) },
      uBright: { value: new Color(0x9f_e8_ff) },
      ...FOGU,
    },
    fog: true,
    vertexShader: `
      varying float vY;
      varying vec3 vN, vW;
      #include <fog_pars_vertex>
      void main() {
        vY = clamp(position.y * 0.6 + 0.5, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep, uBright;
      varying float vY;
      varying vec3 vN, vW;
      #include <fog_pars_fragment>
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float rim = pow(1.0 - abs(dot(n, v)), 2.0);
        float facet = 0.55 + 0.45 * abs(dot(n, normalize(vec3(-0.4, 0.8, -0.3))));
        float shimmer = 0.8 + 0.2 * sin(uTime * 0.9 + vW.x * 2.3 + vW.z * 1.7 + vW.y * 3.0);
        vec3 col = mix(uDeep, uBright, vY * vY) * facet * shimmer + uBright * rim * 0.45;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
}

/** A cluster of shards around a point, leaning out along `up`. */
function cluster(rng: Rng, n: number, size: number, mat: ShaderMaterial): Group {
  const g = new Group();
  const shard = new OctahedronGeometry(0.5, 0).scale(0.32, 1.5, 0.32);
  for (let i = 0; i < n; i++) {
    const m = new Mesh(shard, mat);
    const s = size * (i === 0 ? 1 : 0.4 + rng() * 0.5);
    m.scale.set(s, s * (0.8 + rng() * 0.5), s);
    m.position.set((rng() - 0.5) * size * 0.5, s * 0.25, (rng() - 0.5) * size * 0.5);
    m.rotation.set((rng() - 0.5) * 0.9, rng() * 6.28, (rng() - 0.5) * 0.9);
    g.add(m);
  }
  return g;
}

const Y = new Vector3(0, 1, 0);

function isMesh(o: Object3D): o is Mesh {
  return 'isMesh' in o && o.isMesh === true;
}

/** One mesh, in the parent's space, from all the meshes under `root` (which has no parent yet): one draw call. */
function bake(root: Object3D, mat: ShaderMaterial): Mesh {
  root.updateMatrixWorld(true);
  const parts: Array<BufferGeometry> = [];
  root.traverse((o) => {
    if (isMesh(o)) {
      parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
    }
  });
  return new Mesh(must(mergeGeometries(parts)), mat);
}

interface Crystals {
  show(on: boolean): void;
}

/** Crystals poking from the island's rim and rock, and from the distant rocks. */
function crystalPieces(island: Island): Crystals {
  const mat = crystalMaterial();
  const rng = mulberry32(808);
  const onIsland = new Group();
  const dir = new Vector3();
  for (let i = 0; i < 7; i++) {
    const th = (i / 7) * Math.PI * 2 + rng() * 0.5;
    const r = islandRadius(th) * 0.97;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const c = cluster(rng, 3 + Math.floor(rng() * 3), 0.42 + rng() * 0.3, mat);
    c.position.set(x, topHeight(x, z) - 0.08, z);
    dir.set(Math.cos(th) * 0.45, 1, Math.sin(th) * 0.45).normalize();
    c.quaternion.setFromUnitVectors(Y, dir);
    onIsland.add(c);
  }
  for (let i = 0; i < 6; i++) {
    const th = (i / 6) * Math.PI * 2 + 0.4 + rng() * 0.4;
    const depth = 0.8 + rng() * 1.6;
    const r = islandRadius(th) * (1 - depth / 5.6) * 0.98;
    const c = cluster(rng, 3 + Math.floor(rng() * 2), 0.28 + rng() * 0.2, mat);
    c.position.set(Math.cos(th) * r, -0.1 - depth, Math.sin(th) * r);
    dir.set(Math.cos(th), -0.35, Math.sin(th)).normalize();
    c.quaternion.setFromUnitVectors(Y, dir);
    onIsland.add(c);
  }
  const islandMesh = bake(onIsland, mat);
  island.group.add(islandMesh);
  const onRocks: Array<Mesh> = [];
  for (const [i, rock] of rockMeshes.entries()) {
    if (i % 3 === 0) {
      continue;
    }
    const c = cluster(rng, 3, 0.35, mat);
    c.position.set(0.1, 0.32, -0.1);
    const m = bake(c, mat);
    rock.add(m);
    onRocks.push(m);
  }
  return {
    show(on) {
      islandMesh.visible = on;
      for (const c of onRocks) {
        c.visible = on;
      }
    },
  };
}

export interface LandLook {
  /** Shows land `id`, coloured by `palette`, at the current time of day. */
  apply(palette: LandPalette, id: LandId): void;
}

export function createLandLook(
  _scene: Scene,
  stage: Stage,
  lights: Lights,
  island: Island,
): LandLook {
  let crystals: Crystals | null = null;
  return {
    apply(palette, id) {
      const x = EXTRAS[id];
      setPalette(palette, x.tints);
      island.paint(palette, x.island);
      fireflyColor.value.setHex(palette.firefly);
      pollenColor.value.setHex(x.pollen.color);
      pollenAmount.value = x.pollen.amount;
      skyU.uMoonDir.value.set(...x.moon.dir).normalize();
      skyU.uMoonSize.value = x.moon.size;
      skyU.uMoonCol.value.setHex(x.moon.color);
      skyU.uMoonDusk.value = x.moon.dusk;
      skyU.uMoonNight.value = x.moon.night;
      skyU.uAurora.value = x.aurora;
      skyU.uRays.value = x.rays;
      rockMat.color.setRGB(...x.rockTint);
      if (id === 'crystal' && !crystals) {
        crystals = crystalPieces(island);
      }
      crystals?.show(id === 'crystal');
      applyTimeOfDay(timeOfDay(), stage, lights);
    },
  };
}
