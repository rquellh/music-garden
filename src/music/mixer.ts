/** The shared audio graph (buses, delay, reverb, limiter) and the levels that keep a full garden from getting loud. */
import { FeedbackDelay, Filter, Gain, Limiter, Reverb } from 'tone';
import type { AudioGraph, Plant, PlantType } from '../types.ts';

/** The volume slider (0 to 100) to master gain. */
export const volToGain = (v: number): number => Math.pow(v / 100, 2) * 1.1;

const PLANT_TYPES: ReadonlyArray<PlantType> = ['bell', 'moss', 'reed', 'drum', 'vine'];

const TYPE_LEVEL: Record<PlantType, number> = {
  bell: 0.9,
  moss: 0.75,
  reed: 0.75,
  drum: 0.9,
  vine: 0.7,
};

const highpass = (frequency: number): Filter =>
  new Filter({ type: 'highpass', frequency, rolloff: -12 });

export function initAudio(volume: number): AudioGraph {
  const limiter = new Limiter(-2).toDestination();
  const master = new Gain(volToGain(volume)).connect(limiter);
  const reverb = new Reverb({ decay: 8, preDelay: 0.03, wet: 0.4 }).connect(master);
  const delay = new FeedbackDelay({ delayTime: '8n.', feedback: 0.32, wet: 0.18 }).connect(reverb);
  const fxIn = new Gain(1).connect(delay);
  const bus: Record<PlantType, Gain> = {
    bell: new Gain(1),
    reed: new Gain(1),
    vine: new Gain(1),
    moss: new Gain(1),
    drum: new Gain(1),
  };
  bus.bell.chain(highpass(220), fxIn);
  bus.reed.chain(highpass(200), new Filter({ type: 'lowpass', frequency: 3200 }), fxIn);
  bus.vine.chain(highpass(600), fxIn);
  bus.moss.chain(highpass(130), new Filter({ type: 'lowpass', frequency: 1800 }), fxIn);
  const drumLp = new Filter({ type: 'lowpass', frequency: 900 });
  bus.drum.connect(drumLp);
  drumLp.connect(master);
  drumLp.connect(new Gain(0.14).connect(fxIn));
  return { master, bus };
}

/** Sets each bus so that more plants of a type, and more plants in all, do not add up to a louder garden. */
export function updateMix(audio: AudioGraph | null, plants: ReadonlyArray<Plant>): void {
  if (!audio) {
    return;
  }
  const counts: Record<PlantType, number> = { bell: 0, moss: 0, reed: 0, drum: 0, vine: 0 };
  let total = 0;
  for (const p of plants) {
    if (!p.muted) {
      counts[p.type]++;
      total++;
    }
  }
  const g = Math.min(1, 2.8 / Math.sqrt(total + 1));
  for (const t of PLANT_TYPES) {
    const c = counts[t];
    // low-end voices thin out faster so the bottom stays clean
    const k =
      t === 'drum' || t === 'moss' ? Math.pow(Math.max(1, c), 0.65) : Math.sqrt(Math.max(1, c));
    audio.bus[t].gain.rampTo((TYPE_LEVEL[t] / k) * g, 0.6);
  }
}
