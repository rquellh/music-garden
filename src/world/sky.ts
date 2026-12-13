/**
 * The sky dome: a gradient with a sun glow and soft rays at dusk, twinkling stars at night, a moon, and (in the
 * crystal hollow) a faint aurora.
 */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { Scene } from 'three';
import { TIME } from './shared.ts';

export const SUN_DIR = new Vector3(-0.55, 0.16, -0.82).normalize();

export const skyU = {
  uTop: { value: new Color() },
  uMid: { value: new Color() },
  uHor: { value: new Color() },
  uBot: { value: new Color() },
  uGlow: { value: new Color() },
  uSun: { value: SUN_DIR.clone() },
  uNight: { value: 0 },
  uTime: TIME,
  /** Where the moon is, its angular radius (radians), colour, and how much of it shows at dusk (0) and night. */
  uMoonDir: { value: new Vector3(0.5, 0.07, -0.86).normalize() },
  uMoonSize: { value: 0.035 },
  uMoonCol: { value: new Color(0xf4_ec_d8) },
  uMoonDusk: { value: 0 },
  uMoonNight: { value: 0.85 },
  /** Aurora strength and colour. */
  uAurora: { value: 0 },
  uAuroraCol: { value: new Color(0x7f_f0_d8) },
  /** Rays around the sun at dusk. */
  uRays: { value: 1 },
};

export function addSky(scene: Scene): void {
  const sky = new Mesh(
    new SphereGeometry(500, 48, 24),
    new ShaderMaterial({
      uniforms: skyU,
      side: BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHor, uBot, uGlow, uSun, uMoonDir, uMoonCol, uAuroraCol;
        uniform float uNight, uTime, uMoonSize, uMoonDusk, uMoonNight, uAurora, uRays;
        varying vec3 vDir;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 col = mix(uHor, uMid, smoothstep(-0.03, 0.13, y));
          col = mix(col, uTop, smoothstep(0.12, 0.7, y));
          col = mix(col, uBot, smoothstep(0.0, -0.45, y));
          vec3 sn = normalize(uSun);
          float sd = max(dot(d, sn), 0.0);
          float above = smoothstep(-0.3, 0.1, y);
          col += uGlow * (pow(sd, 12.0) * 0.28 + pow(sd, 90.0) * 0.45) * above;
          // Soft rays fanning from the sun, slowly turning.
          vec3 sx = normalize(cross(sn, vec3(0.0, 1.0, 0.0)));
          vec3 sy = cross(sx, sn);
          float ang = atan(dot(d, sy), dot(d, sx));
          float ray = 0.5 + 0.5 * sin(ang * 11.0 + sin(ang * 5.0 + uTime * 0.05) * 2.0 + uTime * 0.02);
          col += uGlow * pow(sd, 5.0) * ray * ray * 0.09 * uRays * (1.0 - uNight) * above;
          // Stars, each twinkling at its own pace.
          vec3 q = d * 210.0;
          vec3 id = floor(q);
          float s = h3(id);
          float star = step(0.9965, s) * smoothstep(0.42, 0.0, length(fract(q) - 0.5));
          float tw = sin(uTime * (1.0 + s * 3.0) + s * 40.0) * sin(uTime * (0.37 + s) + s * 13.0);
          star *= 0.55 + 0.45 * tw;
          col += vec3(1.0, 0.95, 0.85) * star * uNight * smoothstep(0.02, 0.35, y) * 0.9;
          // A low band of light along the horizon.
          col += uGlow * exp(-abs(y - 0.01) * 28.0) * 0.06;
          // The moon: a disc with soft maria and a halo.
          vec3 mn = normalize(uMoonDir);
          float md = acos(clamp(dot(d, mn), -1.0, 1.0));
          float vis = mix(uMoonDusk, uMoonNight, uNight);
          float disc = smoothstep(uMoonSize, uMoonSize * 0.92, md);
          vec3 mq = (d - mn) / uMoonSize;
          float maria = 0.86 + 0.14 * sin(mq.x * 5.0 + 1.3) * sin(mq.y * 4.0 - mq.z * 3.0);
          col = mix(col, uMoonCol * maria, disc * vis);
          col += uMoonCol * (exp(-md / (uMoonSize * 1.6)) * 0.12 + exp(-md / (uMoonSize * 7.0)) * 0.05) * vis;
          // Aurora: slow curtains high in the sky.
          if (uAurora > 0.0) {
            float az = atan(d.z, d.x);
            float band = smoothstep(0.12, 0.3, y) * smoothstep(0.75, 0.35, y);
            float wave = sin(az * 3.0 + uTime * 0.05 + sin(az * 7.0 - uTime * 0.08) * 0.8);
            float cur = pow(0.5 + 0.5 * sin(az * 23.0 + wave * 3.0), 3.0);
            float a = band * (0.5 + 0.5 * wave) * (0.4 + 0.6 * cur);
            col += mix(uAuroraCol, uAuroraCol.bgr, smoothstep(0.2, 0.6, y)) * a * uAurora * (0.35 + 0.65 * uNight);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
}
