/** The shapes the modules hand each other. */
import type {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Gain, Loop, Panner, ToneAudioNode } from 'tone';

export type PlantType =
  | 'bell'
  | 'moss'
  | 'reed'
  | 'drum'
  | 'vine'
  | 'chime'
  | 'geode'
  | 'cactus'
  | 'lily';

/** A shader uniform: an object, so that several materials can share it. */
export interface Uniform<T> {
  value: T;
}

/** The uniforms every material of one plant shares. */
export interface PlantUniforms {
  uSway: Uniform<number>;
  uPhase: Uniform<number>;
  uBend: Uniform<number>;
  uWilt: Uniform<number>;
  /** How far the plant has grown, 0 to 1. */
  uGrow: Uniform<number>;
  /** The same for the parts that appear later. */
  uLate: Uniform<number>;
  uHeight: Uniform<number>;
  /** Dims a muted plant. */
  uDim: Uniform<number>;
}

/** One material of a plant, with the two uniforms the animation drives. */
export interface PlantMat {
  material: ShaderMaterial;
  baseGlow: number;
  uGlow: Uniform<number>;
  uPulse: Uniform<number>;
}

/** A bell flower's head: a bell and its bulb. */
export interface Head {
  late: boolean;
  mats: Array<PlantMat>;
  meshes: Array<Mesh>;
  pulse: number;
}

/** A root drum's mushroom cap, which squashes when struck. */
export interface Cap {
  mesh: Mesh;
  mats: Array<PlantMat>;
  late: boolean;
  pulse: number;
  vel: number;
  sq: number;
}

/** A firefly vine's berry. */
export interface Berry {
  mat: PlantMat;
  pos: Vector3;
  late: boolean;
  pulse: number;
  gold: boolean;
}

/** One step of a phrase. Which fields are set depends on the plant type. */
export interface StepEvent {
  /** Plays once the plant's threshold (which rises as it matures) reaches this. */
  thr: number;
  v?: number;
  /** Scale degree. */
  i?: number;
  /** MIDI note (drum). */
  n?: number;
  kick?: boolean;
  /** Add a second note a 32nd later (vine). */
  dbl?: boolean;
  /** A shorter chord (moss). */
  short?: boolean;
}

/** A plant's looping phrase, in 16th-note steps. */
export interface Phrase {
  len: number;
  steps: Array<StepEvent | null>;
  base: number;
  grow: number;
  root: number;
  /** Octave shift of the moss chords. */
  oct: number;
  /** Which chord tones the moss adds, in order. */
  order: Array<number>;
}

/** One plant's synth, whatever kind it is. */
export interface Voice {
  output: ToneAudioNode;
  trigger(freq: number | Array<number>, duration: number, time: number, velocity: number): void;
}

/** One plant's audio chain: synth, then gain (mute), then pan, into its type's bus. */
export interface PlantAudio {
  gain: Gain;
  pan: Panner;
  voice: Voice;
  loop: Loop;
}

/** The shared audio graph, made on the first tap. */
export interface AudioGraph {
  master: Gain;
  bus: Record<PlantType, Gain>;
}

/** Everything a plant is, before it has a hit box and a phrase. */
export interface PlantBody {
  id: number;
  type: PlantType;
  seed: number;
  x: number;
  z: number;
  /** Distance from the centre, 0 to 1 of the island radius. */
  dist: number;
  pan: number;
  group: Group;
  mats: Array<PlantMat>;
  pulseMats: Array<PlantMat>;
  heads: Array<Head>;
  caps: Array<Cap>;
  berries: Array<Berry>;
  U: PlantUniforms;
  /** performance.now() when it was planted. */
  born: number;
  muted: boolean;
  wilting: boolean;
  wiltT: number;
  pulse: number;
  breath: number;
  breathTarget: number;
  breathUntil: number;
  bendV: number;
  baseScale: number;
}

export interface Plant extends PlantBody {
  /** An invisible cylinder for picking. */
  hit: Mesh<CylinderGeometry, MeshBasicMaterial>;
  phrase: Phrase;
  audio: PlantAudio | null;
}

/** Sparks that fly up, such as when planting. */
export interface Burst {
  spawn(at: Vector3, color: number, count: number, speed: number, rise: number): void;
  update(dt: number, t: number): void;
}
