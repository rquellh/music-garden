/**
 * The shared audio graph and the levels that keep a full garden clean. Each type has a bus (its level, its EQ, for
 * some a shared chorus or vibrato), which goes dry to the mix and through sends to one shared reverb and one shared
 * ping-pong delay. The mix then goes through a gentle compressor, the volume, and a limiter.
 *
 *   plant -> bus[type] -> EQ -> dry ------------------------------+-> compressor -> master -> limiter -> out
 *                            +-> reverb send -> low cut -> reverb -+
 *                            +-> delay send -> ping-pong delay ----+  (and a little into the reverb)
 */
import {
  Chorus,
  Compressor,
  Filter,
  Gain,
  Limiter,
  NoiseSynth,
  PingPongDelay,
  Reverb,
  Synth,
  Vibrato,
  getTransport,
  now,
} from 'tone';
import type { ToneAudioNode } from 'tone';
import { mtof } from '../math.ts';
import { must } from '../must.ts';
import type { AudioGraph, Plant, PlantType } from '../types.ts';
import { STEP_TICKS, chordAt, pentaMidi } from './scale.ts';

/** The volume slider (0 to 100) to master gain. */
export const volToGain = (v: number): number => Math.pow(v / 100, 2) * 1.1;

const PLANT_TYPES: ReadonlyArray<PlantType> = [
  'bell',
  'moss',
  'reed',
  'drum',
  'vine',
  'chime',
  'geode',
  'cactus',
  'lily',
];

/** Each type's level with one plant of it. */
const TYPE_LEVEL: Record<PlantType, number> = {
  bell: 0.9,
  moss: 0.75,
  reed: 0.75,
  drum: 0.9,
  vine: 0.7,
  chime: 0.7,
  geode: 0.75,
  cactus: 0.8,
  lily: 0.7,
};

/** How much of each type goes to the reverb and to the delay. */
const SENDS: Record<PlantType, readonly [number, number]> = {
  bell: [0.5, 0.22],
  moss: [0.55, 0.05],
  reed: [0.35, 0.25],
  drum: [0.12, 0],
  vine: [0.55, 0.3],
  chime: [0.6, 0.25],
  geode: [0.4, 0],
  cactus: [0.32, 0.18],
  lily: [0.55, 0.12],
};

/** A value for every type, made by `f`. */
const perType = <V>(f: (t: PlantType) => V): Record<PlantType, V> => ({
  bell: f('bell'),
  moss: f('moss'),
  reed: f('reed'),
  drum: f('drum'),
  vine: f('vine'),
  chime: f('chime'),
  geode: f('geode'),
  cactus: f('cactus'),
  lily: f('lily'),
});

type LowType = 'drum' | 'moss' | 'geode';

/** The low voices, and the low cut each starts from; it rises as more of them play. */
const LOW_CUT: Record<LowType, number> = { drum: 35, moss: 130, geode: 45 };

const isLow = (t: PlantType): t is LowType => t === 'drum' || t === 'moss' || t === 'geode';

/** The bloom swell's own synths, made once with the graph. */
interface Bloom {
  chord: Array<Synth>;
  shimmer: Array<Synth>;
  noise: NoiseSynth;
  band: Filter;
  k: number;
}

/** The parts of the graph only this module touches. */
interface Internals {
  dry: Gain;
  revIn: Gain;
  lowCut: Record<LowType, Filter>;
  /** Gains on the moss and geode buses that dip when a drum strikes in a crowded low end. */
  ducks: Array<Gain>;
  duckDepth: number;
  bloom: Bloom;
}

const internals = new WeakMap<AudioGraph, Internals>();

const highpass = (frequency: number): Filter =>
  new Filter({ type: 'highpass', frequency, rolloff: -12 });
const lowpass = (frequency: number): Filter => new Filter({ type: 'lowpass', frequency, Q: 0.5 });

