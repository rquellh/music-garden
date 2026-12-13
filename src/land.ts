/**
 * The lands a garden can grow in: each has its own sky and ground colours, its own scale, and seeds of its own.
 * This file is the contract between the world (looks), music (scale) and game (unlocking) modules.
 */
import type { PlantType } from './types.ts';

export type LandId = 'meadow' | 'crystal' | 'dunes';

/** Dusk (first) and deep night (second) colours; the time-of-day slider mixes between them. */
export type Pair = readonly [number, number];

export interface LandPalette {
  top: Pair;
  mid: Pair;
  hor: Pair;
  bot: Pair;
  glow: Pair;
  fog: Pair;
  hemiSky: Pair;
  hemiGround: Pair;
  sun: Pair;
  /** The island's top surface. */
  ground: number;
  /** Grass blades, or whatever grows on the ground. */
  grassTip: number;
  /** The island's underside. */
  rock: number;
  firefly: number;
}

export interface LandScale {
  /** Semitones added to every note (0 = C). */
  key: number;
  /** The five scale steps, in semitones from the key. */
  steps: readonly [number, number, number, number, number];
  /** Pad chords as MIDI notes, two bars each, already in this land's key. */
  chords: ReadonlyArray<ReadonlyArray<number>>;
}

export interface Land {
  id: LandId;
  name: string;
  /** One sentence shown when the land is reached. */
  blurb: string;
  palette: LandPalette;
  scale: LandScale;
  /** The seeds only this land grows; the five meadow seeds grow everywhere. */
  native: ReadonlyArray<PlantType>;
}

export const LANDS: ReadonlyArray<Land> = [
  {
    id: 'meadow',
    name: 'Twilight meadow',
    blurb: 'A mossy island where the first seeds take root.',
    palette: {
      top: [0x17_47_4f, 0x02_0b_0e],
      mid: [0x2c_69_64, 0x06_19_1b],
      hor: [0xb9_84_62, 0x10_35_34],
      bot: [0x0f_27_29, 0x02_09_0a],
      glow: [0xff_ad_70, 0x7f_bf_ae],
      fog: [0x2b_57_55, 0x07_17_19],
      hemiSky: [0x6a_a8_9a, 0x2f_5a_58],
      hemiGround: [0x24_1a_12, 0x0a_0c_0b],
      sun: [0xff_b0_7a, 0x9f_d4_c4],
      ground: 0x46_7d_48,
      grassTip: 0x5a_8f_4c,
      rock: 0x2b_29_25,
      firefly: 0xff_d9_8a,
    },
    scale: {
      key: 0,
      steps: [0, 2, 4, 7, 9],
      chords: [
        [50, 53, 57, 60, 64],
        [53, 57, 60, 64, 67],
        [48, 55, 57, 62, 64],
        [45, 52, 55, 60, 62],
      ],
    },
    native: [],
  },
  {
    id: 'crystal',
    name: 'Crystal hollow',
    blurb: 'Frosted moss and ringing glass under a cold blue sky.',
    palette: {
      top: [0x12_2a_4a, 0x03_08_14],
      mid: [0x1f_4a_6e, 0x07_14_24],
      hor: [0x7f_c8_d8, 0x1a_3a_52],
      bot: [0x0b_1a_2a, 0x02_06_0c],
      glow: [0x9f_ef_ff, 0x6f_a8_ff],
      fog: [0x1c_3c_58, 0x05_10_1c],
      hemiSky: [0x7a_b8_d8, 0x2a_4a_6a],
      hemiGround: [0x14_18_24, 0x06_08_0c],
      sun: [0xc8_f0_ff, 0x8f_b8_ff],
      ground: 0x3f_7a_8a,
      grassTip: 0x6f_b8_cc,
      rock: 0x1a_22_33,
      firefly: 0xa8_f0_ff,
    },
    scale: {
      key: -3,
      steps: [0, 3, 5, 7, 10],
      chords: [
        [45, 52, 55, 60, 62],
        [41, 48, 52, 55, 57],
        [43, 50, 55, 57, 62],
        [38, 45, 48, 53, 57],
      ],
    },
    native: ['chime', 'geode'],
  },
  {
    id: 'dunes',
    name: 'Moon dunes',
    blurb: 'Silver sand, a low warm moon, and wind through tall lilies.',
    palette: {
      top: [0x24_3b_4a, 0x05_0c_12],
      mid: [0x4a_5e_66, 0x0e_1a_20],
      hor: [0xe0_b8_8a, 0x3a_40_44],
      bot: [0x1a_1c_1e, 0x05_06_07],
      glow: [0xff_d8_a0, 0xd8_e4_f0],
      fog: [0x4a_4e_50, 0x10_14_16],
      hemiSky: [0xb0_b8_b0, 0x40_4c_50],
      hemiGround: [0x3a_2c_1e, 0x10_0c_08],
      sun: [0xff_e0_b0, 0xd0_e0_f0],
      ground: 0x9a_82_5e,
      grassTip: 0xa8_96_6a,
      rock: 0x4a_36_28,
      firefly: 0xff_e8_c0,
    },
    scale: {
      key: 2,
      steps: [0, 2, 4, 7, 9],
      chords: [
        [38, 45, 52, 54, 57],
        [35, 42, 50, 52, 57],
        [43, 50, 54, 57, 59],
        [45, 52, 54, 59, 62],
      ],
    },
    native: ['cactus', 'lily'],
  },
];
