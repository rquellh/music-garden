/**
 * The instrument each plant type plays. Every plant owns a small, fixed pool of synths made when it is planted (never
 * inside a transport callback), and each note takes the pool's least recently used one: that is the voice-stealing cap.
 */
import { FMSynth, Filter, Gain, LFO, MembraneSynth, MonoSynth, NoiseSynth, Synth } from 'tone';
import type { ToneAudioNode } from 'tone';
import { must } from '../must.ts';
import type { PlantType, Voice } from '../types.ts';

/** What frees a voice's nodes; `Voice` itself only exposes its output. */
const disposers = new WeakMap<Voice, () => void>();

/** Frees every node a voice made, not just its output. */
export function disposeVoice(v: Voice): void {
  const free = disposers.get(v);
  if (free) {
    disposers.delete(v);
    free();
  } else {
    v.output.dispose();
  }
}

/** A fixed set of synths taken in turn, so the next one is always the one that started longest ago. */
interface Pool<T> {
  next: () => T;
  all: Array<T>;
}

function pool<T extends ToneAudioNode>(count: number, make: () => T, out: ToneAudioNode): Pool<T> {
  const all = Array.from({ length: count }, () => {
    const s = make();
    s.connect(out);
    return s;
  });
  let k = 0;
  return {
    next: () => {
      const s = must(all[k % all.length]);
      k++;
      return s;
    },
    all,
  };
}

const first = (f: number | Array<number>): number => (Array.isArray(f) ? must(f[0]) : f);

/** Runs one note; a synth that cannot take it (two starts at the same instant) skips it rather than throw. */
function safely(fn: () => void): void {
  try {
    fn();
  } catch {
    // A note the synth could not take: skip it.
  }
}

function voice(out: Gain, nodes: ReadonlyArray<ToneAudioNode>, trigger: Voice['trigger']): Voice {
  const v: Voice = { output: out, trigger };
  disposers.set(v, () => {
    for (const n of nodes) {
      n.dispose();
    }
    out.dispose();
  });
  return v;
}

/** FM bells with a quiet inharmonic tine above for a struck, glassy edge. */
function bell(): Voice {
  const out = new Gain(1);
  const body = pool(
    6,
    () =>
      new FMSynth({
        harmonicity: 3.01,
        modulationIndex: 8,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.003, decay: 1.6, sustain: 0, release: 1.6 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0, release: 0.4 },
        volume: -16,
      }),
    out,
  );
  const tine = pool(
    4,
    () =>
      new Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 0.45, sustain: 0, release: 0.4 },
        volume: -31,
      }),
    out,
  );
  return voice(out, [...body.all, ...tine.all], (f, d, t, v) => {
    const hz = first(f);
    safely(() => body.next().triggerAttackRelease(hz, d, t, v));
    safely(() => tine.next().triggerAttackRelease(hz * 2.756, d * 0.4, t, v * 0.8));
  });
}

/** Slow pad chords: two detuned oscillators a note, with a few soft even harmonics for warmth. */
function moss(): Voice {
  const out = new Gain(1);
  const p = pool(
    10,
    () =>
      new Synth({
        oscillator: { type: 'fatcustom', partials: [1, 0.3, 0.12, 0.05], count: 2, spread: 22 },
        envelope: { attack: 2.4, decay: 1.2, sustain: 0.7, release: 4 },
        volume: -25,
      }),
    out,
  );
  return voice(out, p.all, (f, d, t, v) => {
    const notes = Array.isArray(f) ? f : [f];
    notes.forEach((hz, k) => {
      // the bass note a little fuller, the upper tones a little softer
      const vel = v * (k === 0 ? 1 : 0.8);
      safely(() => p.next().triggerAttackRelease(hz, d, t, vel));
    });
  });
}

/** A soft filtered pluck with a puff of breath noise around the note. */
function reed(): Voice {
  const out = new Gain(1);
  const p = pool(
    3,
    () =>
      new MonoSynth({
        oscillator: { type: 'triangle' },
        filter: { type: 'lowpass', Q: 1, rolloff: -12 },
        envelope: { attack: 0.004, decay: 0.22, sustain: 0, release: 0.15 },
        filterEnvelope: {
          attack: 0.002,
          decay: 0.14,
          sustain: 0.15,
          release: 0.2,
          baseFrequency: 500,
          octaves: 2.6,
        },
        volume: -13,
      }),
    out,
  );
  const bp = new Filter({ type: 'bandpass', frequency: 1200, Q: 2.5 }).connect(out);
  const breath = new NoiseSynth({
    noise: { type: 'pink' },
    envelope: { attack: 0.006, decay: 0.09, sustain: 0, release: 0.05 },
    volume: -27,
  }).connect(bp);
  return voice(out, [...p.all, bp, breath], (f, d, t, v) => {
    const hz = first(f);
    safely(() => p.next().triggerAttackRelease(hz, d, t, v));
    safely(() => {
      bp.frequency.setValueAtTime(Math.min(6000, hz * 1.5), t);
      breath.triggerAttackRelease(d, t, v);
    });
  });
}

