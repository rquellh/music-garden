/**
 * Effects for the bloom meter and travelling between lands: a celebration of rising petals and light, a small
 * island in the distance with a bridge of light to it, the glide and fade to the next land, and glowing threads
 * between plants in harmony.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  QuadraticBezierCurve3,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
} from 'three';
import type { Scene } from 'three';
import type { LandPalette } from '../land.ts';
import { clamp01, easeInOut, easeOutBack, lerp, reduced } from '../math.ts';
import { must } from '../must.ts';
import type { Uniform } from '../types.ts';
import { fireflyColor, sprite } from './fireflies.ts';
import { islandRadius, R, topHeight } from './island.ts';
import { DPR, POINT_SCALE, TIME } from './shared.ts';
import type { Stage } from './stage.ts';
import { legacyLit } from './stage.ts';
import { bloomBase } from './timeOfDay.ts';
import { derive, MEADOW } from './tint.ts';

export interface BloomFx {
  /** Short celebration when the bloom meter fills: petals and light rise from every plant, bloom swells. */
  celebrate(): void;
  /** Show (or with null hide) a small floating island in the distance, in the next land's colours, with a glowing path/bridge of light to it. */
  showPath(next: LandPalette | null): void;
  /** Camera glides toward the path, fades to the fog colour; calls onMidpoint while hidden (the game swaps the land there), then fades back in. Resolves when done. Reduced motion: a plain quick fade. */
  travel(onMidpoint: () => void): Promise<void>;
  /** Draw glowing threads between pairs of points (harmony links). strength 0..1 per pair. Replaces the previous set. */
  setThreads(pairs: ReadonlyArray<{ a: Vector3; b: Vector3; strength: number }>): void;
  update(dt: number, t: number): void;
}

/** Which way the next land lies. */
const PATH_TH = -0.75;
const FAR = new Vector3(Math.cos(PATH_TH) * 17, 0.9, Math.sin(PATH_TH) * 17);

const PETAL = 0xff_b8_d4;
const WARM = 0xff_f0_d0;

/** Petals and light rising off the island. */
interface Rise {
  spawn(n: number): void;
  update(dt: number): void;
}

