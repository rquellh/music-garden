/**
 * The renderer, camera, orbit controls and bloom.
 *
 * The prototype ran on three.js r147, which did no colour management and used the old light units. To look the
 * same on r160, colour management is off, output is left as is (no sRGB encode), lights are scaled by PI and lit
 * materials use the old distance falloff (`legacyLit`), and the composer renders into 8-bit targets as r147 did.
 */
import {
  ColorManagement,
  FogExp2,
  LinearSRGBColorSpace,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector2,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import type { Material } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { reduced } from '../math.ts';
import type { Uniform } from '../types.ts';
import { DPR, POINT_SCALE } from './shared.ts';

ColorManagement.enabled = false;

/** r147 multiplied every light by PI; r160 does not. */
export const LIGHT_SCALE = Math.PI;

/** Gives a lit material r147's light falloff with distance. */
export function legacyLit<T extends Material>(material: T): T {
  material.defines = { ...material.defines, LEGACY_LIGHTS: '' };
  return material;
}

/** The parts of the renderer, composer and bloom the rest of the page uses (so tests can stand in for them). */
export interface Stage {
  renderer: Pick<WebGLRenderer, 'domElement' | 'setClearColor'>;
  scene: Scene;
  fog: FogExp2;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  composer: Pick<EffectComposer, 'render'>;
  bloom: Pick<UnrealBloomPass, 'strength'>;
  /** Sprite sizes: pixels per world unit at distance one. */
  pointScale: Uniform<number>;
  dpr: number;
  resize(): void;
}

/** Makes the stage, or returns null if WebGL is not available. */
export function createStage(canvas: HTMLCanvasElement): Stage | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const dpr = DPR;
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new Scene();
  const fog = new FogExp2(0x2a_55_52, 0.02);
  scene.fog = fog;
  const camera = new PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1200);
  camera.position.set(0, 5.4, 13);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = 1.38;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.6;
  controls.target.set(0, -0.2, 0);
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.35;

  const target = new WebGLRenderTarget(window.innerWidth * dpr, window.innerHeight * dpr);
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new Vector2(window.innerWidth, window.innerHeight),
    0.95,
    0.6,
    0.68,
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const pointScale = POINT_SCALE;
  let baseDist = 13.5;
  function resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    pointScale.value = (h * dpr) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    const nd = aspect >= 1.2 ? 13.5 : Math.min(27, 13.5 * Math.pow(1.2 / aspect, 0.8));
    const off = camera.position.clone().sub(controls.target);
    off.multiplyScalar(nd / baseDist);
    camera.position.copy(controls.target).add(off);
    baseDist = nd;
    controls.minDistance = nd * 0.6;
    controls.maxDistance = nd * 1.45;
  }

  return { renderer, scene, fog, camera, controls, composer, bloom, pointScale, dpr, resize };
}
