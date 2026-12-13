/** The plants on the island: planting, growing, wilting away, and what they do when they play. */
import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { Object3D, Scene } from 'three';
import {
  clamp,
  clamp01,
  easeInOut,
  easeOutBack,
  easeOutCubic,
  lerp,
  mulberry32,
  reduced,
} from '../math.ts';
import { updateMix } from '../music/mixer.ts';
import { genPhrase } from '../music/phrases.ts';
import { attachAudio, detachAudio } from '../music/player.ts';
import type { NoteHandler } from '../music/player.ts';
import type { AudioGraph, Burst, Plant, PlantBody, PlantType } from '../types.ts';
import { R, topHeight } from '../world/island.ts';
import { TIME } from '../world/shared.ts';
import { MAX_PLANTS, TYPES } from './catalog.ts';
import { KINDS } from './kinds.ts';

export interface GardenOptions {
  scene: Scene;
  burst: Burst;
  /** The number of plants changed. */
  onChange: () => void;
  /** A plant started to wilt away. */
  onRemove: (p: Plant) => void;
  /** A plant played a note, on the frame it sounds. */
  onNote?: NoteHandler;
}

/** How far grown a plant is, 0 to 1 over its first 30 seconds; `now` is performance.now(). */
export const maturity = (p: Plant, now: number): number => clamp01((now - p.born) / 1000 / 30);

export class Garden {
  readonly plants: Array<Plant> = [];
  /** Set once the audio has started. */
  audio: AudioGraph | null = null;
  /** Whether the transport is running; idle plants glow softly on their own. */
  playing = false;
  readonly #dying: Array<Plant> = [];
  readonly #o: GardenOptions;
  #nextId = 1;

  constructor(options: GardenOptions) {
    this.#o = options;
  }