function makeBloom(out: ToneAudioNode): Bloom {
  const chord = Array.from({ length: 5 }, () =>
    new Synth({
      oscillator: { type: 'fatsine', count: 3, spread: 20 },
      envelope: { attack: 0.9, decay: 0.5, sustain: 0.8, release: 2.5 },
      volume: -22,
    }).connect(out),
  );
  const shimmer = Array.from({ length: 10 }, () =>
    new Synth({
      oscillator: { type: 'custom', partials: [1, 0, 0.1] },
      envelope: { attack: 0.002, decay: 0.8, sustain: 0, release: 1.2 },
      volume: -24,
    }).connect(out),
  );
  const band = new Filter({ type: 'bandpass', frequency: 600, Q: 1.2 }).connect(out);
  const noise = new NoiseSynth({
    noise: { type: 'pink' },
    envelope: { attack: 1.4, decay: 0.2, sustain: 0.6, release: 1.6 },
    volume: -30,
  }).connect(band);
  return { chord, shimmer, noise, band, k: 0 };
}

/** The effects each type's bus runs through before the mix and the sends. */
function busStages(
  t: PlantType,
  lowCut: Record<LowType, Filter>,
  shared: { chorus: Chorus; vibrato: Vibrato; mossDuck: Gain; geodeDuck: Gain },
): Array<ToneAudioNode> {
  switch (t) {
    case 'bell':
      return [highpass(220)];
    case 'reed':
      return [highpass(200), lowpass(3200)];
    case 'vine':
      return [highpass(600)];
    case 'moss':
      return [lowCut.moss, lowpass(1800), shared.chorus, shared.mossDuck];
    case 'drum':
      return [lowCut.drum, lowpass(1000)];
    case 'chime':
      return [highpass(700), lowpass(9000)];
    case 'geode':
      return [lowCut.geode, lowpass(900), shared.geodeDuck];
    case 'cactus':
      return [highpass(180)];
    case 'lily':
      return [highpass(250), shared.vibrato];
  }
}

export function initAudio(volume: number): AudioGraph {
  const limiter = new Limiter(-1).toDestination();
  const master = new Gain(volToGain(volume)).connect(limiter);
  const comp = new Compressor({
    threshold: -20,
    ratio: 2.5,
    attack: 0.04,
    release: 0.3,
    knee: 10,
  }).connect(master);
  // a trim so a full garden sits where the old mix did, with the compressor only easing the peaks
  const mix = new Gain(0.7).connect(comp);
  const dry = new Gain(1).connect(mix);

  // One long reverb for the whole garden, with the lows cut from its input so it never gets muddy.
  const reverb = new Reverb({ decay: 9, preDelay: 0.06, wet: 1 });
  reverb.chain(new Gain(0.55), mix);
  const revIn = new Gain(1);
  revIn.chain(highpass(280), lowpass(7000), reverb);

  // A stereo ping-pong echo with soft, dark repeats; a little of it blooms into the reverb.
  const delay = new PingPongDelay({ delayTime: '8n.', feedback: 0.3, wet: 1 });
  const delayOut = new Gain(0.5).connect(mix);
  delay.connect(delayOut);
  delayOut.connect(new Gain(0.35).connect(revIn));
  const dlyIn = new Gain(1);
  dlyIn.chain(highpass(400), lowpass(3800), delay);

  const lowCut: Record<LowType, Filter> = {
    drum: highpass(LOW_CUT.drum),
    moss: highpass(LOW_CUT.moss),
    geode: highpass(LOW_CUT.geode),
  };
  const shared = {
    chorus: new Chorus({
      frequency: 0.25,
      delayTime: 3.5,
      depth: 0.5,
      spread: 180,
      wet: 0.5,
    }).start(),
    vibrato: new Vibrato({ frequency: 4.8, depth: 0.08, wet: 1 }),
    mossDuck: new Gain(1),
    geodeDuck: new Gain(1),
  };

  const bus = perType((t) => {
    const level = new Gain(1);
    const end = new Gain(1);
    level.chain(...busStages(t, lowCut, shared), end);
    const [rev, dly] = SENDS[t];
    end.connect(dry);
    end.connect(new Gain(rev).connect(revIn));
    if (dly > 0) {
      end.connect(new Gain(dly).connect(dlyIn));
    }
    return level;
  });

  // The bloom swell plays mostly into the reverb.
  const bloomOut = new Gain(0.9).connect(dry);
  bloomOut.connect(new Gain(0.8).connect(revIn));

  const graph: AudioGraph = { master, bus };
  internals.set(graph, {
    dry,
    revIn,
    lowCut,
    ducks: [shared.mossDuck, shared.geodeDuck],
    duckDepth: 1,
    bloom: makeBloom(bloomOut),
  });
  return graph;
}

