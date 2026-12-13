/** The sky dome: a gradient with a sun glow and, at night, twinkling stars. */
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
        uniform vec3 uTop, uMid, uHor, uBot, uGlow, uSun;
        uniform float uNight, uTime;
        varying vec3 vDir;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 col = mix(uHor, uMid, smoothstep(-0.03, 0.13, y));
          col = mix(col, uTop, smoothstep(0.12, 0.7, y));
          col = mix(col, uBot, smoothstep(0.0, -0.45, y));
          float sd = max(dot(d, normalize(uSun)), 0.0);
          col += uGlow * (pow(sd, 12.0) * 0.28 + pow(sd, 90.0) * 0.45) * smoothstep(-0.3, 0.1, y);
          vec3 q = d * 210.0;
          vec3 id = floor(q);
          float s = h3(id);
          float star = step(0.9965, s) * smoothstep(0.42, 0.0, length(fract(q) - 0.5));
          star *= 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 40.0);
          col += vec3(1.0, 0.95, 0.85) * star * uNight * smoothstep(0.02, 0.35, y) * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
}
