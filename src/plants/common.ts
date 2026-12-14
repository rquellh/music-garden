/** What all plants are made of: one shared shader that grows, sways, glows and wilts, and tapered tubes for stems. */
import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Rng } from '../math.ts';
import type { Burst, PlantBody, PlantMat } from '../types.ts';
import { FOGU, TIME } from '../world/shared.ts';

const PLANT_VS = `
  uniform float uTime, uSway, uSwayMul, uPhase, uBend, uWilt, uHeight, uGrow;
  uniform vec3 uOff;
  varying float vH;
  varying vec3 vN;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vec3 p = position;
    vec3 lp = p + uOff;
    float h = max(lp.y, 0.0);
    float hn = h / uHeight;
    // While growing: furled and twisted near the growing tip, a little swollen just below it, as if unfurling.
    if (uGrow < 0.999) {
      float front = uGrow * 1.03;
      float furl = smoothstep(front - 0.35, front, hn);
      float swell = smoothstep(front - 0.55, front - 0.3, hn) * (1.0 - smoothstep(front - 0.3, front - 0.08, hn));
      p.xz *= 1.0 + swell * 0.14;
      vec2 a = (p.xz + uOff.xz) * (1.0 - furl * 0.6);
      float tw = furl * 0.9;
      a = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * a;
      p.xz = a - uOff.xz;
    }
    float k = hn * hn * uHeight;
    float s1 = sin(uTime * 1.25 + uPhase + lp.x * 0.9) * uSway * uSwayMul + uBend * 0.32;
    float s2 = cos(uTime * 0.85 + uPhase * 1.7 + lp.z * 0.7) * uSway * uSwayMul * 0.6;
    p.x += s1 * k * 0.5;
    p.z += s2 * k * 0.5;
    p.x += uWilt * k * 0.35;
    p.y -= uWilt * k * 0.3;
    vH = hn;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const PLANT_FS = `
  uniform vec3 uColor, uColorTop, uEmissive;
  uniform float uGlow, uPulse, uGrow, uDim, uWilt, uSheen, uTrans, uFlat;
  varying float vH;
  varying vec3 vN;
  varying vec3 vW;
  #include <fog_pars_fragment>
  // The garden's light: a soft key from up and behind, a cool sky above and a faint warm bounce from the ground.
  const vec3 KEY_DIR = vec3(-0.3491, 0.8479, -0.399);
  const vec3 SKY = vec3(0.62, 0.78, 0.98);
  const vec3 BOUNCE = vec3(0.95, 0.74, 0.6);
  const vec3 SPEC = vec3(0.86, 0.94, 1.0);
  void main() {
    float lim = uGrow * 1.03;
    if (uGrow < 0.999 && vH > lim) discard;
    vec3 n;
    if (uFlat > 0.5) {
      // Facets: the face normal from screen derivatives, which always faces the camera.
      n = normalize(cross(dFdx(vW), dFdy(vW)));
    } else {
      n = normalize(vN);
      if (!gl_FrontFacing) n = -n;
    }
    vec3 v = normalize(cameraPosition - vW);
    float nl = dot(n, KEY_DIR);
    float nv = max(dot(n, v), 0.0);
    vec3 base = mix(uColor, uColorTop, clamp(vH, 0.0, 1.0));
    // Wrapped key and a sky-to-ground fill, about as bright overall as plain Lambert plus ambient.
    float wrap = max((nl + 0.5) / 1.5, 0.0);
    float up = n.y * 0.5 + 0.5;
    vec3 fill = mix(BOUNCE * 0.26, SKY * 0.3, up);
    vec3 col = base * (fill + 0.64 * wrap);
    // Light through thin leaves and petals, strongest when looking towards the key.
    float back = max(-nl, 0.0);
    float toward = dot(-v, KEY_DIR) * 0.5 + 0.5;
    float through = (back * 0.35 + back * toward * toward * 0.9) * uTrans;
    col += (uColorTop * 0.6 + uEmissive * 0.4) * through * 0.55;
    // Gentle sheen: a broad highlight, tighter on facets.
    vec3 hv = normalize(KEY_DIR + v);
    float spec = pow(max(dot(n, hv), 0.0), mix(22.0, 56.0, uFlat)) * step(0.0, nl);
    col += SPEC * spec * uSheen * 0.28;
    // Rim in the plant's own glow colour, kept below the bloom threshold unless it pulses.
    float rim = pow(1.0 - nv, 3.0);
    col += rim * (uEmissive * (0.32 + uPulse) + SKY * 0.05);
    col += uEmissive * (uGlow + uPulse * 1.7);
    float tip = (uGrow < 0.999) ? smoothstep(lim - 0.08, lim, vH) : 0.0;
    col += uEmissive * tip * 1.4;
    float g = dot(col, vec3(0.3, 0.5, 0.2));
    col = mix(col, vec3(g * 0.55, g * 0.45, g * 0.3), uWilt);
    col *= uDim;
    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
  }`;

export interface MatOptions {
  color: number;
  /** Colour at the top of the plant; the same as `color` if left out. */
  top?: number;
  emissive: number;
  glow?: number;
  /** Grows with the parts that appear later. */
  late?: boolean;
  /** Where this part sits, so that it sways with the stem below it. */
  off?: Vector3;
  swayMul?: number;
  /** Strength of the soft key-light highlight: 0 matte, 0.35 (default) leaves and stems, about 1 waxy or glassy. */
  sheen?: number;
  /** How much key light shines through from behind: 0 solid, 0.5 (default) leaves, about 1 thin petals. */
  translucency?: number;
  /** Faceted shading from face normals (crystals, cut stone), with a tighter highlight; default false. */
  flat?: boolean;
}

/** A material for one part of plant `p`, sharing its uniforms; it is added to `p.mats`. */
export function plantMat(p: PlantBody, o: MatOptions): PlantMat {
  const uGlow = { value: o.glow ?? 0 };
  const uPulse = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uSway: p.U.uSway,
      uPhase: p.U.uPhase,
      uBend: p.U.uBend,
      uWilt: p.U.uWilt,
      uHeight: p.U.uHeight,
      uDim: p.U.uDim,
      uGrow: o.late === true ? p.U.uLate : p.U.uGrow,
      uSwayMul: { value: o.swayMul ?? 1 },
      uOff: { value: (o.off ?? new Vector3()).clone() },
      uColor: { value: new Color(o.color) },
      uColorTop: { value: new Color(o.top ?? o.color) },
      uEmissive: { value: new Color(o.emissive) },
      uSheen: { value: o.sheen ?? 0.35 },
      uTrans: { value: o.translucency ?? 0.5 },
      uFlat: { value: o.flat === true ? 1 : 0 },
      uGlow,
      uPulse,
      ...FOGU,
    },
    vertexShader: PLANT_VS,
    fragmentShader: PLANT_FS,
    fog: true,
    side: DoubleSide,
  });
  const m: PlantMat = { material, baseGlow: o.glow ?? 0, uGlow, uPulse };
  p.mats.push(m);
  return m;
}

/** Builds a plant's meshes into `p.group` and sets its height and sway. */
export type Builder = (p: PlantBody, rng: Rng) => void;

/** How one plant type looks, grows and answers its notes. */
export interface PlantKind {
  build: Builder;
  /** Shows a note on the plant. */
  onNote(p: PlantBody, note: Note): void;
  /** Eases the pulses back down each frame. */
  animate(p: PlantBody, dt: number, look: Look): void;
  /** A little shake when its phrase is reseeded. */
  reseed(p: PlantBody): void;
}

/** A note to show: on which part (`idx`), how hard, for how long (pads), and whether the late parts have grown. */
export interface Note {
  idx: number;
  vel: number;
  dur: number | undefined;
  late: boolean;
  burst: Burst;
}

/** What `animate` needs besides the plant. */
export interface Look {
  /** Seconds, the shared clock. */
  t: number;
  /** Nothing is playing, so the plants glow softly on their own. */
  idle: boolean;
  glowBoost: number;
  twinkle: number;
}

const GLOW_VS = `
  varying vec2 vP;
  uniform float uRadius;
  void main() {
    vP = position.xz / uRadius;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const GLOW_FS = `
  uniform vec3 uEmissive;
  uniform float uGlow, uPulse, uGrow, uDim, uWilt, uTime, uPhase;
  varying vec2 vP;
  void main() {
    float d = length(vP);
    float a = smoothstep(1.0, 0.0, d);
    a *= a;
    float breathe = 0.85 + 0.15 * sin(uTime * 0.8 + uPhase);
    a *= uGrow * (1.0 - uWilt) * uDim * (uGlow * breathe + uPulse);
    gl_FragColor = vec4(uEmissive, a);
  }`;

const SHADOW_VS = `
  varying vec2 vP;
  #include <fog_pars_vertex>
  void main() {
    vP = position.xz;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

// Black with a soft radial falloff, normally blended so it darkens whatever ground is under it. It spreads from
// under the stem as the plant grows, lightens as it wilts, and fades into the fog like the ground does.
const SHADOW_FS = `
  uniform float uGrow, uDim, uWilt;
  varying vec2 vP;
  #include <fog_pars_fragment>
  void main() {
    float d = length(vP) / mix(0.35, 1.0, uGrow);
    float a = smoothstep(1.0, 0.1, d);
    a *= a;
    a *= 0.78 * smoothstep(0.0, 0.25, uGrow) * (1.0 - 0.45 * uWilt) * mix(0.6, 1.0, uDim);
    gl_FragColor = vec4(0.0, 0.0, 0.0, a);
    #include <fog_fragment>
  }`;

/** One unit disc lying flat, shared by every contact shadow. */
const SHADOW_DISC = new CircleGeometry(1, 24).rotateX(-Math.PI / 2).translate(0, 0.05, 0);

/** A soft dark contact shadow under plant `p`, drawn before its glow, so the plant sits on the ground. */
function contactShadow(p: PlantBody, radius: number): void {
  const material = new ShaderMaterial({
    uniforms: { uGrow: p.U.uGrow, uWilt: p.U.uWilt, uDim: p.U.uDim, ...FOGU },
    vertexShader: SHADOW_VS,
    fragmentShader: SHADOW_FS,
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const disc = new Mesh(SHADOW_DISC, material);
  disc.scale.setScalar(radius * 0.75);
  disc.renderOrder = 0.5;
  p.group.add(disc);
}

/** Each plant's ground glow, found by its group (the plant object itself is copied after building). */
const glows = new WeakMap<object, PlantMat>();

/**
 * A soft pool of light on the ground under plant `p`, over a dark contact shadow. Call at the end of `build`; it draws
 * no random numbers.
 */
export function groundGlow(p: PlantBody, color: number, radius: number, glow = 0.24): void {
  contactShadow(p, radius);
  const uGlow = { value: glow };
  const uPulse = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      uTime: TIME,
      uPhase: p.U.uPhase,
      uGrow: p.U.uGrow,
      uWilt: p.U.uWilt,
      uDim: p.U.uDim,
      uRadius: { value: radius },
      uEmissive: { value: new Color(color) },
      uGlow,
      uPulse,
    },
    vertexShader: GLOW_VS,
    fragmentShader: GLOW_FS,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const m: PlantMat = { material, baseGlow: glow, uGlow, uPulse };
  p.mats.push(m);
  glows.set(p.group, m);
  const disc = new Mesh(
    new CircleGeometry(radius, 28).rotateX(-Math.PI / 2).translate(0, 0.05, 0),
    material,
  );
  disc.renderOrder = 1;
  p.group.add(disc);
}

/** Brightens the ground glow with the plant's notes. Call from `animate`. */
export function glowFrame(p: PlantBody, glowBoost: number, extra = 0): void {
  const m = glows.get(p.group);
  if (!m) {
    return;
  }
  m.uGlow.value = m.baseGlow * (0.8 + glowBoost * 0.2);
  m.uPulse.value = Math.min(0.6, p.pulse * 0.35 + extra);
}
