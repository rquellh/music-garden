// The fakes at the page's edges: the picture, the sound, and the screen's clock, and the few things jsdom lacks.
// A test reads what the page asked of them, and sets what they would do on their own.
import { FogExp2, PerspectiveCamera, Scene } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { vi } from 'vitest';
import type { LandScale } from '../../src/land.ts';
import type { Listener, Sound } from '../../src/music/transport.ts';
import type { Uniform } from '../../src/types.ts';
import type { Stage } from '../../src/world/stage.ts';

/**
 * The picture: a real scene, camera and orbit controls, so taps find the island and the plants as they would, but
 * no WebGL. Drawing a frame only brings every object's place up to date, as a real render does first.
 */
export class FakeStage implements Stage {
  readonly scene = new Scene();
  readonly fog = new FogExp2(0x2a_55_52, 0.02);
  readonly camera = new PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1200);
  readonly controls: OrbitControls;
  readonly renderer: Stage['renderer'];
  readonly composer: Stage['composer'];
  readonly bloom = { strength: 1 };
  readonly pointScale: Uniform<number> = { value: 1 };
  readonly dpr = 1;
  /** How many frames have been drawn. */
  drawn = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.scene.fog = this.fog;
    this.camera.position.set(0, 5.4, 13);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, -0.2, 0);
    this.controls.update();
    this.renderer = { domElement: canvas, setClearColor() {}, compile: () => new Set() };
    this.composer = {
      render: () => {
        this.scene.updateMatrixWorld();
        this.camera.updateMatrixWorld();
        this.drawn++;
      },
    };
  }

  setQuality(): void {}

  resize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }
}

/** The sound. It does what the real one does to the garden (`playing`), and keeps what it was asked. */
export class FakeSound implements Sound {
  /** Set to make begin() fail, as when the browser will not start audio. */
  broken = false;
  status: 'silent' | 'playing' | 'paused' = 'silent';
  tempo: number | null = null;
  volume: number | null = null;
  /** Every scale it was moved to, with its crossfade in seconds. */
  lands: Array<{ scale: LandScale; fade: number }> = [];
  /** How many bloom swells it played. */
  blooms = 0;
  readonly #garden: Listener;

  constructor(garden: Listener) {
    this.#garden = garden;
  }

  async begin(tempo: number, volume: number): Promise<boolean> {
    await Promise.resolve();
    if (this.broken) {
      return false;
    }
    if (this.status === 'silent') {
      this.tempo = tempo;
      this.volume = volume;
      this.status = 'playing';
      this.#garden.playing = true;
    }
    return true;
  }

  started(): boolean {
    return this.status !== 'silent';
  }

  togglePlay(): boolean {
    this.status = this.status === 'playing' ? 'paused' : 'playing';
    this.#garden.playing = this.status === 'playing';
    return this.#garden.playing;
  }

  setTempo(bpm: number): void {
    this.tempo = bpm;
  }

  setVolume(percent: number): void {
    this.volume = percent;
  }

  setLand(scale: LandScale, fade: number): void {
    this.lands.push({ scale, fade });
  }

  bloom(): void {
    this.blooms++;
  }
}

/** The screen and the clock: time, and the page's timeouts with it, moves only when a test says. */
export class FakeFrames {
  #now = 0;
  #waiting: Array<FrameRequestCallback> = [];

  install(): void {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('performance', { now: () => this.#now });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      this.#waiting.push(callback),
    );
  }

  /** Draw a frame every 50 ms for this many seconds. (The page counts at most 50 ms a frame.) */
  advance(seconds: number): void {
    for (let i = 0; i < Math.round(seconds * 20); i++) {
      this.#now += 50;
      vi.advanceTimersByTime(50);
      for (const callback of this.#waiting.splice(0)) {
        callback(this.#now);
      }
    }
  }
}

/** Puts a stand-in on a prototype jsdom left without one. */
function fill(proto: HTMLCanvasElement | Element, name: string, value: unknown): void {
  Object.defineProperty(proto, name, { value, configurable: true, writable: true });
}

/** What jsdom does not do: draw on a 2D canvas, lay out the canvas, and capture a pointer. Once a file. */
export function fillGaps(): void {
  // The page draws one soft dot for the fireflies, which no test looks at.
  const dot = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, fillStyle: '' };
  fill(HTMLCanvasElement.prototype, 'getContext', () => dot);
  // The canvas fills the window, as the page's styles make it.
  fill(
    HTMLCanvasElement.prototype,
    'getBoundingClientRect',
    () => new DOMRect(0, 0, window.innerWidth, window.innerHeight),
  );
  // The orbit controls capture the pointer they follow.
  fill(Element.prototype, 'setPointerCapture', () => {});
  fill(Element.prototype, 'releasePointerCapture', () => {});
  fill(Element.prototype, 'hasPointerCapture', () => false);
}