function makeRise(scene: Scene): Rise {
  const N = 420;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const al = new Float32Array(N);
  const sz = new Float32Array(N);
  const life = new Float32Array(N);
  const max = new Float32Array(N);
  const g = new BufferGeometry();
  const posA = new BufferAttribute(pos, 3);
  const colA = new BufferAttribute(col, 3);
  const alA = new BufferAttribute(al, 1);
  const szA = new BufferAttribute(sz, 1);
  g.setAttribute('position', posA);
  g.setAttribute('aColor', colA);
  g.setAttribute('aAlpha', alA);
  g.setAttribute('aSize', szA);
  const m = new ShaderMaterial({
    uniforms: { uTex: { value: sprite }, uScale: POINT_SCALE, uMaxPx: { value: 24 * DPR } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uScale, uMaxPx;
      attribute vec3 aColor; attribute float aAlpha, aSize;
      varying vec3 vC; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, uMaxPx);
        vC = aColor; vA = aAlpha;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTex;
      varying vec3 vC; varying float vA;
      void main() { float a = texture2D(uTex, gl_PointCoord).r * vA; gl_FragColor = vec4(vC * a * 1.6, a); }`,
  });
  const pts = new Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  let live = 0;
  const c = new Color();
  const colors = [new Color(PETAL), new Color(WARM), fireflyColor.value];
  return {
    spawn(n) {
      for (let k = 0; k < n; k++) {
        const i = next;
        next = (next + 1) % N;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * islandRadius(th) * 0.9;
        const x = Math.cos(th) * r;
        const z = Math.sin(th) * r;
        pos[i * 3] = x;
        pos[i * 3 + 1] = topHeight(x, z) + Math.random() * 0.6;
        pos[i * 3 + 2] = z;
        vel[i * 3] = (Math.random() - 0.5) * 0.3;
        vel[i * 3 + 1] = 0.5 + Math.random() * 0.9;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
        c.copy(must(colors[k % colors.length]));
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
        const l = 2.2 + Math.random() * 2.4;
        life[i] = l;
        max[i] = l;
        sz[i] = k % 3 === 0 ? 0.11 + Math.random() * 0.08 : 0.05 + Math.random() * 0.05;
      }
      live = Math.min(N, live + n);
      colA.needsUpdate = true;
      szA.needsUpdate = true;
    },
    update(dt) {
      if (live === 0) {
        return;
      }
      let alive = 0;
      const t = TIME.value;
      for (let i = 0; i < N; i++) {
        const left = must(life[i]);
        if (left <= 0) {
          al[i] = 0;
          continue;
        }
        alive++;
        life[i] = left - dt;
        const y = must(pos[i * 3 + 1]);
        const swirl = Math.sin(t * 1.3 + i) * 0.35;
        pos[i * 3] = must(pos[i * 3]) + (must(vel[i * 3]) + Math.cos(y * 1.7 + i) * swirl) * dt;
        pos[i * 3 + 1] = y + must(vel[i * 3 + 1]) * dt;
        pos[i * 3 + 2] =
          must(pos[i * 3 + 2]) + (must(vel[i * 3 + 2]) + Math.sin(y * 1.5 + i) * swirl) * dt;
        const u = must(life[i]) / must(max[i]);
        al[i] = Math.max(0, Math.min(1, (1 - u) * 5) * u * (0.7 + 0.3 * Math.sin(t * 7 + i)));
      }
      live = alive;
      posA.needsUpdate = true;
      alA.needsUpdate = true;
    },
  };
}

/** A light that flows along a tube: brighter beads travelling from `uv.x` 0 to 1. */
interface Flow {
  material: ShaderMaterial;
  strength: Uniform<number>;
}

function flowMaterial(speed: number, beads: number): Flow {
  const strength = { value: 1 };
  const material = new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uColor: fireflyColor,
      uStrength: strength,
      uSpeed: { value: reduced ? speed * 0.3 : speed },
      uBeads: { value: beads },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uStrength, uSpeed, uBeads;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float bead = pow(0.5 + 0.5 * sin(vUv.x * uBeads - uTime * uSpeed), 6.0);
        float a = (0.35 + 0.65 * bead) * ends * uStrength;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
  return { material, strength };
}

interface Path {
  group: Group;
  far: Group;
  paint(p: LandPalette): void;
  strength: Uniform<number>;
  halo: Uniform<number>;
}

/** The small island in the distance and the bridge of light to it. */
function makePath(scene: Scene): Path {
  const group = new Group();
  const far = new Group();
  far.position.copy(FAR);
  const rockM = legacyLit(
    new MeshStandardMaterial({ color: MEADOW.rock, flatShading: true, roughness: 1 }),
  );
  const groundM = legacyLit(new MeshStandardMaterial({ color: MEADOW.ground, roughness: 1 }));
  const tuftM = legacyLit(new MeshStandardMaterial({ color: MEADOW.grassTip, roughness: 1 }));
  const lampM = new MeshBasicMaterial({ color: fireflyColor.value });
  far.add(new Mesh(new ConeGeometry(1.5, 2.8, 9).rotateX(Math.PI).translate(0, -1.45, 0), rockM));
  far.add(new Mesh(new CylinderGeometry(1.55, 1.5, 0.16, 20).translate(0, -0.03, 0), groundM));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4;
    const h = 0.35 + (i % 2) * 0.25;
    const tuft = new Mesh(new ConeGeometry(0.16, h, 6).translate(0, h / 2, 0), tuftM);
    tuft.position.set(Math.cos(a) * 0.8, 0.04, Math.sin(a) * 0.8);
    far.add(tuft);
  }
  const lamp = new Mesh(new SphereGeometry(0.09, 10, 8), lampM);
  lamp.position.set(0, 0.5, 0);
  far.add(lamp);
  group.add(far);
  const r0 = islandRadius(PATH_TH) * 1.02;
  const start = new Vector3(Math.cos(PATH_TH) * r0, 0.08, Math.sin(PATH_TH) * r0);
  const end = FAR.clone().add(
    new Vector3(-Math.cos(PATH_TH) * 1.4, 0.05, -Math.sin(PATH_TH) * 1.4),
  );
  const mid = start.clone().lerp(end, 0.5);
  mid.y += 1.1;
  const curve = new CatmullRomCurve3([
    start,
    start.clone().lerp(mid, 0.5).setY(0.7),
    mid,
    mid.clone().lerp(end, 0.5).setY(0.75),
    end,
  ]);
  const { material, strength } = flowMaterial(2.2, 60);
  group.add(new Mesh(new TubeGeometry(curve, 80, 0.045, 5, false), material));
  const halo = flowMaterial(2.2, 60);
  group.add(new Mesh(new TubeGeometry(curve, 80, 0.12, 6, false), halo.material));
  group.visible = false;
  scene.add(group);
  const c = new Color();
  return {
    group,
    far,
    strength,
    halo: halo.strength,
    paint(p) {
      rockM.color.setHex(p.rock);
      rockM.emissive.setHex(p.rock).multiplyScalar(0.3);
      groundM.color.setHex(p.ground);
      groundM.emissive.setHex(p.ground).multiplyScalar(0.3);
      derive(p.grassTip, MEADOW.grassTip, 0x7a_9a_50, c);
      tuftM.color.copy(c);
      lampM.color.setHex(p.firefly);
    },
  };
}

interface Veil {
  mesh: Mesh;
  color: Color;
  alpha: Uniform<number>;
}

/** A flat colour over the whole view, for fading. */
function makeVeil(scene: Scene): Veil {
  const color = new Color();
  const alpha = { value: 0 };
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { uColor: { value: color }, uAlpha: alpha },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader:
        'uniform vec3 uColor; uniform float uAlpha; void main() { gl_FragColor = vec4(uColor, uAlpha); }',
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 1_000_000;
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, color, alpha };
}

interface Thread {
  key: string;
  mesh: Mesh<TubeGeometry, ShaderMaterial>;
  strength: Uniform<number>;
}

const threadKey = (a: Vector3, b: Vector3): string =>
  [a.x, a.y, a.z, b.x, b.y, b.z].map((v) => v.toFixed(2)).join(',');

/** Glowing arcs between plants; rebuilt only when the pairs change, otherwise just re-lit. */
function makeThreads(scene: Scene): BloomFx['setThreads'] {
  const group = new Group();
  scene.add(group);
  let current: Array<Thread> = [];
  return (pairs) => {
    const keys = pairs.map((p) => threadKey(p.a, p.b));
    const same = keys.length === current.length && keys.every((k, i) => k === current[i]?.key);
    if (!same) {
      for (const th of current) {
        group.remove(th.mesh);
        th.mesh.geometry.dispose();
        th.mesh.material.dispose();
      }
      current = pairs.map((p, i) => {
        const d = p.a.distanceTo(p.b);
        const mid = p.a.clone().lerp(p.b, 0.5);
        mid.y += 0.35 + d * 0.18;
        const curve = new QuadraticBezierCurve3(p.a.clone(), mid, p.b.clone());
        const { material, strength } = flowMaterial(1.6, 10 + d * 6);
        const mesh = new Mesh(new TubeGeometry(curve, 28, 0.02, 4, false), material);
        group.add(mesh);
        return { key: must(keys[i]), mesh, strength };
      });
    }
    for (const [i, p] of pairs.entries()) {
      must(current[i]).strength.value = clamp01(p.strength) * 0.8;
    }
  };
}

/** A journey in progress. */
interface Trip {
  u: number;
  phase: 'out' | 'hold' | 'in';
  onMidpoint: () => void;
  done: () => void;
  target0: Vector3;
  cam0: Vector3;
  from: Color;
  autoRotate: boolean;
}

const GLIDE = reduced ? 0.35 : 2.4;
const HOLD = reduced ? 0.15 : 0.45;
const FADE_IN = reduced ? 0.35 : 1.1;
const UP = new Vector3(0, 1, 0);

/** Glides the camera toward the far island, `e` of the way: turning to face it and drifting out over the edge. */
function glide(stage: Stage, tr: Trip, e: number): void {
  const { camera, controls } = stage;
  const off = tr.cam0.clone().sub(tr.target0);
  let dAz = Math.atan2(-FAR.x, -FAR.z) - Math.atan2(off.x, off.z);
  dAz -= Math.round(dAz / (Math.PI * 2)) * Math.PI * 2;
  off.applyAxisAngle(UP, dAz * e);
  const tgt = new Vector3(FAR.x, 0, FAR.z)
    .normalize()
    .multiplyScalar(R * 1.6 * e * e)
    .add(tr.target0);
  tgt.y += 0.6 * e;
  controls.target.copy(tgt);
  camera.position.copy(tgt).add(off);
  camera.lookAt(tgt);
}

interface Traveller {
  start(onMidpoint: () => void): Promise<void>;
  update(dt: number): void;
}

function makeTraveller(scene: Scene, stage: Stage): Traveller {
  const veil = makeVeil(scene);
  let trip: Trip | null = null;

  function finish(tr: Trip): void {
    veil.alpha.value = 0;
    veil.mesh.visible = false;
    stage.controls.enabled = true;
    stage.controls.autoRotate = tr.autoRotate;
    trip = null;
    tr.done();
  }

  function out(tr: Trip, dt: number): void {
    tr.u = Math.min(1, tr.u + dt / GLIDE);
    if (!reduced) {
      glide(stage, tr, easeInOut(tr.u));
    }
    veil.color.copy(tr.from);
    veil.alpha.value = reduced ? tr.u : clamp01((tr.u - 0.35) / 0.6);
    if (tr.u < 1) {
      return;
    }
    veil.alpha.value = 1;
    stage.controls.target.copy(tr.target0);
    stage.camera.position.copy(tr.cam0);
    stage.camera.lookAt(tr.target0);
    tr.onMidpoint();
    tr.phase = 'hold';
    tr.u = 0;
  }

  return {
    start(onMidpoint) {
      if (trip) {
        finish(trip);
      }
      return new Promise<void>((resolve) => {
        trip = {
          u: 0,
          phase: 'out',
          onMidpoint,
          done: resolve,
          target0: stage.controls.target.clone(),
          cam0: stage.camera.position.clone(),
          from: stage.fog.color.clone(),
          autoRotate: stage.controls.autoRotate,
        };
        stage.controls.enabled = false;
        veil.mesh.visible = true;
      });
    },

    update(dt) {
      const tr = trip;
      if (!tr) {
        return;
      }
      stage.controls.autoRotate = false;
      if (tr.phase === 'out') {
        out(tr, dt);
      } else if (tr.phase === 'hold') {
        tr.u = Math.min(1, tr.u + dt / HOLD);
        veil.color.copy(tr.from).lerp(stage.fog.color, easeInOut(tr.u));
        if (tr.u >= 1) {
          tr.phase = 'in';
          tr.u = 0;
        }
      } else {
        tr.u = Math.min(1, tr.u + dt / FADE_IN);
        veil.color.copy(stage.fog.color);
        veil.alpha.value = 1 - easeInOut(tr.u);
        if (tr.u >= 1) {
          finish(tr);
        }
      }
    },
  };
}

export function createBloomFx(scene: Scene, stage: Stage): BloomFx {
  const rise = makeRise(scene);
  const path = makePath(scene);
  const traveller = makeTraveller(scene, stage);
  const setThreads = makeThreads(scene);
  let swell = 0;
  /** 0 hidden to 1 shown, and where it is heading. */
  let pathShow = 0;
  let pathGoal = 0;

  return {
    celebrate() {
      rise.spawn(reduced ? 140 : 320);
      swell = 1;
    },

    showPath(next) {
      if (next) {
        path.paint(next);
        path.group.visible = true;
        pathGoal = 1;
      } else {
        pathGoal = 0;
      }
    },

    travel: (onMidpoint) => traveller.start(onMidpoint),

    setThreads,

    update(dt) {
      rise.update(dt);
      if (swell > 0) {
        swell = Math.max(0, swell - dt / 2.6);
        stage.bloom.strength = bloomBase() * (1 + 0.6 * Math.sin(Math.PI * (1 - swell)));
      }
      if (pathShow !== pathGoal) {
        const step = dt / 1.6;
        pathShow =
          pathGoal > pathShow ? Math.min(1, pathShow + step) : Math.max(0, pathShow - step);
        if (pathShow === 0) {
          path.group.visible = false;
        }
      }
      if (path.group.visible) {
        const s = easeOutBack(pathShow);
        path.far.position.y =
          lerp(FAR.y - 3, FAR.y, s) + (reduced ? 0 : Math.sin(TIME.value * 0.4) * 0.1);
        path.far.scale.setScalar(lerp(0.5, 1, clamp01(s)));
        path.strength.value = easeInOut(pathShow);
        path.halo.value = path.strength.value * 0.35;
      }
      traveller.update(dt);
    },
  };
}