/**
 * Sets each bus so that more plants of a type, and more plants in all, do not add up to a louder garden. The low
 * voices (drum, moss, geode) thin out faster, their low cut rises as they crowd, and with several of them a drum
 * hit briefly ducks the pads.
 */
export function updateMix(audio: AudioGraph | null, plants: ReadonlyArray<Plant>): void {
  if (!audio) {
    return;
  }
  const counts = perType(() => 0);
  let total = 0;
  for (const p of plants) {
    if (!p.muted) {
      counts[p.type]++;
      total++;
    }
  }
  const lows = counts.drum + counts.moss + counts.geode;
  const crowd = Math.max(0, lows - 2);
  const g = Math.min(1, 2.8 / Math.sqrt(total + 1));
  for (const t of PLANT_TYPES) {
    const c = Math.max(1, counts[t]);
    const low = isLow(t);
    const k = low ? Math.pow(c, 0.65) * (1 + 0.08 * crowd) : Math.sqrt(c);
    audio.bus[t].gain.rampTo((TYPE_LEVEL[t] / k) * g, 0.6);
  }
  const fx = internals.get(audio);
  if (!fx) {
    return;
  }
  for (const t of ['drum', 'moss', 'geode'] as const) {
    fx.lowCut[t].frequency.rampTo(LOW_CUT[t] * Math.min(2, 1 + 0.15 * crowd), 0.6);
  }
  fx.duckDepth = counts.drum > 0 && lows >= 3 ? Math.max(0.6, 1 - 0.07 * (lows - 1)) : 1;
}

/** Dips the pads under a drum hit at `time` when the low end is crowded. Called from the transport callback. */
export function duck(audio: AudioGraph, time: number, vel: number): void {
  const fx = internals.get(audio);
  if (!fx || fx.duckDepth >= 1) {
    return;
  }
  const depth = 1 - (1 - fx.duckDepth) * Math.min(1, vel * 1.25);
  for (const d of fx.ducks) {
    d.gain.cancelAndHoldAtTime(time);
    d.gain.linearRampToValueAtTime(depth, time + 0.015);
    d.gain.linearRampToValueAtTime(1, time + 0.3);
  }
}

/**
 * A reverb wash over `fade` seconds: the dry mix sinks and the reverb swells, `atPeak` runs at the top of it (the
 * scale change), and both return.
 */
export function wash(
  audio: AudioGraph,
  fade: number,
  atPeak: () => void,
): ReturnType<typeof setTimeout> | null {
  const fx = internals.get(audio);
  if (!fx || fade <= 0) {
    atPeak();
    return null;
  }
  const t = now();
  const rise = fade * 0.4;
  for (const [param, peak] of [
    [fx.dry.gain, 0.45],
    [fx.revIn.gain, 2.2],
  ] as const) {
    param.cancelAndHoldAtTime(t);
    param.linearRampToValueAtTime(peak, t + rise);
    param.linearRampToValueAtTime(1, t + fade);
  }
  return setTimeout(atPeak, rise * 1000);
}

/** A short swell: a rising shimmer up the scale and a sustained chord of the current land, about 4 seconds. */
export function bloom(audio: AudioGraph): void {
  const fx = internals.get(audio);
  if (!fx) {
    return;
  }
  const b = fx.bloom;
  const t = now() + 0.05;
  const step = Math.floor(getTransport().ticks / STEP_TICKS);
  try {
    b.band.frequency.cancelScheduledValues(t);
    b.band.frequency.setValueAtTime(600, t);
    b.band.frequency.exponentialRampToValueAtTime(5000, t + 2.2);
    b.noise.triggerAttackRelease(1.8, t, 0.8);
    for (let k = 0; k < 10; k++) {
      const s = must(b.shimmer[(b.k + k) % b.shimmer.length]);
      s.triggerAttackRelease(mtof(pentaMidi(84, k)), 0.5, t + k * 0.12, 0.3 + k * 0.03);
    }
    b.k += 10;
    chordAt(step).forEach((m, k) => {
      must(b.chord[k % b.chord.length]).triggerAttackRelease(
        mtof(m + 12),
        2.6,
        t + 0.2,
        k === 0 ? 0.7 : 0.55,
      );
    });
  } catch {
    // Two blooms at the same instant: the first one plays.
  }
}
