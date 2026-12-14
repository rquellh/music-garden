/** Glowing points: fireflies drifting around the island, pollen floating over it, and bursts of sparks. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Points,
  ShaderMaterial,
} from 'three';
import type { Scene, Vector3 } from 'three';
import { mulberry32, reduced } from '../math.ts';
import { must } from '../must.ts';
import type { Burst, Uniform } from '../types.ts';
import { TIME } from './shared.ts';

/** A soft round dot. */
function makeSprite(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = must(c.getContext('2d'));
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export const sprite = makeSprite();

/** How bright the fireflies are; the time of day sets it. */
export const fireflyBright: Uniform<number> = { value: 1 };
/** The fireflies' colour; each land sets it. */
export const fireflyColor: Uniform<Color> = { value: new Color(0xff_d9_8a) };
/** The pollen's colour and how much of it shows; each land sets them. */
export const pollenColor: Uniform<Color> = { value: new Color(0xff_e8_b8) };
export const pollenAmount: Uniform<number> = { value: 1 };

export function addFireflies(scene: Scene, pointScale: Uniform<number>, dpr: number): void {
  // A few, not a swarm: they should read as a quiet accent around the island.
  const N = 44;
  const pos = new Float32Array(N * 3);
  const ph = new Float32Array(N);
  const sz = new Float32Array(N);
  const rng = mulberry32(9);
  for (let i = 0; i < N; i++) {
    const a = rng() * Math.PI * 2;
    const r = 1.5 + Math.sqrt(rng()) * 9;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = -3 + rng() * 8;
    pos[i * 3 + 2] = Math.sin(a) * r;
    ph[i] = rng();
    sz[i] = 0.045 + rng() * 0.06;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new BufferAttribute(ph, 1));
  g.setAttribute('aSize', new BufferAttribute(sz, 1));
  const m = new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uTex: { value: sprite },
      uScale: pointScale,
      uBright: fireflyBright,
      uMotion: { value: reduced ? 0.25 : 1 },
      uColor: fireflyColor,
      uMaxPx: { value: 8 * dpr },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uTime, uScale, uBright, uMotion, uMaxPx;
      attribute float aPhase, aSize;
      varying float vA;
      void main() {
        vec3 p = position;
        float t = uTime * uMotion;
        p.x += sin(t * 0.3 + aPhase * 6.28) * 0.7;
        p.y += sin(t * 0.45 + aPhase * 12.0) * 0.45;
        p.z += cos(t * 0.27 + aPhase * 9.0) * 0.7;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, uMaxPx);
        vA = (0.12 + 0.88 * pow(0.5 + 0.5 * sin(uTime * (0.8 + aPhase) + aPhase * 40.0), 4.0)) * uBright * 0.8;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec3 uColor;
      varying float vA;
      void main() { float a = texture2D(uTex, gl_PointCoord).r * vA; gl_FragColor = vec4(uColor * a * 1.6, a); }`,
  });
  const pts = new Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  scene.add(makePollen(pointScale, dpr));
}

/** Specks of pollen and tiny petals drifting up over the island and fading. Moves on the shared clock alone. */
function makePollen(pointScale: Uniform<number>, dpr: number): Points {
  const N = 60;
  const pos = new Float32Array(N * 3);
  const ph = new Float32Array(N);
  const sz = new Float32Array(N);
  const rng = mulberry32(61);
  for (let i = 0; i < N; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 4.6;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = rng() * 3;
    pos[i * 3 + 2] = Math.sin(a) * r;
    ph[i] = rng();
    sz[i] = 0.025 + rng() * rng() * 0.06;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new BufferAttribute(ph, 1));
  g.setAttribute('aSize', new BufferAttribute(sz, 1));
  const m = new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uTex: { value: sprite },
      uScale: pointScale,
      uAmount: pollenAmount,
      uMotion: { value: reduced ? 0.3 : 1 },
      uColor: pollenColor,
      uMaxPx: { value: 6 * dpr },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uTime, uScale, uAmount, uMotion, uMaxPx;
      attribute float aPhase, aSize;
      varying float vA;
      void main() {
        float t = uTime * uMotion;
        float u = fract(position.y / 3.0 + t * (0.012 + aPhase * 0.012));
        vec3 p = position;
        p.y = u * 3.0 - 0.1;
        p.x += sin(t * 0.21 + aPhase * 6.28 + u * 4.0) * 0.5;
        p.z += cos(t * 0.17 + aPhase * 9.0 + u * 3.0) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, uMaxPx);
        float flick = 0.6 + 0.4 * sin(uTime * (1.5 + aPhase * 2.0) + aPhase * 30.0);
        vA = smoothstep(0.0, 0.15, u) * smoothstep(1.0, 0.6, u) * flick * uAmount * step(aPhase, uAmount);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec3 uColor;
      varying float vA;
      void main() { float a = texture2D(uTex, gl_PointCoord).r * vA; gl_FragColor = vec4(uColor * a * 0.9, a); }`,
  });
  const pts = new Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