  /** Shows a note on a plant. Called on the frame the note sounds. */
  readonly noteVisual = (p: Plant, idx: number, vel: number, dur?: number): void => {
    if (p.wilting) {
      return;
    }
    const late = p.U.uLate.value > 0.9;
    p.pulse = Math.max(p.pulse, vel);
    KINDS[p.type].onNote(p, { idx, vel, dur, late, burst: this.#o.burst });
    this.#o.onNote?.(p, idx, vel, dur);
  };

  /** Plants a seed at (x, z), as if planted `ageSec` seconds ago. */
  createPlant(type: PlantType, x: number, z: number, seed: number, ageSec = 0): Plant {
    const y = topHeight(x, z);
    const group = new Group();
    group.position.set(x, y - 0.02, z);
    const rng = mulberry32(seed ^ 0x5b_d1_e9_95);
    group.rotation.y = rng() * Math.PI * 2;
    const dist = clamp01(Math.hypot(x, z) / R);
    const body: PlantBody = {
      id: this.#nextId++,
      type,
      seed,
      x,
      z,
      dist,
      pan: clamp(x / R, -1, 1) * 0.85,
      group,
      mats: [],
      pulseMats: [],
      heads: [],
      caps: [],
      berries: [],
      U: {
        uSway: { value: 0.06 },
        uPhase: { value: rng() * 6.28 },
        uBend: { value: 0 },
        uWilt: { value: 0 },
        uGrow: { value: 0 },
        uLate: { value: 0 },
        uHeight: { value: 1 },
        uDim: { value: 1 },
      },
      born: performance.now() - ageSec * 1000,
      muted: false,
      wilting: false,
      wiltT: 0,
      pulse: 0,
      breath: 0,
      breathTarget: 0,
      breathUntil: 0,
      bendV: 0,
      baseScale: 0.92 + rng() * 0.16,
    };
    KINDS[type].build(body, rng);
    if (body.U.uSway.value !== 0 && reduced) {
      body.U.uSway.value *= 0.15;
    }
    const H = body.U.uHeight.value;
    const radius = type === 'moss' ? 0.6 : 0.42;
    const hit = new Mesh(
      new CylinderGeometry(radius, radius, H + 0.2, 8).translate(0, (H + 0.2) / 2, 0),
      new MeshBasicMaterial({ visible: false }),
    );
    group.add(hit);
    const p: Plant = { ...body, hit, phrase: genPhrase(body), audio: null };
    this.#o.scene.add(group);
    this.plants.push(p);
    while (this.plants.length > MAX_PLANTS) {
      const oldest = this.plants[0];
      if (oldest) {
        this.removePlant(oldest, true);
      }
    }
    attachAudio(p, this.audio, this.noteVisual);
    this.updateMix();
    this.#o.onChange();
    return p;
  }

  /** Starts a plant wilting; it is gone once it has shrunk away. */
  removePlant(p: Plant, quiet = false): void {
    const i = this.plants.indexOf(p);
    if (i < 0) {
      return;
    }
    this.plants.splice(i, 1);
    p.wilting = true;
    p.wiltT = 0;
    detachAudio(p, 1.2);
    this.#dying.push(p);
    this.#o.onRemove(p);
    this.updateMix();
    this.#o.onChange();
    if (!quiet) {
      this.#o.burst.spawn(
        p.group.position.clone().add(new Vector3(0, 0.4, 0)),
        0xc9_b4_8a,
        14,
        0.6,
        0.2,
      );
    }
  }

  /** Takes every plant away at once, without wilting: for leaving the land. */
  clear(): void {
    for (let p = this.plants.at(-1); p; p = this.plants.at(-1)) {
      this.removePlant(p, true);
    }
    for (const p of this.#dying) {
      this.#dispose(p);
    }
    this.#dying.length = 0;
  }

  /** The most recently planted. */
  newest(): Plant | undefined {
    let last = this.plants[0];
    for (const p of this.plants) {
      if (last && p.born > last.born) {
        last = p;
      }
    }
    return last;
  }

  /** Whether no plant stands within `minD` of (x, z). */
  freeSpot(x: number, z: number, minD: number): boolean {
    return this.plants.every((p) => Math.hypot(p.x - x, p.z - z) >= minD);
  }

  /** Gives every plant its voice, once the audio has started. */
  attachAll(): void {
    for (const p of this.plants) {
      attachAudio(p, this.audio, this.noteVisual);
    }
  }

  updateMix(): void {
    updateMix(this.audio, this.plants);
  }

  setMuted(p: Plant, muted: boolean): void {
    p.muted = muted;
    if (p.audio) {
      p.audio.gain.gain.rampTo(muted ? 0 : 1, 0.3);
    }
    this.updateMix();
  }

  /** A new phrase from a new seed, with a little flourish. */
  reseed(p: Plant): void {
    p.seed = (Math.random() * 1e9) | 0;
    p.phrase = genPhrase(p);
    p.pulse = 1;
    KINDS[p.type].reseed(p);
    const at = p.group.position.clone().add(new Vector3(0, p.U.uHeight.value * 0.6, 0));
    this.#o.burst.spawn(at, TYPES[p.type].color, 16, 0.8, 0.4);
  }

  /** Grows, animates and wilts the plants; `now` is performance.now(). */
  update(dt: number, now: number): void {
    const tsec = TIME.value;
    const idleAudio = !this.playing;
    for (const p of this.plants) {
      const age = (now - p.born) / 1000;
      const g = clamp01(age / 3.6);
      p.U.uGrow.value = easeOutCubic(g);
      p.U.uLate.value = easeInOut(clamp01((age - 8) / 14));
      const mat = maturity(p, now);
      const s = (0.35 + 0.65 * easeOutBack(g)) * (1 + 0.22 * easeInOut(mat)) * p.baseScale;
      p.group.scale.setScalar(s);
      p.U.uDim.value = lerp(p.U.uDim.value, p.muted ? 0.4 : 1, 1 - Math.exp(-dt * 5));
      animateVoice(p, dt, tsec, idleAudio, mat);
    }
    for (let i = this.#dying.length - 1; i >= 0; i--) {
      const p = this.#dying[i];
      if (!p) {
        continue;
      }
      p.wiltT += dt / 2.4;
      const w = clamp01(p.wiltT);
      p.U.uWilt.value = easeInOut(Math.min(1, w * 1.6));
      const s0 = p.group.scale.x;
      p.group.scale.setScalar(Math.max(0.001, s0 * (1 - dt * (w > 0.45 ? 2.4 : 0.15))));
      animateVoice(p, dt, tsec, true, 0);
      if (w >= 1) {
        this.#dispose(p);
        this.#dying.splice(i, 1);
      }
    }
  }

  #dispose(p: Plant): void {
    this.#o.scene.remove(p.group);
    p.group.traverse((o) => {
      if (isMesh(o)) {
        o.geometry.dispose();
      }
    });
    for (const m of p.mats) {
      m.material.dispose();
    }
    p.hit.material.dispose();
  }
}

function isMesh(o: Object3D): o is Mesh {
  return 'isMesh' in o && o.isMesh === true;
}

function animateVoice(p: Plant, dt: number, t: number, idle: boolean, mat: number): void {
  const glowBoost = 1 + mat * 0.5;
  const twinkle = idle ? 0.12 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.U.uPhase.value * 3)) : 0;
  p.pulse *= Math.exp(-dt * 3.2);
  KINDS[p.type].animate(p, dt, { t, idle, glowBoost, twinkle });
}