/** A felt mallet on a deep drum: a soft sine thump with a muffled noise knock. */
function drum(): Voice {
  const out = new Gain(1);
  const p = pool(
    2,
    () =>
      new MembraneSynth({
        pitchDecay: 0.05,
        octaves: 2.6,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.003, decay: 0.6, sustain: 0, release: 0.3 },
        volume: -8,
      }),
    out,
  );
  const lp = new Filter({ type: 'lowpass', frequency: 380, Q: 0.5 }).connect(out);
  const felt = new NoiseSynth({
    noise: { type: 'brown' },
    envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.03 },
    volume: -14,
  }).connect(lp);
  return voice(out, [...p.all, lp, felt], (f, d, t, v) => {
    // a gentle velocity curve: soft notes stay soft, hard ones do not slam
    const vel = Math.pow(v, 1.3);
    safely(() => p.next().triggerAttackRelease(first(f), d, t, vel));
    safely(() => felt.triggerAttackRelease(0.05, t, vel));
  });
}

/** High sparkles: sines with a breath of upper partials. */
function vine(): Voice {
  const out = new Gain(1);
  const p = pool(
    6,
    () =>
      new Synth({
        oscillator: { type: 'custom', partials: [1, 0, 0.08, 0, 0.03] },
        envelope: { attack: 0.004, decay: 0.4, sustain: 0, release: 0.8 },
        volume: -20,
      }),
    out,
  );
  return voice(out, p.all, (f, d, t, v) => {
    safely(() => p.next().triggerAttackRelease(first(f), d, t, v));
  });
}

/** Glass chimes: FM with an inharmonic ratio, bright at the strike and ringing long. */
function chime(): Voice {
  const out = new Gain(1);
  const p = pool(
    6,
    () =>
      new FMSynth({
        harmonicity: 7.13,
        modulationIndex: 3.5,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 2.6, sustain: 0, release: 2.4 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.3 },
        volume: -16,
      }),
    out,
  );
  return voice(out, p.all, (f, d, t, v) => {
    safely(() => p.next().triggerAttackRelease(first(f), d, t, v));
  });
}

/** A warm low drone: detuned triangles through a lowpass that slowly breathes. */
function geode(): Voice {
  const out = new Gain(1);
  const lp = new Filter({ type: 'lowpass', frequency: 600, Q: 0.4 }).connect(out);
  const lfo = new LFO({ frequency: 0.06, min: 380, max: 900 }).connect(lp.frequency);
  lfo.start();
  const p = pool(
    4,
    () =>
      new Synth({
        oscillator: { type: 'fattriangle', count: 3, spread: 12 },
        envelope: { attack: 3, decay: 1, sustain: 0.85, release: 5 },
        volume: -12,
      }),
    lp,
  );
  return voice(out, [...p.all, lfo, lp], (f, d, t, v) => {
    const notes = Array.isArray(f) ? f : [f];
    notes.forEach((hz, k) => {
      const vel = v * (k === 0 ? 1 : 0.7);
      safely(() => p.next().triggerAttackRelease(hz, d, t, vel));
    });
  });
}

/** A wooden mallet, between marimba and kalimba: a sine body with a quick, hollow attack. */
function cactus(): Voice {
  const out = new Gain(1);
  const p = pool(
    4,
    () =>
      new FMSynth({
        harmonicity: 4,
        modulationIndex: 2.4,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.9, sustain: 0, release: 0.5 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.1 },
        volume: -14,
      }),
    out,
  );
  return voice(out, p.all, (f, d, t, v) => {
    safely(() => p.next().triggerAttackRelease(first(f), d, t, v));
  });
}

/** A breathy flute: a soft tone with weak overtones, and filtered noise that swells with it. */
function lily(): Voice {
  const out = new Gain(1);
  const p = pool(
    2,
    () =>
      new Synth({
        oscillator: { type: 'custom', partials: [1, 0.22, 0.08] },
        envelope: { attack: 0.35, decay: 0.4, sustain: 0.75, release: 1.4 },
        volume: -20,
      }),
    out,
  );
  const bp = new Filter({ type: 'bandpass', frequency: 1000, Q: 2.5 }).connect(out);
  const breath = new NoiseSynth({
    noise: { type: 'pink' },
    envelope: { attack: 0.25, decay: 0.3, sustain: 0.3, release: 1 },
    volume: -29,
  }).connect(bp);
  return voice(out, [...p.all, bp, breath], (f, d, t, v) => {
    const hz = first(f);
    safely(() => p.next().triggerAttackRelease(hz, d, t, v));
    safely(() => {
      bp.frequency.setValueAtTime(Math.min(6000, hz * 2), t);
      breath.triggerAttackRelease(d, t, v);
    });
  });
}

const MAKERS: Record<PlantType, () => Voice> = {
  bell,
  moss,
  reed,
  drum,
  vine,
  chime,
  geode,
  cactus,
  lily,
};

export const makeVoice = (type: PlantType): Voice => MAKERS[type]();
