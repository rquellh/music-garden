/**
 * The renderer, camera, orbit controls and bloom.
 *
 * The prototype ran on three.js r147, which did no colour management and used the old light units. To look the
 * same on r160, colour management is off, output is left as is (no sRGB encode), lights are scaled by PI and lit
 * materials use the old distance falloff (`legacyLit`), and the composer renders into 8-bit targets as r147 did.
 *
 * The scene is drawn into the composer's target, not the canvas, so the antialiasing is the target's (MSAA on WebGL2);
 * the canvas has none. How sharp the picture is, how many samples and how big the bloom are set by the quality tier
 * (`setQuality`, from `quality.ts`). The last pass copies the picture to the screen with a soft vignette and grade.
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
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { reduced } from '../math.ts';
import type { Uniform } from '../types.ts';
import type { Tier } from './quality.ts';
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
  renderer: Pick<WebGLRenderer, 'domElement' | 'setClearColor' | 'compile'>;
  scene: Scene;
  fog: FogExp2;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  composer: Pick<EffectComposer, 'render'>;
  bloom: Pick<UnrealBloomPass, 'strength'>;
  /** Sprite sizes: pixels per world unit at distance one. */
  pointScale: Uniform<number>;
  /** The pixel ratio the page started with; sprite size limits are set from it. */
  dpr: number;
  resize(): void;
  /** Draws at a quality tier's sharpness, multisampling and bloom size. */
  setQuality(tier: StageQuality): void;
}

export type StageQuality = Pick<Tier, 'pixelRatio' | 'msaa' | 'bloom'>;

/** The bloom's look, as tuned at one bloom pixel a CSS pixel. */
const BLOOM_STRENGTH = 0.95;
const BLOOM_RADIUS = 0.6;
const BLOOM_THRESHOLD = 0.68;

/**
 * The final pass: what OutputPass did here (linear in, linear out, no tone mapping: a copy), with a soft vignette and
 * a very gentle grade, the deepest shadows lifted a touch toward the fog's teal and a little contrast.
 */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    uLift: { value: [0x2a / 255, 0x55 / 255, 0x52 / 255] },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uLift;
    varying vec2 vUv;
    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      // A little contrast about the picture's middle grey, then the darkest tones lifted toward the fog.
      col = max((col - 0.3) * 1.05 + 0.3, 0.0);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col += uLift * 0.07 * (1.0 - smoothstep(0.0, 0.25, l));
      // A soft vignette, only in the far corners.
      vec2 d = (vUv - 0.5) * 1.4;
      col *= 1.0 - 0.2 * smoothstep(0.35, 1.0, dot(d, d));
      // Half a step of noise, so the 8-bit sky gradient does not band.
      col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

/** Makes the stage, or returns null if WebGL is not available. */
export function createStage(canvas: HTMLCanvasElement): Stage | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const dpr = DPR;
  let pixelRatio = dpr;
  let bloomShare = 0.5;
  renderer.setPixelRatio(pixelRatio);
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

  const msaa = renderer.capabilities.isWebGL2 ? 4 : 0;
  const target = new WebGLRenderTarget(window.innerWidth * dpr, window.innerHeight * dpr, {
    samples: msaa,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new Vector2(window.innerWidth, window.innerHeight),
    BLOOM_STRENGTH,
    BLOOM_RADIUS,
    BLOOM_THRESHOLD,
  );
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(FINISH));

  /** Sizes the bloom from the drawing buffer; the composer sizes every pass to the full buffer first. */
  function sizeBloom(w: number, h: number): void {
    // Smaller mips spread the glow wider on screen: weigh the finer ones a little more to keep it as tuned.
    const perCss = pixelRatio * bloomShare;
    bloom.radius = Math.max(0.4, BLOOM_RADIUS + 0.1 * Math.log2(Math.min(1, perCss)));
    bloom.setSize(
      Math.max(1, Math.round(w * pixelRatio * bloomShare)),
      Math.max(1, Math.round(h * pixelRatio * bloomShare)),
    );
  }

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
    sizeBloom(w, h);
    pointScale.value = (h * pixelRatio) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    const nd = aspect >= 1.2 ? 13.5 : Math.min(27, 13.5 * Math.pow(1.2 / aspect, 0.8));
    const off = camera.position.clone().sub(controls.target);
    off.multiplyScalar(nd / baseDist);
    camera.position.copy(controls.target).add(off);
    baseDist = nd;
    controls.minDistance = nd * 0.6;
    controls.maxDistance = nd * 1.45;
  }

  function setQuality(tier: StageQuality): void {
    pixelRatio = Math.min(tier.pixelRatio, dpr);
    bloomShare = tier.bloom;
    const samples = Math.min(tier.msaa, msaa);
    if (samples !== target.samples) {
      // A render target cannot change its samples once made: let three make it again on the next frame.
      target.samples = samples;
      target.dispose();
    }
    renderer.setPixelRatio(pixelRatio);
    composer.setPixelRatio(pixelRatio);
    resize();
  }

  return {
    renderer,
    scene,
    fog,
    camera,
    controls,
    composer,
    bloom,
    pointScale,
    dpr,
    resize,
    setQuality,
  };
}