export function createBurst(scene: Scene, pointScale: Uniform<number>): Burst {
  const N = 360;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const al = new Float32Array(N);
  const sz = new Float32Array(N);
  const vel = new Float32Array(N * 3);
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
    uniforms: { uTex: { value: sprite }, uScale: pointScale },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uScale;
      attribute vec3 aColor; attribute float aAlpha, aSize;
      varying vec3 vC; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / -mv.z;
        vC = aColor; vA = aAlpha;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTex;
      varying vec3 vC; varying float vA;
      void main() { float a = texture2D(uTex, gl_PointCoord).r * vA; gl_FragColor = vec4(vC * a * 1.8, a); }`,
  });
  const pts = new Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  const c = new Color();

  function spawn(at: Vector3, color: number, count: number, speed: number, rise: number): void {
    c.set(color);
    for (let k = 0; k < count; k++) {
      const i = next;
      next = (next + 1) % N;
      pos[i * 3] = at.x;
      pos[i * 3 + 1] = at.y;
      pos[i * 3 + 2] = at.z;
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.3) * 1.4;
      const sp = speed * (0.4 + Math.random() * 0.8);
      vel[i * 3] = Math.cos(a) * Math.cos(e) * sp;
      vel[i * 3 + 1] = Math.sin(e) * sp + rise;
      vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * sp;
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      const l = 1.2 + Math.random() * 1.6;
      max[i] = l;
      life[i] = l;
      sz[i] = 0.07 + Math.random() * 0.08;
    }
    colA.needsUpdate = true;
    szA.needsUpdate = true;
  }

  function update(dt: number, t: number): void {
    const damp = Math.exp(-dt * 1.6);
    for (let i = 0; i < N; i++) {
      const left = must(life[i]);
      if (left <= 0) {
        al[i] = 0;
        continue;
      }
      life[i] = left - dt;
      const vx = must(vel[i * 3]) * damp + Math.sin(t * 2 + i) * 0.25 * dt;
      const vy = must(vel[i * 3 + 1]) * damp + 0.12 * dt;
      const vz = must(vel[i * 3 + 2]) * damp + Math.cos(t * 1.7 + i) * 0.25 * dt;
      vel[i * 3] = vx;
      vel[i * 3 + 1] = vy;
      vel[i * 3 + 2] = vz;
      pos[i * 3] = must(pos[i * 3]) + vx * dt;
      pos[i * 3 + 1] = must(pos[i * 3 + 1]) + vy * dt;
      pos[i * 3 + 2] = must(pos[i * 3 + 2]) + vz * dt;
      const u = must(life[i]) / must(max[i]);
      al[i] = Math.max(0, Math.min(1, (1 - u) * 6) * u * (0.6 + 0.4 * Math.sin(t * 9 + i)));
    }
    posA.needsUpdate = true;
    alA.needsUpdate = true;
  }

  return { spawn, update };
}
